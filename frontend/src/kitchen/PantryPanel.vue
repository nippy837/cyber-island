<script setup>
import { items, groups, cooking, recipeOf, vegetable, ingredientName } from './recipe.js'
import { computed, shallowRef } from 'vue'
import { ChevronRight, Sprout, Coins, CookingPot, Store } from '@lucide/vue'
import {
  ingredientsOf,
  taskOf,
  bowlsOf,
  pantryOf,
  onTable,
  hasIngredients,
  defaultRecipe,
  shiftOf,
  recipes,
} from './pantry.js'
const props = defineProps({
  page: String,
  island: Object,
  now: Number,
  cart: Boolean,
  busy: Boolean,
  loaded: Boolean,
  eating: Boolean,
  chosen: String,
})
const emit = defineEmits(['open', 'act', 'focus'])
const stock = computed(() => ingredientsOf(props.island))
const records = computed(() => pantryOf(props.island))
const key = computed(() => props.chosen || defaultRecipe(props.island))
const recipe = computed(() => recipeOf(props.island, key.value))
const veg = computed(() => vegetable(key.value))
const table = computed(() => onTable(props.island) && !props.cart)
const atWindow = computed(() => recipeOf(props.island, records.value.tableRecipe || 'carrotSoup'))
const shift = computed(() => shiftOf(props.island))
const job = computed(() => taskOf(props.island))
const status = computed(() => cooking(job.value, shift.value, props.now))
const bowls = computed(() => bowlsOf(props.island, key.value))
const made = computed(
  () =>
    records.value.prepared?.[key.value] ??
    (key.value === 'carrotSoup' && !Object.keys(records.value.prepared || {}).length
      ? records.value.made
      : 0),
)
const first = computed(() => records.value.firstMade?.[key.value] || records.value.firstAt)
function act(action) {
  emit('act', action, key.value)
}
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
    <h3>备好的汤</h3>
    <button
      v-for="id in recipes"
      :key="id"
      class="line prepared"
      @click="shift ? $emit('open', 'diner') : $emit('act', 'recipe', id)"
    >
      <img :src="art(vegetable(id))" alt="" />{{ recipeOf(island, id).name }}
      <span>× {{ bowlsOf(island, id) }}</span>
      <ChevronRight :size="18" />
    </button>
  </template>
  <template v-else>
    <div class="stocks menu" aria-label="选择料理">
      <button
        v-for="id in recipes"
        :key="id"
        :aria-pressed="id === key"
        :aria-label="recipeOf(island, id).name"
        :disabled="!!job || !!shift || eating || busy"
        @click="$emit('act', 'select', id)"
      >
        <svg viewBox="0 0 96 72" aria-hidden="true" :class="id">
          <ellipse cx="48" cy="65" rx="35" ry="5" fill="#774a24" opacity=".13" />
          <path
            d="M14 34 C-1 29 1 48 20 49 M82 34 C97 29 95 48 76 49"
            stroke="var(--rim)"
            stroke-width="5"
            fill="none"
          />
          <path
            d="M12 31 Q14 65 48 65 Q82 65 84 31"
            fill="var(--clay)"
            stroke="var(--rim)"
            stroke-width="2"
          />
          <ellipse cx="48" cy="31" rx="35" ry="13" fill="var(--soup)" stroke="#fff5d4" stroke-width="3" />
          <path
            v-if="id === 'pumpkinSoup'"
            d="M48 30 c-8 -1 -5 5 5 3 c14 -4 -5 -10 -18 -4 c-11 7 15 12 29 6"
            fill="none"
            stroke="#fff8d0"
            stroke-width="2.5"
            stroke-linecap="round"
          />
          <g v-else>
            <ellipse cx="29" cy="32" rx="6" ry="4" fill="var(--bits)" />
            <ellipse cx="62" cy="34" rx="7" ry="4" fill="var(--bits)" />
            <path d="M45 33 Q36 34 36 26 Q44 25 45 33 Q47 24 55 26 Q55 33 45 33" fill="#527e31" />
          </g>
          <path
            d="M44 58 q4 -9 8 0 q-4 3 -8 0 M43 53 h.1 M48 51 h.1 M53 53 h.1"
            stroke="var(--rim)"
            stroke-width="3"
            stroke-linecap="round"
            fill="var(--rim)"
          />
          <path
            d="M37 19 q-5 -5 1 -11 M48 19 q-5 -6 1 -14 M59 19 q-5 -5 1 -11"
            fill="none"
            stroke="#d6ab79"
            stroke-width="2.5"
            stroke-linecap="round"
          />
        </svg>
        {{ ingredientName(id) }}<b>{{ bowlsOf(island, id) }} 碗</b>
      </button>
    </div>
    <div class="dish">
      <div>
        <strong>{{ recipe.name }}</strong>
        <small>{{ recipe.method }} · {{ recipe.seconds }} 秒 · 亲密 +{{ recipe.bond }}</small>
      </div>
      <b v-if="recipe.price"><Coins :size="16" />{{ recipe.price }} 金币</b>
    </div>
    <button class="line" @click="$emit('open', 'pantry')">
      <img :src="art(veg)" alt="" />{{ ingredientName(key) }} × {{ recipe.ingredients?.[veg] || 1 }}
      <span>已有 {{ stock[veg] || 0 }}</span
      ><ChevronRight :size="18" />
    </button>
    <button v-if="job && !shift?.pausedAt" class="primary" @click="act(cart ? 'watch' : 'visit')">
      跟拍小猫 · {{ status.left }} 秒
    </button>
    <template v-if="!job && !eating && !shift">
      <template v-if="table">
        <small class="record">窗边餐桌 · {{ atWindow.name }}</small>
        <button class="primary" :disabled="busy" @click="act('drink')">
          在窗边享用 · 亲密 +{{ atWindow.bond }}
        </button>
        <button class="pill full" :disabled="busy" @click="act('store')">收回料理</button>
      </template>
      <template v-else-if="bowls">
        <button class="primary" :disabled="busy" @click="act('eat')">
          给小猫享用 · 亲密 +{{ recipe.bond }}
        </button>
        <div class="actions">
          <button v-if="!onTable(island)" class="pill" :disabled="busy" @click="act('home')">
            {{ cart ? '带回小屋' : '摆上餐桌' }}
          </button>
          <button v-if="loaded" class="pill" :disabled="busy" @click="act('outdoor')">露天享用</button>
        </div>
      </template>
      <button
        v-if="!hasIngredients(island, key)"
        :class="bowls || table ? 'pill full' : 'primary'"
        @click="act('garden')"
      >
        去菜园种{{ ingredientName(key) }}
      </button>
      <button
        v-else
        :class="bowls || table ? 'pill full' : 'primary'"
        :disabled="busy"
        @click="act(cart || !loaded ? 'start' : 'visit')"
      >
        <CookingPot :size="18" />{{ cart || !loaded ? '开始制作' : '去餐车厨房' }}
      </button>
    </template>
    <button
      v-if="shift || (!job && !eating)"
      :class="shift ? 'primary' : 'pill full'"
      @click="$emit('open', 'diner')"
    >
      <Store :size="17" />{{ shift?.pausedAt ? '已暂停 · 营业管理' : shift ? '查看营业情况' : '海边餐厅' }}
    </button>
    <small v-if="made" class="record">
      <template v-if="first">首次做好 {{ new Date(first).toLocaleDateString('zh-CN') }} · </template>共
      {{ made }} 碗
    </small>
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
.prepared + .prepared {
  margin-top: 6px;
}
.menu {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.menu button {
  font-size: 0.9rem;
  gap: 2px;
  padding: 6px 0 9px;
}
.menu button:disabled {
  opacity: 1;
}
.menu b {
  font-size: 0.8rem;
}
.menu svg {
  width: min(70px, 19vw);
}
.carrotSoup {
  --soup: #f48f1c;
  --bits: #ffc04c;
  --clay: #fff2d4;
  --rim: #ba7643;
}
.tomatoSoup {
  --soup: #d93920;
  --bits: #fc7440;
  --clay: #bde5b0;
  --rim: #46805b;
}
.pumpkinSoup {
  --soup: #fbb833;
  --clay: #f5ac4b;
  --rim: #8a592c;
}
.dish {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin: 15px 4px;
}
.dish b {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.89rem;
  white-space: nowrap;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.actions button {
  flex: 1;
  padding: 0 6px;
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
