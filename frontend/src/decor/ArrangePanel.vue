<script setup>
import { computed, ref } from 'vue'
import { Apple, Archive, ChevronRight, RotateCcw, TreeDeciduous, TreePine, Undo2 } from '@lucide/vue'
import { apples, appleTree, buildings, decorations, itemName, items, pines, stored } from './furnishings.js'

const props = defineProps({ island: Object, now: Number, busy: Boolean, loaded: Boolean, run: Function })
const emit = defineEmits(['move', 'open'])
const tab = ref('home')
const confirming = ref(false)
const tabs = { home: '家园', pines: '松树', apples: '苹果', saved: '已收起' }
const homes = computed(() => [...decorations.filter((id) => props.island.owned.includes(id)), ...buildings])
const saved = computed(() => [...homes.value, ...pines, ...apples].filter((id) => stored(props.island, id)))
const groups = computed(() => ({ home: homes.value, pines, apples, saved: saved.value }))
const changed = computed(
  () => props.island.life.hidden.length || Object.keys(props.island.life.layout).length,
)
const hints = {
  home: '长按岛上的物品就能移动。收起后腾出的位置可以放别的物品。',
  pines: '点「移动」可以在岛上找到对应的松树。取消后会回到原位。',
  apples: '苹果会跟着原树移动，也可以单独摆在草地上。收起后仍会成熟，可在「种植」里采摘。',
  saved: '点「放回」回到原处，或点「选址」换个地方。',
}
function detail(id) {
  const { island } = props
  if (stored(island, id)) return '已收起'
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
      <small>小屋、树木和苹果会回到岛上。纪念树会收回纪念册，保留装饰购买记录、小屋等级和生长进度。</small>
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
        <img v-if="items[id] || id === 'house'" :src="'/art/' + (items[id]?.art || 'cabin.svg')" alt="" />
        <TreePine v-else-if="pines.includes(id)" class="pine" />
        <Apple v-else-if="apples.includes(id)" class="fruit" />
        <TreeDeciduous v-else class="tree" />
        <span
          ><strong>{{ itemName(id) }}</strong
          ><small>{{ detail(id) }}</small></span
        >
        <button
          v-if="loaded"
          class="life-link"
          :disabled="busy"
          :aria-label="(stored(island, id) ? '选址' : '移动') + itemName(id)"
          @click="emit('move', id)"
        >
          {{ stored(island, id) ? '选址' : '移动' }}
        </button>
        <button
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
.tree {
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
