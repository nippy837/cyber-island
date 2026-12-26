<script setup>
import { computed } from 'vue'
import { ChevronRight, Move, Paintbrush, Sailboat } from '@lucide/vue'
import { items, treasures } from './furnishings.js'
import MovingNumber from '../shared/MovingNumber.vue'

const props = defineProps({
  island: Object,
  busy: Boolean,
  inBag: Boolean,
  gullAway: Boolean,
  fallback: Boolean,
})
const emit = defineEmits(['open', 'loot', 'item', 'move'])
// 服饰集中在有实装预览的衣橱，商店和背包只展示岛上的实物。
const objects = computed(() =>
  Object.keys(items).filter((id) => !items[id].wear && (!props.inBag || props.island.owned.includes(id)))
)
</script>

<template>
  <template v-if="inBag">
    <button class="friends-link arrange-link" @click="emit('open', 'edit')">
      <Paintbrush :size="19" />布置小岛<ChevronRight :size="18" />
    </button>
    <button class="friends-link" @click="emit('open', 'build')">
      建设小岛 · 木材 {{ island.life.wood }} · 贝壳 {{ island.life.shells }}<ChevronRight :size="18" />
    </button>
    <div class="collection">
      <div v-for="(name, key) in treasures" :key="key">
        <img :src="'/art/' + key + '.svg'" alt="" />
        <small>{{ name }}</small>
        <b>{{ island.collection[key] }}</b>
      </div>
    </div>
    <p v-if="!gullAway" class="between">
      海鸥送来了礼物
      <button class="pill" :disabled="busy" @click="emit('loot')">拾取</button>
    </p>
  </template>
  <button class="closet-link" @click="emit('open', 'wardrobe')">
    <img src="/art/hollyBow.svg" width="42" height="42" alt="" />
    猫咪衣橱
    <small v-if="!island.owned.includes('snowCape')">圣诞礼物</small>
    <ChevronRight :size="18" />
  </button>
  <button v-if="inBag && !objects.length" class="primary" @click="emit('open', 'shop')">去挑选装饰</button>
  <template v-else>
    <p class="between">
      {{ inBag ? '我的装饰' : '买下后自动摆放，可移动' }}
      <b><img src="/art/coin.svg" alt="金币" /><MovingNumber :value="island.coins" /></b>
    </p>
    <div class="catalog">
      <div v-for="id in objects" :key="id">
        <img :src="'/art/' + items[id].art" alt="" />
        <strong>{{ items[id].name }}</strong>
        <div v-if="island.owned.includes(id)" class="item-actions">
          <button
            v-if="!fallback"
            class="move"
            :disabled="busy"
            :aria-label="(island.placed.includes(id) ? '移动' : '选址') + items[id].name"
            @click="emit('move', id)"
          >
            <Move :size="16" />{{ island.placed.includes(id) ? '移动' : '选址' }}
          </button>
          <button class="pill" :disabled="busy" @click="emit('item', id)">
            {{ island.placed.includes(id) ? '收起' : '摆放' }}
          </button>
        </div>
        <button
          v-else
          :disabled="busy || island.coins < island.rules.prices[id]"
          class="pill"
          @click="emit('item', id)"
        >
          <img src="/art/coin.svg" alt="金币" />{{ island.rules.prices[id] }} · 购买
        </button>
      </div>
    </div>
    <button
      v-if="fallback && island.placed.includes('boat')"
      class="primary"
      @click="emit('open', 'port')"
    >
      <Sailboat />乘船出海
    </button>
  </template>
</template>
<style scoped>
.closet-link {
  width: 100%;
  padding: 7px 14px;
  background: var(--bg-cell);
  border-radius: 17px;
  color: var(--label);
  gap: 10px;
  margin-bottom: 12px;
}
.closet-link img { margin-right: 2px }
.closet-link small { margin-left: auto; color: var(--accent-text) }
.closet-link svg { margin-left: auto }
.closet-link small + svg { margin-left: 0 }
.catalog > div { gap: 6px; padding-block: 11px }
.catalog > div > img { width: 72px; height: 72px }
.catalog > div:last-child:nth-child(odd) { grid-column: 1 / -1; flex-direction: row; gap: 12px; padding-inline: 12px }
.catalog > div:last-child:nth-child(odd) > :is(.pill,.item-actions) { margin-left: auto }
.item-actions { display: flex; align-items: center; gap: 3px }
.item-actions .move { color: var(--accent-text); font-size: .9rem; gap: 3px; padding: 0 6px; white-space: nowrap }
.item-actions .pill { padding: 0 12px }
@media (max-width: 375px) {
  .catalog > div:last-child:nth-child(odd) { gap: 8px; font-size: .91rem }
  .catalog > div:last-child:nth-child(odd) > img { width: 54px; height: 54px }
  .item-actions .move svg { display: none }
  .item-actions .pill { padding: 0 9px }
}
</style>
