<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { Check, Dices, Heart, RotateCcw, SlidersHorizontal, Trash2, Undo2, X } from '@lucide/vue'
import {
  catOptions,
  catParts,
  catDials,
  catPresets,
  coatColors,
  eyeColors,
  defaultLook,
  randomLook,
  sameLook,
  rebaseLook,
  normalizeCatLook,
} from './catLooks.js'
import { catIcon } from './catIcon.js'
import { items } from '../decor/furnishings.js'

const props = defineProps({
  saved: Object,
  busy: Boolean,
  changed: Boolean,
  trial: Boolean,
  run: Function,
  island: Object,
})
const look = defineModel({ type: Object, required: true })
const emit = defineEmits(['pose', 'save', 'applied'])
const sections = { presets: '造型', shape: '身体', hair: '毛发', details: '五官', favorites: '收藏' }
const parts = {
  shape: ['body', 'ears', 'tail', 'neck'],
  hair: ['fur', 'coat', 'pattern'],
  details: ['face', 'eyeShape', 'eyes', 'blush'],
}
const page = ref('presets')
const part = ref('')
const history = ref([])
const removing = ref('')
const favorite = computed(() => props.island.life.catStyles || [])
const limit = computed(() => props.island.rules.styleLimit ?? 6)
const sameOutfit = (row) => {
  const outfit = (props.island.placed || []).filter((id) => items[id]?.slot)
  return row.outfit.length === outfit.length && row.outfit.every((id) => outfit.includes(id))
}
const sameStyle = computed(() =>
  favorite.value.some((row) => sameLook(look.value, row.look) && sameOutfit(row))
)
const tails = {
  classic: 'M10 36C32 36 24 26 34 11',
  fluffy: 'M12 36C34 33 22 24 34 13',
  bob: 'M12 36Q24 36 26 27',
  curl: 'M9 37C34 37 44 9 27 9C15 9 15 25 26 22',
}
const scarves = { sage: '#849258', sky: '#64aaca', rose: '#c84e67' }
let moving
function pose() {
  nextTick(() => emit('pose', part.value || 'body', sameLook(look.value, catPresets[1])))
}
function select(key) {
  part.value = key
  removing.value = ''
  pose()
}
function section(key) {
  page.value = key
  select(parts[key]?.[0] || '')
}
function replace(next, continuous = false) {
  if (props.busy || sameLook(next, look.value)) return
  if (!continuous) {
    history.value = [...history.value.slice(-15), look.value]
  }
  look.value = { ...next }
}
function choose(id) {
  replace({ ...look.value, [part.value]: id })
  pose()
}
function preview(value) {
  replace(value)
  section('presets')
}
function adjust(key, value) {
  replace({ ...look.value, [key]: Number(value) }, moving === key)
  moving = key
}
function undo() {
  if (!props.busy && history.value.length) {
    look.value = history.value.pop()
    pose()
  }
}
async function saveFavorite() {
  if (props.busy || sameStyle.value || favorite.value.length >= limit.value) return
  if (await props.run('CAT_PIN', look.value)) section('favorites')
}
async function apply(row) {
  if (props.busy) return
  if (await props.run('CAT_APPLY', row.id)) {
    history.value = []
    look.value = normalizeCatLook(row.look)
    emit('applied')
    pose()
  }
}
async function remove(id) {
  if (removing.value !== id) removing.value = id
  else if (await props.run('CAT_UNPIN', id)) removing.value = ''
}
watch(
  () => props.saved,
  (next, old) => {
    if (!sameLook(next, old)) history.value = history.value.map((item) => rebaseLook(next, old, item))
  }
)
defineExpose({ pose })
</script>

<template>
  <div class="editor" @keydown.ctrl.z.prevent="undo" @keydown.meta.z.prevent="undo">
    <div class="parts" role="group" aria-label="小猫造型分类">
      <button v-for="(label, key) in sections" :key="key" :aria-pressed="page === key" @click="section(key)">
        {{ label }}
      </button>
    </div>
    <div v-if="parts[page]" class="tabs" role="group" :aria-label="sections[page]">
      <button v-for="id in parts[page]" :key="id" :aria-pressed="part === id" @click="select(id)">
        {{ id === 'fur' ? '毛质' : catParts[id] }}
      </button>
    </div>
    <div v-if="page === 'presets'" class="presets reveal" role="group" aria-label="三种预设">
      <button
        v-for="(kitten, i) in catPresets"
        :key="i"
        :aria-pressed="sameLook(look, kitten)"
        :disabled="busy"
        @click="preview(kitten)"
      >
        <img :src="catIcon(kitten, i === 1)" alt="" />
        {{ catOptions.body[kitten.body] }}
      </button>
    </div>
    <template v-else-if="page === 'favorites'">
      <div class="saves reveal" v-if="favorite.length">
        <div v-for="(row, i) in favorite" :key="row.id" class="saved">
          <button
            :aria-label="'换上收藏 ' + (i + 1) + '，' + catOptions.body[row.look.body]"
            :disabled="busy"
            @click="apply(row)"
          >
            <img :src="catIcon(row.look)" alt="" width="44" height="44" />
            <span
              >{{ catOptions.coat[row.look.coat] }} · {{ catOptions.body[row.look.body] }}
              <small>{{ catOptions.fur[row.look.fur] }} · {{ catOptions.pattern[row.look.pattern] }}</small>
            </span>
            <img
              v-for="id in row.outfit"
              :key="id"
              :src="'/art/' + items[id]?.art"
              alt=""
              width="20"
              height="20"
            />
            <Check
              v-if="sameLook(saved, row.look) && sameLook(look, row.look) && sameOutfit(row)"
              :size="16"
            />
          </button>
          <button
            :aria-label="removing === row.id ? '确认移除' : '移除收藏 ' + (i + 1)"
            :disabled="busy"
            @click="remove(row.id)"
          >
            <span v-if="removing === row.id">移除</span>
            <Trash2 v-else :size="16" />
          </button>
          <button v-if="removing === row.id" aria-label="取消移除" @click="removing = ''">
            <X :size="16" />
          </button>
        </div>
      </div>
      <small v-if="!favorite.length" class="empty">收藏喜欢的外观和穿搭，就能在这里一键换上。</small>
      <button
        class="save-style"
        :aria-label="sameStyle ? '已收藏' : favorite.length >= limit ? '收藏已满' : '收藏当前搭配'"
        :disabled="busy || sameStyle || favorite.length >= limit"
        @click="saveFavorite"
      >
        <Heart :size="17" :fill="sameStyle ? 'currentColor' : 'none'" />
        {{ sameStyle ? '已收藏' : favorite.length >= limit ? '收藏已满' : '收藏当前搭配' }} ·
        {{ favorite.length }}/{{ limit }}
      </button>
    </template>
    <div v-else-if="page === 'tune'" class="sliders reveal">
      <label v-for="(text, key) in catDials" :key="key">
        {{ text }}
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          :aria-label="text"
          :value="look[key]"
          :disabled="busy"
          @input="adjust(key, $event.target.value)"
          @pointerdown="moving = ''"
          @change="moving = ''"
          @blur="moving = ''"
        />
        <small>{{ look[key] }}</small>
      </label>
    </div>
    <div v-else :key="part" class="options reveal" :class="part" role="group" :aria-label="catParts[part]">
      <button
        v-for="(name, id) in catOptions[part]"
        :key="id"
        :disabled="busy"
        :aria-pressed="look[part] === id"
        :aria-label="name"
        :title="name"
        @click="choose(id)"
      >
        <i v-if="part === 'coat'" :style="{ '--color': coatColors[id] }"></i>
        <i v-else-if="part === 'eyes'" :style="{ '--color': eyeColors[id] }"></i>
        <svg
          v-else-if="part === 'tail'"
          viewBox="0 0 48 48"
          aria-hidden="true"
          fill="none"
          stroke-linecap="round"
        >
          <path
            :d="tails[id]"
            stroke="#3c2645"
            stroke-opacity=".28"
            :stroke-width="id === 'fluffy' ? 18 : 11"
          />
          <path :d="tails[id]" :stroke="coatColors[look.coat]" :stroke-width="id === 'fluffy' ? 16 : 9" />
          <path
            v-if="look.pattern === 'tabby'"
            :d="tails[id]"
            stroke="#773d16"
            stroke-opacity=".48"
            stroke-dasharray="2 10"
            :stroke-width="id === 'fluffy' ? 15 : 8"
            stroke-linecap="butt"
          />
        </svg>
        <svg v-else-if="part === 'neck' && id !== 'none'" viewBox="0 0 52 48" aria-hidden="true">
          <path d="M4 11Q26 21 48 11Q51 27 26 31Q2 26 4 11" :fill="scarves[id]" />
          <circle cx="26" cy="30" r="7.5" fill="#ffb439" />
          <path d="M19 29H33M26 34V38" stroke="#915817" stroke-linecap="round" />
        </svg>
        <X v-else-if="part === 'neck'" :size="28" />
        <svg
          v-else-if="part === 'fur'"
          viewBox="0 0 50 48"
          aria-hidden="true"
          fill="none"
          stroke-linecap="round"
        >
          <circle cx="25" cy="24" r="17" :fill="coatColors[look.coat]" />
          <path
            v-for="n in 37"
            :key="n"
            :transform="'rotate(' + n * 137.5 + ' 25 24)'"
            :d="
              'M25 ' +
              (n % 3 === 0 ? 21 : 16) +
              ' q' +
              (id === 'fluffy' ? -6 : -2) +
              ' -6 1 -' +
              (id === 'fluffy' ? 15 - (n % 5) : id === 'short' ? 8 : 11)
            "
            :stroke="n % 3 === 0 ? '#7e442361' : '#fffbeca6'"
            :stroke-width="id === 'velvet' ? 1 : 1.5"
          />
        </svg>
        <img
          v-else
          :src="
            catIcon({
              ...look,
              [part]: id,
              ...(part === 'body' ? { face: catPresets.find((p) => p.body === id).face } : {}),
            })
          "
          alt=""
        />
        <span>{{ name }}</span>
      </button>
    </div>
    <div class="controls">
      <button aria-label="随机搭配" title="随机搭配" :disabled="busy" @click="preview(randomLook())">
        <Dices :size="21" />
      </button>
      <button aria-label="撤销修改" title="撤销修改" :disabled="busy || !history.length" @click="undo">
        <Undo2 :size="20" />
      </button>
      <button
        aria-label="恢复默认"
        title="恢复默认"
        :disabled="busy || sameLook(look, defaultLook)"
        @click="preview(defaultLook)"
      >
        <RotateCcw :size="18" />
      </button>
      <button
        aria-label="微调"
        title="微调"
        :aria-pressed="page === 'tune'"
        @click="section(page === 'tune' ? 'presets' : 'tune')"
      >
        <SlidersHorizontal :size="18" />
      </button>
      <button class="primary" :disabled="busy || !changed" @click="emit('save', look)">
        <Check v-if="!changed" :size="17" />{{ changed ? (trial ? '应用外观' : '保存外观') : '当前外观' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.editor {
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-width: 0;
}
.controls {
  margin-top: auto;
}
.parts,
.tabs,
.controls,
.saved {
  display: flex;
  gap: 4px;
  align-items: center;
}
.editor button {
  min-width: 0;
  padding: 0 4px;
  border-radius: 13px;
  font-weight: 550;
  font-size: 0.875rem;
  gap: 4px;
}
.parts button,
.tabs button {
  flex: 1;
  min-height: 38px;
  color: var(--label-2);
}
.parts button[aria-pressed='true'] {
  color: var(--accent-text);
  background: var(--bg-cell);
  box-shadow: 0 1px 5px #12394012;
}
.tabs button {
  font-size: 0.8125rem;
  min-height: 34px;
}
.tabs button[aria-pressed='true'],
.controls button[aria-pressed='true'] {
  color: var(--accent-text);
  background: var(--fill-2);
}
.reveal {
  animation: life-reveal var(--motion-change) var(--ease-out);
}
.presets,
.options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.ears,
.tail,
.neck,
.coat {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.presets button,
.options button,
.saved,
.save-style {
  background: var(--bg-cell);
  border-radius: 16px;
  padding: 8px 2px;
  flex-direction: column;
  transition:
    scale var(--motion-change) var(--ease-out),
    box-shadow var(--motion-change);
}
.presets img,
.options img,
.options svg {
  width: min(95%, clamp(44px, 8.2dvh, 72px));
  aspect-ratio: 1;
  height: auto;
  transition: transform var(--motion-panel) var(--ease-out);
}
.options img,
.options svg {
  max-width: 43px;
}
.options .lucide {
  height: 43px;
  padding: 8px;
}
.presets button[aria-pressed='true'],
.options button[aria-pressed='true'] {
  color: var(--accent-text);
  box-shadow: inset 0 0 0 2px currentColor;
}
.presets button[aria-pressed='true'] img,
.options button[aria-pressed='true'] img {
  transform: scale(1.07) rotate(-4deg);
}
.options i {
  display: inline-block;
  flex: none;
  border-radius: 50%;
  background: var(--color);
  width: 20px;
  height: 20px;
  box-shadow:
    inset 0 0 0 1px #6e351525,
    inset -2px -2px 5px #50251214;
}
.eyes i {
  background:
    radial-gradient(circle at 65% 30%, #fffdec 5%, transparent 19%),
    radial-gradient(circle at 40% 42%, #281b19 30%, var(--color) 45%, var(--color) 58%, #26140f 68%);
}
:is(.coat, .pattern, .eyes) button {
  flex-direction: row;
  min-height: 42px;
  padding: 4px 0;
  font-size: 0.8125rem;
}
.pattern button img {
  width: 35px;
}
.sliders,
.saves {
  display: grid;
  gap: 6px;
}
.sliders {
  background: var(--bg-cell);
  padding: 8px 12px;
  border-radius: 18px;
}
.sliders label {
  display: grid;
  grid-template-columns: 3.3em 1fr 2em;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}
.sliders input {
  appearance: auto;
  width: 100%;
  min-width: 0;
  height: 33px;
  padding: 0;
  margin: 0;
  background: transparent;
  accent-color: var(--accent-fill);
  cursor: pointer;
  touch-action: pan-y;
}
.sliders small {
  text-align: end;
}
.controls button {
  background: var(--bg-cell);
  flex: 0 1 44px;
  min-height: 44px;
}
.controls button.primary {
  width: auto;
  flex: 1 0 auto;
  background: var(--accent-fill);
  font-size: 0.9375rem;
  margin: 0;
  padding-inline: 9px;
}
.controls button.primary:disabled {
  background: var(--fill-2);
  color: var(--label-2);
  opacity: 1;
  outline: none;
}
.empty {
  text-align: center;
  padding: 18px 4px;
  margin-block: auto;
}
.editor .save-style {
  width: 100%;
  flex-direction: row;
  color: var(--accent-text);
  min-height: 43px;
}
.saves {
  max-height: min(25dvh, 210px);
  overflow: auto;
  overscroll-behavior: contain;
  border-radius: 14px;
}
.saved {
  flex-direction: row;
  padding: 3px 5px 3px 2px;
  gap: 0;
}
.saved button {
  min-height: 40px;
  flex: 0 0 40px;
  color: var(--label-2);
}
.saved button:first-child {
  color: inherit;
  flex: 1 1 auto;
  justify-content: flex-start;
  gap: 2px;
  font-size: 0.8125rem;
}
.saved button:first-child span {
  text-align: start;
  flex: 1;
  margin-inline: 4px;
}
.saved small {
  display: block;
  font-size: 0.75rem;
}
.saved button:first-child svg {
  color: var(--accent-text);
}
@media (min-height: 725px) {
  .editor {
    min-height: 280px;
  }
  .presets,
  .options {
    flex: 1;
  }
  .saves {
    max-height: 120px;
  }
  .sliders {
    margin-block: auto;
  }
}
@media (max-height: 720px), (max-width: 365px) {
  .editor {
    gap: 6px;
  }
  .editor button {
    font-size: 0.8125rem;
  }
  .options i {
    width: 16px;
    height: 16px;
  }
  .presets img {
    width: 46px;
  }
  .options img,
  .options svg {
    width: 30px;
  }
  .options,
  .presets {
    gap: 4px;
  }
  .pattern button {
    gap: 0;
  }
  .pattern button img {
    width: 28px;
  }
  .saved img:not(:first-child) {
    width: 15px;
    height: 15px;
  }
}
@media (orientation: landscape) and (max-height: 520px) {
  .parts button,
  .tabs button {
    min-height: 30px;
  }
  .presets button,
  .options button {
    padding: 3px;
    font-size: 0.75rem;
    gap: 0;
  }
  :is(.coat, .pattern, .eyes) button {
    min-height: 32px;
    padding: 0;
  }
  .controls button,
  .editor .save-style {
    min-height: 36px;
  }
  .controls button.primary {
    font-size: 0.8125rem;
    padding-inline: 4px;
  }
  .sliders {
    gap: 2px;
    padding-block: 2px;
  }
  .sliders input {
    height: 26px;
  }
}
@media (orientation: portrait) and (max-height: 724px) {
  .editor {
    min-height: 222px;
  }
  .coat {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .coat i {
    width: 23px;
    height: 23px;
  }
  .coat button span {
    display: none;
  }
  .saves {
    max-height: 108px;
  }
  .presets,
  .options {
    flex: 1;
  }
  .options:is(.coat, .pattern, .eyes) button {
    min-height: 39px;
  }
  .sliders input {
    height: 29px;
  }
}
@media (orientation: landscape) and (max-height: 520px) {
  .coat {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .coat button span {
    display: none;
  }
  .editor {
    gap: 4px;
  }
}
</style>
