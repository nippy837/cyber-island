<script setup>
import CatPanel from './CatPanel.vue'
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { Check, ChevronRight, Images, LockKeyhole } from '@lucide/vue'
import { catDetails, areaHints, wonders, fishNames } from './catalog.js'
import DiaryPanel from '../diary/DiaryPanel.vue'
import ProgressBar from './ProgressBar.vue'
import Goals from './Goals.vue'
import Fishing from './Fishing.vue'
import Atlas from './Atlas.vue'
import Build from './Build.vue'
import Explore from './Explore.vue'
import './panels.css'

const props = defineProps({
  page: String,
  island: Object,
  now: Number,
  busy: Boolean,
  run: Function,
  readPage: Function,
  loaded: Boolean,
})
const emit = defineEmits(['open', 'equip', 'move'])
const go = (id) => emit('open', id)
const life = computed(() => props.island.life)
const subpages = { goals: Goals, fishing: Fishing, atlas: Atlas, build: Build, explore: Explore }
const notice = ref('')
let timer
const rules = computed(() => props.island.rules)
const streakHint = computed(() => {
  const { completedToday, streak } = props.island
  const bonus = rules.value.todo.streak
  if (completedToday) return streak > 1 ? '今天首项奖励已领取' : '明天首项待办多得 ' + bonus + ' 金币'
  return streak ? '今天首项待办多得 ' + bonus + ' 金币' : '连续打卡，次日首项 +' + bonus + ' 金币'
})
const milestone = computed(() => {
  const { fishingLevel, sailingLevel, humanLevel, houses, areas } = rules.value
  return [
    [1, '种花、摘果，和猫咪相遇', 'cat'],
    [fishingLevel, '码头钓鱼与鱼缸', 'fishing'],
    [sailingLevel, '乘船拜访好友', 'friends'],
    [humanLevel, '自定义出行小人', 'avatar'],
    ...Object.values(houses).slice(1).map((house) => [house.level, '升级' + house.name, 'build']),
    ...Object.keys(areaHints).map((id) => [areas[id].level, '扩建' + areas[id].name, 'build']),
    ...Object.values(props.island.routes).map((route) => [route.level, route.name + '航线', 'explore']),
  ].sort(([a], [b]) => a - b)
})
const nextMilestone = computed(() => milestone.value.find(([level]) => level > props.island.level))
const options = computed(() => {
  const state = life.value
  const firstRoute = Math.min(...Object.values(props.island.routes).map((route) => route.level))
  const goal = state.goals[0]
  return [
    ['cat', state.catName, catDetails(state.personality)[0] + ' · 亲密 ' + state.bond, 'cat.svg'],
    ['goals', '目标树', goal ? '坚持了 ' + goal.days + ' 天' : state.archivedGoals ? '纪念树 · ' + state.archivedGoals + ' 棵' : '种一棵小树', 'grow.svg'],
    [
      'fishing',
      '码头钓鱼',
      props.island.level < rules.value.fishingLevel
        ? rules.value.fishingLevel + ' 级开放'
        : state.biteAt
          ? state.biteAt <= props.now
            ? '有鱼上钩'
            : '等待咬钩'
          : '鱼缸里有 ' + state.tank.length + ' 条',
      'rod.svg',
    ],
    [
      'atlas',
      '自然图鉴',
      wonders[state.wonder]?.[0] || '发现 ' + state.discoveries.length + ' 种',
      'butterfly.svg',
    ],
    ['build', '建设小岛', rules.value.houses[state.house].name, 'cabin.svg'],
    [
      'explore',
      '出海探险',
      props.island.level < firstRoute ? firstRoute + ' 级开放' : '已探索 ' + state.expeditions.length + ' 处',
      'boat.webp',
    ],
  ]
})

function clear() {
  clearTimeout(timer)
  notice.value = ''
}
watch(() => props.page, clear)
onUnmounted(clear)

async function perform(type, value = '', extra = '', message = '') {
  if (props.busy) return false
  const page = props.page
  const before = props.island
  clear()
  if (!(await props.run(type, value, extra))) return false
  await nextTick()
  if (page !== props.page) return true
  const after = props.island
  const rewards = [
    [after.coins - before.coins, '金币'],
    [after.xp - before.xp, '经验'],
    [after.collection.diamond - before.collection.diamond, '钻石'],
    [after.life.wood - before.life.wood, '木材'],
    [after.life.shells - before.life.shells, '贝壳'],
    [after.life.bond - before.life.bond, '亲密'],
  ]
    .filter(([value]) => value > 0)
    .map(([number, name]) => name + ' +' + number)
  if (type === 'REEL') message = '钓到了' + fishNames[after.life.lastFish]
  notice.value = [message, ...rewards].filter(Boolean).join(' · ')
  timer = setTimeout(clear, 2100)
  return true
}
</script>

<template>
  <div v-if="life" class="isle-life" :key="page" @pointerdown="clear" @keydown="clear">
    <div class="life-feedback" role="status">
      <Transition name="notify">
        <span v-if="notice" :key="notice">
          <Check :size="16" />
          {{ notice }}
        </span>
      </Transition>
    </div>
    <template v-if="page === 'life'">
      <button class="life-row life-cell journal" @click="go('diary')">
        <img src="/art/life.svg" alt="" />
        <span>
          <strong>小岛日记</strong>
          <small>回忆、好友来信和海边的日常</small>
        </span>
        <ChevronRight :size="18" />
      </button>
      <button v-if="loaded" class="life-row life-cell journal" @click="go('album')">
        <Images :size="30" />
        <span>
          <strong>时光相册</strong>
          <small>每天回岛留一张，连起来看小岛长大</small>
        </span>
        <ChevronRight :size="18" />
      </button>
      <div class="life-row daily">
        <img src="/art/daily.svg" alt="" width="34" height="34" />
        <span>
          <strong>{{ island.claimed ? '今日已签到' : '签到领 ' + rules.daily.coins + ' 金币' }}</strong>
          <small>{{ streakHint }}</small>
        </span>
        <button class="pill" @click="go('daily')">{{ island.claimed ? '已签到' : '去签到' }}</button>
      </div>
      <div class="home-grid">
        <button v-for="[id, label, hint, image] in options" :key="id" class="life-cell" @click="go(id)">
          <img :src="'/art/' + image" alt="" />
          <span>
            <strong>{{ label }}</strong>
            <small>{{ hint }}</small>
          </span>
        </button>
      </div>
      <button class="life-row life-cell rank" @click="go('level')">
        <div>
          <strong>{{ island.level }} 级</strong>
          <small>{{ island.xp % rules.xpPerLevel }}/{{ rules.xpPerLevel }} 经验</small>
        </div>
        <span>
          <small>{{ nextMilestone ? nextMilestone[0] + ' 级 · ' + nextMilestone[1] : '已解锁全部区域' }}</small>
          <ProgressBar :value="island.xp % rules.xpPerLevel" :max="rules.xpPerLevel" aria-label="本级经验" />
        </span>
        <ChevronRight :size="18" />
      </button>
    </template>

    <template v-else-if="page === 'level'">
      <div class="life-cell">
        <div class="life-row">
          <strong>岛主 {{ island.level }} 级</strong>
          <small>累计 {{ island.xp }} 经验</small>
        </div>
        <ProgressBar :value="island.xp % rules.xpPerLevel" :max="rules.xpPerLevel" aria-label="本级经验" />
        <small>
          再得 {{ rules.xpPerLevel - (island.xp % rules.xpPerLevel) }} 经验升到 {{ island.level + 1 }} 级。完成一件待办可得 {{ rules.todo.xp }} 基础经验。
        </small>
      </div>
      <h3>新能力与建造资格</h3>
      <div class="life-list">
        <button v-for="[level, title, id] in milestone" :key="title" class="life-row" @click="go(id)">
          <b>{{ level }} 级</b>
          <span>{{ title }}</span>
          <Check v-if="level <= island.level" :size="18" aria-label="已解锁" />
          <LockKeyhole v-else :size="16" aria-label="待解锁" />
          <ChevronRight :size="16" />
        </button>
      </div>
    </template>

    <DiaryPanel v-else-if="page === 'diary'" :today="island.today" :read-page="readPage" />

    <CatPanel
      v-else-if="page === 'cat'"
      :island="island"
      :life="life"
      :busy="busy"
      :act="perform"
      @equip="emit('equip', $event)"
    />

    <component
      v-else
      :is="subpages[page]"
      v-bind="page === 'goals' ? { readPage, onMove: (id) => emit('move', id) } : {}"
      :island="island"
      :life="life"
      :busy="busy"
      :now="now"
      :act="perform"
      @open="go"
    />
  </div>
</template>

<style scoped>
.daily {
  padding: 10px 3px;
}
.daily strong {
  font-size: 0.9375rem;
}
.daily small {
  font-size: 0.8125rem;
}
.journal img {
  width: 65px;
  height: 65px;
}
.journal strong {
  font-size: 1.125rem;
}
.journal small {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-top: 4px;
}
.home-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
}
.home-grid button {
  justify-content: flex-start;
  text-align: left;
  padding: 14px 9px;
  gap: 9px;
  min-height: 89px;
  margin: 0;
}
.home-grid span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.home-grid strong {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.home-grid small {
  margin-top: 4px;
}
.home-grid img {
  width: clamp(36px, 11vw, 50px);
  height: 52px;
}
.home-grid img,
.journal img {
  filter: drop-shadow(0 3px 2px #2c50491c);
  transition: transform var(--motion-change) var(--ease-out);
}
.rank {
  margin-top: 11px;
}
.rank span {
  padding-left: 6px;
}
.rank small {
  font-variant-numeric: tabular-nums;
}
@media (max-width: 375px) {
  .home-grid {
    gap: 8px;
  }
  .home-grid button {
    padding: 12px 7px;
    gap: 6px;
    min-height: 75px;
  }
  .home-grid small {
    font-size: 0.75rem;
  }
  .journal img {
    width: 50px;
    height: 50px;
  }
}
@media (max-height: 635px) and (orientation: portrait) {
  .home-grid {
    gap: 7px;
  }
  .home-grid button {
    padding: 6px;
    min-height: 62px;
  }
  .home-grid img {
    width: 36px;
    height: 38px;
  }
  .journal,
  .rank {
    padding: 8px;
  }
  .journal img {
    width: 42px;
    height: 42px;
  }
  .journal small {
    -webkit-line-clamp: 1;
    margin-top: 1px;
  }
  .daily {
    padding: 7px 3px;
  }
}
@media (hover: hover) {
  .home-grid button:hover img,
  .journal:hover img {
    transform: translateY(-3px) rotate(-4deg);
  }
}
</style>
