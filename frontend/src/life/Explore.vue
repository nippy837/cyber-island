<script setup>
import { computed } from 'vue'
import { ChevronRight, Mountain, TreePine, Waves } from '@lucide/vue'
import { souvenirs } from './catalog.js'

const props = defineProps({ life: Object, island: Object, busy: Boolean, act: Function, now: Number })
const emit = defineEmits(['open'])
const icons = { wild: TreePine, reef: Waves, archipelago: Mountain }
const routes = computed(() => Object.entries(props.island.routes).sort(([, a], [, b]) => a.level - b.level))
const hasBoat = computed(() => props.island.owned.includes('boat'))
const ready = computed(() => props.island.placed.includes('boat'))
</script>

<template>
  <div class="explore">
    <div class="life-cell">
      <div class="life-row">
        <img src="/art/boat.webp" alt="" width="74" height="74" />
        <span>
          <strong>探索过 {{ life.expeditions.length }} 片海域</strong>
          <small>
            {{
              ready
                ? '风正好，帆船已经靠岸。'
                : hasBoat
                  ? '出海前，把船从背包里摆出来。'
                  : '第一次出海，需要一艘帆船。'
            }}
          </small>
        </span>
      </div>
      <button v-if="!ready" class="primary" @click="emit('open', hasBoat ? 'bag' : 'shop')">
        {{ hasBoat ? '去背包摆船' : '去商店买船' }}
      </button>
    </div>
    <h3>选择航线</h3>
    <div class="life-list">
      <div v-for="[id, route] in routes" :key="id" class="life-row">
        <component :is="icons[id]" :size="24" />
        <span>
          <strong>{{ route.name }}</strong>
          <small
            >{{ life.exploredOn[id] === island.today ? '今日已领' : '每日' }} · {{ route.xp }} 经验</small
          >
          <small
            >木材 {{ route.minMaterials }}–{{ route.maxWood }} · 贝壳 {{ route.minMaterials }}–{{
              route.maxShells
            }}</small
          >
          <small v-if="life.souvenirs.includes(id)">已收藏 · {{ route.souvenir }}</small>
          <small v-else>首次收藏 +{{ route.souvenirCoins }} 金币</small>
          <small v-if="life.expeditions.includes(id) && !life.souvenirs.includes(id)">{{
            souvenirs[id][1]
          }}</small>
        </span>
        <button
          v-if="life.exploredOn[id] === island.today"
          class="pill"
          :disabled="busy || !ready"
          @click="act('REVISIT', id)"
        >
          再去看看
        </button>
        <button v-else-if="island.level < route.level" class="life-link" @click="emit('open', 'level')">
          {{ route.level }} 级开放
          <ChevronRight :size="14" />
        </button>
        <button
          v-else-if="id === 'archipelago' && !life.areas.includes(id)"
          class="pill"
          @click="emit('open', 'build')"
        >
          先扩建
        </button>
        <button v-else class="pill" :disabled="busy || !ready" @click="act('EXPLORE', id)">出发</button>
      </div>
    </div>
    <p>每条航线每天首次出发可领经验和物资。首次抵达另得 1 钻石，找到当地纪念物还能领一次金币。</p>
    <button class="life-link" @click="emit('open', 'friends')">
      去好友的小岛坐坐
      <ChevronRight :size="17" />
    </button>
  </div>
</template>

<style scoped>
.life-list svg {
  color: var(--accent-text);
}
.life-link {
  font-size: 0.875rem;
  gap: 3px;
}
.explore > .life-link {
  width: 100%;
  font-size: 0.9375rem;
}
</style>
