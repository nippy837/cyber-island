import { computed, ref, onUnmounted, watchEffect } from 'vue'
import { climateAt, skies } from './weather.js'
import { setRain } from '../shell/sound.js'
export function useWeather(now, sound, close) {
  const isNight = computed(() => {
    const hour = new Date(now.value + 8 * 3600000).getUTCHours()
    return hour >= 19 || hour < 6
  })
  const preview = ref(null)
  const weatherNow = computed(() => climateAt(now.value))
  const climate = computed(() => preview.value ?? weatherNow.value)
  const sceneNight = computed(() => {
    const sky = preview.value
    if (sky?.hour != null) return sky.hour >= 19 || sky.hour < 6
    return sky?.wonder ? ['blue', 'moon', 'meteor', 'aurora'].includes(sky.wonder) : isNight.value
  })
  let previewTimer

  function previewSky(conditions) {
    clearTimeout(previewTimer)
    preview.value = conditions
    close()
    if (conditions)
      previewTimer = setTimeout(() => {
        preview.value = null
      }, 30000)
  }
  watchEffect(() => {
    if (sound.value) setRain(skies[climate.value.weather].rain)
  })

  const hhmm = computed(() => new Date(now.value + 8 * 3600000).toISOString().slice(11, 16))

  onUnmounted(() => clearTimeout(previewTimer))
  return { isNight, preview, weatherNow, climate, sceneNight, previewSky, hhmm }
}
