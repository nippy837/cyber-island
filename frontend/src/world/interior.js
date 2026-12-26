import * as T from 'three'
import { furniture, friend } from './interior/furniture.js'
import { festival } from './interior/festival.js'
import { upgrades } from './interior/upgrades.js'
import { room, windowBay } from './interior/room.js'

// 和室外共享相机、渲染器及时间轴。家具只负责展示，收益和穿搭始终取自岛主存档。
export function createInterior() {
  const scene = new T.Scene()
  // 把静态场景拆到空闲帧准备。玩家立即进门时同步补完余下步骤，不等待计时器。
  let house, bay, light, cat, holiday
  const pending = [
    () => (house = room(scene)),
    () => (bay = windowBay(scene)),
    () => (light = furniture(scene)),
    () => (cat = friend(scene)),
    () => (holiday = festival(scene)),
  ]
  function prepare() {
    pending.shift()?.()
    return pending.length > 0
  }
  const extras = upgrades(scene)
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
  function sync(state, night) {
    while (pending.length) prepare()
    const next = state?.life?.houseLevel ?? 1
    dark = !!night
    if (!level) dusk = Number(dark)
    house.sync(dark)
    bay.sync(dark)
    cat.sync(state)
    if (next !== level) extras.sync(next)
    level = next
  }

  function react(id) {
    const key = id.replace(/^room:/, '')
    if (key === 'lamp') lit = !lit
    if (key === 'sofa') {
      last.delete('supper')
      cat.invite()
      return
    }
    if (key === 'stove') {
      cat.serve()
      last.set('supper', now)
    }
    if (key !== 'cat') {
      cat.look(key)
      last.set('glance', now)
    }
    if (key !== 'lamp') last.set(key, now)
  }

  // 一次触发使用同一场景时刻，动画结束不遗留定时器。
  function progress(id, duration) {
    if (!last.has(id)) return 0
    const t = (now - last.get(id)) / duration
    if (t < 1) return t
    last.delete(id)
    return 0
  }

  function tick(time, dt, still) {
    now = time
    if (still) last.clear()
    const ease = still ? 1 : 1 - Math.exp(-dt * 7)
    dusk += (Number(dark) - dusk) * ease
    glow += (Number(lit) - glow) * ease
    ambient.intensity = 1.54 - 0.52 * dusk + glow * 0.32
    sun.intensity = 1.22 - 0.53 * dusk + glow * 0.76
    windowLight.intensity = 0.68 - 0.31 * dusk
    const t = still ? 0 : time
    bay.tick(t, progress('window', 3))
    light(glow)
    holiday(t, progress)
    extras.tick(t, progress)
    cat.tick(t, dt, still, progress)
  }

  function dispose() {
    scene.traverse((obj) => {
      obj.geometry?.dispose()
      obj.material?.map?.dispose()
      obj.material?.dispose()
      obj.shadow?.dispose()
      if (obj.isInstancedMesh) obj.dispose()
    })
    house?.dispose()
    bay?.dispose()
  }

  return { scene, prepare, sync, react, tick, dispose }
}
