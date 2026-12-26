<script setup>
import { computed, ref } from 'vue'
import { Droplets, Fish, Flower2, PawPrint, Shell, Send, Camera, Hand } from '@lucide/vue'
import { fishNames } from '../life/catalog.js'
import { portraitIcon } from './appearances.js'
import { useLetter } from './useLetter.js'
const props = defineProps({
  username: String,
  destination: Object,
  island: Object,
  now: Number,
  people: Array,
  busy: Boolean,
  run: Function,
})
const emit = defineEmits(['picture', 'wave'])
const letter = useLetter(props.username, props.destination.username)
const note = ref('')
const hostHere = computed(() => props.people.find((p) => p.username === props.destination.username))
const available = computed(() => Object.entries(props.island.life.fish).filter(([, n]) => n > 0))
const growing = computed(() => [...props.destination.plots, ...(props.destination.beds || [])].some((p) => p && p.readyAt > props.now))
const gifts = computed(() => [
  ['WATER', Droplets, '浇水', growing.value ? '花和菜的生长时间缩短 ¼' : '暂时不需要浇水', growing.value],
  ['FEED', PawPrint, '喂猫', '面包屑 × ' + props.island.collection.crumbs, props.island.collection.crumbs],
  ['FLOWER', Flower2, '送花', '鲜花 × ' + props.island.life.flowers, props.island.life.flowers],
  ['SHELL', Shell, '送贝壳', '贝壳 × ' + props.island.life.shells, props.island.life.shells],
  ...available.value.map(([id, n]) => ['FISH', Fish, '送一条', fishNames[id] + ' × ' + n, n, id]),
])
async function give(type, value = '') {
  note.value = ''
  if (!(await props.run(type, value))) return
  if (type === 'LETTER') letter.value = ''
  note.value = type === 'LETTER' ? '信已放进岛主的日记里' : '已记在彼此的日记里'
}
</script>
<template>
  <div class="visit-panel">
    <div class="stats">
      <img :src="hostHere ? portraitIcon(hostHere.avatar) : '/art/boat.webp'" alt="" /><span
        >{{ destination.username
        }}<small>{{ destination.name }} · {{ hostHere ? '岛主在家' : '岛主出门了，可以留封信' }}</small></span
      >
    </div>
    <div class="actions">
      <button class="pill" :disabled="busy" @click="emit('wave')"><Hand :size="17" />挥挥手</button>
      <button class="pill" :disabled="busy" @click="emit('picture')">
        <Camera :size="17" />{{ hostHere ? '一起合影' : '拍张照片' }}
      </button>
    </div>
    <form @submit.prevent="give('LETTER', letter.trim())">
      <label for="letter">写给岛主的信<small :class="{ saved: letter }" :aria-hidden="!letter">已暂存草稿</small></label>
      <div class="compose">
        <input id="letter" v-model="letter" placeholder="今天的海风真舒服" maxlength="100" :readonly="busy" />
        <button class="pill" :disabled="busy || !letter.trim()"><Send :size="16" />送信</button>
      </div>
    </form>
    <p>物品从自己的背包送出。每位好友每天可收到每类心意各一次。</p>
    <div class="rows">
      <div v-for="[type, icon, verb, label, count, id] of gifts" :key="id || type">
        <component :is="icon" :size="24" />
        <span>{{ label }}</span>
        <button class="pill" :disabled="busy || !count" @click="give(type, id)">{{ verb }}</button>
      </div>
    </div>
    <p class="result" v-if="note" role="status">{{ note }}</p>
  </div>
</template>
<style scoped>
.stats {
  padding: 12px 15px;
}
.stats img {
  width: 54px;
}
.stats span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.actions,
.compose {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 10px 0 15px;
}
.actions > * {
  flex: 1;
}
label {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
label small {
  opacity: 0;
  transition: opacity var(--motion-change);
}
label small.saved {
  opacity: 1;
}
input {
  margin: 0;
  min-width: 0;
}
.rows svg,
.result {
  color: var(--accent-text);
}
.rows span {
  font-size: 0.93rem;
}
.result {
  position: sticky;
  bottom: 0;
  margin: 0;
  padding: 12px 0;
  background: var(--bg-grouped);
  text-align: center;
}
@media (max-width: 355px) {
  .pill {
    padding-inline: 10px;
  }
}
</style>
