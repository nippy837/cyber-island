<script setup>
import { ref, watch } from 'vue'
const props = defineProps({ value: Number })
const rising = ref(false)
watch(
  () => props.value,
  (current, previous) => {
    rising.value = current > previous
  },
)
</script>
<template>
  <span class="digits" :class="{ rising }">
    <Transition name="digit" @before-leave="(node) => node.setAttribute('aria-hidden', 'true')">
      <span :key="value">{{ value }}</span>
    </Transition>
  </span>
</template>
<style scoped>
.digits {
  position: relative;
  display: inline-grid;
  vertical-align: baseline;
  overflow: clip;
  font-variant-numeric: tabular-nums;
  --shift: -0.64em;
}
.digits.rising {
  --shift: 0.64em;
}
.digit-enter-active,
.digit-leave-active {
  transition:
    transform var(--motion-change) var(--ease-out),
    opacity var(--motion-change) var(--ease-out);
}
.digit-leave-active {
  position: absolute;
  inset: 0;
}
.digit-enter-from {
  opacity: 0;
  transform: translateY(var(--shift));
}
.digit-leave-to {
  opacity: 0;
  transform: translateY(calc(-1 * var(--shift)));
}
</style>
