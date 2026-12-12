<script setup>
defineProps({ value: Number, max: Number })
</script>

<template>
  <div role="progressbar" :aria-valuenow="value" :aria-valuemax="max" class="life-progress">
    <i :style="{ transform: 'scaleX(' + Math.min(1, value / max) + ')' }"></i>
  </div>
</template>

<style scoped>
.life-progress {
  display: block;
  width: 100%;
  height: 8px;
  border-radius: 12px;
  overflow: hidden;
  margin: 7px 0;
  background: var(--fill-2);
}
.life-progress i {
  height: 100%;
  background: var(--accent-fill);
  transform-origin: left;
  transition: transform var(--motion-panel) var(--ease-out);
}
</style>
