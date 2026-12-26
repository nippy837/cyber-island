<script setup>
import { onMounted, onUnmounted, shallowRef, computed } from 'vue'
import { PawPrint, Expand } from '@lucide/vue'
import { districts, extent, bridges } from '../world/archipelago.js'
import { coast } from '../decor/placement.js'

const props = defineProps({ motion: Function, visiting: Boolean })
defineEmits(['look', 'walk'])
const cat = shallowRef(props.motion?.())
const target = computed(() => ((cat.value?.destination || cat.value?.region) === 'food' ? 'home' : 'food'))
let timer
onMounted(() => {
  if (props.motion)
    timer = setInterval(() => {
      cat.value = props.motion()
    }, 175)
})
onUnmounted(() => clearInterval(timer))

const w = extent.right - extent.left,
  h = extent.front - extent.back
const point = ({ x, z }) => ({
  left: ((x - extent.left) / w) * 100 + '%',
  top: ((z - extent.back) / h) * 100 + '%',
})
const shores = districts.map((island) => {
  const outline = Array.from({ length: 92 }, (_, i) => {
    const angle = (i * Math.PI) / 46
    const r = coast(angle)
    return island.x + r * island.rx * Math.cos(angle) + ',' + (island.z + r * island.rz * Math.sin(angle))
  }).join(' ')
  return { ...island, outline }
})
</script>

<template>
  <div class="chart">
    <svg
      aria-hidden="true"
      width="100%"
      height="100%"
      :viewBox="[extent.left, extent.back, w, h].join(' ')"
      preserveAspectRatio="none"
    >
      <g v-for="{ id, outline } of shores" :key="id" fill="#a8d97a">
        <polygon :points="outline" stroke="#ffffff61" stroke-width="1.65" />
        <polygon :points="outline" stroke="#f6dfa4" stroke-width="0.68" />
      </g>
      <g v-for="{ id, a, b } of bridges" :key="id">
        <path :d="'M' + a + ' L' + b" stroke="#b47945" stroke-width="1.46" />
        <path :d="'M' + a + ' L' + b" stroke="#ffdfa4" stroke-dasharray="0.34 0.1" stroke-width="1.18" />
      </g>
    </svg>
    <button
      v-for="place in shores"
      :key="place.id"
      class="land"
      :style="point(place)"
      @click="$emit('look', place.id)"
    >
      <img :src="place.id === 'food' ? '/art/shop.svg' : '/art/house-3.webp'" alt="" />
      <span>{{ place.name }}</span>
    </button>
    <button class="overview" @click="$emit('look', 'world')"><Expand :size="15" />群岛全景</button>
    <span v-if="cat" class="location" :style="point(cat)" aria-hidden="true"></span>
  </div>
  <div class="across">
    <button @click="$emit('look', 'boardwalk')">木桥</button>
    <button v-if="!visiting" class="primary" @click="$emit('walk', target)">
      <PawPrint :size="18" />{{ target === 'home' ? '带小猫回家' : '带小猫去美食岛' }}
    </button>
  </div>
</template>
<style scoped>
.chart {
  position: relative;
  height: clamp(132px, 22vh, 170px);
  border-radius: 21px;
  overflow: hidden;
  background:
    radial-gradient(ellipse at 35% 80%, #94ece4, transparent 72%),
    linear-gradient(153deg, #4cc3de, #81e1e0 75%, #45c6d1);
}
.chart > svg {
  position: absolute;
  inset: 0;
}
.land,
.overview {
  position: absolute;
  color: #15435a;
  font-size: 0.88rem;
}
.land {
  translate: -50% -56%;
  gap: 0;
  flex-direction: column;
}
.land img {
  width: 54px;
  height: 52px;
  object-fit: contain;
  filter: drop-shadow(0 2px 2px #3c4b303d);
}
.land span,
.overview {
  background: #fffffff2;
  padding: 3px 11px;
  box-shadow: 0 2px 6px #21421a20;
  border-radius: 20px;
  white-space: nowrap;
}
.overview {
  right: 8px;
  top: 7px;
  min-height: 33px;
  font-size: 0.8rem;
}
.across {
  display: flex;
  gap: 7px;
  margin: 9px 0 12px;
}
.across button:first-child {
  flex: 1;
  background: var(--bg-cell);
  border-radius: 23px;
}
.across button:last-child {
  flex: 2;
  margin: 0;
  min-height: 46px;
  font-size: 1rem;
}
.location {
  position: absolute;
  width: 12px;
  height: 12px;
  background: #ef6b28;
  border: 2px solid white;
  translate: -50% -50%;
  border-radius: 100%;
  box-shadow: 0 0 0 4px #ff7c3938;
  pointer-events: none;
}
</style>
