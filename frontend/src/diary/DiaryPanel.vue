<script setup>
import { computed, ref } from 'vue'
import { Heart, Mail, Shell } from '@lucide/vue'
import RecordFooter from '../shared/RecordFooter.vue'
import { useRecords } from '../shared/useRecords.js'

const props = defineProps({ today: String, readPage: Function })
const names = { ALL: '全部', MEMORY: '回忆', SOCIAL: '好友', DAILY: '日常' }
const icons = { MEMORY: Heart, SOCIAL: Mail, DAILY: Shell }
const kind = ref('ALL')
const diary = ref(null)
function select(id) {
  if (id === kind.value) return
  kind.value = id
  diary.value.scrollIntoView({ block: 'start' })
}
const filters = computed(() => (kind.value === 'ALL' ? {} : { kind: kind.value }))
const { entries, pending, error, hasMore, more } = useRecords(props.readPage, 'diary', filters)

// 在记录进入视图时转换一次。只对日期变化的第一行显示组标题，跨页时同一天自然合并。
const rows = computed((previous = []) => {
  if (!entries.value.length) return []
  const rows = previous[0]?.id === entries.value[0].id ? previous.slice() : []
  let previousDay = rows.at(-1)?.date
  for (const entry of entries.value.slice(rows.length)) {
    const local = new Date(entry.at + 28800000).toISOString()
    const date = local.slice(0, 10)
    const heading = date !== previousDay
    previousDay = date
    rows.push({ ...entry, date, time: local.slice(11, 16), heading })
  }
  return rows
})
</script>

<template>
  <div class="diary" ref="diary">
    <div class="filter">
      <div class="life-tabs" aria-label="日记分类" role="group">
        <button v-for="(name, id) in names" :key="id" :aria-pressed="kind === id" @click="select(id)">
          {{ name }}
        </button>
      </div>
    </div>
    <div :aria-busy="pending" :key="kind" class="records">
      <div v-if="!pending && !error && !entries.length" class="life-empty">
        <img src="/art/life.svg" alt="" />
        <strong>{{ kind === 'ALL' ? '日记从今天开始' : '还没有' + names[kind] + '记录' }}</strong>
        <small v-if="kind === 'SOCIAL'">好友来访、来信和赠礼都会留在这里。</small>
        <small v-else>岛上发生的故事会自动记下来。</small>
      </div>
      <div v-for="row in rows" :key="row.id" v-memo="[row.id, today]" class="entry">
        <h3 v-if="row.heading">
          {{ row.date === today ? '今天' : row.date }}
          <small v-if="row.date === today">{{ row.date }}</small>
        </h3>
        <div class="story">
          <time :datetime="row.date + 'T' + row.time + '+08:00'">{{ row.time }}</time>
          <component :is="icons[row.kind]" :size="16" :aria-label="names[row.kind]" role="img" />
          <span>{{ row.text }}</span>
        </div>
      </div>
    </div>
    <RecordFooter :pending="pending" :error="error" :has-more="hasMore" @more="more" />
    <small v-if="entries.length" class="life-note">仅自己可见 · 北京时间</small>
  </div>
</template>

<style scoped>
.diary {
  min-height: min(70dvh, 560px);
}
.filter {
  position: sticky;
  top: -2px;
  z-index: 1;
  padding: 2px 0 7px;
  background: var(--bg-grouped);
}
.diary .life-tabs {
  margin: 0;
}
.records {
  animation: life-reveal var(--motion-change) var(--ease-out);
}
.story {
  display: grid;
  grid-template-columns: auto auto 1fr;
  align-items: start;
  gap: 9px;
  padding: 13px;
  font-size: 0.9375rem;
  line-height: 1.55;
  background: var(--bg-cell);
}
h3 + .story {
  border-radius: 18px 18px 0 0;
}
.entry:last-child .story,
.entry:has(+ .entry h3) .story {
  border-bottom-left-radius: 18px;
  border-bottom-right-radius: 18px;
}
.story:first-child {
  border-top: 1px solid var(--fill-2);
}
.story time {
  font-size: 0.8125rem;
  padding-top: 2px;
  font-weight: 600;
  color: var(--label-2);
}
.story svg {
  color: var(--accent-text);
  margin-top: 4px;
}
.story span {
  min-width: 0;
  user-select: text;
}
.diary .life-note {
  text-align: center;
}
@starting-style {
  .story {
    opacity: 0;
  }
}
.story {
  transition: opacity var(--motion-change) var(--ease-out);
}
</style>
