<script setup>
import { computed, ref } from 'vue'
import {
  Apple, Archive, Armchair, ChevronRight, Fence, Fish, Mailbox, Mountain, RotateCcw, ShipWheel,
  Store, Sun, Telescope, TowerControl, TreeDeciduous, TreePine, Trees, Umbrella, Undo2, Utensils,
  Waves, WavesLadder,
} from '@lucide/vue'
import {
  apples, appleTree, buildings, canStow, coastItems, decorations, fences, foodItems, itemName, items,
  pines, stored, unlocked,
} from './furnishings.js'
import { nearIsland } from './placement.js'

const props = defineProps({ island: Object, now: Number, busy: Boolean, loaded: Boolean, run: Function })
const emit = defineEmits(['move', 'open'])
const tab = ref('home')
const confirming = ref(false)
const tabs = { home: '家园', food: '美食岛', coast: '海岸', trees: '树木', saved: '收纳' }
const art = { house: 'cabin.svg', plots: 'daisy.webp', garden: 'carrot.svg' }
const icons = {
  lighthouse: TowerControl, mailbox: Mailbox, jetty: ShipWheel, umbrella: Umbrella,
  towel: Sun, tank: Fish, forest: Trees, spring: WavesLadder, observatory: Telescope,
  aquarium: Waves, archipelago: Mountain,
  foodCart: Store, foodTree: TreeDeciduous, foodBench: Armchair, foodTable0: Utensils, foodTable1: Utensils,
}
function placedArea(id) {
  const pose = props.island.life.layout[id]
  if (!pose || stored(props.island, id)) return
  const [x, z] = pose.split(',').map(Number)
  return nearIsland(x, z)
}
const groups = computed(() => {
  const owned = (id) => unlocked(props.island, id)
  const home = [...buildings, ...decorations.filter(owned), ...fences]
  const coast = coastItems.filter(owned)
  const trees = ['tree0', 'tree1', 'goalTree', ...pines, ...apples].filter(owned)
  const all = [...home, ...coast, ...trees]
  const food = [...foodItems, ...all.filter((id) => placedArea(id) === 'food')]
  const saved = [...all, ...foodItems].filter((id) => stored(props.island, id))
  home.push(...foodItems.filter((id) => placedArea(id) === 'home'))
  return { home, food, coast, trees, saved }
})
const changed = computed(
  () => props.island.life.hidden.length || Object.keys(props.island.life.layout).length,
)
const hints = {
  home: '长按建筑就能拖动。遇到邻居，先预览让位再保存。',
  food: '移动摆件时切到美食岛，点空地即可选址。',
  coast: '建好的海岛也能移动。鱼缸里有鱼时，可以在这里选址。',
  trees: '苹果跟着树走，也能单独放在草地上。收起后仍会成熟。',
  saved: '点「放回」回到原处，或点「选址」换个地方。',
}
function detail(id) {
  const { island } = props
  if (stored(island, id)) return '已收起'
  if (foodItems.includes(id) && placedArea(id) === 'home') return '家园主岛'
  if (!foodItems.includes(id) && placedArea(id) === 'food') return '美食岛'
  if (apples.includes(id)) {
    const onGround = !!island.life.layout[id]
    const tree = appleTree(id)
    const place = onGround ? '草地' : stored(island, tree) ? '随树收起' : itemName(tree)
    return place + ' · ' + (island.appleReadyAt[apples.indexOf(id)] <= props.now ? '成熟' : '生长中')
  }
  if (id.startsWith('tree')) {
    const count = apples.filter(
      (key) => appleTree(key) === id && !island.life.layout[key] && !stored(island, key),
    ).length
    return '树上有 ' + count + ' 颗苹果'
  }
  if (id === 'house') return '第 ' + island.life.house + ' 阶'
  if (id === 'throne') return '点椅子请小猫入座'
  if (id === 'boat') return items.boat.hint
  if (id === 'plots') return '花圃 · ' + island.plots.length + ' 格'
  if (id === 'garden') return '菜地 · ' + island.farm.beds.length + ' 块'
  if (id === 'jetty') return '沿海岸选址'
  return island.life.layout[id] ? '已移动' : '初始位置'
}
async function reset() {
  if (await props.run('RESET_LAYOUT')) confirming.value = false
}
</script>

<template>
  <div class="isle-life arrangement">
    <div class="tools-row">
      <button class="life-link" :disabled="busy || !island.life.canUndo" @click="run('UNDO_LAYOUT')">
        <Undo2 :size="17" />撤销上次调整
      </button>
      <button class="life-link" :disabled="busy || !changed" @click="confirming = !confirming">
        <RotateCcw :size="16" />恢复初始布局
      </button>
    </div>
    <div v-if="confirming" class="life-cell">
      <strong>恢复初始布局？</strong>
      <small>建筑、树木和苹果将归位，纪念树收回纪念册。保留购买记录、扩建和生长进度。</small>
      <div class="tools-row">
        <button class="life-link" @click="confirming = false">取消</button>
        <button class="pill" :disabled="busy" @click="reset">确认恢复</button>
      </div>
    </div>
    <div class="life-tabs" role="group" aria-label="布置分类">
      <button v-for="(label, key) in tabs" :key="key" :aria-pressed="tab === key" @click="tab = key">
        {{ label }}
      </button>
    </div>
    <small class="life-note">{{
      loaded ? hints[tab] : '开启浏览器硬件加速后可以移动物品。收起和放回仍可使用。'
    }}</small>
    <div v-if="groups[tab].length" class="life-list">
      <div v-for="id in groups[tab]" :key="id" class="life-row" :class="{ stored: stored(island, id) }">
        <img v-if="items[id] || art[id]" :src="'/art/' + (items[id]?.art || art[id])" alt="" />
        <component v-else-if="icons[id]" :is="icons[id]" class="feature" />
        <Fence v-else-if="fences.includes(id)" class="feature" />
        <TreePine v-else-if="pines.includes(id)" class="pine" />
        <Apple v-else-if="apples.includes(id)" class="fruit" />
        <TreeDeciduous v-else class="tree" />
        <span
          ><strong>{{ itemName(id) }}</strong
          ><small>{{ detail(id) }}</small></span
        >
        <button
          v-if="loaded"
          :class="canStow(id) ? 'life-link' : 'pill'"
          :disabled="busy"
          :aria-label="(stored(island, id) ? '选址' : '移动') + itemName(id)"
          @click="emit('move', id)"
        >
          {{ stored(island, id) ? '选址' : '移动' }}
        </button>
        <button
          v-if="canStow(id)"
          class="pill"
          :disabled="busy"
          :aria-label="(stored(island, id) ? '放回' : '收起') + itemName(id)"
          @click="run(stored(island, id) ? 'RESTORE' : 'STOW', id)"
        >
          {{ stored(island, id) ? '放回' : '收起' }}
        </button>
      </div>
    </div>
    <div v-else class="life-empty">
      <Archive :size="32" /><strong>还没有收起的物品</strong>
      <small>把物品收起来，想用时再拿出来。</small>
    </div>
    <button v-if="island.life.archivedGoals" class="life-row life-cell more" @click="emit('open', 'trees')">
      <TreeDeciduous class="tree" /><span
        >摆放纪念树<small>已长成 {{ island.life.archivedGoals }} 棵</small></span
      >
      <ChevronRight :size="18" />
    </button>
    <button v-if="tab === 'home'" class="life-row life-cell more" @click="emit('open', 'shop')">
      <img src="/art/shop.svg" alt="" /> <span>去商店挑选装饰</span> <ChevronRight :size="18" />
    </button>
  </div>
</template>

<style scoped>
.tools-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 3px;
}
.tools-row button:disabled {
  color: var(--label-2);
  opacity: 0.65;
}
.arrangement .life-tabs {
  margin-top: 5px;
  --count: 5;
}
.arrangement .life-tabs:has(button:nth-child(5)) {
  --count: 5;
}
.arrangement .life-tabs:has(button:nth-child(5)[aria-pressed='true']) {
  --active: 4;
}
.arrangement img,
.arrangement .life-list svg {
  width: 34px;
  height: 36px;
  flex: none;
}
.arrangement .life-list svg {
  padding: 4px;
  stroke-width: 1.8;
}
.pine,
.tree,
.feature {
  color: var(--accent-text);
  fill: var(--fill-2);
}
.fruit {
  color: var(--error);
  fill: var(--fill-2);
}
.stored > img,
.stored > svg {
  opacity: 0.5;
}
.arrangement .life-list .life-row {
  gap: 6px;
}
.life-list .life-row small {
  font-size: 0.78rem;
  line-height: 1.4;
}
.more {
  margin: 14px 0 0;
}
@media (max-width: 374px) {
  .arrangement .life-list img,
  .arrangement .life-list svg {
    width: 27px;
  }
  .arrangement .life-link {
    font-size: 0.875rem;
    padding: 0 4px;
  }
  .arrangement .pill {
    padding: 0 11px;
  }
  .arrangement .life-row strong {
    font-size: 0.9375rem;
  }
}
</style>
