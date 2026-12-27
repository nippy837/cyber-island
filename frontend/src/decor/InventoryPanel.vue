<script setup>
import { computed } from 'vue'
import { ChevronRight, Paintbrush } from '@lucide/vue'
import { decorations, items, treasures } from './furnishings.js'
import MovingNumber from '../shared/MovingNumber.vue'

const props = defineProps({
  island: Object,
  busy: Boolean,
  inBag: Boolean,
  gullAway: Boolean,
})
const emit = defineEmits(['open', 'loot', 'item'])
// 商店负责购买，已拥有的岛上物件统一在布置里移动、收起或放回。
const offers = computed(() => decorations.filter((id) => !props.island.owned.includes(id)))
</script>

<template>
  <template v-if="inBag">
    <p class="between"><b>木材 {{ island.life.wood }}</b><b>贝壳 {{ island.life.shells }}</b></p>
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
  <button v-if="inBag || offers.length < decorations.length" class="friends-link" @click="emit('open', 'edit')">
    <Paintbrush :size="19" />布置小岛<small v-if="offers.length < decorations.length">已购 {{ decorations.length - offers.length }} 件</small>
    <ChevronRight :size="18" />
  </button>
  <button v-if="!inBag" class="closet-link" @click="emit('open', 'wardrobe')">
    <img src="/art/hollyBow.svg" width="42" height="42" alt="" />
    猫咪衣橱
    <small v-if="!island.owned.includes('snowCape')">圣诞礼物</small>
    <ChevronRight :size="18" />
  </button>
  <template v-if="!inBag && offers.length">
    <p class="between">
      买下后自动摆放
      <b><img src="/art/coin.svg" alt="金币"/><MovingNumber :value="island.coins" /></b>
    </p>
    <div class="catalog">
      <div v-for="id in offers" :key="id">
        <img :src="'/art/' + items[id].art" alt="" />
        <strong>{{ items[id].name }}</strong>
        <button
          :disabled="busy || island.coins < island.rules.prices[id]"
          class="pill"
          :aria-label="'购买' + items[id].name + '，' + island.rules.prices[id] + ' 金币'"
          @click="emit('item', id)"
        >
          <img src="/art/coin.svg" alt="金币" />{{ island.rules.prices[id] }} · 购买
        </button>
      </div>
    </div>
  </template>
  <p v-else-if="!inBag">所有摆件都已买齐，在「布置小岛」里给它们选个好位置吧。</p>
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
.catalog > div:last-child:nth-child(odd) > .pill { margin-left: auto }
@media (max-width: 375px) {
  .catalog > div:last-child:nth-child(odd) { gap: 8px; font-size: .91rem }
  .catalog > div:last-child:nth-child(odd) > img { width: 54px; height: 54px }
}
</style>
