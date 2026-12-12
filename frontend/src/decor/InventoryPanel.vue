<script setup>
import MovingNumber from '../shared/MovingNumber.vue'
import { ChevronRight, Paintbrush, Sailboat } from '@lucide/vue'
import { items, treasures, wardrobeHint } from './furnishings.js'
defineProps({ island: Object, busy: Boolean, inBag: Boolean, gullAway: Boolean, fallback: Boolean })
const emit = defineEmits(['open', 'loot', 'item'])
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
    <p class="between">
      海鸥的礼物 · 每件 +{{ island.rules.gullXp }} 经验
      <small v-if="gullAway">一小时内随机飞回</small>
      <button v-else class="pill" :disabled="busy" @click="emit('loot')">拾取</button>
    </p>
  </template>
  <div v-if="inBag && !island.owned.length">
    <button class="primary" @click="emit('open', 'shop')">去商店挑选装饰</button>
  </div>
  <template v-else>
    <p class="between">
      {{ inBag ? '收起的装饰随时可以放回。' : '买下后自动摆放或穿戴。'
      }}<b><img src="/art/coin.svg" alt="金币" /><MovingNumber :value="island.coins" /></b>
    </p>
    <div class="catalog">
      <template v-for="(item, id) in items" :key="id">
        <div v-if="!inBag || island.owned.includes(id)">
          <img :src="'/art/' + item.art" alt="" />
          <strong>{{ item.name }}</strong>
          <small v-if="item.wear && island.placed.includes(id)" role="status">穿戴中</small>
          <small v-else-if="item.hint">{{ wardrobeHint(id, island.placed) }}</small>
          <button v-if="island.owned.includes(id)" class="pill" :disabled="busy" @click="emit('item', id)">
            {{ island.placed.includes(id) ? item.remove || '收起' : item.wear || '摆放' }}
          </button>
          <button v-else :disabled="busy || island.coins < island.rules.prices[id]" class="pill" @click="emit('item', id)">
            <img src="/art/coin.svg" alt="金币" />{{ island.rules.prices[id] }} · 购买
          </button>
        </div>
      </template>
    </div>
    <button v-if="fallback && island.placed.includes('boat')" class="primary" @click="emit('open', 'friends')">
      <Sailboat />乘船拜访
    </button>
    <p
      v-if="
        !inBag &&
        Object.keys(items).some((id) => !island.owned.includes(id) && island.coins < island.rules.prices[id])
      "
    >
      签到、完成待办或收获花果都能赚金币。
    </p>
  </template>
</template>
