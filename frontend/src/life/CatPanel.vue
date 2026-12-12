<script setup>
import { computed, nextTick, ref } from 'vue'
import { Heart, PawPrint, PencilLine, MessageCircle, ChevronRight } from '@lucide/vue'
import { catMemories } from './memories.js'
import { clothes, items, wardrobeHint } from '../decor/furnishings.js'
import MovingNumber from '../shared/MovingNumber.vue'
import { catDetails } from './catalog.js'

const props = defineProps({ life: Object, island: Object, busy: Boolean, act: Function })
const emit = defineEmits(['equip'])
const personality = computed(() => catDetails(props.life.personality))
const petsToday = computed(() => (props.life.petDate === props.island.today ? props.life.petCount : 0))
const nameField = ref(null)
const draft = ref('')
const editing = ref(false)
const stories = computed(() => catMemories(props.island))
const storyIndex = ref(0)
const story = computed(() => stories.value.length && stories.value[storyIndex.value % stories.value.length])
const invalidName = computed(() => !draft.value.trim() || [...draft.value.trim()].length > 10)

async function editName() {
  editing.value = !editing.value
  if (!editing.value) return
  draft.value = props.life.catName
  await nextTick()
  nameField.value?.select()
}

async function saveName() {
  if (invalidName.value || props.busy) return
  if (await props.act('NAME_CAT', draft.value.trim(), '', '记住新名字了')) editing.value = false
}
</script>

<template>
  <div class="cat">
    <div class="life-cell">
      <div class="life-row">
        <img class="pet-face" src="/art/cat.svg" alt="" :key="life.bond" />
        <span>
          <strong>{{ life.catName }}</strong>
          <small>{{ personality[0] }} · 亲密 <MovingNumber :value="life.bond" /></small>
        </span>
        <button aria-label="给猫咪改名" :aria-expanded="editing" class="life-link" @click="editName">
          <PencilLine :size="20" />
        </button>
      </div>
      <form v-if="editing" @submit.prevent="saveName">
        <div class="life-row">
          <input
            ref="nameField"
            v-model="draft"
            :readonly="busy"
            placeholder="1 至 10 个字"
            aria-label="猫咪名字"
            :aria-invalid="invalidName"
          />
          <button class="pill" :disabled="busy || invalidName">保存</button>
        </div>
        <small v-if="invalidName" role="alert" class="error">请给猫咪取一个 1 到 10 个字的名字。</small>
      </form>
      <p>{{ personality[1] }}</p>
      <div class="cat-says" :key="life.catHint">{{ life.catHint }}</div>
      <div v-if="story" class="remember">
        <div class="life-row">
          <MessageCircle :size="17" />
          <span>我还记得</span>
          <button v-if="stories.length > 1" class="life-link" @click="storyIndex++">
            再听一件<ChevronRight :size="16" />
          </button>
        </div>
        <div aria-live="polite">
          <span :key="story">{{ story }}</span>
        </div>
      </div>
    </div>
    <button class="primary" :disabled="busy" @click="act('PET', '', '', '轻轻摸了摸它')">
      <Heart :size="19" />
      摸摸头
    </button>
    <small class="life-note">
      今天 <MovingNumber :value="Math.min(petsToday, 3)" />/3
      次。每天前三次抚摸增加亲密度，离开再久也不会减少。
    </small>
    <div class="life-cell life-row">
      <img src="/art/crumbs.svg" width="44" height="44" alt="" />
      <span>
        <strong>面包屑 × <MovingNumber :value="island.collection.crumbs" /></strong>
        <small>{{ island.collection.crumbs ? '喂一次增加 3 亲密' : '留意叼着面包屑的海鸥' }}</small>
      </span>
      <button
        class="pill"
        :disabled="busy || !island.collection.crumbs"
        @click="act('FEED', '', '', '吃得好香')"
      >
        <PawPrint :size="17" />
        喂食
      </button>
    </div>
    <h3>
      猫咪衣橱<small><MovingNumber :value="island.coins" /> 金币</small>
    </h3>
    <div class="life-list">
      <div v-for="id of clothes" :key="id" class="life-row">
        <img :src="'/art/' + items[id].art" width="46" height="46" alt="" />
        <span>
          <strong>{{ items[id].name }}</strong>
          <small>{{ island.placed.includes(id) ? '穿戴中' : wardrobeHint(id, island.placed) }}</small>
        </span>
        <button v-if="island.owned.includes(id)" class="pill" :disabled="busy" @click="emit('equip', id)">
          {{ island.placed.includes(id) ? items[id].remove : items[id].wear }}
        </button>
        <button
          v-else
          class="pill"
          :disabled="busy || island.coins < island.rules.prices[id]"
          @click="emit('equip', id)"
        >
          {{ island.rules.prices[id] }} 金币购买
        </button>
      </div>
    </div>
    <small class="life-note">买下就能穿戴。花环和皇冠只能戴一件，换下的会留在背包里。</small>
  </div>
</template>

<style scoped>
.pet-face {
  width: 72px;
  height: 72px;
  animation: life-reveal var(--motion-change) var(--ease-out);
}
.cat-says {
  background: var(--fill-2);
  border-radius: 18px;
  padding: 12px;
  font-size: 1rem;
  font-weight: 500;
  line-height: 1.55;
  animation: life-reveal var(--motion-change) var(--ease-out);
}
.remember {
  margin-top: 10px;
  font-size: 0.9375rem;
  line-height: 1.55;
}
.remember .life-row {
  color: var(--accent-text);
  font-weight: 600;
}
.remember [aria-live] span {
  display: block;
  animation: life-reveal var(--motion-change) var(--ease-out);
}

@media (max-width: 375px) {
  .cat .life-list .life-row {
    gap: 6px;
  }
  .life-list .life-row img {
    width: 36px;
  }
  .life-list .pill {
    padding-inline: 9px;
  }
  .pet-face {
    width: 50px;
    height: 50px;
  }
}
</style>
