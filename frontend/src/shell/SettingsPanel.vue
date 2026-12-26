<script setup>
import { ChevronRight, RotateCcw } from '@lucide/vue'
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
    <button role="switch" :aria-checked="sound" @click="emit('sound')">自然声和提示音<i></i></button>
    <button role="switch" :disabled="noMotion" :aria-checked="calm" @click="emit('motion')">
      减少动态效果{{ noMotion ? '（跟随系统）' : '' }}<i></i>
    </button>
    <button v-if="loaded" @click="emit('reset')">恢复初始视角<RotateCcw :size="19" /></button>
  </div>
  <p v-if="!loaded">开启硬件加速后可查看 3D 小岛。</p>
</template>
