<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Check, ChevronRight, Fish, Heart, Crosshair, Maximize2, Minimize2, Minus, Plus, Sailboat, Sparkles } from '@lucide/vue'
import { fishNames } from './catalog.js'
import './inspector.css'
import FishArt from './FishArt.vue'
import UpgradeOffer from './UpgradeOffer.vue'

const props = defineProps({ island: Object, run: Function, busy: Boolean, trial: Boolean })
const emit = defineEmits(['open'])
const life = computed(() => props.island.life)
const voyage = computed(() => life.value.voyage)
const ids = computed(() => life.value.tank)
const capacity = computed(() =>
  life.value.areas.includes('aquarium')
    ? props.island.rules.aquariumCapacity
    : props.island.rules.tankCapacity
)
const kinds = computed(() => [...new Set(ids.value)])
const stock = computed(() => [...new Set([...ids.value, ...Object.keys(life.value.fish)])])
const fed = (id) => voyage.value?.fedOn === props.island.today && voyage.value.fed.includes(id)
const selected = ref(kinds.value.find((id) => !fed(id)) || kinds.value[0])
const bond = computed(() => voyage.value?.bonds?.[selected.value] || 0)
const feedback = ref('')
const manage = ref(false)
const canvas = ref(null)
const ready = ref(false)
const enlarged = ref(false)
function shrink(event) {
  if (!enlarged.value) return
  event.preventDefault()
  event.stopPropagation()
  enlarged.value = false
}
let view

function sync() {
  if (!kinds.value.includes(selected.value)) selected.value = kinds.value[0]
  view?.sync(ids.value, voyage.value?.bonds ?? {})
}
function select(id) {
  selected.value = id
  feedback.value = ''
  view?.focus(id)
}
function overview() {
  view?.focus()
}
async function feed() {
  const id = selected.value
  if (props.busy || !id || fed(id)) return
  if (!(await props.run('FISH_FEED', id))) return
  view?.feed(id)
  feedback.value = props.island.feedback
}
async function move(id, intoTank) {
  feedback.value = ''
  if (await props.run(intoTank ? 'TANK' : 'UNTANK', id)) {
    if (intoTank) select(id)
    if (!stock.value.length) manage.value = false
  }
}
async function place(location) {
  if (location === voyage.value?.placement) return
  if (await props.run('TANK_PLACE', location)) {
    feedback.value = location === 'window' ? '鱼缸已放在一楼窗边' : '鱼缸已放在一楼靠墙矮柜'
  }
}

watch([ids, voyage], sync)
onMounted(async () => {
  try {
    const { createTankView } = await import('../world/aquarium.js')
    if (!canvas.value) return
    view = createTankView(canvas.value, (id) => {
      selected.value = id
      feedback.value = ''
    })
    sync()
    ready.value = true
  } catch {
    view?.dispose()
    view = null
  }
})
onBeforeUnmount(() => view?.dispose())
</script>

<template>
  <div class="aquarium" :class="{ 'inspector-full': enlarged }" @keydown.esc="shrink">
    <div class="panorama">
      <canvas
        ref="canvas"
        :class="{ loaded: ready }"
        :tabindex="ready ? 0 : -1"
        role="img"
        aria-label="鱼缸。轻点小鱼跟随，双指或加减键缩放，方向键旋转，Home 键复位"
        @webglcontextlost="ready = false"
        @webglcontextrestored="ready = true"
      ></canvas>
      <div v-if="!ready" class="still-water">
        <FishArt v-for="(id, i) of ids" :id="id" :key="i" />
      </div>
      <button v-if="ready" class="round" aria-label="鱼缸全景" title="鱼缸全景" @click="overview">
        <Crosshair :size="17" />
      </button>
      <button
        v-if="ready"
        class="round expand"
        :aria-label="enlarged ? '退出全屏看鱼' : '全屏看鱼'"
        :aria-pressed="enlarged"
        @click="enlarged = !enlarged"
      >
        <component :is="enlarged ? Minimize2 : Maximize2" :size="18" />
      </button>
      <span v-if="ready && ids.length">点鱼跟随 · 双指缩放</span>
      <div v-if="feedback" :key="feedback" role="status" class="drop">
        <Sparkles :size="16" />{{ feedback }}
      </div>
    </div>
    <div class="place" role="group" aria-label="一楼鱼缸位置">
      <button
        v-for="(name, key) in { window: '窗边', shelf: '靠墙矮柜' }"
        :key="key"
        :aria-pressed="(voyage?.placement || 'window') === key"
        :disabled="busy"
        @click="place(key)"
      >
        <Check v-if="(voyage?.placement || 'window') === key" :size="15" />{{ name }}
      </button>
      <button v-if="stock.length" :aria-expanded="manage" @click="manage = !manage">
        {{ manage ? '看小鱼' : '管理' }} · {{ ids.length }}/{{ capacity }}
      </button>
      <small v-else role="status">可养 {{ capacity }} 条</small>
    </div>
    <div v-if="manage" class="stock">
      <div v-for="id in stock" :key="id">
        <FishArt :id="id" />
        <span
          >{{ fishNames[id]
          }}<small
            >缸里 {{ ids.filter((item) => item === id).length }} · 鱼篓 {{ life.fish[id] || 0 }}</small
          ></span
        >
        <button
          :aria-label="'取回一条' + fishNames[id]"
          :disabled="busy || !ids.includes(id)"
          @click="move(id, false)"
        >
          <Minus :size="18" />
        </button>
        <button
          :aria-label="'放入一条' + fishNames[id]"
          :disabled="busy || !life.fish[id] || ids.length >= capacity"
          @click="move(id, true)"
        >
          <Plus :size="18" />
        </button>
      </div>
    </div>
    <template v-else-if="ids.length">
      <div v-if="kinds.length > 1" class="swim" role="group" aria-label="选择小鱼">
        <button
          v-for="id in kinds"
          :key="id"
          :aria-label="fishNames[id]"
          :aria-pressed="selected === id"
          @click="select(id)"
        >
          <FishArt :id="id" /><i v-if="!fed(id)"></i>
        </button>
      </div>
      <div class="care">
        <FishArt :id="selected" />
        <div>
          <strong>{{ fishNames[selected] }}</strong>
          <small><Heart :size="14" fill="currentColor" /> 亲密 {{ bond }}/100</small>
          <progress :value="bond" max="100" aria-label="亲密度"></progress>
        </div>
        <button class="pill" :disabled="busy || fed(selected)" @click="feed">
          {{ fed(selected) ? '今天吃饱了' : '投喂' }}
        </button>
      </div>
      <small class="tip">{{
        fed(selected)
          ? '明天再来喂它。亲密达到 30，出海遇到同种鱼时更容易靠近。'
          : '每天每种鱼可以喂一次，偶尔会收到回礼。'
      }}</small>
    </template>
    <button v-else-if="stock.length" class="primary" @click="manage = true">
      <Fish :size="18" />从鱼篓放入小鱼
    </button>
    <UpgradeOffer
      v-if="!trial"
      project="aquarium"
      :island="island"
      :run="run"
      :busy="busy"
    >{{ capacity }} 条 → {{ island.rules.aquariumCapacity }} 条</UpgradeOffer>
    <button
      v-if="!manage"
      :class="ids.length || stock.length ? 'link' : 'primary'"
      @click="emit('open', 'explore')"
    >
      <Sailboat :size="19" />{{ voyage?.run ? '继续上次航程' : '出海找小鱼' }} <ChevronRight :size="16" />
    </button>
    <button v-else-if="!trial" class="link" @click="emit('open', 'fishing')">
      去钓鱼和出售渔获<ChevronRight :size="17" />
    </button>
  </div>
</template>

<style scoped>
.aquarium {
  display: grid;
  gap: 10px;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr);
}
.panorama {
  position: relative;
  isolation: isolate;
  height: clamp(186px, 34dvh, 290px);
  background: radial-gradient(ellipse at 55% 2%, #d8fbf1, #83d4d3 49%, #38768e 100%);
  overflow: hidden;
  border-radius: 22px;
  color: #174456;
}
.panorama canvas {
  touch-action: none;
}
.panorama .round {
  position: absolute;
  right: 6px;
  top: 6px;
  background: #ffffffb0;
  color: #12485d;
}
.panorama > span {
  position: absolute;
  bottom: 5px;
  left: 50%;
  transform: translateX(-50%);
  pointer-events: none;
  color: white;
  font-size: 0.74rem;
  white-space: nowrap;
  text-shadow: 0 1px 4px #20343a;
}
.still-water {
  position: absolute;
  inset: 20%;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
}
.drop {
  pointer-events: none;
  position: absolute;
  top: 12px;
  left: 12px;
  max-width: calc(100% - 64px);
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 18px;
  background: #ffffffe6;
  box-shadow: 0 4px 13px #1439551f;
  font-weight: 650;
  font-size: 0.81rem;
  animation: pop var(--motion-panel) var(--ease-out);
}
.place,
.swim,
.care,
.stock > div {
  display: flex;
  align-items: center;
  gap: 7px;
}
.place button {
  border-radius: 18px;
  padding: 0 11px;
  font-size: 0.86rem;
  color: var(--label-2);
  background: var(--fill-2);
  gap: 3px;
}
.place button[aria-pressed='true'],
.place button[aria-expanded] {
  color: var(--accent-text);
  background: var(--bg-cell);
}
.place button[aria-pressed='true'] {
  box-shadow: inset 0 0 0 1.5px currentColor;
}
.place button[aria-expanded],
.place small {
  margin-left: auto;
}
.swim {
  overflow-x: auto;
  padding: 1px;
  scrollbar-width: thin;
}
.swim button {
  position: relative;
  border-radius: 14px;
  width: 60px;
  flex: none;
  background: var(--bg-cell);
  padding: 2px 5px;
}
.swim button[aria-pressed='true'] {
  box-shadow: inset 0 0 0 2px var(--accent-text);
}
.swim i {
  position: absolute;
  right: 6px;
  top: 5px;
  height: 6px;
  width: 6px;
  background: var(--accent-fill);
  border-radius: 50%;
}
.stock,
.care {
  background: var(--bg-cell);
  padding: 10px 14px;
  border-radius: 20px;
}
.care {
  gap: 12px;
}
.stock > div + div {
  border-top: 1px solid var(--fill-2);
}
.stock span,
.care div {
  flex: 1;
  font-size: 0.95rem;
  padding-block: 5px;
}
.stock small,
.care small {
  display: flex;
  gap: 4px;
  align-items: center;
  font-size: 0.8rem;
  margin-top: 1px;
}
.care small svg {
  color: #de5873;
}
.care progress {
  display: block;
  width: 100%;
  height: 5px;
  margin-top: 5px;
  accent-color: #e37080;
}
.care button:disabled {
  background: var(--fill-2);
  color: var(--label-2);
  font-size: 0.81rem;
}
.stock button {
  border-radius: 50%;
  color: var(--accent-text);
  background: var(--fill-2);
}
.stock button:disabled {
  opacity: 0.36;
}
.primary {
  margin: 0;
}
.link {
  color: var(--accent-text);
  font-size: 0.92rem;
}
.tip {
  text-align: center;
  line-height: 1.46;
  font-size: 0.8125rem;
}
@media (max-width: 355px) {
  .place {
    gap: 4px;
  }
  .place button {
    font-size: 0.79rem;
    padding: 0 7px;
  }
  .care {
    gap: 7px;
    padding-inline: 10px;
  }
  .care button {
    padding: 0 10px;
  }
}
@media (orientation: landscape) and (max-height: 520px) {
  :global(dialog:has(.body:not(.page-leave-active) .aquarium)) {
    width: min(750px, 94vw);
  }
  .aquarium {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
    gap: 6px;
  }
  .panorama {
    grid-row: 1 / span 6;
    height: min(68dvh, 320px);
    position: sticky;
    top: 0;
  }
  .aquarium > :not(.panorama) {
    grid-column: 2;
  }
}
.panorama .round:not(.expand) { right:auto; left:6px }
@media (min-width:730px), (orientation:landscape) and (min-width:550px) {
  :global(dialog:has(.body:not(.page-leave-active) .aquarium)) { width:min(1070px, 96vw) }
  .aquarium { grid-template-columns:minmax(0,1.6fr) minmax(255px,1fr); grid-auto-rows:min-content; column-gap:17px; align-items:center }
  .aquarium > :not(.panorama) { grid-column:2 }
  .panorama { grid-row:1 / 6; height:100%; min-height:min(497px,60dvh) }
}
.inspector-full { display:block }
.inspector-full > :not(.panorama) { display:none }
.inspector-full .panorama { height:100dvh; border-radius:0 }
.inspector-full .panorama .round { top:var(--preview-top) }
.inspector-full .panorama .expand { right:calc(var(--preview-right) + 51px) }
.inspector-full .panorama .round:not(.expand) { left:max(12px,env(safe-area-inset-left)) }
.inspector-full .panorama > span { bottom:max(12px,var(--safe-bottom)); font-size:.93rem }
</style>
