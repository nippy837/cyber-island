import * as T from 'three'
import {
  batch,
  box,
  contactShadows,
  cylinder,
  group,
  mesh,
  oval,
  partGroup,
  place,
  randomSequence,
  ring,
  tau,
} from './shapes.js'
import { makeKitten } from './companion.js'
import { makeCottage } from './cottage.js'
import { coast } from './sea.js'

const lawn = 0.62
const red = 0xf34d31,
  white = 0xfff9dc,
  ink = 0x294454,
  bark = 0x955537
const wood = 0xd89450,
  gold = 0xffbf20
export const plotX = [1.23, 1.97, 2.71]
export const flowerColors = { daisy: 0xffffed, tulip: 0xff5473, sunflower: 0xffb600 }

// 每个截面沿同一条岸线扫一圈，逐层收窄坡面，保持俯视和侧视都圆润。
function terrace(root, part, color, width, depth, z, rings) {
  const vertices = [],
    indices = []
  const count = 112
  rings.forEach(([scale, y], row) => {
    for (let i = 0; i < count; i++) {
      const t = (i * tau) / count
      const r = scale * coast(t)
      vertices.push(Math.cos(t) * width * r, y, Math.sin(t) * depth * r + z)
      if (!row) continue
      const a = (row - 1) * count + i,
        b = (row - 1) * count + ((i + 1) % count)
      indices.push(a, a + count, b, b, a + count, b + count)
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mesh(root, geo, color, 0, 0, 0).userData.part = part
}

function lighthouse(root) {
  const tower = partGroup(root, 'lighthouse', -3.03, 0.62, -1.25, 0.36)
  cylinder(tower, 0x999493, 0, 0.1, 0, 0.83, 0.98, 0.31)
  cylinder(tower, white, 0, 0.31, 0, 0.69, 0.74, 0.23, 26)
  for (let i = 0; i < 5; i++) {
    const r = 0.618 - i * 0.046
    cylinder(tower, i % 2 ? red : white, 0, 0.642 + i * 0.455, 0, r - 0.046, r, 0.458, 32)
  }
  for (const y of [1.55, 2.43]) {
    const z = 0.645 - y * 0.098
    box(tower, ink, 0, y, z, 0.16, 0.26, 0.09, 0.035)
    box(tower, 0x89d8da, 0, y + 0.008, z + 0.047, 0.087, 0.18, 0.03)
    box(tower, white, 0, y - 0.14, z + 0.045, 0.22, 0.045, 0.075)
  }
  box(tower, ink, 0, 0.68, 0.595, 0.33, 0.52, 0.11, 0.045)
  box(tower, 0x458596, 0, 0.675, 0.62, 0.24, 0.44, 0.11, 0.035)
  oval(tower, gold, 0.068, 0.66, 0.68, 0.032)
  cylinder(tower, ink, 0, 2.77, 0, 0.64, 0.43, 0.18, 32)
  cylinder(tower, 0x305063, 0, 2.89, 0, 0.635, 0.635, 0.08, 32)
  cylinder(tower, 0xffdc75, 0, 3.19, 0, 0.345, 0.345, 0.53, 16).userData.part = 'beacon'
  for (let i = 0; i < 10; i++) {
    const slot = group(tower, 0, 0, 0, (i * tau) / 10)
    cylinder(slot, ink, 0, 3.07, 0.56, 0.018, 0.018, 0.34, 6)
    cylinder(slot, ink, 0, 3.18, 0.35, 0.024, 0.024, 0.57, 6)
  }
  ring(tower, ink, 0, 3.24, 0, 0.56, 0.024)
  ring(tower, ink, 0, 3.06, 0, 0.56, 0.012)
  cylinder(tower, ink, 0, 3.47, 0, 0.48, 0.48, 0.07, 24)
  cylinder(tower, red, 0, 3.66, 0, 0.09, 0.5, 0.34, 24)
  oval(tower, gold, 0, 3.86, 0, 0.068)
  cylinder(tower, ink, 0, 4.08, 0, 0.015, 0.019, 0.47)
  const flag = partGroup(tower, 'flag')
  for (let i = 0; i < 8; i++) {
    box(flag, 0xff5934, -0.05 - i * 0.067, 4.195 + Math.sin(i * 0.9) * 0.036, 0, 0.076, 0.22 - i * 0.019, 0.035)
  }
}

function pine() {
  const tree = new T.Group()
  cylinder(tree, bark, 0, 0.44, 0, 0.09, 0.145, 0.88, 9)
  const palette = [0x117950, 0x219854, 0x48b052]
  for (let i = 0; i < 3; i++) {
    const r = 0.72 - i * 0.117
    const shape = new T.LatheGeometry(
      [
        [0, 0.02],
        [r * 0.91, 0.02],
        [r, 0.075],
        [r * 0.99, 0.15],
        [r * 0.81, 0.37],
        [r * 0.51, 0.69],
        [r * 0.12, 1.09],
        [0, 1.135],
      ].map((v) => new T.Vector2(...v)),
      12,
    )
    mesh(tree, shape, palette[i], 0, 0.35 + i * 0.51, 0)
  }
  return batch(tree)
}

function fruitTree() {
  const t = new T.Group()
  cylinder(t, bark, 0, 0.67, 0, 0.085, 0.14, 1.34, 10)
  for (const side of [-1, 1]) cylinder(t, bark, side * 0.21, 0.94, 0, 0.06, 0.1, 0.72, 9).rotation.z = -side * 0.69
  oval(t, 0x80c923, 0, 1.84, -0.12, 0.73, 0.71, 0.66)
  oval(t, 0x65b82b, -0.45, 1.44, 0, 0.59, 0.61, 0.57)
  oval(t, 0x94cf23, 0.43, 1.52, -0.02, 0.59, 0.59, 0.61)
  oval(t, 0x84be12, 0.05, 1.4, 0.26, 0.64, 0.52, 0.51)
  return batch(t)
}

// 苹果根节点负责摆放，果肉网格只负责成熟度和落果。收起树不会影响已经摆到地上的苹果。
function addFruit(tree, size, apples, fixtures) {
  for (const [a, b, c] of [
    [-0.66, 1.6, 0.51],
    [0.17, 1.47, 0.75],
    [0.67, 1.67, 0.52],
    [-0.23, 2.12, 0.48],
    [0.36, 2.22, 0.32],
    [-0.41, 1.21, 0.55],
  ]) {
    // 果肉和叶片共用一个局部坐标系，每颗果子可独立掉落和再生。
    const fruit = new T.Group()
    oval(fruit, 0xff4925, 0, 0, 0, 0.124, 0.136, 0.122)
    oval(fruit, 0x408235, 0.04, 0.145, 0, 0.088, 0.033, 0.042).rotation.z = 0.48
    const id = 'apple' + apples.length
    const obj = partGroup(tree, id, a * size, 0, c * size)
    const apple = place(obj, batch(fruit), 0, b * size, 0)
    apple.name = 'fruit'
    apple.scale.setScalar(size)
    fixtures.push({ id, obj, tree: tree.userData.part, defaultPose: [obj.position.x, obj.position.z, 0] })
    apples.push(apple)
  }
}

function bush(p, x, z, s) {
  for (let i = 0; i < 4; i++) {
    const r = [1, 0.76, 0.63, 0.7][i] * s
    oval(
      p,
      [0x60bc31, 0x84cd30, 0x459e40, 0x70b827][i],
      x + Math.sin(i * 2) * s,
      lawn + 0.12 * r,
      z + Math.cos(i * 2) * s * 0.48,
      r,
      r * 0.95,
      r,
    )
  }
}

export function flower(kind) {
  const plant = new T.Group()
  const h = kind === 'sunflower' ? 0.69 : 0.49
  cylinder(plant, 0x459143, 0, h / 2, 0, 0.024, 0.028, h, 8)
  for (const side of [-1, 1])
    oval(plant, 0x59bc30, 0.112 * side, h * 0.37 + 0.05 * side, 0, 0.165, 0.055, 0.069).rotation.z = side * 0.65
  const bud = group(plant, 0, h, 0)
  if (kind === 'tulip') {
    for (let i = 0; i < 5; i++)
      oval(
        bud,
        i % 2 ? 0xff8799 : 0xff365e,
        0.08 * Math.sin((i * tau) / 5),
        0,
        0.08 * Math.cos((i * tau) / 5),
        0.09,
        0.162,
        0.098,
      )
  } else {
    bud.rotation.x = -0.63
    const n = kind === 'sunflower' ? 12 : 8
    for (let i = 0; i < n; i++) {
      const theta = (tau * i) / n
      oval(
        bud,
        flowerColors[kind],
        0.155 * Math.cos(theta),
        0.155 * Math.sin(theta),
        0,
        0.119,
        0.066,
        0.05,
      ).rotation.z = theta
    }
    oval(bud, n === 12 ? 0x944429 : gold, 0, 0, 0.047, 0.126, 0.126, 0.07)
  }
  return batch(plant)
}

function garden(parent) {
  for (const [index, x] of plotX.entries()) {
    const root = partGroup(parent, 'plot' + index)
    box(root, 0xaa6133, x, 0.706, 1.36, 0.725, 0.18, 0.91, 0.055)
    box(root, 0x754127, x, 0.784, 1.36, 0.62, 0.06, 0.78, 0.028)
    for (const side of [-1, 1]) {
      box(root, 0xe2944c, x, 0.8, 1.36 + side * 0.42, 0.7, 0.072, 0.075, 0.018)
      box(root, 0xd98c40, x + side * 0.323, 0.8, 1.36, 0.068, 0.072, 0.86, 0.018)
      oval(root, 0x975537, x + 0.13 * side, 0.818, 1.34 + 0.18 * side, 0.11, 0.047, 0.1, true)
    }
  }
}

function pathAndFence(root) {
  const path = partGroup(root, 'path')
  for (const [x, z, y, r] of [
    [-0.24, 0.84, 0.622, 0.33],
    [-0.43, 1.33, 0.623, 0.37],
    [-0.44, 1.84, 0.622, 0.34],
    [-0.29, 2.26, 0.62, 0.33],
    [-0.07, 2.64, 0.608, 0.34],
    [0.04, 3.02, 0.523, 0.31],
    [0.12, 3.32, 0.31, 0.33],
  ]) {
    oval(path, 0xd99b63, x, y - 0.01, z, r * 1.23, 0.066, r * 0.8)
    oval(path, 0xffdb98, x, y + 0.022, z, r * 1.18, 0.054, r * 0.8)
  }
  for (const [x, z, n, angle] of [
    [-2.45, 0.28, 5, -0.31],
    [2.38, 0.38, 4, 0.24],
    [3.73, -0.91, 4, 1.33],
    [-1.06, -2.39, 5, 0.08],
  ]) {
    const fence = partGroup(root, 'fence', x, lawn, z, angle)
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) * 0.5) * 0.37
      box(fence, white, u, 0.25, 0, 0.175, 0.5, 0.099, 0.032)
      cylinder(fence, white, u, 0.537, 0, 0.019, 0.125, 0.105, 4).rotation.y = 0.78
    }
    for (const y of [0.14, 0.36]) box(fence, 0xffebc2, 0, y, -0.053, (n - 0.5) * 0.37, 0.079, 0.088)
  }
  const post = partGroup(root, 'mailbox', -1.17, lawn, 1.41, 0.41)
  box(post, bark, 0, 0.35, 0, 0.104, 0.72, 0.104, 0.01)
  box(post, red, 0, 0.76, 0, 0.4, 0.34, 0.44, 0.086)
  box(post, 0xb63020, 0, 0.73, 0.217, 0.33, 0.052, 0.023)
  box(post, white, 0, 0.826, 0.226, 0.22, 0.039, 0.02, 0.006)
  box(post, ink, 0.205, 0.897, 0, 0.024, 0.32, 0.034)
  box(post, gold, 0.211, 1.022, 0.06, 0.032, 0.085, 0.129)
}

function beach(root, stage) {
  const parasol = partGroup(root, 'umbrella', -3.67, 0.21, 2.21, 0.4)
  cylinder(parasol, wood, 0, 0.64, 0, 0.032, 0.04, 1.28)
  const canopy = new T.Group()
  for (let i = 0; i < 12; i++) {
    const color = i % 2 ? white : 0xffac0c
    const theta = (i * tau) / 12
    mesh(canopy, new T.SphereGeometry(0.845, 4, 5, theta, tau / 12, 0, 1.37), color, 0, 0, 0).scale.y = 0.51
    oval(
      canopy,
      color,
      -0.785 * Math.cos(theta + tau / 24),
      0.084,
      0.785 * Math.sin(theta + tau / 24),
      0.213,
      0.09,
      0.064,
    ).rotation.y = theta + tau / 24 + Math.PI / 2
  }
  oval(canopy, wood, 0, 0.45, 0, 0.056)
  const shade = partGroup(stage, 'umbrella', -3.67, 1.4, 2.21, 0.4)
  shade.rotation.z = 0.17
  const top = batch(canopy)
  top.name = 'sunshade'
  shade.add(top)
  const towel = partGroup(root, 'towel', -2.38, 0.241, 3.09, -0.64)
  box(towel, white, 0, 0.015, 0, 0.7, 0.035, 1.03)
  for (let i = -2; i <= 2; i++) box(towel, 0x3cbdbd, 0, 0.041, i * 0.185, 0.7, 0.02, 0.086)
  const ball = new T.Group()
  for (let i = 0; i < 6; i++)
    mesh(
      ball,
      new T.SphereGeometry(0.203, 5, 12, (i * tau) / 6, tau / 6),
      [red, white, gold, white, 0x1caad9, white][i],
      0,
      0,
      0,
    )
  const toy = place(stage, batch(ball), -1.58, 0.436, 3.24)
  toy.userData.part = 'ball'
  toy.name = 'beachBall'
  toy.rotation.z = -0.61
  const starfish = partGroup(root, 'starfish')
  for (const [x, z] of [
    [-3.95, 1.87],
    [1.22, 3.29],
    [3.49, 2.23],
    [-0.93, 3.69],
    [2.46, 2.86],
  ]) {
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5 + x
      oval(
        starfish,
        0xff6b36,
        x + 0.081 * Math.sin(a),
        0.248,
        z + 0.081 * Math.cos(a),
        0.053,
        0.04,
        0.112,
      ).rotation.y = a
    }
  }
}

function jetty(root) {
  const pier = partGroup(root, 'jetty', 0.17, 0, 3.64, 0.32)
  for (const side of [-1, 1]) box(pier, bark, 0.38 * side, 0.19, 0.97, 0.104, 0.15, 2.65)
  for (let i = 0; i < 12; i++) {
    box(
      pier,
      [0xbb743e, 0xe19c56, 0xe3a35c, 0xd38848][i % 4],
      0,
      0.287,
      i * 0.219 - 0.19,
      1.06 + (i % 2) * 0.06,
      0.107,
      0.208,
      0.019,
    )
  }
  for (const x of [-0.515, 0.515])
    for (const z of [-0.09, 0.99, 2.092]) {
      cylinder(pier, 0x965232, x, 0.21, z, 0.089, 0.101, 0.76, 12)
      cylinder(pier, 0xf3bc76, x, 0.587, z, 0.09, 0.09, 0.036, 12)
      ring(pier, white, x, 0.464, z, 0.09, 0.022)
      ring(pier, 0xf3d5a7, x, 0.411, z, 0.09, 0.022)
    }
  const buoy = partGroup(pier, 'lifebuoy', 0.48, 0.5, 1.58)
  buoy.rotation.z = 1.31
  ring(buoy, red, 0, 0, 0, 0.221, 0.065)
  for (let i = 0; i < 4; i++) {
    const part = group(buoy, 0, 0, 0, (i * Math.PI) / 2)
    cylinder(part, white, 0.22, 0, 0, 0.068, 0.068, 0.094).rotation.x = Math.PI / 2
  }
}

export function makeIsland(scene) {
  const root = new T.Group()
  const rand = randomSequence(42)
  const shadows = []
  terrace(root, 'sand', 0xffda8d, 5.32, 4.24, 0, [
    [1.04, -0.18],
    [1, 0.01],
    [0.958, 0.151],
    [0.915, 0.222],
    [0.86, 0.233],
    [0.01, 0.233],
    [0, 0.233],
  ])
  terrace(root, 'soil', 0xd39a5d, 4.65, 3.4, -0.31, [
    [1.036, 0.21],
    [1, 0.407],
    [0.963, 0.555],
    [0.91, 0.567],
    [0, 0.567],
  ])
  terrace(root, 'grass', 0x9fdc40, 4.65, 3.4, -0.31, [
    [1.004, 0.416],
    [0.993, 0.528],
    [0.976, 0.588],
    [0.94, 0.62],
    [0.86, 0.62],
    [0, 0.62],
  ])
  lighthouse(root)
  shadows.push(
    [-3.03, lawn, -1.25, 1.33],
    [-3.67, 0.233, 2.21, 0.88],
    [-1.17, lawn, 1.41, 0.27],
    [2, lawn, 1.36, 1.59, 0.8],
  )
  const bushes = partGroup(root, 'bush')
  for (const [x, z, s] of [
    [-3.9, 0.08, 0.35],
    [-3.28, -0.14, 0.37],
    [-0.94, -0.16, 0.3],
    [1.69, 0.22, 0.27],
    [3.99, 0.19, 0.22],
    [3.39, 1.23, 0.23],
    [-1.89, 2.01, 0.17],
    [0.65, 1.18, 0.23],
    [1.13, 2.15, 0.2],
    [2.27, 2.12, 0.18],
  ]) {
    bush(bushes, x, z, s)
    shadows.push([x, lawn, z, 2.1 * s, 1.62 * s])
  }
  const grass = partGroup(root, 'grass')
  const flowers = partGroup(root, 'wildflower')
  for (let i = 0; i < 136; i++) {
    const a = rand() * tau,
      r = 0.76 + rand() * 0.18
    const x = Math.cos(a) * r * coast(a) * 4.65,
      z = Math.sin(a) * r * coast(a) * 3.4 - 0.31
    if (Math.abs(x) < 0.7 || (x < -2 && z > 0.67) || (x > 1 && x < 3 && z < 1.85)) continue
    const h = 0.07 + rand() * 0.1
    for (const k of [-1, 1])
      oval(
        grass,
        i % 3 === 0 ? 0xbbe846 : 0x72b630,
        x + k * 0.043,
        lawn + h / 2,
        z,
        0.042,
        h * 0.73,
        0.035,
        true,
      ).rotation.z = -0.59 * k
    if (i % 3 === 0)
      oval(flowers, [white, gold, 0xff7861, white][i % 4], x, lawn + h + 0.02, z, 0.072, 0.062, 0.074, true)
  }
  const rocks = partGroup(root, 'rock')
  for (let i = 0; i < 68; i++) {
    const a = rand() * tau,
      r = coast(a) * (0.85 + rand() * 0.17)
    const x = Math.cos(a) * r * 5.32,
      z = Math.sin(a) * r * 4.24
    if (z > 1.5 && Math.abs(x) < 3.5) continue
    const s = 0.085 + rand() ** 2 * 0.38
    const y = r / coast(a) > 0.96 ? 0.01 : 0.164
    oval(rocks, [0x818787, 0x9e9990, 0xb5ac96, 0x737d85][i % 4], x, y, z, s * 1.25, s * 0.93, s, true).rotation.x =
      a
  }
  for (const [x, z] of [
    [-3.8, 0.61],
    [-1.65, 1.69],
    [0.63, 2.16],
    [1.79, 2.32],
    [3.39, 1.56],
  ]) {
    for (let i = 0; i < 6; i++) {
      const u = x + (rand() - 0.5) * 0.44,
        v = z + (rand() - 0.5) * 0.35,
        h = rand() * 0.15 + 0.12
      oval(flowers, 0x49a54b, u, lawn + h / 2, v, 0.067, h * 0.62, 0.051, true)
      oval(flowers, [0xfff7df, 0xff7438, 0xf7be00][i % 3], u, lawn + h + 0.035, v, 0.081, 0.069, 0.081, true)
    }
  }
  pathAndFence(root)
  garden(root)
  beach(root, scene)
  jetty(root)
  shadows.push([0.7, 0.01, 5.07, 0.78, 1.14], [-0.47, lawn, 1.39, 0.52, 1.24])
  const sand = partGroup(root, 'sand')
  for (let i = 0; i < 128; i++) {
    const a = rand() * tau,
      r = coast(a) * (0.852 + rand() * 0.062)
    const x = Math.cos(a) * r * 5.32,
      z = Math.sin(a) * r * 4.24
    if (z < 0.4 || (x < 0 && z > 2.4)) continue
    const s = 0.018 + rand() * 0.025
    oval(sand, i % 2 ? 0xe8ae63 : 0xffedc4, x, 0.231, z, s * 1.21, 0.018, s, true)
  }
  const terrain = batch(root)
  terrain.name = 'islandTerrain'
  scene.add(terrain)
  const patches = contactShadows(scene, shadows)
  const fixtures = []
  const apples = []

  // 每件可布置的物品只移动自己的根。接触阴影跟随位置、朝向和显隐，共用地形的渐变材质。
  function anchor(id, x, z, width, depth = width, yaw = 0) {
    const obj = partGroup(scene, id, x, lawn, z, yaw)
    const shadow = place(obj, new T.Mesh(patches.geometry, patches.material), 0, 0.006, 0)
    shadow.rotation.x = -Math.PI / 2
    shadow.scale.set(width, depth, 1)
    shadow.raycast = () => {}
    fixtures.push({ id, obj, defaultPose: [x, z, T.MathUtils.radToDeg(yaw)] })
    return obj
  }

  const house = anchor('house', 0.31, -0.8, 2.04, 1.62, -0.407)
  house.name = 'houseAnchor'
  // 仅屋顶、阁楼和烟囱随楼层升高。它们和灯光始终使用相对房屋的坐标。
  const cottage = makeCottage()
  const attic = cottage.children.find((part) => part.userData.part === 'attic')
  attic.removeFromParent()
  delete attic.userData.part
  const walls = batch(cottage)
  const roof = batch(attic)
  walls.userData.climate = roof.userData.climate = 'house'
  roof.name = 'cottageRoof'
  house.add(walls, roof)
  const chimney = new T.Vector3(0.68, 2.68, -0.43)
  house.userData.chimney = chimney
  const lamps = [
    new T.Vector3(-3.03, 3.81, -1.25),
    new T.Vector3(-0.78, 0.82, 1.11),
    new T.Vector3(0.78, 0.82, 1.11),
    new T.Vector3(1.35, 0.82, 0),
    new T.Vector3(0, 1.72, 1.09),
  ]

  // 每种树只合并一次网格。单独缩放树身，不改变枝头苹果和拖动锚点的坐标系。
  const pines = [
    [-3.98, -0.78, 0.76],
    [-2, -2.06, 1.23],
    [-1.46, -1.57, 0.82],
    [-0.88, -2.6, 1.04],
    [0.72, -2.75, 1.2],
    [1.65, -2.36, 1.38],
    [2.43, -1.95, 1.04],
    [3.21, -1.43, 0.78],
    [4.01, -0.47, 0.59],
  ]
  const orchard = [
    [2.93, -0.68, 1.04],
    [-1.89, -0.46, 0.75],
  ]
  function plant(rows, tree, kind, radius) {
    tree.userData.climate = kind
    rows.forEach(([x, z, size], index) => {
      const obj = anchor(kind + index, x, z, radius * size)
      const trunk = tree.clone()
      trunk.scale.setScalar(size)
      obj.add(trunk)
      if (kind === 'tree') addFruit(obj, size, apples, fixtures)
    })
  }
  plant(pines, pine(), 'pine', 0.88)
  plant(orchard, fruitTree(), 'tree', 1.13)
  const kitten = place(scene, makeKitten(), 0.39, lawn, 1.67, -0.28)
  kitten.userData.part = 'cat'
  return { chimney, kitten, lamps, apples, fixtures }
}
