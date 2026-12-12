<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { Camera, ChevronLeft, ChevronRight, Download, Pause, Play } from '@lucide/vue'
import { useRecords } from '../shared/useRecords.js'
import { climateAt, seasons, skies } from '../weather/weather.js'

const props = defineProps({ readPage: Function, capture: Function })
const emit = defineEmits(['frame', 'download'])
const { entries, pending, error, hasMore, more } = useRecords(props.readPage, 'album')
const index = ref(0)
const photo = computed(() => entries.value[index.value])
const playing = ref(false)
const saving = ref(false)
const notice = ref('')
const caption = computed(() => {
  if (!photo.value) return ''
  const { at, manual, scene } = photo.value
  const sky = climateAt(at)
  return [
    photo.value.moment || (manual ? '留念' : '当日初见'),
    '第' + scene.day + '天',
    seasons[sky.season] + '季' + skies[sky.weather].name,
  ].join(' · ')
})
const moment = computed(() =>
  new Date(photo.value.at + 28800000).toISOString().slice(0, 16).replace('T', ' ')
)
const oldest = computed(() => index.value === entries.value.length - 1)
let timer,
  disposed = false
watch(photo, (value) => {
  if (value) emit('frame', value)
})

function stop() {
  clearTimeout(timer)
  playing.value = false
}

function download() {
  stop()
  emit('download')
}

function select(pos) {
  stop()
  notice.value = ''
  index.value = pos
}

async function earlier() {
  stop()
  if (oldest.value && hasMore.value) await more()
  if (!disposed && !oldest.value) select(index.value + 1)
}

function play() {
  if (playing.value) return stop()
  notice.value = ''
  playing.value = true
  if (!index.value) index.value = entries.value.length - 1
  function next() {
    if (!document.hidden) index.value--
    if (index.value === 0) return stop()
    timer = setTimeout(next, 1800)
  }
  timer = setTimeout(next, 1800)
}

async function keep() {
  stop()
  saving.value = true
  notice.value = ''
  try {
    const saved = await props.capture()
    if (disposed) return
    entries.value = [saved, ...entries.value]
    index.value = 0
    notice.value = '已收藏此刻的小岛'
  } catch (err) {
    if (err.name !== 'AbortError') notice.value = err.name === 'Error' ? err.message : '暂时连不上相册'
  } finally {
    saving.value = false
  }
}

onUnmounted(() => {
  disposed = true
  stop()
})
</script>

<template>
  <div class="timeline">
    <div class="album-summary" aria-live="polite">
      <div>
        <strong v-if="photo">{{ moment }}</strong>
        <small>{{
          notice || error || (pending ? '正在翻开相册…' : caption || '还没有留念，从今天开始吧')
        }}</small>
      </div>
      <button v-if="error" class="pill" :disabled="pending" @click="more">重试</button>
      <button v-else class="pill" :disabled="saving || pending" @click="keep">
        <Camera :size="18" />{{ saving ? '拍摄中' : '拍下现在' }}
      </button>
    </div>
    <div v-if="photo" class="album-controls">
      <button aria-label="更早的照片" :disabled="pending || saving || (oldest && !hasMore)" @click="earlier">
        <ChevronLeft />
      </button>
      <button
        v-if="entries.length > 1"
        :aria-label="playing ? '暂停回放' : '播放时光'"
        @click="play"
        :disabled="saving || pending"
      >
        <Pause v-if="playing" /><Play v-else />
      </button>
      <input
        v-if="entries.length > 1"
        type="range"
        min="0"
        :max="entries.length - 1"
        :value="entries.length - 1 - index"
        :aria-valuetext="moment"
        :disabled="saving || pending"
        aria-label="回放时间"
        @input="select(entries.length - 1 - Number($event.target.value))"
      />
      <small v-else>每日自动记录一张</small>
      <button aria-label="更新的照片" :disabled="!index || saving || pending" @click="select(index - 1)">
        <ChevronRight />
      </button>
      <button aria-label="下载照片" @click="download">
        <Download :size="20" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.timeline {
  position: absolute;
  bottom: var(--bottom);
  left: 50%;
  transform: translateX(-50%);
  width: min(440px, calc(100% - 24px));
  padding: 14px 14px 5px;
  border-radius: 26px;
  background: var(--bg-cell);
  box-shadow: 0 6px 32px #123e5a21;
}
.album-summary,
.album-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}
.album-summary {
  justify-content: space-between;
  padding: 0 3px 6px 6px;
  font-variant-numeric: tabular-nums;
}
.album-summary .pill {
  flex-shrink: 0;
  gap: 4px;
}
.album-controls {
  gap: 2px;
}
.album-controls input,
.album-controls small {
  flex: 1;
  min-width: 0;
  text-align: center;
  accent-color: var(--accent-text);
}
.album-controls input {
  height: 44px;
  cursor: pointer;
  touch-action: pan-y;
}
.album-controls button:disabled {
  opacity: 0.35;
}
@media (max-width: 370px) {
  .album-summary strong {
    font-size: 0.9rem;
  }
  .album-summary .pill {
    padding-inline: 10px;
  }
}
@media (max-height: 480px) {
  .timeline {
    display: flex;
    gap: 12px;
    bottom: max(8px, env(safe-area-inset-bottom));
    width: min(720px, 96%);
    padding: 6px 10px;
  }
  .album-summary {
    padding: 0 4px;
  }
  .album-controls {
    flex: 1;
  }
  .album-controls input {
    width: 30px;
  }
  .album-controls small {
    display: none;
  }
}
</style>
