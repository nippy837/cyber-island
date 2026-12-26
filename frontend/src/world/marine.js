import * as T from 'three'
import { box, cylinder, group, mesh, partGroup, randomSequence, tau } from './shapes.js'
import { gold, ink, ivory, rod, sides } from './lifeShapes.js'
import { bead, board, surface, turned } from './miniature.js'

const vermilion = 0xf34b31
const brass = 0xe9a444

function hoop(p, color, x, y, z, r, thickness, count = 24) {
  return mesh(p, new T.TorusGeometry(r, thickness, 5, count), color, x, y, z)
}

function porthole(tower, y, yaw) {
  const wall = group(tower, 0, y, 0, yaw)
  const pane = group(wall, 0, 0, 0.66 - y * 0.101)
  pane.rotation.x = -0.101
  cylinder(pane, ink, 0, 0, 0, 0.148, 0.15, 0.078, 18).rotation.x = Math.PI / 2
  cylinder(pane, 0x6bbdc6, 0, 0, 0.044, 0.115, 0.115, 0.015, 18).rotation.x = Math.PI / 2
  hoop(pane, brass, 0, 0, 0.052, 0.119, 0.014, 18)
  box(pane, 0xd2f7eb, -0.04, 0.046, 0.053, 0.014, 0.066, 0.006).rotation.z = -0.67
  for (const s of sides) bead(pane, gold, 0.127 * s, 0, 0.064, 0.011)
  board(pane, ivory, 0, -0.149, 0.02, 0.243, 0.036, 0.11)
}

function entrance(tower) {
  for (let i = 0; i < 3; i++)
    board(
      tower,
      [0xc6bba5, 0xdac8a9, 0xf3dcaf][i],
      0,
      0.073 + 0.128 * i,
      0.966 - 0.121 * i,
      0.626 - 0.059 * i,
      0.177,
      0.239,
      0.025
    )
  const door = group(tower, 0, 0.814, 0.591)
  // 拱门贴合上窄下宽的塔身，门楣包覆门板，脚下三级石阶接到草地。
  door.rotation.x = -0.101
  for (const [r, z, color] of [
    [0.217, 0, ink],
    [0.173, 0.033, 0x166465],
  ]) {
    cylinder(door, color, 0, 0, z, r, r, 0.095, 20).rotation.x = Math.PI / 2
    box(door, color, 0, -0.2, z, r * 2, 0.408, 0.096)
  }
  for (let i = -2; i <= 2; i++) {
    const h = 0.38 + Math.sqrt(0.17 ** 2 - ((Math.abs(i) + 0.5) * 0.064) ** 2)
    board(door, i % 2 ? 0x248d90 : 0x308f91, 0.065 * i, h / 2 - 0.389, 0.082, 0.062, h, 0.017)
  }
  cylinder(door, ink, 0, 0.01, 0.097, 0.077, 0.077, 0.014, 16).rotation.x = Math.PI / 2
  hoop(door, brass, 0, 0.01, 0.104, 0.067, 0.013, 16)
  board(door, brass, 0.092, -0.198, 0.103, 0.044, 0.097, 0.019)
  bead(door, gold, 0.092, -0.174, 0.128, 0.027)
}

// 两条边共用相同的起伏，尾端内收，形成随风卷起的燕尾旗。
function pennant(tower) {
  const flag = partGroup(tower, 'flag')
  const points = [],
    faces = [],
    shades = []
  for (let i = 0; i <= 13; i++) {
    const t = i / 13
    for (let j = -1; j <= 1; j++) {
      const n = j === 0 && i > 9 ? (9 + (i - 9) / 4) / 13 : t
      const wave = tau * n * 1.09
      const light = 1 + 0.17 * Math.sin(wave + 0.4)
      points.push(
        -0.616 * n,
        4.208 + j * (0.126 - n * 0.036) + Math.sin(wave) * 0.029,
        0.049 * Math.sin(wave)
      )
      shades.push(light, light, light)
      if (!i || j < 0) continue
      const k = i * 3 + j + 1
      faces.push(k - 4, k - 1, k, k, k - 3, k - 4)
    }
  }
  mesh(flag, surface(points, faces, shades), 0xff482b, 0, 0, 0)
  board(flag, ivory, -0.056, 4.22, 0.026, 0.037, 0.237, 0.019).rotation.y = 0.412
}

function gallery(tower) {
  mesh(
    tower,
    turned(
      [
        [0.39, 2.61],
        [0.46, 2.662],
        [0.5, 2.785],
        [0.648, 2.83],
        [0.659, 2.89],
        [0.63, 2.921, 1.47],
        [0, 2.921],
      ],
      32
    ),
    0x294859,
    0,
    0,
    0
  )
  const beacon = partGroup(tower, 'beacon')
  mesh(
    beacon,
    turned(
      [
        [0.351, 2.921, 0.65],
        [0.339, 2.996],
        [0.353, 3.021, 1.18],
        [0.34, 3.049],
        [0.34, 3.145],
        [0.358, 3.199, 1.54],
        [0.34, 3.248, 1.27],
        [0.34, 3.339],
        [0.353, 3.364, 1.18],
        [0.339, 3.389],
        [0.349, 3.448, 0.65],
      ],
      24
    ),
    0xffda70,
    0,
    0,
    0
  )
  for (let i = 0; i < 10; i++) {
    const bay = group(tower, 0, 0, 0, ((i + 0.5) * tau) / 10)
    board(bay, 0x375466, 0, 2.719, 0.509, 0.055, 0.262, 0.07).rotation.x = 0.861
    cylinder(bay, ink, 0, 3.064, 0.575, 0.015, 0.023, 0.337, 6)
    cylinder(bay, ink, 0, 3.18, 0.352, 0.021, 0.021, 0.539, 6).userData.part = 'beacon'
    bead(bay, brass, 0, 3.246, 0.575, 0.028)
  }
  hoop(tower, brass, 0, 3.239, 0, 0.575, 0.021, 30).rotation.x = Math.PI / 2
  hoop(tower, ink, 0, 3.075, 0, 0.575, 0.01, 30).rotation.x = Math.PI / 2
  cylinder(tower, ink, 0, 3.46, 0, 0.494, 0.461, 0.074, 32)
  // 顶棚轮廓逐渐收紧，每片金属板的折线用同一圈顶点勾出。
  mesh(
    tower,
    turned(
      [
        [0.488, 3.489, 0.69],
        [0.513, 3.515],
        [0.49, 3.55],
        [0.36, 3.718],
        [0.19, 3.814],
        [0.07, 3.84],
        [0, 3.852],
      ],
      40,
      (angle, j, r, y, tint) => {
        const fold = Math.max(0, Math.cos(10 * angle))
        return [r * (1 + 0.025 * fold), y, tint * (1 + 0.16 * fold)]
      }
    ),
    vermilion,
    0,
    0,
    0
  )
  bead(tower, brass, 0, 3.866, 0, 0.082)
  cylinder(tower, ink, 0, 4.099, 0, 0.016, 0.022, 0.509, 8)
  bead(tower, gold, 0, 4.365, 0, 0.035)
  pennant(tower)
}

export function lighthouse(root) {
  const tower = partGroup(root, 'lighthouse', -3.03, 0.62, -1.25, 0.36)
  cylinder(tower, 0x9d9281, 0, 0.119, 0, 0.764, 0.934, 0.298, 24)
  for (let i = 0; i < 18; i++) {
    const stone = group(tower, 0, 0, 0, (i * tau) / 18)
    board(
      stone,
      [0xa9a295, 0xb0aa9b, 0xbcb2a2][i % 3],
      0,
      0.112,
      0.818,
      0.28,
      0.27,
      0.213,
      0.034
    ).rotation.x = -0.29
  }
  mesh(
    tower,
    turned(
      [
        [0.793, 0.239],
        [0.789, 0.295],
        [0.707, 0.386],
        [0.7, 0.423],
        [0.611, 0.428],
      ],
      32
    ),
    0xfff0ce,
    0,
    0,
    0
  )
  for (let i = 0; i < 5; i++) {
    const r = 0.618 - i * 0.046
    const y = 0.415 + i * 0.455
    mesh(
      tower,
      turned(
        [
          [r, y, 0.88],
          [r - 0.002, y + 0.025],
          [r - 0.042, y + 0.425],
          [r - 0.046, y + 0.455, 0.94],
        ],
        32
      ),
      i % 2 ? vermilion : 0xfff8dd,
      0,
      0,
      0
    )
  }
  for (const [yaw, y] of [
    [-0.68, 0.636],
    [-0.86, 0.711],
    [0.75, 1.11],
    [-0.82, 1.542],
    [-0.65, 1.618],
    [1.17, 1.776],
    [-1.13, 2.004],
    [-0.71, 2.47],
    [0.86, 2.407],
    [2.35, 2.11],
    [3.67, 1.731],
    [2.54, 0.667],
    [3.72, 0.556],
  ]) {
    const patch = group(tower, 0, 0, 0, yaw)
    const red = Math.floor((y - 0.415) / 0.455) % 2
    board(patch, red ? 0xe33e26 : 0xf5e4bd, 0, y, 0.651 - 0.101 * y, 0.147, 0.063, 0.022).rotation.x = -0.101
  }
  entrance(tower)
  for (const yaw of [0, Math.PI]) {
    porthole(tower, 1.548, yaw)
    porthole(tower, 2.386, yaw)
  }
  gallery(tower)
}

function plank(pier, i, rand) {
  const plank = group(pier, 0, 0.287, i * 0.219 - 0.19, 0.008 * Math.sin(i * 2.6))
  const tint = new T.Color([0xbd7749, 0xe2a260, 0xe5a965, 0xd18a52][i % 4])
  board(plank, tint.getHex(), 0, 0, 0, 1.055 + rand() * 0.066, 0.107, 0.208, 0.014)
  // 薄木纹两端收尖。明暗相近，没有等距条纹，缩回全岛时仍能读出整块木板。
  for (let j = 0; j < 3; j++) {
    const x = (rand() - 0.5) * 0.53
    const z = -0.06 + j * 0.057 + rand() * 0.009
    const r = 0.091 + rand() * 0.154
    const shade = tint
      .clone()
      .multiplyScalar(j === 1 ? 1.18 : 0.82)
      .getHex()
    mesh(
      plank,
      surface(
        [
          -r,
          0,
          0,
          -r * 0.28,
          0,
          0.012,
          -r * 0.28,
          0,
          -0.002,
          r * 0.53,
          0,
          0.004,
          r * 0.55,
          0,
          -0.008,
          r,
          0,
          0.001,
        ],
        [0, 1, 2, 1, 3, 2, 3, 4, 2, 3, 5, 4]
      ),
      shade,
      x,
      0.0545,
      z
    )
  }
  for (const s of sides) bead(plank, 0x86543d, 0.367 * s, 0.053, 0, 0.018, 0.006, 0.018)
}

function piling(pier, x, z) {
  const post = group(pier, x, 0, z)
  mesh(
    post,
    turned(
      [
        [0.098, -0.17, 0.31],
        [0.101, 0.011, 0.53],
        [0.097, 0.059, 0.72],
        [0.097, 0.12, 0.97],
        [0.089, 0.573],
        [0.08, 0.592],
      ],
      12,
      (a, j, r, y, tint) => [r, y, tint * (0.93 + 0.13 * Math.sin(a * 5))]
    ),
    0x9d5737,
    0,
    0,
    0
  )
  cylinder(post, 0xf1bc7b, 0, 0.582, 0, 0.081, 0.089, 0.021, 12)
  hoop(post, 0xcf935d, 0.009, 0.593, -0.007, 0.046, 0.004, 12).rotation.x = Math.PI / 2
  for (const [y, color] of [
    [0.414, 0xebca96],
    [0.453, 0xffe4b6],
    [0.491, 0xffefc9],
  ])
    hoop(post, color, 0, y, 0, 0.092, 0.021, 12).rotation.x = Math.PI / 2
}

export function jetty(root) {
  const pier = partGroup(root, 'jetty', 0.17, 0, 3.64, 0.32)
  const rand = randomSequence(73)
  for (let i = 0; i < 12; i++) plank(pier, i, rand)
  for (const side of sides) {
    const x = side * 0.515
    board(pier, 0x955537, side * 0.38, 0.19, 0.97, 0.104, 0.15, 2.65)
    for (const z of [-0.09, 0.99, 2.092]) piling(pier, x, z)
    for (const z of [-0.09, 0.99]) {
      const curve = new T.QuadraticBezierCurve3(
        new T.Vector3(x, 0.483, z),
        new T.Vector3(x * 1.036, 0.27, z + 0.55),
        new T.Vector3(x, 0.483, z + 1.09)
      )
      mesh(pier, new T.TubeGeometry(curve, 10, 0.018, 5), 0xffdfac, 0, 0, 0)
    }
  }
  const buoy = partGroup(pier, 'lifebuoy', 0.567, 0.577, 1.58)
  buoy.rotation.set(0, 1.57, -0.145)
  // 红白相间的弧段共用截面。近看不会出现套环叠在救生圈上的穿插。
  const band = new T.TorusGeometry(0.222, 0.063, 8, 4, Math.PI / 6)
  const tube = new T.TorusGeometry(0.222, 0.063, 8, 8, Math.PI / 3)
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2
    mesh(buoy, band, ivory, 0, 0, 0).rotation.z = angle - Math.PI / 12
    mesh(buoy, tube, vermilion, 0, 0, 0).rotation.z = angle + Math.PI / 12
  }
  rod(buoy, 0xe8c188, [-0.088, -0.212, -0.041], [0.088, -0.212, -0.041], 0.016)
}
