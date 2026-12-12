<script setup>
import { computed, ref, watch } from 'vue'
import { Check, ChevronLeft, ChevronRight } from '@lucide/vue'
import { useRecords } from '../shared/useRecords.js'
import RecordFooter from '../shared/RecordFooter.vue'

const props = defineProps({ today: String, streak: Number, bonus: Number, readPage: Function })
const selected = ref(props.today)
const query = computed(() => ({ date: selected.value }))
const { entries, dates, hasMore, pending, error, more } = useRecords(props.readPage, 'history', query)
const marked = computed(() => new Set(dates.value))

// 日期来自服务器的北京时间。只对 ISO 日期做整日运算，避免设备时区与夏令时影响。
const shiftDate = (iso, days) => new Date(Date.parse(iso) + days * 86400000).toISOString().slice(0, 10)
const dayIndex = (iso) => (new Date(iso).getUTCDay() + 6) % 7
const earliest = computed(() => shiftDate(props.today, -89))
const week = computed(() =>
  Array.from({ length: 7 }, (_, i) => shiftDate(selected.value, i - dayIndex(selected.value))),
)

function changeWeek(direction) {
  const date = shiftDate(selected.value, direction * 7)
  selected.value = date > props.today ? props.today : date < earliest.value ? earliest.value : date
}
watch(
  () => props.today,
  (date, previous) => {
    if (selected.value === previous) selected.value = date
    if (selected.value < earliest.value) selected.value = earliest.value
  },
)
</script>

<template>
  <div class="history">
    <div class="row summary">
      <span>连续打卡 {{ streak }} 天</span>
      <button v-if="selected !== today" class="pill" @click="selected = today">回到今天</button>
    </div>
    <div class="days">
      <div class="row">
        <button aria-label="上一周" :disabled="week[0] <= earliest" @click="changeWeek(-1)">
          <ChevronLeft />
        </button>
        <strong aria-live="polite">{{ selected }}</strong>
        <button aria-label="下一周" :disabled="week[6] >= today" @click="changeWeek(1)"><ChevronRight /></button>
      </div>
      <div class="week" role="group" aria-label="打卡日历">
        <button
          v-for="(date, i) in week"
          :key="i"
          :aria-pressed="selected === date"
          :aria-label="date + (marked.has(date) ? ' 已打卡' : '')"
          :disabled="date < earliest || date > today"
          @click="selected = date"
        >
          {{ '一二三四五六日'[i] }}<b>{{ Number(date.slice(-2)) }}</b>
          <Check v-if="marked.has(date)" :size="14" />
        </button>
      </div>
    </div>
    <p>从连续打卡第 2 天起，每天完成第一件事多得 {{ bonus }} 金币。这里可以查看近 90 天的记录。</p>
    <div class="results" :key="selected" :aria-busy="pending">
      <p v-if="!entries.length && !pending && !error" class="empty">这一天还没有完成记录</p>
      <div v-for="record in entries" :key="record.id" v-memo="[record.id]" class="row record">
        <span
          >{{ record.title }}<small v-if="record.bonus">含连续打卡奖励 +{{ record.bonus }}</small></span
        >
        <b>+{{ record.reward }} <img src="/art/coin.svg" alt="金币" /></b>
      </div>
    </div>
    <RecordFooter :pending="pending" :error="error" :has-more="hasMore" @more="more" />
  </div>
</template>

<style scoped>
.history {
  font-variant-numeric: tabular-nums;
}
.row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
.summary {
  padding: 0 4px;
  min-height: 52px;
  color: var(--label-2);
  font-size: 0.875rem;
  font-weight: 600;
}
.days,
.results {
  background: var(--bg-cell);
  border-radius: 19px;
}
.results:not(:empty) {
  animation: history-in var(--motion-change) var(--ease-out);
}
@keyframes history-in {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
}
.week {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  padding: 0 4px 8px;
}
.week button {
  min-width: 0;
  border-radius: 14px;
  flex-direction: column;
  padding: 6px 0;
  min-height: 74px;
  gap: 1px;
  font-size: 0.8125rem;
  color: var(--label-2);
  justify-content: flex-start;
}
.days button:disabled {
  opacity: 0.5;
}
.week b {
  font-size: 1rem;
}
.week button[aria-pressed='true'] {
  background: var(--accent-fill);
  color: white;
}
.record {
  padding: 13px 15px;
}
.record + .record {
  border-top: 1px solid var(--fill-2);
}
.record span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.record b {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--accent-text);
}
.record img {
  width: 22px;
  height: 22px;
}
.empty {
  text-align: center;
  padding: 22px 12px;
  margin: 0;
}
@media (max-width: 350px) {
  .days {
    margin: 0 -8px;
  }
  .week {
    padding-inline: 0;
  }
}
@media (hover: hover) {
  .days button:not(:disabled, [aria-pressed='true']):hover {
    background: var(--fill-2);
    border-radius: 14px;
  }
}
</style>
