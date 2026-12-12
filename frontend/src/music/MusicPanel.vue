<script setup>
import { computed, ref } from 'vue'
import { AudioLines, Music2, Pause, Play, Repeat2, Trash2, Upload, Volume1, VolumeX } from '@lucide/vue'

const props = defineProps({ music: Object, sound: Boolean })
const picker = ref(null)
const replacement = ref(null)
const removing = ref(false)
const problem = ref('')
const song = computed(() => props.music.track?.name)
const pending = computed(() => !!props.music.task)
const actions = { load: '正在读取音乐…', upload: '正在上传…', download: '正在准备播放…', remove: '正在移除…' }

const playbackLabel = computed(() => {
  if (actions[props.music.task]) return actions[props.music.task]
  if (!song.value) return props.sound ? '海浪与雨声' : '自然声已关闭'
  return props.music.playing ? '循环播放中' : props.music.status
})

function cancel() {
  replacement.value = null
  removing.value = false
  problem.value = ''
}
function select(event) {
  const [file] = event.target.files
  event.target.value = ''
  if (!file || pending.value) return
  cancel()
  if (!file.size || !/\.(mp3|wav)$/i.test(file.name)) {
    problem.value = '请选择有效的 MP3 或 WAV 文件'
  } else if (file.size > 12 * 1024 * 1024) {
    problem.value = '文件太大了，请选择 12 MB 以内的音乐'
  } else if (song.value) {
    replacement.value = file
  } else {
    props.music.upload(file)
  }
}
function askRemove() {
  cancel()
  removing.value = true
}
function retry() {
  cancel()
  props.music.retry()
}
function confirm() {
  if (replacement.value) props.music.upload(replacement.value)
  else props.music.remove()
  cancel()
}
</script>

<template>
  <section class="music" :aria-busy="pending">
    <input
      ref="picker"
      type="file"
      hidden
      aria-label="选择音乐文件"
      accept=".mp3,.wav,audio/mpeg,audio/wav"
      @change="select"
    />
    <div class="record" :class="{ live: music.playing }">
      <div class="sleeve" aria-hidden="true">
        <div class="vinyl"><img src="/art/cat.svg" alt="" /></div>
      </div>
      <div class="track">
        <b :title="song">{{ song || '小岛留声机' }}</b>
        <small role="status">
          <span class="icon-swap"
            ><Transition name="icon">
              <AudioLines v-if="music.playing" :size="16" />
              <Music2 v-else :size="16" /> </Transition
          ></span>
          {{ playbackLabel }}
        </small>
      </div>
      <button
        v-if="song"
        class="play"
        :disabled="pending && music.task !== 'save'"
        :aria-label="music.playing ? '暂停背景音乐' : '播放背景音乐'"
        @click="music.toggle"
      >
        <span class="icon-swap">
          <Transition name="icon"><Pause v-if="music.playing" /><Play v-else /></Transition>
        </span>
      </button>
    </div>
    <label v-if="song" class="volume">
      <Volume1 v-if="music.volume" :size="21" /><VolumeX v-else :size="21" />
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        aria-label="背景音乐音量"
        :value="music.volume"
        :aria-valuetext="music.volume + '%'"
        :disabled="pending && music.task !== 'save'"
        @input="music.adjust($event.target.value)"
        @change="music.saveVolume"
      />
      <output>{{ music.volume }}%</output>
    </label>
    <p>未选歌时默认播放自然声。上传的音乐仅自己能听到，每个账号可保存一首 MP3 或 PCM WAV，最大 12 MB。</p>
    <Transition name="fade" mode="out-in">
      <div v-if="removing || replacement" class="confirm">
        <b v-if="replacement">用「{{ replacement.name }}」替换当前音乐？</b>
        <b v-else>移除「{{ song }}」？</b>
        <small>原曲会从你的账号中删除。</small>
        <div class="between">
          <button class="pill" @click="cancel">取消</button>
          <button class="error" :disabled="pending" @click="confirm">
            {{ replacement ? '确认替换' : '确认移除' }}
          </button>
        </div>
      </div>
      <div v-else-if="music.track" class="between">
        <button :class="song ? 'pill' : 'primary'" :disabled="pending" @click="picker.click()">
          <Repeat2 v-if="song" :size="18" /><Upload v-else :size="18" />
          {{ music.task === 'upload' ? '正在上传…' : song ? '更换音乐' : '上传并播放' }}
        </button>
        <button
          v-if="song"
          class="remove"
          :disabled="pending"
          @click="askRemove"
        >
          <Trash2 :size="17" />移除
        </button>
      </div>
    </Transition>
    <div v-if="problem || music.error" class="between alert">
      <small class="error" role="alert">{{ problem || music.error }}</small>
      <button
        v-if="!problem && music.error"
        class="pill"
        :disabled="pending"
        @click="retry"
      >
        重新载入
      </button>
    </div>
  </section>
</template>

<style scoped>
.record,
.volume,
.confirm {
  background: var(--bg-cell);
  padding: 16px;
  border-radius: 22px;
}
.record,
.volume,
.track small {
  display: flex;
  align-items: center;
  gap: 12px;
}
.record:has(+ .volume) {
  border-radius: 22px 22px 0 0;
}
.sleeve {
  width: clamp(60px, 18vw, 78px);
  aspect-ratio: 1;
  flex: none;
  position: relative;
  display: grid;
  place-items: center;
  border-radius: 16px;
  background: linear-gradient(155deg, #91e4d6, #49a5a6 61%, #197482);
  overflow: hidden;
}
.vinyl {
  display: grid;
  place-items: center;
  width: 82%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: repeating-radial-gradient(#102c41 0 3px, #213d52 3px 4px);
  box-shadow: 0 3px 5px #123a5670;
}
.vinyl img {
  width: 51%;
  border-radius: 50%;
}
.sleeve::after {
  content: '';
  width: 5px;
  height: 55%;
  position: absolute;
  top: 7%;
  right: 9%;
  background: #fff;
  border-radius: 4px;
  box-shadow: 0 1px 4px #102c4177;
  transform-origin: 50% 5%;
  transform: rotate(-1deg);
  transition: transform var(--motion-panel) var(--ease-out);
}
.live .sleeve::after {
  transform: rotate(27deg);
}
.track {
  flex: 1;
  min-width: 0;
}
.track b {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  line-height: 1.4;
}
.track small {
  gap: 5px;
  margin-top: 5px;
}
.live small {
  color: var(--accent-text);
}
.play {
  background: var(--accent-fill);
  border-radius: 50%;
  color: white;
  width: 46px;
  height: 46px;
  flex: none;
}
.play svg {
  fill: currentColor;
  width: 19px;
}
.volume {
  border-radius: 0 0 22px 22px;
  padding-top: 0;
  padding-bottom: 8px;
}
.volume input {
  min-width: 0;
  height: 44px;
  accent-color: var(--accent-fill);
  padding: 0;
  margin: 0;
  cursor: pointer;
  touch-action: pan-y;
}
.volume output {
  min-width: 4ch;
  font-variant-numeric: tabular-nums;
  text-align: right;
  color: var(--label-2);
}
.remove {
  color: var(--label-2);
  padding: 0 8px;
}
.confirm {
  overflow-wrap: anywhere;
  line-height: 1.5;
}
.confirm small {
  margin: 4px 0 12px;
}
.alert {
  margin: 12px 0 0;
}
.primary {
  margin: 0;
}
</style>
