<script setup>
import { catIcon } from './catIcon.js'
import { computed, nextTick, ref } from 'vue'
import { Heart, PawPrint, PencilLine, MessageCircle, ChevronRight } from '@lucide/vue'
import { catMemories } from './memories.js'
import { clothes, items } from '../decor/furnishings.js'
import MovingNumber from '../shared/MovingNumber.vue'
import { catDetails } from './catalog.js'

const props = defineProps({ life: Object, island: Object, busy: Boolean, act: Function })
const emit = defineEmits(['open'])
const outfit = computed(() => clothes.filter((id) => props.island.placed.includes(id)))
const personality = computed(() => catDetails(props.life.personality))
const petsToday = computed(() => (props.life.petDate === props.island.today ? props.life.petCount : 0))
const nameField = ref(null)
const draft = ref('')
const editing = ref(false)
const stories = computed(() => catMemories(props.island))
const storyIndex = ref(-1)
const line = computed(() => stories.value[storyIndex.value] || props.life.catHint || personality.value[1])
function touch(type) {
  storyIndex.value = -1
  props.act(type, '', type === 'PET' ? '轻轻摸了摸它' : '吃得好香')
}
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
  if (await props.act('NAME_CAT', draft.value.trim(), '记住新名字了')) editing.value = false
}
</script>

<template>
  <div class="cat">
    <div class="life-cell">
      <div class="life-row">
        <img class="pet-face" :src="catIcon(life.catLook)" alt="" :key="life.bond" />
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
      <div class="cat-says" :key="line" aria-live="polite">{{ line }}</div>
      <button
        v-if="stories.length"
        class="life-link story"
        @click="storyIndex = storyIndex + 1 < stories.length ? storyIndex + 1 : -1"
      >
        <MessageCircle :size="16" />{{
          storyIndex < 0 ? '听听它的回忆' : storyIndex + 1 < stories.length ? '再听一件' : '回到现在'
        }}
      </button>
    </div>
    <div class="together">
      <button class="primary" :disabled="busy" @click="touch('PET')">
        <Heart :size="18" />摸摸头<small v-if="petsToday < 3">+1 亲密</small>
      </button>
      <button v-if="island.collection.crumbs" class="pill" :disabled="busy" @click="touch('FEED')">
        <PawPrint :size="17" />喂食 · {{ island.collection.crumbs }}
      </button>
    </div>
    <button class="life-cell life-row wardrobe-link" @click="emit('open', 'wardrobe')">
      <img src="/art/hollyBow.svg" width="44" height="44" alt="" />
      <span>
        <strong>猫咪衣橱</strong>
        <small>花色、耳朵与尾巴</small>
      </span>
      <span v-if="outfit.length" class="worn">
        <img
          v-for="id of outfit"
          :key="id"
          :src="'/art/' + items[id].art"
          width="31"
          height="31"
          :alt="items[id].name"
        />
      </span>
      <ChevronRight :size="18" />
    </button>
  </div>
</template>
<style scoped>
.pet-face {
  width: 72px;
  height: 72px;
  animation: life-reveal var(--motion-change) var(--ease-out);
}
.cat-says {
  margin-top: 8px;
  background: var(--fill-2);
  border-radius: 18px;
  padding: 12px;
  font-size: 1rem;
  font-weight: 500;
  line-height: 1.55;
  animation: life-reveal var(--motion-change) var(--ease-out);
}
.story { margin: 0 auto -8px }
.together { display: flex; align-items: center; gap: 8px; margin-block: 12px }
.together .primary { margin: 0; min-height: 46px }
.together .pill { flex: none; background: var(--bg-cell) }
.together small { color: inherit; padding-left: 4px }
.wardrobe-link .worn { display: flex; justify-content: end; flex: 0 0 auto }
.worn img + img { margin-left: -6px }
@media (max-width: 375px) {
  .pet-face { width: 50px; height: 50px }
  .together button { padding-inline: 9px }
  .together small { display: none }
  .worn img { width: 23px }
}
</style>
