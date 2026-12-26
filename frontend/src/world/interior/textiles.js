import * as T from 'three'
import { box, cylinder, group, mesh, oval, ring, tau } from '../shapes.js'
import { model, sides } from '../lifeShapes.js'
import { bead, cider, cream, gilt, mint, pine, star, station, walnut, wood } from './craft.js'
import { finish } from './finish.js'

// 将均匀网格投向超椭球，让靠垫鼓起、边角收紧。用解析法线保持分面交接光滑。
export function cushion(p, color, w, h, d, power, tuft = false) {
  const a = w / 2,
    b = h / 2,
    c = d / 2
  const g = new T.BoxGeometry(2, 2, 2, tuft ? 22 : 10, tuft ? 12 : 8, 6)
  const { position, normal } = g.attributes
  const n = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(position, i)
    const k = (Math.abs(n.x) ** power + Math.abs(n.y) ** power + Math.abs(n.z) ** power) ** (-1 / power)
    const x = n.x * k,
      y = n.y * k,
      z = n.z * k
    n.set(x ** (power - 1) / a, y ** (power - 1) / b, z ** (power - 1) / c).normalize()
    let depth = z * c
    if (tuft && z > 0.55) {
      const dx = (Math.abs(x) * a - 0.22) * Math.sign(x),
        dy = y * b
      const dip = Math.exp(-125 * (dx * dx + dy * dy)) * 0.038
      depth -= dip
      n.x -= 250 * dip * dx
      n.y -= 250 * dip * dy
      n.normalize()
    }
    position.setXYZ(i, x * a, y * b, depth)
    normal.setXYZ(i, n.x, n.y, n.z)
  }
  return mesh(p, g, color, 0, 0, 0)
}

// 包边沿同一个截面缝合，不能在圆角处悬空。
export function piping(p, color, w, h, power, r, z = 0) {
  const points = Array.from({ length: 40 }, (_, i) => {
    const x = Math.cos((i * tau) / 40),
      y = Math.sin((i * tau) / 40)
    const k = (Math.abs(x) ** power + Math.abs(y) ** power) ** (-1 / power)
    return new T.Vector3(x * k * w * 0.5, y * k * h * 0.5, z)
  })
  const path = new T.CatmullRomCurve3(points, true)
  mesh(p, new T.TubeGeometry(path, 56, r, 5, true), color, 0, 0, 0)
}

function pillow(p, side) {
  const accent = side > 0 ? gilt : wood
  const cloth = side > 0 ? cider : cream
  const seam = side > 0 ? 0xe96850 : 0xe8b465
  const pillow = group(p, side * 0.679, 0.773, 0.058, -side * 0.39)
  pillow.rotation.z = -side * 0.188
  pillow.rotation.x = -0.31
  cushion(pillow, cloth, 0.473, 0.45, 0.235, 4)
  piping(pillow, seam, 0.473, 0.45, 4, 0.009)
  // 小针脚沿布面绕一圈。徽章略微凸起让缝线有自己的阴影。
  for (let i = 0; i < 32; i++) {
    const t = (i * tau) / 32
    const x = Math.cos(t),
      y = Math.sin(t)
    const k = (x ** 4 + y ** 4) ** -0.25
    const stitch = bead(pillow, seam, 0.171 * x * k, 0.166 * y * k, 0.108, 0.01, 0.0036, 0.003)
    stitch.rotation.z = Math.atan2(-(x ** 3), y ** 3)
  }
  if (side > 0) {
    star(pillow, 0x9d2030, 0, 0.001, 0.116, 0.11)
    star(pillow, accent, 0, 0.002, 0.122, 0.096)
    for (const s of sides) bead(pillow, cream, 0.109 * s, 0.069, 0.111, 0.009)
  } else {
    for (const [x, y] of [
      [-0.073, 0.043],
      [0, 0.086],
      [0.073, 0.043],
    ])
      oval(pillow, accent, x, y, 0.115, 0.028, 0.035, 0.012).rotation.z = -x * 5
    oval(pillow, accent, 0, -0.042, 0.118, 0.066, 0.044, 0.012)
    for (const s of sides) bead(pillow, accent, 0.022 * s, -0.025, 0.117, 0.029, 0.032, 0.011)
  }
}

export function sofa(scene) {
  const root = station(scene, 'sofa', 0.148, -1.57, 0)
  const seat = model(root, null, 0, 0, 0, (p) => {
    for (const s of sides) {
      for (const front of sides) {
        cylinder(p, walnut, s * 1.003, 0.11, 0.332 * front, 0.082, 0.048, 0.209, 10)
        ring(p, gilt, s * 1.003, 0.08, 0.332 * front, 0.053, 0.012)
      }
    }
    box(p, 0x15574d, 0, 0.268, 0, 2.467, 0.285, 1.033, 0.118)
    box(p, walnut, 0, 0.183, 0, 2.353, 0.108, 1.003, 0.043)
    box(p, 0x196558, 0, 0.644, -0.381, 2.37, 0.897, 0.318, 0.147).rotation.x = -0.13
    for (const s of sides) {
      const pad = group(p, s * 0.491, 0.46, 0.12)
      pad.rotation.x = -Math.PI / 2
      cushion(pad, 0x3d9983, 0.985, 0.86, 0.209, 8)
      piping(pad, 0x68b09a, 0.985, 0.86, 8, 0.009)
      const arm = group(p, s * 1.097, 0.507, 0.055)
      arm.rotation.y = (Math.PI / 2) * s
      cushion(arm, 0x23826e, 1.017, 0.582, 0.299, 6)
      const rear = group(p, s * 0.49, 0.805, -0.216)
      rear.rotation.x = -0.177
      cushion(rear, mint, 0.98, 0.556, 0.208, 6, true)
      piping(rear, 0x6ca88b, 0.98, 0.556, 6, 0.009)
      for (const delta of sides) {
        oval(rear, pine, delta * 0.22, 0, 0.073, 0.033, 0.033, 0.014)
        bead(rear, 0x438e74, delta * 0.22, 0.002, 0.084, 0.018, 0.018, 0.005)
      }
      pillow(p, s)
    }
  })
  finish(scene, seat, true)
  const { position, color, normal } = seat.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(position.getX(i)),
      y = position.getY(i),
      z = position.getZ(i)
    const recess = Math.min(1, Math.abs(y - 0.56) * 7)
    const shadow = Math.exp(-((x - 0.68) ** 2 * 12 + (z - 0.07) ** 2 * 18))
    const amount =
      0.36 * (1 - recess) * Math.min(1, Math.max(0, 0.22 - z) * 4) +
      0.47 * shadow * Math.max(0, normal.getY(i)) * (y < 0.574 ? 1 : 0)
    color.setXYZ(
      i,
      color.getX(i) * (1 - amount),
      color.getY(i) * (1 - amount),
      color.getZ(i) * (1 - 0.9 * amount)
    )
  }
  return root
}
