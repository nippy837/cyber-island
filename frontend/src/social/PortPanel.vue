<script setup>
import { computed } from 'vue'
import { ChevronRight } from '@lucide/vue'

const props = defineProps({ island: Object, trial: Boolean, busy: Boolean })
defineEmits(['open'])

const voyage = computed(() => props.island.life.voyage?.run)
const visitHint = computed(() => {
  const { level, rules, placed } = props.island
  if (props.trial) return '登录后就能添加好友'
  if (level < rules.sailingLevel) return rules.sailingLevel + ' 级解锁 · 先加个好友吧'
  if (!placed.includes('boat')) return '摆好帆船就能拜访'
  return '去好友岛偷菜、浇水或合影'
})
</script>

<template>
  <div class="port">
    <button
      class="explore"
      aria-label="出海探险"
      aria-describedby="explore-hint"
      :disabled="busy"
      @click="$emit('open', 'explore')"
    >
      <img src="/art/boat.webp" alt="" />
      <span>
        出海探险
        <small id="explore-hint">
          {{ voyage ? '继续上次航程 · ' + (island.routes[voyage.route]?.name ?? '潮汐湾') : '挑条航线，把小鱼带回家' }}
        </small>
      </span>
      <ChevronRight :size="20" />
    </button>
    <button
      aria-label="拜访好友"
      aria-describedby="visit-hint"
      :disabled="busy"
      @click="$emit('open', 'friends')"
    >
      <img src="/art/friends.svg" alt="" />
      <span>拜访好友<small id="visit-hint">{{ visitHint }}</small></span>
      <ChevronRight :size="20" />
    </button>
  </div>
</template>

<style scoped>
.port {
  display: grid;
  gap: 12px;
}
button {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  text-align: left;
  padding: 14px;
  font-size: 1.125rem;
  gap: 12px;
  border-radius: 22px;
  background: var(--bg-cell);
}
.explore {
  color: white;
  background: linear-gradient(115deg, #38b5b5, #0c667b 32%, #0a596e 82%, #147d88);
}
.explore::before,
.explore::after {
  content: '';
  position: absolute;
  z-index: -1;
  left: -12%;
  bottom: -64%;
  width: 100%;
  height: 80%;
  border-radius: 50%;
  background: #8df9e637;
  transform: rotate(6deg);
}
.explore::after {
  left: 30%;
  transform: rotate(-9deg);
  background: #71cac648;
}
span { flex: 1 }
small {
  margin-top: 4px;
  text-wrap: balance;
}
.explore small { color: #e6ffff }
img {
  width: clamp(54px, 16vw, 70px);
  aspect-ratio: 1;
  filter: drop-shadow(0 4px 4px #11376a22);
}
.explore img { animation: float 3.4s ease-in-out infinite }
@media (hover: hover) {
  button:not(:disabled):hover { filter: brightness(.95) }
}
@media (max-width: 360px) {
  button { gap: 8px; padding-inline: 10px }
}
</style>
