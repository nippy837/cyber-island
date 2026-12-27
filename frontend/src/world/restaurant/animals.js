import * as T from 'three'
import { place, group, oval, ring } from '../shapes.js'
import { model, sides } from '../lifeShapes.js'
import { trim, plush } from '../tailoring.js'
import { attachFur, updateFur } from '../fur.js'
import { gloss } from '../catDetails.js'
const { sin, cos, PI } = Math
const { smoothstep: s } = T.MathUtils
const cream = 0xffe9c6,
  pink = 0xff988c,
  eye = 0x452620

// 用连续曲面绘制腮、腹、额头和翅膀。染色和绒毛共用变形后的表面法线。
function coat(parent, region, x, y, z, width, height, depth, color, paint, shape = 0) {
  const geo = new T.SphereGeometry(1, region === 'head' ? 52 : 28, region === 'head' ? 36 : 20)
  const p = geo.attributes.position
  const dye = [],
    tone = new T.Color(color)
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      b = p.getY(i),
      c = p.getZ(i)
    const bulge = 1 - shape * b - 0.07 * b * b
    const pigment = tone.clone()
    paint?.(pigment, a, b, c)
    dye.push(pigment.r, pigment.g, pigment.b)
    p.setXYZ(i, width * a * bulge, height * b, depth * c * (1 - 0.091 * b))
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(dye, 3))
  geo.computeVertexNormals()
  const m = place(parent, new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true })), x, y, z)
  m.castShadow = false
  return attachFur(m, region)
}
export function animal(root, id) {
  const bear = id === 'bear',
    rabbit = id === 'rabbit',
    bird = !rabbit && !bear
  const color = bear ? 0xb46738 : bird ? 0x244265 : 0xffeed9
  const cWhite = new T.Color(0xffefcf),
    blush = new T.Color(0xff7763)
  const body = group(root, 0, 0, 0)
  const ear = [],
    arms = [],
    feet = []
  const round = bear ? 1.12 : bird ? 0.93 : 1
  const head = group(body, 0, 0.469, 0.013)
  coat(
    body,
    'body',
    0,
    bird ? 0.234 : 0.204,
    0,
    bird ? 0.198 : 0.168,
    bird ? 0.238 : 0.196,
    bird ? 0.179 : 0.157,
    color,
    (col, a, b, c) => {
      if (c > 0) col.lerp(cWhite, 1 - s(a * a + b * b * 0.93, 0.47, 0.71))
    },
    0.19
  )
  const z = bird ? 0.192 : 0.207
  coat(
    head,
    'head',
    0,
    0,
    0,
    bear ? 0.271 : bird ? 0.219 : 0.252,
    bird ? 0.206 : 0.201,
    z,
    color,
    (col, a, b, c) => {
      if (c < 0) return
      if (bird) col.lerp(cWhite, 1 - s((Math.abs(a) - 0.25) ** 2 * 1.32 + (b + 0.31) ** 2 * 1.22, 0.59, 0.79))
      const d = (Math.abs(a) - 0.614) ** 2 + 2 * (b + 0.21) ** 2
      col.lerp(blush, (1 - s(d, 0, 0.098)) * (bear ? 0.42 : 0.78))
    },
    bird ? 0.065 : 0.18
  )
  const eyes = model(head, null, 0, 0, 0, (p) => {
    for (const side of sides) {
      const x = side * (bird ? 0.083 : 0.099)
      plush(p, eye, x, 0.004, z - 0.014, 0.02, 0.026, 0.013)
      plush(p, 0xfffbf7, x + 0.004, 0.012, z - 0.003, 0.0045, 0.005, 0.003)
    }
  })
  gloss(eyes, 'eye')
  const smile = model(head, null, 0, 0, 0, (p) => {
    for (const side of sides) {
      const x = side * (bird ? 0.083 : 0.099)
      trim(p, eye, 0.0065, [
        [x - 0.033, -0.005, z - 0.01],
        [x - 0.015, 0.009, z - 0.009],
        [x, 0.012, z - 0.006],
        [x + 0.016, 0.009, z - 0.01],
        [x + 0.033, -0.005, z - 0.01],
      ])
    }
  })
  model(head, null, 0, -0.032, z, (p) => {
    if (bird) {
      plush(p, 0xff8a20, 0, -0.019, 0.021, 0.049, 0.017, 0.044)
      plush(p, 0xffb52b, 0, 0.001, 0.026, 0.056, 0.021, 0.051)
    } else {
      if (bear) plush(p, cream, 0, -0.011, 0.005, 0.086, 0.061, 0.032)
      const depth = bear ? 0.042 : 0.011
      plush(p, bear ? eye : 0xce6f66, 0, 0.009, depth, bear ? 0.03 : 0.014, bear ? 0.02 : 0.01, 0.009)
      for (const side of sides)
        trim(p, eye, 0.004, [
          [0, 0, depth],
          [0, -0.013, depth],
          [side * 0.015, -0.024, depth - 0.003],
          [side * 0.031, -0.014, depth - 0.005],
        ])
    }
  })
  for (const side of sides) {
    if (!bird) {
      const e = group(head, side * (rabbit ? 0.097 : 0.187), rabbit ? 0.123 : 0.118, -0.019)
      coat(
        e,
        'ear',
        0,
        rabbit ? 0.122 : 0.024,
        0,
        rabbit ? 0.062 : 0.085,
        rabbit ? 0.168 : 0.084,
        0.055,
        color,
        (col, x, y, z) => {
          if (z > 0) col.lerp(blush, (1 - s(x * x + y * y * 0.66, 0.32, 0.54)) * (rabbit ? 0.68 : 0.43))
        },
        rabbit ? -0.13 : 0
      )
      ear.push(e)
    }
    const a = group(body, 0.143 * side, 0.29, 0.018)
    coat(
      a,
      'arm',
      0,
      -0.075,
      0.016,
      bird ? 0.052 : 0.057,
      bird ? 0.128 : 0.1,
      0.059,
      color,
      undefined,
      bird ? -0.35 : 0.1
    )
    arms.push(a)
    feet.push(
      coat(
        body,
        'foot',
        0.084 * side,
        0.052,
        0.047,
        0.066,
        bird ? 0.036 : 0.052,
        bird ? 0.108 : 0.079,
        bird ? 0xff9420 : color
      )
    )
  }
  coat(body, 'tail', 0, 0.126, -0.158, 0.071, rabbit ? 0.071 : 0.049, 0.067, rabbit ? 0xfffcf0 : color)
  const scarf = bear ? 0x186453 : bird ? 0xf8b52e : 0xec7785
  model(body, null, 0, 0.307, 0, (p) => {
    ring(p, scarf, 0, 0, 0, bird ? 0.185 : 0.166, 0.022)
    const knot = group(p, -0.083, -0.019, 0.155, -0.32)
    for (const side of sides) {
      if (rabbit) plush(knot, scarf, 0.036 * side, 0, 0, 0.033, 0.03, 0.019)
      else plush(knot, scarf, 0.012 * side, -0.031, 0.013, 0.021, 0.052, 0.016).rotation.z = 0.28 * side
    }
    plush(knot, 0xffce53, 0, 0, 0.016, 0.017)
  })
  if (bird)
    model(head, null, 0, 0.166, -0.01, (p) => {
      plush(p, 0x70b8dc, 0, 0.013, 0, 0.173, 0.082, 0.149)
      ring(p, 0xd2f3ff, 0, 0, 0, 0.147, 0.022)
      plush(p, 0xffe48a, 0, 0.094, 0, 0.038)
    }).rotation.z = -0.16
  updateFur(
    body,
    { fur: bear ? 'fluffy' : bird ? 'short' : 'velvet', length: bear ? 69 : 55, fluff: 63 },
    true
  )
  return {
    body,
    pose(t, walk, sit, lift, happy, wave, waiting) {
      const f = t * (rabbit ? 12 : bird ? 11 : 8.5)
      const bounce = (rabbit ? 0.082 : bear ? 0.027 : 0.043) * Math.abs(sin(f)) * walk
      const waddle = sin(f) * walk
      body.scale.setScalar(round)
      body.position.y = bounce + (bird ? -0.008 : 0) - 0.039 * sit + 0.013 * happy
      body.rotation.z = waddle * (bear ? 0.053 : bird ? 0.183 : 0.023)
      body.rotation.x = 0.08 * walk - 0.055 * sit + 0.03 * sin(t * 3.1)
      head.rotation.set(
        0.048 + lift * 0.042 + 0.069 * sin(t * 2.36),
        0.18 * cos(t * 1.73) * (1 - lift),
        0.043 * sin(t * 2.7) + 0.084 * happy
      )
      head.position.y = 0.494 + 0.004 * sin(t * 3.6)
      const joy = happy > 0.55 || sin(t * 1.64) > 0.998
      smile.visible = joy
      eyes.visible = !joy
      for (const [i, side] of sides.entries()) {
        if (ear[i]) {
          ear[i].rotation.z =
            -side * ((rabbit ? 0.19 : 0.42) - happy * 0.119) -
            0.15 * walk * sin(f - 0.72) +
            sin(t * 2.6 + i) * 0.047
          ear[i].rotation.x = walk * -0.33 + 0.059 * sin(t * 2.2)
        }
        arms[i].rotation.set(
          -0.28 - 1.51 * lift - 0.57 * waiting + side * waddle * 0.52,
          0,
          side *
            (0.24 +
              0.15 * waddle -
              0.36 * lift +
              (bird ? walk * 0.51 : 0) +
              (i === 1 ? wave * (1.91 + 0.42 * sin(t * 15)) : 0))
        )
        arms[i].position.set(side * (0.149 - 0.049 * lift), 0.268 + lift * 0.02, 0.03 + 0.161 * lift)
        feet[i].position.z = 0.056 + 0.078 * sit - 0.049 * side * waddle
        feet[i].position.y =
          0.052 + maxStep(side * waddle) * 0.055 - sit * (0.048 + 0.024 * sin(t * 4 + side))
      }
    },
  }
}
const maxStep = (x) => Math.max(x, 0)
