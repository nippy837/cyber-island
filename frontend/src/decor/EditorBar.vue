<script setup>
import { computed, ref } from 'vue'
import { Archive, House, Map, RotateCcw, RotateCw, Utensils } from '@lucide/vue'
import { apples, canStow, itemName, stored } from './furnishings.js'
import { canTravel, definition, nearIsland, radial } from './placement.js'
import { isMemorial } from '../life/goalTree.js'

const props = defineProps({ editing: Object, island: Object, busy: Boolean, error: String })
const emit = defineEmits(['cancel', 'rotate', 'arrange', 'save', 'focusArea'])
const areas = { home: ['主岛', House], world: ['全景', Map], food: ['美食岛', Utensils] }
const lens = ref(null)
function focus(id) {
  lens.value = id
  emit('focusArea', id)
}
const isApple = computed(() => apples.includes(props.editing.id))
const hasOriginal = computed(
  () => !isMemorial(props.editing.id) && !!props.island.life.layout[props.editing.id],
)
const dock = computed(() => props.editing.id === 'jetty')
const angle = computed(() => {
  const { x, z, degrees } = props.editing
  return dock.value ? (degrees - radial(x, z) + 540) % 360 - 180 : degrees
})
const hint = computed(() => {
  const { id, blocked, plan, valid, full, x, z, reserved } = props.editing
  if (full) return '附近放不下，试试白点或先收起摆件'
  if (reserved) return '这里要留出通道，试试旁边的白点'
  if (blocked) return '和' + itemName(blocked) + '重叠了，点预览看看如何让位'
  if (plan?.length) {
    const name = itemName(plan[0].id)
    return '一起移动' + name + (plan.length > 1 ? '等 ' + plan.length + ' 件' : '') + '，保存后生效'
  }
  if (!valid) return '这里放不下，试试白点附近'
  if (lens.value && lens.value !== 'world' && lens.value !== nearIsland(x, z)) {
    return '点' + areas[lens.value][0] + '的白点，把' + itemName(id) + '移过来'
  }
  if (isApple.value) return '点草地选择苹果的位置'
  const { zone } = definition(id)
  if (dock.value) return '沿海岸拖动，码头会自动朝向大海'
  if (zone === 'sea') return '拖到海面选泊位，船头朝向可以微调'
  if (zone === 'islet') return '沿岛外的浅海拖动，或轻点白点选址'
  if (zone === 'beach') return '两座岛的草地和沙滩都可以摆放'
  if (zone === 'food') return '点美食岛上的白点，给餐厅留条路'
  return '白点可直接摆放，金点可预览让位'
})
</script>

<template>
  <div class="placement-tools">
    <div v-if="canTravel(editing.id)" class="area-switch glass" role="group" aria-label="选址视角">
      <button
        v-for="([name, icon], key) of areas"
        :key="key"
        :disabled="busy"
        :aria-label="'查看' + name"
        @click="focus(key)"
      >
        <component :is="icon" :size="15" />{{ name }}
      </button>
    </div>
  <div class="edit-bar glass" role="group" aria-label="调整位置">
    <div class="edit-heading">
      <button :disabled="busy" @click="emit('cancel')">取消</button>
      <strong>{{ itemName(editing.id) }}</strong>
      <button
        v-if="editing.blocked"
        class="pill"
        aria-label="预览让位"
        :disabled="busy"
        @click="emit('arrange')"
      >
        预览
      </button>
      <button v-else class="pill" :disabled="busy || !editing.valid" @click="emit('save', 'LAYOUT')">
        保存
      </button>
    </div>
    <small v-if="error" role="alert" class="error">{{ error }}</small>
    <small v-else role="status" :class="{ error: !editing.valid && !editing.blocked }">{{ hint }}</small>
    <div class="edit-actions">
      <template v-if="!isApple">
        <button :disabled="busy" aria-label="旋转" title="旋转" @click="emit('rotate')">
          <RotateCw :size="17" />
        </button>
        <label class="turn">
          <input
            type="range"
            :min="dock ? -35 : 0"
            :max="dock ? 35 : 359"
            :value="angle"
            aria-label="精调角度"
            :aria-valuetext="angle + ' 度'"
            :disabled="busy"
            @input="emit('rotate', $event.target.valueAsNumber)"
          />
          <span>{{ angle }}°</span>
        </label>
      </template>
      <button
        v-if="canStow(editing.id) && !stored(island, editing.id)"
        :disabled="busy"
        @click="emit('save', 'STOW')"
      >
        <Archive :size="16" />收起
      </button>
      <button
        v-if="hasOriginal && !stored(island, editing.id)"
        :disabled="busy"
        @click="emit('save', 'RESET_ITEM')"
      >
        <RotateCcw :size="16" />{{ isApple ? '挂回原树' : '归位' }}
      </button>
    </div>
  </div>
  </div>
</template>

<style scoped>
.placement-tools {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.placement-tools > div {
  pointer-events: auto;
}
.area-switch {
  display: flex;
  position: absolute;
  top: var(--top);
  left: 50%;
  translate: -50% 0;
  padding-inline: 5px;
}
.area-switch button {
  padding-inline: 11px;
  gap: 5px;
  white-space: nowrap;
  font-size: 0.9rem;
  color: var(--accent-text);
}
.area-switch button:active {
  border-radius: 24px;
  background: var(--fill-2);
}
.edit-actions > button {
  flex: none;
  padding-inline: 10px;
  gap: 4px;
}
.edit-actions > button:only-child {
  flex: 1;
}
.turn {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--accent-text);
  font-size: 0.84rem;
  font-variant-numeric: tabular-nums;
}
.turn input {
  flex: 1;
  min-width: 0;
  padding: 0;
  margin: 0;
  height: 44px;
  accent-color: var(--accent-fill);
  touch-action: none;
  cursor: ew-resize;
}
.turn span {
  min-width: 2.5em;
}
@media (max-width: 359px) {
  .edit-actions > button {
    padding-inline: 8px;
  }
  .edit-actions > button:not(:first-child) svg {
    display: none;
  }
}
@media (orientation: landscape) and (max-height: 540px) {
  .area-switch {
    left: max(var(--edge), env(safe-area-inset-left));
    translate: none;
  }
  .edit-bar {
    max-height: calc(100dvh - 2 * var(--bottom));
    overflow-y: auto;
  }
  .edit-bar .edit-actions {
    flex-flow: row wrap;
  }
  .edit-bar .edit-actions button {
    flex: 1 0 45%;
    width: auto;
    padding-inline: 0;
  }
  .edit-actions button:not(:first-child) svg {
    display: none;
  }
  .turn {
    flex: 1 0 100%;
  }
}
</style>
