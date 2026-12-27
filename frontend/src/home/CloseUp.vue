<script setup>
import { isWorking, onTable, shiftOf } from '../kitchen/pantry.js'
import { names } from '../restaurant/useRestaurant.js'
import ArchipelagoMap from './ArchipelagoMap.vue'
import { computed } from 'vue'
import { Store, Armchair, ChevronRight, Telescope, Music, Flower2, Fish } from '@lucide/vue'
const props = defineProps({ indoor: Boolean, island: Object, motion: Function, visiting: Boolean })
defineEmits(['look','walk'])
const canWalk = computed(() => !props.visiting && !shiftOf(props.island) && !isWorking(props.island))
const guests = computed(() => props.visiting ? [] : shiftOf(props.island)?.guests || [])
const subjects = computed(() =>
  props.indoor
    ? [
        ['cat', '小猫', 'cat.svg'],
        ...(onTable(props.island)?[['table','窗边餐桌','soup.svg']]:[]),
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
        ['foodCart',props.visiting?'餐车':'餐车厨房','soup.svg'],
        ...(!props.visiting ? [['diner','海边餐厅',Store],['foodTree','海边苹果树','apple.svg']]:[]),
        ...(canWalk.value
          ? [['foodBench','海景长椅',Armchair]]
          : []),
        ['garden', '菜园', 'carrot.svg'],
        ['house', '小屋', 'cabin.svg'],
        ['plots', '花圃', 'sunflower.webp'],
        [props.island.life.hidden?.includes('tree0') ? 'tree1' : 'tree0', '苹果树', 'candyApple.svg'],
        [props.island.placed.includes('boat') ? 'boat' : 'jetty', props.island.placed.includes('boat') ? '帆船' : '码头', 'boat.webp'],
      ].filter(([id]) => !props.island.life.hidden?.includes(id))
)
</script>
<template>
  <ArchipelagoMap v-if="!indoor" :can-walk="canWalk" :motion="motion" @look="$emit('look',$event)" @walk="$emit('walk',$event)" />
  <div v-if="!indoor && guests.length" class="guests" role="group" aria-label="跟拍顾客">
    <button v-for="g in guests" :key="g.id" @click="$emit('look', 'guest:' + g.id)">
      跟拍{{ names[g.id] }}
    </button>
  </div>
  <div class="lenses" :class="{ quick: !indoor }">
    <button v-for="[id, label, art] in subjects" :key="id" @click="$emit('look', id)">
      <img v-if="typeof art === 'string'" :src="'/art/' + art" alt="" />
      <component v-else :is="art" class="feature" :size="30" />
      {{ label }}<ChevronRight v-if="indoor" :size="18" />
    </button>
  </div>
  <small v-if="indoor">双指或滚轮缩放。近看时，按住小猫轻轻揉一揉。</small>
  <small v-else>拖动平移，双指或右键转向。{{canWalk ? '轻点木桥，小猫就会过桥。' : '点准星回到主岛。'}}</small>
</template>
<style scoped>
.lenses { display:grid; gap:7px; margin-bottom:13px }
.guests { display:flex; gap:6px; margin-bottom:10px }
.guests button { flex:1; border-radius:18px; color:var(--accent-text); background:var(--fill-2); font-size:.9rem }
.lenses button { justify-content:flex-start; background:var(--bg-cell); padding:10px 14px; gap:14px; border-radius:19px }
.lenses img { width:38px; height:38px }
.lenses svg:last-child { margin-left:auto; color:var(--label-2) }
.feature { width:38px; color:var(--accent-text) }
.quick { grid-template-columns:repeat(2,minmax(0,1fr)) }
.quick button { padding:7px 10px; gap:8px; font-size:.94rem }

.quick img { width:31px; height:31px }
</style>
