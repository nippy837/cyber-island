<script setup>
import { ref } from 'vue'
import { ChevronRight, RotateCcw } from '@lucide/vue'
import { displayMode, qualities, setDisplayMode } from './display.js'
import { seasons, skies } from '../weather/weather.js'
defineProps({
  accountLabel: String,
  avatar: Object,
  musicStatus: String,
  destination: Object,
  own: Boolean,
  calm: Boolean,
  noMotion: Boolean,
  loaded: Boolean,
  weatherNow: Object,
  sound: Boolean,
})
const vibrates = typeof navigator.vibrate === 'function'
const touches = ref(false)
try {
  touches.value = localStorage.getItem('island-contact') === '1'
} catch {
  /* 隐私窗口 */
}
function contact() {
  try {
    localStorage.setItem('island-contact', touches.value ? '0' : '1')
    touches.value = !touches.value
    if (touches.value) navigator.vibrate(9)
  } catch {
    touches.value = false
  }
}
const emit = defineEmits(['open', 'sound', 'motion', 'reset'])
</script>

<template>
  <div class="rows settings">
    <button v-if="!destination" @click="emit('open', 'account')">
      岛主账号<span class="account-name">{{ accountLabel }}</span
      ><ChevronRight :size="19" />
    </button>
    <button @click="emit('open', 'guide')">新手任务与玩法<ChevronRight :size="19" /></button>
    <button v-if="loaded && !destination" @click="emit('open', 'rest')">
      陪伴模式<ChevronRight :size="19" />
    </button>
    <button @click="emit('open', 'weather')">
      岛上天气<span class="account-name"
        >{{ seasons[weatherNow.season] }}季 · {{ skies[weatherNow.weather].name }}</span
      ><ChevronRight :size="19" />
    </button>
    <button v-if="own" @click="emit('open', 'avatar')">
      出行形象<span class="account-name">{{ avatar?.type === 'human' ? '小人' : '小猫' }}</span>
      <ChevronRight :size="19" />
    </button>
    <button v-if="own || destination" @click="emit('open', 'music')">
      背景音乐<span class="account-name">{{ musicStatus }}</span>
      <ChevronRight :size="19" />
    </button>
    <div v-if="loaded" class="pixels" role="group" aria-label="画质">
      画质
      <div>
        <button
          v-for="(label, id) in qualities"
          :key="id"
          :aria-pressed="displayMode === id"
          @click="setDisplayMode(id)"
        >
          {{ label }}
        </button>
      </div>
    </div>
    <button role="switch" :aria-checked="sound" @click="emit('sound')">自然声和提示音<i></i></button>
    <button v-if="vibrates" role="switch" :disabled="calm" :aria-checked="touches && !calm" @click="contact">
      切菜时轻振反馈<i></i>
    </button>
    <button role="switch" :disabled="noMotion" :aria-checked="calm" @click="emit('motion')">
      减少动态效果{{ noMotion ? '（跟随系统）' : '' }}<i></i>
    </button>
    <button v-if="loaded" @click="emit('reset')">恢复初始视角<RotateCcw :size="19" /></button>
  </div>
  <p v-if="!loaded">开启硬件加速后可查看 3D 小岛。</p>
</template>
<style scoped>
.settings .pixels { width:100%; justify-content:space-between; font-weight:500; font-size:1.0625rem; border-top:1px solid var(--fill-2); border-bottom:1px solid var(--fill-2); padding:8px 0 }
.pixels > div { display:flex; background:var(--fill-2); padding:3px; border-radius:17px }
.settings .pixels button { border:0; justify-content:center; border-radius:14px; width:57px; min-height:40px; padding:3px; font-size:.9rem; color:var(--label-2) }
.settings .pixels button[aria-pressed=true] { background:var(--bg-cell); color:var(--accent-text); box-shadow:0 1px 4px #2b424924 }
</style>
