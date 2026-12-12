<script setup>
import { computed } from 'vue'
import { Archive, RotateCcw, RotateCw } from '@lucide/vue'
import { apples, itemName, stored } from './furnishings.js'
import { isMemorial } from '../life/goalTree.js'
const props = defineProps({ editing: Object, island: Object, busy: Boolean, error: String })
const emit = defineEmits(['cancel', 'rotate', 'save'])
const isApple = computed(() => apples.includes(props.editing?.id))
const hasOriginal = computed(
  () => !isMemorial(props.editing?.id) && !!props.island?.life.layout[props.editing?.id],
)
</script>

<template>
  <div class="edit-bar glass" role="group" aria-label="调整位置">
    <div class="edit-heading">
      <button :disabled="busy" @click="emit('cancel')">取消</button>
      <strong>{{ itemName(editing.id) }}</strong>
      <button class="pill" :disabled="busy || !editing.valid" @click="emit('save', 'LAYOUT')">保存</button>
    </div>
    <small v-if="error" role="alert" class="error">{{ error }}</small>
    <small v-else role="status">{{
      editing.valid
        ? isApple
          ? '点草地选择苹果的位置'
          : '拖动或轻点白点附近的位置'
        : '这里放不下，试试白点附近'
    }}</small>
    <div class="edit-actions">
      <button v-if="!isApple" :disabled="busy" @click="emit('rotate')"><RotateCw :size="17" />旋转</button>
      <button v-if="!stored(island, editing.id)" :disabled="busy" @click="emit('save', 'STOW')">
        <Archive :size="17" />收起
      </button>
      <button
        v-if="hasOriginal && !stored(island, editing.id)"
        :disabled="busy"
        @click="emit('save', 'RESET_ITEM')"
      >
        <RotateCcw :size="17" />{{ isApple ? '挂回原树' : '归位' }}
      </button>
    </div>
  </div>
</template>
