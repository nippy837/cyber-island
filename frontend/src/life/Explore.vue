<script setup>
import { computed } from 'vue'
import { ChevronRight, Fish, Mountain, Shell, TreePine, Waves } from '@lucide/vue'
import FishArt from './FishArt.vue'

const props = defineProps({ life: Object, island: Object, busy: Boolean, act: Function, trial: Boolean })
const emit = defineEmits(['open'])
const icons = { wild: TreePine, reef: Waves, archipelago: Mountain }
const routes = computed(() => Object.entries(props.island.routes).sort(([, a], [, b]) => a.level - b.level))
const hasBoat = computed(() => props.island.owned.includes('boat'))
const ready = computed(() => props.island.placed.includes('boat'))
const voyage = computed(() => props.life.voyage)
const run = computed(() => voyage.value?.run)
const count = (id) => (voyage.value?.sailedOn === props.island.today ? voyage.value.trips[id] || 0 : 0)
const first = computed(() => Math.max(0, props.island.rules.bayTrips - count('tide')))
const name = computed(() => props.island.routes[run.value?.route]?.name ?? '潮汐湾')
const fish = computed(() => run.value?.fish || (run.value?.route === 'reef' ? 'jelly' : 'clown'))
const reward = {
  wild: '林间拾木 · 邂逅雪花鱼',
  reef: '海底漫游 · 邂逅星光水母',
  archipelago: '深海寻宝 · 邂逅彩虹鱼',
}
</script>

<template>
  <div class="explore">
    <button class="bay" :disabled="busy" @click="act(run ? 'RESUME' : 'VOYAGE', run?.route || 'tide')">
      <FishArt :id="fish" />
      <span>
        <small v-if="run"
          >{{ run.practice ? '自由潜水' : '航程已保存' }} · {{ run.step }}/{{
            island.rules.voyageStops
          }}
          站</small
        >
        <small v-else>{{
          first ? '不用买船 · 今日还可收获 ' + first + ' 次' : '自由潜水 · 今日收获已领完'
        }}</small>
        <strong>{{ name }}</strong>
        <b>{{ run ? '继续航程' : '去找小鱼' }} <ChevronRight :size="16" /></b>
      </span>
    </button>
    <button class="tank" @click="emit('open', 'aquarium')">
      <Fish :size="20" /> 我的鱼缸 <small>{{ life.tank.length }} 条</small><ChevronRight :size="17" />
    </button>
    <template v-if="!run">
      <template v-if="!trial">
        <h3>远航</h3>
        <div class="life-list">
          <div v-for="[id, route] in routes" :key="id" class="life-row">
            <component :is="icons[id]" :size="24" />
            <span>
              <strong>{{ route.name }}</strong>
              <small>{{ reward[id] }}</small>
            </span>
            <button v-if="island.level < route.level" class="life-link" @click="emit('open', 'level')">
              {{ route.level }} 级 <ChevronRight :size="14" />
            </button>
            <button
              v-else-if="id === 'archipelago' && !life.areas.includes(id)"
              class="life-link"
              @click="emit('open', 'build')"
            >
              先扩建
            </button>
            <button v-else-if="!ready" class="life-link" @click="emit('open', hasBoat ? 'bag' : 'shop')">
              {{ hasBoat ? '去摆船' : '去买船' }}
            </button>
            <button v-else class="pill" :disabled="busy" @click="act('VOYAGE', id)">
              {{ count(id) ? '畅游' : '出发' }}
            </button>
          </div>
        </div>
        <p><Shell :size="15" /> 每条远航每天首次可带回收获。畅游时可找纪念物。</p>
      </template>
      <p v-else>沿途喂食，小鱼熟悉你后就能带回家。注册可保存这趟收获，解锁更多航线。</p>
    </template>
  </div>
</template>
<style scoped>
.explore { display:grid; gap:10px }
.bay { position:relative; isolation:isolate; width:100%; padding:20px 18px; border-radius:22px; text-align:left; color:white; justify-content:start; background: radial-gradient(ellipse at 100% -40%,#e0ffea,#41c6c2 35%,transparent 65%),linear-gradient(25deg,#0a486b,#068ba1); overflow:hidden }
.bay::before, .bay::after { content:''; position:absolute; z-index:-2; width:84%; height:90%; border-radius:50%; background:#7bfff62a; bottom:-55%; right:-12%; transform:rotate(-22deg) }
.bay::before { bottom:-68%; right:20%; background:#183c7033; transform:rotate(13deg) }
.bay span { display:grid; justify-items:start; gap:8px }
.bay strong { font-size:1.6rem; letter-spacing:.05em; text-shadow:0 2px 8px #11375042 }
.bay small { font-size:.8125rem; color:white }
.bay b { display:flex; align-items:center; background:#fff; color:#126458; padding:8px 9px 8px 15px; gap:5px; font-size:.875rem; border-radius:20px }
.bay .fish-art { width:36%; height:auto; position:absolute; right:6%; top:21%; z-index:-1; filter:drop-shadow(0 8px 6px #00375933); animation:float 4s ease-in-out infinite }
.tank { display:flex; width:100%; background:var(--bg-cell); padding:10px 14px; gap:10px; border-radius:16px }
.tank small { margin-left:auto }
.life-list svg, .tank svg { color:var(--accent-text) }
.life-link { font-size:.875rem; gap:2px }
.explore h3 { font-size:1rem; margin:8px 0 0 6px }
.explore p { margin:0 5px; font-size:.8125rem; color:var(--label-2); line-height:1.6 }
p svg { vertical-align:-2px }
</style>
