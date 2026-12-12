<script setup>
import MovingNumber from '../shared/MovingNumber.vue'
import { computed, onUnmounted, ref } from 'vue'
import { Check, ChevronDown, ChevronRight, Circle, CircleCheck, Plus, Sprout, Trash2 } from '@lucide/vue'
import { categories, trophies } from '../life/catalog.js'
import TodoHistory from './TodoHistory.vue'

const props = defineProps({ island: Object, busy: Boolean, run: Function, readPage: Function })
const emit = defineEmits(['open'])
const historyOpen = ref(false)
const title = ref('')
const daily = ref(false)
const goalDays = ref(30)
const plant = ref(false)
const linking = ref(null)
const canPlant = computed(() => props.island.life.goals.length < props.island.rules.goal.capacity)
const growing = computed(() => daily.value && plant.value && canPlant.value)
const linked = computed(
  () => new Map(props.island.life.goals.filter((g) => g.taskKey).map((g) => [g.taskKey, g])),
)
const validDays = computed(
  () => Number.isInteger(goalDays.value) && goalDays.value >= 7 && goalDays.value <= 365,
)
const reward = ref(props.island.rules.todo.choices[0])
const category = ref('goal')
const deleting = ref(null)
const message = ref('')
let timer
const remaining = computed(() => props.island.todos.filter((todo) => !todo.done).length)
const full = computed(() => props.island.todos.length >= 50)
const tooLong = computed(() => [...title.value.trim()].length > 50)

function feedback(text) {
  clearTimeout(timer)
  message.value = text
  timer = setTimeout(() => {
    message.value = ''
  }, 2600)
}
onUnmounted(() => clearTimeout(timer))

function askDelete(id) {
  deleting.value = id
  linking.value = null
}

function dismissDelete(event) {
  if (!deleting.value && !linking.value) return
  event.preventDefault()
  deleting.value = null
  linking.value = null
}

function showHistory() {
  linking.value = null
  historyOpen.value = true
  deleting.value = null
  message.value = ''
}

async function add() {
  if (!title.value.trim() || tooLong.value || props.busy || full.value) return
  if (growing.value && !validDays.value) return
  const goal = growing.value ? goalDays.value : null
  if (
    await props.run('ADD_TODO', title.value.trim(), {
      daily: daily.value,
      goalDays: goal,
      reward: reward.value,
      category: category.value,
    })
  ) {
    title.value = ''
    deleting.value = null
    plant.value = false
    feedback(goal ? '已种下目标树，勾选待办就能长大' : '已添加，完成后点圆圈领金币')
  }
}

function rewardFor(todo) {
  const { todo: task, goal } = props.island.rules
  const days = linked.value.get(todo.id)?.days || 0
  const week = Math.min(goal.maxBonus, Math.floor(days / goal.period))
  return todo.reward + task.bonus + week
}

async function link(todo) {
  if (!validDays.value || props.busy) return
  if (await props.run('LINK_GOAL', todo.id, { goalDays: goalDays.value })) {
    linking.value = null
    feedback(todo.done ? '已种下，明天勾选时开始生长' : '勾选一次，待办和目标树一起完成打卡')
  }
}

async function complete(todo) {
  if (props.busy || todo.done) return
  deleting.value = null
  linking.value = null
  const goal = linked.value.get(todo.id)
  const { coins, xp, life, collection } = props.island
  if (await props.run('COMPLETE_TODO', todo.id)) {
    const next = props.island
    const unlocked = next.life.trophies.find((id) => !life.trophies.includes(id))
    const milestone = next.collection.diamond > collection.diamond ? ' · 钻石 +1' : ''
    const growth = !goal
      ? ''
      : goal.days + 1 === goal.target
        ? ' · 纪念树已珍藏'
        : ' · 小树第 ' + (goal.days + 1) + ' 天'
    feedback(
      '经验 +' +
        (next.xp - xp) +
        ' · 金币 +' +
        (next.coins - coins) +
        growth +
        milestone +
        (!growth && unlocked ? ' · 获得' + trophies[unlocked] : ''),
    )
  }
}

async function remove(id) {
  const keepTree = linked.value.has(id)
  if (await props.run('DELETE_TODO', id)) {
    deleting.value = null
    feedback(keepTree ? '目标树已独立生长，打卡进度已保留' : '已删除待办，完成记录仍保留')
  }
}
</script>

<template>
  <div class="todo" @keydown.esc="dismissDelete">
    <div class="modes" role="group" aria-label="待办视图" :class="{ registering: historyOpen }">
      <button :aria-pressed="!historyOpen" @click="historyOpen = false">待办清单</button>
      <button :aria-pressed="historyOpen" :disabled="busy" @click="showHistory">完成记录</button>
    </div>

    <div class="view" v-if="!historyOpen">
      <form @submit.prevent="add">
        <div class="compose">
          <input
            v-model="title"
            aria-label="待办内容"
            :placeholder="full ? '已有 50 项待办，移除一项再添加' : '今天想做点什么？'"
            :readonly="busy || full"
            :aria-invalid="tooLong"
          />
          <button
            type="submit"
            aria-label="添加待办"
            :disabled="busy || !title.trim() || tooLong || full || (growing && !validDays)"
          >
            <Plus />
          </button>
        </div>
        <small v-if="tooLong" class="error" role="alert">待办最多写 50 个字</small>
        <div class="line">
          <label class="amount kind">
            <select :disabled="busy" v-model="category" aria-label="待办分类">
              <option v-for="(name, id) in categories" :key="id" :value="id">
                {{ id === 'goal' ? '分类' : name }}
              </option>
            </select>
            <ChevronDown :size="16" />
          </label>
          <label><input type="checkbox" :disabled="busy" v-model="daily" />每天重复</label>
          <label class="amount">
            <img src="/art/coin.svg" alt="" />
            <select :disabled="busy" v-model.number="reward" aria-label="完成奖励">
              <option v-for="coins in island.rules.todo.choices" :key="coins" :value="coins">
                +{{ coins + island.rules.todo.bonus }} 金币
              </option>
            </select>
            <ChevronDown :size="16" />
          </label>
        </div>
        <div v-if="daily && canPlant" class="line grow-controls">
          <label><input type="checkbox" :disabled="busy" v-model="plant" />同时种一棵目标树</label>
          <label v-if="growing"
            >坚持<input
              class="days"
              type="number"
              inputmode="numeric"
              min="7"
              max="365"
              aria-label="目标天数"
              required
              v-model.number="goalDays"
            />天</label
          >
        </div>
        <small v-if="growing && !validDays" class="error">请输入 7 至 365 天的整数。</small>
      </form>
      <small v-if="category !== 'goal'"
        >{{ island.life.trophies.includes(category) ? '已解锁' : '完成后解锁' }}{{ trophies[category]
        }}{{ category === 'work' ? '，每次还能收获一份木材' : '' }}。</small
      >
      <small v-if="daily">{{
        growing ? '勾选一次，小树就会长高。坚持满一周还有钻石。' : '每日待办在北京时间零点重置。'
      }}</small>
      <button class="goal-link" @click="emit('open', 'goals')">
        <Sprout :size="19" />{{ island.life.archivedGoals ? '查看目标树和纪念册' : '长期计划可以种成一棵树'
        }}<ChevronRight :size="16" />
      </button>
      <div class="summary" role="status">
        <Transition name="notify">
          <span v-if="message" :key="message" class="feedback"><Check :size="18" />{{ message }}</span>
          <div v-else class="line">
            <span>{{
              remaining ? remaining + ' 项待完成' : island.todos.length ? '都完成啦' : '今日待办'
            }}</span>
            <span>连续打卡 <MovingNumber :value="island.streak" /> 天</span>
          </div>
        </Transition>
      </div>
      <div class="list">
        <div v-if="!island.todos.length" class="empty">
          <img src="/art/todo.svg" alt="" />
          <strong>从一件小事开始</strong>
          <small>试试「读书 20 分钟」，完成后打勾领金币。</small>
        </div>
        <TransitionGroup name="task">
          <div v-for="todo in island.todos" :key="todo.id" class="line task">
            <button
              class="finish"
              :class="{ confirming: deleting === todo.id, done: todo.done }"
              :disabled="busy || todo.done || deleting === todo.id"
              :aria-label="(todo.done ? '已完成' : '完成') + '「' + todo.title + '」'"
              @click="complete(todo)"
            >
              <CircleCheck v-if="todo.done" :size="23" class="checked" />
              <Circle v-else :size="23" />
              <span
                ><strong>{{ todo.title }}</strong>
                <small
                  >{{ todo.category && todo.category !== 'goal' ? categories[todo.category] + ' · ' : ''
                  }}{{ todo.daily ? '每天' : '一次性' }} ·
                  {{ todo.done ? (todo.daily ? '今日已完成' : '已完成') : '+' + rewardFor(todo) + ' 金币' }}
                  <span class="linked" v-if="linked.has(todo.id)"
                    >树苗 · {{ linked.get(todo.id).days }}/{{ linked.get(todo.id).target }} 天</span
                  >
                </small>
              </span>
            </button>
            <button
              v-if="todo.daily && canPlant && !linked.has(todo.id) && deleting !== todo.id"
              class="goal-link"
              :disabled="busy"
              :aria-label="'为「' + todo.title + '」种树'"
              :aria-expanded="linking === todo.id"
              @click="linking = linking === todo.id ? null : todo.id"
            >
              <Sprout :size="16" />种树
            </button>
            <div v-if="deleting === todo.id" class="confirm">
              <button class="error" :disabled="busy" aria-label="确认删除" @click="remove(todo.id)">
                删除
              </button>
              <button @click="deleting = null">取消</button>
            </div>
            <button
              v-else
              class="trash"
              :aria-label="'删除「' + todo.title + '」'"
              :disabled="busy"
              @click="askDelete(todo.id)"
            >
              <Trash2 :size="18" />
            </button>
            <form
              v-if="linking === todo.id && canPlant && !linked.has(todo.id)"
              class="line grow-controls inline"
              @submit.prevent="link(todo)"
            >
              <label
                >坚持<input
                  class="days"
                  type="number"
                  inputmode="numeric"
                  min="7"
                  max="365"
                  required
                  aria-label="为已有待办设定天数"
                  v-model.number="goalDays"
                />天</label
              >
              <button class="pill" :disabled="busy || !validDays">种下目标树</button>
              <small v-if="!validDays" class="error">请输入 7 至 365 天的整数。</small>
            </form>
          </div>
        </TransitionGroup>
      </div>
    </div>

    <TodoHistory
      v-else
      :bonus="island.rules.todo.streak"
      :today="island.today"
      :streak="island.streak"
      :read-page="readPage"
      class="view"
    />
  </div>
</template>

<style scoped>
.modes {
  display: flex;
  position: relative;
  isolation: isolate;
  background: var(--fill-2);
  padding: 3px;
  border-radius: 18px;
}
button {
  font-size: 0.9375rem;
  border-radius: 14px;
}
.line,
.compose,
label,
.feedback {
  display: flex;
  align-items: center;
  gap: 6px;
}
.line {
  justify-content: space-between;
}
form,
.list {
  background: var(--bg-cell);
  border-radius: 19px;
}
form {
  margin: 14px 0 6px;
  padding: 7px 9px 3px;
}
.compose {
  border-bottom: 1px solid var(--fill-2);
  padding-bottom: 6px;
}
.compose input {
  margin: 0;
  min-width: 0;
  padding: 12px 6px;
  background: none;
}
.compose button {
  background: var(--accent-fill);
  color: white;
  border-radius: 50%;
}
button:disabled:not(.finish) {
  background: var(--fill-2);
  color: var(--label-2);
}
label {
  cursor: pointer;
  min-height: 44px;
  margin-left: 6px;
  font-size: 0.875rem;
}
label input {
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: var(--accent-fill);
  padding: 0;
}
.amount {
  position: relative;
  margin: 0;
  color: var(--accent-text);
}
.amount img,
.amount svg {
  position: absolute;
  pointer-events: none;
}
.amount img {
  left: 4px;
}
.amount svg {
  right: 3px;
}
.amount img {
  width: 22px;
  height: 22px;
}
select {
  border: none;
  appearance: none;
  color: inherit;
  font: inherit;
  background: var(--bg-cell);
  height: 44px;
  padding: 0 22px 0 30px;
  cursor: pointer;
}
.kind select {
  padding-left: 0;
}
.goal-link {
  color: var(--accent-text);
  font-size: 0.875rem;
  gap: 6px;
  padding: 0 4px;
}
form .line {
  flex-wrap: wrap;
  gap: 0 3px;
}
@media (max-width: 370px) {
  label {
    margin-left: 1px;
    font-size: 0.8125rem;
  }
  select {
    padding: 0 18px 0 24px;
  }
  .amount img {
    left: 0;
  }
}
.summary {
  padding: 0 4px;
  min-height: 46px;
  color: var(--label-2);
  font-size: 0.875rem;
  font-weight: 600;
}
.finish svg {
  color: var(--accent-text);
}

.task {
  flex-wrap: wrap;
  padding: 4px 6px 4px 13px;
}
.linked {
  display: block;
  color: var(--accent-text);
}
.grow-controls {
  flex-wrap: wrap;
  border-top: 1px solid var(--fill-2);
}
.grow-controls.inline {
  flex-basis: 100%;
  margin: 0;
  padding: 6px 0;
  border-radius: 0;
}
.grow-controls .days {
  width: 66px;
  height: 40px;
  padding: 4px;
  text-align: center;
  font-size: 1rem;
  background: var(--fill-2);
}
.task .goal-link {
  gap: 3px;
}
.task + .task {
  border-top: 1px solid var(--fill-2);
}
.finish {
  flex: 1;
  min-width: 0;
  text-align: left;
  overflow-wrap: anywhere;
}
.finish {
  padding: 8px 0;
  justify-content: start;
  gap: 10px;
  line-height: 1.5;
  font-size: 1rem;
}
.finish strong {
  font-weight: 600;
}
.done strong {
  color: var(--label-2);
  text-decoration: line-through;
}

.trash {
  color: var(--label-2);
}
.empty {
  display: grid;
  justify-items: center;
  text-align: center;
  gap: 6px;
  padding: 22px 12px;
}
.empty img {
  width: 58px;
  height: 58px;
  margin-bottom: 5px;
}
.summary:not(.line) {
  display: grid;
  align-items: center;
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--bg-grouped);
}
.feedback {
  color: var(--accent-text);
}
.view {
  animation: todo-reveal var(--motion-change) var(--ease-out);
}
@keyframes todo-reveal {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
}
.summary > * {
  grid-area: 1 / 1;
}
.task,
.list {
  position: relative;
}
.task-enter-active,
.task-move {
  transition:
    transform var(--motion-change) var(--ease-out),
    opacity var(--motion-change) var(--ease-out);
}
.task-enter-from {
  opacity: 0;
  transform: translateY(-6px);
}
.task-leave-active {
  position: absolute;
  width: 100%;
  pointer-events: none;
  transition:
    opacity var(--motion-press) var(--ease-in),
    transform var(--motion-press) var(--ease-in);
}
.task-leave-to {
  opacity: 0;
  transform: translateX(6px);
}
.finish strong {
  transition: color var(--motion-change) var(--ease-out);
}
.checked :deep(path) {
  stroke-dasharray: 20;
  transition: stroke-dashoffset var(--motion-change) var(--ease-out);
}
@starting-style {
  .checked :deep(path) {
    stroke-dashoffset: 20;
  }
}
.confirm {
  display: flex;
  position: absolute;
  right: 6px;
  gap: 6px;
  padding-left: 24px;
  background: linear-gradient(90deg, transparent, var(--bg-cell) 18%);
  animation: todo-reveal var(--motion-change) var(--ease-out);
}
.finish.confirming {
  margin-right: 50px;
  color: var(--label-2);
}
.task .confirm button {
  padding-inline: 6px;
  color: var(--accent-text);
}
.task .confirm button.error {
  color: var(--error);
}
@media (hover: hover) {
  .finish:not(:disabled):hover,
  .trash:hover {
    color: var(--accent-text);
    background: var(--fill-2);
  }
}
</style>
