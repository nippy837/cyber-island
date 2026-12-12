<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Circle, CircleCheck, Plus, Sprout, Trash2 } from '@lucide/vue'
import { categories, trophies } from './lifeCatalog.js'

const props = defineProps({ island: Object, busy: Boolean, run: Function })
const emit = defineEmits(['open'])
const historyOpen = ref(false)
const title = ref('')
const daily = ref(false)
const reward = ref(10)
const category = ref('goal')
const deleting = ref(null)
const message = ref('')
let timer
const remaining = computed(() => props.island.todos.filter(todo => !todo.done).length)
const tooLong = computed(() => [...title.value.trim()].length > 50)

function feedback(text) {
  clearTimeout(timer)
  message.value = text
  timer = setTimeout(() => { message.value = '' }, 2600)
}
onUnmounted(() => clearTimeout(timer))

function showHistory() {
  historyOpen.value = true
  deleting.value = null
  message.value = ''
}

async function add() {
  if (!title.value.trim() || tooLong.value || props.busy) return
  if (await props.run('ADD_TODO', title.value.trim(), { daily: daily.value, reward: reward.value, category: category.value })) {
    title.value = ''
    deleting.value = null
    feedback('已添加，完成后点圆圈领金币')
  }
}

async function complete(todo) {
  deleting.value = null
  const { coins, xp, life } = props.island
  if (await props.run('COMPLETE_TODO', todo.id)) {
    const next = props.island
    const unlocked = next.life.trophies.find(id => !life.trophies.includes(id))
    feedback('经验 +' + (next.xp - xp) + ' · 金币 +' + (next.coins - coins) + (unlocked ? ' · 获得' + trophies[unlocked] : ''))
  }
}

async function remove(id) {
  if (await props.run('DELETE_TODO', id)) {
    deleting.value = null
    feedback('已删除待办，完成记录仍保留')
  }
}

// 用服务器给出的北京时间日期做日历运算，避免设备时区和夏令时影响日期。
const selected = ref(props.island.today)
const shiftDate = (iso, days) => new Date(Date.parse(iso) + days * 86400000).toISOString().slice(0, 10)
const dayIndex = iso => (new Date(iso).getUTCDay() + 6) % 7
const earliest = computed(() => shiftDate(props.island.today, -89))
const week = computed(() => Array.from({ length: 7 }, (_, i) => shiftDate(selected.value, i - dayIndex(selected.value))))
const marked = computed(() => new Set(props.island.history.map(record => record.date)))
const records = computed(() => props.island.history.filter(record => record.date === selected.value))
watch(() => props.island.today, date => { selected.value = date })

function changeWeek(direction) {
  const date = shiftDate(selected.value, direction * 7)
  selected.value = date > props.island.today ? props.island.today : date < earliest.value ? earliest.value : date
}
</script>

<template>
  <div class="todo">
    <div class="modes" role="group" aria-label="待办视图" :class="{ registering: historyOpen }">
      <button :aria-pressed="!historyOpen" @click="historyOpen = false">待办清单</button>
      <button :aria-pressed="historyOpen" @click="showHistory">完成记录</button>
    </div>

    <template v-if="!historyOpen">
      <form @submit.prevent="add">
        <div class="compose">
          <input v-model="title" aria-label="待办内容" placeholder="今天想做点什么？" :readonly="busy" :aria-invalid="tooLong" />
          <button type="submit" aria-label="添加待办" :disabled="busy || !title.trim() || tooLong"><Plus /></button>
        </div>
        <small v-if="tooLong" class="error" role="alert">待办最多写 50 个字</small>
        <div class="line">
          <label class="amount kind">
            <select v-model="category" aria-label="待办分类">
              <option v-for="(name,id) in categories" :key="id" :value="id">{{ id === 'goal' ? '分类' : name }}</option>
            </select>
            <ChevronDown :size="16" />
          </label>
          <label><input type="checkbox" v-model="daily" />每天重复</label>
          <label class="amount">
            <img src="/art/coin.svg" alt="" />
            <select v-model.number="reward" aria-label="完成奖励">
              <option v-for="coins in [10,15,20,25,30]" :key="coins" :value="coins">+{{coins + 5}} 金币</option>
            </select>
            <ChevronDown :size="16" />
          </label>
        </div>
      </form>
      <small v-if="category !== 'goal'">{{ island.life.trophies.includes(category) ? '已解锁' : '完成后解锁' }}{{ trophies[category] }}{{ category === 'work' ? '，每次还能收获一份木材' : '' }}。</small>
      <small v-if="daily">每日待办在北京时间零点重置。</small>
      <button class="goal-link" @click="emit('open','goals')"><Sprout :size="19" />长期计划可以种成一棵树<ChevronRight :size="16" /></button>
      <div class="summary" role="status">
        <Transition name="notify" mode="out-in">
          <span v-if="message" :key="message" class="feedback"><Check :size="18" />{{ message }}</span>
          <div v-else class="line">
            <span>{{ remaining ? remaining + ' 项待完成' : island.todos.length ? '都完成啦' : '今日待办' }}</span>
            <span>连续打卡 {{ island.streak }} 天</span>
          </div>
        </Transition>
      </div>
      <div class="list">
        <div v-if="!island.todos.length" class="empty">
          <img src="/art/todo.svg" alt="" />
          <strong>从一件小事开始</strong>
          <small>试试「读书 20 分钟」，完成后打勾领金币。</small>
        </div>
        <div v-for="todo in island.todos" :key="todo.id" class="line task">
          <button class="finish" :class="{ done: todo.done }" :disabled="busy || todo.done"
                  :aria-label="(todo.done ? '已完成' : '完成') + '「' + todo.title + '」'" @click="complete(todo)">
            <CircleCheck v-if="todo.done" :size="23" class="checked" />
            <Circle v-else :size="23" />
            <span><strong>{{ todo.title }}</strong>
              <small>{{ todo.category && todo.category !== 'goal' ? categories[todo.category] + ' · ' : '' }}{{todo.daily ? '每天' : '一次性'}} · {{ todo.done ? (todo.daily ? '今日已完成' : '已完成') : '+' + (todo.reward + 5) + ' 金币' }}</small>
            </span>
          </button>
          <template v-if="deleting === todo.id">
            <button @click="deleting = null">取消</button>
            <button class="error" :disabled="busy" aria-label="确认删除" @click="remove(todo.id)">删除</button>
          </template>
          <button v-else class="trash" :aria-label="'删除「' + todo.title + '」'" :disabled="busy" @click="deleting = todo.id"><Trash2 :size="18" /></button>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="line summary">
        <span>连续打卡 {{ island.streak }} 天</span>
        <button :disabled="selected === island.today" @click="selected = island.today">回到今天</button>
      </div>
      <div class="list">
        <div class="line">
          <button aria-label="上一周" :disabled="week[0] <= earliest" @click="changeWeek(-1)"><ChevronLeft /></button>
          <strong>{{ selected }}</strong>
          <button aria-label="下一周" :disabled="week[6] >= island.today" @click="changeWeek(1)"><ChevronRight /></button>
        </div>
        <div class="week" role="group" aria-label="打卡日历">
          <button v-for="(date,i) in week" :key="date" :aria-pressed="selected === date"
                  :aria-label="date + (marked.has(date) ? ' 已打卡' : '')"
                  :disabled="date < earliest || date > island.today" @click="selected = date">
            {{'一二三四五六日'[i]}}<b>{{ Number(date.slice(-2)) }}</b>
            <Check v-if="marked.has(date)" :size="14" />
          </button>
        </div>
      </div>
      <p>从连续打卡第 2 天起，每天完成第一件事多得 5 金币。这里可以查看近 90 天的记录。</p>
      <div class="list">
        <p v-if="!records.length" class="empty">这一天还没有完成记录</p>
        <div v-for="(record,i) in records" :key="i" class="line record">
          <span>{{ record.title }}<small v-if="record.bonus">含连续打卡奖励 +{{ record.bonus }}</small></span>
          <b>+{{record.reward}} <img src="/art/coin.svg" alt="金币" /></b>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.modes { display:flex; position:relative; isolation:isolate; background:var(--fill-2); padding:3px; border-radius:18px }
button { font-size:.9375rem; border-radius:14px }
.line,.compose,label,.record b,.feedback { display:flex; align-items:center; gap:6px }
.line { justify-content:space-between }
form,.list { background:var(--bg-cell); border-radius:19px }
form { margin:14px 0 6px; padding:7px 9px 3px }
.compose { border-bottom:1px solid var(--fill-2); padding-bottom:6px }
.compose input { margin:0; min-width:0; padding:12px 6px; background:none }
.compose button { background:var(--accent-fill); color:white; border-radius:50% }
button:disabled:not(.finish) { background:var(--fill-2); color:var(--label-2) }
label { cursor:pointer; min-height:44px; margin-left:6px; font-size:.875rem }
label input { width:20px; height:20px; margin:0; accent-color:var(--accent-fill); padding:0 }
.amount { position:relative; margin:0; color:var(--accent-text) }
.amount img,.amount svg { position:absolute; pointer-events:none }
.amount img { left:4px }
.amount svg { right:3px }
.amount img,.record img { width:22px;height:22px }
select { border:none; appearance:none; color:inherit; font:inherit; background:var(--bg-cell); height:44px; padding:0 22px 0 30px; cursor:pointer }
.kind select { padding-left:0 }
.goal-link { color:var(--accent-text); font-size:.875rem; gap:6px; padding:0 4px }
form .line { flex-wrap:wrap; gap:0 3px }
@media(max-width:370px) {
  label { margin-left:1px; font-size:.8125rem }
  select { padding:0 18px 0 24px }
  .amount img { left:0 }
}
.summary { padding:0 4px; min-height:46px; color:var(--label-2); font-size:.875rem; font-weight:600 }
.summary button,.finish svg,.record b { color:var(--accent-text) }
.summary button:disabled { background:none }
.task,.record { padding:4px 6px 4px 13px }
.task+.task,.record+.record { border-top:1px solid var(--fill-2) }
.finish,.record span { flex:1; min-width:0; text-align:left; overflow-wrap:anywhere }
.finish { padding:8px 0; justify-content:start; gap:10px; line-height:1.5; font-size:1rem }
.finish strong { font-weight:600 }
.done strong { color:var(--label-2); text-decoration:line-through }
.checked { animation:pop .32s var(--ease) }
.trash { color:var(--label-2) }
.empty { display:grid; justify-items:center; text-align:center; gap:6px; padding:22px 12px }
.empty img { width:58px; height:58px; margin-bottom:5px }
.summary:not(.line) { display:grid; align-items:center; position:sticky; top:0; z-index:1; background:var(--bg-grouped) }
.feedback { color:var(--accent-text) }
.week { display:grid; grid-template-columns:repeat(7,1fr); padding-bottom:8px }
.week button { flex-direction:column; margin:0 auto; padding:6px 0; min-height:74px; gap:1px; font-size:.8125rem; color:var(--label-2); justify-content:flex-start }
.week button:disabled { background:none; text-decoration:line-through }
.week b { font-size:1rem }
.week button[aria-pressed=true] { background:var(--accent-fill); color:white }
.record { padding:13px 15px }
@media(max-width:340px) { .week {margin:0 -10px} }
@media(hover:hover) { .finish:not(:disabled):hover,.trash:hover {color:var(--accent-text);background:var(--fill-2)} }
</style>
