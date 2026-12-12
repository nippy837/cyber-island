<script setup>
import { computed, ref } from 'vue'
import {
  PencilLine,
  UserRound,
  ChevronRight,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  Sun,
  Moon,
  Plus,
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
  accountLabel: String,
  climate: Object,
  sceneNight: Boolean,
  preview: Object,
  hhmm: String,
})
const emit = defineEmits(['open', 'stopPreview', 'sound'])
const balance = ref(null)
const profileImage = computed(() => portraitIcon(props.current?.life?.avatar))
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
  props.climate.weather === 'clear' && props.sceneNight ? Moon : weatherIcons[props.climate.weather],
)
const skyName = computed(() =>
  props.preview?.wonder
    ? wonders[props.preview.wonder]
    : props.climate.weather === 'clear' && props.sceneNight
      ? '晴夜'
      : skies[props.climate.weather].name,
)
</script>

<template>
  <header>
    <button
      class="glass profile"
      :aria-label="own ? '我的小岛，修改岛名' : '玩法说明'"
      @click="emit('open', own ? 'profile' : 'guide')"
    >
      <img :src="profileImage" alt="" />
      <span>
        <strong>{{ current?.name || '小满岛' }} <PencilLine v-if="own" :size="15" /></strong>
        <small v-if="own" class="level"
          ><MovingNumber :value="island.level" /> 级 · <span class="xp-label">经验 </span
          ><MovingNumber :value="island.xp % island.rules.xpPerLevel" />/{{ island.rules.xpPerLevel }}</small
        >
        <small v-else>{{
          destination?.expedition ? '远航探索中' : visiting ? '拜访中 · ' + destination.level + ' 级' : '游客漫游'
        }}</small>
      </span>
    </button>
    <button v-if="own" class="glass account-entry" :disabled="!island" @click="emit('open', 'account')">
      <UserRound :size="17" /><span>{{ accountLabel }}</span
      ><ChevronRight :size="15" />
    </button>
    <button
      class="glass weather"
      :class="{ previewing: preview }"
      :aria-label="preview ? '结束天气预览' : '岛上天气，' + seasons[climate.season] + '季' + skyName"
      @click="preview ? emit('stopPreview') : emit('open', 'weather')"
    >
      <span class="icon-swap"
        ><Transition name="icon">
          <component
            :is="skyIcon"
            :key="climate.weather"
            :size="22"
            :class="climate.weather === 'clear' && sceneNight ? 'moon' : climate.weather"
          /> </Transition
      ></span>
      <span>{{ seasons[climate.season] }} · {{ skyName }}</span>
      <template v-if="preview"><i />预览<X :size="16" /></template>
      <template v-else
        ><i /><time>{{ hhmm }}</time></template
      >
    </button>
    <div class="tools">
      <button
        v-if="own"
        ref="balance"
        class="glass balance"
        :aria-label="'金币 ' + (island?.coins ?? 0) + '，查看签到奖励和收支明细'"
        @click="emit('open', 'daily')"
      >
        <img src="/art/coin.svg" alt="" />
        <b><MovingNumber :value="island.coins" /></b>
        <Plus :size="17" :stroke-width="3" />
      </button>
      <button
        class="glass round"
        :aria-label="soundLabel"
        :title="soundLabel"
        @click="emit('sound')"
      >
        <span class="icon-swap"
          ><Transition name="icon"><Volume2 v-if="sound" /><VolumeX v-else /></Transition
        ></span>
      </button>
      <button class="glass round" aria-label="设置" title="设置" @click="emit('open', 'settings')">
        <Settings />
      </button>
    </div>
  </header>
</template>
