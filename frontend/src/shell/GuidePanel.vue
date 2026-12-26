<script setup>
import { ChevronRight } from '@lucide/vue'
defineProps({ own: Boolean, destination: Object })
defineEmits(['open'])
</script>

<template>
  <div v-if="!destination" class="guide">
    <button class="feature" @click="$emit('open', 'startGuide')">
      <img src="/art/carrot.svg" alt="" />
      <span>新手任务<small>种一份菜，给小猫煮汤</small></span>
      <ChevronRight :size="19" />
    </button>
    <details>
      <summary>怎样赚金币？</summary>
      <p>点红苹果就能摘。点空地免费种菜或种花，成熟后轻点收获。离线也会长大。</p>
    </details>
    <details>
      <summary>怎样进屋和升级？</summary>
      <p>点屋顶或底栏的「小屋」。点「换装」调整毛色、耳朵和尾巴。点「屋内」升级，三阶上二楼，五阶开放三楼花房。</p>
    </details>
    <details>
      <summary>怎样看清小细节？</summary>
      <p>双指缩放，放大后拖动平移。双指转向或鼠标右键拖动。点右侧取景框可以跟着小猫走，点准星回到全景。</p>
    </details>
    <details>
      <summary>怎么把鱼带回家？</summary>
      <p>点「{{ own ? '生活 → 出海' : '出海' }}」去潮汐湾。喂食或陪伴，心满后邀请回家。鱼缸在小屋里，点开能近看、投喂、换位置。</p>
      <button class="primary" @click="$emit('open', 'explore')">去出海</button>
    </details>
    <details v-if="own">
      <summary>怎样布置和拜访？</summary>
      <p>长按房屋、树木或摆件来移动。在「生活」里打开背包，或找好友出航。点头像看等级和解锁条件。</p>
    </details>
    <details v-else open>
      <summary>试玩进度如何保存？</summary>
      <p>注册会保留当前试玩。登录已有账号会回到原岛。试玩一小时不操作或服务重启后会结束。</p>
      <button class="primary" @click="$emit('open', 'account')">登录 / 注册</button>
    </details>
  </div>
  <p v-else>
    {{
      destination.expedition ? '选一条路，喂食或陪伴小鱼。心满后邀请同行。点「返航」带回收获，或先保存航程。' : '用「互动」浇水或送礼。收成留给岛主。'
    }}
  </p>
</template>
<style scoped>
.feature { display:flex; width:100%; padding:12px; text-align:left; gap:12px; background:var(--bg-cell); border-radius:18px; margin-bottom:10px }
.feature img { width:48px; height:48px }
.feature span { flex:1 }
details { border-bottom:1px solid var(--fill-2); padding:2px 3px }
summary { padding:13px 0; cursor:pointer; font-weight:600; color:var(--accent-text) }
p { margin-top:2px }
.primary { margin:0 0 10px }
</style>
