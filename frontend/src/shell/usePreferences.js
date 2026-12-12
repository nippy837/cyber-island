import { computed, onUnmounted, ref } from 'vue'
import { setSound, chime } from './sound.js'

export function usePreferences(notify) {
  const sound = ref(false)
  const reduced = ref(false)
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const noMotion = ref(systemMotion.matches)
  const calm = computed(() => reduced.value || noMotion.value)
  function changeMotion() {
    reduced.value = !reduced.value
    try {
      localStorage.setItem('calm-island', reduced.value ? '1' : '0')
    } catch {
      notify('本次设置只在当前页面生效')
    }
  }

  const motionChanged = () => {
    noMotion.value = systemMotion.matches
  }

  async function toggleSound() {
    try {
      await setSound(!sound.value)
      sound.value = !sound.value
      if (sound.value) chime()
      notify(sound.value ? '已开启自然声' : '已关闭自然声')
    } catch {
      notify('当前浏览器无法播放声音')
    }
  }

  try {
    reduced.value = localStorage.getItem('calm-island') === '1'
  } catch {
    // 受限环境仍跟随系统减少动态的偏好。
  }
  systemMotion.addEventListener('change', motionChanged)
  onUnmounted(() => systemMotion.removeEventListener('change', motionChanged))
  return { calm, noMotion, sound, changeMotion, toggleSound }
}
