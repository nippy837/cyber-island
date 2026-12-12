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
const reward = ref(10)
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

function dismissDelete(event) {
  if (!deleting.value) return
  event.preventDefault()
  deleting.value = null
}

function showHistory() {
  historyOpen.value = true
  deleting.value = null
  message.value = ''
}

async function add() {
  if (!title.value.trim() || tooLong.value || props.busy || full.value) return
  if (
    await props.run('ADD_TODO', title.value.trim(), {
      daily: daily.value,
      reward: reward.value,
      category: category.value,
    })
  ) {
    title.value = ''
    deleting.value = null
    feedback('已添加，完成后点圆圈领金币')
  }
}

async function complete(todo) {
  if (props.busy || todo.done) return
  deleting.value = null
  const { coins, xp, life } = props.island
  if (await props.run('COMPLETE_TODO', todo.id)) {
    const next = props.island
    const unlocked = next.life.trophies.find((id) => !life.trophies.includes(id))
    feedback(
      '经验 +' +
        (next.xp - xp) +
        ' · 金币 +' +
        (next.coins - coins) +
        (unlocked ? ' · 获得' + trophies[unlocked] : ''),
    )
  }
}

async function remove(id) {
  if (await props.run('DELETE_TODO', id)) {
    deleting.value = null
    feedback('已删除待办，完成记录仍保留')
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
          <button type="submit" aria-label="添加待办" :disabled="busy || !title.trim() || tooLong || full">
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
              <option v-for="coins in [10, 15, 20, 25, 30]" :key="coins" :value="coins">
                +{{ coins + 5 }} 金币
              </option>
            </select>
            <ChevronDown :size="16" />
          </label>
        </div>
      </form>
      <small v-if="category !== 'goal'"
        >{{ island.life.trophies.includes(category) ? '已解锁' : '完成后解锁' }}{{ trophies[category]
        }}{{ category === 'work' ? '，每次还能收获一份木材' : '' }}。</small
      >
      <small v-if="daily">每日待办在北京时间零点重置。</small>
      <button class="goal-link" @click="emit('open', 'goals')">
        <Sprout :size="19" />长期计划可以种成一棵树<ChevronRight :size="16" />
      </button>
      <div class="summary" role="status">
        <Transition name="notify">
          <span v-if="message" :key="message" class="feedback"><Check :size="18" />{{ message }}</span>
          <div v-else class="line">
            <span>{{ remaining ? remaining + ' 项待完成' : island.todos.length ? '都完成啦' : '今日待办' }}</span>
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
                  {{
                    todo.done ? (todo.daily ? '今日已完成' : '已完成') : '+' + (todo.reward + 5) + ' 金币'
                  }}</small
                >
              </span>
            </button>
            <div v-if="deleting === todo.id" class="confirm">
              <button class="error" :disabled="busy" aria-label="确认删除" @click="remove(todo.id)">删除</button>
              <button @click="deleting = null">取消</button>
            </div>
            <button
              v-else
              class="trash"
              :aria-label="'删除「' + todo.title + '」'"
              :disabled="busy"
              @click="deleting = todo.id"
            >
              <Trash2 :size="18" />
            </button>
          </div>
        </TransitionGroup>
      </div>
    </div>

    <TodoHistory v-else :today="island.today" :streak="island.streak" :read-page="readPage" class="view" />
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
  padding: 4px 6px 4px 13px;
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
