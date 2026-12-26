<script setup>
import MovingNumber from '../shared/MovingNumber.vue'
import { computed, ref } from 'vue'
import { Check, Cherry, Fish, Logs, Mountain, Paintbrush, Telescope, Trees, Waves } from '@lucide/vue'
import { areaHints } from './catalog.js'
import { perks } from '../home/perks.js'

const props = defineProps({ life: Object, island: Object, busy: Boolean, act: Function, now: Number })
const emit = defineEmits(['open'])
const page = ref('house')
const homes = computed(() => Object.values(props.island.rules.houses))
const nextHouse = computed(() => homes.value[props.life.houseLevel])
const areas = computed(() =>
  Object.keys(areaHints).map((id) => ({
    id,
    ...props.island.rules.areas[id],
    hint: id === 'aquarium' ? '鱼缸扩到 ' + props.island.rules.aquariumCapacity + ' 条' : areaHints[id],
  }))
)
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
      <b v-if="page === 'areas'">
        <img src="/art/diamond.svg" alt="钻石" />
        <MovingNumber :value="island.collection.diamond" />
      </b>
      <b>
        <Logs :size="20" />
        木材 <MovingNumber :value="life.wood" />
      </b>
    </div>
    <button class="life-row life-cell" @click="emit('open', 'edit')">
      <img src="/art/throne.svg" width="38" height="38" alt="" />
      <span><strong>布置小岛</strong></span>
      <Paintbrush :size="22" />
    </button>
    <div role="group" aria-label="建造类型" class="life-tabs">
      <button :aria-pressed="page === 'house'" @click="page = 'house'">我的小屋</button>
      <button :aria-pressed="page === 'areas'" @click="page = 'areas'">扩建区域</button>
    </div>
    <div :key="page" class="building">
      <template v-if="page === 'house'">
        <div v-if="nextHouse" class="life-cell">
          <div class="life-row" :key="life.houseLevel">
            <img :src="'/art/house-' + (life.houseLevel + 1) + '.webp'" width="84" height="84" alt="" />
            <span>
              <strong>下一阶 · {{ nextHouse.name }}</strong>
              <small>{{ perks[life.houseLevel + 1] }}</small>
              <small>{{ cost(nextHouse) }}</small>
            </span>
          </div>
          <button class="primary" :disabled="busy" @click="emit('open', 'upgrade')">
            {{ nextHouse.level <= island.level && canAfford(nextHouse) ? '升级小屋' : '查看升级条件' }}
          </button>
        </div>
        <template v-if="life.houseLevel > 1">
          <h3>已拥有的外观</h3>
          <div class="skins">
            <button
              v-for="(item, i) in homes.slice(0, life.houseLevel)"
              :key="item.name"
              :aria-pressed="life.house === i + 1"
              :disabled="busy"
              @click="life.house !== i + 1 && act('HOUSE', String(i + 1), '已换成' + item.name)"
            >
              <img :src="'/art/house-' + (i + 1) + '.webp'" width="68" height="68" alt="" />
              <Check v-if="life.house === i + 1" :size="18" />
              {{ item.name }}
            </button>
          </div>
          <small class="life-note">切换外观会保留屋内设施和菜地。</small>
        </template>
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
              @click="act('BUILD', item.id, item.name + '建好了')"
            >
              {{ canAfford(item) ? '建造' : '材料不足' }}
            </button>
          </div>
        </div>
        <small class="life-note">捡漂流木或远航能得到木材。</small>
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
.skins {
  display:grid;
  gap:8px;
  grid-template-columns:repeat(3,minmax(0,1fr));
}
.skins button {
  position:relative;
  background:var(--bg-cell);
  border-radius:19px;
  flex-direction:column;
  justify-content:flex-start;
  font-size:.83rem;
  padding:10px 4px;
  gap:4px;
}
.skins button[aria-pressed="true"] {
  box-shadow:inset 0 0 0 2px var(--accent-text);
  color:var(--accent-text);
}
.skins svg { position:absolute; top:6px; right:6px; background:var(--accent-text); color:var(--bg-cell);
  border-radius:50%; padding:2px }
@media (max-width:365px) {
  .skins { grid-template-columns:repeat(2, minmax(0,1fr)) }
}
</style>
