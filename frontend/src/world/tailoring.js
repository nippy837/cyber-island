import * as T from 'three'
import { mesh } from './shapes.js'

// 小珠钉和雕花收尾共用紧凑网格。最后与所属物件合为一次绘制。
const pearl = new T.SphereGeometry(1, 7, 5)
const pompom = new T.SphereGeometry(1, 10, 7)
export function bead(root, color, x, y, z, radius, height = radius, depth = radius) {
  const obj = mesh(root, radius >= 0.033 ? pompom : pearl, color, x, y, z)
  obj.scale.set(radius, height, depth)
  return obj
}

export function trim(p, color, radius, path) {
  const points = path.map(([x, y, z]) => new T.Vector3(x, y, z))
  const curve = new T.CatmullRomCurve3(points)
  for (const point of [points[0], points.at(-1)]) bead(p, color, ...point.toArray(), radius)
  mesh(p, new T.TubeGeometry(curve, Math.max(12, points.length * 2), radius, 6), color, 0, 0, 0)
}

// 曲面上的颜色在建模时烘焙，合批后不增加材质、贴图或绘制次数。
export function fabric(p, color, columns, rows, at, dye) {
  const vertices = [],
    faces = []
  const colors = dye && new Float32Array((columns + 1) * (rows + 1) * 3)
  const brush = dye && new T.Color()
  for (let row = 0; row <= rows; ++row) {
    for (let col = 0; col <= columns; ++col) {
      const u = col / columns
      const v = row / rows
      const point = at(u, v)
      if (dye) dye(brush, u, v, point).toArray(colors, vertices.length)
      vertices.push(...point)
      if (row === rows || col === columns) continue
      const i = row * (columns + 1) + col
      const j = i + columns + 1
      faces.push(i, i + 1, j, j, i + 1, j + 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  if (colors) geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  // 闭合曲面的首末列共享法线，避免转到背面时看见一条硬边。
  const { normal } = geometry.attributes
  const a = new T.Vector3(),
    b = new T.Vector3()
  for (let i = 0; i < vertices.length / 3; i += columns + 1) {
    const j = i + columns
    if (a.fromArray(vertices, i * 3).distanceToSquared(b.fromArray(vertices, j * 3)) > 1e-12) continue
    a.fromBufferAttribute(normal, i).add(b.fromBufferAttribute(normal, j)).normalize()
    normal.setXYZ(i, a.x, a.y, a.z)
    normal.setXYZ(j, a.x, a.y, a.z)
  }
  return mesh(p, geometry, color, 0, 0, 0)
}

export const sample = (steps, at) => Array.from({ length: steps + 1 }, (_, i) => at(i / steps))

// 近景中放大的猫脸与糖果提高轮廓精度，海港小猫仍复用同一份烘焙网格。
const fur = new T.SphereGeometry(1, 18, 12)
const face = new T.SphereGeometry(1, 32, 22)
export function plush(root, color, x, y, z, width, height = width, depth = width) {
  const obj = mesh(root, width > 0.21 ? face : fur, color, x, y, z)
  obj.scale.set(width, height, depth)
  return obj
}
