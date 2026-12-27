import * as T from 'three'
import { tau } from './shapes.js'
import { coatColors } from '../life/catLooks.js'

const { smoothstep, clamp } = T.MathUtils
const milk = new T.Color(0xffebd1)
const pearl = new T.Color(0xfff3e6)
const blush = new T.Color(0xff8157)
const rose = new T.Color(0xf18a74)
const plum = new T.Color(0x56352b)
const chocolate = new T.Color(0x4a3431)
const marmalade = new T.Color(0xea8541)

export function palette(look) {
  const base = new T.Color(coatColors[look.coat])
  const dark = base.g < 0.19
  const pale = base.g > 0.63
  const stripe = base
    .clone()
    .multiplyScalar(pale ? 0.495 : 0.399)
    .lerp(plum, 0.078)
  if (look.coat === 'apricot') stripe.setHex(0xd57c33)
  const mask = base.clone().multiplyScalar(0.158).lerp(chocolate, 0.446)
  const patch = pale || dark ? marmalade : chocolate
  const ivory = pale ? pearl : milk
  const cream = base.clone().lerp(ivory, dark ? 0.622 : 0.814)
  const socks = look.pattern === 'point' ? mask : look.pattern === 'solid' ? base : cream
  const round = (look.roundness - 55) / 100
  const cloud = look.body === 'cloud'
  const mochi = look.body === 'mochi'
  const wide = look.face === 'wide'
  const bun = look.face === 'bun'
  const faceWidth = 0.256 + (wide ? 0.009 : bun ? -0.007 : 0) + round * 0.02
  const faceHeight = 0.19 - (wide ? 0.006 : bun ? 0.001 : 0)
  const eyeX = wide ? 0.091 : 0.095
  const eyeY = look.eyeShape === 'oval' ? 0.008 : 0.018
  return {
    ...look,
    base,
    stripe,
    cream,
    mask,
    patch,
    ivory,
    socks,
    pale,
    dark,
    round,
    cloud,
    mochi,
    wide,
    bun,
    faceWidth,
    faceHeight,
    eyeX,
    eyeY,
  }
}

// 每个部位只有一张封闭曲面。色彩、底绒覆盖率和生长方向在建模时一次写入，独立于关节动作。
export function skin(cols, rows, sample, paint) {
  const count = (cols + 1) * (rows + 1)
  const position = new T.BufferAttribute(new Float32Array(3 * count), 3)
  const color = new T.BufferAttribute(new Float32Array(3 * count), 3)
  const mask = new T.BufferAttribute(new Float32Array(count), 1)
  const triangles = []
  const point = new T.Vector3()
  const ink = new T.Color()
  let k = 0
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++, k++) {
      const a = (i / cols - 0.5) * tau
      const v = j / rows
      sample(point, a, v, j)
      position.setXYZ(k, point.x, point.y, point.z)
      mask.setX(k, paint(ink, point, a, v) ?? 1)
      color.setXYZ(k, ink.r, ink.g, ink.b)
      if (i === cols || j === rows) continue
      const n = k + cols + 1
      triangles.push(k, k + 1, n, n, k + 1, n + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.userData.grid = [cols, rows]
  geo.setAttribute('position', position)
  geo.setAttribute('color', color)
  geo.setAttribute('furMask', mask)
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  // 圆周接缝和极点共享法线，转到背面不出现亮线。
  const { normal } = geo.attributes
  const other = new T.Vector3()
  for (let j = 0; j <= rows; j++) {
    const start = j * (cols + 1)
    if (j === 0 || j === rows) {
      point.set(0, 0, 0)
      for (let i = start; i <= start + cols; i++) point.add(other.fromBufferAttribute(normal, i))
      point.normalize()
      for (let i = start; i <= start + cols; i++) normal.setXYZ(i, point.x, point.y, point.z)
    } else {
      point
        .fromBufferAttribute(normal, start)
        .add(other.fromBufferAttribute(normal, start + cols))
        .normalize()
      for (const i of [start, start + cols]) normal.setXYZ(i, point.x, point.y, point.z)
    }
  }
  return geo
}

function ovalSpot(x, y, w, h) {
  return (x / w) ** 2 + (y / h) ** 2
}
function cheekRadius(c, t) {
  // 头顶浑圆、脸颊外鼓、下巴平缓地落到颈部。脸型滑块不移动动作枢轴。
  const p = t > 0 ? 2.367 + 0.273 * c.round : (c.bun ? 3.02 : c.wide ? 2.83 : 2.61) + c.round * 0.59
  return Math.max(0, 1 - Math.abs(t) ** p) ** (1 / p)
}
function facePoint(point, c, t, angle) {
  const r = cheekRadius(c, t)
  const width = c.faceWidth * r * (1 - t * (c.wide ? 0.094 : 0.148) - t * t * 0.025)
  const depth = 0.205 * r * (1 - 0.092 * t)
  const cos = Math.cos(angle)
  const muzzle = 0.009 * Math.max(0, cos) ** 3 * Math.exp(-7 * (t + 0.134) ** 2)
  return point.set(
    width * Math.sin(angle),
    c.faceHeight * t - 0.009 * smoothstep(-t, 0.21, 1),
    depth * cos + muzzle
  )
}

export function faceDepth(c, x, y) {
  const t = clamp(y / c.faceHeight, -1, 1)
  const p = new T.Vector3()
  const w = facePoint(p, c, t, Math.PI / 2).x
  return facePoint(p, c, t, Math.asin(clamp(x / w, -1, 1))).z
}

function faceMarkings(color, c, x, y, z) {
  const side = Math.abs(x)
  const front = smoothstep(z, 0.02, 0.163)
  const mask = ovalSpot(x, y - 0.001, 0.152, 0.139)
  const muzzle = Math.exp(-mask * 1.38) * front
  color.copy(c.base)
  if (c.pattern === 'tabby') {
    color.lerp(c.cream, (0.243 + 0.732 * Math.exp(-0.89 * mask)) * smoothstep(z, -0.087, 0.173))
    // 三条额纹从发际顺着颅顶延伸。两颊在耳下各收成短短的两个楔形。
    const brow = smoothstep(y, 0.086, 0.137)
    const offset = 0.048 + 0.127 * (y - 0.09)
    const top = Math.min(side / 0.021, Math.abs(side - offset) / 0.022)
    const head = (1 - smoothstep(top, 0.41, 1.36)) * brow * smoothstep(z, -0.111, 0.002)
    const flank = smoothstep(side, 0.144, 0.231) * (1 - smoothstep(-z, 0.041, 0.155))
    const upper = ovalSpot(side - 0.232, y - 0.037 + 0.29 * (side - 0.2), 0.082, 0.02)
    const lower = ovalSpot(side - 0.249, y + 0.021 + 0.386 * (side - 0.2), 0.084, 0.022)
    const cheek = c.wide ? 0 : flank * (1 - smoothstep(Math.min(upper, lower), 0.402, 1.631))
    const back = 0.48 * smoothstep(-z, 0.134, 0.187) * smoothstep(Math.cos(x * 54 + y * 4), 0.52, 0.91)
    color.lerp(c.stripe, 0.87 * Math.max(head, cheek, back))
  } else if (c.pattern === 'tuxedo') {
    const line = -0.003 + 0.132 * Math.exp(-((side / 0.067) ** 1.39)) - 0.092 * smoothstep(side, 0.12, 0.266)
    color.lerp(c.ivory, smoothstep(line - y, -0.012, 0.012) * smoothstep(z, -0.156, 0.123))
  } else if (c.pattern === 'calico') {
    color.lerp(c.ivory, smoothstep(x + 0.013 * Math.sin(25 * y) - 0.35 * y, -0.071, -0.016))
    const spot = ovalSpot(x - 0.173 + 0.037 * Math.cos(14 * y), y - 0.056, 0.117, 0.148)
    color.lerp(c.patch, 1 - smoothstep(spot, 0.758, 1.174))
  } else if (c.pattern === 'cow') {
    const spot = Math.min(
      ovalSpot(x + 0.136, y - 0.053, 0.119, 0.125),
      ovalSpot(x - 0.172, y + 0.071, 0.073, 0.056)
    )
    color.copy(c.ivory).lerp(c.base, 1 - smoothstep(spot + 0.172 * Math.sin(54 * y + 14 * z), 0.87, 1.128))
  } else if (c.pattern === 'point') {
    color.lerp(c.mask, 0.975 * (1 - smoothstep(mask, 0.46, 1.55)) * front).lerp(c.ivory, 0.41 * muzzle ** 6)
  } else color.lerp(c.ivory, 0.16 * muzzle)
}

export function makeHead(c) {
  return skin(
    124,
    60,
    (p, a, v) => {
      const angle = a - 0.681 * Math.sin(a) + 0.073 * Math.sin(2 * a)
      const lat = Math.PI * (v - 0.5)
      facePoint(p, c, Math.sin(lat - 0.183 * Math.sin(2 * lat)), angle)
    },
    (color, { x, y, z }) => {
      faceMarkings(color, c, x, y, z)
      const side = Math.abs(x)
      const ear = Math.exp(-ovalSpot(side - 0.157, y - 0.147, 0.052, 0.041))
      color.lerp(rose, 0.238 * ear * (1 - smoothstep(Math.abs(z), 0, 0.117)))
      const front = smoothstep(z, 0.077, 0.174)
      const cheek = side - 0.141
      const h = y + (c.blush === 'soft' ? 0.039 : 0.029)
      if (c.blush === 'soft') {
        const pink = Math.exp(-ovalSpot(cheek, h, 0.029, 0.025))
        color.lerp(blush, (c.dark ? 0.241 : 0.674) * pink * front)
      } else if (c.blush === 'lines') {
        const stroke = Math.abs(cheek + 0.55 * h) - 0.013
        const pink = 1 - smoothstep(ovalSpot(stroke, h, 0.009, 0.018), 0.267, 1.461)
        color.lerp(blush, (c.dark ? 0.332 : 0.766) * front * pink)
      }
      const eye = ovalSpot(side - c.eyeX, y - c.eyeY, 0.027, 0.031)
      const lip = ovalSpot(x, y + 0.004, 0.039, 0.015)
      const contact = Math.max(Math.exp(-eye), 0.6 * Math.exp(-lip)) * front
      color.multiplyScalar(1 - contact * 0.376 - 0.157 * smoothstep(-y, 0.119, 0.191))
      return 1 - 0.83 * (1 - smoothstep(Math.min(eye, lip), 0.465, 1.76)) * front
    }
  )
}

export function makeEar(c, side) {
  const fold = c.ears === 'fold'
  const round = c.ears === 'round'
  const tuft = c.ears === 'tuft'
  const outer = c.pattern === 'point' ? c.mask : c.pattern === 'calico' && side > 0 ? c.patch : c.base
  // 折耳的耳廓绕耳根向前再垂下，耳背近圆、下端收窄，厚度从两面都能看见。
  if (fold) {
    return skin(
      42,
      26,
      (p, a, v) => {
        const r = Math.sin(v * Math.PI)
        const t = Math.sin(a) * r
        const x = side * (0.036 + 0.016 * t) - 0.069 * Math.cos(a) * r * (1 - 0.316 * t)
        const y = 0.031 - 0.069 * t + 0.017 * (1 - t * t)
        const z = 0.074 + 0.062 * t + 0.016 * (1 - t * t) - 0.042 * Math.cos(v * Math.PI)
        p.set(x, y, z)
      },
      (color, p, a, v) => {
        color.copy(outer).multiplyScalar(0.694 + 0.235 * v + 0.209 * Math.sin(v * Math.PI))
        return 0.819
      }
    )
  }
  return skin(
    48,
    28,
    (p, a, v) => {
      const radius = Math.sin(v * Math.PI)
      const t = Math.sin(a) * radius
      const width = (round ? 0.083 : 0.078) * (1 - (round ? 0.02 : tuft ? 0.771 : 0.527) * t)
      const height = (round ? 0.083 : tuft ? 0.118 : 0.101) - (c.wide ? 0.015 : 0)
      const x = width * Math.cos(a) * radius + side * (round ? 0.011 : 0.024) * t
      const y = 0.052 + height * t
      const z = -Math.cos(Math.PI * v) * 0.051
      const cup = v > 0.5 ? 0.025 * (1 - smoothstep(radius, 0.26, 0.78)) : 0
      p.set(x, y, z - cup + 0.012 * t)
    },
    (color, p, a, v) => {
      const cup = smoothstep(v, 0.657, 0.811) * smoothstep(p.y, -0.011, 0.083)
      color
        .copy(outer)
        .lerp(milk, 0.19)
        .lerp(rose, cup * 0.912)
      color.multiplyScalar(0.81 + 0.165 * Math.sin(v * Math.PI) + 0.219 * smoothstep(p.y, -0.01, 0.13))
      return 1 - cup * 0.61
    }
  )
}

export function makeBody(c) {
  const width = 0.174 + c.round * 0.024 + (c.cloud ? 0.004 : c.mochi ? -0.021 : 0)
  const cow = c.pattern === 'cow'
  return skin(
    cow ? 84 : 48,
    cow ? 46 : 30,
    (p, a, v) => {
      const t = -Math.cos(v * Math.PI)
      const r = Math.sqrt(Math.max(0, 1 - (t < 0 ? (-t) ** 2.395 : t * t))) * (1 - 0.202 * t)
      const y = t * (t < 0 ? 0.144 : 0.222)
      p.set(width * r * Math.sin(a), y, (0.151 + c.round * 0.016) * r * Math.cos(a))
    },
    (color, { x, y, z }) => {
      const belly = smoothstep(z, -0.059, 0.14) * (1 - smoothstep(Math.abs(x), 0.023, 0.166))
      color.copy(c.base)
      if (c.pattern === 'solid') color.lerp(c.ivory, 0.083 * belly)
      else if (c.pattern === 'tuxedo') color.lerp(c.ivory, smoothstep(z - 0.39 * y, 0.049, 0.083))
      else if (c.pattern === 'calico')
        color.lerp(c.ivory, belly).lerp(c.patch, smoothstep(x - 0.27 * y, 0.077, 0.142))
      else if (c.pattern === 'cow') {
        const blot = Math.sin(23 * x + 4.61 * Math.cos(9 * z)) + 0.62 * Math.cos(y * 33)
        color.copy(c.ivory).lerp(c.base, smoothstep(blot, 0.103, 0.636))
      } else {
        color.lerp(c.stripe, 0.294 * (1 - belly)).lerp(c.cream, 0.073 + 0.762 * belly)
        if (c.pattern === 'tabby')
          color.lerp(
            c.stripe,
            0.529 * smoothstep(-z, 0.034, 0.163) * smoothstep(Math.cos(69 * y + x * x * 64), 0.36, 0.845)
          )
      }
      const arms = ovalSpot(Math.abs(x) - 0.085, y - 0.049, 0.061, 0.048)
      const under = 0.671 * Math.exp(-arms) * smoothstep(z, 0.012, 0.092)
      const ground = 0.242 * smoothstep(-y, 0.076, 0.148)
      color.multiplyScalar((1 - under - ground) * (1 - 0.49 * smoothstep(y, 0.074, 0.143)))
    }
  )
}

// 脚掌和肉垫共享一张曲面，抬起脚时才能看到完整的掌纹。
export function makePaw(c, foot) {
  const w = foot ? 0.061 : 0.048
  const h = foot ? 0.043 : 0.051
  const d = foot ? 0.065 : 0.049
  return skin(
    36,
    24,
    (p, a, v) => {
      const t = Math.PI * v
      const up = -Math.cos(t)
      // 足背朝小腿逐渐放宽并收进腹部，底部留出与地面接触的平面。
      const r = foot && up > 0 ? Math.sqrt(1 - up ** 4) * (1 + 0.139 * up) : Math.sin(t)
      const z = d * r * Math.cos(a)
      const y = foot ? (up > 0 ? 0.078 * up : -0.041 * Math.sqrt(Math.max(0, 1 - r ** 2.84))) : h * up
      p.set(w * r * Math.sin(a), y, foot ? z - 0.027 * smoothstep(y, 0, 0.058) : Math.min(z, z * 1.29))
    },
    (color, { x, y, z }) => {
      const palm = ovalSpot(x, z + 0.012, w * 0.549, d * 0.453)
      const toe = ovalSpot(Math.abs(x) - 0.026, z - 0.012, 0.007, 0.007)
      const small = ovalSpot(x, z - 0.013, 0.008, 0.006)
      const pad =
        (1 - smoothstep(foot ? palm : Math.min(palm, toe, small), 0.591, 1.128)) *
        smoothstep(-y, 0.027, 0.041)
      color.copy(c.socks).lerp(c.base, 0.299 * smoothstep(-z, 0, d))
      const shade = foot
        ? 0.719 + (0.169 * z) / d - 0.37 * smoothstep(y, -0.018, 0.044)
        : 0.748 + (0.177 * z) / d + (0.13 * y) / h
      color.lerp(rose, 0.614 * pad).multiplyScalar(shade)
      return 1 - 0.74 * pad
    }
  )
}

export function makeLimb(c, leg) {
  return skin(
    18,
    12,
    (p, a, v) => {
      const t = Math.PI * v
      const r = Math.sin(t) ** 0.76 * (leg ? 0.059 : 0.047)
      p.set(r * Math.sin(a), 0.065 - 0.085 * Math.cos(t), r * Math.cos(a))
    },
    (color, p, a, v) => {
      color
        .copy(c.base)
        .lerp(c.socks, 0.838 * v)
        .multiplyScalar(0.783 + 0.079 * v)
    }
  )
}

export function makeTail(c) {
  const bob = c.tail === 'bob'
  const curly = c.tail === 'curl'
  const broad = c.tail === 'fluffy'
  const points = bob
    ? [
        [0, 0, 0],
        [0.061, 0.027, -0.041],
        [0.088, 0.065, -0.052],
      ]
    : curly
      ? [
          [0, 0, 0],
          [0.111, 0.003, -0.062],
          [0.201, 0.073, -0.061],
          [0.184, 0.162, -0.062],
          [0.119, 0.17, -0.084],
          [0.1, 0.12, -0.087],
        ]
      : [
          [0, 0, 0],
          [0.057, 0.012, -0.027],
          [0.121, 0.046, -0.032],
          [0.143, 0.101, -0.031],
          [0.137, 0.139, -0.019],
        ]
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  const cols = 26,
    rows = 42
  const grow = new T.BufferAttribute(new Float32Array((cols + 1) * (rows + 1) * 3), 3)
  const n = new T.Vector3(),
    b = new T.Vector3(),
    center = new T.Vector3(),
    axis = new T.Vector3()
  const z = new T.Vector3(0, 0, 1)
  let r
  const geometry = skin(
    cols,
    rows,
    (p, a, v, j) => {
      if (a === -Math.PI) {
        const t = clamp((v - 0.125) / 0.665, 0, 1)
        path.getPointAt(t, center)
        path.getTangentAt(t, axis)
        n.crossVectors(axis, z).normalize()
        b.crossVectors(axis, n).normalize()
        const base = bob ? 0.064 : curly ? 0.039 : broad ? 0.071 : 0.052
        const tip = (Math.PI / 2) * (v < 0.125 ? v / 0.125 - 1 : v > 0.79 ? (v - 0.79) / 0.21 : 0)
        const size = base * (0.779 + 0.19 * t + 0.153 * Math.sin(t * Math.PI))
        r = size * Math.cos(tip)
        center.addScaledVector(axis, size * Math.sin(tip))
        for (let k = j * (cols + 1); k < (j + 1) * (cols + 1); k++) grow.setXYZ(k, axis.x, axis.y, axis.z)
      }
      p.copy(center)
        .addScaledVector(n, r * Math.cos(a))
        .addScaledVector(b, r * Math.sin(a))
    },
    (color, p, a, v) => {
      color.copy(c.base)
      if (c.pattern === 'tabby') {
        const band = Math.cos(19.6 * v + 0.224 * Math.sin(a) - 0.18)
        color.lerp(c.stripe, 0.841 * smoothstep(band, -0.311, 0.511))
      }
      if (c.pattern === 'calico') color.lerp(c.patch, smoothstep(v, 0.32, 0.48))
      if (c.pattern === 'point') color.lerp(c.mask, smoothstep(v, 0.143, 0.646))
      else if (c.pattern !== 'solid') color.lerp(c.ivory, smoothstep(v, 0.739, 0.849))
    }
  )
  geometry.setAttribute('furDir', grow)
  return geometry
}
