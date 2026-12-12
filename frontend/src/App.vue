<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watchEffect } from 'vue'
import {
  Camera,
  ChevronRight,
  Crosshair,
  Flower2,
  Minus,
  Moon,
  PencilLine,
  Plus,
  RotateCcw,
  Settings,
  Sprout,
  Sun,
  Volume2,
  VolumeX,
  X,
} from '@lucide/vue'
import { useIsland, seeds, items } from './island.js'
import { chime, setSound } from './sound.js'

const { island, now, busy, offline, error, plots, ready, request } = useIsland()
const dock = { daily: '签到', grow: '种植', shop: '商店', bag: '背包' }
const titles = {
  daily: '每日签到',
  grow: '我的花圃',
  shop: '小岛商店',
  bag: '我的背包',
  settings: '小岛设置',
  profile: '我的小岛',
}
const canvas = ref(null)
const marker = ref(null)
const dialog = ref(null)
const panel = ref('')
const draft = ref('')
const sound = ref(false)
const reduced = ref(false)
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)')
const noMotion = ref(systemMotion.matches)
const moved = ref(false)
const loaded = ref(false)
const fallback = ref(false)
const toast = ref('')
const flash = ref(false)
const calm = computed(() => reduced.value || noMotion.value)
const isNight = computed(() => {
  const hour = new Date(now.value).getHours()
  return hour >= 19 || hour < 6
})
const hhmm = computed(() => new Date(now.value).toTimeString().slice(0, 5))
const countdown = computed(() => Math.min(...plots.value.filter(Boolean).map((p) => p.left)))
const full = computed(() => plots.value.every(Boolean))
const inBag = computed(() => panel.value === 'bag')
let scene, timer, touchStart

function resetView() {
  scene.reset()
  close()
}

function changeMotion() {
  reduced.value = !reduced.value
  localStorage.setItem('calm-island', reduced.value ? '1' : '0')
}

const motionChanged = () => {
  noMotion.value = systemMotion.matches
}

function notify(message) {
  toast.value = message
  clearTimeout(timer)
  timer = setTimeout(() => {
    toast.value = ''
  }, 2300)
}

function open(id) {
  if (!island.value && !offline.value) return
  if (offline.value) return request()
  error.value = ''
  draft.value = island.value.name
  panel.value = id
  if (!dialog.value.open) dialog.value.showModal()
  nextTick(() => dialog.value?.querySelector('.body')?.scrollTo(0, 0))
}

function close() {
  dialog.value.close()
}

async function action(type, value, message) {
  if (!(await request(type, value))) {
    if (!dialog.value.open && !offline.value && error.value) notify(error.value)
    return
  }
  if (sound.value) chime()
  if (dialog.value.open) close()
  notify(message)
}

function harvest(index) {
  action('HARVEST', String(index), '收获' + plots.value[index].name + '，金币 +' + plots.value[index].reward)
}

function garden() {
  if (ready.value >= 0 && !offline.value) harvest(ready.value)
  else open('grow')
}

async function toggleSound() {
  try {
    await setSound(!sound.value)
    sound.value = !sound.value
    if (sound.value) chime()
    notify(sound.value ? '已开启海浪声' : '已静音')
  } catch {
    notify('当前浏览器无法播放声音')
  }
}

function snapshot() {
  const save = document.createElement('a')
  save.href = scene.photo()
  save.download = (island.value?.name || '小满岛') + '.png'
  save.click()
  flash.value = true
  setTimeout(() => {
    flash.value = false
  }, 230)
  notify('已生成小岛照片')
}

function keyCamera(e) {
  if (!scene) return
  const actions = {
    ArrowLeft: () => scene.rotate(-0.32),
    ArrowRight: () => scene.rotate(0.32),
    '+': () => scene.zoom(1.18),
    '-': () => scene.zoom(0.85),
    Home: () => scene.reset(),
  }
  if (actions[e.key]) {
    e.preventDefault()
    actions[e.key]()
  }
}

function placeMarker(point, changed) {
  marker.value.style.transform = 'translate3d(' + Math.round(point.x) + 'px,' + Math.round(point.y) + 'px,0)'
  moved.value = changed
}

onMounted(async () => {
  systemMotion.addEventListener('change', motionChanged)
  try {
    reduced.value = localStorage.getItem('calm-island') === '1'
    const { createScene } = await import('./world/scene.js')
    scene = createScene(canvas.value, {
      reduced: () => calm.value,
      onMove: placeMarker,
      onGarden: garden,
      onCat: () => notify('喵～ 今天也要记得来看看我'),
    })
    loaded.value = true
  } catch (e) {
    console.warn('使用静态小岛视图', e)
    fallback.value = true
  }
})
watchEffect(() => {
  if (loaded.value && island.value) scene.sync(island.value, now.value, isNight.value)
})
onUnmounted(() => {
  scene?.dispose()
  systemMotion.removeEventListener('change', motionChanged)
  clearTimeout(timer)
})
</script>

<template>
  <main :class="{ calm, night: isNight }">
    <canvas
      v-show="!fallback"
      ref="canvas"
      :class="{ loaded }"
      tabindex="0"
      aria-label="小岛全景，左右方向键旋转，加减键缩放，Home 键复位"
      @keydown="keyCamera"
    />
    <div v-if="fallback" class="still" role="img" aria-label="小岛静态全景"></div>
    <div v-if="!loaded && !fallback" class="launch"><img src="/art/cat.svg" alt="" />正在登岛…</div>
    <div v-if="fallback" class="preview-note">静态预览 · 请开启硬件加速查看 3D 小岛</div>
    <div v-if="flash" class="flash"></div>

    <header>
      <button class="glass profile" aria-label="我的小岛，修改岛名" @click="open('profile')">
        <img src="/art/cat.svg" alt="" />
        <span
          ><strong>{{ island?.name || '小满岛' }} <PencilLine :size="15" /></strong
          ><small>登岛第 {{ island?.day || 1 }} 天</small></span
        >
      </button>
      <div class="glass weather">
        <Moon v-if="isNight" :size="21" color="#6173bb" fill="#9faefe" />
        <Sun v-else :size="23" color="#e79114" fill="#ffc640" :stroke-width="2.4" />
        {{ isNight ? '晴夜' : '晴朗' }} <i></i> {{ hhmm }}
      </div>
      <div class="tools">
        <button
          class="glass balance"
          :aria-label="'金币 ' + (island?.coins ?? 0) + '，查看签到奖励'"
          @click="open('daily')"
        >
          <img src="/art/coin.svg" alt="" />
          <b :key="island?.coins">{{ island?.coins ?? '…' }}</b>
          <Plus :size="17" :stroke-width="3" />
        </button>
        <button
          class="glass round"
          :aria-label="sound ? '静音' : '开启海浪声'"
          :title="sound ? '静音' : '开启海浪声'"
          @click="toggleSound"
        >
          <Volume2 v-if="sound" /><VolumeX v-else />
        </button>
        <button class="glass round" aria-label="设置" title="设置" @click="open('settings')"><Settings /></button>
      </div>
    </header>

    <div ref="marker" class="pin" v-show="loaded && island && !moved">
      <button @click="garden" :aria-label="ready >= 0 ? '收获鲜花' : '打开花圃'" :disabled="busy">
        <span :class="{ ripe: ready >= 0 }">
          <template v-if="ready >= 0"><Flower2 :size="19" />收获</template>
          <template v-else-if="Number.isFinite(countdown)"><Sprout :size="18" />{{ countdown }} 秒</template>
          <template v-else><Sprout :size="24" fill="#a6e557" /></template>
        </span>
      </button>
    </div>

    <aside v-if="loaded" aria-label="视角">
      <button v-if="moved" class="glass round" title="恢复视角" aria-label="恢复视角" @click="scene.reset()">
        <Crosshair />
      </button>
      <button class="glass round" title="拍张照片" aria-label="拍张照片" @click="snapshot"><Camera /></button>
      <div class="glass zoom">
        <button aria-label="放大" title="放大" @click="scene.zoom(1.2)"><Plus /></button>
        <i></i>
        <button aria-label="缩小" title="缩小" @click="scene.zoom(1 / 1.2)"><Minus /></button>
      </div>
    </aside>
    <div class="bottom">
      <Transition name="notify">
        <button v-if="offline" class="glass notice" @click="request()" :disabled="busy">
          <RotateCcw :size="17" /> {{ busy ? '连接中…' : '连接中断，点此重试' }}
        </button>
        <div v-else-if="toast" :key="toast" class="glass notice" role="status">{{ toast }}</div>
      </Transition>
      <nav class="glass dock" aria-label="小岛活动">
        <button v-for="(label, id) in dock" :key="id" @click="open(id)" :disabled="!island">
          <span
            ><img :src="'/art/' + id + '.svg'" alt="" />
            <i v-if="island && ((id === 'daily' && !island.claimed) || (id === 'grow' && ready >= 0))"></i>
          </span>
          {{ label }}
        </button>
      </nav>
    </div>
    <dialog ref="dialog" aria-labelledby="sheet-title" @click.self="close">
      <section v-if="panel && island">
        <div
          class="title"
          @touchstart="touchStart = $event.touches[0].clientY"
          @touchend="$event.changedTouches[0].clientY - touchStart > 55 && close()"
        >
          <h2 id="sheet-title">{{ titles[panel] }}</h2>
          <button class="round" aria-label="关闭" @click="close"><X :size="20" /></button>
        </div>
        <div class="body">
          <template v-if="panel === 'daily'">
            <div class="reward">
              <img src="/art/coin.svg" alt="" />
              <strong>{{ island.claimed ? '今日已领取 30 金币' : '30 金币' }}</strong>
              <p>每天来岛上领一次，零点刷新。</p>
            </div>
            <button v-if="island.claimed" class="primary" @click="open('grow')">去种花赚金币</button>
            <button
              v-else
              class="primary"
              :disabled="busy"
              @click="action('CHECK_IN', null, '签到成功，金币 +30')"
            >
              领取金币
            </button>
          </template>
          <template v-else-if="panel === 'grow'">
            <div class="plots">
              <div v-for="(p, i) in plots" :key="i">
                <template v-if="p">
                  <img :src="'/art/' + p.kind + '.webp'" :alt="p.name" />
                  <span v-if="p.left">{{ p.left }} 秒</span>
                  <button v-else class="pill" :disabled="busy" @click="harvest(i)">收获</button>
                </template>
                <template v-else><Sprout :size="28" /><small>空花圃</small></template>
              </div>
            </div>
            <p>{{ full ? '花圃满了，收获后可以继续种。' : '选一颗种子，免费种进空花圃。' }}</p>
            <div class="rows">
              <div v-for="(seed, id) in seeds" :key="id">
                <img :src="'/art/' + id + '.webp'" alt="" />
                <span
                  >{{ seed.name }}<small>{{ seed.seconds }} 秒开花 · +{{ seed.reward }} 金币</small></span
                >
                <button
                  class="pill"
                  :disabled="busy || full"
                  @click="action('PLANT', id, seed.name + '已种下，' + seed.seconds + ' 秒后开花')"
                >
                  种下
                </button>
              </div>
            </div>
          </template>
          <template v-else-if="panel === 'shop' || inBag">
            <div v-if="inBag && !island.owned.length" class="reward">
              <img src="/art/bag.svg" alt="" />
              <strong>背包还是空的</strong>
              <p>去商店挑一件喜欢的装饰吧。</p>
              <button class="primary" @click="open('shop')">逛逛商店</button>
            </div>
            <template v-else>
              <p class="between">
                {{ inBag ? '收起的装饰随时可以放回。' : '买下后自动摆在岛上。'
                }}<b><img src="/art/coin.svg" alt="金币" />{{ island.coins }}</b>
              </p>
              <div class="catalog">
                <template v-for="(item, id) in items" :key="id">
                  <div v-if="!inBag || island.owned.includes(id)">
                    <img :src="'/art/' + id + '.webp'" alt="" />
                    <strong>{{ item.name }}</strong>
                    <button
                      v-if="island.owned.includes(id)"
                      class="pill"
                      :disabled="busy"
                      @click="action('TOGGLE', id, (island.placed.includes(id) ? '已收起' : '已摆放') + item.name)"
                    >
                      {{ island.placed.includes(id) ? '收起' : '摆放' }}
                    </button>
                    <button
                      v-else
                      :disabled="busy || island.coins < item.price"
                      class="pill"
                      @click="action('BUY', id, item.name + '已摆好')"
                    >
                      <img src="/art/coin.svg" alt="金币" />{{ item.price }} · 购买
                    </button>
                  </div>
                </template>
              </div>
              <p
                v-if="
                  panel === 'shop' &&
                  Object.entries(items).some(
                    ([id, item]) => !island.owned.includes(id) && island.coins < item.price,
                  )
                "
              >
                签到或收获鲜花可以赚金币。
              </p>
            </template>
          </template>
          <form v-else-if="panel === 'profile'" @submit.prevent="action('RENAME', draft.trim(), '岛名已保存')">
            <div class="stats">
              <img src="/art/cat.svg" alt="" /><span
                >登岛第 {{ island.day }} 天<small
                  >收获 {{ island.harvests }} 朵花 · 拥有 {{ island.owned.length }} 件装饰</small
                ></span
              >
            </div>
            <label
              >岛名<input
                v-model="draft"
                placeholder="给小岛起个名字"
                :aria-invalid="[...draft.trim()].length > 10"
                required
            /></label>
            <p v-if="[...draft.trim()].length > 10" class="error">岛名最多 10 个字</p>
            <p>进度与当前浏览器绑定。清除网站数据会失去存档入口。</p>
            <button
              class="primary"
              :disabled="busy || !draft.trim() || [...draft.trim()].length > 10 || draft.trim() === island.name"
            >
              保存岛名
            </button>
          </form>
          <template v-else-if="panel === 'settings'">
            <div class="rows settings">
              <button @click="open('profile')">修改岛名<ChevronRight :size="19" /></button>
              <button role="switch" :aria-checked="sound" @click="toggleSound">海浪和提示音<i></i></button>
              <button role="switch" :disabled="noMotion" :aria-checked="calm" @click="changeMotion">
                减少动态效果{{ noMotion ? '（跟随系统）' : '' }}<i></i>
              </button>
              <button v-if="loaded" @click="resetView">
                恢复初始视角<RotateCcw :size="19" />
              </button>
            </div>
            <p v-if="loaded">左右拖动旋转小岛，双指捏合或点加减键缩放。点相机可以保存一张没有按钮的照片。</p>
            <p v-else>当前使用静态预览。开启浏览器硬件加速后刷新，可查看 3D 装饰和动效。</p>
            <p>小岛随当地时间切换昼夜，签到按北京时间更新。</p>
          </template>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <button v-if="offline" class="primary" :disabled="busy" @click="request()">重新连接</button>
        </div>
      </section>
    </dialog>
  </main>
</template>
