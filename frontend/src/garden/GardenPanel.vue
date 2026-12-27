<script setup>
import { computed, ref } from 'vue'
import { Apple, ChevronRight, Sprout, Clock3 } from '@lucide/vue'
import { remaining, seedArt, isStarter } from './seeds.js'
import UpgradeOffer from '../life/UpgradeOffer.vue'

const props = defineProps({ island: Object, now: Number, plots: Array, initialPlot: Number, busy: Boolean, own: Boolean, run: Function })
const emit = defineEmits(['harvest', 'plant', 'pick', 'focus'])
const first = props.island.plots.length
const defaultIndex = props.plots.findIndex((plot) => plot?.left === 0)
const selected = ref(props.initialPlot ?? (defaultIndex === -1 ? first : defaultIndex))
const tab = ref(selected.value < first ? 'flowers' : 'garden')
const tabs = { garden: '菜园', flowers: '花圃', apples: '果树' }
const fields = computed(() => {
  const vegetables = tab.value === 'garden'
  const start = vegetables ? first : 0
  return props.plots.slice(start, vegetables ? undefined : first).map((plot, j) => ({ plot, i: start + j }))
})
const chosen = computed(() => props.plots[selected.value])
const seeds = computed(() =>
  Object.entries(props.island.seeds)
    .filter(([, seed]) => seed.vegetable === (tab.value === 'garden'))
    .map(([id, seed]) => ({
      ...seed,
      id,
    }))
    .sort((a, b) => a.seconds - b.seconds)
)
const apples = computed(() => props.island.life?.hidden?.includes('foodTree') ? props.island.appleReadyAt.slice(0,12) : props.island.appleReadyAt)
const ripe = computed(() => apples.value.filter((t) => t <= props.now).length)
const nextApple = computed(() => Math.max(0, Math.ceil((Math.min(...apples.value) - props.now) / 1000)))
const firstCrop = computed(() => tab.value === 'garden' && isStarter(props.island))
// 首次种菜耗时相同，突出当前最划算的一种。常规种植按玩家的离岛时间自由选择。
const firstPick = computed(() =>
  firstCrop.value
    ? seeds.value.reduce((pick, seed) => (!pick || pick.reward < seed.reward ? seed : pick), null)
    : null
)
const pantry = computed(() => props.island.farm.produce)

function switchTo(id) {
  tab.value = id
  const available =
    fields.value.find(({ plot }) => plot?.left === 0) ?? fields.value.find(({ plot }) => !plot)
  selected.value = available?.i ?? fields.value[0].i
}
</script>

<template>
  <div class="grow-panel">
    <div class="seed-tabs" role="group" aria-label="种植区域">
      <span :style="{ transform: 'translateX(' + Object.keys(tabs).indexOf(tab) * 100 + '%)' }"></span>
      <button v-for="(label, id) in tabs" :key="id" :aria-pressed="tab === id" @click="switchTo(id)">
        {{ label }}
        <i
          v-if="
            id !== tab &&
            id !== 'apples' &&
            plots.some((p, i) => p?.left === 0 && (id === 'garden') === i >= first)
          "
        ></i>
      </button>
    </div>
    <div v-if="tab === 'apples'" class="orchard">
      <Apple :size="50" color="#ca4134" fill="#ff755b" />
      <strong>{{ ripe ? ripe + ' 颗苹果熟了' : remaining(nextApple) + ' 后成熟' }}</strong>
      <small>每颗 +{{ island.rules.apple.coins }} 金币 · +{{ island.rules.apple.xp }} 经验</small>
      <button
        class="primary"
        :disabled="busy || !ripe"
        @click="
          emit(
            'pick',
            apples.findIndex((t) => t <= now)
          )
        "
      >
        摘一颗
      </button>
    </div>
    <template v-else>
      <div class="beds" :key="tab">
        <button
          v-for="({ plot, i }, j) in fields"
          :key="i"
          :aria-pressed="selected === i"
          :aria-label="
            tabs[tab] +
            '第 ' +
            (j + 1) +
            ' 块，' +
            (plot ? plot.name + (plot.left ? '生长中' : plot.stolen ? '已被偷过，仍可收获' : '可收获') : '空地')
          "
          @click="selected = i"
        >
          <template v-if="plot">
            <img :src="seedArt(plot.kind)" alt="" />
            <small>{{ plot.left ? remaining(plot.left) : plot.stolen ? '已被偷过' : '成熟了' }}</small>
          </template>
          <template v-else>
            <Sprout :size="26" />
            <small>{{
              firstCrop && fields.length === 1
                ? '第一份菜只需 ' + island.rules.starterSeconds + ' 秒'
                : fields.length === 1
                  ? '选颗种子'
                  : '空地 ' + (j + 1)
            }}</small>
          </template>
        </button>
      </div>
      <div v-if="chosen" class="crop" :key="selected">
        <img :src="seedArt(chosen.kind)" alt="" />
        <span>
          <strong>{{ chosen.name }}</strong>
          <small>+{{ chosen.reward }} 金币 · +{{ chosen.xp }} 经验</small>
          <small v-if="chosen.stolen">好友偷走了 {{ chosen.stolen }} 金币，作物和经验都留给你。</small>
        </span>
        <button v-if="!chosen.left" class="pill reap" :disabled="busy" @click="emit('harvest', selected)">
          收获
        </button>
        <small v-else class="time"><Clock3 :size="16" />{{ remaining(chosen.left) }}</small>
      </div>
      <div v-else class="seeds" :key="tab + '-seeds'">
        <div class="crop" v-for="seed in seeds" :key="seed.id">
          <img :src="seedArt(seed.id)" alt="" />
          <span>
            <strong>{{ seed.name }}</strong>
            <small class="period">{{ (firstCrop ? '通常 ' : '') + remaining(seed.seconds) }}</small>
            <small>+{{ seed.reward }} 金币 · +{{ seed.xp }} 经验</small>
          </span>
          <button
            class="pill"
            :class="{ reap: seed === firstPick }"
            :aria-label="'种下' + seed.name"
            :disabled="busy"
            @click="emit('plant', selected, seed.id)"
          >
            种下
          </button>
        </div>
      </div>
      <button v-if="tab === 'garden' && pantry" class="bowl" @click="emit('focus',island.farm.guide?'kitchen':'pantry')">
        {{island.farm.guide?'厨房':'食材仓库'}}有 {{ pantry }} 份菜 <ChevronRight :size="17" />
      </button>
      <small v-else-if="firstCrop && fields.length > 1" class="foot"
        >第一份菜只需 {{ island.rules.starterSeconds }} 秒</small
      >
      <small v-else class="foot">{{
        chosen?.left
          ? '离线也会长，雨水和浇水能加快生长。'
          : tab === 'garden'
            ? '种子免费，收下的菜还能给小猫煮汤。'
            : '种子免费，开出的花能送给朋友。'
      }}</small>
      <UpgradeOffer
        v-if="own && tab === 'garden'"
        project="garden"
        :island="island"
        :run="run"
        :busy="busy"
        @complete="selected = plots.length - 1"
      >永久增加一块菜地</UpgradeOffer>
    </template>
  </div>
</template>
<style scoped>
.grow-panel { display:grid; gap:14px }
.seed-tabs { display:flex; position:relative; padding:3px; background:var(--fill-2); border-radius:18px }
.seed-tabs span { position:absolute; width:calc((100% - 6px) / 3); top:3px; bottom:3px; border-radius:15px; background:var(--bg-cell); box-shadow:0 1px 5px #183c5114; transition:transform var(--motion-panel) var(--ease-out) }
.seed-tabs button { position:relative; flex:1; font-size:.95rem; color:var(--label-2); border-radius:14px }
.seed-tabs button[aria-pressed=true], .bowl { color:var(--accent-text) }
.seed-tabs i { width:7px; height:7px; background:#ff9348; border-radius:50% }
.beds { display:flex; gap:8px; justify-content:stretch }
.beds button { position:relative; border-radius:19px; padding:9px 2px; flex:1; background:var(--bg-cell); color:var(--accent-text); flex-direction:column; transition:box-shadow var(--motion-change), scale var(--motion-change), background-color var(--motion-change) }
.beds button:only-child { flex-direction:row; min-height:50px; gap:10px }
.beds button[aria-pressed=true] { background:var(--fill-2); box-shadow:inset 0 0 0 2px var(--accent-text) }
.beds img { width:29px; height:29px }
.beds [aria-pressed=true] small { color:var(--accent-text); font-weight:600 }
.seeds, .crop { background:var(--bg-cell); border-radius:22px }
.crop { display:flex; align-items:center; padding:13px 12px; gap:12px }
.crop + .crop { border-top:1px solid var(--fill-2); border-radius:0 0 20px 20px }
.crop > img { width:48px; height:48px }
.crop span { flex:1 }
.crop strong { font-size:1rem; line-height:1.65 }
.period { display:inline-block; margin-left:7px; white-space:nowrap }
.reap { background:var(--accent-fill); color:white }
.time { display:flex; align-items:center; gap:5px }
.bowl, .foot { text-align:center; font-size:.86rem; margin:auto }
.orchard { text-align:center; padding-top:14px }
.orchard strong { display:block; margin:8px }
@media (max-width:365px) {
  .crop { padding:11px 9px; gap:7px }
  .crop > img { width:39px; height:39px }
  .period { margin-left:4px }
  .crop small { font-size:.76rem }
}
</style>
