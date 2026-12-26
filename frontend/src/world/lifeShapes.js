import * as T from 'three'
import { batch, cylinder, group, oval, place, ring, tau } from './shapes.js'

export const ivory = 0xfff4d6
export const oak = 0xb66b3e
export const cocoa = 0x764631
export const ink = 0x253b4b
export const gold = 0xffbc29
export const teal = 0x168983
export const flame = 0xff553c
export const pool = 0x49c9e0
export const sides = [-1, 1]

// 固定细节烘焙成一个网格，只有会独立运动的部件需要分开绘制。
export function model(parent, tag, x, y, z, build, yaw = 0) {
  const root = new T.Group()
  build(root)
  const result = place(parent, batch(root), x, y, z, yaw)
  result.userData.part = tag
  return result
}

export function rod(parent, color, from, to, bottom, top = bottom) {
  const a = new T.Vector3(...from)
  const direction = new T.Vector3(...to).sub(a)
  a.addScaledVector(direction, 0.5)
  const item = cylinder(parent, color, a.x, a.y, a.z, top, bottom, direction.length(), 8)
  item.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize())
  return item
}

// 海上礁台，所有摆件共享 y=0.33 的台面。宽度、纵深用半径表示。
export function islet(root, width, depth, top = 0x8bcf5a, surf = true) {
  const rock = group(root, 0, 0, 0)
  rock.scale.set(width, 1, depth)
  cylinder(rock, 0xf6c17b, 0, 0.04, 0, 0.93, 1.13, 0.28, 21)
  cylinder(rock, 0xffdf92, 0, 0.21, 0, 0.86, 0.96, 0.08, 21)
  cylinder(rock, top, 0, 0.28, 0, 0.79, 0.89, 0.1, 21)
  if (surf) ring(rock, 0xb5ffff, 0, 0.018, 0, 1.14, 0.016)
  for (let i = 0; i < 7; i++) {
    const t = i * 2.35
    const r = 0.09 + 0.069 * Math.cos(t * 3)
    oval(rock, i % 2 ? 0x96a6a3 : 0x7c969e, 0.99 * Math.cos(t), 0.106, 0.94 * Math.sin(t), r, r, 1.18 * r, true)
  }
}

export function evergreen(root, x, y, z, size) {
  const tree = group(root, x, y, z)
  tree.scale.setScalar(size)
  cylinder(tree, cocoa, 0, 0.28, 0, 0.044, 0.065, 0.56, 7)
  for (let level = 0; level < 3; level++) {
    const shade = [0x14745b, 0x209c63, 0x5abb59][level]
    cylinder(tree, shade, 0, 0.5 + level * 0.23, 0, 0.02, 0.369 - level * 0.062, 0.61, 10)
  }
}

export function grassTuft(root, x, z, scale) {
  const grass = group(root, x, 0.33, z)
  grass.scale.setScalar(scale)
  for (let i = 0; i < 5; i++) {
    const sprig = group(grass, 0, 0, 0, (i * tau) / 5)
    oval(sprig, i % 2 ? 0x64b432 : 0xaadd37, 0.09, 0.11, 0, 0.047, 0.18, 0.066, true).rotation.z = -0.78
  }
}
