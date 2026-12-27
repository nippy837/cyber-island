<script setup>
import { computed } from 'vue'
import {
  ArrowUpCircle,
  Camera,
  Check,
  Droplets,
  Fish,
  Heart,
  LampDesk,
  Music,
  NotebookPen,
  Soup,
  Telescope,
} from '@lucide/vue'
import { isWorking } from '../kitchen/pantry.js'
import { perks } from './perks.js'

const props = defineProps({ island: Object, page: String, own: Boolean, busy: Boolean, loaded: Boolean })
const emit = defineEmits(['open', 'interact', 'cook', 'upgrade', 'choose'])
const level = computed(() => props.island.life.houseLevel)
const next = computed(() => props.island.rules.houses[level.value + 1])
const funds = computed(() => {
  const cost = next.value
  if (!cost) return ''
  if (!props.own && level.value >= 2) return '注册后继续升级'
  const { island } = props
  if (cost.level > island.level) return '岛主 ' + cost.level + ' 级可升级'
  if (cost.coins > island.coins) return '还差 ' + (cost.coins - island.coins) + ' 金币'
  if (cost.wood > island.life.wood) return '还差 ' + (cost.wood - island.life.wood) + ' 木材'
  return ''
})
const help = computed(() => {
  if (!props.own && level.value >= 2) return { page: 'account', label: '注册并保留试玩进度' }
  const { island } = props
  if (
    island.level >= next.value.level &&
    island.coins >= next.value.coins &&
    island.life.wood < next.value.wood
  ) {
    if (island.life.environment.includes('wood')) return { collect: true, label: '拾取海边的漂流木' }
    const canSail = Object.entries(island.routes).some(
      ([id, route]) =>
        route.level <= island.level &&
        island.life.exploredOn[id] !== island.today &&
        (id !== 'archipelago' || island.life.areas.includes(id))
    )
    return canSail ? { page: 'explore', label: '出海找木材' } : { label: '退潮后，看看海滩上有没有漂流木。' }
  }
  return { page: 'grow', label: '去种植' }
})
const furniture = computed(() =>
  [
    ['cat', Heart, '摸摸' + props.island.life.catName, true],
    ['aquarium', Fish, '我的鱼缸', true],
    ['stove', Soup, '煮一碗汤', level.value >= 2],
    ['lamp', LampDesk, '开关灯', props.loaded],
    ['diary', NotebookPen, '小岛日记', props.own],
    ['album', Camera, '时光相册', props.own && props.loaded],
    [
      'scope',
      Telescope,
      props.island.life.wishDate === props.island.today ? '今天已许愿' : '观星许愿',
      level.value >= 3 || props.island.life.areas.includes('observatory'),
    ],
    ['radio', Music, '留声机', level.value >= 4],
    [
      'greenhouse',
      Droplets,
      props.island.farm.wateredOn === props.island.today ? '今天已浇水' : '花房浇水',
      level.value >= 5,
    ],
  ].filter(([, , , visible]) => visible)
)
</script>

<template>
  <div class="room-card home-kitchen" v-if="page === 'kitchen'">
    <div class="art"><Soup :size="46" /></div>
    <strong>{{ level < 2 ? '花园小屋有一间厨房' : '给' + island.life.catName + '煮碗蔬菜汤' }}</strong>
    <small>1 份菜 · 亲密 +2　现有 {{ island.farm.produce }} 份菜</small>
    <button v-if="level < 2" class="primary" @click="emit('open', 'upgrade')">看看厨房</button>
    <button v-else-if="isWorking(island)" class="primary" @click="emit('open','cart')">去看小猫做饭</button>
    <button v-else-if="island.farm.produce" class="primary" :disabled="busy" @click="emit('cook')">
      煮汤
    </button>
    <button v-else class="primary" @click="emit('open', 'grow', island.plots.length)">去菜园</button>
    <div class="between"><button class="pill" @click="emit('open','pantry')">食材仓库</button>
    <button class="pill" @click="emit('open','recipe')">餐车食谱</button></div>
  </div>
  <div class="room-card" v-else-if="page === 'upgrade'">
    <img class="cabin" :src="'/art/house-' + (next ? level + 1 : level) + '.webp'" alt="" />
    <strong>{{ next ? level + 1 + ' 阶 · ' + next.name : '玻璃花房庄园' }}</strong>
    <small>{{ next ? perks[level + 1] : '小屋已升到最高阶' }}</small>
    <template v-if="next">
      <div class="budget">
        <span><img src="/art/coin.svg" width="26" height="26" alt="" />{{ next.coins }} 金币</span>
        <span v-if="next.wood">{{ next.wood }} 木材</span>
      </div>
      <button class="primary" :disabled="busy || !!funds" @click="emit('upgrade')">
        {{ funds || '确认升级' }}
      </button>
      <template v-if="funds">
        <button v-if="help.collect" class="help" :disabled="busy" @click="emit('interact', 'wood')">
          {{ help.label }}
        </button>
        <button v-else-if="help.page" class="help" @click="emit('open', help.page)">{{ help.label }}</button>
        <small v-else class="help">{{ help.label }}</small>
      </template>
    </template>
    <template v-if="own && level > 1">
      <h3>小屋外观</h3>
      <div class="skins">
        <button
          v-for="n in level"
          :key="n"
          :aria-pressed="island.life.house === n"
          :disabled="busy"
          @click="island.life.house !== n && emit('choose', n)"
        >
          <img :src="'/art/house-' + n + '.webp'" width="68" height="68" alt="" />
          <Check v-if="island.life.house === n" :size="18" />
          {{ island.rules.houses[n].name }}
        </button>
      </div>
      <small>换外观会保留屋内设施和菜地。</small>
    </template>
  </div>
  <template v-else>
    <div class="house-label">
      <img :src="'/art/house-' + island.life.house + '.webp'" alt="" width="56" height="56" />
      <strong>{{ level }} 阶 · {{ island.rules.houses[level].name }}</strong>
      <button class="pill" @click="emit('open', 'upgrade')">
        <ArrowUpCircle v-if="next" :size="16" />{{ next ? '升级' : '外观' }}
      </button>
    </div>
    <div class="features">
      <button v-for="[id, icon, label] in furniture" :key="id" :disabled="busy" @click="emit('interact', id)">
        <component :is="icon" :size="22" />{{ label }}
      </button>
      <button v-if="!loaded" @click="emit('open', 'wardrobe')">
        <img src="/art/hollyBow.svg" width="24" height="24" alt="" />衣橱
      </button>
    </div>
  </template>
</template>
<style scoped>
.room-card { text-align:center; padding:0 4px }
.room-card strong { display:block; font-size:1.17rem; margin:8px 0 }
.cabin { width:92px; margin:0 auto }
.art { background:var(--fill-2); color:var(--accent-text); display:grid; width:86px; height:86px; place-items:center; margin:4px auto 18px; border-radius:28px }
.budget, .budget span, .house-label { display:flex; align-items:center; justify-content:center; gap:9px; font-weight:600 }
.budget { margin:18px auto 0 }
.help { font-size:.94rem; color:var(--accent-text); margin:8px auto 0 }
.house-label { margin-bottom:16px; justify-content:flex-start }
.house-label .pill { margin-left:auto; padding:0 11px }
.features { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px }
.features button { background:var(--bg-cell); border-radius:20px; padding:15px 8px; font-size:.93rem; gap:9px; overflow-wrap:anywhere }
.features button svg { color:var(--accent-text) }
.skins { display:grid; gap:8px; grid-template-columns:repeat(auto-fit,minmax(88px,1fr)); margin:12px 0 }
.skins button {
  position:relative; background:var(--bg-cell); border-radius:19px; flex-direction:column;
  justify-content:flex-start; font-size:.83rem; padding:10px 4px; gap:4px;
}
.skins button[aria-pressed="true"] { box-shadow:inset 0 0 0 2px var(--accent-text); color:var(--accent-text) }
.skins svg { position:absolute; top:6px; right:6px; background:var(--accent-text); color:var(--bg-cell);
  border-radius:50%; padding:2px }
@media (max-height: 400px) {
  .room-card .art, .room-card .cabin { display: none }
  .room-card strong { margin-top: 0 }
  .budget, .room-card .primary { margin-top: 10px }
  .room-card .help { margin-top: 0 }
}
/* 炉前顺手操作，面板贴近屏幕边缘，给汤锅留出视线。 */
:global(main.indoor dialog:has(.body:not(.page-leave-active) .home-kitchen)::backdrop) { background:#471d090e }
:global(main.indoor .home-kitchen .art) { display:none }
.home-kitchen .between { margin-top:9px }
@media (orientation:landscape) and (min-width:550px) {
  :global(main.indoor dialog:has(.body:not(.page-leave-active) .home-kitchen)) {
    margin:auto max(12px,env(safe-area-inset-right)) auto auto;
    width:clamp(212px,32vw,334px);
    border-radius:26px;
    background:color-mix(in srgb,var(--bg-grouped) 95%,transparent);
  }
  :global(main.indoor dialog:has(.body:not(.page-leave-active) .home-kitchen)::after) { display:none }
  :global(main.indoor dialog:has(.body:not(.page-leave-active) .home-kitchen) .body) { padding:0 13px 14px }
  .home-kitchen .pill { padding:0 9px; font-size:.85rem }
}
@media (max-height:660px) {
  .home-kitchen strong { font-size:1.01rem; margin:0 0 3px }
  .home-kitchen .primary { margin:8px 0 0; min-height:44px }
  .home-kitchen .between { margin-top:5px }
}
</style>
