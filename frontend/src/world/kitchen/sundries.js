import * as T from 'three'
import { batch, box, cylinder, group, mesh, oval, place, ring, tau } from '../shapes.js'
import { sides, rod } from '../lifeShapes.js'
import { board, leaf, turned } from '../miniature.js'
import { fabric } from '../tailoring.js'
import { at, pipe } from './joinery.js'

const cocoa = 0x633321,
  cream = 0xfff1d7,
  gold = 0xf6af36

function herbs(root, x, y, z, size) {
  const plant = group(root, x, y, z)
  plant.scale.setScalar(size)
  mesh(
    plant,
    turned(
      [
        [0, 0],
        [0.108, 0, 0.55],
        [0.141, 0.175],
        [0.153, 0.176],
        [0.154, 0.204],
        [0.129, 0.206],
        [0.118, 0.171],
      ],
      21
    ),
    0xd06732,
    0,
    0,
    0
  )
  cylinder(plant, cocoa, 0, 0.179, 0, 0.124, 0.12, 0.015)
  for (let i = 0; i < 18; i++) {
    const part = group(plant, 0, 0.268 + 0.007 * i, 0, i * 2.379)
    leaf(
      part,
      [0x7c9f21, 0x5c8a13, 0x9db62a, 0x599335][i % 4],
      0,
      0,
      0.018,
      0.22 - 0.005 * i,
      0.067,
      0.19 * Math.sin(i * 7),
      1.98 - i * 0.109
    )
  }
  cylinder(plant, 0x719231, 0, 0.324, 0, 0.012, 0.027, 0.29)
}

function vessel(root, x, y, z, size, style = 0) {
  const pot = group(root, x, y, z)
  pot.scale.setScalar(size)
  mesh(
    pot,
    turned(
      [
        [0, 0],
        [0.077, 0, 0.55],
        [0.089, 0.022],
        [0.094, 0.143],
        [0.086, 0.162],
        [0.069, 0.164],
        [0.068, 0.155],
      ],
      18
    ),
    cream,
    0,
    0,
    0
  )
  cylinder(pot, style ? 0xb96c30 : 0xd99b46, 0, 0.173, 0, 0.08, 0.074, 0.024)
  oval(pot, 0xa25c28, 0, 0.19, 0, 0.027, 0.015, 0.027)
  if (style) {
    oval(pot, 0xb7652f, 0, 0.074, 0.095, 0.025, 0.018, 0.005)
    for (const i of [-1, 0, 1])
      oval(pot, 0xb7652f, 0.025 * i, 0.107 - 0.012 * Math.abs(i), 0.093, 0.009, 0.012, 0.005)
  } else {
    rod(pot, 0x719034, [0, 0.024, 0.093], [0, 0.126, 0.091], 0.0024)
    for (let i = 0; i < 5; i++) {
      oval(
        pot,
        0x63811b,
        i === 4 ? 0 : i % 2 ? -0.018 : 0.018,
        0.056 + i * 0.017,
        0.093,
        0.009,
        0.019,
        0.003
      ).rotation.z = i === 4 ? 0 : i % 2 ? 0.87 : -0.87
    }
  }
}

function spiceRack(room) {
  const tray = at(room.timber, 1.521, 0.68, -0.761, 'shelf')
  board(tray, 0xac5b2b, 0, 0.016, 0, 1.304, 0.082, 0.237)
  board(tray, 0xeb9450, 0, 0.073, 0.119, 1.305, 0.037, 0.042)
  const seed = turned(
    [
      [0, -1],
      [0.84, -0.5],
      [1, 0.11],
      [0.46, 0.92],
      [0, 0.98],
    ],
    5
  )
  for (let i = 0; i < 5; i++) {
    const x = 1.012 + 0.244 * i
    const jar = at(room.glass, x, 0.746, -0.759, 'shelf')
    mesh(
      jar,
      turned(
        [
          [0, 0],
          [0.086, 0.006],
          [0.096, 0.021],
          [0.096, 0.146],
          [0.076, 0.171],
          [0.076, 0.195],
          [0.07, 0.198],
        ],
        18
      ),
      0xc9f6ed,
      0,
      0,
      0
    )
    const mix = at(room.details, x, 0.748, -0.759, 'shelf')
    ring(mix, 0xe7e6d3, 0, 0.191, 0, 0.073, 0.006)
    ring(mix, 0xdcdac6, 0, 0.009, 0, 0.087, 0.004)
    cylinder(mix, 0xca803b, 0, 0.204, 0, 0.078, 0.073, 0.036)
    const color = [0x754128, 0xfff7e6, 0x6c8a21, 0xe46e21, 0xe9c75b][i]
    cylinder(mix, color, 0, 0.058, 0, 0.083, 0.083, 0.111)
    for (let j = 0; j < 49; j++) {
      const a = j * 2.399,
        r = j < 33 ? 0.077 : 0.077 * Math.sin(j * 16)
      const pepper = mesh(
        mix,
        seed,
        j % 3 ? color : [0xd7aa65, 0xece5d6, 0xb5cd39, 0xf28a21, 0xfff0ab][i],
        Math.sin(a) * r,
        j < 33 ? 0.022 + (0.083 * j) / 33 : 0.118,
        Math.cos(a) * r
      )
      pepper.scale.set(0.014, 0.017, 0.013)
      pepper.rotation.z = j
    }
  }
}

function crockery(room) {
  const china = at(room.glaze, 0, 0, 0, 'serve')
  const dish = turned(
    [
      [0, 0],
      [0.071, 0, 0.6],
      [0.075, 0.012],
      [0.114, 0.043],
      [0.12, 0.077],
      [0.111, 0.08],
      [0.104, 0.068],
      [0.085, 0.044],
      [0.065, 0.027],
      [0, 0.022],
    ],
    24
  )
  for (let i = 0; i < 4; i++) {
    mesh(china, dish, cream, 1.727, 1.839 + 0.036 * i, -0.927)
    ring(china, 0x7d8f42, 1.727, 1.907 + 0.036 * i, -0.927, 0.117, 0.0042)
  }
  vessel(china, 2.039, 1.839, -0.936, 1.26, true)
  for (let i = 0; i < 3; i++) {
    const mug = at(china, 0.097 + 0.185 * i, 0.689, -0.875)
    mesh(
      mug,
      turned(
        [
          [0, 0],
          [0.052, 0],
          [0.067, 0.025],
          [0.074, 0.127],
          [0.064, 0.126],
          [0.058, 0.041],
          [0, 0.024],
        ],
        18
      ),
      i % 2 ? 0xd65432 : cream,
      0,
      0,
      0
    )
    mesh(mug, new T.TorusGeometry(0.041, 0.009, 6, 16), i % 2 ? 0xd65432 : cream, 0.073, 0.071, 0)
  }
}

function timer(room, back) {
  const watch = at(room.glaze, 1.83, 1.341, -0.877, 'stove')
  mesh(
    watch,
    turned(
      [
        [0, 0],
        [0.105, 0.001, 0.54],
        [0.14, 0.024],
        [0.154, 0.091],
        [0.151, 0.147],
        [0.136, 0.2],
        [0.105, 0.252],
        [0.06, 0.267],
        [0, 0.27],
      ],
      27
    ),
    cream,
    0,
    0,
    0
  )
  for (const s of sides) {
    cylinder(watch, cream, s * 0.093, 0.245, 0, 0.008, 0.058, 0.12, 12).rotation.z = -s * 0.25
    cylinder(watch, 0xe99765, s * 0.1, 0.253, 0.018, 0.002, 0.035, 0.077, 10).rotation.z = -s * 0.28
    oval(watch, cocoa, s * 0.046, 0.171, 0.138, 0.008, 0.01, 0.005)
    for (let i = 0; i < 2; i++) oval(watch, cocoa, s * 0.083, 0.147 - i * 0.01, 0.125, 0.013, 0.002, 0.005)
  }
  pipe(
    watch,
    cocoa,
    [
      [-0.026, 0.157, 0.149],
      [-0.014, 0.148, 0.149],
      [0, 0.155, 0.15],
      [0.014, 0.148, 0.149],
      [0.026, 0.157, 0.149],
    ],
    0.0038,
    9
  )
  ring(watch, cocoa, 0, 0.096, 0, 0.154, 0.002)
  for (let i = 0; i < 60; i++) {
    const p = group(watch, 0, 0.094, 0, (i * tau) / 60)
    board(p, cocoa, 0, i % 5 ? 0.009 : 0.015, 0.154, 0.003, i % 5 ? 0.014 : 0.028, 0.003)
  }
  const pointer = new T.Group()
  cylinder(pointer, 0xe03d27, 0, 0.053, 0.151, 0.001, 0.017, 0.04, 9)
  const arrow = place(back, batch(pointer), ...watch.position.toArray())
  arrow.userData.part = 'stove'
  return (_time, phase, t) => {
    arrow.rotation.y = phase === 'cooking' ? 0.94 * (1 - t / 16) : 0
  }
}

function copper(room) {
  const brass = at(room.metal, -1.172, 1.778, -0.948, 'stove')
  cylinder(brass, gold, 0, 0, 0, 0.022, 0.022, 1.426).rotation.z = Math.PI / 2
  for (const s of sides) {
    oval(brass, gold, s * 0.712, 0, 0, 0.041)
    cylinder(brass, 0xc68432, s * 0.654, 0, -0.142, 0.026, 0.026, 0.275).rotation.x = Math.PI / 2
  }
  for (const [x, r, h] of [
    [-0.438, 0.111, 0.36],
    [-0.088, 0.195, 0.445],
    [0.275, 0.119, 0.328],
    [0.49, 0.062, 0.336],
  ]) {
    const pan = group(brass, x, 0, 0.018, -0.229)
    mesh(pan, new T.TorusGeometry(0.041, 0.012, 7, 18), gold, 0, -0.026, 0).rotation.y = Math.PI / 2
    cylinder(pan, 0xc47334, 0, -(h - r + 0.07) * 0.5, 0.053, 0.026, 0.032, h - r - 0.012, 12)
    oval(pan, 0xeb9e59, 0, -0.072, 0.053, 0.026, 0.022, 0.026)
    const copper = turned(
      [
        [0, 0, 0.49],
        [r * 0.71, 0.001, 0.62],
        [r * 0.932, r * 0.157, 0.83],
        [r * 0.987, r * 0.424],
        [r * 1.018, r * 0.504],
        [r * 0.948, r * 0.536],
        [r * 0.909, r * 0.402],
        [r * 0.862, r * 0.211],
        [r * 0.679, r * 0.07],
        [0, r * 0.059],
      ],
      24
    )
    mesh(pan, copper, 0xd6753d, 0, -h, 0.012).rotation.x = Math.PI / 2
  }
}

// 长短不同的枝条垂在铜锅前方，合并到置物架已有的批次中。
function hangingMint(root) {
  herbs(root, -0.42, 2.087, -0.951, 0.85)
  for (const [x, n] of [
    [-0.52, 5],
    [-0.41, 8],
    [-0.303, 4],
  ]) {
    const vine = group(root, x, 2.074, -0.724)
    const path = [
      [0, 0.091, -0.183],
      [0, 0.046, -0.04],
    ]
    for (let i = 0; i <= n; i++) {
      const dx = 0.028 * Math.cos(i * 1.33),
        y = -0.059 * i,
        z = 0.019 * i
      path.push([dx, y, z])
      const size = 0.111 - 0.005 * i
      const angle = (i % 2 ? -1 : 1) * (2.34 + 0.25 * Math.cos(x * 7 + i))
      leaf(vine, [0x94ae32, 0x4d841d, 0x86a01b, 0x54891c][i % 4], dx, y, z, size, size * 0.394, angle, 0.27)
      leaf(vine, 0xb8c544, dx, y, z + 0.001, size * 0.7, size * 0.034, angle, 0.29)
    }
    pipe(vine, 0x639122, path, 0.004)
  }
}

export function kitchenShelves(room, back) {
  const { timber, details, glaze } = room
  board(timber, 0x56371e, 0, 0.244, -0.934, 4.527, 0.474, 0.448)
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 0.449
    board(timber, i % 2 ? 0x768866 : 0x798965, x, 0.245, -0.701, 0.439, 0.428, 0.046)
    board(timber, 0x647650, x, 0.24, -0.674, 0.368, 0.339, 0.018)
    oval(room.metal, gold, x + (i % 2 ? -0.158 : 0.158), 0.404, -0.639, 0.019)
  }
  board(timber, 0xb36932, 0, 0.546, -0.914, 4.566, 0.216, 0.546)
  board(timber, 0xe0924d, 0, 0.665, -0.916, 4.566, 0.047, 0.584)
  for (const [x, y, w] of [
    [-1.174, 2.054, 1.86],
    [-1.976, 1.179, 0.54],
    [1.914, 1.308, 0.72],
    [1.886, 1.806, 0.784],
  ]) {
    board(timber, 0xcb7940, x, y, -1.001, w, 0.066, 0.459, 0.011)
    board(timber, 0x944622, x, y - 0.037, -0.825, w - 0.026, 0.039, 0.061)
    for (const s of sides) {
      board(timber, 0x8f4825, x + s * w * 0.34, y - 0.133, -1.006, 0.05, 0.264, 0.042).rotation.x = -0.907
    }
  }
  copper(room)
  vessel(glaze, -1.993, 1.212, -0.923, 1.409)
  vessel(glaze, -1.134, 2.087, -0.918, 1.335, true)
  vessel(glaze, -0.829, 2.087, -0.914, 1.169)
  herbs(details, -1.726, 2.087, -0.944, 1.2)
  hangingMint(details)
  const vase = at(glaze, -0.914, 0.689, -0.909)
  mesh(
    vase,
    turned(
      [
        [0, 0],
        [0.081, 0.005],
        [0.103, 0.104],
        [0.062, 0.139],
        [0.051, 0.194],
        [0.058, 0.217],
        [0.041, 0.218],
        [0.044, 0.178],
      ],
      18
    ),
    0xffdb99,
    0,
    0,
    0
  )
  const bouquet = at(details, -0.914, 0.689, -0.909)
  for (let i = 0; i < 7; i++) {
    const stem = group(bouquet, 0, 0, 0, i * 2.418)
    const h = 0.364 + 0.072 * Math.cos(i * 7),
      z = 0.07 + 0.034 * Math.sin(i * 4)
    rod(stem, 0x628313, [0, 0.137, 0], [0, h, z], 0.005)
    leaf(stem, 0x669312, 0, 0.239, z * 0.49, 0.139, 0.037, 0.66, 1.107)
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5
      oval(
        stem,
        i % 3 ? 0xff9061 : cream,
        0.036 * Math.sin(a),
        h + 0.028 * Math.cos(a),
        z,
        0.027,
        0.025,
        0.019
      )
    }
    oval(stem, gold, 0, h, z + 0.016, 0.019)
  }
  herbs(details, 1.374, 0.936, -1.018, 0.81)
  herbs(details, -1.642, 0.69, -0.953, 0.83)
  crockery(room)
  spiceRack(room)
  return timer(room, back)
}

export function towel(p) {
  fabric(p, 0xffeee1, 15, 14, (u, v) => [
    (u - 0.5) * 0.226,
    0.004 + 0.005 * Math.sin(u * tau * 2) - Math.max(0, v - 0.287) * 0.473,
    0.091 * Math.sin(1.57 * Math.min(1, v / 0.287)) + 0.013 * Math.sin(u * tau * 2) * (v + 0.2) + 0.034 * v,
  ])
}

export function recipeBook(room, x, y, z) {
  const stand = at(room.timber, x, y, z, 'book')
  stand.rotation.y = -0.24
  board(stand, 0xb56729, 0, 0.008, 0, 0.325, 0.018, 0.214)
  const book = at(room.details, x, y, z, 'book')
  book.rotation.y = -0.24
  book.rotation.x = -0.65
  book.position.z -= 0.036
  for (const s of sides) {
    const page = group(book, 0, 0, 0, -s * 0.18)
    board(page, 0xc94028, 0.085 * s, 0.122, 0, 0.176, 0.24, 0.027)
    board(page, cream, 0.085 * s, 0.122, 0.021, 0.163, 0.229, 0.021)
    for (let i = 0; i < (s > 0 ? 3 : 6); i++)
      board(page, 0xbb7e49, 0.083 * s, 0.056 + 0.024 * i, 0.033, 0.093 + (i % 2) * 0.027, 0.006, 0.003)
    if (s > 0) {
      oval(page, 0xd65128, 0.086, 0.158, 0.032, 0.053, 0.036, 0.006)
      board(page, 0xe38d48, 0.086, 0.179, 0.037, 0.137, 0.015, 0.006)
      leaf(page, 0x6f9724, 0.084, 0.185, 0.039, 0.036, 0.012, 0.899)
      leaf(page, 0x84ad32, 0.084, 0.185, 0.039, 0.032, 0.011, -0.61)
    }
  }
}

export function produceBasket(room, x, y, z) {
  const basket = at(room.details, x, y, z, 'shelf')
  cylinder(basket, 0x9b5c2c, 0, 0.096, 0, 0.19, 0.147, 0.193, 19)
  for (let i = 0; i < 9; i++) {
    const y = 0.021 + i * 0.022
    const band = turned(
      [
        [0.15 + y * 0.22, y - 0.012, 0.53],
        [0.157 + y * 0.22, y],
        [0.15 + y * 0.22, y + 0.011],
      ],
      48,
      (a, _, r, h, shade) => [r + 0.006 * Math.cos(a * 12 + i * Math.PI), h, shade]
    )
    mesh(basket, band, i % 2 ? 0xda8d36 : 0xf4ad56, 0, 0, 0)
  }
  ring(basket, 0xcc762c, 0, 0.198, 0, 0.196, 0.013)
  // 中央留给当次取出的整果，篮口的矮叶不挡住猫爪。
  for (let i = 0; i < 8; i++) {
    const root = group(basket, 0, 0.194, 0, (i * tau) / 8)
    const tomato = i % 2 === 0
    const veg = group(root, 0, 0, 0.132)
    veg.rotation.x = 0.63
    oval(veg, tomato ? 0xeb3820 : 0xff8315, 0, 0, 0, 0.055, tomato ? 0.046 : 0.061, 0.055)
    for (let j = 0; j < 4; j++) {
      const tuft = group(veg, 0, 0.044, 0, j * 2.399)
      leaf(tuft, j % 2 ? 0x7bbd18 : 0x57991b, 0, 0, 0, tomato ? 0.041 : 0.076, 0.019, tomato ? 1.48 : 0.72)
    }
  }
}

// 山墙上的小物面向车内。左侧靠餐椅放绿植，右侧靠出餐台挂汤勺和木铲。
export function galleyWall(room, s) {
  const { timber, details, metal } = room
  board(timber, 0x85441f, 0, 1.29, -0.042, 3.47, 2.58, 0.089)
  for (let i = 0; i < 16; i++) {
    board(timber, [0xc27539, 0xb96533, 0xb46934][i % 3], (i - 7.5) * 0.216, 1.29, 0.008, 0.213, 2.58, 0.036)
  }
  for (const y of [0.069, 2.491]) {
    board(timber, 0x894421, 0, y, 0.037, 3.471, 0.13, 0.118)
    board(timber, 0xd48849, 0, y + 0.047, 0.098, 3.464, 0.027, 0.025)
  }
  board(timber, 0x914726, 1.684 * s, 1.29, 0.056, 0.126, 2.58, 0.159)
  for (const y of [0.22, 0.83, 1.47, 2.246]) oval(metal, gold, 1.682 * s, y, 0.137, 0.012, 0.012, 0.008)
  const shelf = at(timber, s * 1.015, s < 0 ? 0.771 : 1.059, 0.17, 'shelf')
  board(shelf, 0xd78b4e, 0, 0, 0, 0.996, 0.063, 0.333, 0.013)
  board(shelf, 0x84441f, 0, -0.043, 0.122, 0.948, 0.032, 0.054)
  for (const d of sides)
    board(shelf, 0x9e5a23, d * 0.331, -0.132, -0.056, 0.043, 0.241, 0.047).rotation.x = 0.73
  herbs(details, s * 1.217, s < 0 ? 0.803 : 1.09, 0.154, 1.02)
  vessel(details, s * 0.864, s < 0 ? 0.803 : 1.09, 0.19, 1.26, true)
  vessel(details, s * 0.648, s < 0 ? 0.803 : 1.09, 0.185, 0.89)
  const hooks = at(metal, s < 0 ? 0.335 : -0.238, 1.88, 0.174, 'stove')
  cylinder(hooks, gold, 0, 0, 0, 0.017, 0.017, 1.191).rotation.z = Math.PI / 2
  for (const d of sides) {
    cylinder(hooks, gold, d * 0.55, 0, -0.074, 0.019, 0.019, 0.175).rotation.x = Math.PI / 2
    oval(hooks, gold, d * 0.589, 0, 0, 0.029)
  }
  for (let i = 0; i < 4; i++) {
    const utensil = group(hooks, (i - 1.5) * 0.246, 0, 0)
    const shade = i % 2 ? 0xe88341 : 0xf09d48
    mesh(utensil, new T.TorusGeometry(0.031, 0.008, 5, 14), gold, 0, -0.016, 0).rotation.y = Math.PI / 2
    const h = 0.35 + 0.023 * i
    cylinder(utensil, shade, 0, -0.208, 0.028, 0.02, 0.014, h, 10)
    if (i % 2) {
      oval(utensil, shade, 0, -h - 0.053, 0.028, 0.091, 0.125, 0.045)
      oval(utensil, 0xc05c23, 0, -h - 0.053, 0.055, 0.069, 0.089, 0.021)
    } else {
      board(utensil, shade, 0, -h - 0.073, 0.028, 0.129, 0.194, 0.034)
      for (const n of [-1, 0, 1]) board(utensil, cocoa, 0.035 * n, -h - 0.076, 0.046, 0.012, 0.093, 0.006)
    }
  }
}
