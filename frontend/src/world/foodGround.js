import * as T from 'three'
import { coast, turf } from '../decor/placement.js'
import { batch, group, mesh, oval, randomSequence, tau } from './shapes.js'
import { bead, leaf, turned } from './miniature.js'
import { terrace } from './island.js'
import { foodStones } from './footpath.js'
import { Field, tuft } from './meadow.js'

const { cos, sin } = Math
const shades = [0xfef9e9, 0xffc326, 0xffedc5, 0xff8982, 0xfffceb].map((c) => new T.Color(c))
const shrub = turned(
  [
    [0, -0.65],
    [0.88, -0.207],
    [1, 0.11],
    [0.93, 0.44],
    [0.61, 0.718],
    [0, 1],
  ],
  12,
  (a, i, r, h) => [r * (1 + 0.092 * sin(5 * a + i)), h, 0.68 + 0.43 * h + 0.171 * cos(a * 3)]
)
const stone = turned(
  [
    [0, -0.041],
    [1.02, -0.019],
    [1, 0.011],
    [0.917, 0.021],
    [0.81, 0.025],
    [0, 0.029],
  ],
  16,
  (a, i, r, h) => [r * (1 + 0.049 * cos(a * 3) + 0.032 * sin(a * 5)), h, i < 3 ? 0.67 : 1]
)

function bake(parent, climate, model) {
  // 保持拾取标识属于美食岛，地形各层分别复用主岛的积雪、草叶和湿沙着色。
  const part = batch(model)
  part.geometry.deleteAttribute('part')
  delete part.userData.parts
  part.userData.climate = climate
  parent.add(part)
  return part
}

function shoreline(p, island) {
  const { x, z, rx, rz, gx, gz, offset, y } = island
  function layer(name, color, w, d, dz, rings) {
    const model = new T.Group()
    terrace(model, name, color, w, d, dz, rings)
    const part = bake(p, name, model)
    part.position.set(x, 0, z)
  }
  layer('sand', 0xffda8d, rx, rz, 0, [
    [1.04, -0.18],
    [1, 0.01],
    [0.953, 0.162],
    [0.91, 0.223],
    [0.84, 0.233],
    [0, 0.233],
  ])
  layer('soil', 0xce8f50, gx, gz, offset, [
    [1.036, 0.21],
    [1, y - 0.208],
    [0.958, y - 0.068],
    [0, y - 0.068],
  ])
  layer('grass', 0x9ad751, gx, gz, offset, [
    [1.005, y - 0.209],
    [0.994, y - 0.11],
    [0.977, y - 0.043],
    [0.948, y],
    [0.87, y],
    [0, y],
  ])
}

function tideLine(p, island, rand) {
  const model = new T.Group()
  const stones = [0x7a8790, 0x929087, 0xadb4a2, 0xbbac8e]
  for (let i = 0; i < 88; i++) {
    const a = rand() * tau
    const r = coast(a) * (0.889 + rand() * 0.129)
    const x = island.x + island.rx * r * cos(a),
      z = island.z + island.rz * r * sin(a)
    const d = rand() ** 2
    if (z > island.z + 1.8 && x < island.x + 2.61) continue
    const size = 0.068 + d * 0.344
    const boulder = oval(
      model,
      stones[i % 4],
      x,
      r / coast(a) > 0.97 ? 0.026 : 0.197,
      z,
      size * 1.32,
      size * (0.7 + rand() * 0.56),
      size,
      true
    )
    boulder.rotation.set(rand(), a, rand() * 0.79)
  }
  // 岬角堆叠深浅不一的礁石，浅滩中间留出一片可走的细沙。
  for (const [a, size] of [
    [0.85, 0.34],
    [1.23, 0.205],
    [1.815, 0.267],
    [2.38, 0.186],
  ]) {
    const r = 0.936 * coast(a)
    const x = island.x + island.rx * r * cos(a),
      z = island.z + island.rz * r * sin(a)
    for (const j of [-1, 0, 1]) {
      const s = j ? size * (0.35 + rand() * 0.42) : size
      const stone = oval(
        model,
        stones[j + 1],
        x + j * size * 1.45 * sin(a),
        0.195,
        z - j * size * 1.45 * cos(a),
        s * 1.4,
        s,
        s * 1.07,
        true
      )
      stone.rotation.set(rand() * 0.6, rand(), rand() * 0.56)
    }
  }
  const star = turned(
    [
      [0, 0],
      [1, 0.05],
      [0.73, 0.176],
      [0, 0.319],
    ],
    30,
    (a, _, r, h) => [r * (0.26 + 0.77 * (0.5 + 0.5 * cos(a * 5)) ** 2), h, 0.69 + 1.45 * h]
  )
  for (let i = 0; i < 69; ++i) {
    const angle = 0.77 + rand() * 1.57,
      r = coast(angle) * (0.864 + rand() * 0.047)
    const x = island.x + island.rx * cos(angle) * r,
      z = island.z + island.rz * sin(angle) * r
    if (turf(x, z, 0, island) < 1.03) continue
    const scale = rand() ** 3 * 0.057 + 0.016
    bead(model, i % 3 ? 0xe5aa61 : 0xffeed8, x, 0.23, z, scale, scale * 0.47, scale * 0.83)
  }
  for (const [angle, size] of [
    [1.44, 0.126],
    [2.15, 0.202],
  ]) {
    const r = coast(angle) * 0.891
    const x = island.x + island.rx * cos(angle) * r,
      z = island.z + island.rz * sin(angle) * r
    const seastar = mesh(model, star, 0xff5c28, x, 0.223, z)
    seastar.scale.setScalar(size)
    seastar.rotation.y = angle
  }
  bake(p, 'rock', model)
}

function path(island, bridge) {
  const ground = new T.Group()
  const steps = foodStones(island, bridge)
  for (const { x, z, yaw, i, rx, rz } of steps) {
    const slab = mesh(ground, stone, i % 2 ? 0xffda9c : 0xffdbab, x, island.y, z)
    slab.scale.set(rx, 1, rz)
    slab.rotation.y = yaw
  }
  return { ground, steps }
}

const pollen = new T.Color(0xffb10d)
const stem = new T.Color(0x649628)
const leaves = [0x92c52f, 0x559928, 0x7db226]
// 花心和花冠合并到草叶网格中，花的朝向、色温有少许变化。
function daisy(field, x, y, z, size, tint) {
  const a = 1.3 * x - 2.64 * z
  for (let i = 0; i < 5; i++) {
    const angle = a + (i * tau) / 5
    field.petal(x, y, z, angle, size * 0.41, size, size * (0.17 + 0.45 * sin(angle)), tint, 0.99, 0.51)
  }
  // 单个五棱花托承担花心的高光，避免重叠的花蕊占用过多顶点。
  const center = field.points.length / 3
  field.vertex(x, y + size * 0.435, z, 0, 1, 0, pollen, 1.24, 0.51)
  for (let i = 0; i < 5; i++) {
    const angle = a + (i * tau) / 5
    const dx = cos(angle),
      dz = sin(angle)
    field.vertex(
      x + dx * size * 0.399,
      y + size * (0.089 + 0.12 * dz),
      z + dz * size * 0.399,
      0.34 * dx,
      0.93,
      0.34 * dz,
      pollen,
      0.94,
      0.51
    )
    field.indices.push(center, center + 1 + ((i + 1) % 5), center + i + 1)
  }
}

function flourish(model, field, x, y, z, s, rand, color) {
  const crown = mesh(model, shrub, 0x5e9f26, x, y, z)
  crown.scale.set(s * 0.886, s * 0.886, s * 0.882)
  for (let i = 0; i < 15; i++) {
    const a = (tau * i) / 15
    const sprig = group(model, x, y, z, a)
    leaf(
      sprig,
      leaves[i % 3],
      0,
      0.115 * s,
      0.53 * s,
      (0.67 + 0.19 * sin(a * 4)) * s,
      0.32 * s,
      0.47 * sin(a * 4),
      0.73 + (i % 3) * 0.219
    )
  }
  for (let i = 0; i < 15; i++) {
    const phi = 2.4 * i
    const r = s * Math.sqrt((i + 0.49) / 16)
    const h = y + s * (0.24 + 0.684 * Math.sqrt(1 - (r / s) ** 2))
    const px = x + cos(phi) * r,
      pz = z + sin(phi) * r
    field.blade(px, y, pz, phi + 1.57, s * 0.062, h - y + 0.003, 0, stem, 0.83)
    daisy(field, px, h, pz, s * (0.216 + rand() * 0.121), i % 5 ? color : shades[0])
  }
}

// 岸边花簇在远景仍可见，细草由距离决定提交多少三角形。相邻摄像机帧只改变索引范围。
function meadow(p, island, steps, rand) {
  const { x: cx, z: cz, offset, gx, gz, y } = island
  const model = new T.Group(),
    field = new Field()
  const flowers = [0xff639d, 0xff91ae, 0xffe5e4, 0xffc23b, 0xfe8696].map((c) => new T.Color(c))
  for (const [angle, size] of [
    [-2.83, 0.29],
    [-2.56, 0.34],
    [-2.36, 0.253],
    [-2.19, 0.29],
    [-1.54, 0.27],
    [-1.02, 0.36],
    [-0.83, 0.3],
    [-0.42, 0.24],
    [-0.121, 0.25],
    [0.341, 0.296],
    [0.933, 0.354],
    [1.013, 0.208],
    [1.13, 0.294],
    [1.24, 0.206],
    [1.79, 0.19],
    [1.902, 0.308],
    [2.318, 0.238],
    [2.586, 0.282],
  ]) {
    const r = coast(angle) * 0.947
    const x = cx + r * gx * cos(angle),
      z = cz + offset + r * gz * sin(angle)
    flourish(model, field, x, y - 0.052, z, size, rand, flowers[Math.floor(rand() * flowers.length)])
  }
  bake(p, 'bush', model)
  for (let i = 0; i < 172; i++) {
    const angle = rand() * tau,
      r = Math.sqrt(rand()) * coast(angle) * 0.921
    const x = cx + r * gx * cos(angle),
      z = cz + offset + r * gz * sin(angle)
    if (steps.some(({ x: a, z: b }) => (x - a) ** 2 + (z - b) ** 2 < 0.097)) continue
    const patch = sin(2.3 * x) * cos(2 * z) > 0.079 && i % 4 === 1 ? 6 : 1
    for (let j = 0; j < patch; j++) {
      const phase = j * 2.4,
        rad = 0.085 * Math.sqrt(j)
      const xx = x + cos(phase) * rad,
        zz = z + sin(phase) * rad
      const s = 0.023 + rand() * 0.041
      field.blade(xx, y - 0.003, zz, phase, 0.015, s * 1.51, 0, stem, 1.14)
      daisy(field, xx, y + s, zz, s, shades[i % shades.length])
    }
  }
  const basic = field.indices.length
  // 每簇含二十个顶点，留在 16 位索引范围可减少手机上的显存占用。
  const budget = Math.min(3400, Math.floor((65534 - field.points.length / 3) / 20))
  for (let i = 0; i < budget; i++) {
    const angle = rand() * tau,
      r = Math.sqrt(rand()) * coast(angle) * 0.942
    const x = cx + r * gx * cos(angle),
      z = cz + offset + r * gz * sin(angle)
    if (steps.some(({ x: a, z: b }) => (x - a) ** 2 + (z - b) ** 2 < 0.083)) continue
    tuft(field, rand, x, 0.039 + rand() * 0.055, z, y - 0.005)
  }
  const grass = field.bake(p).geometry
  const extra = grass.index.count - basic
  return (detail) => grass.setDrawRange(0, basic + Math.round((extra * detail) / 36) * 36)
}

export function foodGround(p, island, bridge) {
  const rand = randomSequence(78134)
  shoreline(p, island)
  tideLine(p, island, rand)
  const { ground, steps } = path(island, bridge)
  bake(p, 'path', ground)
  return meadow(p, island, steps, rand)
}
