import * as T from 'three'
import { fishPlacement, fishSpots } from './interior/fishPlacement.js'
import { furniture, friend } from './interior/furniture.js'
import { festival } from './interior/festival.js'
import { kitchen } from './interior/upgrades.js'
import { upperFloor } from './interior/upper.js'
import { stairway } from './interior/stairs.js'
import { fishTable } from './interior/fishTable.js'
import { createSightlines } from './interior/visibility.js'
import { createHomeWindow } from './interior/coast.js'
import { room, windowBay } from './interior/room.js'

// 和室外共享相机、渲染器及时间轴。家具只负责展示，收益和穿搭始终取自岛主存档。
export function createInterior() {
  const scene = new T.Scene()
  // 把静态场景拆到空闲帧准备。玩家立即进门时同步补完余下步骤，不等待计时器。
  const ground = new T.Group()
  scene.add(ground)
  const coast = createHomeWindow()
  const sight = createSightlines(scene)
  let bay, furnishings, cat, holiday, tank, stove, stairs
  let state,
    floor = 1
  const floors = [null, { root: ground }]
  const pending = [
    () => room(ground),
    () => (bay = windowBay(ground, coast)),
    () => (furnishings = furniture(ground)),
    () => (cat = friend(scene)),
    () => (holiday = festival(ground)),
    () => (tank = fishTable(ground)),
  ]
  function prepare() {
    pending.shift()?.()
    return pending.length > 0
  }
  const ambient = new T.HemisphereLight(0xfff8eb, 0xffcbb7, 1.73)
  const sun = new T.DirectionalLight(0xffefd6, 1.89)
  sun.position.set(5, 8, 4)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -4.7, right: 4.7, top: 5.2, bottom: -4.5, near: 0.1, far: 21 })
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.012
  sun.shadow.radius = 3
  const windowLight = new T.DirectionalLight(0xbdeaff, 0.64)
  windowLight.position.set(-2, 4, -6)
  scene.add(ambient, sun, windowLight)

  let dark = false
  let dusk = 0
  let level = 0
  let now = 0
  let lit = true
  let glow = 1
  const last = new Map()
  // 楼层按扩建进度开放。换回旧屋顶不能把原有家具或鱼缸藏掉。
  function refresh() {
    cat.configure(state, floor, dark, tank)
    if (floor > 1) {
      floors[floor].sync?.(state)
      sight.refresh()
      return
    }
    const spot = fishSpots[fishPlacement(state)]
    furnishings.arrange(spot)
    tank.sync(state, spot)
    if (level >= 2) stove ??= kitchen(ground)
    if (level >= 3) stairs ??= stairway(ground, true)
    if (stove) stove.root.visible = level >= 2
    if (stairs) stairs.visible = level >= 3
    sight.refresh()
  }
  function sync(snapshot, night) {
    while (pending.length) prepare()
    state = snapshot
    dark = !!night
    if (!level) dusk = Number(dark)
    level = state.life?.houseLevel ?? 1
    cat.sync(state)
    if (floor > count()) setFloor(1)
    else refresh()
  }
  function count() {
    return level >= 5 ? 3 : level >= 3 ? 2 : 1
  }
  function floorOf(id) {
    const key = id.replace(/^room:/, '')
    if (
      [
        'cat',
        'face',
        'window',
        'pet',
        'gift',
        'harvest',
        'welcome',
        'curious',
        'wash',
        'lick',
        'stretch',
        'sleep',
        'nap',
        'lamp',
        'sofa',
        'rest',
        'up',
        'down',
      ].includes(key)
    )
      return floor
    if (floor === 2 && key === 'diary') return floor
    if (key === 'scope' || key === 'radio') return 2
    if (key === 'greenhouse' || key === 'grow') return 3
    return 1
  }
  // 非活动层从场景图移除，避免旧拾取点和灯光在楼层之间互相影响。
  function setFloor(next) {
    if (!state || !Number.isInteger(next) || next < 1 || next > count()) return false
    if (floor === next) return true
    if (!floors[next]) {
      const root = new T.Group()
      floors[next] = { root, ...upperFloor(root, next, coast) }
    }
    scene.remove(floors[floor].root)
    floor = next
    scene.add(floors[floor].root)
    last.clear()
    refresh()
    return true
  }

  function react(id, direction) {
    const key = id.replace(/^room:/, '')
    cat.react(key, direction)
    if (key === 'feed' || key.startsWith('feed:')) return tank?.react(key)
    if (key === 'lamp') lit = !lit
    if (['window', 'fireplace', 'tree', 'stove', 'scope', 'radio', 'greenhouse', 'grow'].includes(key))
      last.set(key, now)
  }

  // 一次触发使用同一场景时刻，动画结束不遗留定时器。
  function progress(id, duration) {
    if (!last.has(id)) return 0
    const t = (now - last.get(id)) / duration
    if (t < 1) return t
    last.delete(id)
    return 0
  }

  function tick(time, dt, still, subject) {
    now = time
    if (still) last.clear()
    const ease = still ? 1 : 1 - Math.exp(-dt * 7)
    dusk += (Number(dark) - dusk) * ease
    glow += (Number(lit) - glow) * ease
    ambient.intensity = 1.54 - 0.52 * dusk + glow * 0.32
    sun.intensity = 1.22 - 0.53 * dusk + glow * 0.76
    windowLight.intensity = 0.68 - 0.31 * dusk
    const t = still ? 0 : time
    if (floor === 1) {
      bay.tick(t, progress('window', 3))
      furnishings.light(glow)
      holiday(t, progress)
      tank.tick(t, dt, still)
      if (stove?.root.visible) stove.tick(t, progress)
    } else floors[floor].tick(t, progress, glow)

    cat.tick(t, dt, still, subject)
  }

  function dispose() {
    coast.dispose()
    const assets = new Set()
    const gather = (obj) => {
      if (obj.geometry) assets.add(obj.geometry)
      if (obj.material?.map) assets.add(obj.material.map)
      if (obj.material) assets.add(obj.material)
      if (obj.shadow) assets.add(obj.shadow)
      if (obj.isInstancedMesh) assets.add(obj)
    }
    scene.traverse(gather)
    for (const surface of floors) if (surface && !surface.root.parent) surface.root.traverse(gather)
    for (const asset of assets) asset.dispose()
    for (const surface of floors) surface?.dispose?.()
    tank?.dispose?.()
  }

  return {
    scene,
    coast,
    visibility: sight.update,
    prepare,
    sync,
    react,
    tick,
    dispose,
    get floor() {
      return floor
    },
    floorOf,
    setFloor,
  }
}
