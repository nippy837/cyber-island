import * as T from 'three'
import { batch, group, mesh, partGroup, place, randomSequence, tau } from './shapes.js'
import { rod } from './lifeShapes.js'
import { bead, leaf, turned } from './miniature.js'

// 树干向阳面有少量偏亮的木纹，根部弯向草坪。枝干与叶层最终合并成一份可复用模型。
function trunk(tree, radius) {
  const body = turned(
    [
      [1.38, -0.04, 0.67],
      [1.04, 0.16, 1],
      [0.78, 0.47, 0.98],
      [0.74, 0.85, 0.88],
      [0.4, 1.28, 0.7],
    ],
    11,
    (a, j, r, y, tint) => [
      r * (1 + 0.067 * Math.sin(5 * a + 0.35 * j)),
      y,
      tint * (0.92 + 0.12 * Math.cos(5 * a)),
    ]
  )
  mesh(tree, body, 0xa15b33, 0, 0, 0).scale.set(radius, 1, radius)
  for (let i = 0; i < 5; i++) {
    const root = group(tree, 0, 0, 0, 1.257 * i)
    rod(
      root,
      i % 2 ? 0x884b31 : 0x9b5634,
      [0, 0.177, radius * 0.61],
      [0, 0, radius * 1.79],
      radius * 0.48,
      0.022
    )
  }
}

export function pine() {
  const tree = new T.Group()
  trunk(tree, 0.122)
  const greens = [0x0d7155, 0x13865d, 0x249956, 0x4caf57]
  // 每层有错开的枝尖和微微下垂的裙边，顶端起伏较小，远看仍是完整的松树轮廓。
  for (let j = 0; j < greens.length; j++) {
    const branches = 8 - j
    const radius = 0.737 - 0.107 * j
    const tip = j === 3
    const waviness = (a, h) =>
      0.109 * Math.cos(branches * a + h * 0.61) + 0.045 * Math.sin(3 * a + j * 2) + 0.025 * Math.sin(5 * a)
    const shape = turned(
      [
        [0, 0.07, 0.42],
        [0.78, 0, 0.63],
        [1, 0.05, 0.96],
        [0.974, 0.15, 1.05],
        [0.72, 0.36, 1],
        [0.39, 0.625, 0.95],
        [0.117, 0.858, 1],
        [0, 0.908, 1.17],
      ],
      branches * 4,
      (a, k, r, h, tint) => {
        const wave = waviness(a, h)
        return [r * (0.935 + wave), h - (k < 4 ? 0.81 : 0.28) * r * wave, tint * (1 + wave)]
      }
    )
    const tier = group(tree, 0, 0.382 + j * 0.394, 0, 1.23 * j)
    mesh(tier, shape, greens[j], 0, 0, 0).scale.set(radius, tip ? 1.04 : 1, radius)
    tier.rotation.z = Math.sin(j * 1.9) * 0.064
    // 枝干较粗的地方点缀同一方向的几簇新芽。
    for (let i = 0; i < branches; i++) {
      if ((i + j) % 3 === 1) continue
      const angle = (i * tau) / branches
      const sprig = group(tier, 0, 0, 0, angle)
      const wave = waviness(angle, 0.15)
      for (const side of [-1, 1]) {
        leaf(
          sprig,
          j < 2 ? 0x279962 : 0x61ba55,
          0,
          0.15 - 0.81 * wave,
          radius * (0.88 + wave),
          radius * 0.328,
          radius * 0.081,
          Math.PI + side * 0.32,
          0.453
        )
      }
    }
  }
  return batch(tree)
}

// 分枝末端的叶团共用一张不规则曲面，绕自身转动后能拼出不同的树冠。
const cloud = turned(
  [
    [0, -0.94, 0.42],
    [0.47, -0.87, 0.56],
    [0.83, -0.57, 0.77],
    [1, -0.08, 0.98],
    [0.96, 0.35, 1.04],
    [0.77, 0.68, 1.09],
    [0.39, 0.92, 1.16],
    [0, 1, 1.18],
  ],
  16,
  (a, j, r, y, tint) => {
    const ripple = 0.055 * Math.cos(5 * a + 0.39 * j) + 0.043 * Math.sin(3 * a - 0.37 * j)
    return [r * (1 + ripple), y + r * ripple, tint * (1 + ripple)]
  }
)

// 在树冠已有的顶点上沿法线长出小叶，不会悬空，也不需要逐叶更新动画。
function newLeaves(mound, count, size, seed, tones) {
  const { position, normal } = mound.geometry.attributes
  const random = randomSequence(seed)
  const up = new T.Vector3(0, 0, 1)
  const n = new T.Vector3()
  for (let i = 0; i < count; i++) {
    // 取叶团中上段。下缘由树干、草地和周围的枝条自然遮蔽。
    const index = 48 + ((i * 23 + Math.floor(random() * 4)) % 64)
    const branch = group(mound, 0, 0, 0)
    branch.position.fromBufferAttribute(position, index).multiplyScalar(0.975)
    n.fromBufferAttribute(normal, index)
    branch.quaternion.setFromUnitVectors(up, n.normalize())
    branch.rotateZ(i * 2.4 + random())
    for (const side of [-1, 1]) {
      const length = size * (0.72 + 0.37 * random())
      const c = tones[Math.floor(random() * tones.length)]
      leaf(
        branch,
        c,
        0,
        0,
        0,
        length,
        length * 0.367,
        side * (0.56 + 0.42 * random()),
        0.12 + random() * 0.39
      )
    }
  }
}

const young = [0xabda43, 0x8ac43b, 0x85bc32, 0xadce30, 0x76b435]
const hedge = [0x9acc39, 0x5fb945, 0x7ac940, 0xa3dc49, 0x53aa44]
export function crown(p, color, x, y, z, w, h, d, angle = 0) {
  const mound = mesh(p, cloud, color, x, y, z)
  mound.scale.set(w, h, d)
  mound.rotation.y = angle
  const low = w < 0.4
  newLeaves(mound, low ? 9 : 22, low ? 0.42 : 0.27, 12853 * x + 96412 * z + 17747 * y, low ? hedge : young)
  return mound
}

export function fruitTree() {
  const tree = new T.Group()
  trunk(tree, 0.145)
  for (const side of [-1, 1]) {
    rod(tree, 0x8c4b31, [0, 0.46, 0], [side * 0.42, 1.21, 0], 0.088, 0.062)
    rod(tree, 0x8c4b31, [side * 0.19, 0.8, 0], [side * 0.32, 1.28, 0.26], 0.056, 0.033)
  }
  rod(tree, 0x9e6038, [0, 0.54, 0], [0.071, 1.52, -0.39], 0.086, 0.054)
  crown(tree, 0x4b9a39, -0.14, 1.31, -0.29, 0.75, 0.55, 0.56, 0.135)
  crown(tree, 0x6ab133, -0.48, 1.47, 0, 0.574, 0.589, 0.535)
  crown(tree, 0x7fc02b, 0.47, 1.54, 0.013, 0.589, 0.61, 0.551, 0.59)
  crown(tree, 0x95c82c, 0.013, 1.885, -0.142, 0.717, 0.69, 0.657, 0.47)
  crown(tree, 0x80bf28, 0.045, 1.401, 0.303, 0.624, 0.493, 0.45)
  crown(tree, 0x74b933, -0.462, 1.884, -0.069, 0.46, 0.386, 0.48)
  crown(tree, 0x97cb2f, 0.13, 1.866, 0.32, 0.426, 0.343, 0.355)
  // 留出六颗苹果正面的拾取空间。叶簇主要在边线和相邻叶团之间露出。
  for (const [x, y, z, a, tilt] of [
    [-0.88, 1.64, 0.25, 1.04, 0.73],
    [-0.61, 1.96, 0.362, 0.5, 0.29],
    [0.5, 1.27, 0.507, 0.86, -0.67],
    [0.86, 1.66, 0.38, 0.92, -0.32],
    [0.57, 1.905, 0.411, 0.9, -0.04],
    [0.012, 1.91, 0.652, 0.57, 0.44],
    [-0.186, 1.406, 0.69, 0.74, -0.12],
    [-0.245, 1.682, 0.639, 0.47, -0.21],
    [-0.035, 2.349, 0.254, 0.41, 0.33],
    [-0.335, 2.326, 0.058, 0.8, 0.66],
    [0.3, 2.405, -0.162, 0.52, -0.24],
    [0.143, 1.098, 0.629, 0.96, 0.14],
  ]) {
    const sprig = group(tree, x, y, z, x * 1.12)
    sprig.rotation.z = tilt
    for (const side of [-1, 1]) {
      leaf(sprig, side > 0 ? 0xc0df4b : 0x6fab32, 0, 0, 0, 0.231, 0.064, side * a, 0.458)
    }
  }
  return batch(tree)
}

// 果肉、短梗和叶片共用局部坐标。成长系统只会给红色通道占优的顶点染色。
const skin = turned(
  [
    [0, -0.11, 0.57],
    [0.055, -0.132, 0.71],
    [0.094, -0.1, 0.88],
    [0.127, -0.021, 0.97],
    [0.136, 0.046],
    [0.117, 0.097],
    [0.072, 0.125],
    [0.034, 0.118, 0.94],
    [0, 0.097, 0.63],
  ],
  15,
  (a, j, r, y, tint) => {
    const rib = 0.026 * Math.cos(5 * a + 0.42)
    return [r * (1 + rib), y + r * rib * 2.4, tint]
  }
)
export function apple(index = 0) {
  const fruit = new T.Group()
  mesh(fruit, skin, 0xff4925, 0, 0, 0)
  const side = index % 3 ? 1 : -1
  rod(fruit, 0x50542c, [0, 0.093, 0], [side * 0.024, 0.191, 0], 0.009, 0.012)
  leaf(fruit, 0x437b24, 0, 0.144, 0.017, 0.148, 0.043, -1.08 * side, 0.07)
  leaf(fruit, 0x80ae2a, side * 0.012, 0.155, 0, 0.094, 0.032, 0.84 * side, -0.08)
  bead(fruit, 0xffffbf, -0.049, 0.085, 0.108, 0.013, 0.024, 0.009).rotation.set(-0.52, -0.4, -0.41)
  return batch(fruit)
}

export function addFruit(tree, size, apples, fixtures) {
  // 西侧小树靠近扩建后的阳台，右边的果实略靠近树心，采摘时不会被立柱遮住。
  const right = size < 1 ? [0.47, 1.793, 0.573] : [0.67, 1.67, 0.566]
  for (const [a, b, c] of [
    [-0.66, 1.6, 0.535],
    [0.17, 1.47, 0.768],
    right,
    [-0.23, 2.12, 0.5],
    [0.36, 2.22, 0.482],
    [-0.435, 1.224, 0.685],
  ]) {
    const id = 'apple' + apples.length
    const obj = partGroup(tree, id, a * size, 0, c * size)
    const fruit = place(obj, apple(apples.length), 0, b * size, 0)
    fruit.name = 'fruit'
    fruit.scale.setScalar(size)
    fixtures.push({ id, obj, tree: tree.userData.part, defaultPose: [obj.position.x, obj.position.z, 0] })
    apples.push(fruit)
  }
}
