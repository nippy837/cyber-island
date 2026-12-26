import { onMounted, onUnmounted, ref, watch } from 'vue'

// 每四秒同步临时角色。写存档时不轮询，回包只对发起时所在的小岛有效。
export function usePresence({
  username,
  island,
  now,
  busy,
  destination,
  sailing,
  harbor,
  request,
  visit,
  offline,
  notify,
  leave,
}) {
  const people = ref([])
  let timer
  let version = 0
  let lastRead = 0
  let polling = false
  let lastScene = ''
  let resumeHost = ''
  async function sync(wave = false) {
    const trip = destination.value
    if (!username.value || document.hidden || trip?.expedition || busy.value || (polling && !wave)) return
    const requestId = ++version
    polling = true
    if (resumeHost && trip?.username === resumeHost) {
      // 离开标签页后停靠可能已过期。沿用登岛流程重验好友、等级与帆船，不回放送信或赠礼。
      resumeHost = ''
      const target = await visit(trip.username)
      if (requestId !== version) return
      polling = false
      if (trip !== destination.value || sailing.value) return
      if (target) destination.value = target
      else if (offline.value) resumeHost = trip.username
      else leave()
      return
    }
    const data = await harbor(trip?.username, wave)
    if (requestId !== version) return
    polling = false
    if (trip !== destination.value || !data || busy.value) return
    if (data.message && trip) {
      leave()
      return
    }
    if (!data.people) return
    const other = data.people.find(
      (p) =>
        p.username !== username.value &&
        p.waving &&
        !people.value.some((old) => old.username === p.username && old.waving),
    )
    if (other) notify(other.username + ' 朝你挥了挥手')
    people.value = data.people
    if (trip && data.destination) {
      const scene = JSON.stringify({ ...data.destination, serverTime: 0 })
      if (lastScene !== scene) destination.value = data.destination
      lastScene = scene
    }
    // 在好友岛也会收到本岛的浇水和偷菜。保持自己下一次操作所用的版本有效。
    const personal = island.value
    const weather = personal?.life.weatherUntil
    if (
      personal &&
      (data.revision !== personal.revision ||
        (!trip && (Date.now() - lastRead >= 60000 || (weather > 0 && weather <= now.value))))
    ) {
      lastRead = Date.now()
      await request()
    }
    return true
  }
  function leavePage() {
    if (username.value) harbor(null, false, true)
  }
  function visibilityChanged() {
    if (document.hidden) {
      resumeHost = destination.value?.username ?? ''
      version++
      polling = false
    } else if (resumeHost && !sailing.value) sync()
  }
  // 前台恢复时先等主岛响应，确保重新登岛使用的是当前账号和最新版本。
  watch(busy, (working) => {
    if (!working && !offline.value && !sailing.value && resumeHost) sync()
  })
  function reset() {
    version++
    polling = false
    resumeHost = ''
    people.value = []
    lastScene = ''
    lastRead = Date.now()
  }
  watch([username, () => destination.value?.name, () => destination.value?.username], reset)
  watch([username, sailing, () => destination.value?.username], () => {
    if (!sailing.value) setTimeout(() => !sailing.value && sync(), 100)
  })
  onMounted(() => {
    timer = setInterval(() => {
      if (!sailing.value) sync()
    }, 4000)
    window.addEventListener('pagehide', leavePage)
    document.addEventListener('visibilitychange', visibilityChanged)
  })
  onUnmounted(() => {
    clearInterval(timer)
    window.removeEventListener('pagehide', leavePage)
    document.removeEventListener('visibilitychange', visibilityChanged)
  })
  return { people, wave: () => sync(true) }
}
