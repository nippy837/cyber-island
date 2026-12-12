<script setup>
import { TreeDeciduous } from '@lucide/vue'
import { useRecords } from '../shared/useRecords.js'

const props = defineProps({ life: Object, readPage: Function, busy: Boolean, act: Function })
const emit = defineEmits(['move'])
const { entries, pending, hasMore, error, more } = useRecords(props.readPage, 'goal-archive')
const code = (tree) => 'memory' + tree.id
const planted = (tree) => !!props.life.layout[code(tree)]
</script>

<template>
  <h3>
    纪念树 <small>{{ life.archivedGoals }} 棵</small>
  </h3>
  <small>点岛上的树可以读到这段回忆。来访的朋友只能看见树。</small>
  <div class="life-list archive">
    <div v-for="tree in entries" :key="tree.id" class="life-row">
      <span>
        <strong>{{ tree.title }}</strong>
        <small>坚持 {{ tree.days }} 天 · {{ planted(tree) ? '已在岛上' : '已珍藏' }}</small>
        <small v-if="tree.plantedOn">种于 {{ tree.plantedOn }}</small>
        <small>长成 {{ tree.completedOn }}</small>
      </span>
      <button class="life-link" :disabled="busy" @click="emit('move', code(tree))">
        <TreeDeciduous :size="16" />{{ planted(tree) ? '移动' : '选址' }}
      </button>
      <button
        v-if="planted(tree)"
        class="pill"
        :disabled="busy"
        @click="act('STOW', code(tree), '', '已收回纪念册')"
      >
        收起
      </button>
      <button
        v-else
        class="pill"
        :disabled="busy"
        @click="act('RESTORE', code(tree), '', '纪念树已摆到岛上')"
      >
        摆放
      </button>
    </div>
    <button v-if="pending || error || hasMore" class="life-link load" :disabled="pending" @click="more">
      {{ pending ? '正在翻开纪念册…' : error ? '暂时无法读取，点此重试' : '更早的纪念树' }}
    </button>
  </div>
</template>

<style scoped>
.archive {
  margin-top: 10px;
}
.archive .life-row {
  gap: 4px;
}
.archive .life-link {
  padding-inline: 4px;
}
.archive small {
  font-variant-numeric: tabular-nums;
}
.load {
  width: 100%;
}
</style>
