import { computed, onMounted, onUnmounted, ref, watchEffect } from 'vue'
import { usePresence } from './presence.js'
import { chime } from '../shell/sound.js'

export function useVoyage(
  {
    username,
    island,
    now,
    busy,
    offline,
    error,
    harbor,
    request,
    visit,
    interact,
    friends,
    readFriends,
    updateFriend,
  },
  {
    own,
    destination,
    scene,
    calm,
    sound,
    panel,
    dialog,
    close,
    previewSky,
    notify,
    beforeSail,
    loaded,
    replay,
  }
) {
  const sailing = ref('')
  const incoming = computed(() => friends.value.filter((row) => row.status === 'INCOMING').length)
  const friendNotice = ref('')
  let passage, arrival, noticeTimer, friendTimer
  const { people, wave } = usePresence({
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
    leave: () => {
      if (destination.value) {
        close()
        destination.value = null
        scene.value?.reset()
        notify('停靠已结束，欢迎回家')
        request()
      }
    },
  })
  const souvenirFound = computed(() => island.value?.life.souvenirs.includes(destination.value?.expedition))
  const visiting = computed(() => !!destination.value?.username)
  const company = computed(() => people.value.some((p) => p.username !== username.value))
  watchEffect(() => {
    if (loaded.value)
      scene.value.occupants(replay.value ? [] : people.value, destination.value?.username || username.value)
  })

  async function greet() {
    if (dialog.value.open) close()
    if (await wave()) notify('挥了挥手')
  }
  async function give(type, value) {
    if (!visiting.value || busy.value) return false
    const trip = destination.value
    const target = await interact(trip.username, type, value)
    // 慢网时岛主可能已经返航。保留已结算的钱包，不让迟到的回包重新打开好友岛。
    if (!target || trip !== destination.value || sailing.value) return false
    destination.value = target
    if (type === 'WATER') scene.value?.waterCrops()
    if (type === 'STEAL') {
      const index = value.plot
      const firstBed = target.plots.length
      scene.value?.burst(index < firstBed ? 'plot' + index : 'bed:' + (index - firstBed), 'reward')
    }
    if (['FEED', 'FLOWER', 'FISH', 'SHELL'].includes(type)) scene.value?.catReact('gift')
    if (sound.value) chime()
    return true
  }

  // 好友岛只替换可见场景。自己的存档、请求版本和登录状态始终单独保存。
  async function depart(friend) {
    if (!own.value || busy.value || sailing.value) return
    friendNotice.value = ''
    const islandToVisit = await visit(friend)
    if (islandToVisit) crossSea(islandToVisit)
    else readFriends()
  }

  function sailHome(message = '', link = '') {
    if (destination.value && !sailing.value) crossSea(null, message, link)
  }

  function crossSea(target, message = '', link = '') {
    previewSky(null)
    beforeSail()
    const arrive = () => {
      if (target?.expedition && username.value) harbor(null, false, true)
      destination.value = target
      scene.value?.reset()
      if (sound.value) chime()
      if (!target) {
        if (message) notify(message, link)
        request()
      } else if (target.expedition && target.summary) notify(target.summary)
    }
    if (calm.value || !loaded.value) return arrive()
    sailing.value = target ? '前往' + target.name : '返航回家'
    if (target) scene.value.sail()
    passage = setTimeout(arrive, 820)
    arrival = setTimeout(() => {
      sailing.value = ''
    }, 1470)
  }

  function clearFriendNotice() {
    error.value = ''
    friendNotice.value = ''
    clearTimeout(noticeTimer)
  }

  async function manageFriend(type, name) {
    if (!own.value || busy.value) return
    clearFriendNotice()
    if (!(await updateFriend(type, name))) {
      readFriends()
      return
    }
    const accepted = friends.value.some((row) => row.username === name && row.status === 'FRIEND')
    friendNotice.value = accepted
      ? '你们已经是好友了'
      : {
          ADD: '申请已发送，等好友同意吧',
          CANCEL: '申请已取消',
          DECLINE: '已忽略申请',
          REMOVE: '已移除好友',
        }[type]
    if (sound.value && accepted) chime()
    noticeTimer = setTimeout(() => {
      friendNotice.value = ''
    }, 2400)
  }

  onMounted(() => {
    // 好友面板打开时及时同步申请，平时只在前台低频更新红点。
    let lastCheck = Date.now()
    friendTimer = setInterval(() => {
      if (!own.value || busy.value || offline.value || document.hidden) return
      if ((dialog.value.open && panel.value === 'friends') || Date.now() - lastCheck >= 30000) {
        lastCheck = Date.now()
        readFriends()
      }
    }, 5000)
  })
  function cancelPassage() {
    clearTimeout(passage)
    clearTimeout(arrival)
    clearTimeout(noticeTimer)
    sailing.value = ''
  }
  onUnmounted(() => {
    clearInterval(friendTimer)
    cancelPassage()
  })
  return {
    visiting,
    company,
    people,
    greet,
    give,
    sailing,
    incoming,
    clearFriendNotice,
    friendNotice,
    manageFriend,
    depart,
    sailHome,
    crossSea,
    souvenirFound,
    cancelPassage,
  }
}
