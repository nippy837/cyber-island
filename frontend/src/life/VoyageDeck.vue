<script setup>
import { computed, ref, watch } from 'vue'
import {
  Anchor,
  Backpack,
  BatteryCharging,
  ChevronDown,
  ChevronUp,
  Fish,
  Gem,
  Heart,
  Timer,
  Leaf,
  Search,
  Ship,
  Sparkles,
  Waves,
  Wind,
  Zap,
} from '@lucide/vue'
import FishArt from './FishArt.vue'
import { fishNames, souvenirs } from './catalog.js'

const props = defineProps({ run: Object, stops: Number, busy: Boolean, found: Boolean, fallback: Boolean })
const emit = defineEmits(['choose', 'land', 'pause', 'souvenir'])
const small = ref(false)
const returning = ref(false)
const summary = computed(() => props.run.phase === 'dock' || returning.value)
const ready = computed(() => props.run.trust >= props.run.need)
const cards = {
  satchel: [Backpack, '鱼食袋', '多带 3 份鱼食'],
  lantern: [Search, '探照灯', '深潜更易遇见锦鲤'],
  sail: [Wind, '轻帆', '体力 +3'],
  tea: [BatteryCharging, '热茶', '体力和鱼食各 +2'],
  whistle: [Sparkles, '海螺哨', '新遇到的鱼信任 +1'],
  anchor: [Anchor, '船锚', '暗流不再卷走物资'],
  shoal: [Fish, '浅滩鱼群', '容易亲近 · 体力 −1'],
  deep: [Waves, '下潜寻鱼', '有机会遇锦鲤 · 体力 −2'],
  cove: [Leaf, '海草湾', '体力 +1 · 鱼食 +2'],
  wreck: [Ship, '沉船', '打捞物资 · 体力 −1'],
  safe: [Backpack, '搬回木箱', '木材 +1 · 贝壳 +2'],
  dive: [Gem, '摸宝箱', '一半机会拿金币和木材'],
}
const headings = {
  gear: '带上一件装备',
  path: '下一站去哪儿？',
  relic: '拾到一份补给',
  wreck: '发现一艘沉船',
}
const counts = computed(() => {
  const { cargo, coins, wood, shells } = props.run
  return [
    [cargo.length, '条鱼'],
    [coins, '金币'],
    [wood, '木材'],
    [shells, '贝壳'],
  ]
    .filter(([n]) => n)
    .map(([n, label]) => n + ' ' + label)
    .join(' · ')
})
const missed = computed(() => !props.found && souvenirs[props.run.route])
watch(
  () => props.run.phase,
  () => {
    small.value = false
    returning.value = false
  }
)
function toggleReturn() {
  if (props.run.phase === 'dock') return
  small.value = false
  returning.value = !returning.value
}
</script>

<template>
  <section class="glass play" :class="{ folded: small }" aria-label="航程">
    <div class="bar">
      <button :aria-label="small ? '展开航程' : '收起航程'" :aria-expanded="!small" @click="small = !small">
        <ChevronUp v-if="small" :size="18" /><ChevronDown v-else :size="18" />
        {{ run.practice ? '畅游' : '航程' }} {{ run.step }}/{{ stops }}
      </button>
      <span aria-label="体力"><Zap :size="16" fill="#ffbf43" color="#ba6d0f" />{{ run.energy }}</span>
      <span aria-label="鱼食"><img src="/art/crumbs.svg" alt="鱼食" width="20" />{{ run.food }}</span>
      <button v-if="run.phase !== 'dock'" class="back" :disabled="busy" @click="toggleReturn">
        {{ returning ? '继续' : '返航' }}
      </button>
    </div>
    <div v-if="!small" :key="summary ? 'summary' : run.phase + run.step" class="action" aria-live="polite">
      <template v-if="summary">
        <strong>{{
          run.phase === 'dock' ? (run.energy || run.step === stops ? '航程结束' : '体力用完啦') : '现在回家？'
        }}</strong>
        <small>{{ run.practice ? '畅游不带回收获' : counts || '这趟还没有收获' }}</small>
        <div class="actions">
          <button v-if="returning" :disabled="busy" @click="emit('pause')">保存航程</button>
          <button class="pill" :disabled="busy" @click="emit('land')">
            {{ run.practice || !counts ? '结束并返航' : '带回收获' }}
          </button>
        </div>
        <button v-if="missed && fallback" class="hint" :disabled="busy" @click="emit('souvenir', run.route)">
          找{{ missed[0] }}
        </button>
        <small v-else-if="missed">{{ missed[1] }}</small>
      </template>
      <template v-else-if="run.phase === 'fish'">
        <div class="encounter">
          <FishArt :id="run.fish" />
          <div>
            <strong>{{ fishNames[run.fish] }}</strong>
            <div class="trust" :aria-label="'信任 ' + run.trust + '/' + run.need">
              <Heart v-for="i in run.need" :key="i" :size="17" :class="{ lit: i <= run.trust }" />
            </div>
          </div>
          <button class="pass" :disabled="busy" @click="emit('choose', 'pass')">放它走</button>
        </div>
        <button v-if="ready" class="pill invite" :disabled="busy" @click="emit('choose', 'invite')">
          {{ run.practice ? '邀请同行' : '邀请回家' }}
        </button>
        <div v-else class="actions">
          <button class="pill" :disabled="busy || !run.food" @click="emit('choose', 'feed')">
            {{ run.food ? '喂食' : '鱼食用完' }} <small v-if="run.food">信任 +2</small>
          </button>
          <button :disabled="busy || !run.energy" @click="emit('choose', 'wait')">
            <Timer :size="16" /> 陪伴 <small>{{ run.energy ? '体力 −1 · 信任 +1' : '没有体力了' }}</small>
          </button>
        </div>
      </template>
      <template v-else>
        <strong>{{ run.message || headings[run.phase] }}</strong>
        <small v-if="run.practice && run.phase === 'gear'">今天的收获已领完，这趟畅游不带回物资和鱼。</small>
        <small v-if="run.phase === 'wreck'">{{
          run.relic === 'anchor' ? '有船锚保护，摸空也安全。' : '摸空会损失这趟一半物资，小鱼不受影响。'
        }}</small>
        <div class="actions">
          <button
            v-for="id in run.choices"
            :key="id"
            :disabled="busy"
            class="card"
            @click="emit('choose', id)"
          >
            <b><component :is="cards[id][0]" :size="19" />{{ cards[id][1] }}</b>
            <small>{{ cards[id][2] }}</small>
          </button>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.play {
  width: min(400px, calc(100vw - 24px));
  padding: 3px 12px 12px;
  border-radius: 26px;
  text-align: center;
  font-size: 0.91rem;
  font-variant-numeric: tabular-nums;
}
.folded {
  padding-bottom: 3px;
  width: min(316px, calc(100vw - 24px));
}
.bar,
.bar span,
.encounter,
.actions,
.trust,
.card b {
  display: flex;
  align-items: center;
}
.bar {
  gap: 13px;
  font-weight: 650;
}
.bar span,
.bar button {
  gap: 4px;
}
.bar button {
  padding: 0 4px;
  font-size: 0.875rem;
}
.bar .back,
.pass {
  margin-left: auto;
  color: var(--accent-text);
}
.action {
  display: grid;
  gap: 8px;
  animation: life-reveal var(--motion-change) var(--ease-out);
}
.action > strong {
  font-size: 0.96rem;
  line-height: 1.35;
}
.action > small {
  line-height: 1.45;
}
.actions {
  gap: 7px;
}
.actions button {
  border-radius: 16px;
  flex: 1;
  min-height: 50px;
  padding: 4px;
  gap: 6px;
  font-size: 0.92rem;
}
.actions button:not(.pill) {
  background: var(--bg-cell);
}
.actions .pill:not(:disabled),
.invite {
  background: var(--accent-fill);
  color: #fff;
}
.actions button:disabled {
  color: var(--label-2);
  background: var(--fill-2);
}
.actions small {
  font-size: 0.77rem;
  font-weight: 500;
}
.actions .pill small {
  color: inherit;
}
.actions .card {
  display: grid;
  justify-items: center;
  align-content: center;
  min-height: 70px;
  padding: 7px 2px;
  gap: 4px;
}
.card b {
  gap: 6px;
  font-size: 0.96rem;
  color: var(--accent-text);
}
.encounter {
  text-align: left;
  gap: 12px;
  background: var(--bg-cell);
  padding: 5px 13px;
  border-radius: 17px;
}
.encounter .fish-art {
  width: 62px;
  height: 52px;
}
.trust {
  margin-top: 4px;
  gap: 3px;
  color: var(--fill-2);
}
.trust svg {
  fill: currentColor;
  transition: color var(--motion-change);
}
.trust .lit {
  color: #ec6472;
  animation: pop var(--motion-panel) var(--ease-out);
}
.pass,
.hint {
  font-size: 0.84rem;
  color: var(--accent-text);
  padding: 0;
}
.invite {
  width: 100%;
  min-height: 50px;
}
@media (max-width: 370px) {
  .bar {
    gap: 8px;
  }
  .actions button {
    flex-wrap: wrap;
    gap: 2px;
    padding: 3px;
  }
  .actions small {
    font-size: 0.72rem;
  }
  .actions button:not(.card) small {
    flex-basis: 100%;
  }
}
@media (orientation: landscape) and (max-height: 520px) {
  .play {
    width: min(350px, calc(100vw - 190px));
    padding: 1px 9px 9px;
    border-radius: 18px;
  }
  .action {
    gap: 4px;
  }
  .actions .card {
    min-height: 54px;
  }
}
</style>
