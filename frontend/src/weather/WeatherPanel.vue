<script setup>
import { seasons, skies, wonders } from './weather.js'
import { Cloud, CloudDrizzle, CloudRain, CloudRainWind, CloudSnow, CloudFog, Moon, Sun } from '@lucide/vue'

defineProps({ current: Object, night: Boolean, previewing: Boolean, loaded: Boolean })
defineEmits(['preview'])

// 配对不同季节，预览时一眼就能看到草木和海色的变化。
const samples = [
  ['summer', 'clear', Sun],
  ['autumn', 'cloudy', Cloud],
  ['spring', 'drizzle', CloudDrizzle],
  ['spring', 'rain', CloudRain],
  ['summer', 'storm', CloudRainWind],
  ['winter', 'snow', CloudSnow],
  ['autumn', 'fog', CloudFog],
]
</script>

<template>
  <div class="sky-panel">
    <div class="island-sky">
      <component
        :is="night && current.weather === 'clear' ? Moon : samples.find((item) => item[1] === current.weather)[2]"
        :size="44"
      />
      <div>
        <strong
          >{{ seasons[current.season] }}季 ·
          {{ night && current.weather === 'clear' ? '晴夜' : skies[current.weather].name }}</strong
        >
        <small>{{ skies[current.weather].hint }}</small>
      </div>
    </div>
    <p>海上的天气随机变化，每 7 天换一季。夏天多阵雨，冬天有机会看到雪。</p>
    <template v-if="loaded">
      <h3>四季预览</h3>
      <div class="samples">
        <button
          v-for="[season, weather, icon] in samples"
          :key="weather"
          @click="$emit('preview', { season, weather })"
        >
          <component :is="icon" :size="29" :class="weather" />
          {{ seasons[season] }} · {{ skies[weather].name }}
        </button>
      </div>
      <h3>自然奇观</h3>
      <div class="samples">
        <button
          v-for="(name, id) in wonders"
          :key="id"
          @click="
            $emit('preview', { season: id === 'aurora' ? 'winter' : 'summer', weather: 'clear', wonder: id })
          "
        >
          {{ name }}
        </button>
      </div>
      <p>点选后可体验 30 秒。点天气旁的「×」就能提前结束，预览不会改变存档、收获或图鉴。</p>
      <button class="primary" v-if="previewing" @click="$emit('preview', null)">结束预览</button>
    </template>
    <p v-else>开启浏览器硬件加速后可以体验雨雪和四季。</p>
  </div>
</template>

<style scoped>
.island-sky {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 18px;
  border-radius: 21px;
  background: var(--bg-cell);
}
.island-sky svg {
  color: var(--accent-text);
}
.island-sky strong {
  font-size: 1.175rem;
}
.island-sky small {
  margin-top: 5px;
  font-size: 0.9rem;
}
h3 {
  font-size: 1.05rem;
  margin: 18px 0 10px;
}
.samples {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 9px;
}
.samples button {
  font-size: 0.9rem;
  background: var(--bg-cell);
  border-radius: 17px;
  padding: 14px 0 11px;
  flex-direction: column;
  gap: 10px;
}
.samples button:hover {
  background: var(--fill-2);
}
.samples svg {
  color: var(--accent-text);
  stroke-width: 1.8;
}
.samples .clear {
  color: #dd8800;
  fill: #ffc951;
}
.samples .cloudy {
  color: var(--label-2);
  fill: var(--fill-2);
}
.samples .storm {
  color: var(--label-2);
}
</style>
