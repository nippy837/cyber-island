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
  const username = ref(null)
  const identityChange = ref(0)
  let context = null
  let pendingRefresh = false
  let skew = 0
  let timer

  const plots = computed(() =>
    (island.value?.plots ?? []).map((plot) => {
      if (!plot) return null
      return { ...plot, ...seeds[plot.kind], left: Math.max(0, Math.ceil((plot.readyAt - now.value) / 1000)) }
    }),
  )
  const ready = computed(() => plots.value.findIndex((p) => p?.left === 0))

  function request(type, value, extras = {}) {
    return type ? send('action', { ...extras, type, value, revision: island.value.revision }) : send()
  }

  function account(method, credentials = {}) {
    return send(method, { ...credentials, revision: island.value.revision })
  }

  // 所有写操作携带当前页面的身份标记。切换账号后，旧页面不会误写新账号。
  async function send(method, body) {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    try {
      const headers = { 'X-Island-Id': getIdentity() }
      const options = { headers, cache: 'no-store', signal: AbortSignal.timeout(12000) }
      if (method) {
        headers['Content-Type'] = 'application/json'
        headers['X-Island-Context'] = context
        options.method = 'POST'
        options.body = JSON.stringify(body)
      }
      const response = await fetch('/api/island' + (method ? '/' + method : ''), options)
      const data = await response.json()
      if (response.status === 409) {
        busy.value = false
        if (await send()) error.value = data.message
        return false
      }
      if ([400, 401, 429].includes(response.status)) {
        error.value = data.message
        return false
      }
      const nextContext = response.headers.get('X-Island-Context')
      if (!response.ok || !data.plots || !nextContext) throw new Error()

      const changed = context && context !== nextContext
      context = nextContext
      username.value = response.headers.get('X-Island-Account')
      skew = data.serverTime - Date.now()
      now.value = data.serverTime
      island.value = data
      offline.value = false
      document.title = data.name + ' · 我的赛博小岛'

      if (method === 'register' && body.importGuest) localStorage.setItem('island-id', crypto.randomUUID())
      if (method && method !== 'action') {
        // 只通知其他标签页重读会话，不在本地存储账号、密码或登录凭据。
        localStorage.setItem('island-account-change', crypto.randomUUID())
      } else if (changed) {
        identityChange.value++
      }
      return true
    } catch (e) {
      offline.value = true
      error.value = e.name === 'SecurityError' ? '请允许本站存储小岛进度' : '暂时连不上小岛，请重新连接'
      return false
    } finally {
      busy.value = false
      if (pendingRefresh) {
        pendingRefresh = false
        refresh()
      }
    }
  }

  function syncAccount(event) {
    if (event.key !== 'island-account-change') return
    if (busy.value) pendingRefresh = true
    else refresh()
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
    window.addEventListener('storage', syncAccount)
  })
  onUnmounted(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', refresh)
    window.removeEventListener('online', refresh)
    window.removeEventListener('storage', syncAccount)
  })
  return { island, now, busy, offline, error, plots, ready, request, username, account, identityChange }
}
