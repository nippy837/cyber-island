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
  notify,
  leave,
}) {
  const people = ref([])
  let timer
  let version = 0
  let lastRead = 0
  let polling = false
  let lastScene = ''
  async function sync(wave = false) {
    const trip = destination.value
    if (!username.value || document.hidden || trip?.expedition || busy.value || (polling && !wave)) return
    const requestId = ++version
    polling = true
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
    if (
      !trip &&
      island.value &&
      (data.revision !== island.value.revision ||
        Date.now() - lastRead >= 60000 ||
        (island.value.life.weatherUntil > 0 && island.value.life.weatherUntil <= now.value))
    ) {
      lastRead = Date.now()
      await request()
    }
    return true
  }
  function leavePage() {
    if (username.value) harbor(null, false, true)
  }
  function reset() {
    version++
    polling = false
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
  })
  onUnmounted(() => {
    clearInterval(timer)
    window.removeEventListener('pagehide', leavePage)
  })
  return { people, wave: () => sync(true) }
}
