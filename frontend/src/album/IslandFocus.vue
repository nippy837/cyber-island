<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { X, Volume2, VolumeX } from '@lucide/vue'
import AlbumTimeline from './AlbumTimeline.vue'

const props = defineProps({
  album: Boolean,
  audible: Boolean,
  soundLabel: String,
  capture: Function,
  readPage: Function,
})
const emit = defineEmits(['exit', 'sound', 'frame', 'download'])
const stage = ref(null)
const visible = ref(true)
let timer

function wake() {
  if (props.album) return
  visible.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (stage.value?.querySelector('button:focus-visible')) return
    visible.value = false
  }, 2800)
}
onMounted(() => {
  stage.value.focus({ preventScroll: true })
  wake()
})
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <section
    ref="stage"
    class="focus-stage"
    :aria-label="album ? '时光相册' : '陪伴模式'"
    tabindex="-1"
    @keydown.esc.stop.prevent="emit('exit')"
    @pointermove="wake"
    @pointerdown="wake"
    @keydown="wake"
    @focusout="wake"
  >
    <div class="focus-tools" :class="{ sleeping: !visible }">
      <span v-if="!album">陪伴模式 · 轻触画面唤醒</span>
      <span v-else>时光相册</span>
      <button class="glass round" :aria-label="soundLabel" @click="emit('sound')">
        <Volume2 v-if="audible" /><VolumeX v-else />
      </button>
      <button class="glass round" :aria-label="album ? '退出相册' : '退出陪伴模式'" @click="emit('exit')">
        <X />
      </button>
    </div>
    <AlbumTimeline
      v-if="album"
      :read-page="readPage"
      :capture="capture"
      @frame="emit('frame', $event)"
      @download="emit('download')"
    />
  </section>
</template>

<style scoped>
.focus-stage {
  position: absolute;
  inset: 0;
  z-index: 30;
  touch-action: manipulation;
}
.focus-stage:focus {
  outline: none;
}
.focus-tools {
  display: flex;
  gap: 8px;
  align-items: center;
  position: absolute;
  right: max(var(--edge), env(safe-area-inset-right));
  top: var(--top);
  left: max(var(--edge), env(safe-area-inset-left));
  transition: opacity var(--motion-change) var(--ease-out);
}
.focus-tools span {
  margin-right: auto;
  padding: 10px 15px;
  border-radius: 24px;
  background: var(--bg-cell);
  font-weight: 600;
  font-size: 0.9rem;
}
.sleeping:not(:has(:focus-visible)) {
  opacity: 0;
  pointer-events: none;
}
@media (max-width: 420px) {
  .focus-tools span {
    font-size: 0.8125rem;
    padding: 10px 12px;
  }
}
</style>
