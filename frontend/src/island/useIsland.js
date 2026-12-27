import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { exchange, createReader } from './api.js'
import { createMusicApi } from '../music/api.js'
import { createHarbor } from '../social/harbor.js'
import { useFriends } from '../social/useFriends.js'

export function useIsland() {
  const island = shallowRef(null)
  const now = ref(Date.now())
  const busy = ref(false)
  const offline = ref(false)
  const error = ref('')
  const username = ref(null)
  const identityChange = ref(0)
  const musicSession = ref(null)
  let context = null
  let pendingRefresh = false
  let skew = 0
  let timer

  const readPage = createReader(() => context, refresh)
  async function capture() {
    const owner = context
    if (!username.value || !owner) throw new Error('请先登录')
    const { response, payload } = await exchange('album', {}, owner, username.value)
    if (owner !== context) throw new DOMException('账号已切换', 'AbortError')
    if (response.status === 401 || response.status === 409) refresh()
    if (!response.ok || response.headers.get('X-Island-Context') !== owner || !payload.scene)
      throw new Error(payload.message || '暂时没能保存，再试一次吧')
    return payload
  }
  const harbor = createHarbor(() => context, refresh)
  const { readFriends, replace, friends, friendsLoaded, friendsUnavailable } = useFriends(username, readPage)

  // 试玩和正式岛走不同接口，客户端始终只传指令和看到的版本。
  function play(endpoint, command) {
    return send(username.value ? endpoint : 'trial', { ...command, revision: island.value.revision })
  }

  function request(type, value, extras = {}) {
    return type ? play('action', { ...extras, type, value }) : send()
  }

  function account(method, credentials = {}) {
    return send(method, {
      ...credentials,
      ...(method === 'register' && island.value.trial ? { keepTrial: true } : {}),
      revision: island.value.revision,
    })
  }

  function life(type, value = '') {
    if (type === 'WORK') return play('life', { type, work: value })
    const details =
      type === 'AVATAR'
        ? { avatar: value }
        : ['CAT_LOOK', 'CAT_PIN'].includes(type)
          ? { catLook: value }
          : { value }
    return play('life', { type, ...details })
  }

  function interact(username, type, value = '') {
    const selection = type === 'STEAL' ? { crop: value } : { value }
    return send('interact', { username, type, ...selection, revision: island.value.revision })
  }

  function visit(username) {
    return send('visit', { username, revision: island.value.revision })
  }

  function updateFriend(type, username) {
    return send('friends', { type, username })
  }

  // 所有写操作携带当前页面的身份标记。切换账号后，旧页面不会误写新账号。
  async function send(method, body) {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    try {
      const submit = () => exchange(method, body, context, username.value)
      // 两个全新窗口可能都还没有 Cookie。只把首次匿名写入排队，让后一个请求带上已签发的会话。
      const first = method && !username.value && !island.value?.revision
      const { response, payload } =
        first && navigator.locks
          ? await navigator.locks.request(
              'island-first-write',
              { signal: AbortSignal.timeout(12000) },
              submit
            )
          : await submit()
      const data = payload.home ?? payload
      if (method && (response.status === 409 || (response.status === 401 && username.value))) {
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
        replace(data.friends)
        return true
      }
      if (!response.ok || !nextContext) throw new Error()

      // 写入回包只含本次变化的顶层字段，life 如有变化则整体替换。全量读取和换号绝不复用旧存档。
      const partial = method === 'action' || method === 'life'
      const changed = context && context !== nextContext
      if (partial && (changed || !Number.isSafeInteger(data.revision))) {
        pendingRefresh = true
        return false
      }
      const next = partial ? { ...island.value, feedback: null, ...data } : data
      if (!next.plots) throw new Error()
      context = nextContext
      username.value = response.headers.get('X-Island-Account')
      musicSession.value = username.value ? context : null
      // 跨零点的回包可能先于计时器到达，重新读取签到和当天的小岛状态。
      if (partial && new Date(data.serverTime + 28800000).toISOString().slice(0, 10) !== next.today) {
        pendingRefresh = true
      }
      if (data.serverTime) {
        skew = data.serverTime - Date.now()
        now.value = data.serverTime
      }
      island.value = next
      offline.value = false
      const title = next.name + ' · 我的赛博小岛'
      if (document.title !== title) document.title = title

      if (changed) replace()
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
    musicSession.value = null
    if (busy.value) pendingRefresh = true
    else refresh()
  }

  function refresh() {
    if (busy.value) pendingRefresh = true
    else if (!document.hidden) request()
  }
  onMounted(() => {
    refresh()
    timer = setInterval(() => {
      const next = Date.now() + skew
      // 北京时间跨天时更新签到状态，平时倒计时无需轮询服务端。
      if (Math.floor((next + 28800000) / 86400000) !== Math.floor((now.value + 28800000) / 86400000))
        refresh()
      now.value = next
    }, 1000)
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
  return {
    capture,
    // 操作按钮与三维厨房共用同一服务端校时。每秒更新的 now 只驱动普通倒计时。
    serverNow: () => Date.now() + skew,
    island,
    now,
    busy,
    offline,
    error,
    musicSession,
    musicApi: createMusicApi(() => context, refresh),
    readPage,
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
