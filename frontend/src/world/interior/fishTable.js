import { createAquarium } from '../aquarium.js'
import { box, cylinder, contactShadows, group } from '../shapes.js'
import { model, sides } from '../lifeShapes.js'
import { bead, gilt, honey, pine, station, walnut, wood } from './craft.js'
import { finish } from './finish.js'

export function fishTable(parent) {
  const consoleTable = group(parent, 0, 0, 0, 0.34)
  consoleTable.userData.part = 'room:aquarium'
  const frame = model(consoleTable, null, 0, 0, 0, (p) => {
    for (const s of sides) {
      for (const z of sides) {
        cylinder(p, walnut, s * 0.442, 0.105, z * 0.217, 0.05, 0.038, 0.197, 10)
        cylinder(p, gilt, s * 0.442, 0.049, z * 0.217, 0.045, 0.042, 0.028, 10)
      }
    }
    box(p, wood, 0, 0.329, 0, 1.091, 0.373, 0.588, 0.033)
    box(p, walnut, 0, 0.332, 0.284, 1.016, 0.318, 0.047, 0.02)
    box(p, honey, 0, 0.535, 0, 1.19, 0.084, 0.678, 0.032)
    for (const s of sides) {
      box(p, pine, 0.248 * s, 0.334, 0.309, 0.473, 0.279, 0.035, 0.018)
      box(p, 0x225656, 0.248 * s, 0.335, 0.329, 0.397, 0.201, 0.009, 0.011)
      bead(p, gilt, 0.104 * s, 0.344, 0.356, 0.028)
    }
  })
  finish(parent, frame)
  contactShadows(consoleTable, [
    [0, 0.013, 0, 0.833, 0.523],
    [0, 0.573, 0, 0.656, 0.344],
  ])
  // 相机只用缸体计算取景，点击下方的柜门沿父节点同样能找到鱼缸。
  const tank = station(consoleTable, 'aquarium', 0, 0, 0)
  tank.position.y = 0.577
  const fish = createAquarium(tank)
  return {
    ...fish,
    sync(state, spot) {
      tank.userData.spot = spot
      consoleTable.position.fromArray(spot.cabinet)
      fish.sync(state)
    },
  }
}
