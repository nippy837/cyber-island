<script setup>
import { useRecords } from '../shared/useRecords.js'
import RecordFooter from '../shared/RecordFooter.vue'
import MovingNumber from '../shared/MovingNumber.vue'

const props = defineProps({ island: Object, readPage: Function })
const { entries, pending, hasMore, error, more } = useRecords(props.readPage, 'wallet')
const date = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const signed = (amount) => (amount > 0 ? '+' + amount : String(amount))
</script>
<template>
  <div class="ledger">
    <div class="totals" aria-label="当前余额">
      <span><img src="/art/coin.svg" alt="金币" /><MovingNumber :value="island.coins" /></span>
      <span><img src="/art/diamond.svg" alt="钻石" /><MovingNumber :value="island.collection.diamond" /></span>
    </div>
    <small>按北京时间从新到旧排列</small>
    <div v-if="!pending && !error && !entries.length" class="empty">
      <strong>还没有收支记录</strong>
      <small>下次赚取或花费金币、钻石时，明细会记在这里。</small>
    </div>
    <ul v-else-if="entries.length">
      <li v-for="row in entries" :key="row.id" v-memo="[row]">
        <div>
          <strong>{{ row.reason }}</strong>
          <small>{{ date.format(row.at) }}</small>
        </div>
        <div class="changes">
          <div v-if="row.coins">
            <strong :class="{ gain: row.coins > 0 }">{{ signed(row.coins) }} 金币</strong>
            <small>余额 {{ row.balance }}</small>
          </div>
          <div v-if="row.diamonds">
            <strong :class="{ gain: row.diamonds > 0 }">{{ signed(row.diamonds) }} 钻石</strong>
            <small>余额 {{ row.diamondBalance }}</small>
          </div>
        </div>
      </li>
    </ul>
    <RecordFooter :pending="pending" :error="error" :has-more="hasMore" @more="more" />
  </div>
</template>
<style scoped>
.ledger {
  min-height: min(470px, 55dvh);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.totals,
.totals > span,
li {
  display: flex;
  align-items: center;
}
.totals {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-bottom: 14px;
}
.totals > span {
  justify-content: center;
  gap: 7px;
  padding: 14px 4px;
  background: var(--bg-cell);
  border-radius: 18px;
  font-weight: 650;
  font-size: clamp(1.06rem, 4vw, 1.3rem);
}
img {
  width: 30px;
  height: 30px;
}
ul {
  list-style: none;
  padding: 0 16px;
  margin: 8px 0;
  background: var(--bg-cell);
  border-radius: 18px;
}
li {
  justify-content: space-between;
  gap: 10px;
  padding: 14px 0;
  font-size: 0.94rem;
  content-visibility: auto;
  contain-intrinsic-size: auto 71px;
}
li + li {
  border-top: 1px solid var(--fill-2);
}
li small {
  margin-top: 3px;
}
.changes {
  text-align: right;
  flex: 0 0 auto;
}
.changes > div + div {
  margin-top: 6px;
}
.gain {
  color: var(--accent-text);
}
.empty {
  margin: 60px 14px;
  text-align: center;
}
.empty small {
  margin-top: 8px;
}
</style>
