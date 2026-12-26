<script setup>
import { seasons, skies, wonders } from './weather.js'
import { Cloud, CloudDrizzle, CloudRain, CloudRainWind, CloudSnow, CloudFog, Moon, Sun } from '@lucide/vue'

defineProps({ current: Object, night: Boolean, previewing: Boolean, loaded: Boolean })
defineEmits(['preview'])

const light = [
  [6.38, '晨光', '#f7b567', '#fff1ab'],
  [13, '午后', '#68d1fc', '#a8efd9'],
  [18.25, '黄昏', '#fe9370', '#886688'],
  [22, '月夜', '#18295c', '#4376a1'],
]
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
        :is="
          night && current.weather === 'clear' ? Moon : samples.find((item) => item[1] === current.weather)[2]
        "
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

    <template v-if="loaded">
      <div class="times">
        <button
          v-for="[hour, text, a, b] in light"
          :key="hour"
          @click="$emit('preview', { season: current.season, weather: 'clear', hour })"
        >
          <span :style="{ background: 'linear-gradient(' + a + ',' + b + ')' }">
            <Moon v-if="hour > 19" :size="19" />
            <Sun v-else :size="21" /> </span
          >{{ text }}
        </button>
      </div>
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
      <p>预览 30 秒，随时可退出。不会影响存档或收成。</p>
      <button class="primary" v-if="previewing" @click="$emit('preview', null)">结束预览</button>
    </template>
    <p v-else>开启浏览器硬件加速后可以体验雨雪和四季。</p>
  </div>
</template>
<style scoped>
.times { display:grid; grid-template-columns:repeat(4,1fr); gap:7px; margin-top:12px }
.times button { flex-direction:column; gap:6px; background:var(--bg-cell); border-radius:17px; padding:7px 6px 10px; font-size:.86rem }
.times span { width:100%; height:42px; border-radius:12px; display:grid; place-items:center; color:#fff; filter:saturate(.94) }
.times svg { filter:drop-shadow(0 1px 3px #53330640); fill:#fff5bf }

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
