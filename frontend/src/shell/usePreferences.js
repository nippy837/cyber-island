import { computed, onUnmounted, ref, watch } from 'vue'
import { setSound, chime, disposeSound } from './sound.js'

export function usePreferences(notify, { island, username }, music) {
  const reduced = ref(false)
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const noMotion = ref(systemMotion.matches)
  const calm = computed(() => reduced.value || noMotion.value)
  // 未选择过的设备先安静进入小岛，显式开过声音的设备仍沿用上一次选择。
  const muted = ref(true)
  const mix = ref(false)
  const selected = computed(() => music.track?.version)
  const sound = computed(() => {
    // 先等账号和曲目确认。已选歌时暂停音乐也保持安静，除非主动打开了自然声。
    if (selected.value) return mix.value
    return !!island.value && (!username.value || !!music.track) && !muted.value
  })

  try {
    reduced.value = localStorage.getItem('calm-island') === '1'
    muted.value = localStorage.getItem('island-nature-muted') !== '0'
  } catch {
    // 受限环境仍跟随系统减少动态的偏好。
  }

  function remember(key, value) {
    try {
      localStorage.setItem(key, value ? '1' : '0')
    } catch {
      notify('本次设置只在当前页面生效')
    }
  }

  function changeMotion() {
    reduced.value = !reduced.value
    remember('calm-island', reduced.value)
  }

  const motionChanged = () => {
    noMotion.value = systemMotion.matches
  }

  // 浏览器需要用户手势才能启动声音。第一次点击或键盘操作即可，无需专门点喇叭。
  let interacted = false
  function activate() {
    if (interacted) return
    interacted = true
    if (sound.value) applySound(true)
  }

  async function applySound(enabled) {
    try {
      await setSound(enabled)
    } catch {
      if (!sound.value) return
      if (selected.value) mix.value = false
      else muted.value = true
      notify('当前浏览器无法播放自然声')
    }
  }

  function toggleSound() {
    const enable = !sound.value
    if (selected.value) mix.value = enable
    else {
      muted.value = !enable
      remember('island-nature-muted', muted.value)
    }
    if (enable) chime()
    notify(enable ? '已开启自然声' : '已关闭自然声')
  }

  watch(selected, () => {
    mix.value = false
  })
  watch(sound, (enabled) => {
    if (interacted) applySound(enabled)
  })
  const events = new AbortController()
  const options = { signal: events.signal }
  systemMotion.addEventListener('change', motionChanged, options)
  window.addEventListener('click', activate, { ...options, once: true })
  window.addEventListener('keydown', activate, { ...options, once: true })
  onUnmounted(() => {
    events.abort()
    disposeSound()
  })
  return { calm, noMotion, sound, changeMotion, toggleSound }
}
