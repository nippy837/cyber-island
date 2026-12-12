<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch, watchEffect } from 'vue'
import {
  Apple,
  Camera,
  Cloud,
  CloudDrizzle,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  CloudFog,
  ChevronLeft,
  Fish,
  Hand,
  RotateCw,
  Archive,
  Paintbrush,
  UsersRound,
  LockKeyhole,
  Sailboat,
  Sparkles,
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
  UserRound,
  Volume2,
  VolumeX,
  X,
} from '@lucide/vue'
import ArrangePanel from './ArrangePanel.vue'
import { items, itemName, stored, apples, appleTree } from './furnishings.js'
import { useIsland, seeds, treasures } from './island.js'
import WeatherPanel from './WeatherPanel.vue'
import { climateAt, seasons, skies, wonders } from './weather.js'
import { chime, setSound, setRain } from './sound.js'
import AccountForm from './AccountForm.vue'
import SailingPanel from './SailingPanel.vue'
import TodoPanel from './TodoPanel.vue'
import LifePanel from './LifePanel.vue'
import VisitPanel from './VisitPanel.vue'
import { usePresence } from './presence.js'
import { wildlife, areas, souvenirs, fishNames } from './lifeCatalog.js'
import { lineFor } from './world/lines.js'

const {
  island,
  now,
  busy,
  offline,
  error,
  plots,
  ready,
  request,
  username,
  account,
  visit,
  life,
  interact,
  harbor,
  identityChange,
  friends,
  friendsLoaded,
  friendsUnavailable,
  readFriends,
  updateFriend,
} = useIsland()
const dock = { life: '生活', todo: '待办', grow: '种植', shop: '商店', bag: '背包', friends: '好友' }
const lifePages = {
  life: '岛上生活',
  diary: '小岛日记',
  cat: '猫咪伙伴',
  goals: '我的目标树',
  fishing: '码头钓鱼',
  atlas: '自然图鉴',
  build: '建设小岛',
  explore: '出海探险',
  level: '成长之路',
}
const destinations = { wild: '无人岛', reef: '珊瑚礁', archipelago: '私人群岛' }
const titles = {
  ...lifePages,
  edit: '布置小岛',
  host: '拜访好友',
  daily: '每日签到',
  grow: '花圃与果树',
  todo: '我的待办',
  shop: '小岛商店',
  bag: '我的背包',
  settings: '小岛设置',
  profile: '我的小岛',
  account: '岛主账号',
  guide: '玩法说明',
  weather: '岛上天气',
  friends: '我的好友',
}
const canvas = ref(null)
const marker = ref(null)
const boatPin = ref(null)
const lootPin = ref(null)
const fishPin = ref(null)
const editing = ref(null)
const fishReady = computed(() => island.value?.life?.biteAt && island.value.life.biteAt <= now.value)
const destination = ref(null)
const current = computed(() => destination.value || island.value)
const own = computed(() => !!username.value && !destination.value)
const sailing = ref('')
const incoming = computed(() => friends.value.filter((row) => row.status === 'INCOMING').length)
const friendNotice = ref('')
const friendSheet = ref(0)
const gullAway = computed(() => island.value.gullReadyAt > now.value)
const promotion = ref('')
let promotionTimer
let passage, arrival, noticeTimer, friendTimer
const dialog = ref(null)
const accountForm = ref(null)
const accountLabel = computed(() => username.value || '登录 / 注册')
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
const bubble = ref(null)
const balance = ref(null)
const coins = ref(null)
const ripeApples = computed(() => island.value?.appleReadyAt.filter((t) => t <= now.value).length ?? 0)
const nextApple = computed(() =>
  Math.max(0, Math.ceil((Math.min(...island.value.appleReadyAt) - now.value) / 1000)),
)
const flash = ref(false)
const calm = computed(() => reduced.value || noMotion.value)
const isNight = computed(() => {
  const hour = new Date(now.value + 8 * 3600000).getUTCHours()
  return hour >= 19 || hour < 6
})
const weatherIcons = {
  clear: Sun,
  cloudy: Cloud,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  storm: CloudRainWind,
  snow: CloudSnow,
  fog: CloudFog,
}
const preview = ref(null)
const weatherNow = computed(() => climateAt(now.value))
const climate = computed(() => preview.value ?? weatherNow.value)
const sceneNight = computed(() =>
  preview.value?.wonder ? ['blue', 'moon', 'meteor', 'aurora'].includes(preview.value.wonder) : isNight.value,
)
const skyIcon = computed(() =>
  climate.value.weather === 'clear' && sceneNight.value ? Moon : weatherIcons[climate.value.weather],
)
const skyName = computed(() =>
  preview.value?.wonder
    ? wonders[preview.value.wonder]
    : climate.value.weather === 'clear' && sceneNight.value
      ? '晴夜'
      : skies[climate.value.weather].name,
)
let previewTimer

function previewSky(conditions) {
  clearTimeout(previewTimer)
  preview.value = conditions
  if (dialog.value.open) close()
  if (conditions)
    previewTimer = setTimeout(() => {
      preview.value = null
    }, 30000)
}
watchEffect(() => {
  if (sound.value) setRain(skies[climate.value.weather].rain)
})

const hhmm = computed(() => new Date(now.value + 8 * 3600000).toISOString().slice(11, 16))
const countdown = computed(() => Math.min(...plots.value.filter(Boolean).map((p) => p.left)))
const full = computed(() => plots.value.every(Boolean))
const inBag = computed(() => panel.value === 'bag')
let scene, timer, touchStart, bubbleTimer
const { people, wave } = usePresence({
  username,
  island,
  now,
  busy,
  destination,
  sailing,
  harbor,
  request,
  notify,
  leave: () => {
    if (destination.value) {
      close()
      destination.value = null
      scene?.reset()
      notify('停靠已结束，欢迎回家')
      request()
    }
  },
})
const souvenirFound = computed(() => island.value?.life.souvenirs.includes(destination.value?.expedition))
const visiting = computed(() => !!destination.value?.username)
const company = computed(() => people.value.some((p) => p.username !== username.value))
watchEffect(() => {
  if (loaded.value) scene.occupants(people.value, destination.value?.username || username.value)
})

function remaining(seconds) {
  if (seconds < 60) return seconds + ' 秒'
  return Math.ceil(seconds / 60) + ' 分钟'
}

async function greet() {
  if (dialog.value.open) close()
  if (await wave()) notify('挥了挥手')
}
function picture() {
  if (dialog.value.open) close()
  if (!loaded.value) return notify('开启 3D 画面后就能拍照')
  snapshot()
}
async function give(type, value) {
  if (!visiting.value || busy.value) return false
  const target = await interact(destination.value.username, type, value)
  if (!target) return false
  destination.value = target
  if (sound.value) chime()
  return true
}

const editOrigin = ref('build')
const isApple = computed(() => apples.includes(editing.value?.id))
const hasOriginal = computed(() => !!island.value?.life.layout[editing.value?.id])

function startEdit(id) {
  if (!loaded.value) return notify('请先开启 3D 画面')
  close()
  scene.reset()
  scene.edit(id)
}

async function finishEdit(type) {
  if (!editing.value || busy.value) return
  const { id, x, z, degrees, valid } = editing.value
  if (type === 'LAYOUT' && !valid) return
  const value = type === 'LAYOUT' ? id + ':' + [x, z, degrees].join(',') : id
  if (!(await life(type, value))) return
  await nextTick()
  scene.edit(null)
  if (sound.value) chime()
  if (type === 'STOW') return notify(itemName(id) + '已收起，可在布置里放回')
  if (type === 'RESET_ITEM' && apples.includes(id))
    return notify(stored(island.value, appleTree(id)) ? '已挂回原树，放回树后可见' : '苹果已挂回原树')
  notify(type === 'RESET_ITEM' ? '已放回原位' : '摆放已保存，可以在布置里撤销')
}

function useItem(id) {
  const item = items[id]
  const buying = !island.value.owned.includes(id)
  const removing = !buying && island.value.placed.includes(id)
  const message = removing
    ? '已' + (item.remove || '收起') + item.name
    : item.wear
      ? island.value.life.catName + '已' + item.wear + item.name
      : id === 'boat'
        ? '帆船已靠岸，点船看看出航条件'
        : id === 'throne'
          ? '高背椅已摆好，点它请小猫入座'
          : item.name + '已摆好'
  action(buying ? 'BUY' : 'TOGGLE', id, message)
}

function explore(id, summary) {
  crossSea({
    name: destinations[id],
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
  if (!(await life('SOUVENIR', id))) return notify(error.value)
  if (sound.value) chime()
  notify('找到' + souvenirs[id][0] + ' · 金币 +15')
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
    explore(value, '木材 +' + wood + ' · 贝壳 +' + shells + (gems ? ' · 钻石 +1' : ''))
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
async function discover(id, point) {
  if (!own.value || preview.value || !island.value.life.environment.includes(id))
    return say(wildlife[id]?.[0] || '海边的小访客', point)
  const before = island.value.life
  if (await runLife('COLLECT', id)) {
    const after = island.value.life
    const entry = after.diary[0]
    say(entry && entry.at !== before.diary[0]?.at ? entry.text : '你又遇见了' + wildlife[id][0] + '。', point)
  }
}
watch(fishReady, (yes, old) => {
  if (yes && !old && own.value && !dialog.value?.open) notify('浮漂动了，点码头收竿')
})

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

// 对白就近出现在被点到的物体旁，不打断连续操作。
function say(text, point) {
  clearTimeout(bubbleTimer)
  const x = Math.max(124, Math.min(innerWidth - 124, point.x))
  bubble.value = {
    text,
    x,
    y: Math.max(90, Math.min(innerHeight - 96, point.y - 24)),
    offset: Math.max(-64, Math.min(64, point.x - x)),
  }
  bubbleTimer = setTimeout(() => {
    bubble.value = null
  }, 2600)
}

function talk(part, point) {
  if (!current.value) return
  const [kind, id] = part.split(':')
  if (kind === 'souvenir') return findSouvenir(id)
  if (kind === 'reefFish') return say('一条' + fishNames[id] + '从珊瑚间游过。', point)
  if (kind === 'castle') return say('塔楼的窗边，正好能望见西边松林下的宝箱。', point)
  if (kind === 'person') {
    const who = people.value.find((p) => p.username === id)
    if (who) return say(id + (who.waving ? ' 正在挥手！' : ' 正在海边看浪。'), point)
  }
  if (kind === 'explore')
    return say(
      {
        wild: '林间有新鲜的脚印，海风吹得树叶沙沙响。',
        reef: '珊瑚在清澈的海水里慢慢生长。',
        archipelago: '这一片小岛，都是你的家。',
      }[id] || '在陌生的海湾发现了新的风景。',
      point,
    )
  if (kind === 'eco') return discover(id, point)
  if (kind === 'wonder') return say('遇见了' + (wonders[id] || '海上的奇景') + '，拍张照片留念吧。', point)
  if (['butterfly', 'firefly'].includes(part) && current.value.life?.environment?.includes(part))
    return discover(part, point)
  if (kind === 'area')
    return own.value
      ? open(id === 'observatory' ? 'atlas' : id === 'aquarium' ? 'fishing' : 'build')
      : say(areas[id]?.name || '岛主扩建的角落。', point)
  if (own.value) {
    if (part === 'throne') {
      const sitting = scene.summon()
      if (sitting === null) return
      return say(sitting ? '今天的国王是' + island.value.life.catName + '！' : '小国王去岛上散步啦。', point)
    }
    if (part === 'cat') return open('cat')
    if (part === 'mailbox') return open(incoming.value ? 'friends' : 'diary')
    if (part === 'house') return open('build')
    if (part === 'goalTree' || part === 'trophy') return open('goals')
    if (part === 'bobber' || part === 'jetty' || part === 'tank') return fishAtPier()
    if (part === 'lighthouse') return open('explore')
  }
  if (part === 'throne') return say('小国王的专属座位。', point)
  if (visiting.value && ['cat', 'mailbox'].includes(part)) return open('host')
  if (part === 'boat') return destination.value ? sailHome() : open('friends')
  if (part === 'loot') return pickLoot(point)
  if (part === 'mailbox' && !own.value) {
    return say(destination.value ? '嘘，岛主的信要留给自己拆。' : '登录后，我会提醒你还有几件待办。', point)
  }
  if (part === 'gull' && own.value) {
    if (gullAway.value) return say('我去海那边找宝贝，一小时内回来！', point)
    return say('有只海鸥带了' + treasures[island.value.gullItem] + '，留意沙滩！', point)
  }
  say(
    lineFor(part.startsWith('pine') ? 'pine' : part, current.value, now.value, isNight.value, climate.value),
    point,
  )
}

// 好友岛只替换可见场景。自己的存档、请求版本和登录状态始终单独保存。
async function depart(friend) {
  if (!own.value || busy.value || sailing.value) return
  friendNotice.value = ''
  const islandToVisit = await visit(friend)
  if (islandToVisit) crossSea(islandToVisit)
  else readFriends()
}

function sailHome() {
  if (destination.value && !sailing.value) crossSea(null)
}

function crossSea(target) {
  previewSky(null)
  bubble.value = null
  toast.value = ''
  coins.value.replaceChildren()
  const arrive = () => {
    if (target?.expedition) harbor(null, false, true)
    destination.value = target
    scene?.reset()
    if (sound.value) chime()
    if (!target) request()
    else if (target.expedition) notify(target.summary)
  }
  if (calm.value || !loaded.value) return arrive()
  sailing.value = target ? '前往' + target.name : '返航回家'
  if (target) scene.sail()
  passage = setTimeout(arrive, 820)
  arrival = setTimeout(() => {
    sailing.value = ''
  }, 1470)
}

function clearFriendNotice() {
  error.value = ''
  friendNotice.value = ''
  clearTimeout(noticeTimer)
}

async function manageFriend(type, name) {
  if (!own.value || busy.value) return
  clearFriendNotice()
  if (!(await updateFriend(type, name))) {
    readFriends()
    return
  }
  const accepted = friends.value.some((row) => row.username === name && row.status === 'FRIEND')
  friendNotice.value = accepted
    ? '你们已经是好友了'
    : {
        ADD: '申请已发送，等好友同意吧',
        CANCEL: '申请已取消',
        DECLINE: '已忽略申请',
        REMOVE: '已移除好友',
      }[type]
  if (sound.value && accepted) chime()
  noticeTimer = setTimeout(() => {
    friendNotice.value = ''
  }, 2400)
}

async function pickLoot(point) {
  if (!own.value) return say('这是海鸥送给岛主的小礼物，登录后也有你的份！', point)
  if (busy.value || gullAway.value) return
  const item = island.value.gullItem
  if (!(await request('PICK_GULL'))) {
    if (!dialog.value.open && error.value) notify(error.value)
    return
  }
  if (dialog.value.open) close()
  if (sound.value) chime()
  const message = treasures[item] + '收入背包，经验 +3'
  if (point) say(message, point)
  else notify(message)
}

// 只为正在经营的同一座岛提示升级，切换账号不播放升级动效。
watch([island, username], ([next, player], [previous, lastPlayer]) => {
  if (!own.value || !previous || player !== lastPlayer || next.level <= previous.level) return
  promotion.value = next.level === 3 ? '升到 3 级，有帆船就能出航啦！' : '升到 ' + next.level + ' 级啦！'
  clearTimeout(promotionTimer)
  promotionTimer = setTimeout(() => {
    promotion.value = ''
  }, 2800)
})

function placePin(node, point) {
  if (!node) return
  node.hidden = !point
  if (point) node.style.transform = 'translate3d(' + Math.round(point.x) + 'px,' + Math.round(point.y) + 'px,0)'
}

async function runTodo(type, value, extras) {
  const ok = await request(type, value, extras)
  if (ok && type === 'COMPLETE_TODO' && sound.value) chime()
  return ok
}

function flyCoin(start) {
  if (calm.value || !balance.value || !start) return
  const rect = balance.value.getBoundingClientRect()
  const coin = new Image()
  coin.src = '/art/coin.svg'
  coin.alt = ''
  coins.value.append(coin)
  const endX = rect.x + rect.width / 2
  const endY = rect.y + rect.height / 2
  const position = (x, y, scale) => 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')'
  const flight = coin.animate(
    [
      { transform: position(start.x, start.y, 0.4), opacity: 0 },
      { transform: position(start.x, start.y - 26, 1.1), opacity: 1, offset: 0.2 },
      {
        transform: position((start.x + endX) * 0.5 - 30, (start.y + endY) * 0.5 - 65, 1),
        opacity: 1,
        offset: 0.62,
      },
      { transform: position(endX, endY, 0.6), opacity: 0 },
    ],
    { delay: 420, duration: 650, easing: 'cubic-bezier(.27,.78,.46,1)' },
  )
  flight.onfinish = () => coin.remove()
}

async function pickApple(index, point) {
  if (!island.value || busy.value || index < 0) return
  if (!own.value) {
    return say(destination.value ? '这颗苹果留给岛主吧。' : '登录后就能摘苹果、赚金币啦！', point)
  }
  const remain = Math.ceil((island.value.appleReadyAt[index] - now.value) / 1000)
  if (remain > 0) {
    if (point) say('我还在长，再等 ' + remaining(remain) + '就熟啦。', point)
    return
  }
  if (!(await request('PICK_APPLE', String(index)))) {
    if (!dialog.value.open && error.value) notify(error.value)
    return
  }
  if (dialog.value.open) close()
  const start = scene?.dropApple(index)
  flyCoin(start)
  if (sound.value) chime()
  if (point) say('摘到红苹果，金币 +2 · 经验 +1', point)
  else notify('摘到红苹果，金币 +2 · 经验 +1')
}

function open(id) {
  bubble.value = null
  if (!island.value && !offline.value) return
  if (offline.value) return request()
  if (
    !own.value &&
    !(id === 'host' && visiting.value) &&
    !['account', 'guide', 'settings', 'weather'].includes(id)
  )
    id = destination.value ? 'guide' : 'account'
  clearFriendNotice()
  if (id === 'friends') {
    friendSheet.value++
    readFriends()
  }
  draft.value = island.value.name
  if (id === 'edit') editOrigin.value = panel.value === 'bag' ? 'bag' : 'build'
  panel.value = id
  if (!dialog.value.open) dialog.value.showModal()
  nextTick(() => dialog.value?.querySelector('.body')?.scrollTo(0, 0))
}

function close() {
  dialog.value.close()
}

function cancelPassage() {
  clearTimeout(previewTimer)
  preview.value = null
  clearTimeout(passage)
  clearTimeout(arrival)
  clearTimeout(noticeTimer)
  clearTimeout(promotionTimer)
  promotion.value = ''
}

function changeIsland(message) {
  cancelPassage()
  if (editing.value) scene?.edit(null)
  destination.value = null
  sailing.value = ''
  if (dialog.value.open) close()
  panel.value = ''
  scene?.reset()
  bubble.value = null
  coins.value?.replaceChildren()
  draft.value = ''
  notify(message)
}

watch(identityChange, () => {
  changeIsland(username.value ? '已切换到 ' + username.value + ' 的小岛' : '已回到游客小岛')
})

async function switchAccount(method, credentials) {
  if (!(await account(method, credentials))) return
  changeIsland(method === 'logout' ? '已退出登录，回到游客小岛' : '欢迎登岛，' + username.value)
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
  action(
    'HARVEST',
    String(index),
    '收获' +
      plots.value[index].name +
      '，金币 +' +
      plots.value[index].reward +
      ' · 经验 +' +
      plots.value[index].xp,
  )
}

function garden(index, point) {
  if (!current.value) return
  if (!own.value) {
    const flower = current.value.plots[index]
    const label = flower ? seeds[flower.kind].name + '正在这里晒太阳。' : '一小块松软的泥土，等一颗种子。'
    return say(destination.value ? label : '登录后，来种下第一朵花吧！', point)
  }
  const plot = point && plots.value[index]
  if (plot?.left) return say('我是' + plot.name + '，还有 ' + remaining(plot.left) + '就开花啦。', point)
  if (plot && !offline.value) return harvest(index)
  if (ready.value >= 0 && !offline.value) harvest(ready.value)
  else open('grow')
}

async function toggleSound() {
  try {
    await setSound(!sound.value)
    sound.value = !sound.value
    if (sound.value) chime()
    notify(sound.value ? '已开启自然声' : '已静音')
  } catch {
    notify('当前浏览器无法播放声音')
  }
}

function snapshot() {
  const save = document.createElement('a')
  save.href = scene.photo()
  save.download = (current.value?.name || '小满岛') + '.png'
  save.click()
  flash.value = true
  setTimeout(() => {
    flash.value = false
  }, 230)
  notify('已生成小岛照片')
}

function keyCamera(e) {
  if (!scene) return
  if (editing.value && e.key === 'Escape') return scene.edit(null)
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
  // 好友面板打开时及时同步申请，平时只在前台低频更新红点。
  let lastCheck = Date.now()
  friendTimer = setInterval(() => {
    if (!own.value || busy.value || offline.value || document.hidden) return
    if ((dialog.value.open && panel.value === 'friends') || Date.now() - lastCheck >= 30000) {
      lastCheck = Date.now()
      readFriends()
    }
  }, 5000)
  systemMotion.addEventListener('change', motionChanged)
  try {
    reduced.value = localStorage.getItem('calm-island') === '1'
    const { createScene } = await import('./world/scene.js')
    scene = createScene(canvas.value, {
      reduced: () => calm.value,
      onMove: placeMarker,
      onEdit: (pose) => {
        if (!editing.value || !pose) error.value = ''
        bubble.value = null
        editing.value = pose
      },
      onFishMove: (point) => placePin(fishPin.value, point),
      onLootMove: (point) => placePin(lootPin.value, point),
      onBoatMove: (point) => placePin(boatPin.value, point),
      onGarden: garden,
      onTalk: talk,
      onPick: pickApple,
      onDrag: () => {
        bubble.value = null
      },
    })
    loaded.value = true
  } catch (e) {
    console.warn('使用静态小岛视图', e)
    fallback.value = true
  }
})
watchEffect(() => {
  if (loaded.value && current.value)
    scene.sync(current.value, now.value, sceneNight.value, climate.value, own.value)
})
onUnmounted(() => {
  cancelPassage()
  clearTimeout(bubbleTimer)
  clearInterval(friendTimer)
  scene?.dispose()
  systemMotion.removeEventListener('change', motionChanged)
  clearTimeout(timer)
})
</script>

<template>
  <main
    :class="{ calm, night: isNight, touring: !own, crossing: !!sailing, arranging: !!editing }"
    :inert="!!sailing"
  >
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

    <header>
      <button
        class="glass profile"
        :aria-label="own ? '我的小岛，修改岛名' : '玩法说明'"
        @click="open(own ? 'profile' : 'guide')"
      >
        <img src="/art/cat.svg" alt="" />
        <span>
          <strong>{{ current?.name || '小满岛' }} <PencilLine v-if="own" :size="15" /></strong>
          <small v-if="own" class="level" :key="island.xp"
            >{{ island.level }} 级 · <span>经验 </span>{{ island.xp % 50 }}/50</small
          >
          <small v-else>{{
            destination?.expedition
              ? '远航探索中'
              : visiting
                ? '拜访中 · ' + destination.level + ' 级'
                : '游客漫游'
          }}</small>
        </span>
      </button>
      <button v-if="own" class="glass account-entry" :disabled="!island" @click="open('account')">
        <UserRound :size="17" /><span>{{ accountLabel }}</span
        ><ChevronRight :size="15" />
      </button>
      <button
        class="glass weather"
        :class="{ previewing: preview }"
        :aria-label="preview ? '结束天气预览' : '岛上天气，' + seasons[climate.season] + '季' + skyName"
        @click="preview ? previewSky(null) : open('weather')"
      >
        <Transition name="notify" mode="out-in">
          <component
            :is="skyIcon"
            :key="climate.weather"
            :size="22"
            :class="climate.weather === 'clear' && isNight ? 'moon' : climate.weather"
          />
        </Transition>
        <span>{{ seasons[climate.season] }} · {{ skyName }}</span>
        <template v-if="preview"><i />预览<X :size="16" /></template>
        <template v-else
          ><i /><time>{{ hhmm }}</time></template
        >
      </button>
      <div class="tools">
        <button
          v-if="own"
          ref="balance"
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
          :aria-label="sound ? '静音' : '开启自然声'"
          :title="sound ? '静音' : '开启自然声'"
          @click="toggleSound"
        >
          <Volume2 v-if="sound" /><VolumeX v-else />
        </button>
        <button class="glass round" aria-label="设置" title="设置" @click="open('settings')"><Settings /></button>
      </div>
    </header>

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
        <span><LockKeyhole v-if="island?.level < 3" :size="16" /><Sailboat v-else :size="18" />出航</span>
      </button>
    </div>
    <div ref="lootPin" hidden class="pin loot-pin" v-show="own && !moved">
      <button @click="pickLoot()" :disabled="busy" aria-label="拾取海鸥掉落物">
        <Sparkles :size="19" fill="#ffd342" />
      </button>
    </div>

    <aside v-if="loaded" aria-label="视角">
      <button v-if="company" class="glass round" @click="greet" aria-label="挥挥手" title="挥挥手">
        <Hand />
      </button>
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
    <div v-if="editing" class="edit-bar glass" role="group" aria-label="调整位置">
      <div class="edit-heading">
        <button :disabled="busy" @click="scene.edit(null)">取消</button>
        <strong>{{ itemName(editing.id) }}</strong>
        <button class="pill" :disabled="busy || !editing.valid" @click="finishEdit('LAYOUT')">保存</button>
      </div>
      <small v-if="error" role="alert" class="error">{{ error }}</small>
      <small v-else role="status">{{
        editing.valid
          ? isApple
            ? '点草地选择苹果的位置'
            : '拖动或轻点白点附近的位置'
          : '这里放不下，试试白点附近'
      }}</small>
      <div class="edit-actions">
        <button v-if="!isApple" :disabled="busy" @click="scene.rotateItem()"><RotateCw :size="17" />旋转</button>
        <button v-if="!stored(island, editing.id)" :disabled="busy" @click="finishEdit('STOW')">
          <Archive :size="17" />收起
        </button>
        <button
          v-if="hasOriginal && !stored(island, editing.id)"
          :disabled="busy"
          @click="finishEdit('RESET_ITEM')"
        >
          <RotateCcw :size="17" />{{ isApple ? '挂回原树' : '归位' }}
        </button>
      </div>
    </div>
    <div class="bottom">
      <Transition name="notify">
        <button v-if="offline" class="glass notice" @click="request()" :disabled="busy">
          <RotateCcw :size="17" /> {{ busy ? '连接中…' : '连接中断，点此重试' }}
        </button>
        <div v-else-if="toast" :key="toast" class="glass notice" role="status">{{ toast }}</div>
      </Transition>
      <nav v-if="own" class="glass dock" aria-label="小岛活动">
        <button
          v-for="(label, id) in dock"
          :key="id"
          :aria-description="id === 'friends' && incoming ? incoming + ' 条好友申请' : undefined"
          @click="open(id)"
          :disabled="!island"
        >
          <span
            ><img :src="'/art/' + id + '.svg'" alt="" />
            <i
              v-if="
                island &&
                ((id === 'life' && !island.claimed) ||
                  (id === 'grow' && ready >= 0) ||
                  (id === 'friends' && incoming))
              "
            ></i>
          </span>
          {{ label }}
        </button>
      </nav>
      <div v-else-if="island" class="glass mooring">
        <img src="/art/boat.webp" alt="" />
        <div v-if="destination?.expedition">
          <strong>{{ destination.name }}</strong>
          <small v-if="souvenirFound">已收藏 · {{ souvenirs[destination.expedition][0] }}</small>
          <button v-else-if="fallback" class="pill" @click="findSouvenir(destination.expedition)">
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
        <button v-if="visiting" class="pill host" @click="open('host')">互动</button>
        <button v-if="destination" class="pill" @click="sailHome" aria-label="返航回家">
          <Sailboat :size="18" />返航<span class="long-label">回家</span>
        </button>
        <button v-else class="pill" @click="open('account')">登录 / 注册</button>
      </div>
    </div>
    <dialog ref="dialog" aria-labelledby="sheet-title" @click.self="close" @close="accountForm?.clear()">
      <section v-if="panel && island">
        <div
          class="title"
          @touchstart="touchStart = $event.touches[0].clientY"
          @touchend="$event.changedTouches[0].clientY - touchStart > 55 && close()"
        >
          <button
            v-if="panel === 'edit' || (panel !== 'life' && lifePages[panel])"
            class="round back"
            aria-label="返回"
            @click="open(panel === 'edit' ? editOrigin : 'life')"
          >
            <ChevronLeft :size="21" />
          </button>
          <h2 id="sheet-title">{{ titles[panel] }}</h2>
          <button class="round" aria-label="关闭" @click="close"><X :size="20" /></button>
        </div>
        <div class="body">
          <LifePanel
            v-if="own && lifePages[panel]"
            :page="panel"
            :island="island"
            :now="now"
            :busy="busy"
            :run="runLife"
            @equip="useItem"
            @open="open"
          />
          <VisitPanel
            v-else-if="panel === 'host' && visiting"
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
            v-else-if="panel === 'todo'"
            @open="open"
            :key="username || ''"
            :island="island"
            :busy="busy"
            :run="runTodo"
          />
          <SailingPanel
            v-else-if="panel === 'friends' && own"
            :key="friendSheet"
            :island="island"
            :username="username"
            :friends="friends"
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
                <img src="/art/cat.svg" alt="" />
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
              ref="accountForm"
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
          <template v-else-if="panel === 'guide'">
            <div class="rows guide">
              <div>
                <img src="/art/daily.svg" alt="" /><span
                  >登录后经营小岛<small
                    >新岛从 1 级、0 金币起步。签到得 30 金币和 10 经验，按北京时间零点刷新。</small
                  ></span
                >
              </div>
              <div>
                <img src="/art/todo.svg" alt="" />
                <span
                  >完成现实待办<small
                    >添加一次性或每日待办，完成后勾选领取金币和 15 经验。连续打卡从第二天起，每天第一项多得 5
                    金币。</small
                  ></span
                >
              </div>
              <div>
                <Apple :size="40" color="#e44b32" />
                <span
                  >摘红苹果<small
                    >点树上或草地上的红苹果，每颗得 2 金币和 1 经验。10
                    分钟后重新长熟，离线也会长。试试点点灯塔、信箱和海鸥。</small
                  ></span
                >
              </div>
              <div>
                <img src="/art/grow.svg" alt="" /><span
                  >种花赚金币<small
                    >点「种植」免费播种。小雏菊通常 3 分钟开花，下雨时更快。点「收获」得 5
                    金币。三个花圃可以一起种，离线时也会生长。</small
                  ></span
                >
              </div>
              <div>
                <img src="/art/boat.webp" alt="" /><span
                  >乘船拜访<small
                    >点底栏「好友」，输入对方的注册昵称，等对方同意。花 150 金币买下帆船，升到 3
                    级后点船，选好友「拜访」。</small
                  ></span
                >
              </div>
              <div>
                <img src="/art/diamond.svg" alt="" /><span
                  >海鸥的礼物<small
                    >鸟群中偶尔有一只叼着礼物。点它或沙滩上的礼物，收入背包并获得 3
                    经验。拾取后一小时内会随机再来。</small
                  ></span
                >
              </div>
            </div>
            <p>
              点底栏「生活」看日记、养猫和种目标树。点信箱读日记，点码头钓鱼，点小屋升级或布置，点灯塔选择探险航线。好友来访时可以互相挥手、合影，访客点「互动」还能浇花、留言和送礼。
            </p>
            <p>登岛的前七天，松树、苹果树、灌木和野花会慢慢长高。小屋和灯塔会在夜里点灯。</p>
            <p>
              长按小屋、树、苹果或装饰可以移动或收起。小屋、树和装饰还能旋转。在「背包 →
              布置小岛」里可以放回物品。点国王高背椅请猫咪入座，皇冠和斗篷可以在猫咪页面穿脱。
            </p>
            <p>点天气可以预览四季。留心跃出海面的小鱼和花丛里的蝴蝶，遇到漂流瓶记得点开读信。</p>
            <button v-if="own" class="primary" @click="open('grow')">去种花</button>
            <button v-else-if="!destination" class="primary" @click="open('account')">登录 / 注册</button>
          </template>
          <template v-else-if="panel === 'daily'">
            <div class="reward">
              <img src="/art/coin.svg" alt="" />
              <strong>{{ island.claimed ? '今日已领取 30 金币' : '30 金币' }}</strong>
              <p>再得 10 经验，每天零点刷新。</p>
            </div>
            <button v-if="island.claimed" class="primary" @click="open('grow')">去种花赚金币</button>
            <button
              v-else
              class="primary"
              :disabled="busy"
              @click="action('CHECK_IN', null, '签到成功，金币 +30 · 经验 +10')"
            >
              领取金币
            </button>
          </template>
          <template v-else-if="panel === 'grow'">
            <div class="plots">
              <div v-for="(p, i) in plots" :key="i">
                <template v-if="p">
                  <img :src="'/art/' + p.kind + '.webp'" :alt="p.name" />
                  <span v-if="p.left">{{ remaining(p.left) }}</span>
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
                  >{{ seed.name
                  }}<small
                    >{{ remaining(seed.seconds) }}开花 · +{{ seed.reward }} 金币 · +{{ seed.xp }} 经验</small
                  ></span
                >
                <button
                  class="pill"
                  :disabled="busy || full"
                  @click="action('PLANT', id, seed.name + '已种下，雨水会加快开花')"
                >
                  种下
                </button>
              </div>
            </div>
            <div class="rows orchard">
              <div>
                <Apple :size="36" color="#e95035" />
                <span
                  >全岛苹果<small>{{
                    ripeApples
                      ? '成熟 ' + ripeApples + ' / 12 · 每颗 +2 金币'
                      : '再等 ' + remaining(nextApple) + '就有苹果了'
                  }}</small></span
                >
                <button
                  class="pill"
                  :disabled="busy || !ripeApples"
                  @click="pickApple(island.appleReadyAt.findIndex((t) => t <= now))"
                >
                  摘一颗
                </button>
              </div>
            </div>
          </template>
          <template v-else-if="panel === 'shop' || inBag">
            <template v-if="inBag">
              <button class="friends-link arrange-link" @click="open('edit')">
                <Paintbrush :size="19" />布置小岛<ChevronRight :size="18" />
              </button>
              <button class="friends-link" @click="open('build')">
                建设小岛 · 木材 {{ island.life.wood }} · 贝壳 {{ island.life.shells }}<ChevronRight :size="18" />
              </button>
              <div class="collection">
                <div v-for="(name, key) in treasures" :key="key">
                  <img :src="'/art/' + key + '.svg'" alt="" />
                  <small>{{ name }}</small>
                  <b>{{ island.collection[key] }}</b>
                </div>
              </div>
              <p class="between">
                海鸥的礼物 · 每件 +3 经验
                <small v-if="gullAway">一小时内随机飞回</small>
                <button v-else class="pill" :disabled="busy" @click="pickLoot()">拾取</button>
              </p>
            </template>
            <div v-if="inBag && !island.owned.length">
              <button class="primary" @click="open('shop')">去商店挑选装饰</button>
            </div>
            <template v-else>
              <p class="between">
                {{ inBag ? '收起的装饰随时可以放回。' : '买下后自动摆放或穿戴。'
                }}<b><img src="/art/coin.svg" alt="金币" />{{ island.coins }}</b>
              </p>
              <div class="catalog">
                <template v-for="(item, id) in items" :key="id">
                  <div v-if="!inBag || island.owned.includes(id)">
                    <img :src="'/art/' + item.art" alt="" />
                    <strong>{{ item.name }}</strong>
                    <small v-if="item.hint">{{ item.hint }}</small>
                    <button v-if="island.owned.includes(id)" class="pill" :disabled="busy" @click="useItem(id)">
                      {{ island.placed.includes(id) ? item.remove || '收起' : item.wear || '摆放' }}
                    </button>
                    <button v-else :disabled="busy || island.coins < item.price" class="pill" @click="useItem(id)">
                      <img src="/art/coin.svg" alt="金币" />{{ item.price }} · 购买
                    </button>
                  </div>
                </template>
              </div>
              <button v-if="fallback && island.placed.includes('boat')" class="primary" @click="open('friends')">
                <Sailboat />乘船拜访
              </button>
              <p
                v-if="
                  panel === 'shop' &&
                  Object.entries(items).some(
                    ([id, item]) => !island.owned.includes(id) && island.coins < item.price,
                  )
                "
              >
                签到、完成待办或收获花果都能赚金币。
              </p>
            </template>
          </template>
          <form v-else-if="panel === 'profile'" @submit.prevent="action('RENAME', draft.trim(), '岛名已保存')">
            <div class="stats">
              <img src="/art/cat.svg" alt="" /><span
                >{{ island.level }} 级 · 登岛第 {{ island.day }} 天<small
                  >收获 {{ island.harvests }} 朵花 · 拥有 {{ island.owned.length }} 件装饰</small
                ></span
              >
            </div>
            <div class="experience">
              <b>累计 {{ island.xp }} 经验</b>
              <small>再得 {{ 50 - (island.xp % 50) }} 经验升到 {{ island.level + 1 }} 级</small>
              <progress max="50" :value="island.xp % 50" aria-label="本级经验"></progress>
            </div>
            <button type="button" class="friends-link" @click="open('level')">
              <Sparkles :size="18" />成长之路<ChevronRight :size="18" />
            </button>
            <button type="button" class="friends-link" @click="open('friends')">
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
          <template v-else-if="panel === 'settings'">
            <div class="rows settings">
              <button v-if="!destination" @click="open('account')">
                岛主账号<span class="account-name">{{ accountLabel }}</span
                ><ChevronRight :size="19" />
              </button>
              <button @click="open('guide')">玩法说明<ChevronRight :size="19" /></button>
              <button @click="open('weather')">
                岛上天气<span class="account-name"
                  >{{ seasons[weatherNow.season] }}季 · {{ skies[weatherNow.weather].name }}</span
                ><ChevronRight :size="19" />
              </button>
              <button v-if="own" @click="open('life')">岛上生活<ChevronRight :size="19" /></button>
              <button v-if="own" @click="open('friends')">我的好友<ChevronRight :size="19" /></button>
              <button v-if="own" @click="open('profile')">修改岛名<ChevronRight :size="19" /></button>
              <button role="switch" :aria-checked="sound" @click="toggleSound">自然声和提示音<i></i></button>
              <button role="switch" :disabled="noMotion" :aria-checked="calm" @click="changeMotion">
                减少动态效果{{ noMotion ? '（跟随系统）' : '' }}<i></i>
              </button>
              <button v-if="loaded" @click="resetView">恢复初始视角<RotateCcw :size="19" /></button>
            </div>
            <p v-if="loaded">左右拖动旋转小岛，双指捏合或点加减键缩放。点相机可以保存一张没有按钮的照片。</p>
            <p v-else>当前使用静态预览。开启浏览器硬件加速后刷新，可查看 3D 装饰和动效。</p>
            <p>昼夜跟随当地时间，签到和四季按北京时间更新。</p>
          </template>
          <p
            v-if="error && panel !== 'friends' && (panel !== 'account' || username)"
            class="error operation-error"
            role="alert"
          >
            {{ error }}
          </p>
          <button v-if="offline" class="primary" :disabled="busy" @click="request()">重新连接</button>
        </div>
      </section>
    </dialog>
  </main>
</template>
