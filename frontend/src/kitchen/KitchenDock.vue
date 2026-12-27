<script setup>
import { cooking, recipeOf, vegetable, ingredientName } from './recipe.js'
import { computed, ref, watch } from 'vue'
import { ChevronLeft, BookOpen, ShoppingBasket, ArrowRight, Heart } from '@lucide/vue'
import { taskOf, shiftOf, defaultRecipe, hasIngredients, bowlsOf, recipes } from './pantry.js'
const props = defineProps({
  island: Object,
  clock: Function,
  offline: Boolean,
  busy: Boolean,
  transit: String,
  eating: Boolean,
  notice: String,
  hint: String,
  chosen: String,
})
defineEmits(['open', 'act', 'exit', 'finish', 'refresh'])
const job = computed(() => taskOf(props.island))
const shift = computed(() => shiftOf(props.island))
// 只有做菜时需要更细的计时，不让整座岛随之重绘。
const local = ref(props.clock())
watch(
  [job, () => shift.value?.pausedAt],
  ([order], _, clean) => {
    local.value = props.clock()
    if (!order || shift.value?.pausedAt) return
    const timer = setInterval(() => {
      local.value = props.clock()
    }, 100)
    clean(() => clearInterval(timer))
  },
  { immediate: true }
)
const status = computed(() => cooking(job.value, shift.value, local.value))
const selected = computed(() => props.chosen || defaultRecipe(props.island))
const recipe = computed(() => recipeOf(props.island, selected.value))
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
      <button v-else-if="eating" class="cook" disabled><Heart :size="17" />亲密 +{{ recipe.bond }}</button>
      <button v-else-if="shift && (!job || shift.pausedAt)" class="cook" @click="$emit('open', 'diner')">
        {{ shift.pausedAt ? '已暂停 · 营业管理' : '查看营业情况' }}
      </button>
      <button v-else-if="job" class="cook" @click="$emit('act', 'watch')" title="跟拍小猫">
        <i :style="{ '--progress': 100 * status.progress + '%' }" />{{ status.step }} · {{ status.left }}s
      </button>
      <button
        v-else-if="bowlsOf(island)"
        class="cook"
        @click="$emit('act', 'recipe', bowlsOf(island, selected) ? selected : defaultRecipe(island))"
      >
        <img src="/art/soup.svg" alt="" />享用或带回家
      </button>
      <button
        v-else-if="hasIngredients(island, selected)"
        class="cook"
        :disabled="busy"
        aria-label="开始制作"
        :title="recipe.name + ' · ' + ingredientName(selected) + ' ×1'"
        @click="$emit('act', 'start', selected)"
      >
        <img :src="'/art/' + vegetable(selected) + '.svg'" alt="" />×1 · 开始制作
      </button>
      <button
        v-else-if="recipes.some((id) => hasIngredients(island, id))"
        class="cook"
        @click="$emit('open', 'recipe')"
      >
        挑一道汤
      </button>
      <button v-else class="cook" @click="$emit('act', 'garden')">
        <img :src="'/art/' + vegetable(selected) + '.svg'" alt="" />去菜园
      </button>
      <button
        :aria-label="shift ? '营业管理' : recipe.name"
        :title="shift ? '营业管理' : '餐车食谱'"
        @click="$emit('open', shift ? 'diner' : 'recipe')"
      >
        <BookOpen :size="21" />
      </button>
    </div>
    <div v-if="status.help && !offline" class="assist glass">
      <button @click="$emit('act', status.help)" :class="{ done: status.helped }">
        <Heart :size="15" :fill="status.helped ? 'currentColor' : 'none'" />{{ status.prompt }}
      </button>
      <button v-if="status.help === 'stir'" :class="{ done: status.heated }" @click="$emit('act', 'heat')">
        <Heart :size="15" :fill="status.heated ? 'currentColor' : 'none'" />调火
      </button>
    </div>
    <div v-if="hint" class="guide glass" role="status">{{ hint }}</div>
    <div v-else-if="notice" class="glass message" :class="{ raised: status.help }" role="status">
      {{ notice }}
    </div>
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
.assist {
  display: flex;
  position: absolute;
  left: 50%;
  bottom: calc(max(18px, env(safe-area-inset-bottom)) + 62px);
  translate: -50%;
  align-items: center;
  gap: 10px;
  z-index: 2;
  white-space: nowrap;
  padding: 3px 4px;
  color: #59351f;
  background: rgba(255, 248, 230, 0.93);
  font-size: 0.9rem;
}
.assist button {
  background: #236c5e;
  color: white;
  padding: 0 14px;
  border-radius: 23px;
}
.assist button.done {
  background: #517243;
}
.message.raised {
  bottom: calc(max(18px, env(safe-area-inset-bottom)) + 119px);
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
  .assist,
  .message.raised {
    left: max(12px, env(safe-area-inset-left));
    translate: none;
  }
  .assist {
    bottom: max(7px, env(safe-area-inset-bottom));
    padding: 2px;
  }
  .assist span {
    display: none;
  }
  .message.raised {
    bottom: max(62px, calc(env(safe-area-inset-bottom) + 55px));
    font-size: 12px;
    flex-direction: column;
    max-width: 128px;
    padding: 6px 10px;
  }
  .leave {
    top: 5px;
  }
}
@media (max-height: 510px) and (max-width: 534px) {
  .assist {
    bottom: 63px;
  }
  .message.raised {
    bottom: 122px;
  }
}

.guide {
  position: absolute;
  top: max(16px, env(safe-area-inset-top));
  left: 50%;
  translate: -50%;
  padding: 9px 15px;
  font-size: 14px;
  color: #56321b;
  background: #fff8e6ed;
  width: max-content;
  max-width: 60vw;
  pointer-events: none;
  text-align: center;
}
@media (max-width: 720px) {
  .guide {
    font-size: 12px;
    top: max(70px, calc(env(safe-area-inset-top) + 60px));
    padding: 7px 12px;
    max-width: 88vw;
  }
}
@media (max-height: 510px) {
  .guide {
    top: max(6px, env(safe-area-inset-top));
    max-width: 50vw;
    font-size: 12px;
  }
  .assist {
    gap: 3px;
  }
  .assist button {
    padding: 0 10px;
  }
}
</style>
