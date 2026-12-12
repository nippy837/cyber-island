import * as T from 'three'
import { box, cylinder, group, mesh, oval, ring, tau } from './shapes.js'
import { model, sides, ivory } from './lifeShapes.js'

const bronze = 0xc47a1b
const gold = 0xffbb28
const light = 0xffe783
const wine = 0x930f2d
const velvet = 0xd91839
const ruby = 0xf6314c

// 小珠钉和雕花收尾共用紧凑网格。最后与所属物件合为一次绘制。
const pearl = new T.SphereGeometry(1, 7, 5)
function bead(root, color, x, y, z, radius, height = radius, depth = radius) {
  const obj = mesh(root, pearl, color, x, y, z)
  obj.scale.set(radius, height, depth)
  return obj
}

function trim(p, color, radius, path) {
  const points = path.map(([x, y, z]) => new T.Vector3(x, y, z))
  const curve = new T.CatmullRomCurve3(points)
  for (const point of [points[0], points.at(-1)]) bead(p, color, ...point.toArray(), radius)
  mesh(p, new T.TubeGeometry(curve, Math.max(12, points.length * 2), radius, 6), color, 0, 0, 0)
}

function fabric(p, color, columns, rows, at) {
  const vertices = [],
    faces = []
  for (let row = 0; row <= rows; ++row) {
    for (let col = 0; col <= columns; ++col) {
      vertices.push(...at(col / columns, row / rows))
      if (row === rows || col === columns) continue
      const i = row * (columns + 1) + col
      const j = i + columns + 1
      faces.push(i, i + 1, j, j, i + 1, j + 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  mesh(p, geometry, color, 0, 0, 0)
}

const sample = (steps, at) => Array.from({ length: steps + 1 }, (_, i) => at(i / steps))

// 靠背上宽中窄，双拱轮廓向中间收。两组斜向缝线的交点向内凹陷。
function upholstery(root) {
  function back(u, v, reverse = false) {
    const t = u * 2 - 1
    const x = t * (0.346 - 0.06 * Math.sin(v * Math.PI) ** 2 + 0.069 * T.MathUtils.smoothstep(v, 0.54, 0.86))
    const y =
      0.33 +
      1.18 * v +
      T.MathUtils.smoothstep(v, 0.79, 1) * (0.148 * Math.sin(Math.abs(t) * Math.PI) - 0.054 * t * t)
    const z = -0.247 - 0.099 * v + 0.49 * x * x
    const stitch = Math.cos(t * tau * 2) * Math.cos(v * tau * 4)
    const loft =
      (0.032 * (1 - stitch) - 0.014 * Math.max(stitch, 0) ** 4) *
      (1 - T.MathUtils.smoothstep(Math.abs(t), 0.76, 1))
    return [x, y, z + (reverse ? -0.081 : loft)]
  }
  fabric(root, velvet, 32, 40, back)
  fabric(root, wine, 12, 16, (u, v) => back(1 - u, v, true))
  for (const edge of [(v) => back(0, v), (v) => back(1, v), (u) => back(u, 1)]) {
    const rail = sample(18, edge).map(([x, y]) => [x, y, -0.247 - (0.099 * (y - 0.33)) / 1.18 + 0.49 * x * x])
    const offset = (d) => rail.map(([x, y, z]) => [x, y, z + d])
    trim(root, bronze, 0.069, offset(-0.068))
    trim(root, gold, 0.059, offset(-0.014))
    trim(root, light, 0.015, offset(0.036))
  }
  for (const side of sides) {
    oval(root, gold, side * 0.416, 1.468, -0.305, 0.064, 0.098, 0.07)
    trim(root, bronze, 0.016, [
      [side * 0.31, 0.401, -0.295],
      [side * 0.274, 0.988, -0.346],
      [side * 0.361, 1.433, -0.373],
      [0, 1.48, -0.431],
    ])
  }
  for (let row = 2; row <= 8; row++) {
    for (let col = 1; col < 8; col++) {
      if ((col + row) % 2) continue
      const [x, y, z] = back(col / 8, row / 8)
      bead(root, light, x, y, z + 0.03, 0.021, 0.021, 0.014)
    }
  }
}

function crest(root) {
  const center = group(root, 0, 1.64, -0.308)
  for (const side of sides) {
    const leaf = group(center, 0, 0, 0)
    leaf.scale.x = side
    trim(leaf, gold, 0.036, [
      [0.06, 0.04, 0],
      [0.21, 0.117, 0.021],
      [0.36, 0.129, 0.059],
      [0.448, 0.032, 0.066],
      [0.39, -0.049, 0.092],
      [0.35, -0.015, 0.094],
    ])
    trim(leaf, light, 0.014, [
      [0.03, -0.17, 0.062],
      [0.124, -0.047, 0.047],
      [0.24, 0.041, 0.045],
      [0.325, 0.041, 0.068],
    ])
    for (let i = 0; i < 3; i++) {
      oval(leaf, gold, 0.071 + i * 0.094, 0.139, 0.028 + i * 0.014, 0.032, 0.089 - i * 0.014, 0.031).rotation.z =
        -0.54
    }
  }
  oval(center, gold, 0, 0.187, 0, 0.051, 0.105, 0.041)
  oval(center, light, 0, 0.25, 0, 0.027)
  oval(center, bronze, 0, 0, 0, 0.164, 0.166, 0.078)
  oval(center, gold, 0, -0.027, 0.043, 0.135, 0.164, 0.051)
  ring(center, light, 0, 0, 0.092, 0.108, 0.019).rotation.x = 0
  oval(center, 0xffc744, 0, 0, 0.091, 0.097, 0.097, 0.034)
  oval(center, light, 0, -0.166, 0.053, 0.028, 0.061, 0.024)
}

function arm(root, side) {
  const p = group(root, 0, 0, 0)
  p.scale.x = side
  for (const z of [-0.299, 0.289]) {
    trim(p, bronze, 0.051, [
      [0.405, 0.274, z],
      [0.382, 0.118, z],
      [0.42, 0.052, z],
    ])
    oval(p, gold, 0.431, 0.04, z, 0.069, 0.04, 0.066)
    oval(p, light, 0.402, 0.133, z + 0.041, 0.029, 0.094, 0.023)
  }
  box(p, wine, 0.421, 0.502, 0, 0.153, 0.344, 0.611, 0.057)
  const armrest = [
    [0.389, 0.665, -0.292],
    [0.437, 0.702, -0.111],
    [0.442, 0.714, 0.19],
    [0.423, 0.665, 0.313],
  ]
  trim(p, velvet, 0.113, armrest)
  oval(p, ruby, 0.438, 0.667, 0.304, 0.11, 0.115, 0.103)
  trim(p, gold, 0.037, [
    [0.476, 0.51, -0.29],
    [0.489, 0.606, -0.127],
    [0.497, 0.597, 0.166],
    [0.499, 0.443, 0.314],
  ])
  trim(p, gold, 0.05, [
    [0.371, 0.19, 0.314],
    [0.457, 0.28, 0.324],
    [0.464, 0.457, 0.339],
    [0.396, 0.605, 0.381],
    [0.461, 0.674, 0.387],
    [0.487, 0.615, 0.397],
  ])
  oval(p, light, 0.467, 0.612, 0.408, 0.049, 0.052, 0.031)
  oval(p, light, 0.448, 0.295, 0.366, 0.046, 0.082, 0.023).rotation.z = -0.37
  trim(p, gold, 0.031, [
    [0, 0.192, 0.356],
    [0.15, 0.231, 0.376],
    [0.311, 0.208, 0.363],
    [0.427, 0.259, 0.34],
  ])
  for (let i = 1; i < 5; i++) bead(p, light, i * 0.075, 0.265, 0.375, 0.018)
}

export function makeThrone() {
  const root = new T.Group()
  upholstery(root)
  crest(root)
  for (const side of sides) arm(root, side)
  box(root, bronze, 0, 0.292, 0, 0.925, 0.139, 0.714, 0.054)
  box(root, gold, 0, 0.327, 0, 0.963, 0.072, 0.764, 0.031)
  box(root, velvet, 0, 0.425, 0.051, 0.808, 0.174, 0.708, 0.082)
  box(root, ruby, 0, 0.439, 0.051, 0.813, 0.021, 0.715, 0.01)
  oval(root, gold, 0, 0.233, 0.367, 0.13, 0.091, 0.041)
  oval(root, light, 0, 0.23, 0.397, 0.066, 0.064, 0.025)
  const pillow = group(root, 0, 0.655, -0.122)
  pillow.rotation.x = -0.21
  box(pillow, ivory, 0, 0, 0, 0.469, 0.303, 0.144, 0.069)
  for (const s of sides) {
    for (const t of sides) oval(pillow, gold, s * 0.208, t * 0.126, 0, 0.053, 0.044, 0.033)
    for (let j = -1; j <= 1; j++)
      bead(pillow, velvet, s * (0.129 - j * j * 0.051), j * 0.068, 0.073, 0.043, 0.022, 0.009).rotation.z =
        s * j * 0.59
  }
  box(pillow, ruby, 0, 0, 0.078, 0.091, 0.091, 0.012, 0.005).rotation.z = Math.PI / 4
  oval(pillow, gold, 0, 0, 0.09, 0.022)
  return root
}

// 皇冠固定在头部关节，猫咪低头、伸懒腰时也会随头部俯仰。
export function makeCrown(head) {
  return model(head, null, 0, 0.182, 0.023, (root) => {
    cylinder(root, gold, 0, 0.041, 0, 0.157, 0.128, 0.073, 24)
    ring(root, light, 0, 0.01, 0, 0.136, 0.013)
    oval(root, wine, 0, 0.066, 0, 0.143, 0.067, 0.143)
    for (let i = 0; i < 6; i++) {
      const tine = group(root, 0, 0, 0, (i * tau) / 6)
      const high = i % 3 === 0 ? 0.177 : 0.144
      const shape = new T.Shape()
      shape.moveTo(-0.078, 0.055)
      shape.lineTo(0, high)
      shape.lineTo(0.078, 0.055)
      shape.closePath()
      mesh(
        tine,
        new T.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false }),
        gold,
        0,
        0,
        0.094,
      ).rotation.x = 0.35
      oval(tine, light, 0, high - 0.008, 0.109 + high * 0.34, 0.023)
      box(tine, i % 3 === 0 ? velvet : 0x21bfc4, 0, 0.054, 0.151, 0.047, 0.047, 0.027, 0.009).rotation.z =
        Math.PI / 4
    }
  })
}

// 斗篷贴合肩颈，在前胸留出开口，背部的褶子延伸到毛边。
export function makeCape(body) {
  return model(body, null, 0, 0.103, -0.015, (root) => {
    function drape(u, v) {
      const angle = (u - 0.5) * (5.4 - v * 1.48)
      const radius = 0.193 + v * 0.106 + Math.sin(v * Math.PI) * 0.054 + 0.015 * v * Math.cos(u * tau * 7)
      return [
        Math.sin(angle) * radius,
        -0.243 * v + v * 0.018 * Math.cos(u * tau * 7),
        -Math.cos(angle) * radius - 0.079 * v,
      ]
    }
    fabric(root, velvet, 42, 7, drape)
    trim(
      root,
      ivory,
      0.032,
      sample(36, (u) => drape(u, 1)),
    )
    for (const u of [0, 1])
      trim(
        root,
        gold,
        0.01,
        sample(9, (v) => drape(u, v)),
      )
    for (const side of sides)
      trim(root, gold, 0.012, [
        [side * 0.101, 0, 0.162],
        [0, -0.049, 0.19],
      ])
    for (let i = 0; i <= 12; i++) {
      const [x, y, z] = drape(i / 12, 0)
      oval(root, ivory, x, y, z, 0.05, 0.046, 0.047)
    }
    oval(root, gold, 0, -0.049, 0.192, 0.057, 0.057, 0.027)
    oval(root, 0x16bda5, 0, -0.049, 0.217, 0.027, 0.031, 0.015)
  })
}
