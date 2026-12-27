<script setup>
import MovingNumber from '../shared/MovingNumber.vue'
import { computed, ref } from 'vue'
import {
  Bird,
  Bug,
  Check,
  Clover,
  Droplets,
  Flower2,
  Gem,
  Leaf,
  Logs,
  Moon,
  PackageOpen,
  PawPrint,
  Rabbit,
  Rainbow,
  Shell,
  Ship,
  Snail,
  Snowflake,
  Sparkles,
  Star,
  Waves,
} from '@lucide/vue'
import { climateAt } from '../weather/weather.js'
import { fishTypes, wildlife, wonders, keepsakes } from './catalog.js'
import FishArt from './FishArt.vue'
import UpgradeOffer from './UpgradeOffer.vue'

const props = defineProps({ island: Object, life: Object, busy: Boolean, now: Number, act: Function, stargazing: Boolean })
const emit = defineEmits(['open'])
const icons = {
  shell: Shell,
  wood: Logs,
  chest: PackageOpen,
  snail: Snail,
  frog: Clover,
  bunny: Rabbit,
  fox: PawPrint,
  bee: Bug,
  mushroom: Clover,
  otter: PawPrint,
  springBlossom: Flower2,
  summerStar: Star,
  autumnLeaf: Leaf,
  winterFlake: Snowflake,
  wildflower: Flower2,
  snowman: Snowflake,
  puddle: Droplets,
  butterfly: Bug,
  firefly: Sparkles,
  ship: Ship,
  rareShell: Gem,
  gull: Bird,
  aurora: Waves,
  meteor: Star,
  rainbow: Rainbow,
  doubleRainbow: Rainbow,
  whale: Waves,
  blue: Sparkles,
  moon: Moon,
}
const sections = { wildlife: '海岛', fish: '鱼类', wonders: '奇观', keepsakes: '四季' }
const page = ref(props.stargazing ? 'wonders' : 'wildlife')
const albums = {
  keepsakes,
  wildlife,
  wonders,
  fish: Object.fromEntries(Object.entries(fishTypes).map(([id, fish]) => [id, [fish.name, fish.hint]])),
}
const found = (id) => props.life.discoveries.includes(id)
const seasonal = computed(() => props.life.environment.find((id) => keepsakes[id]))
const total = computed(() => Object.keys(albums[page.value]).filter(found).length)
const tide = ['shell', 'wood', 'chest', 'rareShell']
const nearby = computed(() =>
  props.life.environment.filter((id) => wildlife[id] && (tide.includes(id) || !found(id))),
)
const sky = computed(() => climateAt(props.now).weather)
const night = computed(() => {
  const hour = new Date(props.now + 28800000).getUTCHours()
  return hour >= 19 || hour < 6
})
const snow = computed(() => sky.value === 'snow' && !props.life.environment.includes('snowman'))
const wish = computed(
  () =>
    props.life.wonder === 'meteor' ||
    (night.value && (props.life.areas.includes('observatory') || (props.life.houseLevel >= 3 && sky.value === 'clear'))),
)
const observed = computed(() => props.life.areas.includes('observatory'))
const forecast = computed(() => {
  if (props.life.wishDate === props.island.today) return '明天再来许愿吧'
  if (props.life.wonder === 'meteor') return '流星雨 · 许愿得 1 颗钻石'
  if (wish.value) return '星空正好 · 许愿得 1 颗钻石'
  if (observed.value) return '每晚 19 点到次日 6 点可许愿'
  return props.life.houseLevel >= 3 ? '晴夜 19 点到次日 6 点可许愿' : '小屋升到三阶后，晴夜也能许愿'
})
</script>

<template>
  <div class="atlas">
    <div v-if="!stargazing" class="life-tabs" role="group" aria-label="图鉴分类">
      <button v-for="(name, id) in sections" :key="id" :aria-pressed="page === id" @click="page = id">
        {{ name }}
      </button>
    </div>
    <div v-if="page === 'wonders' || snow || wish || life.wonder" class="life-cell weather-actions">
      <div v-if="page === 'wonders' || wish" class="life-row">
        <Star :size="22" />
        <span>{{ forecast }}</span>
      </div>
      <div v-else-if="life.wonder" class="life-row">
        <Sparkles :size="22" />
        <span>正在发生 · {{ wonders[life.wonder]?.[0] }}</span>
      </div>
      <div v-else class="life-row">雪积得正好</div>
      <button v-if="!stargazing && snow" class="pill" :disabled="busy" @click="act('SNOWMAN', '', '雪人堆好了')">
        <Snowflake :size="17" />
        堆雪人
      </button>
      <button
        v-if="wish"
        class="pill"
        :disabled="busy || life.wishDate === island.today"
        @click="act('WISH', '', '星星收下你的心愿了')"
      >
        <Star :size="17" />
        {{ life.wishDate === island.today ? '今天已许愿' : '许愿' }}
      </button>
    </div>
    <UpgradeOffer
      v-if="page === 'wonders'"
      project="observatory"
      :island="island"
      :busy="busy"
      :run="act"
    >每晚都能许愿，不受阴雨影响</UpgradeOffer>
    <div
      v-if="seasonal && (page === 'keepsakes' || (page === 'wildlife' && !found(seasonal)))"
      class="life-cell season life-row"
    >
      <component :is="icons[seasonal]" :size="30" />
      <span>
        <strong>当季 · {{ keepsakes[seasonal][0] }}</strong>
        <small>码头旁 · 每周一换季</small>
      </span>
      <button
        v-if="!found(seasonal)"
        class="pill"
        :disabled="busy"
        @click="act('COLLECT', seasonal, keepsakes[seasonal][0] + '已收入四季图鉴')"
      >
        收藏
      </button>
      <small v-else>已收藏</small>
    </div>
    <template v-if="page === 'wildlife' && nearby.length">
      <h3>就在岛上</h3>
      <div class="nearby">
        <button
          v-for="id in nearby"
          :key="id"
          class="life-cell"
          :disabled="busy"
          @click="act('COLLECT', id, wildlife[id][0] + (tide.includes(id) ? '已拾取' : '已记入图鉴'))"
        >
          <component :is="icons[id] || Leaf" :size="17" />
          {{ tide.includes(id) ? '拾取' : '观察' }}{{ wildlife[id][0] }}
        </button>
      </div>
    </template>
    <h3>
      {{ sections[page] }}图鉴
      <small>已发现 <MovingNumber :value="total" /> / {{ Object.keys(albums[page]).length }}</small>
    </h3>
    <div class="pages" :key="page">
      <div
        v-for="([name, hint], id) in albums[page]"
        :key="id"
        class="life-cell"
        :class="{ found: found(id) }"
      >
        <FishArt v-if="page === 'fish'" :id="id" />
        <component v-else :is="icons[id]" :size="33" class="symbol" />
        <strong>{{ name }}</strong>
        <small>{{ hint }}</small>
        <b v-if="found(id)">
          <Check :size="16" />
          {{ page === 'fish' ? (life.caughtFish.includes(id) ? '已亲钓' : '好友赠送') : '已发现' }}
        </b>
        <small v-else>待发现</small>
      </div>
    </div>
    <small v-if="page === 'keepsakes'" class="life-note">
      纪念物永久保留。错过一季也没关系，下一轮还能遇见。
    </small>
    <small v-else class="life-note"
      >拾取物件、观察生灵、钓到鱼或遇见奇观都会记在图鉴里。天气预览不会改变图鉴。</small
    >
    <button class="life-link" @click="emit('open', page === 'fish' ? 'fishing' : 'weather')">
      {{ page === 'fish' ? '去码头钓鱼' : '查看岛上天气' }}
    </button>
  </div>
</template>

<style scoped>
.season {
  margin-top: 10px;
}
.season > svg {
  color: var(--accent-text);
}
.nearby {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.nearby button {
  justify-content: flex-start;
  color: var(--accent-text);
  font-size: 0.875rem;
  padding: 10px 12px;
  border-radius: 16px;
}
.weather-actions {
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  font-size: 0.9375rem;
}
.weather-actions .life-row {
  flex: 1;
  min-width: 110px;
  gap: 7px;
}
.weather-actions svg,
.pages b,
.pages .symbol {
  color: var(--accent-text);
}
.pages {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.pages .life-cell {
  display: grid;
  align-content: start;
  justify-items: center;
  margin: 0;
  padding: 12px 6px;
  gap: 3px;
  text-align: center;
  grid-template-rows: 42px auto 1fr auto;
}
.pages .life-cell:not(.found) .symbol,
.pages .life-cell:not(.found) .fish-art {
  opacity: 0.45;
  filter: grayscale(1);
}
.pages b {
  display: flex;
  gap: 3px;
  align-items: center;
  font-size: 0.8125rem;
  line-height: 1.55;
}
.pages strong {
  font-size: 0.9375rem;
}
.atlas > .life-link {
  width: 100%;
}
@media (max-width: 360px) {
  .pages {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
