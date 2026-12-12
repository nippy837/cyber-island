<script setup>
import { computed } from 'vue'
import { Sprout, TreeDeciduous } from '@lucide/vue'
import { trophies } from './catalog.js'
import { treeLabel, treeStage } from './goalTree.js'
import ProgressBar from './ProgressBar.vue'
import TreeArchive from './TreeArchive.vue'

const props = defineProps({ life: Object, busy: Boolean, act: Function, readPage: Function })
const emit = defineEmits(['move'])
const stage = computed(() => treeStage(props.life.treeDays, props.life.treeTarget))
const keepsakes = computed(() => props.life.trophies.map((id) => trophies[id]).filter(Boolean))
</script>

<template>
  <div v-if="life.treeTarget" class="life-cell">
    <div class="life-row">
      <TreeDeciduous v-if="stage === 'bloom'" :size="32" />
      <Sprout v-else :size="30" />
      <span>
        <strong>初遇纪念树</strong>
        <small>第 {{ life.treeDays }} 天 · {{ treeLabel[stage] }}</small>
      </span>
    </div>
    <ProgressBar :value="life.treeDays" :max="life.treeTarget" aria-label="纪念树生长进度" />
    <small>离岛后，小树也会继续生长。建岛第 {{ life.treeTarget }} 天就能给它选个位置了。</small>
  </div>
  <TreeArchive
    v-if="life.archivedGoals"
    :key="life.archivedGoals"
    :life="life"
    :read-page="readPage"
    :busy="busy"
    :act="act"
    @move="emit('move', $event)"
  />
  <template v-if="keepsakes.length">
    <h3>岛上纪念物</h3>
    <div class="life-cell">{{ keepsakes.join(' · ') }}</div>
  </template>
</template>
