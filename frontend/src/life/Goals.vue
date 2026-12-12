<script setup>
import MovingNumber from '../shared/MovingNumber.vue'
import { computed, ref } from 'vue'
import { Check, ChevronRight, Plus, Sprout, Trash2, TreeDeciduous } from '@lucide/vue'
import { categories, trophies } from './catalog.js'
import ProgressBar from './ProgressBar.vue'
import TreeArchive from './TreeArchive.vue'
import { treeLabel, treeStage } from './goalTree.js'

const props = defineProps({
  life: Object,
  island: Object,
  busy: Boolean,
  act: Function,
  now: Number,
  readPage: Function,
})
const emit = defineEmits(['open', 'move'])
const creating = ref(!props.life.goals.length && !props.life.archivedGoals)
const rules = computed(() => props.island.rules.goal)
const title = ref('')
const kind = ref('study')
const target = ref(30)
const removing = ref('')
const valid = computed(() => {
  const count = [...title.value.trim()].length
  return count && count <= 30 && Number.isInteger(target.value) && target.value >= 7 && target.value <= 365
})

function beginGoal() {
  creating.value = true
  removing.value = ''
}

async function addGoal() {
  if (!valid.value) return
  if (await props.act('ADD_GOAL', title.value.trim(), kind.value + ',' + target.value, '种下了一棵小树')) {
    creating.value = false
    title.value = ''
  }
}

async function remove(id) {
  if (await props.act('REMOVE_GOAL', id, '', '已移除目标')) {
    removing.value = ''
    creating.value = !props.life.goals.length && !props.life.archivedGoals
  }
}
</script>

<template>
  <div class="goals">
    <form v-if="creating" class="life-cell" @submit.prevent="addGoal">
      <label>
        想坚持做什么？
        <input v-model="title" :readonly="busy" placeholder="例如，睡前读书 20 分钟" required />
      </label>
      <small v-if="[...title.trim()].length > 30" class="error" role="alert">目标最多写 30 个字</small>
      <div class="life-row">
        <label>
          分类
          <select v-model="kind" :disabled="busy">
            <option v-for="(name, id) in categories" :key="id" :value="id">{{ name }}</option>
          </select>
        </label>
        <label>
          坚持天数
          <input
            type="number"
            inputmode="numeric"
            min="7"
            max="365"
            v-model.number="target"
            :readonly="busy"
            required
          />
        </label>
      </div>
      <small
        v-if="!target || target < 7 || target > 365 || !Number.isInteger(target)"
        class="error"
        role="alert"
      >
        可以选 7 至 365 天的整数
      </small>
      <button class="primary" :disabled="busy || !valid">
        <Sprout :size="20" />
        种下目标树
      </button>
      <button
        v-if="life.goals.length || life.archivedGoals"
        type="button"
        class="life-link cancel"
        @click="creating = false"
      >
        取消
      </button>
    </form>
    <template v-else>
      <div class="life-cell target" v-for="goal in life.goals" :key="goal.id">
        <div class="life-row">
          <TreeDeciduous v-if="treeStage(goal.days, goal.target) === 'bloom'" :size="32" />
          <Sprout v-else :size="30" />
          <span>
            <strong>{{ goal.title }}</strong>
            <small
              >{{ goal.taskKey ? '每日待办' : categories[goal.category] }} · 已坚持
              <MovingNumber :value="goal.days" /> / {{ goal.target }} 天</small
            >
          </span>
          <button
            :aria-label="'移除目标「' + goal.title + '」'"
            class="life-link"
            :disabled="busy"
            @click="removing = removing === goal.id ? '' : goal.id"
            :aria-expanded="removing === goal.id"
          >
            <Trash2 :size="18" />
          </button>
        </div>
        <ProgressBar :max="goal.target" :aria-label="goal.title" :value="goal.days" />
        <div v-if="removing === goal.id" class="life-row">
          <small>移除后打卡进度无法恢复。{{ goal.taskKey ? '关联的待办会保留。' : '' }}</small>
          <button class="life-link" @click="removing = ''">取消</button>
          <button class="error" :disabled="busy" @click="remove(goal.id)">确认移除</button>
        </div>
        <div v-else class="life-row actions">
          <small>{{ treeLabel[treeStage(goal.days, goal.target)] }}</small>
          <b v-if="goal.lastDate === island.today">
            <Check :size="17" />
            今天已打卡
          </b>
          <template v-else-if="goal.taskKey">
            <small v-if="island.todos.some((t) => t.id === goal.taskKey && t.done)">明天开始生长</small>
            <button v-else class="pill" :disabled="busy" @click="emit('open', 'todo')">去勾选待办</button>
          </template>
          <button
            v-else
            class="pill"
            :disabled="busy"
            @click="
              act(
                'CHECK_GOAL',
                goal.id,
                '',
                goal.days + 1 === goal.target ? '已收入纪念册，可以摆到岛上了' : '小树又长大了一点',
              )
            "
          >
            今天完成了
          </button>
        </div>
      </div>
      <button
        v-if="life.goals.length < rules.capacity"
        class="life-link add"
        :disabled="busy"
        @click="beginGoal"
      >
        <Plus :size="18" />
        {{ life.goals.length ? '再种一棵' : '种下新目标' }}
      </button>
      <small v-else class="life-note">已种满 {{ rules.capacity }} 棵树，长成后会腾出位置。</small>
    </template>
    <TreeArchive
      v-if="life.archivedGoals"
      :key="life.archivedGoals"
      :life="life"
      :read-page="readPage"
      :act="act"
      :busy="busy"
      @move="emit('move', $event)"
    />
    <p>
      独立目标每天得 {{ rules.coins }} 金币和
      {{ rules.xp }} 经验。关联每日待办时，在待办里勾一次，只领一份基础奖励。每满 {{ rules.period }} 天得 1
      钻石，此后每日金币和经验各加 1，最多各加 {{ rules.maxBonus }}。
    </p>
    <small>最近照顾的树在岛上生长，休息几天也不会清零。目标内容仅自己可见。</small>
    <h3>
      成长纪念物
      <small><MovingNumber :value="life.trophies.length" /> / {{ Object.keys(trophies).length }}</small>
    </h3>
    <div class="life-list">
      <div v-for="(label, id) in trophies" :key="id" class="life-row">
        <span>
          {{ label }}
          <small>{{
            id === 'goal' ? '达成一个长期目标' : '完成一次' + categories[id] + '待办或目标打卡'
          }}</small>
        </span>
        <Check v-if="life.trophies.includes(id)" :size="18" aria-label="已获得" />
        <small v-else>待解锁</small>
      </div>
    </div>
    <button class="life-link add" @click="emit('open', 'todo')">
      去写待办
      <ChevronRight :size="18" />
    </button>
  </div>
</template>

<style scoped>
.target svg,
.actions b,
.life-list svg {
  color: var(--accent-text);
}
.actions,
.actions b {
  display: flex;
  gap: 5px;
  align-items: center;
  font-size: 0.875rem;
  min-height: 44px;
}
.add,
.cancel {
  width: 100%;
  margin-top: 8px;
}
form .life-row {
  margin-top: 14px;
}
form .life-row label {
  flex: 1;
  min-width: 0;
}
form input,
select {
  background: var(--fill-2);
  margin: 7px 0 0;
  border-radius: 12px;
  padding: 11px;
  font: inherit;
  width: 100%;
  min-height: 46px;
  color: inherit;
  border: 0;
  font-size: 1rem;
}
form .life-row input {
  margin-top: 7px;
}
select option {
  background: var(--bg-cell);
}
.error {
  font-size: 0.875rem;
  flex: none;
  padding: 0 3px;
}
</style>
