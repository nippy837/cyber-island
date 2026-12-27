<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Cat, Check, Gift, Maximize2, Minimize2, Rotate3D, Shirt, X } from '@lucide/vue'
import './inspector.css'
import CatLookEditor from './CatLookEditor.vue'
import { catOptions, catParts, normalizeCatLook, sameLook, rebaseLook } from './catLooks.js'
import { clothes, items, gifts, festive, tryOn, wardrobeHint } from '../decor/furnishings.js'

const props = defineProps({
  island: Object,
  busy: Boolean,
  trial: Boolean,
  run: Function,
  giftFirst: Boolean,
})
const emit = defineEmits(['equip', 'save'])
const regular = clothes.filter((id) => !gifts.includes(id))
const section = ref(props.giftFirst ? 'holiday' : 'style')
const holiday = computed(() => section.value === 'holiday')
const styling = computed(() => section.value === 'style')
const saved = computed(() => normalizeCatLook(props.island.life.catLook))
const draft = ref({ ...saved.value })
const changed = computed(() => !sameLook(saved.value, draft.value))
const detail = computed(() =>
  Object.keys(catParts)
    .map((key) => catOptions[key][draft.value[key]])
    .join('、')
)
const undressed = ref(false)
const editor = ref(null)
let subject = 'body',
  happy = false
const preview = ref('')
const wearing = computed(() => (props.island.placed ?? []).filter((id) => items[id]?.slot))
const owned = (id) => props.island.owned?.includes(id)
const worn = (id) => wearing.value.includes(id)
const shown = computed(() =>
  styling.value && undressed.value ? [] : preview.value ? tryOn(wearing.value, preview.value) : wearing.value
)
const dressed = computed(() => festive.every(worn) && gifts.every(owned))
const missing = computed(() => props.island.rules.prices[preview.value] - props.island.coins)
const outfitLabel = computed(() => shown.value.map((id) => items[id].name).join('、'))
const canvas = ref(null)
const enlarged = ref(false)
const touched = ref(false)
const ready = ref(false)
const unavailable = ref(false)
let portrait

function shrink(event) {
  if (!enlarged.value) return
  event.preventDefault()
  event.stopPropagation()
  enlarged.value = false
}
function selectPage(value) {
  preview.value = ''
  section.value = value
  if (styling.value) editor.value?.pose()
  else pose()
}
function pose(part = 'body', smile = false) {
  subject = part
  happy = smile
  portrait?.show(subject)
  portrait?.smile(happy)
}

function choose(id) {
  if (props.busy) return
  if (!owned(id) && !gifts.includes(id)) {
    preview.value = preview.value === id ? '' : id
    return
  }
  preview.value = ''
  emit('equip', id)
}

function describe(id) {
  const name = items[id].name
  if (worn(id)) return items[id].remove + name
  if (owned(id)) return items[id].wear + name
  if (props.trial || !gifts.includes(id)) return '试穿' + name
  return '免费领取' + name
}

function lostPreview() {
  ready.value = false
  unavailable.value = true
  enlarged.value = false
}
function draw() {
  if (!portrait) return
  const catLook = styling.value && undressed.value ? { ...draft.value, neck: 'none' } : draft.value
  portrait.sync({ type: 'cat', catLook }, shown.value)
  unavailable.value = false
  ready.value = true
}
watch(
  () => props.island.owned,
  () => {
    if (owned(preview.value)) preview.value = ''
  }
)
watch(
  () => props.trial,
  () => {
    selectPage('holiday')
    draft.value = { ...saved.value }
  }
)
watch(saved, (next, old) => {
  if (!sameLook(next, old)) draft.value = rebaseLook(next, old, draft.value)
})
watch([shown, draft, undressed], draw)
watch(holiday, visible => portrait?.holiday(visible))
onMounted(async () => {
  try {
    const { createPortrait } = await import('../world/portrait.js')
    if (!canvas.value) return
    portrait = createPortrait(canvas.value, true)
    portrait.holiday(holiday.value)
    draw()
    if (styling.value) editor.value?.pose()
    else pose(subject, happy)
  } catch {
    // 没有 WebGL 仍可换装，当前穿戴以图标和选中态展示。
    portrait?.dispose()
    portrait = null
    lostPreview()
  }
})
onBeforeUnmount(() => portrait?.dispose())
</script>

<template>
  <div class="wardrobe" :class="{ enlarged, 'inspector-full': enlarged }" @keydown.esc="shrink">
    <div class="studio" :class="{ holiday, styling }">
      <svg v-if="!ready" class="landscape" viewBox="0 0 400 220" preserveAspectRatio="none" aria-hidden="true">
        <g fill="#fff7d7">
          <circle
            v-for="i in 33"
            :key="i"
            :cx="(i * 59) % 397"
            :cy="(i * 31) % 154"
            :r="0.8 + (i % 3) * 0.38"
          />
          <path d="M69 26l2 7 7 2-7 2-2 8-2-8-7-2 7-2zM304 66l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
        </g>
        <path fill="#b3d4dd" d="M0 126Q68 106 166 156T400 120V220H0Z" />
        <g
          v-for="(tree, i) in [7, 77, 329, 393, 37, 359]"
          :key="i"
          :transform="'translate(' + tree + ' ' + (i % 2 ? 65 : 82) + ') scale(' + (i < 4 ? 0.68 : 1) + ')'"
        >
          <path
            :fill="i < 4 ? '#68909c' : '#276570'"
            d="M0 0l22 42h-8l17 30H17l23 34h-80l23-34h-14l17-30h-8z"
          />
          <path
            fill="#e8f7ff"
            d="M0 0l19 36L1 30l-15 6zM-12 46L4 52l14-4 8 14L4 57l-28 9zM-18 75L1 80l16-5 13 16L1 86l-31 7z"
          />
        </g>
        <path fill="#e3f4ff" d="M0 167Q88 138 181 168T400 151V220H0Z" />
        <path fill="#f9fbf8" d="M0 156Q83 179 180 172T400 175V220H0Z" />
      </svg>
      <div v-if="!ready" class="flat" role="status">
        {{ unavailable ? '此设备暂时无法预览 3D 小猫' : '小猫准备中…' }}
      </div>
      <canvas
        ref="canvas"
        :class="{ loaded: ready }"
        :tabindex="ready ? 0 : -1"
        :aria-hidden="!ready"
        role="img"
        :aria-label="
          '小猫，' +
          detail +
          (outfitLabel ? '、' + outfitLabel : '') +
          '，拖动或左右键旋转，双指、滚轮或加减键缩放，轻点或回车回正'
        "
        @webglcontextlost="lostPreview"
        @keydown.+.prevent="portrait.zoom(1.25)"
        @keydown.-.prevent="portrait.zoom(0.8)"
        @keydown.home.prevent="portrait.reset()"
        @pointerdown="touched = true"
        @wheel="touched = true"
        @webglcontextrestored="draw"
        @keydown.left.prevent="portrait.rotate(-Math.PI / 8)"
        @keydown.right.prevent="portrait.rotate(Math.PI / 8)"
        @keydown.enter.prevent="portrait.reset()"
      ></canvas>
      <button
        v-if="ready"
        class="expand"
        :aria-label="enlarged ? '收起预览' : '放大预览'"
        :aria-pressed="enlarged"
        @click="enlarged = !enlarged"
      >
        <component :is="enlarged ? Minimize2 : Maximize2" :size="18" />
      </button>
      <span v-if="ready && !touched" class="rotate"><Rotate3D :size="16" />拖动旋转 · 双指缩放</span>
      <button
        v-if="styling"
        class="hide-outfit"
        :title="undressed ? '显示穿搭' : '暂时隐藏穿搭'"
        :aria-pressed="undressed"
        @click="undressed = !undressed"
      >
        <Shirt :size="15" />{{ undressed ? '显示穿搭' : '隐藏穿搭' }}
      </button>
      <button
        v-if="!styling && changed"
        class="hide-outfit"
        :aria-label="trial ? '应用外观' : '保存外观'"
        :disabled="busy"
        @click="emit('save', draft)"
      >
        <Check :size="16" />{{ trial ? '应用外观' : '保存外观' }}
      </button>
      <span v-if="preview" class="trying" :class="{ pending: changed }">试穿</span>
    </div>

    <div
      v-show="!enlarged"
      class="categories"
      role="group"
      aria-label="衣橱分类"
      :class="[section, { trial }]"
    >
      <button :aria-pressed="holiday" @click="selectPage('holiday')"><Gift :size="17" />圣诞礼物</button>
      <button :aria-pressed="styling" @click="selectPage('style')"><Cat :size="17" />小猫外观</button>
      <button v-if="!trial" :aria-pressed="section === 'regular'" @click="selectPage('regular')">
        <Shirt :size="17" />日常衣橱
      </button>
    </div>
    <CatLookEditor
      v-show="styling && !enlarged"
      ref="editor"
      :island="island"
      :run="run"
      @applied="undressed = false"
      v-model="draft"
      :saved="saved"
      :changed="changed"
      :busy="busy"
      :trial="trial"
      @pose="pose"
      @save="emit('save', $event)"
    />
    <template v-if="!styling && !enlarged">
      <div :key="holiday" class="garments" role="group" aria-label="猫咪装扮">
        <button
          v-for="id in holiday ? gifts : regular"
          :key="id"
          :aria-pressed="shown.includes(id)"
          :aria-label="describe(id)"
          :title="wardrobeHint(id, wearing)"
          :disabled="busy"
          @click="choose(id)"
        >
          <img :src="'/art/' + items[id].art" alt="" />
          <span>{{ items[id].name }}</span>
          <small v-if="!holiday && !owned(id)"
            ><img src="/art/coin.svg" alt="金币" />{{ island.rules.prices[id] }}</small
          >
          <Check v-if="shown.includes(id)" :size="18" />
        </button>
      </div>
      <button
        v-if="holiday"
        class="primary festive"
        :class="{ dressed }"
        :disabled="busy || dressed"
        :aria-label="dressed ? '圣诞套装已穿好' : '一键穿上圣诞套装'"
        @click="emit('equip', 'christmasSet')"
      >
        <Check v-if="dressed" :size="19" /><Gift v-else :size="19" />
        {{ dressed ? '圣诞套装已穿好' : '一键穿上圣诞套装' }}
        <span v-if="!dressed && !trial">免费</span>
      </button>
      <div v-else-if="preview" class="buy" :key="preview">
        <button class="round" aria-label="取消试穿" @click="preview = ''"><X :size="20" /></button>
        <button class="primary" :disabled="busy || missing > 0" @click="emit('equip', preview)">
          {{
            missing > 0
              ? '还差 ' + missing + ' 金币'
              : island.rules.prices[preview] + ' 金币购买' + items[preview].name
          }}
        </button>
      </div>
      <small v-else class="tip">选一件试穿 · 余额 {{ island.coins }} 金币</small>
    </template>
  </div>
</template>
<style scoped>
.wardrobe {
  --gift: #b5283c;
  display: grid;
  gap: 10px;
}
.studio {
  position: relative;
  height: clamp(130px, 28dvh, 230px);
  border-radius: 22px;
  overflow: hidden;
  background: linear-gradient(162deg, #e0f2e9, #a4d6dc);
  isolation: isolate;
}
.studio.holiday {
  background: radial-gradient(ellipse at 50% 105%, #ffd598, transparent 64%),
    linear-gradient(160deg, #1b3b5b 2%, #427699 62%, #9ed9ea);
}
.studio.styling {
  background: radial-gradient(ellipse at 55% 52%, #fff9ed, #ffe7cf 78%, #f7d4ba);
  height: clamp(175px, 32dvh, 300px);
}
.studio canvas { touch-action: none; cursor: grab }
.studio canvas:active { cursor: grabbing }
.landscape { position: absolute; width: 100%; height: 100%; transition: opacity var(--motion-change) }
.studio:not(.holiday) .landscape { opacity: 0 }
.flat {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}
.flat { color:#634433; font-size:.84rem }
.holiday .flat { color:white }
.rotate, .trying {
  display: flex;
  position: absolute;
  align-items: center;
  pointer-events: none;
  gap: 4px;
  bottom: 7px;
  right: 10px;
  color: #365667;
  font-weight: 550;
  font-size: .75rem;
}
.trying { inset: 10px auto auto 12px; color: #16554e }
.trying.pending { inset: auto auto 7px 12px }
.categories {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  background: var(--fill-2);
  border-radius: 16px;
  padding: 0 3px;
}
.categories::before {
  content: '';
  position: absolute;
  inset: 3px auto 3px 3px;
  width: calc((100% - 6px) / 3);
  z-index: -1;
  border-radius: 13px;
  background: var(--bg-cell);
  box-shadow: 0 1px 3px #15374b1c;
  transition: transform var(--motion-panel) var(--ease-out);
}
.categories.style::before { transform: translateX(100%) }
.categories.regular::before { transform: translateX(200%) }
.categories.trial::before { width: calc(50% - 3px) }
.hide-outfit { position: absolute; left: 6px; top: 6px; color: #265165; background: #ffffffac; padding: 0 10px; border-radius: 20px; font-size: .78rem; min-height: 36px }
@media (max-width: 405px) { .categories:not(.trial) svg { display: none } }
@media (max-width: 345px) { .categories button { font-size: .8125rem } }
.categories button { flex: 1; padding: 0; gap: 4px; border-radius: 13px; font-size: .9375rem; color: var(--label-2) }
.categories button[aria-pressed=true] { color: var(--accent-text) }
.garments { display: grid; grid-template-columns: repeat(6,minmax(0,1fr)); gap: 8px; animation: life-reveal var(--motion-change) var(--ease-out) }
.garments button {
  min-width: 0;
  grid-column: span 2;
  flex-direction: column;
  position: relative;
  gap: 4px;
  background: var(--bg-cell);
  border-radius: 17px;
  padding: 8px 3px;
  font-size: .875rem;
  line-height: 1.35;
  box-shadow: inset 0 0 0 0 transparent;
  transition: box-shadow var(--motion-change), scale var(--motion-change) var(--ease-out);
}
.garments button:nth-child(-n+2) { grid-column: span 3 }
.garments button[aria-pressed=true] { box-shadow: inset 0 0 0 2px var(--accent-text); color: var(--accent-text) }
.garments button > img {
  width: clamp(38px, 7.4dvh, 63px);
  aspect-ratio: 1;
  transition: transform var(--motion-panel) var(--ease-out);
}
.garments button[aria-pressed=true] > img { transform: scale(1.08) rotate(-5deg) }
.garments small { display: flex; align-items: center; gap: 3px; line-height: 1 }
.garments small img { width: 15px }
.garments svg {
  position: absolute;
  right: 6px;
  top: 6px;
  background: var(--accent-fill);
  color: white;
  border-radius: 50%;
  padding: 2px;
  stroke-width: 3;
  animation: pop var(--motion-panel) var(--ease-out);
}
.primary { margin: 0; font-size: .98rem }
.festive { background: var(--gift) }
.festive span { border-radius: 9px; padding: 2px 5px; background: #fff2; font-size: .75rem; margin-left: 2px }
.festive.dressed { outline: none; background: var(--fill-2); color: var(--accent-text) }
.tip { text-align: center; line-height: 50px }
.buy { display: flex; align-items: center; gap: 6px }
.buy .round { background: var(--bg-cell); flex: none; width: 44px; height: 44px }
@media (max-height: 690px) {
  .studio, .studio.styling { height: clamp(110px, 22dvh, 157px) }
  .wardrobe, .garments { gap: 6px }
  .garments button { padding-block: 5px; font-size: .8125rem; gap: 2px }
  .garments button > img { width: 36px }
  .garments svg { width: 15px; height: 15px }
  .primary { min-height: 44px }
}
@media (min-width:740px) {
  :global(dialog:has(.body:not(.page-leave-active) .wardrobe)) { width:min(1090px, 95vw) }
}
@media (min-width:740px) and (min-height:521px) {
  .wardrobe { grid-template-columns:minmax(0,1.2fr) minmax(313px,1fr); grid-template-rows:auto 1fr auto; column-gap:18px }
  .studio, .studio.styling { grid-row:1 / 4; height:100%; min-height:min(545px,61dvh) }
  .wardrobe :deep(.editor) { align-content:center; gap:16px }
  .wardrobe :deep(.presets img) { width:min(90%, 111px) }
  .wardrobe :deep(.presets button) { gap:15px }
  .wardrobe :deep(.parts button) { min-height:44px }
  .garments { align-content:center }
}
@media (orientation: landscape) and (max-height: 520px) {
  .wardrobe { grid-template-columns: minmax(0,.91fr) minmax(0,1.09fr) }
  .categories button { min-height: 36px }
  .studio, .studio.styling { grid-row: 1 / span 3; height: 100%; min-height: 140px }
  .hide-outfit { font-size: .68rem }
  .rotate { font-size: 0; bottom: 4px; right: 4px }
  .garments { grid-template-columns: repeat(5,minmax(0,1fr)); gap: 2px }
  .garments button:nth-child(n) { grid-column: auto; padding-inline: 0; font-size: 0; border-radius: 10px }
  .garments button > img { width: 100%; max-width: 44px }
  .garments small { font-size: .6875rem }
  .garments svg { right: 1px; top: 1px }
  .categories button, .primary { font-size: .8125rem; gap: 2px; padding-inline: 2px }
  .categories svg, .festive span { display: none }
}
.expand { position:absolute; top:6px; right:6px; color:#234b59; background:#fff9; border-radius:50%; min-height:38px; width:38px; padding:0 }
.wardrobe.enlarged { display:block }
.enlarged .studio { height:100dvh; border-radius:0; animation:life-reveal var(--motion-panel) var(--ease-out) }
.enlarged .expand { right:calc(var(--preview-right) + 51px); top:var(--preview-top); width:44px; height:44px }
.enlarged .hide-outfit { left:max(12px,env(safe-area-inset-left)); top:var(--preview-top) }
.enlarged .rotate { bottom:max(12px,var(--safe-bottom)) }
@media (max-height: 720px) {
  .rotate { font-size:0; bottom:8px; gap:0 }
  .hide-outfit { font-size:.72rem }
}
@media (orientation: landscape) and (max-height: 370px) {
  :global(dialog:has(.body:not(.page-leave-active) .wardrobe)) { max-height: 99dvh; --title-height: 54px }
  :global(dialog:has(.body:not(.page-leave-active) .wardrobe) > section) { max-height: 99dvh }
  :global(dialog:has(.body:not(.page-leave-active) .wardrobe) .title) { padding-block: 10px 0 }
  :global(.body:has(.wardrobe)) { padding-bottom: max(8px, var(--safe-bottom)) }
}
@media (max-width:350px) and (max-height:650px) {
  .hide-outfit { width:37px; font-size:0; padding:0; gap:0 }
}
</style>
