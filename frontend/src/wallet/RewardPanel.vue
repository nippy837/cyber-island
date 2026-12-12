<script setup>
import { ChevronRight, ReceiptText } from '@lucide/vue'
defineProps({ island: Object, busy: Boolean })
const emit = defineEmits(['open', 'action'])
</script>

<template>
  <div class="reward">
    <img src="/art/coin.svg" alt="" />
    <strong>{{ island.claimed ? '今日已领取 ' : '' }}{{ island.rules.daily.coins }} 金币</strong>
    <p>{{ island.claimed ? '已获得' : '同时获得' }} {{ island.rules.daily.xp }} 经验，{{ island.claimed ? '明天再来吧。' : '每天零点刷新。' }}</p>
  </div>
  <button v-if="island.claimed" class="primary" @click="emit('open', 'grow')">去种花赚金币</button>
  <button
    v-else
    class="primary"
    :disabled="busy"
    @click="emit('action', 'CHECK_IN', null, (before, after) => '签到成功，金币 +' + (after.coins - before.coins) + ' · 经验 +' + (after.xp - before.xp))"
  >
    领取金币
  </button>
  <button class="friends-link" @click="emit('open', 'wallet')">
    <ReceiptText :size="19" />金币与钻石明细<ChevronRight :size="18" />
  </button>
</template>
