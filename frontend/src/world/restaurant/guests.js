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
const firstChoice = { rabbit: 'carrotSoup', bear: 'pumpkinSoup', penguin: 'tomatoSoup' }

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
  // 旧布局中拐角可能仅能从另一端接入网格。两边均不通时留在落点，不沿直线穿过房屋。
  const forward = nav.route(a, b)
  const points = forward ? [a, ...forward] : [b, ...(nav.route(b, a) || [])].reverse()
  if (points.length === 1) return () => ({ ...a, y: nav.height(a.x, a.z), yaw: atan2(b.x - a.x, b.z - a.z) })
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
  // 让出餐车右边的出菜位，小猫在这里接单，顾客站在菜单前。
  const menu = cart.localToWorld(new T.Vector3(0.21, 0, 1.53))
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
    yaw: turn(a.yaw ?? b.yaw, b.yaw, u),
  }
}
const turn = (a, b, u) => a + atan2(sin(b - a), cos(b - a)) * u
export function createGuests(parent, anchors, nav) {
  const pool = new Map()
  let service,
    friends,
    now = 0,
    origin = 0,
    previous = 0
  function sync(state, at) {
    service = state.farm?.kitchen?.restaurant?.shift
    friends = state.farm?.kitchen?.restaurant?.friends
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
    dt = clamp(Math.max(dt, time - previous), 0, 0.12)
    previous = time
    for (const g of service.guests) {
      const { avatar, root, meal, cup, water, flower, coins, boat, wake, shadow, path } = pool.get(g.id)
      const { chair, pier, stand } = path
      const phase = g.phase
      root.userData.phase = phase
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
          { ...pier, x: pier.x + sail * 5, z: pier.z + sail * 3, yaw: -0.83 },
          destination,
          s(u, 0.42, 0.54),
          0.354
        )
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
        // 坐着向小猫道别，等端走餐具的小猫先过，再从椅子上跳下来。
        const p = path.leave(s(u, 0.19, bridge ? 1 : resting ? 0.36 : 0.58))
        sit = 1 - s(u, 0.10, 0.185)
        pos = blend(chair, p, 1 - sit, 0.24)
        walk = 1 - sit
        wave = 1 - s(u, 0.075, 0.16)
        if (resting && u > 0.36) {
          const b = path.beach(s(u, 0.67, 0.8))
          if (u < 0.43) b.yaw = p.yaw
          sit = s(u, 0.36, 0.43) * (1 - s(u, 0.61, 0.67))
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
      root.userData.aboard = aboard
      root.userData.seated = sit > 0.84
      root.position.set(pos.x, pos.y + (aboard ? 0.034 + bob : 0), pos.z)
      const yawGap = turn(root.rotation.y, pos.yaw, 1) - root.rotation.y
      root.rotation.y += yawGap * (still ? 1 : 1 - Math.exp(-dt * 11))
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
      const obj=pool.get(g.id)
      if(!obj.waterGiven && g.helped.includes('water'))obj.thanks=t
      obj.waterGiven=g.helped.includes('water')
      const thankful=t-(obj.thanks??-3)
      const happy = thankful<1.55 ? 1-s(thankful,.91,1.55) : eating
        ? s(elapsed, 4.1, 5.8)
        : ['pay', 'clean', 'leave'].includes(phase) && g.recipe
          ? 1
          : 0
      const sip = (0.5 + 0.5 * sin(elapsed * (g.id === 'bear' ? 5 : 3))) * lift * s(elapsed, 2.4, 3.4)
      const favorite = g.recipe === (friends?.[g.id]?.favorite || firstChoice[g.id])
      const waiting = phase === 'waiting' || phase === 'cook' || (phase === 'leave' && u > 0.32 && sit > 0.5)
      let neighbor
      if (waiting && service.guests.length > 1) {
        const other = pool.get(service.guests.find((guest) => guest.id !== g.id)?.id)?.root
        if (other?.visible) {
          const facing = atan2(other.position.x - pos.x, other.position.z - pos.z)
          neighbor = turn(root.rotation.y, facing, 1) - root.rotation.y
        }
      }
      avatar.pose(t, {
        walk,
        sit,
        lift,
        happy,
        wave,
        waiting: waiting ? 1 : 0,
        dt,
        phase,
        still: still || !!service.pausedAt,
        u,
        turn: clamp(yawGap, -1, 1),
        elapsed,
        sip,
        favorite,
        neighbor,
        bowl: eating || phase === 'pay' ? cup.bowl : null,
      })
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
        cup.fill(eating ? 1 - s(elapsed, 2.8, 10.1) : 0, t, quality, 1, g.garnish)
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
