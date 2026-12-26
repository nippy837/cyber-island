import * as T from 'three'
import { cylinder, group, mesh, oval, randomSequence, ring, tau } from './shapes.js'
import { gold, ivory, sides } from './lifeShapes.js'
import { bead, trim, fabric, sample, plush } from './tailoring.js'

const cherry = 0xe52334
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

// 厚天鹅绒在结心收拢。双层弧面包住裁边，让侧视也有布料厚度。
export function hollyBow(root) {
  for (const side of sides) {
    const knot = group(root, 0, 0, 0)
    knot.rotation.y = side * 0.068
    fabric(
      knot,
      0xad181f,
      26,
      19,
      (u, v) => {
        const a = u * tau
        const longitudinal = 0.5 - 0.5 * Math.cos(v * Math.PI)
        const roll = Math.sin(v * Math.PI) ** 0.432
        const edge = Math.sin(a)
        const crease = Math.cos(4.9 * edge + 0.83 * v)
        const x = 0.009 + longitudinal * (0.14 - 0.012 * edge ** 4 * roll)
        const y = edge * (0.018 + 0.063 * longitudinal) * roll + 0.008 * longitudinal
        const z = 0.038 * Math.cos(a) * roll * (0.85 - 0.228 * crease) + 0.003
        return [x * side, y, z]
      },
      (c, u, v) => {
        const fold = Math.cos(4.9 * Math.sin(u * tau) + 0.83 * v)
        const shade = 0.133 + 0.622 * Math.sin(Math.PI * v) ** 0.534 + 0.188 * v
        return c.setScalar(shade - fold * 0.157 * (1 - v * v))
      }
    )
  }
  const tie = plush(root, 0xa2141b, 0, 0, 0.013, 0.035, 0.041, 0.037)
  tie.rotation.z = 0.104
}

function drape(u, v) {
  const a = (u - 0.5) * (6.135 - 1.476 * v ** 1.12 - 0.128 * Math.sin(Math.PI * v))
  const fold = 0.0059 * Math.cos(u * tau * 7) * v
  const r = 0.139 + 0.097 * v + 0.028 * Math.sin(Math.PI * v) + fold
  const drop = 0.153 + 0.017 * Math.cos(a) + 0.0048 * Math.cos(u * tau * 6)
  return [
    Math.sin(a) * r,
    0.018 - v * drop + 0.005 * Math.sin(Math.PI * v) * Math.abs(Math.cos(a)),
    -Math.cos(a) * r * 0.873 + 0.008,
  ]
}

// 紧贴肩线的红斗篷与白绒边各用独立材料，衣摆留出前爪和大尾巴的活动空间。
export function snowCape(root) {
  fabric(root, 0xb8262a, 62, 17, drape, (color, u, v) => {
    const fold = Math.cos(u * tau * 7) * v
    return color.setScalar(0.473 + 0.218 * fold + 0.481 * Math.sin(Math.PI * v))
  })
  const knot = group(root, 0, -0.004, 0.185)
  for (const side of sides) {
    trim(knot, 0x951a20, 0.0061, [
      [0, 0, 0.005],
      [side * 0.033, 0.017, 0.012],
      [side * 0.061, 0.009, 0.011],
      [side * 0.055, -0.011, 0.014],
      [side * 0.027, -0.009, 0.01],
      [0, 0, 0.006],
    ])
    trim(knot, 0x9b1721, 0.0058, [
      [0, 0, 0],
      [side * 0.019, -0.045, -0.011],
      [side * 0.027, -0.096, -0.003],
    ])
  }
  plush(knot, 0x97111a, 0, 0.001, 0.013, 0.013, 0.016, 0.014)
}

export function whiteTrim(root) {
  function piping(radius, points) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    mesh(root, new T.TubeGeometry(path, points.length * 2, radius, 11), 0xfff1d7, 0, 0, 0)
  }
  piping(
    0.0184,
    sample(43, (u) => drape(u, 0))
  )
  const edge = [
    ...sample(12, (v) => drape(0, v)),
    ...sample(42, (u) => drape(u, 1)).slice(1),
    ...sample(12, (v) => drape(1, 1 - v)).slice(1),
  ]
  piping(0.0187, edge)
  for (const s of sides) plush(root, 0xfff2dd, s * 0.027, -0.104, 0.182, 0.025, 0.026, 0.026)
}

function stick(root) {
  cylinder(root, 0xe8a65d, 0, 0.048, 0, 0.0153, 0.0147, 0.288, 16)
  oval(root, 0xcea069, 0, -0.096, 0, 0.0147, 0.003, 0.0147)
}

// 糖壳沿果肉表面流下，底部透着琥珀色。反光由视角决定，转动时不会粘在模型上。
export function appleGlaze(root) {
  const rand = randomSequence(2303)
  const amber = new T.Color(0xec7e22)
  const scarlet = new T.Color(0xcf1809)
  const red = new T.Color(0x9a0907)
  fabric(
    root,
    0xffffff,
    44,
    28,
    (u, v) => {
      const a = u * tau
      const t = Math.sin((v - 0.5) * Math.PI)
      const r = (0.1038 + 0.0086 * t) * Math.sin(v * Math.PI) * (1 + 0.022 * Math.cos(4 * a))
      return [r * Math.sin(a), 0.1043 * t - (t > 0 ? 0.0174 : -0.008) * t ** 10, r * Math.cos(a)]
    },
    (color, u, v) => {
      const drop = 0.176 + Math.sin(4 * tau * u) * 0.036 + Math.sin(7 * tau * u) * 0.019
      return color
        .copy(red)
        .lerp(scarlet, 0.382 + 0.287 * v + 0.396 * rand())
        .lerp(amber, 0.618 * (1 - T.MathUtils.smoothstep(v, drop - 0.012, drop + 0.028)))
    }
  )
  for (let i = 0; i < 28; i++) {
    const a = rand() * tau
    const h = -0.079 + 0.115 * rand()
    const r = Math.sqrt(0.01099 - h * h) * (1 + 0.751 * h)
    bead(root, i % 2 ? 0xe35710 : 0xfea841, Math.sin(a) * r, h, Math.cos(a) * r, 0.0017 + 0.0011 * rand())
  }
  // 一小圈未完全凝固的糖衣。
  ring(root, 0xc91a08, 0, 0.0913, 0, 0.027, 0.0065).rotation.z = 0.133
  for (const s of sides) {
    oval(root, 0xec4821, s * 0.032, -0.092, 0.002, 0.019, 0.011, 0.026)
  }
}

export function candyApple(p) {
  stick(p)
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
      curveSegments: 14,
    }),
    face,
    0,
    0,
    -0.02
  )
  const head = new T.Shape()
  head.absarc(0, 0, 0.082, 0, tau)
  mesh(
    cookie,
    new T.ExtrudeGeometry(head, {
      depth: 0.042,
      bevelSize: 0.01,
      bevelThickness: 0.009,
      bevelSegments: 2,
      curveSegments: 16,
    }),
    face,
    0,
    0.102,
    -0.021
  )
  trim(
    cookie,
    cream,
    0.004,
    sample(11, (u) => {
      const a = (u - 0.5) * 2.32
      return [0.072 * Math.sin(a), 0.101 + 0.072 * Math.cos(a), 0.03]
    })
  )
  for (const s of sides) {
    bead(cookie, cocoa, 0.033 * s, 0.114, 0.031, 0.011, 0.014, 0.006)
    bead(cookie, cream, 0.033 * s - 0.003, 0.119, 0.036, 0.0038)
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

// 新拔的胡萝卜有浅浅的横纹、泥粒和弯曲的细根。叶片从冠部独立舒展开。
export function carrot(p) {
  const rand = randomSequence(976)
  function root(u, v) {
    const a = tau * u
    const groove = Math.max(0, Math.cos(tau * 8 * v + 0.514 * Math.sin(a * 2)))
    const w = 0.049 * Math.sin(v * Math.PI) ** 0.328 * (0.207 + v * 1.174) * (1 - 0.031 * groove)
    return [Math.sin(a) * w + 0.007 * (1 - v) ** 3, 0.193 * v - 0.104, Math.cos(a) * w]
  }
  fabric(p, 0xf47a1e, 40, 61, root, (c, u, v) => {
    const groove = Math.max(0, Math.cos(tau * 8 * v + 0.514 * Math.sin(tau * u * 2)))
    return c.setScalar(0.629 + 0.457 * v - 0.172 * groove ** 3 + rand() * 0.091)
  })
  for (let i = 0; i < 52; i++) {
    const v = rand() ** 1.14 * 0.561
    const radius = 0.0007 + 0.0027 * rand()
    const speck = bead(p, [0x603420, 0x9c6036, 0xc46f35][i % 3], ...root(rand(), v), radius)
    speck.scale.y *= 1.41
  }
  trim(p, 0xb76a31, 0.0014, [
    [0.007, -0.103, 0],
    [0.002, -0.111, 0.001],
    [0.006, -0.119, 0],
  ])
  for (let i = -2; i <= 2; i++) {
    const stem = group(p, i * 0.003, 0.078, 0.002 * (i % 2), 0.153 * i)
    const color = i % 2 ? 0x739a25 : 0x82a735
    const side = 0.038 * i
    const height = 0.116 - 0.01 * Math.abs(i)
    const depth = 0.041 * Math.sin(i * 1.674)
    const branch = (v) => [side * v ** 1.74, height * (1.826 * v - 0.841 * v * v), depth * v]
    trim(stem, color, 0.0043, sample(9, branch))
    for (let k = 0; k < 4; k++) {
      const v = 0.423 + k * 0.149
      for (const s of sides) {
        const bud = group(stem, ...branch(v))
        bud.rotation.z = -(side * 12.91 * v + s * 0.912)
        bud.rotation.x = depth * 8.271
        fabric(
          bud,
          color,
          5,
          12,
          (u, v) => {
            const width = Math.sin(v * Math.PI) ** 0.613 * 0.0076 * (0.937 + 0.217 * Math.cos(20.5 * v))
            return [
              (u * 2 - 1) * width,
              (0.037 - k * 0.003) * v,
              0.0052 * Math.sin(v * Math.PI) - 0.003 * Math.abs(u - 0.5),
            ]
          },
          (c, u, v) => c.setScalar(0.67 + v * 0.614 + 0.095 * Math.cos(u * tau))
        )
      }
    }
  }
}
