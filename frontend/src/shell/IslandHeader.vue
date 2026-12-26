<script setup>
import { computed, ref } from 'vue'
import {
  ChevronLeft,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Settings,
  X,
} from '@lucide/vue'
import { skies, seasons, wonders } from '../weather/weather.js'
import MovingNumber from '../shared/MovingNumber.vue'
import { portraitIcon } from '../social/appearances.js'
const props = defineProps({
  own: Boolean,
  current: Object,
  destination: Object,
  visiting: Boolean,
  island: Object,
  sound: Boolean,
  soundLabel: String,
  indoor: Boolean,
  floor: Number,
  climate: Object,
  sceneNight: Boolean,
  preview: Object,
  hhmm: String,
})
const emit = defineEmits(['open', 'stopPreview', 'sound', 'floor'])
const balance = ref(null)
const levels = computed(() => {
  const level = props.island?.life.houseLevel ?? 1
  return level >= 5 ? 3 : level >= 3 ? 2 : 1
})
const profileImage = computed(() => portraitIcon(props.current?.life?.avatar, props.current?.life?.catLook))
defineExpose({ balance })
const weatherIcons = {
  clear: Sun,
  cloudy: Cloud,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  storm: CloudRainWind,
  snow: CloudSnow,
  fog: CloudFog,
}
const skyIcon = computed(() =>
  props.climate.weather === 'clear' && props.sceneNight ? Moon : weatherIcons[props.climate.weather]
)
const skyName = computed(() =>
  props.preview?.wonder
    ? wonders[props.preview.wonder]
    : props.climate.weather === 'clear' && props.sceneNight
      ? '晴夜'
      : skies[props.climate.weather].name
)
</script>

<template>
  <header>
    <button v-if="indoor" class="glass door-back" aria-label="出门" @click="emit('open', 'outside')">
      <ChevronLeft :size="19" /> 出门
    </button>
    <button
      v-else
      class="glass profile"
      :aria-label="own ? '我的小岛，修改岛名' : '玩法说明'"
      @click="emit('open', own ? 'profile' : 'guide')"
    >
      <img :src="profileImage" alt="" />
      <span>
        <strong>{{ current?.name || '小满岛' }}</strong>
        <small v-if="own" class="level"
          ><MovingNumber :value="island.level" /> 级 ·
          <MovingNumber :value="island.xp % island.rules.xpPerLevel" />/{{ island.rules.xpPerLevel }}</small
        >
        <small v-else>{{ destination?.expedition ? '远航中' : visiting ? '拜访中' : '试玩' }}</small>
      </span>
    </button>
    <nav v-if="indoor && levels > 1" class="glass floors" aria-label="楼层">
      <button
        v-for="n in levels"
        :key="n"
        :aria-label="n + ' 楼'"
        :aria-pressed="floor === n"
        @click="emit('floor', n)"
      >
        {{ n }}<small>F</small>
      </button>
    </nav>
    <div class="tools">
      <button
        v-if="!indoor"
        class="glass weather"
        :class="{ previewing: preview }"
        :aria-label="preview ? '结束天气预览' : '岛上天气，' + seasons[climate.season] + '季' + skyName"
        @click="preview ? emit('stopPreview') : emit('open', 'weather')"
      >
        <span class="icon-swap">
          <Transition name="icon"
            ><component
              :is="skyIcon"
              :key="climate.weather"
              :size="21"
              :class="climate.weather === 'clear' && sceneNight ? 'moon' : climate.weather"
          /></Transition>
        </span>
        <template v-if="preview">预览<X :size="16" /></template>
        <span v-else class="weather-name">{{ skyName }} · {{ hhmm }}</span>
      </button>
      <button
        v-if="!destination && island"
        ref="balance"
        class="glass balance"
        :aria-label="'金币 ' + island.coins + (own ? '，查看奖励和收支明细' : '，试玩进度')"
        @click="emit('open', own ? 'daily' : 'account')"
      >
        <img src="/art/coin.svg" alt="" />
        <b><MovingNumber :value="island.coins" /></b>
      </button>
      <button class="glass round playing" :aria-label="soundLabel" :title="soundLabel" @click="emit('sound')">
        <component :is="sound ? Volume2 : VolumeX" :size="20" />
      </button>
      <button class="glass round" aria-label="设置" title="设置" @click="emit('open', 'settings')">
        <Settings />
      </button>
    </div>
  </header>
</template>
<style scoped>
.floors { display:flex; padding:2px; border-radius:28px; align-items:center }
.floors button { padding:0; border-radius:50%; font-size:.94rem; gap:1px; transition: background-color var(--motion-change),color var(--motion-change) }
.floors small { font-size:.72rem; color:inherit }
.floors [aria-pressed=true] { background:var(--accent-fill); color:#fff }
@media (max-width: 395px), (orientation:landscape) and (max-height:520px) {
  .floors { position:absolute; left:0; top:56px }
}
@media (orientation:landscape) and (max-height:520px) {
  .floors { left:0; gap:0; top:52px }
  .floors button { min-height:40px; min-width:36px }
}
header { align-items:center; gap:6px }
.door-back { gap:3px; font-size:.94rem; padding:0 17px 0 10px }
.profile { gap:9px; padding:5px 17px 5px 5px; max-width:min(34vw,236px) }
.profile img { width:45px; height:45px }
.profile strong { font-size:1.08rem; line-height:1.35 }
.profile small { line-height:1.4 }
.tools { padding-top:0; gap:8px }
.balance { padding:0 15px 0 8px; font-size:1.02rem; gap:5px }
.balance b { min-width:1ch }
.balance img { height:30px; width:30px }
.weather { top:50%; left:50%; translate:-50% -50%; min-height:44px; align-items:center }
@media (max-width:850px) {
  .weather { position:static; translate:0; padding:0; width:44px; height:44px }
  .weather-name { display:none }
  .weather.previewing { width:auto; padding:0 9px }
}
@media (max-width:620px) {
  .tools { gap:6px }
  .profile { max-width:calc(100vw - 209px); padding:4px 12px 4px 4px; gap:7px }
  .profile img { width:38px; height:38px }
  .profile small { font-size:.71rem }
  .profile strong { font-size:.95rem }
  .balance { padding:0 10px 0 6px; gap:4px; max-width:29vw; font-size:.94rem }
  .balance b { text-overflow:ellipsis; overflow:hidden }
  .balance img { width:25px; height:25px }
  .playing { display:none }
}
@media (max-width:370px) {
  .profile { padding-inline:12px; max-width:99px }
  .profile img {display:none}
  .tools {gap:4px}
}
</style>
