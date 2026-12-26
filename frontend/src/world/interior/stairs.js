import * as T from 'three'
import { box, contactShadows, cylinder, group, oval, ring } from '../shapes.js'
import { model, rod, sides } from '../lifeShapes.js'
import { bead, cream, gilt, pine, station, walnut, wood } from './craft.js'
import { finish } from './finish.js'

// 扶手和方向牌也能点，避免小屏上必须点中某一级踏板。
function sign(p, x, y, z, up) {
  const plate = group(p, x, y, z, up ? -0.24 : 0.24)
  rod(plate, walnut, [0, -0.29, 0], [0, 0.018, 0], 0.032)
  cylinder(plate, pine, 0, 0, 0.018, 0.152, 0.152, 0.038, 24).rotation.x = Math.PI / 2
  ring(plate, gilt, 0, 0, 0.041, 0.147, 0.012).rotation.x = 0
  const arrow = up ? 1 : -1
  rod(plate, cream, [0, -0.087 * arrow, 0.046], [0, 0.087 * arrow, 0.046], 0.017)
  for (const s of sides) rod(plate, cream, [0, 0.086 * arrow, 0.046], [0.075 * s, 0.01 * arrow, 0.046], 0.017)
}

export function stairway(parent, up) {
  const root = station(
    parent,
    up ? 'up' : 'down',
    up ? 2.513 : -1.401,
    up ? 1.969 : 1.849,
    up ? -0.064 : 0.126
  )
  // 最高的栏杆靠左，给水族箱低角度近景留出完整视线。
  if (up) root.scale.set(-1, 0.793, 1)
  const steps = model(root, null, 0, 0, 0, (p) => {
    box(p, walnut, 0, 0.046, 0, 1.301, 0.074, 0.768, 0.029)
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.211
      const y = 0.124 + i * (up ? 0.142 : 0.042)
      box(p, up ? wood : 0x56301c, x, y / 2, 0, 0.208, y, 0.717, 0.014)
      box(p, up ? 0xf2bd81 : 0xa36043, x, y, 0, 0.226, 0.055, 0.759, 0.019)
      if (up && i > 1) {
        box(p, pine, x, 0.131, 0.359, 0.163, 0.163, 0.017, 0.021)
        bead(p, gilt, x, 0.125, 0.38, 0.022)
      }
    }
    for (const s of sides) {
      const back = s < 0 ? -0.55 : 0.554
      const height = up ? (s < 0 ? 0.53 : 1.265) : 0.538
      cylinder(p, walnut, back, height / 2, -0.324, 0.033, 0.043, height)
      oval(p, gilt, back, height, -0.324, 0.049)
      if (!up) {
        rod(p, wood, [back, 0.034, 0.328], [back, 0.423, 0.328], 0.036)
        rod(p, wood, [back, 0.415, 0.328], [back, 0.538, -0.324], 0.034)
      }
    }
    rod(p, wood, [-0.55, 0.535, -0.324], [0.554, up ? 1.265 : 0.535, -0.324], 0.039)
    sign(p, 0.549, up ? 1.164 : 0.728, 0.307, up)
  })
  finish(parent, steps)
  // 扶手与踏板之间的空隙也响应触摸，不要求小屏准确命中细杆。
  const landing = new T.Mesh(
    new T.BoxGeometry(1.279, up ? 0.437 : 0.294, 0.723),
    new T.MeshBasicMaterial({ visible: false })
  )
  landing.position.y = up ? 0.537 : 0.288
  landing.rotation.z = up ? 0.477 : 0.151
  root.add(landing)
  contactShadows(root, [[0, 0.012, 0, 0.99, 0.61]])
  return root
}
