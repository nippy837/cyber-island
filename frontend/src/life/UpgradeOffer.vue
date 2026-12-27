<script setup>
import { computed, nextTick } from 'vue'

// 在使用能力的地方购买。已拥有的能力不因房屋外观、摆放位置或当前余额重新收费。
const props = defineProps({ project: String, island: Object, busy: Boolean, run: Function })
const emit = defineEmits(['complete'])
const spec = computed(() => props.island.rules.areas[props.project])
const owned = computed(() => props.island.life.areas.includes(props.project))
const label = { garden: '扩建', aquarium: '扩容', observatory: '升级', archipelago: '解锁' }
const cost = computed(() => {
  const { coins, diamonds, wood } = spec.value
  return [coins && coins + ' 金币', wood && wood + ' 木材', diamonds && diamonds + ' 钻石']
    .filter(Boolean)
    .join(' · ')
})
const shortage = computed(() => {
  const { level, coins, diamonds, wood } = spec.value
  const { island } = props
  if (island.level < level) return level + ' 级可用'
  if (island.coins < coins) return '差 ' + (coins - island.coins) + ' 金币'
  if (island.life.wood < wood) return '差 ' + (wood - island.life.wood) + ' 木材'
  const gems = island.collection.diamond || 0
  if (gems < diamonds) return '差 ' + (diamonds - gems) + ' 钻石'
  return ''
})
async function upgrade() {
  if (props.busy || owned.value || shortage.value) return
  if (await props.run('BUILD', props.project)) {
    await nextTick()
    emit('complete')
  }
}
</script>

<template>
  <div v-if="spec && !owned" class="offer">
    <span>
      <strong>{{ spec.name }}</strong>
      <small><slot /></small>
      <small>{{ cost }}</small>
    </span>
    <small v-if="shortage">{{ shortage }}</small>
    <button
      v-else
      class="pill"
      :disabled="busy"
      :aria-label="label[project] + '，' + spec.name + '，' + cost"
      @click="upgrade"
    >
      {{ label[project] }}
    </button>
  </div>
</template>

<style scoped>
.offer {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 12px 14px;
  border-radius: 18px;
  background: var(--bg-cell);
  text-align: left;
}
.offer span {
  flex: 1;
  min-width: 0;
}
.offer small {
  font-size: 0.82rem;
}
.offer > :last-child {
  flex: none;
}
</style>
