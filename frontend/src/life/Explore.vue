<script setup>
import { computed } from 'vue'
import { ChevronRight, Mountain, TreePine, Waves } from '@lucide/vue'
import { souvenirs } from '../lifeCatalog.js'

const props = defineProps({ life: Object, island: Object, busy: Boolean, act: Function, now: Number })
const emit = defineEmits(['open'])
const routes = [
  ['wild', '无人岛', 10, TreePine],
  ['reef', '珊瑚礁', 12, Waves],
  ['archipelago', '私人群岛', 30, Mountain],
]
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
      <div v-for="[id, title, level, icon] in routes" :key="id" class="life-row">
        <component :is="icon" :size="24" />
        <span>
          <strong>{{ title }}</strong>
          <small v-if="life.souvenirs.includes(id)">已收藏 · {{ souvenirs[id][0] }}</small>
          <small v-else>{{ life.expeditions.includes(id) ? souvenirs[id][1] : '首次到达得钻石' }}</small>
        </span>
        <button
          v-if="life.exploredOn[id] === island.today"
          class="pill"
          :disabled="busy || !ready"
          @click="act('REVISIT', id)"
        >
          再去看看
        </button>
        <button v-else-if="island.level < level" class="life-link" @click="emit('open', 'level')">
          {{ level }} 级开放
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
    <p>
      每条航线每天首次出发带回木材、贝壳和 10 经验，第一次抵达再得 1 钻石。每处还藏着一件纪念物，找到它能得 15
      金币。
    </p>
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
.life-list b {
  display: flex;
  align-items: center;
  font-size: 0.875rem;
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
