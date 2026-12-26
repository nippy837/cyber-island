<script setup>
import MovingNumber from '../shared/MovingNumber.vue'
import { computed, ref } from 'vue'
import { ChevronRight, Fish, Waves } from '@lucide/vue'
import { fishNames, fishTypes } from './catalog.js'
import FishArt from './FishArt.vue'

const props = defineProps({ island: Object, life: Object, busy: Boolean, now: Number, act: Function })
const emit = defineEmits(['open'])
const inTank = ref(false)
const release = ref('')
const rules = computed(() => props.island.rules)
const capacity = computed(() =>
  props.life.areas.includes('aquarium') ? rules.value.aquariumCapacity : rules.value.tankCapacity,
)
const wait = computed(() => props.life.biteAt > props.now)
const basket = computed(() => Object.values(props.life.fish).reduce((sum, n) => sum + n, 0))
const rows = computed(() => {
  if (!inTank.value) return Object.entries(props.life.fish).filter(([, n]) => n > 0)
  return [...new Set(props.life.tank)].map((id) => [id, props.life.tank.filter((fish) => id === fish).length])
})
function showTank(open) {
  inTank.value = open
  release.value = ''
}

async function reel() {
  if (await props.act('REEL')) showTank(false)
}

async function handleFish(type, id) {
  const messages = {
    TANK: '已放进鱼缸',
    UNTANK: '已放回鱼篓',
    SELL: '卖出一条' + fishNames[id],
    RELEASE: '小鱼游回大海了',
  }
  if (await props.act(type, id, messages[type])) release.value = ''
}
</script>

<template>
  <div class="fishing">
    <div class="life-cell dock-day">
      <div class="life-row" :key="life.biteAt ? (wait ? 'wait' : 'ready') : 'idle'">
        <img src="/art/rod.svg" alt="" width="58" height="58" />
        <span>
          <strong>
            {{
              island.level < rules.fishingLevel
                ? rules.fishingLevel + ' 级开放钓鱼'
                : life.biteAt
                  ? wait
                    ? '浮漂轻轻摇晃着'
                    : '有鱼上钩啦！'
                  : island.collection.rod
                    ? '海鸥送来的鱼竿'
                    : '码头有免费鱼竿'
            }}
          </strong>
          <small>
            {{
              island.level < rules.fishingLevel
                ? '还差 ' + ((rules.fishingLevel - 1) * rules.xpPerLevel - island.xp) + ' 经验'
                : life.biteAt
                  ? '慢慢来，咬钩的鱼会等你。'
                  : island.collection.rod
                    ? '早一点上钩，鱼竿可反复用。'
                    : '海鸥偶尔会叼来更快的鱼竿。'
            }}
          </small>
        </span>
      </div>
      <button v-if="island.level < rules.fishingLevel" class="primary" @click="emit('open', 'grow')">去种花摘果攒经验</button>
      <button v-else-if="life.biteAt" class="primary" :disabled="busy || wait" @click="reel">
        <Fish :size="20" />
        {{ wait ? '等待咬钩…' : '收竿' }}
      </button>
      <button v-else class="primary" :disabled="busy" @click="act('CAST')">
        <Waves :size="20" />
        抛竿
      </button>
    </div>
    <div v-if="life.lastFish" class="recent">
      <FishArt :id="life.lastFish" />
      上次钓到了{{ fishNames[life.lastFish] }}
    </div>
    <div role="group" aria-label="鱼的去处" class="life-tabs">
      <button :aria-pressed="!inTank" @click="showTank(false)">鱼篓 · <MovingNumber :value="basket" /></button>
      <button :aria-pressed="inTank" @click="showTank(true)">
        鱼缸 · <MovingNumber :value="life.tank.length" />/{{ capacity }}
      </button>
    </div>
    <button v-if="inTank || life.tank.length" class="life-link" @click="emit('open', 'aquarium')">
      近看与投喂 <ChevronRight :size="17"/>
    </button>
    <div :key="inTank" class="fish-list">
      <div v-if="!rows.length" class="life-empty">
        <FishArt id="clown" />
        <strong>{{ inTank ? '鱼缸里还没有小鱼' : '鱼篓空空的' }}</strong>
        <small>{{ inTank ? '从鱼篓里挑一条，带它来小岛安家。' : '不同的天气和时间，会遇见不同的鱼。' }}</small>
      </div>
      <div v-for="[id, count] in rows" :key="id" class="life-cell">
        <div class="life-row">
          <FishArt :id="id" />
          <span>
            <strong>{{ fishNames[id] }} × <MovingNumber :value="count" /></strong>
            <small>{{ fishTypes[id].hint }} · {{ life.caughtFish.includes(id) ? '已亲钓' : '首钓 +' + rules.catchXp + ' 经验' }}</small>
          </span>
          <button v-if="inTank" class="pill" :disabled="busy" @click="handleFish('UNTANK', id)">放回鱼篓</button>
          <button
            v-else
            class="pill"
            :disabled="busy || life.tank.length >= capacity"
            @click="handleFish('TANK', id)"
          >
            {{ life.tank.length >= capacity ? '鱼缸满了' : '放入鱼缸' }}
          </button>
        </div>
        <div v-if="!inTank" class="life-row actions" :key="release === id">
          <template v-if="release === id">
            <small>放生后不能取回</small>
            <button class="life-link" @click="release = ''">取消</button>
            <button class="life-link error" :disabled="busy" @click="handleFish('RELEASE', id)">确认放生</button>
          </template>
          <template v-else>
            <button class="life-link" :disabled="busy" @click="release = id">放生</button>
            <button class="life-link" :disabled="busy" @click="handleFish('SELL', id)">
              卖出一条 · {{ rules.fish[id].price }} 金币
            </button>
          </template>
        </div>
      </div>
    </div>
    <small class="life-note">
      {{ inTank ? '建成水下世界后鱼缸能养 ' + rules.aquariumCapacity + ' 条鱼。' : '好友赠鱼也能点亮图鉴，不影响亲手钓到每种鱼时的首次奖励。' }}
    </small>
    <button class="life-link" @click="emit('open', 'atlas')">
      查看自然图鉴
      <ChevronRight :size="17" />
    </button>
  </div>
</template>

<style scoped>
.recent {
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: center;
  color: var(--accent-text);
  font-size: 0.9375rem;
  margin-top: 8px;
}
.life-empty svg {
  width: 65px;
  height: 53px;
}
.actions {
  border-top: 1px solid var(--fill-2);
  margin-top: 9px;
  padding-top: 4px;
  margin-bottom: -6px;
}
.actions button {
  font-size: 0.875rem;
  padding: 0 4px;
  flex: none;
}
.fishing > .life-link {
  width: 100%;
}
</style>
