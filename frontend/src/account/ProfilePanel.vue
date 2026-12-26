<script setup>
import { catIcon } from '../life/catIcon.js'
import { ref } from 'vue'
import { ChevronRight, Sparkles, UsersRound } from '@lucide/vue'
const props = defineProps({ island: Object, incoming: Number, username: String, busy: Boolean })
const emit = defineEmits(['open', 'action'])
const draft = ref(props.island.name)
</script>

<template>
  <form @submit.prevent="emit('action', 'RENAME', draft.trim(), '岛名已保存')">
    <div class="stats">
      <img :src="catIcon(island.life.catLook)" alt="" /><span
        >{{ island.level }} 级 · 登岛第 {{ island.day }} 天<small
          >已收获 {{ island.harvests }} 朵花 · {{ island.farm.harvests }} 份菜</small
        ></span
      >
    </div>
    <div class="experience">
      <b>累计 {{ island.xp }} 经验</b>
      <small>再得 {{ island.rules.xpPerLevel - (island.xp % island.rules.xpPerLevel) }} 经验升到 {{ island.level + 1 }} 级</small>
      <progress :max="island.rules.xpPerLevel" :value="island.xp % island.rules.xpPerLevel" aria-label="本级经验"></progress>
    </div>
    <button type="button" class="friends-link" @click="emit('open', 'level')">
      <Sparkles :size="18" />成长之路<ChevronRight :size="18" />
    </button>
    <button type="button" class="friends-link" @click="emit('open', 'friends')">
      <UsersRound :size="20" />我的好友<span v-if="incoming">{{ incoming }} 条申请</span
      ><ChevronRight :size="18" />
    </button>
    <label
      >岛名<input
        v-model="draft"
        placeholder="给小岛起个名字"
        :aria-invalid="[...draft.trim()].length > 10"
        required
    /></label>
    <p v-if="[...draft.trim()].length > 10" class="error">岛名最多 10 个字</p>
    <p v-if="username" class="owner">我的昵称 · {{ username }}。修改岛名不会改变昵称。</p>

    <button
      class="primary"
      :disabled="busy || !draft.trim() || [...draft.trim()].length > 10 || draft.trim() === island.name"
    >
      保存岛名
    </button>
  </form>
</template>
