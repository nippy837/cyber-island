<script setup>
import { computed } from 'vue'
import { Apple, Sprout } from '@lucide/vue'
import { seeds, remaining } from './seeds.js'
const props = defineProps({ island: Object, now: Number, plots: Array, busy: Boolean })
const emit = defineEmits(['harvest', 'action', 'pick'])
const ripeApples = computed(() => props.island?.appleReadyAt.filter((t) => t <= props.now).length ?? 0)
const nextApple = computed(() =>
  Math.max(0, Math.ceil((Math.min(...props.island.appleReadyAt) - props.now) / 1000)),
)
const full = computed(() => props.plots.every(Boolean))
</script>

<template>
  <div class="plots">
    <div v-for="(p, i) in plots" :key="i">
      <template v-if="p">
        <img :src="'/art/' + p.kind + '.webp'" :alt="p.name" />
        <span v-if="p.left">{{ remaining(p.left) }}</span>
        <button v-else class="pill" :disabled="busy" @click="emit('harvest', i)">收获</button>
      </template>
      <template v-else><Sprout :size="28" /><small>空花圃</small></template>
    </div>
  </div>
  <p>{{ full ? '花圃满了，收获后可以继续种。' : '选一颗种子，免费种进空花圃。' }}</p>
  <div class="rows">
    <div v-for="(seed, id) in seeds" :key="id">
      <img :src="'/art/' + id + '.webp'" alt="" />
      <span
        >{{ seed.name
        }}<small>{{ remaining(seed.seconds) }}开花 · +{{ seed.reward }} 金币 · +{{ seed.xp }} 经验</small></span
      >
      <button
        class="pill"
        :disabled="busy || full"
        @click="emit('action', 'PLANT', id, seed.name + '已种下，雨水会加快开花')"
      >
        种下
      </button>
    </div>
  </div>
  <div class="rows orchard">
    <div>
      <Apple :size="36" color="#e95035" />
      <span
        >全岛苹果<small>{{
          ripeApples
            ? '成熟 ' + ripeApples + ' / 12 · 每颗 +2 金币'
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
