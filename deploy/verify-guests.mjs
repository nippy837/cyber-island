// 使用真实客人、毛根、关节、餐具和寻路。仅替代接触阴影需要的二维 Canvas。
import assert from 'node:assert/strict'
import { createGuests } from '../frontend/src/world/restaurant/guests.js'
import { createFocus } from '../frontend/src/world/cameraFocus.js'
import { createCamera } from '../frontend/src/world/camera.js'
import { createCompanion, makeKitten } from '../frontend/src/world/companion.js'
import { seat } from '../frontend/src/world/restaurant/seats.js'
import { createNavigation } from '../frontend/src/world/navigation.js'
import { islands } from '../frontend/src/world/archipelago.js'
import { group } from '../frontend/src/world/shapes.js'
import items from '../frontend/src/decor/placements.json' with { type: 'json' }

const context = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
globalThis.document = { createElement: () => ({ getContext: () => context }) }
const scene = group({ add() {} }, 0, 0, 0)
const anchors = {}
for (const id of ['foodCart', 'foodBench', 'foodTable0', 'foodTable1']) {
  const { x, z, angle } = items[id]
  anchors[id] = group(scene, x, islands.food.y, z, angle)
}
const shift = { id: 'one', guests: [], startedAt: 1000 }
const state = {
  placed: ['boat', 'windmill', 'tent', 'throne', 'balloons'],
  life: {
    tank: ['clown'],
    house: 5,
    areas: ['garden', 'aquarium', 'archipelago', 'observatory'],
    hidden: [],
    layout: { throne: '-3.56,1.42,18', balloons: '5.89,0.72,0' },
  },
  farm: { kitchen: { restaurant: { shift } } },
}
const nav = createNavigation()
nav.sync(state)
// 跟猫时给餐桌另一侧的高耳朵留出空间，放下托盘后回到原机位。
const cat = group(scene, 14.6, islands.food.y, 2.2)
const patio = { serving: false }
const focus = createFocus(scene, anchors, cat, patio)
for (const [w, h] of [
  [1440, 860],
  [390, 844],
  [844, 390],
]) {
  const view = createCamera()
  view.resize(w, h)
  assert(focus.aim('cat', view))
  view.tick(0, true)
  const portrait = view.snapshot()
  patio.serving = true
  focus.follow(view)
  view.tick(0, true)
  const tray = view.snapshot()
  assert(tray.scale > portrait.scale && tray.y > portrait.y)
  patio.serving = false
  focus.follow(view)
  view.tick(0, true)
  assert.equal(view.snapshot().scale, portrait.scale)
  focus.release()
}
const guests = createGuests(scene, anchors, nav)
let time = 1
const elapsed = {
  arrive: 8100,
  menu: 2400,
  seat: 4700,
  waiting: 2300,
  cook: 32000,
  deliver: 5400,
  eat: 13400,
  pay: 5100,
  clean: 4100,
  leave: 12400,
}
const flavors = { rabbit: 'carrotSoup', bear: 'pumpkinSoup', penguin: 'tomatoSoup' }
const guest = (id, table) => ({ id, table, seat: 2, recipe: flavors[id], helped: ['water'], flower: true })
const counts = []
for (const [index, id] of Object.keys(flavors).entries()) {
  const g = guest(id, index % 2)
  shift.guests = [g]
  let root,
    menuYaw,
    ears = [],
    turned = false,
    sipped = false,
    raised = false,
    bench = false
  for (const [phase, ms] of Object.entries(elapsed)) {
    Object.assign(g, { phase, since: time * 1000, until: time * 1000 + ms })
    const size = Math.ceil(ms * 0.024)
    for (let i = 0; i < size; i++) {
      const u = i / size
      time += (0.001 * ms) / size
      guests.sync(state, g.since + u * ms)
      guests.tick(time, ms / size / 1000, false, 1)
      root = scene.getObjectByName('guest:' + id)
      assert(root.visible)
      root.updateMatrixWorld(true)
      root.traverseVisible((o) => assert(o.matrixWorld.elements.every(Number.isFinite), id + ' ' + phase))
      if (
        (phase === 'arrive' && u > 0.545) ||
        (phase === 'seat' && u < 0.798) ||
        (phase === 'leave' && u > 0.19 && u < (id === 'bear' ? 0.98 : id === 'penguin' ? 0.355 : 0.574))
      ) {
        assert(nav.walkable(root.position.x, root.position.z), id + ' ' + phase + ' 踩入障碍 ' + u)
        assert(Math.abs(root.position.y - nav.height(root.position.x, root.position.z)) < 0.001)
      }
      if (phase === 'menu') {
        const cart = anchors.foodCart.position
        const direction = cart.clone().sub(root.position)
        if (u > 0.86) {
          menuYaw = root.rotation.y
          assert(Math.cos(menuYaw - Math.atan2(direction.x, direction.z)) > 0.99)
        }
      }
      if (phase === 'waiting') {
        const p = seat(anchors, 'foodTable' + g.table, g.seat)
        assert(Math.hypot(p.x - root.position.x, p.y - root.position.y, p.z - root.position.z) < 0.00001)
      }
      if (phase === 'deliver' && root.children[0].position.y > 0.018) raised = true
      if (phase === 'eat') {
        const bowl = scene.children.find(
          (obj) =>
            obj.visible && obj.userData.part === 'guest:' + id && obj.children[0]?.userData.part === 'serve'
        )?.children[0]
        assert(bowl?.visible)
        assert(bowl.position.y >= 0 && bowl.position.y < 0.235)
        if (bowl.rotation.x < -0.39 && bowl.position.y > 0.045) sipped = true
      }
      if (phase === 'leave' && u < 0.095) {
        assert(root.userData.seated, '挥手告别时先坐稳，让小猫走过')
      }
      if (phase === 'leave' && id === 'penguin' && u > 0.43 && u < 0.6) {
        const p = seat(anchors, 'foodBench', 1)
        bench = Math.hypot(root.position.x - p.x, root.position.z - p.z) < 0.0001
      }
      if (phase === 'seat' && u < 0.1) {
        const yaw = root.rotation.y
        turned ||= Math.cos(yaw - menuYaw) < 0.95
      }
      if (i === 8 && phase === 'arrive')
        root.traverse((o) => {
          if (o.userData.furRegion === 'ear') ears.push(o.rotation.z)
        })
    }
  }
  assert(sipped && turned, id)
  if (id === 'penguin') assert(raised && bench)
  else assert(ears.length === 2 && ears[0] !== ears[1])
  const fur = root.getObjectByName('furStrands')
  let face
  root.traverse((o) => {
    if (o.userData.furRegion === 'head') face = o
  })
  const indices = []
  for (const h of [98, 480, 1920]) {
    const renderer = { getDrawingBufferSize: (v) => v.set(1, h) }
    const camera = { projectionMatrix: { elements: [0, 0, 0, 0, 0, 1] } }
    face.onBeforeRender(renderer, scene, camera)
    indices.push(face.geometry.drawRange.count)
  }
  assert(indices[0] < indices[1] && indices[1] < indices[2])
  assert(fur.geometry.attributes.hairRoot.count === 49152)
  counts.push([id, indices.map((n) => n / 3)])
  shift.guests = []
  guests.sync(state, time * 1000)
  assert(!root.visible)
}
for (const hz of [24, 60, 120]) {
  const people = ['rabbit', 'bear'].map((id, i) => ({
    ...guest(id, i),
    phase: 'waiting',
    since: time * 1000,
    until: time * 1000 + 5000,
  }))
  shift.guests = people
  for (let i = 0; i < hz; i++) {
    time += 1 / hz
    guests.sync(state, time * 1000)
    guests.tick(time, 1 / hz, false, 1)
  }
  const roots = people.map((g) => scene.getObjectByName('guest:' + g.id))
  assert(roots[0].position.distanceTo(roots[1].position) > 1)
  assert.notEqual(
    roots[0].getObjectByName('furStrands').material,
    roots[1].getObjectByName('furStrands').material
  )
}
guests.dispose()
assert(!scene.getObjectByName('furStrands'))

// 真实小猫骨架和两桌分别走完整个班次。跟着服务端时间推进，不借用屏幕投影判断相交。
const chef = makeKitten()
scene.add(chef)
const staff = createCompanion(scene, chef, anchors)
const diners = createGuests(scene, anchors, staff.nav)
for (const table of [0, 1]) {
  for (const id of Object.keys(flavors)) {
    const g = guest(id, table)
    shift.id = id + table
    shift.startedAt = time * 1000
    const dt = 1 / 24
    for (const [phase, ms] of Object.entries({ open: 10100, ...elapsed })) {
      if (phase === 'waiting' || phase === 'cook') continue
      shift.guests = phase === 'open' ? [] : [g]
      Object.assign(g, { phase, since: time * 1000, until: time * 1000 + ms })
      for (let frame = 0; frame * dt * 1000 < ms; frame++) {
        if (frame % 12 === 0) {
          staff.sync(state, time * 1000, false, { weather: 'clear', season: 'summer' }, true)
          diners.sync(state, time * 1000)
        }
        staff.tick(time, dt, false, 0)
        diners.tick(time, dt, false, 1)
        const root = scene.getObjectByName('guest:' + id)
        if (root?.visible && chef.visible) {
          const { x, z } = root.position
          const gap = Math.hypot(chef.position.x - x, chef.position.z - z)
          assert(gap >= 0.5, [id, table, phase, '小猫与客人过近', gap].join(' '))
        }
        time += dt
      }
    }
  }
}
diners.dispose()
delete globalThis.document
console.log(
  '三种顾客的动线、落座、捧碗、耳朵或拍翅跳跃、长椅、双桌共存和资源释放通过。脸部远中近三角形数',
  counts
)
