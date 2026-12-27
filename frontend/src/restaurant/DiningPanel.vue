<script setup>
import { computed, ref } from 'vue'
import { Check, ChevronRight, Coins, Star, Utensils, Heart } from '@lucide/vue'
import { labels, names } from './useRestaurant.js'
const p = defineProps({ d: Object, island: Object, page: String, now: Number, busy: Boolean })
defineEmits(['open', 'observe'])
const k = computed(() => p.island.farm.kitchen)
const s = computed(() => p.d.shift.value)
const report = computed(() => p.d.restaurant.value?.report)
const friends = computed(() => p.d.restaurant.value?.friends || {})
const choices = computed(() => p.d.stock())
const noTables = computed(() => ['foodTable0', 'foodTable1'].every((id) => p.island.life.hidden?.includes(id)))
const selected = ref(choices.value.filter((r) => r.prepared + r.raw).map((r) => r.id))
function toggle(id) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((x) => x !== id)
    : [...selected.value, id]
}
const atBench = p.d.place.value === 'foodBench'
const seat = p.d.seatIndex
const rank = (n) =>
  ['初次见面', '熟悉面孔', '餐厅常客', '好朋友', '亲密伙伴'][[4, 12, 25, 50].filter((x) => n >= x).length]
const favorite = computed(() => Object.entries(report.value?.sold || {}).sort((a, b) => b[1] - a[1])[0]?.[0])
</script>
<template>
  <div class="dining">
    <template v-if="page === 'patio'">
      <div class="row">
        <b>{{ atBench ? '海景长椅' : '露台餐桌 ' + (Number(d.place.value.at(-1)) + 1) }}</b>
        <button
          v-for="i in atBench ? 2 : 4"
          :key="i"
          :aria-label="'座位 ' + i"
          :class="{ chosen: seat === i - 1 }"
          @click="seat = i - 1"
        >
          {{ i }}
        </button>
      </div>
      <button class="pill" @click="d.sit('rest')">陪小猫看海</button>
      <button class="pill" @click="d.sit('tea')">喝一杯水</button>
      <button class="pill" v-if="k.ingredients.apple" @click="d.sit('apple', 'apple')">
        吃苹果 · 亲密 +1
      </button>
      <template v-if="!atBench">
        <button
          class="pill"
          v-for="r in choices.filter((x) => x.prepared)"
          :key="r.id"
          @click="d.sit('eat', r.id)"
        >
          享用{{ r.name }} · 亲密 +{{ r.bond }}
        </button>
      </template>
      <button class="primary" @click="$emit('open', 'diner')">海边餐厅 <ChevronRight :size="17" /></button>
    </template>
    <template v-else-if="page === 'receipt' && report">
      <div class="paper">
        <small>海 风 小 馆　·　今 日 收 银</small>
        <strong>+{{ report.income + report.tips }} 金币</strong>
        <span
          >接待 {{ report.guests }} 位　·　售出
          {{ Object.values(report.sold).reduce((a, b) => a + b, 0) }} 碗</span
        >
        <hr />
        <div v-for="r in choices.filter((x) => report.sold[x.id])" :key="r.id" class="row">
          <img :src="'/art/' + r.veg + '.svg'" alt="" />{{ r.name
          }}<Star v-if="favorite === r.id" fill="#feaf32" :size="16" /><b>× {{ report.sold[r.id] }}</b>
        </div>
        <hr />
        <div class="row">
          营业收入<b>{{ report.income }}</b>
        </div>
        <div class="row">
          小费<b>{{ report.tips }}</b>
        </div>
        <div v-if="report.guests" class="row">
          平均满意度<b>{{ report.satisfaction }}%</b>
        </div>
        <div v-if="report.flowers" class="row">
          收到小花<b>{{ report.flowers }} 朵</b>
        </div>
        <div v-for="(gain, key) in report.bond" :key="key" class="row">
          <Heart :size="16" fill="#fa927a" />{{ names[key] }}<b>好感 +{{ gain }}</b>
        </div>
      </div>
      <button class="primary" @click="$emit('open', 'diner')">再看菜单</button>
    </template>
    <template v-else-if="s">
      <div class="row">
        <b>{{ s.pausedAt ? '午休中' : s.closing ? '准备打烊' : '营业中' }}</b>
        <span>已入账 {{ s.tally.income + s.tally.tips }} 金币</span>
      </div>
      <button class="dish" v-for="g in s.guests" :key="g.id" @click="$emit('observe', 'guest:' + g.id)">
        <span class="number">{{ g.table + 1 }}</span>
        <span
          >{{ names[g.id] }} · {{ labels[g.phase]
          }}<small>{{ island.rules.recipes[g.recipe]?.name || g.line }}</small></span
        >
        <ChevronRight :size="16" />
      </button>
      <small v-if="!s.guests.length">海风正好，等第一位客人靠岸吧。</small>
      <button v-if="k.job" class="primary" @click="$emit('open', 'cart')">去厨房看小猫</button>
      <button class="pill" @click="$emit('observe', 'food')">看看露台</button>
      <div class="row controls">
        <button class="pill" :disabled="busy" @click="d.manage(s.pausedAt ? 'RESUME_SHIFT' : 'PAUSE')">
          {{ s.pausedAt ? '继续营业' : '暂停营业' }}
        </button>
        <button class="pill" :disabled="busy || s.closing" @click="d.manage('CLOSE')">
          {{ s.closing ? '收尾中' : '提前打烊' }}
        </button>
      </div>
    </template>
    <template v-else>
      <div class="row"><b>这次供应</b><small>先用备好的汤，卖完再现做</small></div>
      <button
        v-for="r in choices"
        :key="r.id"
        class="dish"
        :disabled="!(r.raw + r.prepared)"
        :aria-pressed="selected.includes(r.id)"
        @click="toggle(r.id)"
      >
        <img :src="'/art/' + r.veg + '.svg'" alt="" />
        <span
          >{{ r.name }}<small>备好 {{ r.prepared }} 碗 · 食材 {{ r.raw }} 份</small></span
        >
        <Coins :size="17" color="#c08022" />{{ r.price }}
        <i><Check v-if="selected.includes(r.id)" :size="15" /></i>
      </button>
      <button v-if="island.life.voyage?.run" class="primary" @click="$emit('open', 'explore')">
        先继续航程，返航后开店
      </button>
      <button v-else-if="noTables" class="primary" @click="$emit('open', 'edit', 'food')">
        去摆放露台餐桌
      </button>
      <button
        class="primary"
        v-else-if="choices.some((r) => r.raw + r.prepared)"
        :disabled="busy || !selected.length || !!k.job"
        @click="d.manage('OPEN', selected.join(','))"
      >
        <Utensils :size="17" />{{ k.job ? '等这锅汤做好' : '开始营业' }}
      </button>
      <button class="primary" v-else @click="$emit('open', 'grow', island.plots.length)">去菜园收食材</button>
      <small>约 3 分半钟 · 小猫会自己招待客人</small>
      <div class="row controls">
        <button class="pill" @click="$emit('open', 'cart')">餐车厨房</button>
        <button v-if="report" class="pill" @click="$emit('open', 'receipt')">上次营业</button>
      </div>
    </template>
    <details v-if="page === 'diner' && Object.keys(friends).length">
      <summary>熟悉的身影</summary>
      <div v-for="(f, id) in friends" :key="id" class="row">
        <span
          >{{ names[id] }} · {{ rank(f.bond)
          }}<small
            >到访 {{ f.visits }} 次 · 最爱{{ island.rules.recipes[f.favorite]?.name || '还在挑选' }}</small
          ></span
        >
        <Heart :size="15" color="#ea795e" />{{ f.bond }}
      </div>
    </details>
  </div>
</template>
<style scoped>
.dining {
  display: grid;
  gap: 10px;
}
.row,
.dish {
  display: flex;
  align-items: center;
  gap: 8px;
}
.row > :first-child {
  margin-right: auto;
}
.row > b:last-child {
  margin-left: auto;
}
.row > button:not(.pill) {
  width: 34px;
  height: 34px;
  background: var(--bg-cell);
  border-radius: 50%;
}
.row > button.chosen,
.dish[aria-pressed='true'] i,
.number {
  background: #167465;
  color: white;
}
.controls > * {
  flex: 1;
}
.dish {
  border-radius: 18px;
  text-align: left;
  font-weight: 600;
  padding: 12px 14px;
  background: var(--bg-cell);
  border: 1.5px solid transparent;
}
.dish[aria-pressed='true'] {
  border-color: #4a9687;
  background: rgba(122, 194, 166, 0.12);
}
.dish img,
.number {
  width: 38px;
  height: 38px;
}
.number,
i {
  border-radius: 50%;
  display: grid;
  place-items: center;
}
.dish > span:not(.number) {
  flex: 1;
}
.dish i {
  width: 20px;
  height: 20px;
  box-shadow: inset 0 0 0 1px #89afa4;
}
small {
  color: var(--label-2);
  font-weight: 500;
  font-size: 12px;
  display: block;
  margin-top: 3px;
}
.dining > small {
  text-align: center;
}
.paper {
  display: grid;
  gap: 8px;
  text-align: center;
  padding: 18px;
  background: #fff3dd;
  color: #66432d;
  border-radius: 18px;
}
.paper img {
  width: 28px;
}
.paper strong {
  font-size: 30px;
  color: #95511d;
}
.paper small {
  color: #895736;
}
.paper hr {
  border: 0;
  border-bottom: 1px dashed #d7b58c;
  width: 100%;
}
.paper .row b {
  margin-left: auto;
}
.dish:disabled {
  opacity: 0.6;
}
summary {
  cursor: pointer;
  font-weight: 600;
}
details {
  padding: 10px;
}
details .row {
  padding-top: 10px;
}
</style>
