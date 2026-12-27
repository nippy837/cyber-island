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
      <summary>怎么过桥、看细节？</summary>
      <p>点木桥带小猫去对岸，点草地让它散步。右侧地图可定位两岛、跟着小猫。拖动平移，双指缩放或转向，鼠标右键拖动也能转向。</p>
    </details>
    <details>
      <summary>怎么把鱼带回家？</summary>
      <p>点「{{ own ? '生活 → 出海' : '出海' }}」去潮汐湾。喂食或陪伴，心满后邀请回家。鱼缸在小屋里，点开能近看、投喂、换位置。</p>
      <button class="primary" @click="$emit('open', 'explore')">去出海</button>
    </details>
    <template v-if="own">
      <details>
        <summary>怎样移动建筑？</summary>
        <p>长按建筑、树木或摆件，移动或旋转后保存。在「生活 → 布置」里可收起、放回或重新选址。</p>
        <button class="primary" @click="$emit('open', 'edit')">布置小岛</button>
      </details>
      <details>
        <summary>怎样扩建和解锁航线？</summary>
        <p>菜园可增加一块地，鱼缸可扩容。点小屋二楼的望远镜或「图鉴 → 奇观」升级观星镜。点帆船或「生活 → 出海」解锁私人群岛。</p>
        <button class="primary" @click="$emit('open', 'level')">查看成长之路</button>
      </details>
      <details>
        <summary>怎样去好友岛偷菜？</summary>
        <p>解锁拜访后，点帆船选「拜访好友」。登岛后点成熟的花或菜，或点底栏的「偷菜」。</p>
        <p>每株只让一位好友偷一次。你拿一半金币，零头、作物和经验都留给岛主。双方都能在日记里看到记录。</p>
        <button class="primary" @click="$emit('open', 'friends')">我的好友</button>
      </details>
    </template>
    <details v-else open>
      <summary>试玩进度如何保存？</summary>
      <p>注册会保留当前试玩。登录已有账号会回到原岛。试玩一小时不操作或服务重启后会结束。</p>
      <button class="primary" @click="$emit('open', 'account')">登录 / 注册</button>
    </details>
  </div>
  <p v-else>
    {{
      destination.expedition ? '选一条路，喂食或陪伴小鱼。心满后邀请同行。点「返航」带回收获，或先保存航程。' : '点成熟的花或菜，偷走一半金币。每株只能偷一次，零头、作物和经验留给岛主。点底栏的「偷菜」或「互动」还能浇水、送礼或写信。'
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
