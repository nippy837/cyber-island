<script setup>
import { duration, stepAt } from './recipe.js'
import { computed } from 'vue'
import { ChevronLeft, BookOpen, ShoppingBasket, ArrowRight, Heart } from '@lucide/vue'
import { taskOf, hasCarrot, bowlsOf } from './pantry.js'
const props = defineProps({
  island: Object,
  now: Number,
  offline: Boolean,
  busy: Boolean,
  transit: String,
  eating: Boolean,
  notice: String,
})
defineEmits(['open', 'act', 'exit', 'finish', 'refresh'])
const job = computed(() => taskOf(props.island))
const left = computed(() => Math.max(0, Math.ceil((job.value?.readyAt - props.now) / 1000)))
const progress = computed(() =>
  job.value
    ? Math.max(0, Math.min(1, (props.now - job.value.startedAt) / (job.value.readyAt - job.value.startedAt)))
    : 0,
)
const step = computed(() => stepAt(progress.value * duration)[1])
</script>
<template>
  <button v-if="transit" class="glass route" :disabled="busy || transit === 'enter'" @click="$emit('finish')">
    {{ transit === 'enter' ? '推开小窗…' : transit === 'food' ? '直接进厨房' : '直接到家' }}
    <ArrowRight :size="17" />
  </button>
  <template v-else>
    <button class="glass leave" @click="$emit('exit')"><ChevronLeft :size="18" /> 离开餐车</button>
    <div class="tray glass" aria-label="餐车厨房">
      <button aria-label="食材仓库" @click="$emit('open', 'pantry')"><ShoppingBasket :size="22" /></button>
      <button v-if="offline" class="cook" @click="$emit('refresh')">重新连接</button>
      <button v-else-if="eating" class="cook" disabled><Heart :size="17" />亲密 +3</button>
      <button v-else-if="job" class="cook" @click="$emit('act', 'watch')" title="跟拍小猫">
        <i :style="{ '--progress': 100 * progress + '%' }" />{{ step }} · {{ left }}s
      </button>
      <button v-else-if="bowlsOf(island)" class="cook" @click="$emit('open', 'recipe')">
        <img src="/art/soup.svg" alt="" />享用或带回家
      </button>
      <button
        v-else-if="hasCarrot(island)"
        class="cook"
        :disabled="busy"
        aria-label="开始制作"
        title="暖心胡萝卜汤 · 用一根胡萝卜"
        @click="$emit('act', 'start')"
      >
        <img src="/art/carrot.svg" alt="" />×1 · 开始制作
      </button>
      <button v-else class="cook" @click="$emit('act', 'garden')">
        <img src="/art/carrot.svg" alt="" />去菜园
      </button>
      <button aria-label="暖心胡萝卜汤" @click="$emit('open', 'recipe')"><BookOpen :size="21" /></button>
    </div>
    <div v-if="notice" class="glass message" role="status">{{ notice }}</div>
  </template>
</template>
<style scoped>
.leave,
.tray,
.route,
.message {
  position: absolute;
  z-index: 2;
  color: #59351f;
  background: rgba(255, 248, 230, 0.91);
}
.leave {
  left: max(14px, env(safe-area-inset-left));
  top: max(14px, env(safe-area-inset-top));
  padding: 0 15px 0 10px;
}
.tray,
.route,
.message {
  left: 50%;
  bottom: max(18px, env(safe-area-inset-bottom));
  translate: -50%;
  display: flex;
  align-items: center;
  white-space: nowrap;
  padding: 5px 7px;
}
.message {
  bottom: max(85px, calc(env(safe-area-inset-bottom) + 69px));
  padding: 10px 16px;
  max-width: 94vw;
  white-space: normal;
}
.tray button {
  min-width: 44px;
}
.tray .cook {
  background: #9f4021;
  color: #fff;
  border-radius: 26px;
  padding: 0 15px;
  gap: 7px;
  min-width: 132px;
  opacity: 1;
}
img {
  width: 29px;
}
.route {
  padding: 0 16px;
}
i {
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: conic-gradient(white var(--progress), #ffffff4a 0);
  mask: radial-gradient(transparent 43%, black 48%);
}
@media (max-height: 510px) {
  .tray,
  .route {
    bottom: max(6px, env(safe-area-inset-bottom));
    padding: 2px 4px;
  }
  .leave {
    top: 5px;
  }
}
</style>
