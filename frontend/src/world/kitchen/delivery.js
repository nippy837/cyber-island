import { Vector3 } from 'three'
import { cylinder, ring } from '../shapes.js'
import { bead, cord } from '../interior/craft.js'
import { model } from '../lifeShapes.js'

// 托篮只属于行走姿态。送达时才申请摆桌，途中退出或断网，碗仍在料理库存。
export function deliveryBasket(rig) {
  const basket = model(rig.foreleg, null, 0, 0, 0, (p) => {
    cylinder(p, 0xba6527, 0, 0, 0, 0.117, 0.088, 0.104, 24)
    for (let i = 0; i < 6; i++)
      ring(p, i % 2 ? 0xd88d49 : 0xf7c578, 0, -0.044 + i * 0.018, 0, 0.09 + i * 0.0056, 0.008)
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10
      bead(p, 0xad6027, Math.sin(a) * 0.105, 0.001, Math.cos(a) * 0.105, 0.005, 0.055, 0.005)
    }
    ring(p, 0xffdfad, 0, 0.056, 0, 0.118, 0.01)
    cord(p, 0xcf8645, 0.008, [
      [-0.111, 0.053, 0],
      [-0.082, 0.12, 0],
      [0, 0.148, 0],
      [0.082, 0.12, 0],
      [0.111, 0.053, 0],
    ])
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.29
      bead(
        p,
        i % 2 ? 0xffeee0 : 0xce4732,
        0.099 * Math.sin(a),
        0.05,
        0.104 * Math.cos(a),
        0.019,
        0.015,
        0.023,
      )
    }
    cylinder(p, 0xfff4d6, 0, 0.059, 0, 0.085, 0.064, 0.023, 24)
    ring(p, 0x187e73, 0, 0.072, 0, 0.085, 0.006)
    cylinder(p, 0xef7c28, 0, 0.073, 0, 0.08, 0.08, 0.005, 24)
    for (const side of [-1, 1]) bead(p, 0x73a636, 0.018 * side, 0.08, 0.033, 0.02, 0.007, 0.012)
  })
  basket.castShadow = false
  basket.visible = false
  rig.basket = basket
}

// 优先从窗口或房门正前方接近。移动建筑后从新的局部坐标计算，拥挤时试两侧。
const point = new Vector3()
export function doorstep(nav, anchor, isCart) {
  if (!anchor?.visible) return
  for (const [side, front] of [
    [0, 1],
    [-0.65, 1],
    [0.65, 1],
    [-1.3, 0.12],
    [1.3, 0.12],
    [0, -1],
  ]) {
    const { x, z } = anchor.localToWorld(
      point.set(side * (isCart ? 1 : 1.5), 0, front * (isCart ? 1.04 : 1.77)),
    )
    const stop = nav.closest(x, z, 0.52)
    if (!stop) continue
    const safe = nav.landing(stop.x, stop.z)
    if (safe && Math.hypot(safe.x - x, safe.z - z) < 0.58) return safe
  }
}
