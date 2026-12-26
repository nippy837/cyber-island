<script setup>
import { items, groups } from './recipe.js'
import { computed, shallowRef } from 'vue'
import { ChevronRight, Sprout } from '@lucide/vue'
import { ingredientsOf, taskOf, bowlsOf, pantryOf, onTable, hasCarrot } from './pantry.js'
const props = defineProps({
  page: String,
  island: Object,
  now: Number,
  cart: Boolean,
  busy: Boolean,
  loaded: Boolean,
  eating: Boolean,
})
defineEmits(['open', 'act', 'focus'])
const stock = computed(() => ingredientsOf(props.island))
const records = computed(() => pantryOf(props.island))
const recipe = computed(() => props.island.rules?.recipes?.carrotSoup)
const job = computed(() => taskOf(props.island))
const bowls = computed(() => bowlsOf(props.island))
const selected = shallowRef(items[0])
const cameras = [
  ['auto', '跟拍小猫'],
  ['wide', '厨房全景'],
  ['sink', '洗菜池'],
  ['board', '切菜板'],
  ['pot', '珐琅锅'],
  ['dish', '汤碗'],
  ['window', '窗外小岛'],
]
const art = (id) => '/art/' + id + '.svg'
</script>
<template>
  <div v-if="page === 'shots'" class="grid">
    <button class="pill" v-for="[id, name] in cameras" :key="id" @click="$emit('focus', id)">
      {{ name }}
    </button>
  </div>
  <template v-else-if="page === 'pantry'">
    <section v-for="group in groups" :key="group">
      <h3>{{ group }}</h3>
      <div class="stocks">
        <button
          v-for="item in items.filter((i) => i[2] === group && (i[0] !== 'vegetable' || stock.vegetable))"
          :key="item[0]"
          :aria-pressed="selected === item"
          @click="selected = item"
        >
          <Sprout v-if="item[0] === 'vegetable'" :size="38" /><img v-else :src="art(item[0])" alt="" />
          {{ item[1] }}<b>× {{ stock[item[0]] || 0 }}</b>
        </button>
      </div>
    </section>
    <p>{{ selected[3] }}</p>
    <button class="line" @click="$emit('open', 'recipe')">
      <img src="/art/soup.svg" alt="" />暖心胡萝卜汤 <span>× {{ bowls }}</span
      ><ChevronRight :size="18" />
    </button>
  </template>
  <template v-else>
    <div class="dish">
      <img src="/art/soup.svg" alt="" />
      <div>
        <strong>{{ recipe?.method || '炖煮' }} · {{ recipe?.seconds || 32 }} 秒</strong>
        <small>库存 {{ bowls }} 碗 {{ onTable(island) ? ' · 餐桌上 1 碗' : '' }}</small>
      </div>
    </div>
    <button class="line" @click="$emit('open', 'pantry')">
      <img src="/art/carrot.svg" alt="" />胡萝卜 × {{ recipe?.ingredients?.carrot || 1 }}
      <span>已有 {{ stock.carrot || 0 }}</span
      ><ChevronRight :size="18" />
    </button>
    <template v-if="job">
      <button class="primary" @click="$emit('act', cart ? 'watch' : 'visit')">
        跟拍小猫 · {{ Math.max(0, Math.ceil((job.readyAt - now) / 1000)) }} 秒
      </button>
    </template>
    <template v-else-if="!eating">
      <template v-if="onTable(island) && !cart">
        <button class="primary" :disabled="busy" @click="$emit('act', 'drink')">
          在窗边享用 · 亲密 +{{ recipe?.bond || 3 }}
        </button>
        <button class="pill full" :disabled="busy" @click="$emit('act', 'store')">收回料理</button>
      </template>
      <template v-else-if="bowls">
        <button class="primary" :disabled="busy" @click="$emit('act', 'eat')">
          给小猫享用 · 亲密 +{{ recipe?.bond || 3 }}
        </button>
        <button class="pill full" v-if="!onTable(island)" :disabled="busy" @click="$emit('act', 'home')">
          {{ cart ? '带回小屋' : '摆上餐桌' }}
        </button>
      </template>
      <button
        v-if="!hasCarrot(island)"
        :class="bowls || onTable(island) ? 'pill full' : 'primary'"
        @click="$emit('act', 'garden')"
      >
        去菜园种胡萝卜
      </button>
      <button
        v-else
        :class="bowls || onTable(island) ? 'pill full' : 'primary'"
        :disabled="busy"
        @click="$emit('act', cart || !loaded ? 'start' : 'visit')"
      >
        {{ cart || !loaded ? '开始制作' : '去餐车厨房' }}
      </button>
    </template>
    <small v-if="records.made" class="record"
      >首次做好 {{ new Date(records.firstAt).toLocaleDateString('zh-CN') }} · 共 {{ records.made }} 碗 ·
      普通</small
    >
  </template>
</template>
<style scoped>
h3 {
  font-size: 14px;
  margin: 9px 0;
  color: var(--label-2);
}
.grid,
.stocks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.stocks {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.stocks button,
.line {
  border-radius: 18px;
  background: var(--bg-cell);
  font-size: 0.95rem;
}
.stocks button {
  flex-direction: column;
  gap: 3px;
  padding: 10px 0;
  min-width: 0;
}
.stocks button[aria-pressed='true'] {
  box-shadow: inset 0 0 0 2px var(--accent-fill);
}
.stocks img,
.line img {
  width: 39px;
  height: 39px;
}
span,
b {
  color: var(--accent-text);
}
.line {
  width: 100%;
  padding: 9px 12px;
  gap: 9px;
}
.line span {
  margin-left: auto;
}
.dish {
  display: flex;
  align-items: center;
  gap: 18px;
  justify-content: center;
  margin: 0 auto 14px;
}
.dish img {
  width: 108px;
}
small {
  display: block;
  margin-top: 7px;
}
.full,
.record {
  width: 100%;
  text-align: center;
  margin-top: 11px;
}
</style>
