<script setup>
import { RotateCcw, Sailboat } from '@lucide/vue'
import { souvenirs } from '../life/catalog.js'
defineProps({
  own: Boolean,
  island: Object,
  incoming: Number,
  ready: Number,
  destination: Object,
  visiting: Boolean,
  souvenirFound: Boolean,
  fallback: Boolean,
  offline: Boolean,
  busy: Boolean,
  toast: String,
})
const emit = defineEmits(['refresh', 'open', 'souvenir', 'home'])
const dock = { life: '生活', todo: '待办', grow: '种植', shop: '商店', bag: '背包', friends: '好友' }
</script>

<template>
  <div class="bottom">
    <Transition name="notify">
      <button v-if="offline" class="glass notice" @click="emit('refresh')" :disabled="busy">
        <RotateCcw :size="17" /> {{ busy ? '连接中…' : '连接中断，点此重试' }}
      </button>
      <div v-else-if="toast" :key="toast" class="glass notice" role="status">{{ toast }}</div>
    </Transition>
    <nav v-if="own" class="glass dock" aria-label="小岛活动">
      <button
        v-for="(label, id) in dock"
        :key="id"
        :aria-description="id === 'friends' && incoming ? incoming + ' 条好友申请' : undefined"
        @click="emit('open', id)"
        :disabled="!island"
      >
        <span
          ><img :src="'/art/' + id + '.svg'" alt="" />
          <Transition name="badge"
            ><i
              v-if="
                island &&
                ((id === 'life' && !island.claimed) ||
                  (id === 'grow' && ready >= 0) ||
                  (id === 'friends' && incoming))
              "
            ></i
          ></Transition>
        </span>
        {{ label }}
      </button>
    </nav>
    <div v-else-if="island" class="glass mooring">
      <img src="/art/boat.webp" alt="" />
      <div v-if="destination?.expedition">
        <strong>{{ destination.name }}</strong>
        <small v-if="souvenirFound">已收藏 · {{ souvenirs[destination.expedition][0] }}</small>
        <button v-else-if="fallback" class="pill" @click="emit('souvenir', destination.expedition)">
          搜寻纪念物
        </button>
        <small v-else>{{ souvenirs[destination.expedition][1] }}</small>
      </div>
      <div v-else-if="visiting">
        <strong>{{ destination.username }}</strong>
        <small>{{ destination.name }} · 第 {{ destination.day }} 天</small>
      </div>
      <div v-else>
        <strong>想拥有自己的小岛？</strong>
        <small>种花、攒金币，开船去看朋友</small>
      </div>
      <button v-if="visiting" class="pill host" @click="emit('open', 'host')">互动</button>
      <button v-if="destination" class="pill" @click="emit('home')" aria-label="返航回家">
        <Sailboat :size="18" />返航<span class="long-label">回家</span>
      </button>
      <button v-else class="pill" @click="emit('open', 'account')">登录 / 注册</button>
    </div>
  </div>
</template>
