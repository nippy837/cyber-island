<script setup>
import { ChevronDown, RefreshCw } from '@lucide/vue'
defineProps({ pending: Boolean, hasMore: Boolean, error: String })
defineEmits(['more'])
</script>

<template>
  <div v-if="error || hasMore || pending" class="record-footer">
    <template v-if="error">
      <small role="alert">{{ error }}</small>
      <button class="pill" @click="$emit('more')"><RefreshCw :size="16" />重试</button>
    </template>
    <small v-else-if="pending" class="loading" role="status">正在读取…</small>
    <button v-else class="pill" @click="$emit('more')"><ChevronDown :size="17" />查看更多</button>
  </div>
</template>

<style scoped>
.record-footer {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  min-height: 44px;
}
.record-footer small[role='alert'] {
  color: var(--error);
  animation: record-appear var(--motion-change) var(--ease-out);
}
.loading {
  animation: record-appear var(--motion-press) var(--ease-out) var(--motion-change) backwards;
}
@keyframes record-appear {
  from {
    opacity: 0;
  }
}
</style>
