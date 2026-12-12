import * as T from 'three'
import { batch, group, place } from './shapes.js'
import { makeDecoration } from './decorations.js'
import { createKittenFactory } from './companion.js'
import { createTraveler } from './traveler.js'

// 依次在栈桥两侧靠岸，避开桥桩和沙滩球。
const landings = [
  [-0.73, 3.36],
  [1.03, 3.38],
  [-1.47, 3.73],
  [1.8, 3.24],
  [-2.28, 3.22],
  [2.56, 2.98],
]

// 在线角色与船只只占用同岛时的绘制开销。每个槽位复用模型，挥手由服务器同步。
export function createHarbor(parent) {
  const slots = []
  const kitten = createKittenFactory()
  let hull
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
    const active = people.some((p) => p.username !== host) ? people.slice(0, landings.length) : []
    for (const slot of slots) {
      if (!active.some((p) => p.username === slot.name) || slot.host !== host) {
        slot.root.visible = false
        slot.name = null
      }
    }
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
      slots.forEach((slot, i) => {
        const { root, boat, figure } = slot
        if (!root.visible) return
        const clock = still ? 0 : time + i
        const t = still ? 10 : time - slot.since
        const sail = slot.isOwner ? 1 : T.MathUtils.smoothstep(t, 0, 1.65)
        const walk = slot.isOwner ? 1 : T.MathUtils.smoothstep(t, 1.6, 3.28)
        const side = i % 2 ? 1 : -1
        const berth = side * (1.38 + Math.floor(i / 2) * 1.2)
        const [shore, depth] = landings[i]
        boat.position.set(
          berth + (1 - sail) * side * 3.8,
          0.028 + 0.027 * Math.cos(clock * 2),
          5.28 + (1 - sail) * 4,
        )
        boat.rotation.set(0, side * 1.07, 0.044 * Math.sin(clock * 2.2))
        const jump = Math.sin(Math.min(1, walk * 2.3) * Math.PI)
        const step = Math.sin(t * 16) * Math.sin(walk * Math.PI)
        figure.position.set(
          T.MathUtils.lerp(boat.position.x, shore, walk),
          0.25 + 0.49 * jump + 0.042 * Math.abs(step),
          T.MathUtils.lerp(boat.position.z, depth, walk),
        )
        figure.rotation.y = (1 - walk) * Math.PI + side * -0.22 + 0.08 * Math.sin(clock)
        slot.pose(step, slot.wave, clock)
      })
    },
  }
}
