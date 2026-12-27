import * as T from 'three'
import { animal } from './animals.js'
import { seat, seatStatus } from './seats.js'
import { makeCup } from '../kitchen/simmer.js'
import { disposeFur } from '../fur.js'
import { model, rod } from '../lifeShapes.js'
import { box, oval, cylinder, group, ring, partGroup, contactShadows } from '../shapes.js'
import { gloss } from '../catDetails.js'
const { sin, cos, hypot, atan2, PI } = Math
const { clamp, lerp, smoothstep: s } = T.MathUtils

function launch(parent) {
  const boat = group(parent, 0, 0, 0)
  model(boat, null, 0, 0, 0, (p) => {
    oval(p, 0x994c21, 0, 0.079, 0, 0.414, 0.172, 0.681)
    oval(p, 0xe4a450, 0, 0.158, 0, 0.449, 0.129, 0.724)
    oval(p, 0x803d1c, 0, 0.2, 0, 0.387, 0.105, 0.649)
    for (const i of [-1, 0, 1])
      box(p, 0xe1a262, 0, 0.285, i * 0.342, 0.69 - 0.106 * Math.abs(i), 0.056, 0.216, 0.024)
    for (const i of [-1, 1]) {
      rod(p, 0x89452a, [0.18 * i, 0.373, -0.214], [0.66 * i, 0.109, 0.501], 0.024)
      oval(p, 0xf2b663, 0.636 * i, 0.12, 0.49, 0.088, 0.029, 0.181).rotation.y = i * 0.64
    }
  })
  const wake = ring(boat, 0xfffce1, 0, 0.034, 0, 0.74, 0.015)
  wake.scale.x = 0.74
  return { boat, wake }
}
function makeGuest(scene, id) {
  const root = partGroup(scene, 'guest:' + id)
  root.name = 'guest:' + id
  const avatar = animal(root, id)
  const shadow = contactShadows(scene, [[0, 0.009, 0, 0.33, 0.237]])
  const { boat, wake } = launch(scene)
  boat.userData.part = root.name
  const meal = partGroup(scene, root.name)
  const cup = makeCup(meal)
  cup.bowl.traverse((o) => {
    o.raycast = () => {}
  })
  cup.bowl.scale.setScalar(0.695)
  const coins = model(meal, null, 0.208, 0, -0.014, (p) => {
    for (let i = 0; i < 5; i++) {
      const a = i < 3 ? 0 : 0.083
      cylinder(p, 0xf6a124, a, 0.013 + (i % 3) * 0.022, 0.04 * (i > 2), 0.054, 0.054, 0.021, 18)
      cylinder(p, 0xffdc59, a, 0.024 + (i % 3) * 0.022, 0.04 * (i > 2), 0.045, 0.045, 0.004, 18)
    }
  })
  gloss(coins, 'gold')
  const water = model(meal, null, -0.189, 0, 0.041, (p) => {
    cylinder(p, 0xffefdc, 0, 0.063, 0, 0.057, 0.044, 0.123)
    cylinder(p, 0x5ac9eb, 0, 0.124, 0, 0.051, 0.049, 0.006)
    ring(p, 0x2b9c91, 0, 0.113, 0, 0.055, 0.007)
  })
  const flower = model(meal, null, 0.126, 0.034, 0, (p) => {
    rod(p, 0x65aa48, [0, 0, 0], [0, 0.24, 0], 0.006)
    for (let i = 0; i < 5; i++)
      oval(p, 0xff6f8c, 0.048 * sin(i * 1.257), 0.235 + 0.048 * cos(i * 1.257), 0, 0.033)
    oval(p, 0xffba16, 0, 0.235, 0.023, 0.028)
  })
  return { root, avatar, meal, cup, coins, water, flower, boat, wake, shadow }
}
function route(nav, a, b) {
  const points = [a, ...(nav.route(a, b) || [b])]
  const d = [0]
  for (let i = 1; i < points.length; ++i)
    d.push(d[i - 1] + hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z))
  return (u) => {
    const x = d.at(-1) * u
    let i = 1
    while (i < points.length - 1 && x > d[i]) i++
    const f = (x - d[i - 1]) / Math.max(0.0001, d[i] - d[i - 1]),
      p = points[i - 1],
      q = points[i]
    const at = { x: lerp(p.x, q.x, f), z: lerp(p.z, q.z, f), yaw: atan2(q.x - p.x, q.z - p.z) }
    at.y = nav.height(at.x, at.z)
    return at
  }
}

function itinerary(nav, anchors, g) {
  const table = anchors['foodTable' + g.table],
    cart = anchors.foodCart
  const chair = seat(anchors, 'foodTable' + g.table, g.seat)
  const shore = nav.landing(16.78, 4.15)
  const menu = cart.localToWorld(new T.Vector3(0.65, 0, 1.24))
  const stand = nav.landing(menu.x, menu.z)
  const approach = nav.landing(chair.x - 0.54 * sin(chair.yaw), chair.z - 0.54 * cos(chair.yaw))
  const pier = { x: 18.22, y: 0.31, z: 5.04 }
  const bridge = nav.landing(3.88, 1.32)
  const bench = seat(anchors, 'foodBench', 1)
  const near = nav.landing(bench.x + 0.68 * sin(bench.yaw), bench.z + 0.68 * cos(bench.yaw))
  return {
    chair,
    table,
    shore,
    pier,
    stand,
    bench,
    land: route(nav, shore, stand),
    toSeat: route(nav, stand, approach),
    leave: route(
      nav,
      approach,
      g.id === 'penguin' && anchors.foodBench.visible ? near : g.id === 'bear' ? bridge : shore
    ),
    beach: route(nav, near, shore),
  }
}
function blend(a, b, u, height = 0) {
  return {
    x: lerp(a.x, b.x, u),
    y: lerp(a.y, b.y, u) + height * sin(u * PI),
    z: lerp(a.z, b.z, u),
    yaw: b.yaw,
  }
}
const turn = (a, b, u) => a + atan2(sin(b - a), cos(b - a)) * u
export function createGuests(parent, anchors, nav) {
  const pool = new Map()
  let service,
    now = 0,
    origin = 0,
    previous = 0
  function sync(state, at) {
    service = state.farm?.kitchen?.restaurant?.shift
    now = service?.pausedAt || at
    origin = performance.now()
    for (const [id, obj] of pool) {
      const g = service?.guests.find((o) => o.id === id)
      if (!g) {
        for (const o of [obj.root, obj.shadow, obj.meal, obj.boat]) o.visible = false
        obj.path = null
      }
    }
    for (const g of service?.guests || []) {
      if (!pool.has(g.id)) pool.set(g.id, makeGuest(parent, g.id))
      const obj = pool.get(g.id)
      if (!obj.path || obj.shift !== service.id || obj.table !== g.table) {
        obj.path = itinerary(nav, anchors, g)
        obj.shift = service.id
        obj.table = g.table
      }
    }
  }
  function tick(time, dt, still, quality, camera) {
    if (!service?.guests.length) return
    const at = now + (service.pausedAt ? 0 : performance.now() - origin)
    const far = camera?.position && camera.projectionMatrix.elements[5] < 0.19
    if (!still && time - previous < (far ? 0.064 : quality < 0.28 ? 0.031 : 0)) return
    previous = time
    for (const g of service.guests) {
      const { avatar, root, meal, cup, water, flower, coins, boat, wake, shadow, path } = pool.get(g.id)
      const { chair, pier, stand } = path
      const phase = g.phase
      const reservation = seatStatus(service, g.table, g.seat)
      const u = clamp((at - g.since) / Math.max(1, g.until - g.since), 0, 1)
      const elapsed = Math.max(0, (at - g.since) / 1000)
      const t = still ? 0 : (at - service.startedAt) / 1000
      let pos = chair,
        walk = 0,
        sit = 1,
        wave = 0
      let sail = 0,
        aboard = false
      if (phase === 'arrive') {
        sit = 0
        sail = 1 - s(u, 0, 0.42)
        aboard = u <= 0.42
        const destination = path.land(s(u, 0.54, 1))
        pos = blend(
          { ...pier, x: pier.x + sail * 5, z: pier.z + sail * 3 },
          destination,
          s(u, 0.42, 0.54),
          0.354
        )
        if (aboard) pos.yaw = -0.83
        walk = s(u, 0.52, 0.61) * (1 - s(u, 0.91, 1))
        wave = s(u, 0.17, 0.24) * (1 - s(u, 0.31, 0.39))
      } else if (phase === 'menu') {
        sit = 0
        pos = {
          ...path.toSeat(0),
          yaw: atan2(anchors.foodCart.position.x - stand.x, anchors.foodCart.position.z - stand.z),
        }
      } else if (phase === 'seat') {
        const a = path.toSeat(s(u, 0, 0.84))
        sit = s(u, 0.81, 1)
        pos = blend(a, chair, sit, 0.245)
        pos.yaw = turn(a.yaw, chair.yaw, s(u, 0.76, 1))
        walk = 1 - s(u, 0.75, 0.9)
      } else if (phase === 'leave') {
        const resting = g.id === 'penguin' && anchors.foodBench.visible,
          bridge = g.id === 'bear'
        const p = path.leave(s(u, 0.09, bridge ? 1 : resting ? 0.32 : 0.58))
        sit = 1 - s(u, 0, 0.085)
        pos = blend(chair, p, 1 - sit, 0.24)
        walk = 1 - sit
        wave = 1 - s(u, 0.08, 0.19)
        if (resting && u > 0.32) {
          const b = path.beach(s(u, 0.67, 0.8))
          sit = s(u, 0.32, 0.39) * (1 - s(u, 0.61, 0.67))
          pos = blend(b, path.bench, sit, 0.17)
          walk = 1 - sit
        }
        if (!bridge) {
          const start = resting ? 0.8 : 0.58
          const lift = s(u, start, start + 0.082)
          sail = s(u, start + 0.082, 1)
          aboard = lift === 1
          pos = blend(pos, { ...pier, x: pier.x + sail * 5, z: pier.z + sail * 3, yaw: 0.23 }, lift, 0.267)
          walk *= 1 - lift
          wave = Math.max(wave, lift)
        }
      }
      root.visible = true
      boat.visible = phase === 'arrive' || (phase === 'leave' && g.id !== 'bear')
      if (phase === 'leave' && sail === 0) sail = 1 - s(u, 0, 0.51)
      const bob = 0.027 * sin(t * 3.7)
      if (boat.visible) {
        boat.position.set(pier.x + sail * 5, 0.036 + bob, pier.z + sail * 3)
        boat.rotation.set(0.026 * sin(t * 3), 1.01, 0.046 * cos(t * 3.7))
        wake.scale.y = 1.04 + 0.09 * sin(t * 3.8)
      }
      root.position.set(pos.x, pos.y + (aboard ? 0.034 + bob : 0), pos.z)
      root.rotation.y = turn(root.rotation.y, pos.yaw, still ? 1 : 1 - Math.exp(-dt * 11))
      root.scale.setScalar(
        phase === 'leave'
          ? Math.max(0.001, 1 - s(u, 0.965, 1))
          : phase === 'arrive'
            ? Math.max(0.001, s(u, 0, 0.051))
            : 1
      )
      shadow.visible = !aboard
      shadow.position.copy(root.position)
      const eating = phase === 'eat'
      const lift = eating ? s(elapsed, 0.87, 2.44) * (1 - s(elapsed, 9.8, 11.51)) : 0
      const happy = eating
        ? s(elapsed, 4.1, 5.8)
        : ['pay', 'clean', 'leave'].includes(phase) && g.recipe
          ? 1
          : 0
      avatar.pose(t, walk, sit, lift, happy, wave, phase === 'waiting' || phase === 'cook' ? 1 : 0)
      meal.visible = reservation === 'occupied' || reservation === 'dirty'
      if (!meal.visible) continue
      meal.position.copy(path.table.position)
      meal.position.y += 0.579
      meal.rotation.y = chair.yaw
      meal.translateZ(-0.245)
      water.visible = g.helped.includes('water')
      flower.visible = !!g.flower
      coins.visible = phase === 'pay' && u < 0.85
      cup.bowl.visible = eating || (phase === 'pay' && u < 0.83)
      if (cup.bowl.visible) {
        cup.recipe?.(g.recipe)
        const sip = (0.5 + 0.5 * sin(elapsed * (g.id === 'bear' ? 5 : 3))) * lift
        cup.bowl.position.set(0, lift * 0.019 + 0.017 * sip, -lift * 0.048)
        cup.bowl.rotation.x = -0.5 * sip
        cup.fill(eating ? 1 - s(elapsed, 2.8, 10.1) : 0, t, quality)
      }
    }
  }
  return {
    sync,
    tick,
    dispose() {
      for (const a of pool.values()) disposeFur(a.avatar.body)
    },
  }
}
