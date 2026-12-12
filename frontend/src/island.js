import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'

export const seeds = {
  daisy: { name: '小雏菊', seconds: 10, reward: 10 },
  tulip: { name: '郁金香', seconds: 30, reward: 15 },
  sunflower: { name: '向日葵', seconds: 60, reward: 20 },
}
export const items = {
  tent: { name: '野餐帐篷', price: 60 },
  balloons: { name: '彩虹气球', price: 80 },
  windmill: { name: '海风磨坊', price: 120 },
  boat: { name: '柠檬号帆船', price: 150 },
}

function getIdentity() {
  let id = localStorage.getItem('island-id')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('island-id', id)
  }
  return id
}

export function useIsland() {
  const island = shallowRef(null)
  const now = ref(Date.now())
  const busy = ref(false)
  const offline = ref(false)
  const error = ref('')
  let skew = 0
  let timer

  const plots = computed(() =>
    (island.value?.plots ?? []).map((plot) => {
      if (!plot) return null
      return { ...plot, ...seeds[plot.kind], left: Math.max(0, Math.ceil((plot.readyAt - now.value) / 1000)) }
    }),
  )
  const ready = computed(() => plots.value.findIndex((p) => p?.left === 0))

  async function request(type, value) {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    try {
      const headers = { 'X-Island-Id': getIdentity() }
      const options = { headers, cache: 'no-store', signal: AbortSignal.timeout(9000) }
      if (type) {
        headers['Content-Type'] = 'application/json'
        options.method = 'POST'
        options.body = JSON.stringify({ type, value, revision: island.value.revision })
      }
      const response = await fetch(type ? '/api/island/action' : '/api/island', options)
      if (response.status === 409) {
        busy.value = false
        if (await request()) error.value = '已同步其他窗口的进度，请再试一次'
        return false
      }
      const data = await response.json()
      if (response.status === 400) {
        error.value = data.message
        return false
      }
      if (!response.ok || !data.plots) throw new Error()
      skew = data.serverTime - Date.now()
      now.value = data.serverTime
      island.value = data
      offline.value = false
      document.title = data.name + ' · 我的赛博小岛'
      return true
    } catch (e) {
      offline.value = true
      error.value = e.name === 'SecurityError' ? '请允许本站存储小岛进度' : '暂时连不上小岛，请重新连接'
      return false
    } finally {
      busy.value = false
    }
  }

  function refresh() {
    if (!document.hidden) request()
  }
  onMounted(() => {
    refresh()
    timer = setInterval(() => {
      const next = Date.now() + skew
      // 北京时间跨天时更新签到状态，平时倒计时无需轮询服务端。
      if (Math.floor((next + 28800000) / 86400000) !== Math.floor((now.value + 28800000) / 86400000)) refresh()
      now.value = next
    }, 250)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
  })
  onUnmounted(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', refresh)
    window.removeEventListener('online', refresh)
  })
  return { island, now, busy, offline, error, plots, ready, request }
}
