import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'

export const seeds = {
  daisy: { name: '小雏菊', seconds: 180, reward: 5, xp: 1 },
  tulip: { name: '郁金香', seconds: 600, reward: 10, xp: 2 },
  sunflower: { name: '向日葵', seconds: 1800, reward: 18, xp: 4 },
}
export const items = {
  tent: { name: '野餐帐篷', price: 60 },
  balloons: { name: '彩虹气球', price: 80 },
  windmill: { name: '海风磨坊', price: 120 },
  boat: { name: '柠檬号帆船', price: 150 },
}

export const treasures = { fries: '小薯条', crumbs: '面包屑', rod: '小鱼竿', diamond: '小钻石' }

export function useIsland() {
  const island = shallowRef(null)
  const now = ref(Date.now())
  const busy = ref(false)
  const offline = ref(false)
  const error = ref('')
  const username = ref(null)
  const identityChange = ref(0)
  const friends = shallowRef([])
  const friendsLoaded = ref(false)
  const friendsUnavailable = ref(false)
  let friendRead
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

  function life(type, value = '', extra = '') {
    return send('life', { type, value, extra, revision: island.value.revision })
  }

  function interact(username, type, value = '') {
    return send('interact', { username, type, value, revision: island.value.revision })
  }

  // 心跳独立于存档写操作，不会阻塞拾取、抚摸或移动装饰。
  async function harbor(host, wave = false, leave = false) {
    const identity = context
    if (!username.value) return
    try {
      const response = await fetch('/api/island/harbor', {
        method: 'POST',
        cache: 'no-store',
        keepalive: leave,
        headers: { 'Content-Type': 'application/json', 'X-Island-Context': identity },
        body: JSON.stringify({ host, wave, leave }),
        signal: AbortSignal.timeout(7000),
      })
      const result = await response.json()
      if (identity !== context) return
      if (response.status === 401 || response.status === 409) return refresh()
      if (response.status === 400 || response.ok) return result
    } catch {
      // 瞬时网络问题由下一次心跳恢复，避免打断正在编辑的内容。
    }
  }

  function visit(username) {
    return send('visit', { username, revision: island.value.revision })
  }

  function updateFriend(type, username) {
    return send('friends', { type, username })
  }

  // 后台读取申请不占用小岛操作。换号和修改关系时丢弃尚未返回的旧列表。
  async function readFriends() {
    if (!username.value || document.hidden || friendRead) return
    const read = new AbortController()
    friendRead = read
    const timeout = setTimeout(() => read.abort(), 10000)
    try {
      const response = await fetch('/api/island/friends', {
        cache: 'no-store',
        headers: { 'X-Island-Context': context },
        signal: read.signal,
      })
      const data = await response.json()
      if (friendRead !== read) return
      if (response.status === 401 || response.status === 409) return refresh()
      if (!response.ok || !Array.isArray(data.friends)) throw new Error()
      friends.value = data.friends
      friendsLoaded.value = true
      friendsUnavailable.value = false
    } catch {
      if (friendRead === read) friendsUnavailable.value = true
    } finally {
      clearTimeout(timeout)
      if (friendRead === read) friendRead = null
    }
  }

  function stopFriendRead() {
    friendRead?.abort()
    friendRead = null
  }

  // 所有写操作携带当前页面的身份标记。切换账号后，旧页面不会误写新账号。
  async function send(method, body) {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    try {
      const headers = {}
      // 只有以前保存过游客岛的浏览器才需要在注册时认领原有进度。
      const guest = localStorage.getItem('island-id')
      if (guest && (!username.value || method === 'logout')) headers['X-Island-Id'] = guest
      const options = { headers, cache: 'no-store', signal: AbortSignal.timeout(12000) }
      if (method) {
        headers['Content-Type'] = 'application/json'
        headers['X-Island-Context'] = context
        options.method = 'POST'
        options.body = JSON.stringify(body)
      }
      const response = await fetch('/api/island' + (method ? '/' + method : ''), options)
      const payload = await response.json()
      const data = payload.home ?? payload
      if (response.status === 409 || (response.status === 401 && username.value)) {
        busy.value = false
        if (await send()) error.value = data.message
        return false
      }
      if ([400, 401, 403, 404, 429].includes(response.status)) {
        error.value = data.message
        return false
      }
      const nextContext = response.headers.get('X-Island-Context')
      if (method === 'friends' && response.ok && context === nextContext && Array.isArray(data.friends)) {
        stopFriendRead()
        friends.value = data.friends
        friendsLoaded.value = true
        friendsUnavailable.value = false
        return true
      }
      if (!response.ok || !data.plots || !nextContext) throw new Error()

      const changed = context && context !== nextContext
      context = nextContext
      username.value = response.headers.get('X-Island-Account')
      skew = data.serverTime - Date.now()
      now.value = data.serverTime
      island.value = data
      offline.value = false
      document.title = data.name + ' · 我的赛博小岛'

      if (changed) {
        stopFriendRead()
        friends.value = []
        friendsLoaded.value = false
        friendsUnavailable.value = false
      }
      if (!method || changed) readFriends()
      if (method === 'register' && body.importGuest) localStorage.removeItem('island-id')
      if (['register', 'login', 'logout'].includes(method)) {
        // 只通知其他标签页重读会话，不在本地存储账号、密码或登录凭据。
        localStorage.setItem('island-account-change', crypto.randomUUID())
      } else if (changed) {
        identityChange.value++
      }
      return payload.destination ?? true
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
    stopFriendRead()
    clearInterval(timer)
    document.removeEventListener('visibilitychange', refresh)
    window.removeEventListener('online', refresh)
    window.removeEventListener('storage', syncAccount)
  })
  return {
    island,
    now,
    busy,
    offline,
    error,
    plots,
    ready,
    request,
    username,
    account,
    visit,
    identityChange,
    life,
    interact,
    harbor,
    friends,
    friendsLoaded,
    friendsUnavailable,
    readFriends,
    updateFriend,
  }
}
