import * as T from 'three'
import { batch, box, cylinder, oval } from './shapes.js'

// 同一座岛的纪念树共用几何体和材质，每棵树只增加一个绘制调用。
export function memorialTree() {
  const tree = new T.Group()
  cylinder(tree, 0x875034, 0, 0.37, 0, 0.04, 0.092, 0.74, 9)
  for (const direction of [-1, 1]) {
    cylinder(tree, 0x985738, 0.1 * direction, 0.52, 0, 0.035, 0.052, 0.37, 8).rotation.z = -direction * 0.78
    oval(tree, 0xef839f, 0.225 * direction, 0.76, 0, 0.241, 0.226, 0.219, true)
    oval(tree, 0x7fab49, 0.1 * direction, 0.025, 0, 0.148, 0.06, 0.127, true)
  }
  oval(tree, 0xffa6b3, 0, 0.971, -0.055, 0.297, 0.306, 0.3, true)
  oval(tree, 0xffbdc9, -0.02, 0.805, 0.194, 0.237, 0.194, 0.214, true)
  for (let i = 0; i < 14; i++) {
    const angle = i * 2.4
    const x = Math.cos(angle) * 0.245
    const z = Math.sin(angle) * 0.24
    const y = 0.87 + Math.sin(i * 3.12) * 0.53
    oval(tree, 0xffe0cb, x, y, z, 0.055, 0.047, 0.055)
  }
  box(tree, 0xffd375, 0, 0.328, 0.08, 0.224, 0.155, 0.041, 0.02)
  oval(tree, 0xc8802b, 0, 0.328, 0.107, 0.044, 0.044, 0.015)
  return batch(tree)
}
