<script setup>
import { Apple } from '@lucide/vue'
defineProps({ own: Boolean, rules: Object, destination: Object })
const emit = defineEmits(['open'])
</script>

<template>
  <div class="rows guide">
    <div>
      <img src="/art/daily.svg" alt="" /><span
        >登录后经营小岛<small
          >新岛从 1 级、0 金币起步。签到得 {{ rules.daily.coins }} 金币和
          {{ rules.daily.xp }} 经验，按北京时间零点刷新。</small
        ></span
      >
    </div>
    <div>
      <img src="/art/todo.svg" alt="" />
      <span
        >完成现实待办<small
          >添加一次性或每日待办，完成后勾选领取金币和
          {{ rules.todo.xp }} 基础经验。连续打卡从第二天起，每天第一项多得
          {{ rules.todo.streak }} 金币。</small
        ></span
      >
    </div>
    <div>
      <Apple :size="40" color="#e44b32" />
      <span
        >摘红苹果<small
          >点树上或草地上的红苹果，每颗得 {{ rules.apple.coins }} 金币和 {{ rules.apple.xp }} 经验。{{
            rules.appleSeconds / 60
          }}
          分钟后重新长熟，离线也会长。试试点点灯塔、信箱和海鸥。</small
        ></span
      >
    </div>
    <div>
      <img src="/art/grow.svg" alt="" /><span
        >种花赚金币<small
          >点空花圃选种，点成熟的花只收这一朵。点「种植」也能免费播种。花期越长，平均每分钟收获的金币和经验越多。三个花圃可一起种，离线也会生长，雨天更快。</small
        ></span
      >
    </div>
    <div>
      <img src="/art/boat.webp" alt="" /><span
        >乘船拜访<small
          >点底栏「好友」，输入对方的注册昵称，等对方同意。花 {{ rules.prices.boat }} 金币买下帆船，升到
          {{ rules.sailingLevel }} 级后点船，选好友「拜访」。默认小猫出行，{{
            rules.humanLevel
          }}
          级可以在「出行形象」定制小人。</small
        ></span
      >
    </div>
    <div>
      <img src="/art/garland.svg" alt="" />
      <span>打扮小猫<small>在商店买下服饰就会穿上。点小猫进衣橱换装，出门做客也会带上这身搭配。</small></span>
    </div>
    <div>
      <img src="/art/diamond.svg" alt="" /><span
        >海鸥的礼物<small
          >鸟群中偶尔有一只叼着礼物。点它或沙滩上的礼物，收入背包并获得
          {{ rules.gullXp }} 经验。拾取后一小时内会随机再来。</small
        ></span
      >
    </div>
  </div>
  <p>
    点底栏「生活」看日记、养猫和种目标树。点信箱读日记，点码头钓鱼，点小屋升级或布置，点灯塔选择探险航线。好友来访时可以互相挥手、合影，访客点「互动」还能浇花、留言和送礼。
  </p>
  <p>
    想把习惯养成一棵树？添加待办时勾选「每天重复」，再选种树。每天勾一次就能浇灌它，长成后去「生活 →
    目标树」把纪念树摆到岛上。
  </p>
  <p>
    每周一换季。看看码头右边的纪念物，点一下就能收藏。好友来过后，找找脚印、花瓶和邮箱旁的信，也可以问问小猫。
  </p>
  <p>
    从「生活 →
    时光相册」回看往日小岛，也能拍下现在。想安静看海，点扶手椅或在设置中打开陪伴模式，轻触画面或移动鼠标唤回按钮。
  </p>
  <p>按住标题栏可以拖开面板，双击标题回到原位。手机上往下拉可只留标题，轻点标题展开。</p>
  <p>小岛默认有海浪声，下雨时能听见雨声。点右上角喇叭可以静音，也可以在「设置 → 背景音乐」换成自己的歌。</p>
  <p>登岛的前七天，松树、苹果树、灌木和野花会慢慢长高。小屋和灯塔会在夜里点灯。</p>
  <p>
    长按小屋、树、苹果或装饰可以移动或收起。小屋、树和装饰还能旋转。在「背包 →
    布置小岛」里可以放回物品。点国王高背椅请猫咪入座，皇冠和斗篷可以在猫咪页面穿脱。
  </p>
  <p>点天气可以预览四季。留心跃出海面的小鱼和花丛里的蝴蝶，遇到漂流瓶记得点开读信。</p>
  <button v-if="own" class="primary" @click="emit('open', 'grow')">去种花</button>
  <button v-else-if="!destination" class="primary" @click="emit('open', 'account')">登录 / 注册</button>
</template>
