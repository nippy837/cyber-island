import * as T from 'three'
import { batch, group, oval, cylinder, place, box } from './shapes.js'
import { makeDecoration } from './decorations.js'

const colors = [0x2a9ab4, 0xef7751, 0xe2a629, 0x49a572, 0x9069db, 0xd3689b]
function traveler(parent, index) {
  const root = group(parent, 0, 0, 0)
  const body = new T.Group()
  const hat = colors[index]
  const skin = 0xffcc9a
  oval(body, hat, 0, 0.32, 0, 0.15, 0.18, 0.12)
  oval(body, skin, 0, 0.59, 0.02, 0.23, 0.215, 0.205)
  oval(body, 0x5c3524, 0, 0.66, -0.04, 0.241, 0.19, 0.213)
  cylinder(body, hat, 0, 0.796, 0, 0.19, 0.26, 0.105)
  cylinder(body, 0xffe7ab, 0, 0.735, 0, 0.294, 0.293, 0.04)
  cylinder(body, 0xf8faf7, 0, 0.441, 0, 0.146, 0.157, 0.045)
  for (const sign of [-1, 1]) {
    oval(body, 0x402619, sign * 0.085, 0.6, 0.214, 0.022, 0.034, 0.017)
    oval(body, 0xff8e79, sign * 0.134, 0.55, 0.182, 0.045, 0.021, 0.018)
    oval(body, skin, sign * 0.215, 0.598, 0, 0.054)
  }
  oval(body, 0x8a4437, 0, 0.535, 0.222, 0.026, 0.012, 0.008)
  box(body, 0xd68935, 0, 0.338, -0.121, 0.235, 0.266, 0.118, 0.043)
  const figure = group(root, 0, 0, 0)
  const torso = batch(body)
  figure.add(torso)
  const legs = [],
    arms = []
  for (const side of [-1, 1]) {
    const leg = group(figure, side * 0.08, 0.221, 0)
    oval(leg, 0x344965, 0, -0.087, 0, 0.06, 0.106, 0.062)
    oval(leg, 0x895440, 0, -0.163, 0.022, 0.07, 0.055, 0.095)
    legs.push(leg)
    const arm = group(figure, side * 0.131, 0.391, 0)
    oval(arm, hat, 0, -0.06, 0, 0.063, 0.114, 0.055)
    oval(arm, skin, 0, -0.151, 0, 0.052)
    arms.push(arm)
  }
  return { root, figure, arms, legs }
}

// 在线角色与船只只占用同岛时的绘制开销。每个槽位复用模型，挥手由服务器同步。
export function createHarbor(parent) {
  const slots = []
  let hull
  function create(index) {
    const actor = traveler(parent, index)
    if (!hull) hull = batch(makeDecoration('boat'))
    actor.boat = place(actor.root, hull.clone(), 0, 0.02, 0)
    actor.boat.scale.setScalar(0.55)
    actor.root.traverse((mesh) => {
      mesh.castShadow = false
    })
    return actor
  }
  function sync(people, host, time) {
    const active = people.some((p) => p.username !== host) ? people.slice(0, colors.length) : []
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
          slot = create(slots.length)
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
      slot.wave = person.waving
    }
  }
  return {
    sync,
    tick(time, still) {
      slots.forEach((slot, i) => {
        const { root, boat, legs, arms, figure } = slot
        if (!root.visible) return
        const t = still ? 10 : time - slot.since
        const sail = slot.isOwner ? 1 : T.MathUtils.smoothstep(t, 0, 1.65)
        const walk = slot.isOwner ? 1 : T.MathUtils.smoothstep(t, 1.6, 3.28)
        const side = i % 2 ? 1 : -1
        const berth = side * (1.38 + Math.floor(i / 2) * 1.2)
        const shore = side * (0.58 + Math.floor(i / 2) * 0.62) + 0.03
        boat.position.set(
          berth + (1 - sail) * side * 3.8,
          0.028 + 0.027 * Math.cos(time * 2 + i),
          5.28 + (1 - sail) * 4,
        )
        boat.rotation.set(0, side * 1.07, 0.044 * Math.sin(time * 2.2 + i))
        const jump = Math.sin(Math.min(1, walk * 2.3) * Math.PI)
        const step = Math.sin(t * 16) * Math.sin(walk * Math.PI)
        figure.position.set(
          T.MathUtils.lerp(boat.position.x, shore, walk),
          0.25 + 0.49 * jump + 0.042 * Math.abs(step),
          T.MathUtils.lerp(boat.position.z, 3.18 - 0.15 * Math.abs(shore), walk),
        )
        figure.rotation.y = (1 - walk) * Math.PI + side * -0.22 + 0.08 * Math.sin(time + i)
        legs[0].rotation.x = step * 0.58
        legs[1].rotation.x = -step * 0.58
        arms[0].rotation.z = -(slot.wave ? 2.34 + 0.42 * Math.sin(time * 9) : 0.28)
        arms[1].rotation.z = 0.34 + 0.08 * Math.sin(time * 3 + i)
        arms[0].rotation.x = -0.41 * step
        arms[1].rotation.x = 0.41 * step
      })
    },
  }
}
