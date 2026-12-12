<script setup>
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import {
  ChevronLeft,
  X,
  Camera,
  Armchair,
  Sparkles,
  Flower2,
  Sprout,
  Fish,
  Sailboat,
  LockKeyhole,
  Hand,
  Crosshair,
  Plus,
  Minus,
} from '@lucide/vue'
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
import { remaining } from './garden/seeds.js'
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
import TodoPanel from './todo/TodoPanel.vue'
import LifePanel from './life/LifePanel.vue'
import ArrangePanel from './decor/ArrangePanel.vue'
import InventoryPanel from './decor/InventoryPanel.vue'
import EditorBar from './decor/EditorBar.vue'
import GardenPanel from './garden/GardenPanel.vue'
import RewardPanel from './wallet/RewardPanel.vue'
import WalletPanel from './wallet/WalletPanel.vue'

const store = useIsland()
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
const accountLabel = computed(() => username.value || '登录 / 注册')
const coins = ref(null)

const header = ref(null)
const { toast, bubble, promotion, say, notify, clearFeedback } = useFeedback(island, username, own)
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
  boatPin,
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
  onTalk: (...args) => talk(...args),
  onGarden: (...args) => garden(...args),
  onPick: (...args) => pickApple(...args),
})
const { plots, chosenPlot, ready, countdown, pickApple, garden, harvest } = useGarden(store, {
  own,
  current,
  destination,
  sound,
  dialog,
  open,
  notify,
  say,
  action,
  close,
  gardenScene(index) {
    const point = scene.value?.dropApple(index)
    if (!calm.value) flyCoin(point, header.value?.balance, coins.value)
  },
})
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
    clearFeedback()
    coins.value.replaceChildren()
  },
})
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
function explore(id, summary) {
  crossSea({
    name: island.value.routes[id].name,
    expedition: id,
    placed: [],
    plots: [null, null, null],
    appleReadyAt: [],
    life: {},
    day: 1,
    summary,
  })
}

async function findSouvenir(id) {
  if (busy.value || destination.value?.expedition !== id) return
  if (souvenirFound.value) return notify('已收藏 · ' + souvenirs[id][0])
  const coinsBefore = island.value.coins
  if (!(await life('SOUVENIR', id))) return notify(error.value)
  if (sound.value) chime()
  notify('找到' + souvenirs[id][0] + ' · 金币 +' + (island.value.coins - coinsBefore))
}

async function runLife(type, value = '', extra = '') {
  if (!own.value || busy.value) return false
  const before = island.value
  if (type === 'REVISIT') {
    if (before.life.exploredOn[value] !== before.today || !before.placed.includes('boat')) return false
    explore(value, '今日已领航行奖励')
    return true
  }
  if (!(await life(type, value, extra))) {
    if (error.value && !dialog.value.open) notify(error.value)
    return false
  }
  if (sound.value) chime()
  const after = island.value
  if (type === 'CAST' && loaded.value) {
    close()
    notify('已抛竿，等浮漂动了再收竿')
  }
  if (type === 'EXPLORE') {
    const wood = after.life.wood - before.life.wood
    const shells = after.life.shells - before.life.shells
    const gems = after.collection.diamond - before.collection.diamond
    const xp = after.xp - before.xp
    explore(
      value,
      '经验 +' + xp + ' · 木材 +' + wood + ' · 贝壳 +' + shells + (gems ? ' · 钻石 +' + gems : '')
    )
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

async function runTodo(type, value, extras) {
  const ok = await request(type, value, extras)
  if (ok && type === 'COMPLETE_TODO' && sound.value) chime()
  return ok
}

function exitFocus() {
  if (!mode.value) return
  mode.value = ''
  replay.value = null
  clearFeedback()
  scene.value?.focus('')
  nextTick(() => canvas.value?.focus({ preventScroll: true }))
}

function open(id, plot = null) {
  if (id === 'rest' || (id === 'album' && own.value)) {
    if (!loaded.value) return notify('开启 3D 画面后就能使用')
    if (id === 'album') previewSky(null)
    close()
    clearFeedback()
    mode.value = id
    scene.value.focus(id)
    return
  }
  bubble.value = null
  if (!island.value && !offline.value) return
  if (offline.value) return request()
  if (
    !own.value &&
    !(id === 'host' && visiting.value) &&
    !(id === 'music' && username.value) &&
    !['account', 'guide', 'settings', 'weather'].includes(id)
  )
    id = destination.value ? 'guide' : 'account'
  clearFriendNotice()
  if (id === 'friends') readFriends()
  if (id === 'grow') chosenPlot.value = plot

  show(id)
}

function changeIsland(message) {
  exitFocus()
  cancelPassage()
  clearFeedback()
  previewSky(null)
  if (editing.value) scene.value?.edit(null)
  destination.value = null
  panel.value = ''
  scene.value?.reset()
  coins.value?.replaceChildren()
  notify(message)
}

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
      crossing: !!sailing,
      arranging: !!editing,
      focused: !!mode,
    }"
    :inert="!!sailing"
  >
    <canvas
      v-show="!fallback"
      :inert="!!mode"
      ref="canvas"
      :class="{ loaded }"
      tabindex="0"
      aria-label="小岛全景，左右方向键旋转，加减键缩放，Home 键复位"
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

    <IslandHeader
      ref="header"
      :key="username || ''"
      :own="own"
      :current="current"
      :destination="destination"
      :visiting="visiting"
      :island="island"
      :sound="audible"
      :sound-label="soundLabel"
      :account-label="accountLabel"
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

    <div ref="marker" class="pin" v-show="loaded && own && !moved">
      <button @click="garden" :aria-label="ready >= 0 ? '收获鲜花' : '打开花圃'" :disabled="busy">
        <span :class="{ ripe: ready >= 0 }">
          <template v-if="ready >= 0"><Flower2 :size="19" />收获</template>
          <template v-else-if="Number.isFinite(countdown)"
            ><Sprout :size="18" />{{ remaining(countdown) }}</template
          >
          <template v-else><Sprout :size="24" fill="#a6e557" /></template>
        </span>
      </button>
    </div>

    <div ref="fishPin" hidden class="pin fish-pin" v-show="own && !moved && island?.life.biteAt">
      <button :disabled="busy || !fishReady" @click="fishAtPier">
        <span><Fish :size="18" />{{ fishReady ? '收竿' : '等鱼' }}</span>
      </button>
    </div>
    <div ref="boatPin" hidden class="pin boat-pin" v-show="own && !moved">
      <button @click="open('friends')" aria-label="乘船拜访">
        <span
          ><LockKeyhole v-if="island && island.level < island.rules.sailingLevel" :size="16" /><Sailboat
            v-else
            :size="18"
          />出航</span
        >
      </button>
    </div>
    <div ref="lootPin" hidden class="pin loot-pin" v-show="own && !moved">
      <button @click="pickLoot()" :disabled="busy" aria-label="拾取海鸥掉落物">
        <Sparkles :size="19" fill="#ffd342" />
      </button>
    </div>

    <aside v-if="loaded" aria-label="视角">
      <Transition name="notify">
        <button v-if="company" class="glass round" @click="greet" aria-label="挥挥手" title="挥挥手">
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
        v-if="!destination"
        class="glass round rest-toggle"
        title="陪伴模式"
        aria-label="陪伴模式"
        @click="open('rest')"
      >
        <Armchair />
      </button>
      <button class="glass round" title="拍张照片" aria-label="拍张照片" @click="snapshot">
        <Camera />
      </button>
      <div class="glass zoom">
        <button aria-label="放大" title="放大" @click="scene.zoom(1.2)"><Plus /></button>
        <i></i>
        <button aria-label="缩小" title="缩小" @click="scene.zoom(1 / 1.2)"><Minus /></button>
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
        @rotate="scene.rotateItem()"
        @save="finishEdit"
      />
    </Transition>
    <IslandDock
      :own="own"
      :island="island"
      :incoming="incoming"
      :ready="ready"
      :destination="destination"
      :visiting="visiting"
      :souvenir-found="souvenirFound"
      :fallback="fallback"
      :offline="offline"
      :busy="busy"
      :toast="toast"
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
            <span :key="panel">{{ titles[panel] }}</span>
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
              v-if="own && lifePages[panel]"
              :page="panel"
              :island="island"
              :now="now"
              :busy="busy"
              :run="runLife"
              @equip="useItem"
              @open="open"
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
              :run="give"
              @wave="greet"
              @picture="picture"
            />
            <ArrangePanel
              v-else-if="panel === 'edit' && own"
              :island="island"
              :now="now"
              :busy="busy"
              :loaded="loaded"
              :run="runLife"
              @open="open"
              @move="startEdit"
            />
            <TodoPanel
              :read-page="readPage"
              v-else-if="panel === 'todo'"
              @open="open"
              :key="username || ''"
              :island="island"
              :busy="busy"
              :run="runTodo"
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
                  <img :src="portraitIcon(island.life.avatar)" alt="" />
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
                :has-progress="island.revision > 0"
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

            <GuidePanel
              v-else-if="panel === 'guide'"
              :own="own"
              :rules="island.rules"
              :destination="destination"
              @open="open"
            />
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
              :plots="plots"
              :island="island"
              :now="now"
              :busy="busy"
              @harvest="harvest"
              @action="action"
              @pick="pickApple"
            />
            <InventoryPanel
              v-else-if="panel === 'shop' || panel === 'bag'"
              :island="island"
              :busy="busy"
              :in-bag="panel === 'bag'"
              :gull-away="gullAway"
              :fallback="fallback"
              @item="useItem"
              @loot="pickLoot()"
              @open="open"
            />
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
                v-if="error && panel !== 'friends' && (panel !== 'account' || username)"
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
