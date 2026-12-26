import * as T from 'three'
import { mesh, tau } from './shapes.js'

// 这些网格只参与静态合并。保留顶点明暗，让相同材质的边缘和凹槽在远近景都可辨。
export function surface(vertices, triangles, shade, normals) {
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  shape.setIndex(triangles)
  if (normals) shape.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  else shape.computeVertexNormals()
  if (shade) shape.setAttribute('color', new T.Float32BufferAttribute(shade, 3))
  return shape
}

// 每个角只留三个点，分别落在相邻三面。带斜边的板材与普通方盒同为 24 个顶点。
const corners = [],
  faces = [],
  normals = []
function quad(a, b, c, d, forward) {
  if (forward) faces.push(a, b, c, a, c, d)
  else faces.push(a, d, c, a, c, b)
}
for (let i = 0; i < 8; i++) {
  const sign = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]
  const p = i * 3
  if (sign[0] * sign[1] * sign[2] > 0) faces.push(p, p + 1, p + 2)
  else faces.push(p, p + 2, p + 1)
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3,
      c = (a + 2) % 3
    corners.push(sign)
    normals.push(...sign.map((d, k) => d * (k === a ? 1 : 0.046)))
    if (sign[c] > 0) continue
    const next = p + 3 * (1 << c)
    quad(p + a, p + b, next + b, next + a, sign[a] === sign[b])
    if (sign[b] < 0) {
      const step = 3 * (1 << b)
      quad(p + a, p + a + step, next + a + step, next + a, sign[a] > 0)
    }
  }
}

export function board(p, color, x, y, z, w, h, d, bevel = 0.009) {
  const half = [w / 2, h / 2, d / 2]
  const r = Math.min(bevel, Math.min(...half) * 0.86)
  const vertices = []
  corners.forEach((sign, i) => {
    for (let axis = 0; axis < 3; axis++) vertices.push(sign[axis] * (half[axis] - (i % 3 === axis ? 0 : r)))
  })
  return mesh(p, surface(vertices, faces, null, normals), color, x, y, z)
}

// 从底部到顶部沿截面放样。轮廓可以随角度起伏，例如松枝、树冠和果实的凹口。
export function turned(rows, sides, deform) {
  const vertices = [],
    triangles = [],
    colors = []
  rows.forEach(([radius, y, tint = 1], j) => {
    for (let i = 0; i < sides; i++) {
      const angle = (i * tau) / sides
      const [r, h, light] = deform ? deform(angle, j, radius, y, tint) : [radius, y, tint]
      vertices.push(Math.sin(angle) * r, h, Math.cos(angle) * r)
      colors.push(light, light, light)
      if (!j) continue
      const a = (j - 1) * sides + i,
        b = (j - 1) * sides + ((i + 1) % sides)
      if (rows[j - 1][0]) triangles.push(a, b, a + sides)
      if (radius) triangles.push(b, b + sides, a + sides)
    }
  })
  return surface(vertices, triangles, colors)
}

const gem = turned(
  [
    [0, -1],
    [0.9, -0.45],
    [0.9, 0.45],
    [0, 1],
  ],
  6
)
export function bead(p, color, x, y, z, w, h = w, d = w) {
  const part = mesh(p, gem, color, x, y, z)
  part.scale.set(w, h, d)
  return part
}

// 叶尖略微上翘，两片叶面沿中脉折起。
function bladeShape() {
  const vertices = [0, 0, 0],
    faces = [0, 2, 1, 0, 3, 2],
    colors = [0.47, 0.47, 0.47]
  for (const [r, h, bend] of [
    [0.65, 0.19, 0.04],
    [1, 0.425, 0.08],
    [0.88, 0.64, 0.105],
    [0.49, 0.819, 0.15],
  ]) {
    const i = vertices.length / 3
    vertices.push(-r, h, bend, 0, h, bend + 0.31 * r, r, h, bend)
    for (const light of [0.8 + h * 0.19, 1.22, 0.62 + h * 0.28]) colors.push(light, light, light)
    if (i === 1) continue
    for (let n = i; n < i + 2; n++) faces.push(n - 3, n - 2, n, n - 2, n + 1, n)
  }
  vertices.push(0, 1, 0.257)
  colors.push(1.16, 1.16, 1.16)
  faces.push(10, 11, 13, 11, 12, 13)
  return surface(vertices, faces, colors)
}
const blade = bladeShape()
export function leaf(p, color, x, y, z, length, width, angle, tilt = 0) {
  const part = mesh(p, blade, color, x, y, z)
  part.scale.set(width, length, length * 0.51)
  part.rotation.set(tilt, 0, angle, 'ZXY')
  return part
}
