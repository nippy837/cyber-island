<script setup>
import { computed } from 'vue'
import { ChevronRight, Telescope, Music, Flower2, Fish } from '@lucide/vue'
const props = defineProps({ indoor: Boolean, island: Object })
defineEmits(['look'])
const subjects = computed(() =>
  props.indoor
    ? [
        ['cat', '小猫', 'cat.svg'],
        ['watch', '陪小猫看鱼', Fish],
        ['aquarium', '鱼缸', Fish],
        ['tree', '圣诞树', 'candyCane.svg'],
        ['wardrobe', '衣橱', 'hollyBow.svg'],
        ['fireplace', '壁炉', 'cabin.svg'],
        ['stove', '厨房', 'carrot.svg', 2],
        ['scope', '望远镜', Telescope, 3],
        ['radio', '留声机', Music, 4],
        ['greenhouse', '花房', Flower2, 5],
      ].filter(([, , , level]) => !level || props.island.life.houseLevel >= level)
    : [
        ['cat', '跟着小猫', 'cat.svg'],
        ['garden', '菜园', 'carrot.svg'],
        ['house', '小屋', 'cabin.svg'],
        ['plots', '花圃', 'sunflower.webp'],
        ['tree0', '苹果树', 'candyApple.svg'],
      ].filter(([id]) => !props.island.life.hidden.includes(id))
)
</script>
<template>
  <div class="lenses">
    <button v-for="[id, label, art] in subjects" :key="id" @click="$emit('look', id)">
      <img v-if="typeof art === 'string'" :src="'/art/' + art" alt="" />
      <component v-else :is="art" class="feature" :size="30" />
      {{ label }}<ChevronRight :size="18" />
    </button>
  </div>
  <small>双指或滚轮缩放，拖动平移。近看时，按住小猫轻轻揉一揉。</small>
</template>
<style scoped>
.lenses { display:grid; gap:7px; margin-bottom:13px }
.lenses button { justify-content:flex-start; background:var(--bg-cell); padding:10px 14px; gap:14px; border-radius:19px }
.lenses img { width:38px; height:38px }
.lenses svg:last-child { margin-left:auto; color:var(--label-2) }
.feature { width:38px; color:var(--accent-text) }
</style>
