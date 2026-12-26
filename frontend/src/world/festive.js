import * as T from 'three'
import { cylinder, group, mesh, oval, ring, tau } from './shapes.js'
import { gold, ivory, sides } from './lifeShapes.js'
import { bead, trim, fabric, sample } from './tailoring.js'

const cherry = 0xe52334
const ruby = 0xac1432
const cream = 0xfff8e9
const leaf = 0x177950

function holly(parent, x, y, z, scale) {
  const sprig = group(parent, x, y, z)
  sprig.scale.setScalar(scale)
  for (const side of sides) {
    const branch = group(sprig, 0, 0, 0)
    branch.rotation.z = side * 1.1
    oval(branch, leaf, 0, 0.041, 0, 0.024, 0.049, 0.013, true)
    oval(branch, 0x83bc42, 0, 0.032, 0.011, 0.004, 0.039, 0.004)
    bead(sprig, cherry, 0.018 * side, 0.002, 0.018, 0.019)
  }
  bead(sprig, 0xff4f43, 0, 0.024, 0.021, 0.018)
}

// 同一个结的两翼和飘带随头部一起俯仰。
export function hollyBow(root) {
  const bow = group(root, 0, 0, 0)
  bow.rotation.z = -0.19
  bow.rotation.x = -0.33
  for (const side of sides) {
    const wing = group(bow, 0, 0, 0)
    wing.scale.x = side
    const tail = new T.Shape()
    tail.moveTo(0.013, 0)
    tail.lineTo(0.125, -0.1)
    tail.lineTo(0.071, -0.097)
    tail.lineTo(0.052, -0.134)
    tail.lineTo(0, -0.028)
    tail.closePath()
    mesh(wing, new T.ExtrudeGeometry(tail, { depth: 0.016, bevelEnabled: false }), ruby, 0, 0, -0.02)
    // 环绕一圈的缎带在结心收拢，外缘略微卷起。
    function loop(u, v) {
      const a = u * tau
      const w = 0.5 - 0.5 * Math.cos(a)
      return [
        0.01 + w * 0.146 - (v - 0.5) ** 2 * w * 0.048,
        w * 0.024 + (v - 0.5) * (0.047 + w * 0.116),
        0.052 * Math.sin(a) + 0.008 * Math.cos(v * tau),
      ]
    }
    fabric(wing, cherry, 22, 7, loop)
    for (const edge of [0, 1])
      trim(
        wing,
        0xffc758,
        0.004,
        sample(17, (u) => loop(u, edge))
      )
    for (const [u, v] of [
      [0.19, 0.27],
      [0.31, 0.55],
      [0.26, 0.81],
    ]) {
      const [x, y, z] = loop(u, v)
      bead(wing, ivory, x, y, z, 0.007)
    }
  }
  oval(bow, ruby, 0, 0, 0.017, 0.046, 0.051, 0.052)
  holly(bow, 0, 0.023, 0.056, 0.65)
  oval(bow, gold, 0, -0.018, 0.065, 0.036)
  ring(bow, 0xffe38a, 0, -0.019, 0.065, 0.036, 0.005)
  bead(bow, 0x814723, 0, -0.034, 0.096, 0.007)
}

// 短绒披风开襟，内收的下摆避开尾巴。独立毛球形成平滑的雪白花边。
export function snowCape(root) {
  function drape(u, v) {
    const a = (u - 0.5) * (5.85 - v * 1.23)
    const fold = Math.cos(8 * tau * u)
    const collar = 0.055 * Math.max(0, Math.cos(a)) ** 2 * (1 - v) ** 1.6
    const radius = 0.183 + collar + 0.112 * v + 0.041 * Math.sin(v * Math.PI) + 0.009 * v * fold
    return [
      Math.sin(a) * radius,
      -v * (0.206 - 0.022 * Math.cos(a) - 0.01 * fold),
      -Math.cos(a) * radius - 0.035 * v,
    ]
  }
  fabric(root, cherry, 46, 9, drape)
  trim(
    root,
    gold,
    0.006,
    sample(41, (u) => drape(u, 0.76))
  )
  for (const side of [0, 1])
    trim(
      root,
      cream,
      0.024,
      sample(10, (v) => drape(side, v))
    )
  for (const [v, n, radius] of [
    [0, 14, 0.049],
    [1, 24, 0.039],
  ]) {
    for (const pos of sample(n, (u) => drape(u, v))) bead(root, cream, ...pos, radius, radius * 0.88, radius)
  }
  for (let j = 0; j < 8; j++) {
    const thorn = group(root, ...drape((j + 0.5) / 8, 0.5), Math.PI - ((j + 0.5) / 8 - 0.5) * 5.23)
    for (const a of [0, Math.PI / 3, -Math.PI / 3])
      bead(thorn, ivory, 0, 0, 0.007, 0.005, 0.026, 0.005).rotation.z = a
  }
  for (const side of sides)
    trim(root, gold, 0.009, [
      [side * 0.092, -0.012, 0.173],
      [0, -0.074, 0.213],
    ])
  holly(root, 0, -0.067, 0.216, 1.1)
  oval(root, gold, 0, -0.105, 0.218, 0.039)
  ring(root, 0xffe5a2, 0, -0.108, 0.218, 0.039, 0.006)
  bead(root, 0x754222, 0, -0.123, 0.25, 0.009)
}

function stick(root) {
  cylinder(root, 0xebaa58, 0, 0.06, 0, 0.017, 0.017, 0.386, 10)
  for (const y of [-0.11, -0.08, 0.11, 0.14]) ring(root, ruby, 0, y, 0, 0.017, 0.005)
}

export function candyApple(root) {
  stick(root)
  const apple = group(root, 0, 0.285, 0)
  // 一个连续的果面，顶端凹入果蒂。糖壳的高光与糖粒沿表面贴合。
  function peel(u, v) {
    const a = u * tau
    const t = Math.sin((v - 0.5) * Math.PI)
    const r = (0.126 + 0.016 * t) * Math.sin(v * Math.PI) * (1 + 0.028 * Math.cos(4 * a))
    return [r * Math.cos(a), 0.128 * t - (t > 0 ? 0.037 : -0.014) * t ** 10, -0.93 * r * Math.sin(a)]
  }
  fabric(apple, 0xe4132c, 32, 20, peel)
  trim(
    apple,
    cream,
    0.009,
    sample(5, (t) => peel(0.649 + 0.03 * t, 0.56 + 0.114 * t))
  )
  bead(apple, ivory, ...peel(0.712, 0.695), 0.009)
  trim(
    apple,
    0xff5a50,
    0.007,
    sample(5, (t) => peel(0.854 + 0.029 * t, 0.607 - 0.139 * t))
  )
  cylinder(apple, 0x7e4328, 0.006, 0.116, 0, 0.012, 0.015, 0.104).rotation.z = -0.29
  oval(apple, 0x579e27, -0.05, 0.151, 0.011, 0.073, 0.036, 0.022).rotation.z = -0.48
  trim(apple, 0xc2ef65, 0.004, [
    [0.004, 0.13, 0.025],
    [-0.043, 0.15, 0.034],
    [-0.091, 0.172, 0.027],
  ])
  for (let j = 0; j < 21; j++) {
    bead(apple, j % 3 ? ivory : gold, ...peel(j / 21, j % 2 ? 0.32 : 0.261), 0.011)
  }
  holly(root, 0, 0.157, 0.01, 0.74)
}

// 拐杖的直杆和弧头共用一条中心线，条纹沿弧长旋转，转弯处不挤皱。
export function candyCane(root) {
  const radius = 0.083
  const length = 0.448 + Math.PI * radius
  function sweep(u, v) {
    const d = v * length
    const a = Math.max(0, d - 0.448) / radius
    const turn = (u + 4.3 * v) * tau
    const r = radius + 0.034 * Math.cos(turn)
    return [-radius + r * Math.cos(a), -0.13 + Math.min(d, 0.448) + r * Math.sin(a), -0.034 * Math.sin(turn)]
  }
  for (const [start, end, color] of [
    [0, 0.4, cherry],
    [0.4, 0.63, cream],
    [0.63, 0.72, cherry],
    [0.72, 1, cream],
  ]) {
    fabric(root, color, Math.ceil((end - start) * 20), 58, (u, v) => sweep(start + u * (end - start), v))
  }
  bead(root, cream, 0, -0.13, 0, 0.034, 0.016, 0.034)
  bead(root, cherry, -radius * 2, 0.318, 0, 0.034, 0.016, 0.034)
  ring(root, gold, 0, 0.145, 0, 0.035, 0.011)
  holly(root, 0, 0.145, 0.04, 0.9)
}

export function gingerbread(root) {
  stick(root)
  const cookie = group(root, 0, 0.284, 0)
  const face = 0xc27132
  const cocoa = 0x5b2f1d
  const shape = new T.Shape()
  shape.moveTo(-0.05, 0.033)
  shape.bezierCurveTo(-0.17, 0.172, -0.219, 0.025, -0.076, -0.006)
  shape.lineTo(-0.067, -0.034)
  shape.bezierCurveTo(-0.163, -0.138, -0.059, -0.171, -0.018, -0.08)
  shape.quadraticCurveTo(0, -0.045, 0.018, -0.08)
  shape.bezierCurveTo(0.059, -0.171, 0.163, -0.138, 0.067, -0.034)
  shape.lineTo(0.076, -0.006)
  shape.bezierCurveTo(0.219, 0.025, 0.17, 0.172, 0.05, 0.033)
  shape.closePath()
  mesh(
    cookie,
    new T.ExtrudeGeometry(shape, {
      depth: 0.04,
      bevelSegments: 2,
      bevelSize: 0.01,
      bevelThickness: 0.009,
      curveSegments: 9,
    }),
    face,
    0,
    0,
    -0.02
  )
  cylinder(cookie, face, 0, 0.102, 0, 0.089, 0.091, 0.06, 22).rotation.x = Math.PI / 2
  for (const s of sides) {
    bead(cookie, cocoa, 0.033 * s, 0.114, 0.031, 0.011, 0.014, 0.006)
    bead(cookie, 0xff8772, 0.055 * s, 0.089, 0.03, 0.016, 0.01, 0.004)
    trim(cookie, cream, 0.008, [
      [s * 0.104, 0.088, 0.028],
      [s * 0.124, 0.049, 0.03],
      [s * 0.136, 0.026, 0.029],
    ])
    trim(cookie, cream, 0.008, [
      [s * 0.049, -0.108, 0.029],
      [s * 0.081, -0.076, 0.03],
      [s * 0.101, -0.073, 0.029],
    ])
    oval(cookie, 0x208950, 0.032 * s, 0.026, 0.041, 0.032, 0.021, 0.012).rotation.z = s * 0.24
  }
  trim(cookie, cream, 0.007, [
    [-0.033, 0.088, 0.032],
    [0, 0.068, 0.032],
    [0.033, 0.088, 0.032],
  ])
  bead(cookie, cherry, 0, 0.027, 0.05, 0.016)
  for (const y of [-0.012, -0.044]) bead(cookie, ivory, 0, y, 0.03, 0.012)
}
