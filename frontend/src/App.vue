<script setup>
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import {
  ChevronLeft,
  X,
  Camera,
  ScanSearch,
  Map as MapIcon,
  Heart,
  Sparkles,
  Flower2,
  Fish,
  Hand,
  Crosshair,
  Maximize,
  Minimize,
  Plus,
  Minus,
} from '@lucide/vue'
import { useWork } from './kitchen/useWork.js'
import { useIsland } from './island/useIsland.js'
import { useSheet } from './shell/useSheet.js'
import { usePreferences } from './shell/usePreferences.js'
import { useFeedback } from './shell/useFeedback.js'
import { useWeather } from './weather/useWeather.js'
import { useVoyage } from './social/useVoyage.js'
import { useDecor } from './decor/useDecor.js'
import { useGarden } from './garden/useGarden.js'
import { useScene } from './world/useScene.js'
import { useEncounters } from './world/useEncounters.js'
import { flyCoin } from './shell/flyCoin.js'
import { chime } from './shell/sound.js'
import { useTrip } from './life/useTrip.js'
import DiningPanel from './restaurant/DiningPanel.vue'
import { useRestaurant } from './restaurant/useRestaurant.js'
import { useKitchen } from './kitchen/useKitchen.js'
import { isWorking } from './kitchen/pantry.js'
import TableHands from './restaurant/TableHands.vue'
import KitchenDock from './kitchen/KitchenDock.vue'
import PantryPanel from './kitchen/PantryPanel.vue'
import { useHome } from './home/useHome.js'
import HousePanel from './home/HousePanel.vue'
import CloseUp from './home/CloseUp.vue'
import CatWardrobe from './life/CatWardrobe.vue'
import AquariumPanel from './life/AquariumPanel.vue'
import { titles, lifePages } from './shell/pages.js'
import { souvenirs } from './life/catalog.js'
import IslandDock from './shell/IslandDock.vue'
import IslandHeader from './shell/IslandHeader.vue'
import { portraitIcon } from './social/appearances.js'
import TravelPanel from './avatar/TravelPanel.vue'
import { useMusic } from './music/useMusic.js'
import MusicPanel from './music/MusicPanel.vue'
import IslandFocus from './album/IslandFocus.vue'
import SettingsPanel from './shell/SettingsPanel.vue'
import GuidePanel from './shell/GuidePanel.vue'
import ProfilePanel from './account/ProfilePanel.vue'
import AccountForm from './account/AccountForm.vue'
import WeatherPanel from './weather/WeatherPanel.vue'
import SailingPanel from './social/SailingPanel.vue'
import VisitPanel from './social/VisitPanel.vue'
import LifePanel from './life/LifePanel.vue'
import ArrangePanel from './decor/ArrangePanel.vue'
import InventoryPanel from './decor/InventoryPanel.vue'
import EditorBar from './decor/EditorBar.vue'
import GardenPanel from './garden/GardenPanel.vue'
import RewardPanel from './wallet/RewardPanel.vue'
import WalletPanel from './wallet/WalletPanel.vue'

const store = useIsland()
const { hint, onWork, onInstruction } = useWork(store)
const immersive = ref(false)
const {
  island,
  now,
  busy,
  offline,
  error,
  username,
  identityChange,
  friends,
  friendsLoaded,
  friendsUnavailable,
  readFriends,
  account,
  request,
  life,
  readPage,
} = store
const fishReady = computed(() => island.value?.life?.biteAt && island.value.life.biteAt <= now.value)
const destination = ref(null)
const mode = ref('')
const replay = shallowRef(null)
const current = computed(() => destination.value || island.value)
const own = computed(() => !!username.value && !destination.value)
const legacy = computed(() => !username.value && island.value?.revision > 0 && !island.value.trial)
const accountLabel = computed(() => username.value || '登录 / 注册')
// WebKit 会在弹层关闭时给触摸进入的小屋恢复键盘焦点。只在键盘导航时画全屏焦点框。
const pointerControls = ref(false)
const coins = ref(null)

const header = ref(null)
const { toast, toastLink, bubble, promotion, say, notify, clearFeedback } = useFeedback(island, username, own)
const music = useMusic(store.musicApi, store.musicSession)
const { sound, noMotion, calm, changeMotion, toggleSound } = usePreferences(notify, store, music)
const audible = computed(() => sound.value || music.playing)
const soundLabel = computed(() => {
  if (audible.value) return '静音'
  return music.track?.version ? '播放背景音乐' : '开启自然声'
})

function toggleAudio() {
  if (music.playing || (!sound.value && music.track?.version)) music.toggle()
  if (sound.value || !music.track?.version) toggleSound()
}
const {
  dialog,
  panel,
  instance,
  parent,
  backward,
  show,
  close,
  startDrag,
  moveDrag,
  endDrag,
  resetPosition,
  moveByKey,
} = useSheet(calm)
const { previewSky, preview, weatherNow, climate, isNight, sceneNight, hhmm } = useWeather(now, sound, close)

const {
  scene,
  canvas,
  marker,
  lootPin,
  fishPin,
  moved,
  editing,
  loaded,
  fallback,
  flash,
  snapshot,
  keyCamera,
} = useScene({
  replay,
  island,
  current,
  own,
  now,
  sceneNight,
  climate,
  calm,
  error,
  bubble,
  notify,
  onWork,
  onInstruction,
  onTalk: (...args) => handleScene(...args),
  onGarden: (...args) => garden(...args),
  onPick: (...args) => pickApple(...args),
})
watch([scene, panel], ([world, id]) => world?.backdrop(['wardrobe', 'aquarium', 'avatar'].includes(id)))
const { plots, chosenPlot, ready, flowerReady, pickApple, garden, plant, harvest } = useGarden(store, {
  current,
  destination,
  sound,
  dialog,
  open,
  notify,
  say,
  close,
  legacy,
  effect(part, type, point) {
    const world = scene.value
    if (!world) return
    const apple = type === 'PICK_APPLE'
    if (apple) point = world.dropApple(Number(part.slice(5))) ?? point
    else {
      if (type === 'PLANT') world.lookAtPart(part)
      world.burst(part, type === 'PLANT' ? 'seed' : 'reward')
      if (type === 'HARVEST' && part.startsWith('bed:')) world.catReact('harvest')
    }
    if (!calm.value && type !== 'PLANT') {
      flyCoin(point || { x: innerWidth / 2, y: innerHeight * 0.44 }, header.value?.balance, coins.value)
    }
  },
})
const home = useHome(store, {
  scene,
  canvas,
  dialog,
  mode,
  plots,
  notify,
  open,
  close,
  destination,
  own,
  clearFeedback,
  sound,
  legacy,
  pickApple,
  harvest,
  fallback,
  runLife,
})
const { indoor, task, heart, showSave, floor } = home
const kitchen = useKitchen(store, {
  outdoor: (recipe) => dining.outdoor(recipe),
  scene,
  home,
  close,
  open,
  clearFeedback,
  notify,
  destination,
  runLife,
  calm,
  legacy,
  editing,
  mode,
})
const { inCart, transit, eating } = kitchen
// 进入沉浸观察会移除原按钮，让键盘留在当前画布，Esc 可随时恢复界面。
watch(immersive, (active) => {
  if (active) nextTick(() => canvas.value?.focus({ preventScroll: true }))
})
watch(
  [inCart, indoor],
  () => {
    immersive.value = false
    hint.value = ''
  },
  { flush: 'sync' }
)
const dining = useRestaurant(store, {
  scene,
  open,
  close,
  notify,
  say,
  sound,
  home,
  destination,
  inCart,
  exit: kitchen.exit,
})
function look(id) {
  if (id==='food'|| id.startsWith('guest:')) {
    if(inCart.value)kitchen.exit()
    if(indoor.value)home.leave()
  }
  if (id === 'diner') {
    scene.value?.focusArea('food')
    return open('diner')
  }
  if (id === 'foodBench' || id.startsWith('guest:')) {
    close()
    if(id === 'foodBench') dining.rest(id,0)
    if (!scene.value?.lookAtPart(id)) scene.value?.focusArea('food')
    return
  }
  if (!destination.value && (id === 'foodCart' || (['watch', 'cat'].includes(id) && isWorking(island.value))))
    return kitchen.enter()
  home.observe(id)
}
const { startEdit, finishEdit, useItem, pickLoot, gullAway } = useDecor(store, {
  scene,
  editing,
  own,
  sound,
  loaded,
  dialog,
  close,
  say,
  notify,
  action,
})
const {
  visiting,
  company,
  people,
  greet,
  give,
  sailing,
  incoming,
  clearFriendNotice,
  friendNotice,
  manageFriend,
  depart,
  sailHome,
  crossSea,
  souvenirFound,
  cancelPassage,
} = useVoyage(store, {
  replay,
  own,
  destination,
  scene,
  calm,
  sound,
  panel,
  dialog,
  close,
  previewSky,
  notify,
  loaded,
  beforeSail() {
    home.leave()
    clearFeedback()
    coins.value.replaceChildren()
  },
})
const trip = useTrip(store, { scene, destination, crossSea, sailHome, sound, notify, say })
// 室内、本人小岛和访客岛有各自的操作范围。点击自然景物优先给画面反馈。
function handleScene(part, point) {
  if (mode.value || !current.value || transit.value) return
  if (part === 'cart' || part.startsWith('cart:')) return kitchen.interact(part, point)
  if (indoor.value && part === 'room:table') {
    home.observe('table', true)
    return open('recipe')
  }
  if (indoor.value) {
    if (part.startsWith('room:')) return home.interact(part.slice(5))
    return
  }
  if (dining.interact(part,point)) return
  if (part === 'blocked') return notify('这边走不通，给小猫留一条路吧')
  if (part === 'ball' || part === 'umbrella') return scene.value?.playBeach(part)
  if (part.startsWith('bed:')) return garden(island.value.plots.length + Number(part.slice(4)), point)
  if (visiting.value && part === 'area:garden') return open('host', destination.value.plots.length)
  if (!destination.value) {
    if (part === 'house' || part === 'attic') return open('enter')
    if (part === 'cat') return home.pet(point)
    if (part === 'windmill') return open('weather')
    if (part === 'tent') return open('rest', 'tent')
    if (part === 'balloons' && own.value) {
      if (dining.shift.value || scene.value?.patioBusy()) return notify('小猫忙完就能布置了')
      return startEdit(part)
    }
    if (part === 'towel') {
      if (isWorking(island.value) || dining.shift.value) return notify('等小猫忙完再来午睡吧')
      if (!scene.value?.catReact('towel')) return notify('给小猫留一条去沙滩垫的路吧')
      return
    }
    if (part === 'butterfly') scene.value?.catReact('chase')
    if (part === 'area:garden') return open('grow', island.value.plots.length)
    if (['grass', 'sand', 'soil', 'cloud', 'rock', 'path', 'sea', 'smoke', 'bush'].includes(part)) return
  }
  return talk(part, point)
}

async function upgrade() {
  if (await runLife('UPGRADE')) {
    close()
    const level = island.value.life.houseLevel
    if (indoor.value) {
      const furniture = { 2: 'stove', 3: 'scope', 4: 'radio', 5: 'greenhouse' }
      home.observe(furniture[level], true)
    } else {
      scene.value?.lookAtPart('house')
      scene.value?.burst('house')
    }
    notify('已升级为' + island.value.rules.houses[level].name)
  }
}

const talk = useEncounters({
  readPage,
  island,
  now,
  own,
  scene,
  current,
  destination,
  preview,
  visiting,
  people,
  incoming,
  gullAway,
  isNight,
  climate,
  open,
  say,
  runLife,
  findSouvenir,
  approach: trip.approach,
  fishAtPier,
  sailHome,
  pickLoot,
})

async function picture() {
  if (dialog.value.open) {
    close()
    // 先把新上岛的朋友放到码头，再截取合影。
    await nextTick()
    await new Promise(requestAnimationFrame)
  }
  if (!loaded.value) return notify('开启 3D 画面后就能拍照')
  snapshot()
}
async function findSouvenir(id) {
  if (busy.value || destination.value?.expedition !== id) return
  if (souvenirFound.value) return notify('已收藏 · ' + souvenirs[id][0])
  const coinsBefore = island.value.coins
  if (!(await life('SOUVENIR', id))) return notify(error.value)
  if (sound.value) chime()
  notify('找到' + souvenirs[id][0] + ' · 金币 +' + (island.value.coins - coinsBefore))
}

async function runLife(type, value = '') {
  if (busy.value || destination.value || legacy.value) return false
  if (
    !own.value &&
    ![
      'PET',
      'SOUP',
      'COOK',
      'SERVE',
      'STORE',
      'EAT',
      'UPGRADE',
      'CAT_LOOK',
      'CAT_PIN',
      'CAT_APPLY',
      'CAT_UNPIN',
      'VOYAGE',
      'RESUME',
      'FISH_FEED',
      'TANK_PLACE',
      'TANK',
      'UNTANK',
    ].includes(type)
  )
    return false
  const before = island.value
  if (type === 'RESUME') {
    if (value !== before.life.voyage?.run?.route) return false
    trip.depart()
    return true
  }
  if (!(await life(type, value))) {
    if (error.value && !dialog.value.open) notify(error.value)
    return false
  }
  if (sound.value) chime()
  const after = island.value
  if (type === 'CAT_LOOK' && panel.value === 'wardrobe') {
    close()
    scene.value?.lookAtPart('cat')
    notify(own.value ? '已保存小猫外观' : '已应用到试玩小岛')
  }
  if (type === 'HOUSE') {
    if (indoor.value) home.leave()
    else {
      close()
      scene.value?.lookAtPart('house')
      scene.value?.burst('house')
    }
    notify('已换成' + after.rules.houses[after.life.house].name)
  }
  if (type === 'CAST' && loaded.value) {
    close()
    notify('已抛竿，等浮漂动了再收竿')
  }
  if (type === 'VOYAGE') {
    const wood = after.life.wood - before.life.wood
    const shells = after.life.shells - before.life.shells
    const gems = after.collection.diamond - before.collection.diamond
    const xp = after.xp - before.xp
    trip.depart(
      xp ? '经验 +' + xp + ' · 木材 +' + wood + ' · 贝壳 +' + shells + (gems ? ' · 钻石 +' + gems : '') : '',
    )
  }
  if (type === 'TANK_PLACE' && indoor.value) {
    await nextTick()
    home.observe('aquarium', true)
  }
  if (type === 'FISH_FEED' && indoor.value) {
    home.react('feed:' + value)
  }
  if (type === 'RESET_LAYOUT') {
    close()
    notify('已恢复初始布局，可撤销')
  }
  if (type === 'UNDO_LAYOUT') {
    close()
    notify('已撤销上次调整')
  }
  return true
}

async function fishAtPier() {
  if (!fishReady.value) return open('fishing')
  if (await runLife('REEL')) {
    open('fishing')
  }
}
watch(fishReady, (yes, old) => {
  if (yes && !old && own.value && !dialog.value?.open) notify('浮漂动了，点码头收竿')
})

function resetView() {
  scene.value.reset()
  close()
}

function exitFocus() {
  if (!mode.value) return
  mode.value = ''
  replay.value = null
  clearFeedback()
  scene.value?.focus('')
  nextTick(() => canvas.value?.focus({ preventScroll: true }))
}

const giftFirst = ref(false)
const visitPlot = ref(null)
const editTab = ref('home')
function crossBridge(id) {
  close()
  if (!scene.value?.travel(id)) notify('这边走不通，给小猫留一条路吧')
}

function open(id, plot = null) {
  if (dining.shift.value && ['edit','explore','friends','cookTrip','enter','wardrobe'].includes(id)) id='diner'
  if (id === 'wardrobe') giftFirst.value = plot === 'tree'
  if (!island.value && !offline.value) return
  if (offline.value) return request()
  if (legacy.value && !['account', 'settings', 'guide', 'weather', 'rest', 'lens'].includes(id))
    id = 'account'
  if (id === 'cart' || (id === 'pet' && isWorking(island.value))) return kitchen.enter()
  if (id === 'cookTrip') return kitchen.walk('food')
  if (inCart.value && ['edit', 'explore', 'friends'].includes(id)) kitchen.exit()
  if (id === 'kitchen' && indoor.value && island.value?.life.houseLevel >= 2) home.observe('stove', true)
  if (id === 'aquarium') {
    clearFeedback()
    if (indoor.value) home.observe('aquarium', true)
  }
  if (id === 'enter') return home.enter()
  if (id === 'outside') return home.leave()
  if (id === 'pet') return home.pet()
  if (id === 'startGuide') return home.guide(true)
  if (
    indoor.value &&
    ['grow', 'edit', 'friends', 'explore', 'fishing', 'trees', 'weather', 'life'].includes(id)
  )
    home.leave()
  if (id === 'rest' || (id === 'album' && own.value)) {
    if (!loaded.value) return notify('开启 3D 画面后就能使用')
    if (id === 'album') previewSky(null)
    close()
    clearFeedback()
    mode.value = id
    scene.value.focus(id, plot)
    return
  }
  bubble.value = null
  if (
    !own.value &&
    !(['host', 'lens'].includes(id) && visiting.value) &&
    !(id === 'music' && username.value) &&
    !(
      !destination.value &&
      [
        'diner','patio','receipt',
        'pantry',
        'recipe',
        'shots',
        'grow',
        'room',
        'upgrade',
        'kitchen',
        'lens',
        'wardrobe',
        'explore',
        'aquarium',
      ].includes(id)
    ) &&
    !['account', 'guide', 'settings', 'weather'].includes(id)
  )
    id = destination.value ? 'guide' : 'account'
  clearFriendNotice()
  if (id === 'friends') readFriends()
  if (id === 'grow') chosenPlot.value = plot
  if (id === 'host') visitPlot.value = plot
  if (id === 'edit') editTab.value = ['food', 'saved'].includes(plot) ? plot : 'home'

  show(id, own.value && id !== 'scope')
}

function changeIsland(message) {
  kitchen.exit()
  exitFocus()
  home.reset()
  cancelPassage()
  clearFeedback()
  previewSky(null)
  if (editing.value) scene.value?.edit(null)
  destination.value = null
  panel.value = ''
  scene.value?.reset(true)
  coins.value?.replaceChildren()
  notify(message)
}

// 好友送到的礼物来自服务器到访记录，避免每次轮询都触发跳跃。
watch(
  () => island.value?.traces,
  (next, old) => {
    if (!own.value || !old || !next) return
    const gift = next.some(
      (item) =>
        ['FISH', 'FLOWER', 'SHELL', 'FEED'].includes(item.type) &&
        !old.some((row) => row.type === item.type && row.visitor === item.visitor && row.date === item.date),
    )
    if (gift) scene.value?.catReact('gift')
  },
)

watch(identityChange, () => {
  changeIsland(username.value ? '已切换到 ' + username.value + ' 的小岛' : '已回到游客小岛')
})

async function switchAccount(method, credentials) {
  if (!(await account(method, credentials))) return
  changeIsland(method === 'logout' ? '已退出登录，回到游客小岛' : '欢迎登岛，' + username.value)
}

async function action(type, value, message, stay = false, extras) {
  const origin = panel.value
  const before = island.value
  if (!(await request(type, value, extras))) {
    if (!dialog.value.open && !offline.value && error.value) notify(error.value)
    return
  }
  if (sound.value) chime()
  if (type === 'BUY' && !stay) scene.value?.catReact('curious')
  if (dialog.value.open && (stay || panel.value !== origin)) return
  if (dialog.value.open) close()
  notify(typeof message === 'function' ? message(before, island.value) : message)
}
</script>

<template>
  <main
    :class="{
      calm,
      night: isNight,
      touring: !own,
      cruising: !!destination?.expedition,
      crossing: !!sailing,
      arranging: !!editing,
      focused: !!mode,
      indoor,
      cooking: inCart,
      immersive,
      handling: !!hint,
    }"
    :inert="!!sailing"
    @pointerdown.capture="pointerControls = true"
    @keydown.capture="pointerControls = false"
    @keydown="!immersive && home.keyRoom($event)"
    @keydown.esc="!dialog?.open && (immersive ? (immersive = false) : inCart && kitchen.exit())"
  >
    <canvas
      v-show="!fallback"
      :inert="!!mode || !!transit"
      ref="canvas"
      :class="{ loaded, 'pointer-controls': pointerControls }"
      tabindex="0"
      :aria-label="
        (inCart ? '餐车厨房' : indoor ? '小屋内景' : '小岛全景') +
        '，方向键旋转，Shift 加方向键平移，加减键缩放，Home 键复位'
      "
      @keydown="keyCamera"
    />
    <div v-if="fallback" class="still" role="img" aria-label="小岛静态全景"></div>
    <Transition name="fade"
      ><div v-if="!loaded && !fallback" class="launch">
        <img src="/art/cat.svg" alt="" />正在登岛…
      </div></Transition
    >
    <div v-if="fallback" class="preview-note">静态预览 · 请开启硬件加速查看 3D 小岛</div>
    <div v-if="sailing" class="passage">
      <div>
        <img src="/art/boat.webp" alt="" /><strong>{{ sailing }}</strong>
      </div>
    </div>
    <div v-if="flash" class="flash"></div>

    <div ref="coins" class="flying-coins" aria-hidden="true"></div>
    <Transition name="speech">
      <div
        v-if="bubble"
        :key="bubble.text"
        role="status"
        class="speech"
        :style="{ left: bubble.x + 'px', top: bubble.y + 'px', '--offset': bubble.offset + 'px' }"
      >
        {{ bubble.text }}
      </div>
    </Transition>

    <div
      v-if="heart && !indoor && !calm"
      :key="heart.id"
      :style="{ left: heart.x + 'px', top: heart.y + 'px' }"
      aria-hidden="true"
      class="heart-wisp"
    >
      <Heart fill="currentColor" :size="33" />
    </div>
    <IslandHeader
      v-show="!inCart && !transit"
      :indoor="indoor"
      :floor="floor"
      @floor="home.moveTo"
      ref="header"
      :key="username || ''"
      :own="own"
      :current="current"
      :destination="destination"
      :visiting="visiting"
      :island="island"
      :sound="audible"
      :sound-label="soundLabel"
      :climate="climate"
      :scene-night="sceneNight"
      :preview="preview"
      :hhmm="hhmm"
      @open="open"
      @stop-preview="previewSky(null)"
      @sound="toggleAudio"
    />
    <Transition name="notify">
      <div v-if="promotion && own" class="glass promotion" role="status">
        <Sparkles :size="18" />{{ promotion }}
      </div>
    </Transition>

    <div
      ref="marker"
      class="pin"
      v-show="loaded && !destination && !indoor && !inCart && !transit && !moved && flowerReady >= 0"
    >
      <button @click="harvest(flowerReady)" aria-label="收获鲜花" :disabled="busy">
        <span class="ripe"><Flower2 :size="19" />收获</span>
      </button>
    </div>

    <div
      ref="fishPin"
      hidden
      class="pin fish-pin"
      v-show="own && !indoor && !inCart && !transit && !moved && island?.life.biteAt"
    >
      <button :disabled="busy || !fishReady" @click="fishAtPier">
        <span><Fish :size="18" />{{ fishReady ? '收竿' : '等鱼' }}</span>
      </button>
    </div>
    <div ref="lootPin" hidden class="pin loot-pin" v-show="own && !indoor && !inCart && !transit && !moved">
      <button @click="pickLoot()" :disabled="busy" aria-label="拾取海鸥掉落物">
        <Sparkles :size="19" fill="#ffd342" />
      </button>
    </div>

    <button
      v-if="immersive"
      class="glass round resume-ui"
      aria-label="显示界面"
      title="显示界面"
      @click="immersive = false"
    >
      <Minimize />
    </button>
    <aside v-if="loaded && !immersive" aria-label="视角">
      <Transition name="notify">
        <button
          v-if="company && !indoor && !inCart && !transit"
          class="glass round"
          @click="greet"
          aria-label="挥挥手"
          title="挥挥手"
        >
          <Hand />
        </button> </Transition
      ><Transition name="notify"
        ><button
          v-if="moved"
          class="glass round"
          title="恢复视角"
          aria-label="恢复视角"
          @click="scene.reset()"
        >
          <Crosshair />
        </button> </Transition
      ><button
        v-if="!transit && (!destination || visiting)"
        class="glass round lens-button"
        :title="inCart || indoor ? '拉近看看' : '群岛地图 · 拉近看看'"
        aria-label="拉近看看"
        @click="open(inCart ? 'shots' : 'lens')"
      >
        <ScanSearch v-if="inCart || indoor" /><MapIcon v-else />
      </button>
      <button
        v-if="inCart || indoor"
        class="glass round immersive-button"
        title="沉浸观察"
        aria-label="沉浸观察"
        @click="immersive = true"
      >
        <Maximize />
      </button>
      <button class="glass round" title="拍张照片" aria-label="拍张照片" @click="snapshot">
        <Camera />
      </button>
      <div class="glass zoom">
        <button aria-label="放大" title="放大" @click="scene.zoom(1.4)"><Plus /></button>
        <i></i>
        <button aria-label="缩小" title="缩小" @click="scene.zoom(1 / 1.4)"><Minus /></button>
      </div>
    </aside>

    <Transition name="notify">
      <EditorBar
        v-if="editing"
        :editing="editing"
        :island="island"
        :busy="busy"
        :error="error"
        @cancel="scene.edit(null)"
        @rotate="scene.rotateItem($event)"
        @arrange="scene.makeRoom()"
        @focus-area="scene.focusArea($event)"
        @save="finishEdit"
      />
    </Transition>
    <KitchenDock
      :hint="hint"
      :chosen="kitchen.selected.value"
      v-if="(inCart || transit) && island"
      :island="island"
      :clock="store.serverNow"
      :offline="offline"
      :busy="busy"
      :notice="toast"
      :eating="eating"
      :transit="transit"
      @act="kitchen.act"
      @open="open"
      @exit="kitchen.exit"
      @finish="kitchen.finish"
      @refresh="request()"
    />
    <TableHands
      v-if="own && !indoor && !inCart && !transit && !mode && !editing && !destination && dining.shift.value"
      :shift="dining.shift.value"
      :hint="hint"
      @choose="dining.help"
      @cancel="scene.focusArea('food')"
    />
    <IslandDock
      v-if="!inCart && !transit"
      :indoor="indoor"
      :task="task"
      :show-save="showSave"
      @advance="home.advance"
      @skip="home.guide(false)"
      :own="own"
      :island="island"
      :incoming="incoming"
      :ready="ready"
      :now="now"
      :destination="destination"
      :visiting="visiting"
      :souvenir-found="souvenirFound"
      :fallback="fallback"
      :offline="offline"
      :busy="busy"
      :toast="toast"
      :toast-link="toastLink"
      @choose="trip.choose"
      @land="trip.land"
      @pause="sailHome('航程已保存 · 从出海继续')"
      @refresh="request()"
      @open="open"
      @home="sailHome"
      @souvenir="findSouvenir"
    />
    <Transition name="fade">
      <IslandFocus
        v-if="mode"
        :album="mode === 'album'"
        :key="username || 'guest'"
        :read-page="readPage"
        :capture="store.capture"
        :audible="audible"
        :sound-label="soundLabel"
        @sound="toggleAudio"
        @frame="replay = $event"
        @exit="exitFocus"
        @download="snapshot"
      />
    </Transition>
    <dialog
      ref="dialog"
      aria-labelledby="sheet-title"
      @click.self="close"
      @cancel.prevent="close"
      :class="{ backward }"
    >
      <section v-if="panel && island" :key="instance">
        <div
          class="title"
          title="拖动标题栏移动，双击复位"
          @dblclick="resetPosition"
          @lostpointercapture="endDrag"
          @pointerdown="startDrag"
          @pointermove="moveDrag"
          @pointerup="endDrag"
          @pointercancel="endDrag"
        >
          <button v-if="parent" class="round back" aria-label="返回" @click="open(parent)">
            <ChevronLeft :size="21" />
          </button>
          <h2 id="sheet-title" tabindex="0" aria-description="方向键移动，Home 键复位" @keydown="moveByKey">
            <span :key="panel">{{ panel === 'lens' && !indoor ? '群岛地图' : titles[panel] }}</span>
          </h2>
          <button class="round" aria-label="关闭" @click="close"><X :size="20" /></button>
        </div>
        <Transition
          name="page"
          @before-enter="(el) => (el.inert = false)"
          @before-leave="(el) => (el.inert = true)"
        >
          <div class="body" :key="panel">
            <LifePanel
              :loaded="loaded"
              @move="startEdit"
              :read-page="readPage"
              :trial="!own"
              v-if="(own && lifePages[panel]) || panel === 'explore'"
              :incoming="incoming"
              :page="panel"
              :island="island"
              :now="now"
              :busy="busy"
              :run="runLife"
              @open="open"
            />
            <DiningPanel v-else-if="['diner','receipt','patio'].includes(panel)" :key="panel" :d="dining" :page="panel" :island="island" :now="now" :busy="busy" @open="open" @observe="look" />
            <PantryPanel
              :chosen="kitchen.selected.value"
              v-else-if="['pantry', 'recipe', 'shots'].includes(panel)"
              :key="panel"
              :page="panel"
              :island="island"
              :now="now"
              :cart="inCart"
              :busy="busy"
              :eating="eating"
              :loaded="loaded"
              @act="kitchen.act"
              @open="open"
              @focus="kitchen.focus"
            />
            <CloseUp
              v-else-if="panel === 'lens'"
              :island="current"
              :indoor="indoor"
              :floor="floor"
              :motion="scene?.motion"
              :visiting="visiting"
              @look="look"
              @walk="crossBridge"
            />
            <HousePanel
              v-else-if="['room', 'upgrade', 'kitchen'].includes(panel)"
              :island="island"
              :own="own"
              :loaded="loaded"
              :busy="busy"
              :page="panel"
              @open="open"
              @interact="home.interact"
              @cook="home.cook"
              @upgrade="upgrade"
              @choose="runLife('HOUSE', String($event))"
            />
            <AquariumPanel
              v-else-if="panel === 'aquarium'"
              :island="island"
              :run="runLife"
              :busy="busy"
              :trial="!own"
              @open="open"
            />
            <CatWardrobe
              :run="runLife"
              :gift-first="giftFirst"
              v-else-if="panel === 'wardrobe'"
              :island="island"
              :busy="busy"
              :trial="!own"
              @save="runLife('CAT_LOOK', $event)"
              @equip="useItem"
            />
            <TravelPanel
              v-else-if="panel === 'avatar' && own"
              :island="island"
              :busy="busy"
              :run="runLife"
              @open="open"
            />
            <MusicPanel v-else-if="panel === 'music' && username" :music="music" :sound="sound" />
            <VisitPanel
              v-else-if="panel === 'host' && visiting"
              :key="username + ':' + destination.username"
              :username="username"
              :destination="destination"
              :people="people"
              :island="island"
              :busy="busy"
              :now="now"
              :error="error"
              :focus-plot="visitPlot"
              :run="give"
              @wave="greet"
              @picture="picture"
            />
            <ArrangePanel
              v-else-if="panel === 'edit' && own"
              :initial-tab="editTab"
              :island="island"
              :now="now"
              :busy="busy"
              :loaded="loaded"
              :run="runLife"
              @open="open"
              @move="startEdit"
            />
            <SailingPanel
              v-else-if="panel === 'friends' && own"
              :island="island"
              :username="username"
              :friends="friends"
              :people="people"
              :busy="busy"
              :loading="!friendsLoaded && !friendsUnavailable"
              @input="clearFriendNotice"
              @visit="depart"
              @action="manageFriend"
              @open="open"
            >
              <div v-if="friendsUnavailable" class="between">
                <small>暂时没能更新好友列表</small>
                <button class="pill" @click="readFriends">重试</button>
              </div>
              <small v-else-if="error" id="friend-hint" class="error" role="alert">{{ error }}</small>
              <small v-else-if="friendNotice" id="friend-hint" role="status">{{ friendNotice }}</small>
            </SailingPanel>
            <template v-else-if="panel === 'account'">
              <template v-if="username">
                <div class="stats owner">
                  <img :src="portraitIcon(island.life.avatar, island.life.catLook)" alt="" />
                  <span
                    >{{ username }}<small>{{ island.name }} · 登岛第 {{ island.day }} 天</small></span
                  >
                </div>
                <p>账号就是你的唯一昵称，好友可以用它找到你。退出后会回到游客小岛，进度已保存。</p>
                <button class="primary" :disabled="busy" @click="switchAccount('logout')">
                  {{ busy ? '正在退出…' : '退出登录' }}
                </button>
              </template>
              <AccountForm
                v-else
                :has-progress="legacy"
                :trial="island.trial"
                :busy="busy"
                :error="error"
                @edit="error = ''"
                @submit="switchAccount"
              />
            </template>
            <WeatherPanel
              v-else-if="panel === 'weather'"
              :current="weatherNow"
              :night="isNight"
              :previewing="!!preview"
              :loaded="loaded"
              @preview="previewSky"
            />

            <GuidePanel v-else-if="panel === 'guide'" :own="own" :destination="destination" @open="open" />
            <RewardPanel
              v-else-if="panel === 'daily'"
              :island="island"
              :busy="busy"
              @open="open"
              @action="action"
            />
            <WalletPanel v-else-if="panel === 'wallet' && own" :island="island" :read-page="readPage" />
            <GardenPanel
              v-else-if="panel === 'grow'"
              :initial-plot="chosenPlot"
              :own="own"
              :run="runLife"
              :plots="plots"
              :island="island"
              :now="now"
              :busy="busy"
              @harvest="harvest"
              @plant="plant"
              @focus="open"
              @pick="pickApple"
            />
            <template v-else-if="panel === 'shop' || panel === 'bag'">
              <button v-if="panel === 'shop'" class="friends-link" @click="open('bag')">
                <img src="/art/bag.svg" width="36" height="36" alt="" /> 我的背包
                <ChevronLeft style="rotate: 180deg" :size="18" />
              </button>
              <button v-if="panel === 'bag'" class="friends-link" @click="open('pantry')">
                <img src="/art/soup.svg" width="36" height="36" alt="" /> 食材仓库
              </button>
              <InventoryPanel
                :island="island"
                :busy="busy"
                :in-bag="panel === 'bag'"
                :gull-away="gullAway"
                @item="useItem"
                @loot="pickLoot()"
                @open="open"
              />
            </template>
            <ProfilePanel
              v-else-if="panel === 'profile'"
              :island="island"
              :incoming="incoming"
              :username="username"
              :busy="busy"
              @action="action"
              @open="open"
            />
            <SettingsPanel
              v-else-if="panel === 'settings'"
              :account-label="accountLabel"
              :avatar="island.life.avatar"
              :music-status="music.status"
              :destination="destination"
              :own="own"
              :calm="calm"
              :no-motion="noMotion"
              :loaded="loaded"
              :weather-now="weatherNow"
              :sound="sound"
              @open="open"
              @motion="changeMotion"
              @sound="toggleSound"
              @reset="resetView"
            />
            <Transition name="fade">
              <p
                v-if="error && !['friends', 'host'].includes(panel) && (panel !== 'account' || username)"
                class="error operation-error"
                role="alert"
              >
                {{ error }}
              </p>
            </Transition>
            <button v-if="offline" class="primary" :disabled="busy" @click="request()">重新连接</button>
          </div>
        </Transition>
      </section>
    </dialog>
  </main>
</template>

<style>
main.immersive > :not(canvas, .resume-ui, dialog) {
  visibility: hidden;
  pointer-events: none;
}
main .resume-ui {
  position: absolute;
  right: max(12px, env(safe-area-inset-right));
  top: max(12px, env(safe-area-inset-top));
  opacity: 0.46;
  z-index: 4;
}
main .resume-ui:hover,
main .resume-ui:focus {
  opacity: 1;
}
main.handling aside > :not(.lens-button, [aria-label='恢复视角'], .immersive-button) {
  display: none;
}
@media (max-width: 610px) and (orientation: portrait) {
  main.cooking aside {
    display: flex;
    top: max(12px, env(safe-area-inset-top));
    bottom: auto;
    right: max(12px, env(safe-area-inset-right));
    flex-flow: row-reverse wrap;
    width: min(54vw, 244px);
    justify-content: flex-start;
    align-content: flex-start;
    pointer-events: none;
  }
  main.cooking aside > * {
    pointer-events: auto;
  }
  main.cooking aside .zoom {
    flex-direction: row;
  }
}
</style>
