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
    <button @click="emit('open', 'guide')">玩法说明<ChevronRight :size="19" /></button>
    <button v-if="loaded && !destination" @click="emit('open', 'rest')">
      陪伴模式<ChevronRight :size="19" />
    </button>
    <button v-if="loaded && own" @click="emit('open', 'album')">时光相册<ChevronRight :size="19" /></button>
    <button @click="emit('open', 'weather')">
      岛上天气<span class="account-name"
        >{{ seasons[weatherNow.season] }}季 · {{ skies[weatherNow.weather].name }}</span
      ><ChevronRight :size="19" />
    </button>
    <button v-if="own" @click="emit('open', 'life')">岛上生活<ChevronRight :size="19" /></button>
    <button v-if="own" @click="emit('open', 'friends')">我的好友<ChevronRight :size="19" /></button>
    <button v-if="own" @click="emit('open', 'avatar')">
      出行形象<span class="account-name">{{ avatar?.type === 'human' ? '小人' : '小猫' }}</span>
      <ChevronRight :size="19" />
    </button>
    <button v-if="own" @click="emit('open', 'profile')">修改岛名<ChevronRight :size="19" /></button>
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
  <p v-if="loaded">左右拖动旋转小岛，双指捏合或点加减键缩放。点相机可以保存一张没有按钮的照片。</p>
  <p v-else>当前使用静态预览。开启浏览器硬件加速后刷新，可查看 3D 装饰和动效。</p>
  <p>昼夜、签到和四季按北京时间更新。</p>
</template>
