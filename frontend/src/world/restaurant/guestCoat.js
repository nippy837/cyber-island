import * as T from 'three'
import { skin } from '../kittenCoat.js'
import { attachFur, coatDetail } from '../fur.js'
import { place } from '../shapes.js'

const { sin, cos, PI, abs, exp, sqrt, max } = Math
const { smoothstep: s, clamp } = T.MathUtils
const cream = new T.Color(0xffecd5)
const apricot = new T.Color(0xeeac73)
const russet = new T.Color(0xbf6d3e)
const rose = new T.Color(0xfb8880)
const slate = new T.Color(0x6582a5)

// 尺寸以世界坐标计。头宽、眼距、躯干和耳根分别调形，不整体缩放桌椅上的角色。
export const styles = {
  rabbit: {
    dye: new T.Color(0xffebd2),
    head: [0.238, 0.17, 0.191],
    eye: 0.089,
    height: 0.511,
    belly: [0.182, 0.181, 0.156],
    neck: 0.324,
    foot: [0.067, 0.038, 0.078],
    stance: 0.076,
    paw: 0.056,
    fur: 'velvet',
    length: 71,
    fluff: 68,
  },
  bear: {
    dye: new T.Color(0xdc9154),
    head: [0.278, 0.195, 0.213],
    eye: 0.111,
    height: 0.554,
    belly: [0.217, 0.202, 0.181],
    neck: 0.355,
    foot: [0.077, 0.042, 0.087],
    stance: 0.088,
    paw: 0.071,
    fur: 'fluffy',
    length: 77,
    fluff: 86,
  },
  penguin: {
    dye: new T.Color(0x839bbb),
    head: [0.245, 0.174, 0.185],
    eye: 0.081,
    height: 0.462,
    belly: [0.176, 0.168, 0.147],
    neck: 0.285,
    foot: [0.062, 0.031, 0.091],
    stance: 0.075,
    paw: 0.054,
    fur: 'short',
    length: 49,
    fluff: 53,
  },
}

function fur(root, region, geo, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }))
  return attachFur(place(root, m, x, y, z), region)
}

// 毛根先在完整曲面上绑定。中远景直接切换同一顶点缓冲的索引区段，不重建网格和材质。
export function fitDetail(body) {
  body.traverse((mesh) => {
    if (!mesh.userData.furRegion) return
    const geo = mesh.geometry
    const [cols, rows] = geo.userData.grid
    const indices = Array.from(geo.index.array)
    const ranges = [[0, indices.length]]
    for (const step of [2, 4]) {
      const start = indices.length
      const stride = cols + 1
      for (let y = 0; y < rows; y += step)
        for (let x = 0; x < cols; x += step) {
          const i = y * stride + x,
            j = Math.min(y + step, rows) * stride + x,
            n = Math.min(step, cols - x)
          indices.push(i, i + n, j, j, i + n, j + n)
        }
      ranges.push([start, indices.length - start])
    }
    geo.setIndex(indices)
    geo.setDrawRange(...ranges[0])
    mesh.onBeforeRender = (renderer, scene, camera) => {
      const density = coatDetail(renderer, camera)
      const level = density > 335 ? 0 : density > 105 ? 1 : 2
      geo.setDrawRange(...ranges[level])
    }
  })
}
function radius(t, power) {
  return max(0, 1 - abs(t) ** power) ** (1 / power)
}
const spot = (x, y, rx, ry) => (x / rx) ** 2 + (y / ry) ** 2
const latitude = (v) => sin((v - 0.5) * PI)

function profile(shape, t) {
  const r = radius(t, t < 0 ? 2.94 : 2.21)
  const cheek = 1 + 0.037 * exp(-((t + 0.32) ** 2) * 11)
  return [shape.head[0] * r * cheek * (1 - 0.1 * t), shape.head[2] * r * (1 - 0.065 * t)]
}
function muzzle(shape, x, t) {
  const bear = shape === styles.bear
  return (
    (bear ? 0.024 : 0.011) * exp(-spot(x, t + 0.102, 0.122, 0.44)) +
    0.008 * exp(-spot(abs(x) - 0.145, t + 0.225, 0.071, 0.27))
  )
}
// 鼻尖、眼弧和嘴沿同一个曲面取深度，侧视时不会浮在脸前。
export function faceZ(shape, x, y) {
  const t = clamp(y / shape.head[1], -1, 1)
  const [w, d] = profile(shape, t)
  const f = sqrt(max(0, 1 - (x / max(w, 0.0001)) ** 2))
  return f * d + f * muzzle(shape, x, t)
}
export function face(root, shape) {
  const bear = shape === styles.bear,
    bird = shape === styles.penguin
  const geom = skin(
    112,
    64,
    (p, a, v) => {
      const t = latitude(v)
      const [w, d] = profile(shape, t)
      const x = w * sin(a),
        f = cos(a)
      p.set(x, shape.head[1] * t, d * f + max(0, f) * muzzle(shape, x, t))
    },
    (col, { x, y, z }, a, v) => {
      const b = latitude(v),
        side = abs(x),
        u = side / shape.head[0],
        front = s(z, 0.002, 0.076)
      col.copy(shape.dye)
      if (bear) col.lerp(apricot, 0.45 * s(b, -0.33, 0.91)).lerp(russet, 0.35 * s(-b, 0.26, 0.91))
      if (bird) {
        // 两瓣向颌部汇合，用弧度控制色块，避免眼角切出硬边。
        const d = spot(u - 0.322, b + 0.107, 0.518, 0.797)
        const heart = Math.min(
          d + 0.393 * exp(-((u / 0.126) ** 2)) * s(b, 0.08, 0.44),
          spot(u, b + 0.524, 0.803, 0.592)
        )
        col.lerp(slate, 0.38 * s(-b, 0, 1)).lerp(cream, (1 - s(heart, 0.858, 1.147)) * front)
      } else {
        const blush = exp(-1.12 * spot(u - 0.568, b + 0.16, 0.185, 0.137)) * front
        col.lerp(rose, blush * (bear ? 0.9 : 0.79))
        if (bear) col.lerp(cream, (1 - s(spot(x, b + 0.15, 0.095, 0.355), 0.38, 1.32)) * front)
      }
      // 把缝合处的投影和毛长过渡烘入绒底，眼睛与唇线只留很短的一层。
      const recessed =
        exp(-spot(side - shape.eye, y, 0.028, 0.029)) + 0.53 * exp(-spot(x, y + 0.025, 0.039, 0.024))
      const brim = bird ? 0.194 * exp(-spot(x - 0.089, y - 0.14, 0.128, 0.047)) : 0
      col.multiplyScalar(1 - 0.21 * s(-b, 0.54, 1) - 0.07 * s(-z, 0, 0.22) - 0.168 * front * recessed - brim)
      const mask = Math.min(
        spot(side - shape.eye, y, 0.039, 0.035),
        spot(x, y + 0.022, bird ? 0.05 : 0.046, 0.026)
      )
      return (1 - front * (1 - s(mask, 0.21, 1.72)) * 0.94) * (1 + 0.15 * s(u, 0.46, 0.93))
    }
  )
  return fur(root, 'head', geom)
}

export function torsoPoint(shape, a, t, offset = 0) {
  const [w, h, d] = shape.belly,
    r = radius(t, t < 0 ? 2.47 : 2.29)
  return [
    (w * r * (1 - 0.18 * t) + offset) * sin(a),
    h * (t + 1) + 0.031,
    (d * r * (1 - 0.127 * t) + offset) * cos(a) + 0.007 * r,
  ]
}
export function torso(root, shape) {
  const [w, h] = shape.belly
  const bird = shape === styles.penguin
  const geom = skin(
    48,
    32,
    (p, a, v) => {
      p.fromArray(torsoPoint(shape, a, latitude(v)))
      p.y -= h + 0.031
    },
    (color, { x, y, z }) => {
      const front = s(z, 0, 0.085)
      const pale = spot(x / w, y / h + 0.073, bird ? 0.79 : 0.584, 1.008)
      color.copy(shape.dye).lerp(cream, front * (1 - s(pale, bird ? 0.87 : 0.54, bird ? 1.28 : 1.44)))
      const shade = 0.427 * s(y / h, 0.155, 0.727) + 0.218 * s(-y / h, 0.59, 0.965)
      const paws = exp(-spot(abs(x) - 0.079, y - 0.037, 0.079, 0.072))
      const accessory = bird
        ? exp(-spot(x - 0.1, y + 0.053, 0.074, 0.079))
        : shape === styles.bear
          ? exp(-spot(x, y - 0.068, 0.036, 0.06))
          : exp(-spot(x + 0.12, y - 0.033, 0.055, 0.114))
      color.multiplyScalar(1 - shade - front * ((bird ? 0.074 : 0.273) * paws + 0.215 * accessory))
      return 0.95 + 0.15 * s(-y, -0.02, 0.11)
    }
  )
  return fur(root, 'body', geom, 0, h + 0.031, 0)
}

export function ears(head, shape, side) {
  const bear = shape === styles.bear
  const fold = !bear && side === 1
  const geo = skin(
    36,
    30,
    (p, a, v) => {
      const t = latitude(v),
        r = radius(t, 2.2),
        dx = sin(a) * r,
        dz = cos(a) * r
      const cup = exp(-2.5 * (dx * dx + t * t))
      if (bear) {
        p.set(dx * 0.087, t * 0.082 + 0.03, 0.061 * dz - 0.026 * cup * max(0, dz))
      } else if (fold) {
        // 软耳绕耳根向外翻折。沿中轴的局部截面逐渐转向前下方，耳尖保留肉厚。
        const u = (t + 1) * 0.5,
          arc = u * 2.74
        const x = 0.101 * u + 0.024 * u * u - 0.023 * sin(PI * u)
        const y = 0.151 * sin(arc) + 0.006 * u
        const z = 0.006 + 0.083 * (1 - cos(PI * u))
        const tangent = new T.Vector3(
          0.101 + 0.048 * u - 0.023 * PI * cos(PI * u),
          0.151 * 2.74 * cos(arc) + 0.006,
          0.083 * PI * sin(PI * u)
        ).normalize()
        const normal = new T.Vector3(1, 0, 0).cross(tangent).normalize()
        const across = tangent.clone().cross(normal)
        p.set(x, y, z)
          .addScaledVector(across, dx * 0.081)
          .addScaledVector(normal, dz * (0.049 - 0.021 * cup * max(0, cos(a))))
      } else {
        p.set(
          0.087 * dx * (1 + 0.092 * t) - 0.012 * t,
          0.153 * t + 0.143,
          0.059 * dz - 0.034 * cup * max(0, cos(a)) + 0.019 * t * t
        )
      }
    },
    (c, p, a, v) => {
      const t = latitude(v),
        inside = s(cos(a), 0.38, 0.82) * (1 - s(t * t, 0.41, 0.88))
      const r = 1 - s(abs(sin(a)), 0.37, 0.95)
      c.copy(shape.dye).lerp(bear ? russet : rose, (bear ? 0.62 : 0.52) * inside * r)
      if (bear) c.lerp(apricot, 0.31 * (1 - inside))
      else c.lerp(cream, 0.27 * s(t, 0, 1))
      c.multiplyScalar(1 - (bear ? 0.22 : 0.081) * inside - 0.21 * s(-t, 0.4, 1))
      return 0.97 - 0.57 * inside
    }
  )
  if (fold) {
    // 让毛流随卷耳绕过折线，末端自然转向下方。沿网格经线取切向量。
    const { position } = geo.attributes
    const dir = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
    const a = new T.Vector3(),
      b = new T.Vector3()
    const step = geo.userData.grid[0] + 1
    for (let i = 0; i < position.count; i++) {
      a.fromBufferAttribute(position, i >= step ? i - step : i)
      b.fromBufferAttribute(position, i + step < position.count ? i + step : i)
      b.sub(a).normalize()
      dir.setXYZ(i, b.x, b.y, b.z)
    }
    geo.setAttribute('furDir', dir)
  }
  return fur(head, 'ear', geo, side * (bear ? 0.171 : 0.092), bear ? 0.133 : 0.123, bear ? -0.027 : -0.009)
}

// 上臂近端收进肩膀，远端过渡到绵厚的掌心。翼尖更薄、更扁。
export function forelimb(parent, shape) {
  const wing = shape === styles.penguin
  const geo = skin(
    24,
    18,
    (p, a, v) => {
      const t = latitude(v),
        r = radius(t, wing ? 2.04 : 2.35)
      const thick = shape.paw * r * (wing ? 1 - 0.19 * t : 1 + 0.21 * t)
      p.set(thick * sin(a), 0.112 * t + 0.078, (wing ? 0.7 : 1) * thick * cos(a) + 0.011 * r)
    },
    (c, p, a, v) => {
      c.copy(shape.dye)
      if (wing) c.lerp(slate, 0.36 * s(v, 0.25, 0.95))
      c.multiplyScalar(0.81 + 0.19 * s(v, 0, 0.57))
      return 0.84 + 0.22 * s(v, 0.31, 0.76)
    }
  )
  return fur(parent, 'arm', geo)
}
export function foot(parent, shape, side) {
  const [w, h, d] = shape.foot,
    bird = shape === styles.penguin
  const geom = skin(
    26,
    16,
    (p, a, v) => {
      const t = latitude(v),
        r = radius(t, t < 0 ? 2.96 : 2.21)
      p.set(w * r * sin(a) * (1 + 0.19 * cos(a)), h * t, d * r * cos(a))
    },
    (c, p, a, v) => {
      if (bird) c.setHex(0xffad39)
      else c.copy(shape.dye)
      const toe = exp(-(((abs(p.x) - 0.019) / 0.004) ** 2)) * s(p.z, 0.038, 0.072)
      c.multiplyScalar(0.91 + 0.09 * s(v, 0.06, 0.42) - 0.11 * toe)
      return bird ? 0.29 : 0.88
    }
  )
  return fur(parent, 'foot', geom, side * shape.stance, h, 0.053)
}
export function tail(root, shape) {
  const bunny = shape === styles.rabbit,
    bird = shape === styles.penguin
  const geo = skin(
    22,
    16,
    (p, a, v) => {
      const t = latitude(v),
        r = radius(t, 2.08)
      p.set(
        0.067 * r * sin(a),
        t * (bunny ? 0.068 : bird ? 0.029 : 0.051),
        0.064 * r * cos(a) * (bird ? 1.4 : 1)
      )
    },
    (c) => {
      c.copy(bunny ? cream : shape.dye)
      return bunny ? 1.5 : 0.87
    }
  )
  return fur(root, 'tail', geo, 0, bird ? 0.097 : 0.132, -shape.belly[2] + 0.004)
}
