<script setup>
import CatPanel from './CatPanel.vue'
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { Check, ChevronRight, LockKeyhole } from '@lucide/vue'
import { areaHints, fishNames } from './catalog.js'
import DiaryPanel from '../diary/DiaryPanel.vue'
import ProgressBar from './ProgressBar.vue'
import MemorialTrees from './MemorialTrees.vue'
import Fishing from './Fishing.vue'
import Atlas from './Atlas.vue'
import Build from './Build.vue'
import Explore from './Explore.vue'
import './panels.css'

const props = defineProps({
  page: String,
  trial: Boolean,
  incoming: Number,
  island: Object,
  now: Number,
  busy: Boolean,
  run: Function,
  readPage: Function,
  loaded: Boolean,
})
const emit = defineEmits(['open', 'move'])
const go = (id) => emit('open', id)
const life = computed(() => props.island.life)
const subpages = { fishing: Fishing, atlas: Atlas, build: Build, explore: Explore }
const notice = ref('')
let timer
const rules = computed(() => props.island.rules)
const milestone = computed(() => {
  const { fishingLevel, sailingLevel, humanLevel, houses, areas } = rules.value
  return [
    [1, '菜园、花圃和小猫', 'cat'],
    [fishingLevel, '码头钓鱼与鱼缸', 'fishing'],
    [sailingLevel, '乘船拜访好友', 'friends'],
    [humanLevel, '自定义出行小人', 'avatar'],
    ...Object.values(houses)
      .slice(1)
      .map((house) => [house.level, '升级' + house.name, 'build']),
    ...Object.keys(areaHints).map((id) => [areas[id].level, '扩建' + areas[id].name, 'build']),
    ...Object.values(props.island.routes).map((route) => [route.level, route.name + '航线', 'explore']),
  ].sort(([a], [b]) => a - b)
})
const options = computed(() => [
  ['cat', '小猫', 'cat.svg'],
  ['friends', '好友', 'friends.svg'],
  ['bag', '背包', 'bag.svg'],
  ['fishing', '钓鱼', 'rod.svg'],
  ['explore', '出海', 'boat.webp'],
  ['build', '建设', 'cabin.svg'],
  ['atlas', '图鉴', 'butterfly.svg'],
  ['trees', '纪念树', 'grow.svg'],
  ['diary', '日记', 'life.svg'],
])

function clear() {
  clearTimeout(timer)
  notice.value = ''
}
watch(() => props.page, clear)
onUnmounted(clear)

async function perform(type, value = '', message = '') {
  if (props.busy) return false
  const page = props.page
  const before = props.island
  clear()
  if (!(await props.run(type, value))) return false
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
      <div class="activities">
        <button v-for="[id, label, icon] in options" :key="id" @click="go(id)">
          <img :src="'/art/' + icon" alt="" />{{ label }}
          <i v-if="id === 'friends' && incoming" aria-label="有好友申请"></i>
        </button>
      </div>
      <button v-if="loaded" class="life-row life-cell journal" @click="go('album')">
        <img src="/art/island.webp" alt="" class="album-preview" />
        <span><strong>时光相册</strong></span>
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
          再得 {{ rules.xpPerLevel - (island.xp % rules.xpPerLevel) }} 经验升到
          {{ island.level + 1 }} 级。收菜、种花、摘果都能获得经验。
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
      @open="go"
    />

    <MemorialTrees
      v-else-if="page === 'trees'"
      :life="life"
      :busy="busy"
      :act="perform"
      :read-page="readPage"
      @move="emit('move', $event)"
    />

    <component
      v-else
      :is="subpages[page]"
      v-bind="page === 'explore' ? { trial } : {}"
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
.activities { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:9px }
.activities button { background:var(--bg-cell); flex-direction:column; gap:5px; padding:14px 4px; font-size:.925rem; border-radius:20px; position:relative }
.activities img { width:46px; height:46px; transition:transform var(--motion-panel) var(--ease-out) }
.activities i { position:absolute; top:9px; right:12px; background:#f0553c; width:8px; height:8px; border-radius:50% }
.journal { margin-top:10px; padding:11px 15px }
.journal img { width:65px; height:44px; object-fit:cover; border-radius:10px }
@media (max-height:620px) {
  .activities button { padding:9px 3px; gap:3px; font-size:.84rem }
  .activities img { width:35px; height:35px }
}
@media (hover:hover) {
  .activities button:hover img { transform:translateY(-3px) rotate(-4deg) }
}
</style>
