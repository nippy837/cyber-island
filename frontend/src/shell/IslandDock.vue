<script setup>
import { computed } from 'vue'
import { ArrowRight, RotateCcw, Sailboat, X } from '@lucide/vue'
import VoyageDeck from '../life/VoyageDeck.vue'
import { visibleBeds } from '../garden/seeds.js'
const props = defineProps({
  own: Boolean,
  indoor: Boolean,
  island: Object,
  incoming: Number,
  ready: Number,
  now: Number,
  task: Object,
  destination: Object,
  visiting: Boolean,
  souvenirFound: Boolean,
  fallback: Boolean,
  offline: Boolean,
  busy: Boolean,
  toast: String,
  toastLink: String,
  showSave: Boolean,
})
const emit = defineEmits([
  'refresh',
  'open',
  'souvenir',
  'home',
  'advance',
  'skip',
  'choose',
  'land',
  'pause',
])
const canSteal = computed(() => {
  const host = props.destination
  return props.visiting && [...host.plots, ...visibleBeds(host)].some((p, i) => p && !host.stolen?.[i] && p.readyAt <= props.now)
})
const dock = computed(() => {
  if (props.indoor)
    return [
      ['wardrobe', '换装', 'hollyBow.svg'],
      ['pet', '摸摸', 'cat.svg'],
      props.island.life.houseLevel >= 2 ? ['kitchen', '厨房', 'carrot.svg'] : ['upgrade', '升级', 'shop.svg'],
      ['room', '屋内', 'cabin.svg'],
    ]
  const shift = props.island?.farm?.kitchen?.restaurant?.shift
  if (shift) return [
    ['grow','种植','grow.svg'],
    ['diner', shift.pausedAt?'午休中':shift.closing?'收尾中':'营业中','shop.svg'],
    ['pantry','食材','carrot.svg'],
    ['lens','取景','cat.svg'],
  ]
  return [
    ['grow', '种植', 'grow.svg'],
    ['enter', '小屋', 'cabin.svg'],
    ...(props.own
      ? [
          ['shop', '商店', 'shop.svg'],
          ['life', '生活', 'life.svg'],
        ]
      : [
          ['explore', '出海', 'boat.webp'],
          ['account', props.island?.trial ? '保存' : '登录', 'friends.svg'],
        ]),
  ]
})
</script>

<template>
  <div class="bottom">
    <Transition name="notify">
      <button v-if="offline" class="glass notice" @click="emit('refresh')" :disabled="busy">
        <RotateCcw :size="17" /> {{ busy ? '正在连接…' : '连接中断，点此重试' }}
      </button>
      <button v-else-if="toast && toastLink" class="glass notice catch" @click="emit('open', toastLink)">
        <span>{{ toast }}</span
        ><b>{{ ({receipt:'看手记',patio:'坐一会',cookTrip:'去做汤',cart:'去餐车',recipe:'享用'})[toastLink] || '看鱼缸' }} <ArrowRight :size="15" /></b>
      </button>
      <div v-else-if="toast" :key="toast" class="glass notice" role="status">{{ toast }}</div>
      <button v-else-if="!destination && island?.farm?.kitchen?.job" class="glass notice" @click="emit('open','cart')">
        小猫正在做汤 <ArrowRight :size="16"/>
      </button>
      <div v-else-if="task" class="glass notice quest" key="task" role="group" aria-label="新手任务">
        <button class="quest-act" :disabled="busy" @click="emit('advance')">
          <span class="step" :style="{ '--step': (task.n / 6) * 100 + '%' }">{{ task.n }}/6</span>
          <span :key="task.id + task.n" aria-live="polite">{{ task.text }}</span>
          <ArrowRight :size="16" />
        </button>
        <button
          aria-label="跳过新手任务"
          title="跳过新手任务"
          class="skip"
          :disabled="busy"
          @click="emit('skip')"
        >
          <X :size="17" />
        </button>
      </div>
      <button
        v-else-if="showSave && !own && !destination"
        class="glass notice"
        @click="emit('open', 'account')"
      >
        注册保留小岛 <ArrowRight :size="17" />
      </button>
    </Transition>
    <nav v-if="island && !destination" class="glass dock" :aria-label="indoor ? '屋内活动' : '小岛活动'">
      <button
        v-for="[id, label, art] in dock"
        :key="id"
        :aria-description="
          id === 'life' && incoming ? incoming + ' 条好友申请' : id === 'account' ? '登录 / 注册' : undefined
        "
        @click="emit('open', id)"
      >
        <span>
          <img :src="'/art/' + art" alt="" />
          <Transition name="badge"
            ><i v-if="(id === 'grow' && ready >= 0) || (id === 'life' && incoming)"></i
          ></Transition>
        </span>
        {{ label }}
      </button>
    </nav>
    <VoyageDeck
      v-else-if="destination?.expedition && island?.life.voyage?.run?.route === destination.expedition"
      :run="island.life.voyage.run"
      :stops="island.rules.voyageStops"
      :busy="busy"
      :found="souvenirFound"
      :fallback="fallback"
      @choose="emit('choose', $event)"
      @land="emit('land')"
      @pause="emit('pause')"
      @souvenir="emit('souvenir', $event)"
    />
    <div v-else-if="island && destination" class="glass mooring">
      <img src="/art/boat.webp" alt="" />
      <strong v-if="destination.expedition">{{ destination.name }}</strong>
      <div v-else-if="visiting">
        <strong>{{ destination.username }}</strong>
        <small>{{ destination.name }} · 第 {{ destination.day }} 天</small>
      </div>
      <button v-if="visiting" class="pill host" @click="emit('open', 'host')">
        {{ canSteal ? '偷菜' : '互动' }}
      </button>
      <button class="pill" @click="emit('home')" aria-label="返航回家">
        <Sailboat :size="18" />返航<span class="long-label">回家</span>
      </button>
    </div>
  </div>
</template>
<style scoped>
.catch { font-size:.85rem; text-align:left; padding:8px 14px; gap:10px; max-width:min(calc(100vw - 32px),430px) }
.catch b { display:flex; align-items:center; flex:none; gap:4px; color:var(--accent-text) }
.dock { width:min(348px,calc(100vw - 30px)); border-radius:30px; padding:6px 9px; gap:4px }
.dock button { font-weight:600; font-size:.83rem; gap:1px; padding:4px 0 }
.dock img { width:43px; height:43px }
.quest { padding:3px 4px 3px 6px; gap:0; max-width:calc(100vw - 38px); border-radius:32px }
.quest-act { gap:9px; font-size:.91rem; text-align:left; border-radius:26px; padding-right:8px }
.quest-act svg { color:var(--accent-text) }
.quest-act span + span { animation:next-task var(--motion-panel) var(--ease-out) }
.step { display:grid; place-items:center; position:relative; isolation:isolate; flex:none; width:37px; height:37px; border-radius:50%; background:conic-gradient(var(--accent-text) var(--step),var(--fill-2) 0); font-size:.73rem; color:var(--accent-text); font-variant-numeric:tabular-nums }
.step:before { position:absolute; content:''; inset:3px; z-index:-1; border-radius:inherit; background:var(--bg-cell) }
.skip { position:relative; border-radius:50%; color:var(--label-2) }
.skip:before { position:absolute; left:0; background:var(--fill-2); content:''; width:1px; height:18px }
@keyframes next-task { from { opacity:0; transform:translateY(3px) } }
@media (max-width:620px) {
  .dock { max-width:322px; padding:5px 8px }
  .dock img { width:39px; height:39px }
  .notice { max-width:calc(100vw - 52px); bottom:calc(100% + 12px) }
}
@media (max-height:610px) {
  .dock img { width:31px; height:31px }
  .dock { padding:3px 8px; border-radius:23px; max-width:294px }
  .dock button { font-size:.76rem }
  .quest { bottom:calc(100% + 6px); min-height:44px; padding-block:0 }
  .quest-act { font-size:.84rem }
  .step { width:32px; height:32px }
}
@media (orientation:landscape) and (max-height:490px) {
  .dock { flex-direction:column; max-width:68px; padding:8px 6px; gap:0 }
  .dock button { flex:0 1 auto; gap:0; line-height:1.1 }
  .dock img { width:29px; height:29px }
  .quest, .notice { position:fixed; bottom:0; left:calc(50vw - var(--edge)); translate:-50% }
}
</style>
