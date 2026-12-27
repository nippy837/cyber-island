import * as T from 'three'
import { batch, box, cylinder, group, mesh, oval, place, tau } from './shapes.js'
import { bead, board, leaf, turned } from './miniature.js'
import { fabric } from './tailoring.js'
import { cocoa, ivory, oak, rod, sides } from './lifeShapes.js'
import { lantern } from './foodLights.js'

const brass = 0xffb845
const timber = 0xc97a39
const iron = 0x503426
const red = 0xef3925
export const kettle = [-0.089, 1.029, 0.178]
export const stallLights = sides.map((s) => [s * 0.554, 1.259, 0.308, 0.44, 0.752])

function wheel(body, x, z, radius) {
  const hub = group(body, x, radius + 0.024, z)
  for (let i = 0; i < 10; i++) {
    const spoke = group(hub, 0, 0, 0)
    spoke.rotation.z = (i * tau) / 10
    box(spoke, i % 2 ? 0xed9744 : 0xd78b41, 0, radius * 0.51, 0, 0.027, radius, 0.04)
  }
  const tread = cylinder(hub, iron, 0, 0, 0, 0.054, 0.054, 0.132, 10)
  tread.rotation.x = Math.PI / 2
  for (const [r, d, color] of [
    [radius, 0.028, iron],
    [radius - 0.024, 0.028, 0xf0a851],
  ]) {
    mesh(hub, new T.TorusGeometry(r, d, 5, radius < 0.18 ? 16 : 24), color, 0, 0, 0)
  }
  bead(hub, brass, 0, 0, Math.sign(z) * 0.059, 0.049, 0.049, 0.025)
}

function vegetables(p, x, z) {
  const basket = group(p, x, 0, z, 0.13)
  cylinder(basket, 0x99602e, 0, 0.112, 0, 0.188, 0.129, 0.217, 11)
  for (let i = 0; i < 11; i++) {
    const stave = group(basket, 0, 0, 0, (i * tau) / 11)
    board(stave, i % 2 ? timber : 0xdf9342, 0, 0.124, 0.158, 0.091, 0.229, 0.02).rotation.x = 0.27
  }
  for (const h of [0.162, 0.202])
    cylinder(basket, 0x974928, 0, h, 0, 0.155 + h * 0.23, 0.148 + h * 0.23, 0.016, 11)
  for (let i = 0; i < 5; i++) {
    const root = group(basket, 0, 0.17, 0, (i * tau) / 5)
    const carrot = group(root, 0, 0, 0.079)
    carrot.rotation.x = 0.339 + Math.sin(i * 11) * 0.18
    const top = 0.159 + Math.sin(i * 3.7) * 0.039
    cylinder(carrot, i % 2 ? 0xff7d11 : 0xf75c0e, 0, top / 2, 0, 0.061, 0.028, top, 8)
    bead(carrot, 0xff8915, 0, top, 0, 0.069, 0.049, 0.07)
    for (const dir of sides)
      leaf(carrot, dir === 1 ? 0x77b531 : 0x589528, 0, top + 0.02, 0, 0.127, 0.036, dir * 0.419, 0.127)
  }
}

function provisions(parent) {
  const body = group(parent, -0.048, 0, 0)
  body.scale.set(0.865, 1, 0.87)
  for (let i = 0; i < 2; i++) {
    const crate = group(body, -0.849, 0.169 + 0.337 * i, -0.188, i ? -0.038 : 0.09)
    board(crate, cocoa, 0, 0, 0, 0.349, 0.327, 0.372)
    for (const s of sides) {
      for (let j = -1; j <= 1; j++) {
        board(crate, 0xd48d46, 0.175 * s, 0, j * 0.115, 0.018, 0.31, 0.109)
        board(crate, 0xd48d46, j * 0.107, 0, 0.19 * s, 0.101, 0.31, 0.018)
      }
      board(crate, 0xecad60, 0, s * 0.137, 0, 0.399, 0.054, 0.416)
      board(crate, timber, -0.19, 0, 0, 0.022, 0.37, 0.042).rotation.x = 0.841
      board(crate, timber, 0, 0, s * 0.202, 0.039, 0.36, 0.02).rotation.z = 0.751
    }
  }
  vegetables(body, -0.827, 0.24)
}

function canopy(parent) {
  const body = group(parent, 0, 0.129, 0)
  const start = -0.786,
    width = 0.146
  const ridge = (v) => 1.492 + 0.212 * Math.sin(Math.PI * v)
  for (let i = 0; i < 11; i++) {
    const color = i % 2 ? ivory : 0xfa452f
    const x = start + i * width
    // 纵向裁片在木框上略微鼓起，垂边的扇形轮廓也保留背面。
    fabric(
      body,
      color,
      5,
      9,
      (u, v) => [x + width * u, ridge(v) + 0.012 * Math.sin(Math.PI * u), 0.49 - v * 0.96],
      (c, u, v) => c.setScalar(0.84 + 0.16 * Math.sin(Math.PI * u) + 0.07 * Math.sin(Math.PI * v))
    )
    for (const s of sides) {
      fabric(
        body,
        color,
        7,
        3,
        (u, v) => [
          x + width * u,
          1.492 + 0.012 * Math.sin(Math.PI * u) - v * (0.107 + 0.051 * Math.sqrt(4 * u * (1 - u))),
          0.01 + s * (0.48 + 0.011 * Math.sin(Math.PI * u) + 0.022 * v),
        ],
        (c, u, v) => c.setScalar(0.86 + 0.14 * Math.sin(Math.PI * u) - 0.095 * v)
      )
    }
  }
  for (const s of sides) {
    fabric(body, 0xd5371b, 12, 1, (u, v) => [
      s < 0 ? start : start + 11 * width,
      1.463 + v * (ridge(u) - 1.463),
      0.49 - u * 0.96,
    ])
    board(body, 0xaa5426, 0.01, 1.443, s * 0.399, 1.536, 0.074, 0.047)
    board(body, oak, 0.691 * s, 1.444, 0, 0.076, 0.082, 0.909)
    board(body, 0xde8c42, s * 0.536, 1.012, -0.208, 0.069, 0.939, 0.071)
  }
  board(body, 0xe6a559, 0.012, 1.692, 0.01, 1.684, 0.056, 0.058)
  for (const s of sides) bead(body, brass, s < 0 ? -0.831 : 0.85, 1.692, 0.01, 0.047)
}

function serving(body) {
  const pot = group(body, kettle[0], kettle[1], kettle[2])
  const enamel = turned(
    [
      [0, -0.238, 0.57],
      [0.141, -0.234, 0.61],
      [0.197, -0.203, 0.82],
      [0.221, -0.118],
      [0.22, -0.009],
      [0.233, 0.001],
      [0.234, 0.019],
      [0.21, 0.019, 1.2],
      [0.204, -0.029],
    ],
    24
  )
  mesh(pot, enamel, red, 0, 0, 0)
  cylinder(pot, iron, 0, -0.256, 0, 0.159, 0.184, 0.041)
  cylinder(pot, 0xff9d26, 0, -0.023, 0, 0.206, 0.206, 0.022, 24)
  for (const dir of sides) {
    board(pot, 0xcf2b16, dir * 0.242, -0.046, 0, 0.132, 0.031, 0.092)
    bead(pot, brass, dir * 0.264, -0.027, 0, 0.018, 0.011, 0.018)
  }
  for (let i = 0; i < 10; i++) {
    const h = group(pot, 0, 0, 0, 2.4 * i)
    bead(h, [0xffce69, 0x74b028, 0xfd5515][i % 3], 0, -0.019, i * 0.017, 0.034, 0.02, 0.034)
  }
  rod(pot, 0xd3803b, [0.104, -0.024, -0.075], [0.202, 0.205, -0.177], 0.012, 0.019)
  bead(pot, 0xc26f31, 0.204, 0.202, -0.175, 0.021, 0.039, 0.02).rotation.z = -0.44
  board(body, 0xf5bd6f, 0.397, 0.774, 0.135, 0.334, 0.041, 0.306, 0.02)
  cylinder(body, ivory, 0.389, 0.876, 0.12, 0.084, 0.069, 0.17)
  cylinder(body, 0x8b4c32, 0.389, 0.962, 0.12, 0.07, 0.06, 0.003)
  mesh(body, new T.TorusGeometry(0.047, 0.011, 6, 12), ivory, 0.476, 0.878, 0.12)
  for (const [x, y, z] of stallLights) {
    lantern(body, x, y, z, 0.605)
    rod(body, iron, [x, y + 0.195, z], [x, 1.645, z], 0.009)
  }
}

// 可移动餐车的轮毂、备菜篮、摊篷和挂灯都在同一局部坐标中。
export function streetCart(body) {
  board(body, 0x78432c, 0, 0.449, 0, 1.18, 0.468, 0.662, 0.027)
  for (const side of sides) {
    for (let i = -4; i <= 4; i++)
      board(body, i % 2 ? 0xb86633 : 0xcc763c, i * 0.129, 0.453, side * 0.336, 0.127, 0.412, 0.032)
    for (let i = -2; i <= 2; i++)
      board(body, i % 2 ? 0xce7636 : 0xdf8644, side * 0.59, 0.453, 0.13 * i, 0.038, 0.453, 0.129)
    for (const y of [0.248, 0.642]) board(body, 0xe39b53, 0, y, side * 0.36, 1.224, 0.065, 0.051)
    for (const d of sides) board(body, 0x8d4726, side * 0.58, 0.453, 0.336 * d, 0.084, 0.48, 0.074)
    wheel(body, -0.261, side * 0.403, 0.265)
    wheel(body, 0.446, side * 0.331, 0.117)
  }
  board(body, 0xf2ab5e, 0, 0.704, 0, 1.329, 0.091, 0.843, 0.028)
  // 从案板边缘垂下的小小条纹巾。
  for (let i = 0; i < 9; i++) {
    const x = 0.211 + 0.032 * i
    fabric(body, i % 2 ? 0xff7257 : ivory, 2, 4, (u, v) => [
      x + 0.032 * u,
      0.753 - v * 0.34,
      0.417 + 0.05 * v + 0.008 * Math.sin(((u + i) * Math.PI) / 2),
    ])
    board(body, i % 2 ? 0xff7257 : ivory, x + 0.016, 0.75, 0.34, 0.032, 0.006, 0.164)
  }
  for (const x of [-0.261, 0.446]) {
    cylinder(body, iron, x, x < 0 ? 0.289 : 0.141, 0, 0.038, 0.038, 0.817, 12).rotation.x = Math.PI / 2
    board(body, timber, x, x < 0 ? 0.307 : 0.214, 0, 0.105, x < 0 ? 0.075 : 0.17, 0.513)
  }
  provisions(body)
  catEmblem(body)
  gardenCrate(body)

  chalkMenu(body)
  backShelf(body)
  serving(body)
}

// 双面猫咪木招牌。远景靠轮廓识别，放大后能看见小围巾、胡须及铃铛。
function catEmblem(body) {
  const root = group(body, 0, 1.889, 0.184)
  for (const s of sides) {
    board(root, timber, s * 0.128, -0.033, 0, 0.042, 0.197, 0.063)
    cylinder(root, 0xf6a139, s * 0.121, 0.19, 0, 0.011, 0.096, 0.14, 10).rotation.z = -s * 0.34
    for (const d of sides)
      cylinder(root, 0xff9384, s * 0.13, 0.187, d * 0.033, 0.002, 0.052, 0.097, 8).rotation.z = -s * 0.338
  }
  oval(root, 0xffb945, 0, 0.084, 0, 0.248, 0.163, 0.094)
  for (const s of sides) {
    const face = group(root, 0, 0.097, 0, s < 0 ? Math.PI : 0)
    oval(face, ivory, 0, -0.027, 0.045, 0.202, 0.126, 0.059)
    for (const d of sides) {
      oval(face, iron, d * 0.068, -0.012, 0.102, 0.013, 0.019, 0.009)
      oval(face, 0xff9172, d * 0.114, -0.051, 0.094, 0.025, 0.013, 0.008)
      for (let i = 0; i < 2; i++)
        oval(face, 0xe48c32, d * 0.162, 0.024 - i * 0.046, 0.071, 0.032, 0.011, 0.011).rotation.set(
          0,
          d * 0.56,
          d * 0.27
        )
      const mouth = new T.TorusGeometry(0.019, 0.005, 5, 11, Math.PI)
      mesh(face, mouth, iron, d * 0.019, -0.039, 0.105).rotation.z = Math.PI
    }
    for (let i = -1; i <= 1; i++) {
      const stripe = oval(face, 0xec7e24, i * 0.05, 0.077, 0.076, 0.012, 0.038, 0.009)
      stripe.rotation.set(-0.55, 0, i * -0.118)
    }
    board(face, red, 0, -0.157, 0.038, 0.207, 0.039, 0.074, 0.017)
    bead(face, brass, 0, -0.18, 0.084, 0.034)
  }
}

function gardenCrate(body) {
  const bucket = group(body, -0.781, 0.676, -0.154, 0.117)
  for (const s of sides) {
    board(bucket, timber, 0, 0.069, s * 0.155, 0.327, 0.097, 0.017)
    board(bucket, 0xe7aa54, s * 0.149, 0.069, 0, 0.024, 0.131, 0.339)
  }
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7
    oval(
      bucket,
      i % 2 ? 0xff8a12 : 0xf46a0d,
      0.05 * Math.sin(a),
      0.142,
      0.037 + 0.05 * Math.cos(a),
      0.055,
      0.088,
      0.051
    )
  }
  cylinder(bucket, 0x536d22, 0, 0.239, 0.037, 0.017, 0.024, 0.083, 7).rotation.z = -0.24
  leaf(bucket, 0x85ba37, 0, 0.25, 0.037, 0.109, 0.05, 1.09)
  for (let i = 0; i < 3; i++) {
    const t = group(bucket, -0.098 + i * 0.093, 0.155, -0.085)
    oval(t, 0xf63219, 0, 0, 0, 0.051, 0.049, 0.051)
    for (const s of sides) leaf(t, 0x77a32f, 0, 0.043, 0, 0.042, 0.018, s * 1.12)
  }
  const herbs = group(body, 0.702, 0.009, -0.208)
  cylinder(herbs, 0xce5a2a, 0, 0.127, 0, 0.139, 0.092, 0.236, 12)
  cylinder(herbs, 0xef8247, 0, 0.232, 0, 0.152, 0.152, 0.048, 12)
  cylinder(herbs, cocoa, 0, 0.258, 0, 0.134, 0.134, 0.009, 12)
  for (let i = 0; i < 9; i++) {
    const sprig = group(herbs, 0, 0.249, 0, i * 2.4)
    const h = 0.188 + 0.085 * Math.sin(i * 7)
    leaf(sprig, i % 2 ? 0x619424 : 0x94b922, 0, 0.03, 0.039, h, 0.051, 0.009, 1.121)
    if (i % 2) continue
    rod(sprig, 0x579824, [0, 0, 0], [0, h, 0.074], 0.007)
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5
      bead(sprig, i % 4 ? 0xff8490 : ivory, 0.033 * Math.sin(a), h + 0.028 * Math.cos(a), 0.074, 0.024)
    }
    bead(sprig, brass, 0, h, 0.093, 0.021)
  }
}

function chalkMenu(body) {
  const frame = group(body, 0.77, 0.305, -0.253, 1.49)
  frame.rotation.x = -0.178
  board(frame, 0xeda551, 0, 0, 0, 0.334, 0.417, 0.054)
  board(frame, 0x253e36, 0, 0, 0.027, 0.292, 0.372, 0.014)
  for (const s of sides) {
    board(frame, oak, 0.139 * s, -0.215, 0, 0.035, 0.181, 0.048)
    oval(frame, brass, 0.134 * s, 0.168, 0.035, 0.012, 0.012, 0.004)
  }
  // 粉笔勾出的胡萝卜汤，文字用短笔画概括，避免依赖字体和贴图。
  for (const s of sides) {
    board(frame, ivory, s * 0.055, 0.131, 0.039, 0.013, 0.052, 0.007).rotation.z = -0.235
    board(frame, ivory, s * 0.102, 0.04, 0.039, 0.043, 0.017, 0.007)
  }
  oval(frame, 0xe9783b, 0, 0.033, 0.039, 0.086, 0.064, 0.006)
  board(frame, 0x253e36, 0, 0.078, 0.041, 0.179, 0.047, 0.015)
  board(frame, ivory, 0, 0.053, 0.052, 0.187, 0.012, 0.006)
  for (let i = 0; i < 3; i++) {
    board(
      frame,
      i === 0 ? 0xffb041 : ivory,
      -0.033,
      -0.062 - i * 0.039,
      0.038,
      0.107 + 0.024 * i,
      0.008,
      0.006
    )
    bead(frame, 0xffbf51, 0.091, -0.062 - i * 0.039, 0.037, 0.011)
  }
}

function backShelf(body) {
  board(body, 0x823e1b, 0, 0.897, -0.348, 1.173, 0.31, 0.056)
  board(body, timber, 0, 1.053, -0.311, 1.205, 0.066, 0.219)
  for (const s of sides) {
    board(body, 0xe3a44d, 0.567 * s, 1.311, -0.349, 0.057, 0.571, 0.057)
    oval(body, brass, 0.567 * s, 1.466, -0.314, 0.018)
  }
  for (let i = 0; i < 5; i++) {
    const x = 0.116 + i * 0.091
    cylinder(body, [ivory, 0xb4c976, 0xd67131, 0xffcf46, ivory][i], x, 1.143, -0.276, 0.037, 0.036, 0.122, 11)
    cylinder(body, 0xa75b2b, x, 1.209, -0.276, 0.034, 0.034, 0.022, 10)
  }
}

export function cartMotion(body) {
  const cloth = new T.Group()
  canopy(cloth)
  const roof = place(body, batch(cloth), 0, 0, 0)
  const panel = new T.Group()
  for (let i = 0; i < 7; i++) {
    board(panel, i % 2 ? 0x85a168 : 0x789663, (i - 3) * 0.15, -0.184, 0, 0.148, 0.368, 0.027)
  }
  for (const s of sides) {
    board(panel, 0xb56a39, 0, s * 0.154 - 0.184, 0, 1.071, 0.059, 0.041)
    board(panel, iron, s * 0.372, -0.058, -0.024, 0.042, 0.13, 0.025)
    oval(panel, brass, s * 0.372, -0.102, -0.044, 0.013, 0.013, 0.004)
  }
  const shutter = place(body, batch(panel), 0, 1.469, -0.371)
  return (time, wind, night, open) => {
    // 挂帘与后窗共用车身局部坐标，昼开夜合，留一条透光缝隙。
    roof.rotation.z = 0.008 * Math.sin(time * 1.9) * (1 + wind)
    shutter.rotation.x = 0.055 + 1.31 * Math.max(open, 0.54 * (1 - night))
  }
}
