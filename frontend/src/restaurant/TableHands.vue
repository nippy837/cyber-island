<script setup>
import { computed } from 'vue'
import { Droplets, Soup, Sparkles, X } from '@lucide/vue'
import { gestures, prompts, names } from './useRestaurant.js'
const props = defineProps({ shift: Object, hint: String })
defineEmits(['choose', 'cancel'])
const icons = { water: Droplets, clean: Sparkles, deliver: Soup }
const actions = computed(() =>
  props.shift?.pausedAt
    ? []
    : (props.shift?.guests || [])
        .map((guest) => ({ guest, kind: gestures[guest.phase] }))
        .filter(({ kind, guest }) => icons[kind] && !guest.helped?.includes(kind))
)
</script>

<template>
  <div v-if="hint || actions.length" class="table-tools">
    <div v-if="hint" class="glass instruction" role="status">
      {{ hint }}<button aria-label="退出桌边操作" @click="$emit('cancel')"><X :size="17" /></button>
    </div>
    <button
      v-else
      v-for="{ guest, kind } in actions"
      :key="guest.id"
      class="glass"
      @click="$emit('choose', kind, guest)"
    >
      <component :is="icons[kind]" :size="16" /> {{ names[guest.id] }} · {{ prompts[kind] }}
    </button>
  </div>
</template>
<style scoped>
.table-tools {
  display: flex;
  gap: 8px;
  position: absolute;
  left: 50%;
  translate: -50%;
  top: var(--top);
  z-index: 2;
  max-width: 96vw;
  align-items: center;
  white-space: nowrap;
}
.table-tools > button,
.instruction {
  background: #fff7e5f0;
  color: #44654d;
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 15px;
}
.instruction {
  padding-right: 2px;
}
.instruction button {
  min-width: 42px;
}
@media (max-width: 1100px) {
  .table-tools {
    top: calc(var(--top) + 55px);
  }
}
@media (max-width: 610px) {
  .table-tools > button {
    padding: 0 10px;
    font-size: 12px;
  }
  .instruction {
    font-size: 13px;
    white-space: normal;
  }
}
@media (max-height: 500px) {
  .table-tools {
    top: calc(var(--top) + 45px);
    left: max(8px, env(safe-area-inset-left));
    translate: 0;
    flex-direction: column;
    align-items: flex-start;
  }
  .table-tools > button,
  .instruction {
    font-size: 12px;
    max-width: 172px;
    white-space: normal;
  }
}
</style>
