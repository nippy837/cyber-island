// node deploy/verify-path.mjs。真实角色、道路、碰撞表和脚下高度，只有渐变阴影的 Canvas 用占位。
import assert from 'node:assert/strict'
import { createNavigation } from '../frontend/src/world/navigation.js'
import { islands, bridges } from '../frontend/src/world/archipelago.js'
import { openSites } from '../frontend/src/world/shore.js'
import { pathHeight } from '../frontend/src/world/footpath.js'
import { createCompanion, makeKitten } from '../frontend/src/world/companion.js'
import { group } from '../frontend/src/world/shapes.js'
import { footprint, onTerrain, sand, turf, overlaps, waterBounds } from '../frontend/src/decor/placement.js'
import items from '../frontend/src/decor/placements.json' with { type: 'json' }

const state = {
  placed: ['tent', 'balloons', 'windmill', 'throne', 'boat', 'snowCape', 'candyApple'],
  life: { house: 5, layout: {}, hidden: [], areas: ['garden', 'spring', 'forest', 'aquarium'] },
  farm: { produce: 2 },
}
const nav = createNavigation()
assert.ok(nav.sync(state))
assert.ok(!nav.sync(structuredClone(state)), '相同布置沿用可走格缓存')
const [bridge] = bridges
const [hx, hz] = islands.home.arrival,
  [fx, fz] = islands.food.arrival
const start = { x: hx, z: hz },
  end = { x: fx, z: fz }
const halfway = { x: (bridge.a[0] + bridge.b[0]) / 2, z: (bridge.a[1] + bridge.b[1]) / 2 }
assert.ok(Math.abs(pathHeight(halfway.x, halfway.z) - (bridge.base + bridge.rise)) < 1e-6)
assert.ok(nav.walkable(halfway.x, halfway.z))
assert.ok(!nav.walkable(halfway.x, halfway.z + bridge.width * 0.48), '不可穿栏杆')
assert.equal(nav.route(start, { x: 7, z: -8 }), null, '不可走入海中')
assert.ok(!nav.walkable(items.house.x, items.house.z))
assert.ok(!nav.walkable(items.foodTable0.x, items.foodTable0.z))
assert.ok(!nav.walkable(items.tree1.x, items.tree1.z))

function path(from, to) {
  const route = nav.route(from, to)
  assert.ok(route?.length, '应该可达 ' + JSON.stringify(to))
  for (const p of route) {
    const dx = p.x - from.x,
      dz = p.z - from.z
    const n = Math.ceil(Math.hypot(dx, dz) / 0.016)
    for (let i = 1; i <= n; ++i)
      assert.ok(nav.walkable(from.x + (dx * i) / n, from.z + (dz * i) / n), '每步落在岸上或桥面')
    from = p
  }
  return route
}

// 两条相反方向的路径可同时保存。一次寻路不会写回早先交给其他角色的路径。
const first = path(start, end)
const saved = structuredClone(first)
path(end, start)
assert.deepEqual(first, saved)
const dock = items.jetty
path(start, { x: dock.x + Math.sin(dock.angle) * 1.48, z: dock.z + Math.cos(dock.angle) * 1.48 })
const promenade = { x: islands.food.x + 2.72, z: islands.food.z - 0.25 }
const obstacle = [islands.food.x + 0.2, islands.food.z - 0.24, 0]
assert.equal(path(end, promenade).length, 1)
assert.ok(onTerrain(footprint('pine8', ...obstacle)))
state.life.layout.pine8 = obstacle.join(',')
assert.ok(nav.sync(state))
assert.ok(path(end, promenade).length > 1, '家具移动后绕开新障碍')
state.life.hidden = ['pine8']
assert.ok(nav.sync(state))
assert.equal(path(end, promenade).length, 1, '收起障碍后恢复直行')

const cat = makeKitten()
const scene = new cat.constructor()
scene.add(cat)
const anchors = {}
for (const [id, { x, z, angle }] of Object.entries(items))
  anchors[id] = group(scene, x, id === 'jetty' ? 0 : 0.62, z, angle)
const shadow = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
globalThis.document = { createElement: () => ({ getContext: () => shadow }) }
// 沙滩上的临时物品不能在主岛扩大后埋进草坡，建筑占了旧位置时让物品移至邻近空位。
const sites = openSites(state)
const shell = group(scene, -1.516, 0.236, 3.766)
const animal = group(scene, items.tent.x, 0.619, items.tent.z)
sites.place(shell, 0.24, 'beach')
sites.place(animal, 0.3, 'grass')
assert.ok(turf(shell.position.x, shell.position.z) > 1 && sand(shell.position.x, shell.position.z) < 0.95)
assert.ok(animal.position.distanceTo(anchors.tent.position) > 0.92)
const actor = createCompanion(group(scene, 0, 0, 0), cat, anchors)
delete globalThis.document

let time = 0
function sync(weather = 'clear', own = true) {
  nav.sync(state)
  actor.sync(state, time * 1000, false, { weather, season: 'autumn' }, own)
}

function walk(hz, still, inspect = () => {}) {
  let frames = 0
  const dt = 1 / hz
  while (actor.motion().moving) {
    const before = actor.motion()
    assert.ok(++frames <= hz * 14, '未在预期时间抵达')
    time += dt
    actor.tick(time, dt, still)
    const p = actor.motion()
    assert.ok(Number.isFinite(p.yaw))
    assert.ok(Math.hypot(before.x - p.x, before.z - p.z) <= 2.7 * dt, '无瞬移')
    inspect(p, frames)
  }
  assert.equal(actor.motion().destination, null)
}

sync()
assert.equal(actor.travel('ocean'), false)
assert.equal(actor.walkTo(7, -8), false)
for (const [hz, still] of [
  [24, false],
  [60, true],
  [120, false],
]) {
  for (const id of ['food', 'home']) {
    assert.ok(actor.travel(id))
    let onBridge = 0,
      peak = 0
    walk(hz, still, (p) => {
      assert.ok(nav.walkable(p.x, p.z))
      if (p.region !== 'boardwalk') return
      assert.equal(cat.userData.rig.carrot.visible, id === 'food')
      assert.ok(Math.abs(p.y - pathHeight(p.x, p.z)) < 0.001)
      onBridge++
      peak = Math.max(peak, p.y)
    })
    assert.ok(onBridge > 2 * hz && peak > 1, '沿完整拱桥行走')
    const result = actor.motion()
    assert.equal(result.region, id)
    const [x, z] = islands[id].arrival
    assert.ok(Math.hypot(result.x - x, result.z - z) < 0.001)
  }
}
assert.equal(actor.summon(), true)
walk(60, false)
assert.ok(actor.motion().y > 1, '高背椅需要先绕行，再从前侧跃上椅面')
assert.equal(actor.summon(), false)
walk(60, false)
assert.ok(actor.travel('food'))
let reversed = false
walk(30, false, (p) => {
  if (p.region === 'boardwalk' && !reversed) {
    reversed = true
    assert.ok(actor.travel('home'))
  }
})
assert.ok(reversed && actor.motion().region === 'home')
assert.ok(actor.walkTo(promenade.x, promenade.z))
walk(60, true, (p) => {
  if (p.region === 'boardwalk' && state.life.hidden.length) {
    state.life.hidden = []
    sync('snow')
  }
  assert.ok(nav.walkable(p.x, p.z), '途中换布置应重规划')
})
assert.equal(actor.motion().region, 'food')
const right = actor.motion().x
state.life.layout.pine8 = [right, promenade.z, 0].join(',')
sync()
assert.ok(nav.walkable(actor.motion().x, actor.motion().z), '脚下出现建筑时就近避让')
sync('rain')
actor.tick(time, 1 / 60, true)
assert.equal(actor.motion().region, 'food', '美食岛天气预览不会传送回家')
assert.ok(actor.travel('home'))
state.username = 'friend'
sync('clear', false)
assert.equal(actor.motion().region, 'home', '切换到好友岛重置位置和目的地')
assert.ok(!actor.motion().moving)
console.log('群岛寻路通过，覆盖新旧布局、桥面高度、24/60/120 Hz、减弱动效、途中折返、好友切换')

// 可选压力检查。每步都由真实的地形和邻居碰撞校验筛选，不需要网络或数据库。
if (process.argv.includes('--stress')) {
  const ids = Object.keys(items)
  const { left, right, top, bottom } = waterBounds
  let checked = 0
  for (let seed of [27, 194, 990, 1122, 1522, 3414, 889, 2222, 1142, 21911]) {
    const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
    const moved = new Map()
    const save = {
      placed: state.placed,
      life: { ...state.life, layout: {}, hidden: [], tank: ['clown'], treeTarget: 7 },
    }
    for (const [id, item] of Object.entries(items)) moved.set(id, footprint(id, item.x, item.z, item.angle))
    let count = 0
    for (let i = 0; i < 50000 && count < 500; i++) {
      const id = ids[Math.floor(rand() * ids.length)]
      const x = +(left + rand() * (right - left)).toFixed(2)
      const z = +(top + rand() * (bottom - top)).toFixed(2)
      const degrees = Math.floor(rand() * 360)
      const shape = footprint(id, x, z, (degrees * Math.PI) / 180)
      if (!onTerrain(shape) || [...moved.values()].some((p) => p.id !== id && overlaps(shape, p))) continue
      save.life.layout[id] = [x, z, degrees].join(',')
      moved.set(id, shape)
      nav.sync(save)
      path(nav.landing(0.39, 1.67), end)
      path(end, start)
      count++
    }
    assert.equal(count, 500)
    checked += count
  }
  console.log(checked, '次合法摆放均能从落点去美食岛并回家')
}
