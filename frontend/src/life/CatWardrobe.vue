<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Check, Gift, Rotate3D, Shirt, X } from '@lucide/vue'
import { clothes, items, gifts, festive, tryOn, wardrobeHint } from '../decor/furnishings.js'

const props = defineProps({ island: Object, busy: Boolean, trial: Boolean })
const emit = defineEmits(['equip'])
const regular = clothes.filter((id) => !gifts.includes(id))
const holiday = ref(true)
const preview = ref('')
const wearing = computed(() => props.island.placed ?? [])
const owned = (id) => props.island.owned?.includes(id)
const worn = (id) => wearing.value.includes(id)
const shown = computed(() => (preview.value ? tryOn(wearing.value, preview.value) : wearing.value))
const dressed = computed(() => festive.every(worn) && gifts.every(owned))
const missing = computed(() => props.island.rules.prices[preview.value] - props.island.coins)
const outfitLabel = computed(() =>
  shown.value
    .filter((id) => items[id]?.slot)
    .map((id) => items[id].name)
    .join('、')
)
const canvas = ref(null)
const ready = ref(false)
let portrait

function showSeason(value) {
  preview.value = ''
  holiday.value = value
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

function draw() {
  if (!portrait) return
  portrait.sync({ type: 'cat' }, shown.value)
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
  () => showSeason(true)
)
watch(shown, draw)
onMounted(async () => {
  try {
    const { createPortrait } = await import('../world/portrait.js')
    if (!canvas.value) return
    portrait = createPortrait(canvas.value)
    draw()
  } catch {
    // 没有 WebGL 仍可换装，当前穿戴以图标和选中态展示。
    portrait?.dispose()
    portrait = null
  }
})
onBeforeUnmount(() => portrait?.dispose())
</script>

<template>
  <div class="wardrobe">
    <div class="studio" :class="{ holiday }">
      <svg class="landscape" viewBox="0 0 400 220" preserveAspectRatio="none" aria-hidden="true">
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
      <div v-if="!ready" class="flat">
        <img src="/art/cat.svg" width="85" height="85" alt="" />
        <template v-for="id in shown" :key="id">
          <img v-if="items[id]?.wear" :src="'/art/' + items[id].art" :alt="items[id].name" />
        </template>
      </div>
      <canvas
        ref="canvas"
        :class="{ loaded: ready }"
        :tabindex="ready ? 0 : -1"
        :aria-hidden="!ready"
        role="img"
        :aria-label="'小猫' + outfitLabel + '，拖动或用左右键旋转，轻点或回车回正'"
        @webglcontextlost="ready = false"
        @webglcontextrestored="draw"
        @keydown.left.prevent="portrait.rotate(-Math.PI / 8)"
        @keydown.right.prevent="portrait.rotate(Math.PI / 8)"
        @keydown.enter.prevent="portrait.reset()"
      ></canvas>
      <span v-if="ready" class="rotate"><Rotate3D :size="16" />拖动旋转</span>
      <span v-if="preview" class="trying">试穿</span>
    </div>

    <div v-if="!trial" class="categories" role="group" aria-label="衣橱分类" :class="{ regular: !holiday }">
      <button :aria-pressed="holiday" @click="showSeason(true)"><Gift :size="17" />圣诞礼物</button>
      <button :aria-pressed="!holiday" @click="showSeason(false)"><Shirt :size="17" />日常衣橱</button>
    </div>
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
.studio canvas { touch-action: pan-y }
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
.flat img:not(:first-child) { width: 40px }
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
  width: calc(50% - 3px);
  z-index: -1;
  border-radius: 13px;
  background: var(--bg-cell);
  box-shadow: 0 1px 3px #15374b1c;
  transition: transform var(--motion-panel) var(--ease-out);
}
.categories.regular::before { transform: translateX(100%) }
.categories button { flex: 1; border-radius: 13px; font-size: .9375rem; color: var(--label-2) }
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
  .studio { height: clamp(110px, 22dvh, 157px) }
  .wardrobe, .garments { gap: 6px }
  .garments button { padding-block: 5px; font-size: .8125rem; gap: 2px }
  .garments button > img { width: 36px }
  .garments svg { width: 15px; height: 15px }
  .primary { min-height: 44px }
}
@media (orientation: landscape) and (min-width: 621px) and (max-height: 520px) {
  :global(dialog:has(.body:not(.page-leave-active) .wardrobe)) { width: min(612px, 94vw) }
}
@media (orientation: landscape) and (max-height: 520px) {
  .wardrobe { grid-template-columns: minmax(0,.91fr) minmax(0,1.09fr) }
  .studio { grid-row: 1 / span 3; height: 100%; min-height: 140px }
  .rotate { font-size: 0; bottom: 4px; right: 4px }
  .garments { grid-template-columns: repeat(5,minmax(0,1fr)); gap: 2px }
  .garments button:nth-child(n) { grid-column: auto; padding-inline: 0; font-size: 0; border-radius: 10px }
  .garments button > img { width: 100%; max-width: 44px }
  .garments small { font-size: .6875rem }
  .garments svg { right: 1px; top: 1px }
  .categories button, .primary { font-size: .8125rem; gap: 2px; padding-inline: 2px }
  .categories svg, .festive span { display: none }
}
</style>
