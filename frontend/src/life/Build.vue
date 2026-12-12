<script setup>
import MovingNumber from '../shared/MovingNumber.vue'
import { computed, ref } from 'vue'
import { Check, Cherry, Fish, Logs, Mountain, Paintbrush, Shell, Telescope, Trees, Waves } from '@lucide/vue'
import { areaHints } from './catalog.js'

const props = defineProps({ life: Object, island: Object, busy: Boolean, act: Function, now: Number })
const emit = defineEmits(['open'])
const page = ref('house')
const homes = computed(() => Object.values(props.island.rules.houses))
const nextHouse = computed(() => homes.value[props.life.houseLevel])
const areas = computed(() => Object.keys(areaHints).map((id) => ({
  id,
  ...props.island.rules.areas[id],
  hint: id === 'aquarium' ? '鱼缸扩到 ' + props.island.rules.aquariumCapacity + ' 条' : areaHints[id],
})))
const icons = {
  garden: Cherry,
  aquarium: Fish,
  forest: Trees,
  spring: Waves,
  observatory: Telescope,
  archipelago: Mountain,
}
const canAfford = (item) =>
  props.island.coins >= item.coins &&
  props.life.wood >= (item.wood || 0) &&
  (props.island.collection.diamond || 0) >= (item.diamonds || 0)
function cost(item) {
  const list = [item.coins + ' 金币']
  if (item.wood) list.push(item.wood + ' 木材')
  if (item.diamonds) list.push(item.diamonds + ' 钻石')
  return list.join(' · ')
}
</script>

<template>
  <div class="build">
    <div class="life-row wallet" aria-label="我的材料">
      <b>
        <img src="/art/coin.svg" alt="金币" />
        <MovingNumber :value="island.coins" />
      </b>
      <b>
        <img src="/art/diamond.svg" alt="钻石" />
        <MovingNumber :value="island.collection.diamond" />
      </b>
      <b>
        <Logs :size="20" />
        木材 <MovingNumber :value="life.wood" />
      </b>
      <b>
        <Shell :size="18" />
        贝壳 <MovingNumber :value="life.shells" />
      </b>
    </div>
    <button class="life-row life-cell" @click="emit('open', 'edit')">
      <img src="/art/throne.svg" width="52" height="52" alt="" />
      <span>
        <strong>布置小岛</strong>
        <small>移动或收起小屋、树木、苹果和装饰</small>
      </span>
      <Paintbrush :size="22" />
    </button>
    <div role="group" aria-label="建造类型" class="life-tabs">
      <button :aria-pressed="page === 'house'" @click="page = 'house'">我的小屋</button>
      <button :aria-pressed="page === 'areas'" @click="page = 'areas'">扩建区域</button>
    </div>
    <div :key="page" class="building">
      <template v-if="page === 'house'">
        <div class="life-cell">
          <div class="life-row" :key="life.house">
            <img src="/art/cabin.svg" width="68" height="68" alt="" />
            <span>
              <strong>{{ homes[life.house - 1].name }}</strong>
              <small>{{ nextHouse ? '下一阶 · ' + nextHouse.name : '小屋已经升到最高级了' }}</small>
              <small v-if="nextHouse">{{ cost(nextHouse) }}</small>
            </span>
          </div>
          <button
            v-if="nextHouse"
            class="primary"
            :disabled="busy || nextHouse.level > island.level || !canAfford(nextHouse)"
            @click="act('UPGRADE', '', '', '小屋升级了')"
          >
            {{
              nextHouse.level > island.level
                ? '岛主 ' + nextHouse.level + ' 级可升级'
                : canAfford(nextHouse)
                  ? '升级小屋'
                  : '还缺建造材料'
            }}
          </button>
        </div>
        <small class="life-note">完成工作类待办、捡漂流木或出海都能获得木材。升级后可以免费换回喜欢的外观。</small>
        <h3>房屋外观</h3>
        <div class="life-list">
          <div v-for="(item, i) in homes" :key="item.name" class="life-row">
            <span>
              {{ item.name }}
              <small v-if="i >= life.houseLevel">{{ cost(item) }}</small>
            </span>
            <small v-if="i >= life.houseLevel">{{ item.level }} 级可建</small>
            <b v-else-if="life.house === i + 1">
              <Check :size="16" />
              使用中
            </b>
            <button
              v-else
              class="pill"
              :disabled="busy"
              @click="act('HOUSE', String(i + 1), '', '已换成' + item.name)"
            >
              换上
            </button>
          </div>
        </div>
      </template>
      <template v-else>
        <div class="life-list">
          <div v-for="item in areas" :key="item.id" class="life-row">
            <component class="area-icon" :is="icons[item.id]" :size="23" />
            <span>
              <strong>{{ item.name }}</strong>
              <small v-if="item.hint">{{ item.hint }}</small>
              <small v-if="!life.areas.includes(item.id)">{{ cost(item) }}</small>
            </span>
            <b v-if="life.areas.includes(item.id)">
              <Check :size="17" />
              已建
            </b>
            <small v-else-if="item.level > island.level">{{ item.level }} 级可建</small>
            <button
              v-else
              class="pill"
              :disabled="busy || !canAfford(item)"
              @click="act('BUILD', item.id, '', item.name + '建好了')"
            >
              {{ canAfford(item) ? '建造' : '材料不足' }}
            </button>
          </div>
        </div>
        <small class="life-note">每处都可以建造一次。打卡目标树、探索新海域或向流星许愿，有机会获得钻石。</small>
      </template>
    </div>
  </div>
</template>

<style scoped>
.wallet {
  margin: 4px 0 14px;
  flex-wrap: wrap;
  font-size: 0.875rem;
}
.wallet img {
  width: 23px;
  height: 23px;
}
.wallet b,
.life-list b {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.875rem;
}
.wallet svg,
.area-icon {
  color: var(--accent-text);
}
</style>
