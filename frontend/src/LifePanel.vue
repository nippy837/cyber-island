<script setup>
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { Check, ChevronRight, Heart, LockKeyhole, PawPrint, PencilLine } from '@lucide/vue'
import { clothes, items } from './furnishings.js'
import { homes, wonders, fishNames } from './lifeCatalog.js'
import Goals from './life/Goals.vue'
import Fishing from './life/Fishing.vue'
import Atlas from './life/Atlas.vue'
import Build from './life/Build.vue'
import Explore from './life/Explore.vue'
import './life/panels.css'

const props = defineProps({ page: String, island: Object, now: Number, busy: Boolean, run: Function })
const emit = defineEmits(['open', 'equip'])
const go = (id) => emit('open', id)
const life = computed(() => props.island.life)
const subpages = { goals: Goals, fishing: Fishing, atlas: Atlas, build: Build, explore: Explore }
const notice = ref('')
let timer
const draft = ref('')
const editing = ref(false)
const invalidName = computed(() => !draft.value.trim() || [...draft.value.trim()].length > 10)
const personalities = {
  clingy: ['黏人', '最喜欢挨着你晒太阳。'],
  foodie: ['贪吃', '听见面包袋响，耳朵就竖起来了。'],
  shy: ['胆小', '下雨时喜欢躲在屋檐下。'],
  playful: ['调皮', '总想追上那只飞得最低的海鸥。'],
  cool: ['高冷', '尾巴悄悄地向你这边偏了一点。'],
}
const personality = computed(() => personalities[life.value.personality] || ['好奇', '正慢慢熟悉这座岛。'])
const petsToday = computed(() => (life.value.petDate === props.island.today ? life.value.petCount : 0))
const streakHint = computed(() => {
  const { today, history, streak } = props.island
  if (history[0]?.date === today) return streak > 1 ? '今天首项奖励已领取' : '明天首项待办多得 5 金币'
  return streak ? '今天首项待办多得 5 金币' : '连续打卡，次日首项 +5 金币'
})
const milestone = [
  [1, '种花、摘果，和猫咪相遇', 'cat'],
  [2, '码头钓鱼与鱼缸', 'fishing'],
  [3, '乘船拜访好友', 'friends'],
  [5, '升级花园小屋', 'build'],
  [8, '扩建菜园和水下世界', 'build'],
  [10, '踏上无人岛', 'explore'],
  [12, '珊瑚礁与双层别墅', 'explore'],
  [15, '森林瀑布和温泉', 'build'],
  [18, '玻璃花房庄园', 'build'],
  [20, '天文台与晴夜许愿', 'build'],
  [30, '私人群岛与专属航线', 'build'],
]
const nextMilestone = computed(() => milestone.find(([level]) => level > props.island.level))
const options = computed(() => {
  const state = life.value
  const goal = state.goals.find((value) => value.days < value.target)
  return [
    ['cat', state.catName, personality.value[0] + ' · 亲密 ' + state.bond, 'cat.svg'],
    ['goals', '目标树', goal ? '坚持了 ' + goal.days + ' 天' : '种一棵小树', 'grow.svg'],
    [
      'fishing',
      '码头钓鱼',
      props.island.level < 2
        ? '2 级开放'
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
    ['build', '建设小岛', homes[state.house - 1].name, 'cabin.svg'],
    [
      'explore',
      '出海探险',
      props.island.level < 10 ? '10 级开放' : '已探索 ' + state.expeditions.length + ' 处',
      'boat.webp',
    ],
  ]
})

// 服务器记录毫秒时间，日记按北京时间归档。
const diary = computed(() => {
  const groups = new Map()
  for (const entry of life.value.diary) {
    const iso = new Date(entry.at + 28800000).toISOString()
    const date = iso.slice(0, 10)
    if (!groups.has(date)) groups.set(date, [])
    groups.get(date).push({ time: iso.slice(11, 16), text: entry.text })
  }
  return [...groups]
})

function editName() {
  draft.value = life.value.catName
  editing.value = !editing.value
}

function clear() {
  clearTimeout(timer)
  notice.value = ''
}
watch(
  () => props.page,
  () => {
    clear()
    editing.value = false
  },
)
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
  if (type === 'NAME_CAT') editing.value = false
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
          <small>{{ life.diary[0]?.text || '海浪、小猫和朋友的故事都记在这里。' }}</small>
        </span>
        <ChevronRight :size="18" />
      </button>
      <div class="life-row daily">
        <img src="/art/daily.svg" alt="" width="34" height="34" />
        <span>
          <strong>{{ island.claimed ? '今日已签到' : '签到领 30 金币' }}</strong>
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
          <small>{{ island.xp % 50 }}/50 经验</small>
        </div>
        <span>
          <small>{{ nextMilestone ? nextMilestone[0] + ' 级 · ' + nextMilestone[1] : '已解锁全部区域' }}</small>
          <progress :value="island.xp % 50" max="50" aria-label="本级经验"></progress>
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
        <progress :value="island.xp % 50" max="50" aria-label="本级经验"></progress>
        <small>
          再得 {{ 50 - (island.xp % 50) }} 经验升到 {{ island.level + 1 }} 级。完成一件待办可得 15 经验。
        </small>
      </div>
      <h3>新能力与建造资格</h3>
      <div class="life-list">
        <button v-for="[level, title, id] in milestone" :key="level" class="life-row" @click="go(id)">
          <b>{{ level }} 级</b>
          <span>{{ title }}</span>
          <Check v-if="level <= island.level" :size="18" aria-label="已解锁" />
          <LockKeyhole v-else :size="16" aria-label="待解锁" />
          <ChevronRight :size="16" />
        </button>
      </div>
    </template>

    <template v-else-if="page === 'diary'">
      <div v-if="!diary.length" class="life-empty">
        <img src="/art/life.svg" alt="" />
        <strong>等风捎来第一封信</strong>
        <small>离开小岛时，这里也在悄悄变化。</small>
      </div>
      <template v-for="[date, entries] in diary" :key="date">
        <h3>
          {{ date === island.today ? '今天' : date }}
          <small v-if="date === island.today">{{ date }}</small>
        </h3>
        <div class="life-cell journal-day">
          <div v-for="(entry, i) of entries" :key="i">
            <time>{{ entry.time }}</time>
            <span>{{ entry.text }}</span>
          </div>
        </div>
      </template>
      <small v-if="diary.length" class="life-note">按北京时间记录最近 120 件小事，仅自己可见。</small>
    </template>

    <template v-else-if="page === 'cat'">
      <div class="life-cell">
        <div class="life-row">
          <img class="pet-face" src="/art/cat.svg" alt="" :key="life.bond" />
          <span>
            <strong>{{ life.catName }}</strong>
            <small>{{ personality[0] }} · 亲密 {{ life.bond }}</small>
          </span>
          <button aria-label="给猫咪改名" class="life-link" @click="editName">
            <PencilLine :size="20" />
          </button>
        </div>
        <form
          v-if="editing"
          @submit.prevent="!invalidName && perform('NAME_CAT', draft.trim(), '', '记住新名字了')"
        >
          <div class="life-row">
            <input v-model="draft" placeholder="1 至 10 个字" aria-label="猫咪名字" :aria-invalid="invalidName" />
            <button class="pill" :disabled="busy || invalidName">保存</button>
          </div>
          <small v-if="invalidName" role="alert" class="error">请给猫咪取一个 1 到 10 个字的名字。</small>
        </form>
        <p>{{ personality[1] }}</p>
        <div class="cat-says" :key="life.catHint">{{ life.catHint }}</div>
      </div>
      <button class="primary" :disabled="busy" @click="perform('PET', '', '', '轻轻摸了摸它')">
        <Heart :size="19" />
        摸摸头
      </button>
      <small class="life-note">
        今天 {{ Math.min(petsToday, 3) }}/3 次。每天前三次抚摸增加亲密度，离开再久也不会减少。
      </small>
      <div class="life-cell life-row">
        <img src="/art/crumbs.svg" width="44" height="44" alt="" />
        <span>
          <strong>面包屑 × {{ island.collection.crumbs }}</strong>
          <small>{{ island.collection.crumbs ? '喂一次增加 3 亲密' : '留意叼着面包屑的海鸥' }}</small>
        </span>
        <button
          class="pill"
          :disabled="busy || !island.collection.crumbs"
          @click="perform('FEED', '', '', '吃得好香')"
        >
          <PawPrint :size="17" />
          喂食
        </button>
      </div>
      <h3>
        猫咪衣橱<small>{{ island.coins }} 金币</small>
      </h3>
      <div class="life-list">
        <div v-for="id of clothes" :key="id" class="life-row">
          <img :src="'/art/' + items[id].art" width="46" height="46" alt="" />
          <span>
            <strong>{{ items[id].name }}</strong>
            <small>{{ island.placed.includes(id) ? '穿戴中' : items[id].hint }}</small>
          </span>
          <button v-if="island.owned.includes(id)" class="pill" :disabled="busy" @click="emit('equip', id)">
            {{ island.placed.includes(id) ? items[id].remove : items[id].wear }}
          </button>
          <button
            v-else
            class="pill"
            :disabled="busy || island.coins < items[id].price"
            @click="emit('equip', id)"
          >
            {{ items[id].price }} 金币购买
          </button>
        </div>
      </div>
      <small class="life-note">买下就能穿戴，摘下后留在背包里。皇冠和斗篷可以一起穿。</small>
    </template>

    <component
      v-else
      :is="subpages[page]"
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
  transition: transform 0.28s var(--ease);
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
.journal-day {
  padding-top: 7px;
  padding-bottom: 7px;
}
.journal-day > div {
  display: flex;
  align-items: baseline;
  gap: 13px;
  padding: 10px 0;
  font-size: 0.9375rem;
  line-height: 1.55;
}
.journal-day > div + div {
  border-top: 1px solid var(--fill-2);
}
.journal-day time {
  font-variant-numeric: tabular-nums;
  font-size: 0.8125rem;
  white-space: nowrap;
  color: var(--accent-text);
  font-weight: 600;
}
.journal-day span {
  user-select: text;
}
.pet-face {
  width: 72px;
  height: 72px;
  animation: pop 0.36s var(--ease);
}
.cat-says {
  background: var(--fill-2);
  border-radius: 18px;
  padding: 12px;
  font-size: 1rem;
  font-weight: 500;
  line-height: 1.55;
  animation: pop 0.36s var(--ease);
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
  .journal img,
  .pet-face {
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
