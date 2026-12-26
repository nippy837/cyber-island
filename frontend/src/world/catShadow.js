import * as T from 'three'
import { contactShadows } from './shapes.js'

// 一次绘制覆盖腹部和四个落点。坐下时前后脚从同一处移至头下与身体后方。
// 仅在姿势过渡时上传实例矩阵，静止、行走和跳跃复用原有批次。
export function catShadow(parent, size = 1) {
  const mesh = contactShadows(parent, Array(5).fill([0, 0, 0, 0]))
  mesh.name = 'paw-shadow'
  const stamp = new T.Object3D()
  stamp.rotation.x = -Math.PI / 2
  function mark(index, x, z, width, depth) {
    stamp.position.set(size * x, 0.006, size * z)
    stamp.scale.set(size * width, size * depth, 1)
    stamp.updateMatrix()
    mesh.setMatrixAt(index, stamp.matrix)
  }
  let previous = -1
  mesh.setPosture = (amount) => {
    if (Math.abs(previous - amount) < 0.008) return
    previous = amount
    mark(0, 0, 0.07 * amount, 0.328 + 0.021 * amount, 0.253 + 0.177 * amount)
    const touch = T.MathUtils.smoothstep(amount, 0.64, 1)
    for (let i = 0; i < 2; i++) {
      const side = 2 * i - 1
      mark(1 + i, side * (0.063 + 0.023 * amount), 0.032 - 0.17 * amount, 0.081, 0.099)
      mark(3 + i, side * 0.083, 0.283, 0.097 * touch, 0.114 * touch)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.boundingSphere = null
  }
  mesh.setPosture(0)
  return mesh
}
