<script setup>
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { Cat, Check, ChevronRight, LockKeyhole, Rotate3D, UserRound } from '@lucide/vue'
import { clothes, items } from '../decor/furnishings.js'
import { colors, portraitIcon, skins } from '../social/appearances.js'

const props = defineProps({ island: Object, busy: Boolean, run: Function })
const emit = defineEmits(['open'])
const haircuts = ['短发', '双辫', '卷发']
const palettes = [
  ['skin', '肤色', skins, ['浅杏', '暖杏', '蜜棕', '深棕']],
  ['color', '衣帽', colors, ['海蓝', '珊瑚橙', '向日葵黄', '薄荷绿', '紫罗兰', '蔷薇粉']],
]
const unlocked = computed(() => props.island.level >= props.island.rules.humanLevel)
const outfit = computed(() => clothes.filter((id) => props.island.placed.includes(id)))
const saved = computed(() => props.island.life.avatar ?? { type: 'cat', skin: 0, hair: 0, color: 0 })
const draft = ref({ ...saved.value })
const human = computed(() => draft.value.type === 'human')
const dirty = computed(
  () =>
    draft.value.type !== saved.value.type ||
    (human.value && ['hair', 'skin', 'color'].some((key) => draft.value[key] !== saved.value[key])),
)
const canvas = ref(null)
const ready = ref(false)
const saving = ref(false)
let portrait

// 岛屿轮询也会刷新存档。只有没有本地试穿时，才跟随其他设备的选择。
watch(saved, (next, old) => {
  if (['type', 'skin', 'hair', 'color'].every((key) => draft.value[key] === old[key])) {
    draft.value = { ...next }
  }
})

function preview() {
  portrait?.sync({ ...draft.value, catLook: props.island.life.catLook }, outfit.value)
}
function showPortrait() {
  if (!portrait) return
  preview()
  ready.value = true
}

watch([draft, outfit, () => props.island.life.catLook], preview, { deep: true })
onMounted(async () => {
  try {
    const { createPortrait } = await import('../world/portrait.js')
    if (!canvas.value) return
    portrait = createPortrait(canvas.value)
    showPortrait()
  } catch {
    // 低性能设备或浏览器禁用 WebGL 时仍可通过静态头像和衣物列表编辑。
    portrait?.dispose()
    portrait = null
  }
})
onBeforeUnmount(() => portrait?.dispose())

async function save() {
  if (!dirty.value || !unlocked.value || props.busy || saving.value) return
  saving.value = true
  try {
    // 换回小猫时保留上一次保存的小人，未保存的试穿不会覆盖它。
    const avatar = human.value ? { ...draft.value } : { ...saved.value, type: 'cat' }
    if (await props.run('AVATAR', avatar)) draft.value = { ...avatar }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="travel">
    <div class="switcher" role="group" aria-label="出行形象" :class="{ human }">
      <button :disabled="saving" :aria-pressed="!human" @click="draft.type = 'cat'"><Cat :size="18" />小猫</button>
      <button :disabled="saving || !unlocked" :aria-pressed="human" @click="draft.type = 'human'">
        <UserRound v-if="unlocked" :size="18" /><LockKeyhole v-else :size="16" />小人
      </button>
    </div>
    <div class="preview">
      <img v-if="!ready" :src="portraitIcon(draft, island.life.catLook)" alt="" width="108" height="108" />
      <canvas
        ref="canvas"
        :class="{ loaded: ready }"
        :tabindex="ready ? 0 : -1"
        :aria-hidden="!ready"
        role="img"
        :aria-label="(human ? '小人' : '小猫') + '，拖动或用左右方向键旋转形象，轻点或按回车回正'"
        @webglcontextlost="ready = false"
        @webglcontextrestored="showPortrait"
        @keydown.left.prevent="portrait.rotate(-Math.PI / 8)"
        @keydown.right.prevent="portrait.rotate(Math.PI / 8)"
        @keydown.enter.prevent="portrait.reset()"
      ></canvas>
      <small v-if="ready"><Rotate3D :size="15" />拖动旋转</small>
    </div>
    <div v-if="human" class="details" key="human">
      <div class="choices" role="group" aria-label="发型">
        <b>发型</b>
        <button
          v-for="(cut, i) in haircuts"
          :key="cut"
          :disabled="saving"
          :aria-pressed="draft.hair === i"
          @click="draft.hair = i"
        >
          {{ cut }}
        </button>
      </div>
      <div
        v-for="[key, title, values, names] in palettes"
        :key="key"
        class="choices"
        role="group"
        :aria-label="title"
      >
        <b>{{ title }}</b>
        <div class="swatches">
          <button
            v-for="(color, i) in values"
            :key="color"
            :disabled="saving"
            :aria-pressed="draft[key] === i"
            :aria-label="names[i]"
            :title="names[i]"
            @click="draft[key] = i"
          >
            <i :style="{ backgroundColor: color }"><Check v-if="draft[key] === i" :size="16" /></i>
          </button>
        </div>
      </div>
    </div>
    <button v-else class="details cat" @click="emit('open', 'wardrobe')" :disabled="saving">
      <span class="closet">
        <span
          >猫咪衣橱<small>{{
            outfit.length ? '拜访好友时，小猫会穿上这身装扮' : '给小猫挑一身出门做客的装扮'
          }}</small></span
        >
        <ChevronRight :size="18" />
      </span>
      <span class="outfit">
        <template v-if="outfit.length">
          <img
            v-for="id in outfit"
            :key="id"
            :src="'/art/' + items[id].art"
            :alt="items[id].name"
            :title="items[id].name"
            width="48"
            height="48"
          />
        </template>
        <template v-else> <img src="/art/garland.svg" alt="" width="48" height="48" />去挑选 </template>
      </span>
    </button>
    <button v-if="!unlocked" class="unlock" @click="emit('open', 'grow')">
      <span
        >{{ island.rules.humanLevel }} 级解锁小人形象<small>种花摘果攒经验，还差 {{ (island.rules.humanLevel - 1) * island.rules.xpPerLevel - island.xp }} 经验</small></span
      >
      <ChevronRight :size="18" />
    </button>
    <div v-else class="status" role="status">
      <template v-if="dirty">
        <button class="pill" :disabled="saving" @click="draft = { ...saved }">还原</button>
        <button class="primary" :disabled="busy || saving" @click="save">
          {{ saving ? '正在保存…' : '保存出行形象' }}
        </button>
      </template>
      <template v-else> <Check :size="17" />当前出行形象 · {{ human ? '小人' : '小猫' }} </template>
    </div>
  </div>
</template>

<style scoped>
.switcher {
  display: flex;
  position: relative;
  isolation: isolate;
  border-radius: 18px;
  background: var(--fill-2);
  padding: 3px;
}
.switcher::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 3px auto 3px 3px;
  width: calc(50% - 3px);
  border-radius: 15px;
  background: var(--bg-cell);
  box-shadow: 0 2px 6px #0c385518;
  transition: transform var(--motion-change) var(--ease-out);
}
.human::before {
  transform: translateX(100%);
}
.switcher button,
.choices button {
  flex: 1;
  color: var(--label-2);
  border-radius: 14px;
}
.switcher [aria-pressed='true'],
.choices [aria-pressed='true'] {
  color: var(--accent-text);
}
.preview {
  margin-block: 12px;
  display: grid;
  place-items: center;
  position: relative;
  height: clamp(150px, 24dvh, 205px);
  border-radius: 22px;
  background: radial-gradient(ellipse at 50% 80%, var(--bg-cell), transparent 78%), var(--fill-2);
}
.preview canvas {
  touch-action: pan-y;
  border-radius: inherit;
}
.preview canvas:not(.loaded) {
  pointer-events: none;
}
.preview small {
  position: absolute;
  right: 12px;
  bottom: 10px;
  display: flex;
  align-items: center;
  gap: 4px;
  pointer-events: none;
}
.status,
.choices,
.closet,
.unlock,
.outfit,
.swatches {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.9375rem;
}
.status,
.unlock {
  min-height: 48px;
  color: var(--accent-text);
  font-weight: 600;
  padding: 0 4px;
}
.status {
  margin-top: 12px;
  min-height: 50px;
  justify-content: center;
  gap: 12px;
}
.status .primary {
  margin: 0;
  flex: 1;
}
.status > * {
  animation: gentle-alert var(--motion-change) var(--ease-out);
}
.details {
  background: var(--bg-cell);
  border-radius: 20px;
  padding: 8px 14px;
  animation: gentle-alert var(--motion-change) var(--ease-out);
}
.cat {
  display: grid;
  width: 100%;
  grid-template-columns: 1fr;
  min-height: 178px;
  align-content: stretch;
  gap: 0;
}
.choices {
  min-height: 54px;
}
.choices + .choices,
.outfit {
  border-top: 1px solid var(--fill-2);
}
.choices > button[aria-pressed='true'] {
  background: var(--fill-2);
}
.choices b {
  min-width: 2.5em;
}
.swatches {
  flex: 1;
  gap: 0;
  flex-wrap: wrap;
}
.swatches button {
  max-width: 64px;
  border-radius: 50%;
}
.swatches i {
  display: grid;
  place-items: center;
  width: 29px;
  height: 29px;
  color: white;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px #0001;
  transition: transform var(--motion-change) var(--ease-out);
}
.swatches [aria-pressed='true'] i {
  transform: scale(1.08);
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}
.swatches svg {
  background: #152530b3;
  padding: 2px;
  border-radius: 50%;
  stroke-width: 3;
}
.closet,
.unlock {
  width: 100%;
  padding-block: 8px;
  text-align: left;
  justify-content: space-between;
}
.closet small,
.unlock small {
  margin-top: 4px;
}
.outfit {
  padding-top: 6px;
  justify-content: center;
  gap: 12px;
  color: var(--accent-text);
}
.unlock {
  margin-top: 8px;
}
@media (max-width: 375px) {
  .details {
    padding-inline: 10px;
  }
  .choices {
    flex-wrap: wrap;
    gap: 0;
    padding-block: 4px;
  }
  .choices:last-child b {
    display: none;
  }
  .swatches button {
    max-width: none;
  }
  .preview small {
    font-size: 0.75rem;
    bottom: 6px;
    right: 8px;
  }
}
@media (max-height: 670px) {
  .preview {
    margin-block: 7px;
    height: clamp(112px, 24dvh, 150px);
  }
  .details {
    padding-block: 3px;
  }
  .cat {
    min-height: 141px;
  }
  .choices {
    min-height: 45px;
    padding-block: 0;
  }
  .status {
    margin-top: 7px;
    min-height: 44px;
  }
  .unlock {
    margin-top: 4px;
  }
  .status .primary {
    min-height: 44px;
  }
}
@media (hover: hover) {
  .swatches button:not(:disabled):hover i {
    transform: scale(1.12);
  }
  .choices > button:hover,
  .switcher button:not(:disabled):hover {
    background: var(--fill-2);
  }
  .cat:hover .closet,
  .unlock:hover {
    color: var(--accent-text);
    text-decoration: underline;
  }
}
</style>
