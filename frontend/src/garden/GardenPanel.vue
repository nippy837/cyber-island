<script setup>
import { computed, ref } from 'vue'
import { Apple, Sprout } from '@lucide/vue'
import { remaining } from './seeds.js'
const props = defineProps({ island: Object, now: Number, plots: Array, initialPlot: Number, busy: Boolean })
const emit = defineEmits(['harvest', 'action', 'pick'])
const selected = ref(props.initialPlot ?? props.plots.findIndex((plot) => !plot))
const available = computed(() => props.plots[selected.value] === null)
const ripeApples = computed(() => props.island?.appleReadyAt.filter((t) => t <= props.now).length ?? 0)
const nextApple = computed(() =>
  Math.max(0, Math.ceil((Math.min(...props.island.appleReadyAt) - props.now) / 1000)),
)
const full = computed(() => props.plots.every(Boolean))
const seeds = computed(() =>
  Object.entries(props.island.seeds)
    .map(([id, seed]) => ({ id, ...seed }))
    .sort((a, b) => a.seconds - b.seconds),
)
// 在同一块地里连续种到最长花期，只计已成熟的轮次。
const period = computed(() => seeds.value.at(-1).seconds)
const yields = computed(() =>
  seeds.value.map((seed) => {
    const rounds = Math.floor(period.value / seed.seconds)
    return { id: seed.id, name: seed.name, rounds, coins: rounds * seed.reward, xp: rounds * seed.xp }
  }),
)

function revealComparison({ currentTarget: details }) {
  if (!details.open) return
  const calm = details.closest('.calm') || matchMedia('(prefers-reduced-motion: reduce)').matches
  details.scrollIntoView({ block: 'nearest', behavior: calm ? 'instant' : 'smooth' })
}
</script>

<template>
  <div class="plots">
    <div v-for="(p, i) in plots" :key="i" :class="{ vacant: !p }">
      <template v-if="p">
        <img :src="'/art/' + p.kind + '.webp'" :alt="p.name" />
        <span v-if="p.left">{{ remaining(p.left) }}</span>
        <button v-else class="pill" :disabled="busy" @click="emit('harvest', i)">收获</button>
      </template>
      <button
        v-else
        class="plot"
        :aria-pressed="selected === i"
        :disabled="busy"
        @click="selected = i"
      >
        <Sprout :size="28" /><small>第 {{ i + 1 }} 块</small>
      </button>
    </div>
  </div>
  <p aria-live="polite">
    {{ full ? '花圃满了，收获后可以继续种。' : available ? '选一颗种子，免费种进第 ' + (selected + 1) + ' 块花圃。' : '选一块空花圃继续种。' }}
  </p>
  <div class="rows">
    <div v-for="seed in seeds" :key="seed.id">
      <img :src="'/art/' + seed.id + '.webp'" alt="" />
      <span>
        {{ seed.name }} <small class="duration">{{ remaining(seed.seconds) }}</small>
        <small>+{{ seed.reward }} 金币 · +{{ seed.xp }} 经验</small>
      </span>
      <button
        class="pill"
        :disabled="busy || !available"
        @click="emit('action', 'PLANT', seed.id, seed.name + '已种下，雨水会加快开花', false, { plot: selected })"
      >
        种下
      </button>
    </div>
  </div>
  <details class="compare" @toggle="revealComparison">
    <summary>同一花圃种 {{ remaining(period) }}，能收多少？</summary>
    <div v-for="row in yields" :key="row.id">
      <span>{{ row.name }}</span>
      <span>{{ row.rounds }} 次</span>
      <span>{{ row.coins }} 金币</span>
      <span>{{ row.xp }} 经验</span>
    </div>
    <small>按基础花期连续播种计算，雨天和好友浇水会加快开花。</small>
  </details>
  <div class="rows orchard">
    <div>
      <Apple :size="36" color="#e95035" />
      <span
        >全岛苹果<small>{{
          ripeApples
            ? '成熟 ' + ripeApples + ' / ' + island.appleReadyAt.length + ' · 每颗 +' + island.rules.apple.coins + ' 金币'
            : '再等 ' + remaining(nextApple) + '就有苹果了'
        }}</small></span
      >
      <button
        class="pill"
        :disabled="busy || !ripeApples"
        @click="
          emit(
            'pick',
            island.appleReadyAt.findIndex((t) => t <= now),
          )
        "
      >
        摘一颗
      </button>
    </div>
  </div>
</template>

<style scoped>
.plots > .vacant {
  padding: 0;
}
.plot {
  width: 100%;
  flex: 1;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 6px;
  border-radius: inherit;
  transition: background-color var(--motion-press), box-shadow var(--motion-change), scale var(--motion-change) var(--ease-out);
}
.plot[aria-pressed='true'] {
  background: var(--fill-2);
  box-shadow: inset 0 0 0 2px var(--accent-text);
}
.plot[aria-pressed='true'] small {
  color: var(--accent-text);
  font-weight: 600;
}
.duration {
  display: inline-block;
  margin-left: 4px;
  white-space: nowrap;
}
.compare {
  font-size: 0.875rem;
  margin: 6px 4px 0;
}
.compare summary {
  color: var(--accent-text);
  line-height: 1.5;
  padding: 12px 0;
  font-weight: 600;
  cursor: pointer;
}
.compare div {
  display: grid;
  grid-template-columns: 1fr 0.8fr 1fr 1fr;
  padding: 4px 0;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.compare span:first-child {
  text-align: left;
}
.compare small {
  margin: 5px 0 10px;
}
.orchard {
  margin-top: 0;
}
</style>
