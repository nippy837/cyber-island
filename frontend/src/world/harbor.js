import * as T from 'three'
import { coast, turf, footprint, overlaps, reserved, sand as shoreline } from '../decor/placement.js'
import placements from '../decor/placements.json' with { type: 'json' }
import { districts, islands } from './archipelago.js'
import { pathHeight } from './footpath.js'
import { batch, group, place } from './shapes.js'
import { makeDecoration } from './decorations.js'
import { createKittenFactory } from './companion.js'
import { createTraveler } from './traveler.js'

// 泊位沿真实岸线向码头两侧展开，不把沙滩、船只或登岛小猫绑定到原来的南岸。
function landings(anchors, count) {
  const { x, z } = anchors.jetty.position
  const { rx, rz } = islands.home
  const start = Math.atan2(z / rz, x / rx)
  const taken = []
  for (const [id, obj] of Object.entries(anchors)) {
    if (!placements[id] || !obj.visible) continue
    taken.push(footprint(id, obj.position.x, obj.position.z, obj.rotation.y))
  }
  function clear(x, z, radius) {
    const shape = { ax: x, az: z, bx: x, bz: z, radius }
    return taken.some((a) => overlaps(a, shape)) ? null : shape
  }
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? 1 : -1
    const offset = (1 + Math.floor(i / 2)) * 0.196
    let best,
      score = Infinity
    for (let j = 0; j < 88; j++) {
      const a = start - side * (offset + 0.041 * j)
      const r = coast(a)
      const dx = rx * r * Math.cos(a),
        dz = rz * r * Math.sin(a)
      // 预留整条进港航线，避免码头搬到东侧时穿过木桥或相邻岛屿。
      const lane = { ax: dx * 0.87, az: dz * 0.87, bx: dx * 2.21, bz: dz * 2.21, radius: 0.48 }
      if (
        reserved(lane) ||
        districts.some(
          (area) =>
            area.id !== 'home' && [1.24, 1.7, 2.21].some((d) => shoreline(dx * d, dz * d, area, -0.72) < 1),
        )
      )
        continue
      const water = clear(dx * 1.24, dz * 1.24, 0.51)
      for (const depth of [0.865, 0.897, 0.929]) {
        const tx = dx * depth,
          tz = dz * depth
        const sand = clear(tx, tz, 0.264)
        const cost =
          j +
          (turf(tx, tz) < 1.05 ? 48 : 0) +
          (water ? 0 : 64) +
          (sand ? 0 : 92) +
          (taken.some((a) => overlaps(a, lane)) ? 42 : 0)
        if (cost >= score) continue
        score = cost
        best = { x: tx, z: tz, y: pathHeight(tx, tz), dx, dz, sand, water }
      }
      if (score <= j) break
    }
    // 支路被新岛完全围住时仍可在当前码头显示同岛访客，不穿水面。
    if (!best) {
      const heading = anchors.jetty.rotation.y
      const distance = 0.22 + i * 0.301
      return {
        x: x + Math.sin(heading) * distance,
        z: z + Math.cos(heading) * distance,
        y: 0.341,
        dx: 0,
        dz: 0,
        docked: true,
      }
    }
    if (best.sand) taken.push(best.sand)
    if (best.water) taken.push(best.water)
    return best
  })
}

// 在线角色与船只只占用同岛时的绘制开销。每个槽位复用模型，挥手由服务器同步。
export function createHarbor(parent, anchors) {
  const slots = []
  const kitten = createKittenFactory()
  const { jetty } = anchors
  let hull, moorings, berthX, berthZ, heading
  function create() {
    const root = group(parent, 0, 0, 0)
    const actor = { root, ...createTraveler(root, kitten) }
    if (!hull) hull = batch(makeDecoration('boat'))
    actor.boat = place(actor.root, hull.clone(), 0, 0.02, 0)
    actor.boat.scale.setScalar(0.55)
    actor.root.traverse((mesh) => {
      mesh.castShadow = false
    })
    return actor
  }
  function sync(people, host, time) {
    const active = people.some((p) => p.username !== host) ? people.filter((p) => !p.cooking).slice(0, 6) : []
    for (const slot of slots) {
      if (!active.some((p) => p.username === slot.name) || slot.host !== host) {
        slot.root.visible = false
        slot.name = null
      }
    }
    if (active.length) moorings = null
    for (const person of active) {
      let slot = slots.find((s) => s.name === person.username)
      if (!slot) {
        slot = slots.find((s) => !s.name)
        if (!slot) {
          slot = create()
          slots.push(slot)
        }
        slot.root.visible = true
        slot.name = person.username
        slot.host = host
        slot.since = time
        slot.isOwner = host === slot.name
        slot.boat.visible = !slot.isOwner
        slot.root.userData.part = 'person:' + person.username
      }
      slot.sync(person.avatar, person.outfit)
      slot.wave = person.waving
    }
  }
  return {
    sync,
    tick(time, still) {
      if (!slots.length || !slots.some((slot) => slot.root.visible)) return
      const { x, z } = jetty.position
      if (!moorings || berthX !== x || berthZ !== z || heading !== jetty.rotation.y) {
        moorings = landings(anchors, slots.length)
        berthX = x
        berthZ = z
        heading = jetty.rotation.y
      }
      slots.forEach((slot, i) => {
        const { root, boat, figure } = slot
        if (!root.visible) return
        const clock = still ? 0 : time + i
        const landing = moorings[i]
        boat.visible = !slot.isOwner && !landing.docked
        const t = still || landing.docked ? 10 : time - slot.since
        const sail = slot.isOwner ? 1 : T.MathUtils.smoothstep(t, 0, 1.65)
        const walk = slot.isOwner ? 1 : T.MathUtils.smoothstep(t, 1.6, 3.28)
        const side = i % 2 ? 1 : -1
        const distance = 1.24 + (1 - sail) * 0.97
        boat.position.set(landing.dx * distance, 0.028 + 0.027 * Math.cos(clock * 2), landing.dz * distance)
        boat.rotation.set(
          0,
          Math.atan2(landing.dz, -landing.dx) + 0.43 * side * sail,
          0.044 * Math.sin(clock * 2.2),
        )
        const jump = Math.sin(Math.min(1, walk * 2.3) * Math.PI)
        const step = Math.sin(t * 16) * Math.sin(walk * Math.PI)
        figure.position.set(
          T.MathUtils.lerp(boat.position.x, landing.x, walk),
          T.MathUtils.lerp(0.25, landing.y, walk) + 0.49 * jump + 0.042 * Math.abs(step),
          T.MathUtils.lerp(boat.position.z, landing.z, walk),
        )
        figure.rotation.y = (1 - walk) * Math.PI + side * -0.22 + 0.08 * Math.sin(clock)
        slot.pose(step, slot.wave, clock)
      })
    },
  }
}
