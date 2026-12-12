<script setup>
import { ChevronRight, ReceiptText } from '@lucide/vue'
defineProps({ island: Object, busy: Boolean })
const emit = defineEmits(['open', 'action'])
</script>

<template>
  <div class="reward">
    <img src="/art/coin.svg" alt="" />
    <strong>{{ island.claimed ? '今日已领取 30 金币' : '30 金币' }}</strong>
    <p>{{ island.claimed ? '已获得 10 经验，明天再来吧。' : '同时获得 10 经验，每天零点刷新。' }}</p>
  </div>
  <button v-if="island.claimed" class="primary" @click="emit('open', 'grow')">去种花赚金币</button>
  <button
    v-else
    class="primary"
    :disabled="busy"
    @click="emit('action', 'CHECK_IN', null, '签到成功，金币 +30 · 经验 +10')"
  >
    领取金币
  </button>
  <button class="friends-link" @click="emit('open', 'wallet')">
    <ReceiptText :size="19" />金币与钻石明细<ChevronRight :size="18" />
  </button>
</template>
