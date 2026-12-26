<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { Droplets, Fish, Flower2, PawPrint, Shell, Send, Camera, Hand, Sprout, Check } from '@lucide/vue'
import { remaining, seedArt, visibleBeds } from '../garden/seeds.js'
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
  focusPlot: { type: Number, default: null },
  error: String,
})
const emit = defineEmits(['picture', 'wave'])
const letter = useLetter(props.username, props.destination.username)
const hostHere = computed(() => props.people.find((p) => p.username === props.destination.username))
const available = computed(() => Object.entries(props.island.life.fish).filter(([, n]) => n > 0))
// 坐标沿用岛主的种植编号。好友心跳刷新时保留空格，避免下一株移到指尖下。
const fields = computed(() => {
  const flowers = props.destination.plots
  return [
    { name: '花圃', plots: flowers, offset: 0 },
    { name: '菜园', plots: visibleBeds(props.destination), offset: flowers.length },
  ].filter(({ plots }) => plots.length)
})
const growing = computed(() =>
  fields.value.some(({ plots }) => plots.some((p) => p && p.readyAt > props.now))
)
const planted = computed(() => fields.value.some(({ plots }) => plots.some(Boolean)))
const stolenAt = (index) => props.destination.stolen?.[index] || 0

function describe(plot, place, stolen) {
  const seed = props.island.seeds[plot?.kind]
  if (!plot || !seed) return { label: place + '，空地', status: '空地' }
  const left = Math.ceil((plot.readyAt - props.now) / 1000)
  const status = stolen ? '已偷过' : left > 0 ? remaining(left) : ''
  if (status) return { label: seed.name + '，' + place + '，' + status, status }
  const reward = Math.floor(seed.reward / 2)
  return { label: '偷' + seed.name + '，' + place + '，获得 ' + reward + ' 金币', reward }
}
const rows = computed(() =>
  fields.value.map(({ name, plots, offset }) => ({
    name,
    cells: plots.map((plot, i) => {
      const index = offset + i
      const place = name + '第 ' + (i + 1) + ' 块'
      return { plot, index, ...describe(plot, place, stolenAt(index)) }
    }),
  }))
)

const note = ref(null)
watch(note, (message, _, clean) => {
  if (!message) return
  const timer = setTimeout(() => (note.value = null), message.failed ? 4500 : 2400)
  clean(() => clearTimeout(timer))
})
watch(
  () => props.error,
  (text) => {
    if (text) note.value = { text, failed: true }
  },
  { immediate: true }
)

const pending = ref(null)
async function steal({ plot, index, reward }) {
  if (props.busy || pending.value !== null || !reward) return
  note.value = null
  pending.value = index
  const { kind, readyAt } = plot
  try {
    if (!(await props.run('STEAL', { plot: index, kind, readyAt }))) return
    await nextTick()
    const coins = stolenAt(index)
    note.value = { text: props.island.seeds[kind].name + (coins ? ' · 金币 +' + coins : ' · 已记入日记') }
  } finally {
    pending.value = null
  }
}
const gifts = computed(() => [
  ['WATER', Droplets, '浇水', growing.value ? '花和菜的生长时间缩短 ¼' : '暂时不需要浇水', growing.value],
  ['FEED', PawPrint, '喂猫', '面包屑 × ' + props.island.collection.crumbs, props.island.collection.crumbs],
  ['FLOWER', Flower2, '送花', '鲜花 × ' + props.island.life.flowers, props.island.life.flowers],
  ['SHELL', Shell, '送贝壳', '贝壳 × ' + props.island.life.shells, props.island.life.shells],
  ...available.value.map(([id, n]) => ['FISH', Fish, '送一条', fishNames[id] + ' × ' + n, n, id]),
])
async function give(type, value = '') {
  note.value = null
  if (!(await props.run(type, value))) return
  if (type === 'LETTER') letter.value = ''
  note.value = { text: type === 'LETTER' ? '信已放进岛主的日记里' : '已记在彼此的日记里' }
}
</script>
<template>
  <div class="visit-panel isle-life">
    <div class="life-feedback">
      <Transition name="notify">
        <span v-if="note" :key="note.text" :role="note.failed ? 'alert' : 'status'">
          <Check v-if="!note.failed" :size="16" />{{ note.text }}
        </span>
      </Transition>
    </div>
    <div class="stats">
      <img :src="hostHere ? portraitIcon(hostHere.avatar) : '/art/boat.webp'" alt="" /><span
        >{{ destination.username
        }}<small>{{ destination.name }} · {{ hostHere ? '岛主在家' : '岛主出门了' }}</small></span
      >
    </div>
    <section aria-label="偷菜">
      <h3>偷菜<small>{{ planted ? '每株限一次 · 分走一半金币' : '还没有种下花或菜' }}</small></h3>
      <template v-if="planted || focusPlot !== null">
        <div v-for="{ name, cells } in rows" :key="name" class="field" role="group" :aria-label="name">
          <small>{{ name }}</small>
          <button
            v-for="cell in cells"
            :key="cell.index"
            :class="{ ripe: cell.reward, focus: focusPlot === cell.index }"
            :aria-current="focusPlot === cell.index || undefined"
            :aria-busy="pending === cell.index || undefined"
            :aria-label="cell.label"
            :title="cell.label"
            :disabled="busy || !cell.reward"
            @click="steal(cell)"
          >
            <img v-if="cell.plot" :src="seedArt(cell.plot.kind)" alt="" />
            <Sprout v-else :size="23" />
            <span v-if="pending === cell.index">采摘中</span>
            <span v-else-if="cell.reward">偷 +{{ cell.reward }}<img src="/art/coin.svg" alt="" /></span>
            <small v-else>{{ cell.status }}</small>
          </button>
        </div>
      </template>
    </section>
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
    <p>礼物从背包送出，每类每天限送一次。</p>
    <div class="rows">
      <div v-for="[type, icon, verb, label, count, id] of gifts" :key="id || type">
        <component :is="icon" :size="24" />
        <span>{{ label }}</span>
        <button class="pill" :disabled="busy || !count" @click="give(type, id)">{{ verb }}</button>
      </div>
    </div>
  </div>
</template>
<style scoped>
.visit-panel {
  container-type: inline-size;
}
.stats {
  padding: 12px 15px;
  margin-bottom: 12px;
}
.stats img {
  width: 54px;
}
.stats span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.visit-panel .life-feedback [role="alert"] {
  background: var(--bg-cell);
  color: var(--error);
}
section {
  padding: 12px;
  border-radius: 20px;
  background: var(--bg-cell);
}
section h3 {
  margin: 0;
  flex-wrap: wrap;
}
.field {
  display: flex;
  align-items: stretch;
  gap: 6px;
  margin-top: 9px;
}
.field > small {
  align-self: center;
  white-space: nowrap;
}
.field button {
  flex: 1;
  padding: 6px 0;
  gap: 2px;
  flex-direction: column;
  background: var(--fill-2);
  color: var(--label-2);
  border-radius: 14px;
}
.field button > img {
  width: 34px;
  height: 34px;
}
.field button:not(.ripe) > img,
.field .ripe:disabled {
  opacity: .72;
}
.field .ripe {
  background: var(--accent-fill);
  color: white;
}
.field .focus {
  outline: 2px solid var(--accent-text);
  outline-offset: 1px;
}
.field span {
  display: flex;
  align-items: center;
  font-size: .8125rem;
  line-height: 1.55;
}
.field button span,
.field button small {
  max-width: 100%;
  overflow-wrap: normal;
}
.field span img {
  width: 19px;
  height: 19px;
}
@container (max-width: 21rem) {
  .field span img { display: none }
}
@media (hover:hover) {
  .ripe:not(:disabled):hover { filter: brightness(.9) }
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
.rows svg {
  color: var(--accent-text);
}
.rows span {
  font-size: 0.93rem;
}
@container (max-width: 13rem) {
  .field {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .field > small,
  .field button:last-child:nth-of-type(odd) {
    grid-column: 1 / -1;
  }
  .field button {
    flex-direction: row;
    flex-wrap: wrap;
  }
  .actions,
  label {
    flex-wrap: wrap;
  }
  .actions > * {
    flex-basis: 6rem;
  }
  label small:not(.saved) {
    display: none;
  }
}
@media (max-width: 365px) {
  section {
    padding-inline: 9px;
  }
  .pill {
    padding-inline: 10px;
  }
}
</style>
