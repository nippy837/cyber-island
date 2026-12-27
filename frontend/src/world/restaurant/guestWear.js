import * as T from 'three'
import { group, ring, box, tau, mesh } from '../shapes.js'
import { model, sides } from '../lifeShapes.js'
import { bead, fabric, plush, sample, trim } from '../tailoring.js'
import { finish } from '../interior/finish.js'
import { gloss } from '../catDetails.js'
import { styles, torsoPoint } from './guestCoat.js'

const { sin, cos, PI, sqrt } = Math
const butter = 0xffc04c,
  vanilla = 0xffefcc,
  navy = 0x7998be
// 每个针脚共用一个短梭形截面，烘入衣物本身，避免给数百个针脚分别绘制球体。
const stitch = new T.SphereGeometry(1, 4, 3)
function seams(root, color, n, curve, size = 0.0016) {
  for (let k = 0; k < n; k++) {
    const a = curve((k + 0.12) / n),
      b = curve((k + 0.7) / n)
    const p = mesh(root, stitch, color, ...b)
    const delta = p.position.clone().fromArray(a).sub(p.position)
    p.position.addScaledVector(delta, 0.5)
    p.scale.set(size, delta.length() * 0.5, size)
    p.quaternion.setFromUnitVectors(p.up, delta.normalize())
  }
}

function band(parent, shape, tint, root) {
  const [w, , d] = shape.belly
  const band = model(parent, null, 0, shape.neck, 0, (p) => {
    fabric(p, tint, 52, 14, (u, v) => {
      const a = u * tau,
        b = v * tau,
        fold = 0.005 * cos(3 * a + 0.58 * sin(b * 2))
      const r = 0.022 * cos(b) + fold + 0.005 * sin(3 * b)
      return [
        (w * 0.818 + r) * sin(a),
        0.022 * sin(b) + 0.012 * sin(a + 0.22) + 0.006 * cos(3 * a),
        (d * 0.866 + r) * cos(a),
      ]
    })
    for (let h = 0; h < 2; h++) {
      fabric(p, tint, 44, 5, (u, v) => {
        const a = u * tau,
          b = (v - 0.5) * PI * 0.73,
          r = 0.021 + 0.004 * cos(b) + 0.004 * cos(3 * a)
        return [
          (w * 0.818 + r) * sin(a),
          0.011 * sin(b) + 0.013 * sin(a + 0.42) + 0.004 * cos(3 * a) + (h - 0.5) * 0.019,
          (d * 0.866 + r) * cos(a),
        ]
      })
    }
  })
  return finish(root, band, true, 5.9)
}

function knot(parent, shape, tint, root) {
  const bunny = shape === styles.rabbit
  const center = group(
    parent,
    -shape.belly[0] * (bunny ? 0.647 : 0.711),
    shape.neck - 0.008,
    shape.belly[2] * 0.936,
    -0.21
  )
  const bow = model(center, null, 0, 0, 0, (p) => {
    for (const side of sides) {
      const loop = group(p, 0, 0, 0)
      loop.rotation.z = side * (bunny ? 0.29 : 0.037)
      fabric(
        loop,
        tint,
        28,
        18,
        (u, v) => {
          const a = u * tau,
            k = Math.min(1, 4 * (1 - v)) ** 0.63
          const r = (0.012 + (bunny ? 0.029 : 0.018) * sin(PI * 0.716 * v)) * k
          return [
            side * v * (bunny ? 0.094 : 0.081),
            sin(a) * r - 0.003 * v + 0.006 * cos(a) * v,
            (0.014 + 0.012 * v) * cos(a) * k + 0.006 * sin(4 * a + v) * k + 0.005 * v,
          ]
        },
        (c, u, v) => c.setScalar(0.84 + 0.14 * sin(PI * v) + 0.102 * cos(4 * u * tau + v))
      )
    }
    plush(p, tint, 0, 0, 0.006, 0.029, 0.026, 0.027)
  })
  finish(root, bow, true, 6.7)
  const tails = model(center, null, 0, 0, 0, (p) => {
    for (const [i, drop] of (bunny ? [0.127, 0.151] : [0.117, 0.032]).entries()) {
      const at = (u, v) => {
        const t = u - 0.5
        const x = -(bunny ? (i ? 0.034 : 0.112) : i ? 0.122 : 0.108) * v
        const width = t * (bunny ? 0.047 + 0.009 * v : 0.069 * sin(PI * (0.035 + 0.962 * v)) ** 0.78)
        const direction = bunny ? (i ? 0.21 : 0.725) : i ? 1.354 : 0.72
        return [
          x + width * cos(direction) - 0.007 * sin(4 * v),
          -v * (drop - 0.012 * t - 0.009 * sin(u * PI)) - width * sin(direction) + 0.007 * sin(PI * v * 2),
          0.017 + 0.038 * v + 0.008 * cos(u * 8 + v * 2) - 0.044 * v * v - 0.012 * i,
        ]
      }
      fabric(p, tint, 14, 18, at, (c, u, v) => c.setScalar(0.837 + 0.131 * v + 0.155 * cos(8 * u + 2 * v)))
      for (const l of [0.09, 0.91]) seams(p, bunny ? 0xffbf9a : 0xb6ad64, 11, (v) => at(l, v), 0.00114)
    }
  })
  finish(root, tails, true, 6.5)
  if (bunny) {
    const bloom = model(center, null, 0, 0.003, 0.034, (p) => {
      for (let k = 0; k < 9; k++) {
        const a = (k * tau) / 9
        plush(p, 0xfff5de, 0.024 * sin(a), 0.024 * cos(a), 0, 0.011, 0.021, 0.009).rotation.z = -a
      }
      plush(p, 0xffae14, 0, 0, 0.009, 0.016, 0.016, 0.013)
      for (let k = 0; k < 13; k++) {
        const a = k * 2.4,
          r = sqrt(k) * 0.0036
        bead(p, 0xffc839, sin(a) * r, cos(a) * r, 0.022 - r * 0.32, 0.0019)
      }
    })
    bloom.castShadow = false
  }
  return tails
}

function acorn(parent, shape) {
  const nut = model(parent, null, 0, shape.neck - 0.006, shape.belly[2] + 0.015, (p) => {
    const hoop = ring(p, 0xf6b537, 0, -0.004, -0.009, 0.011, 0.0036)
    hoop.rotation.x = 0
    trim(p, 0xb57524, 0.004, [
      [0, -0.002, -0.034],
      [0, 0.002, -0.017],
      [0, 0.004, -0.007],
    ])
    fabric(p, 0xf5af31, 24, 12, (u, v) => {
      const r = 0.032 * sin(PI * v) ** 0.69 * (0.673 + 0.52 * v)
      return [r * sin(tau * u), -0.081 + 0.062 * v, r * cos(tau * u)]
    })
    plush(p, 0xd69128, 0, -0.032, 0, 0.034, 0.021, 0.034)
    ring(p, 0xf9bc46, 0, -0.036, 0, 0.032, 0.0037)
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 20; i++) {
        const a = ((i + row * 0.5) * tau) / 20,
          r = 0.032 - 0.005 * row
        bead(p, 0xc07b20, sin(a) * r, -0.029 + 0.009 * row, cos(a) * r, 0.004, 0.005, 0.004)
      }
    bead(p, 0xad6213, 0, -0.081, 0, 0.0045, 0.006, 0.0045)
  })
  return gloss(nut, 'gold')
}

function hat(head, root) {
  const cap = group(head, 0.095, 0.153, 0.005)
  const wool = model(cap, null, 0, 0, 0, (p) => {
    // 贝雷帽的下缘贴头，上片偏心鼓起，外侧一圈细小褶皱。
    fabric(p, navy, 48, 20, (u, v) => {
      const a = tau * u,
        t = v * PI,
        r = sin(t) ** 0.76 * (1 + 0.17 * cos(t)) * (1 + 0.014 * sin(9 * a + v * 2))
      return [
        r * 0.142 * sin(a) + 0.014 * v,
        0.025 - 0.067 * cos(t) + 0.0035 * r * sin(4 * a + 0.6),
        r * 0.134 * cos(a),
      ]
    })
    ring(p, 0x607c9e, 0, -0.004, 0, 0.124, 0.013).scale.y = 0.956
    plush(p, navy, 0, 0.098, 0, 0.02, 0.018, 0.02)
    seams(p, vanilla, 54, (u) => [0.137 * sin(u * tau), -0.002, 0.134 * cos(u * tau)], 0.00155)
    for (let row = 0; row < 2; row++) {
      trim(
        p,
        0xfff2d5,
        0.0046,
        sample(32, (u) => {
          const x = (u - 0.5) * 0.109
          const y = 0.028 + 0.019 * row + 0.005 * sin(u * PI * 5.3)
          return [x, y, 0.137 * sqrt(1 - ((x - 0.009) / 0.143) ** 2 - ((y - 0.015) / 0.074) ** 2) + 0.004]
        })
      )
    }
  })
  finish(root, wool, true, 6)
  return cap
}

function satchel(parent, root) {
  const strap = model(parent, null, 0, 0, 0, (p) => {
    const shape = styles.penguin,
      h = shape.belly[1]
    const curve = (u, v) => {
      const a = v * tau
      const y = 0.223 - 0.123 * sin(a) + (u - 0.5) * 0.029
      return torsoPoint(shape, a, (y - 0.031) / h - 1, 0.009 + 0.002 * sin(PI * u))
    }
    fabric(p, butter, 6, 88, curve)
    for (const i of [0.1, 0.9]) seams(p, vanilla, 85, (v) => curve(i, v), 0.0011)
  })
  finish(root, strap, true, 6.4)
  const bag = group(parent, 0.118, 0.183, 0.137, 0.51)
  const cloth = model(bag, null, 0, 0, 0, (p) => {
    box(p, 0xed9f2a, 0, -0.047, 0, 0.132, 0.111, 0.046, 0.021)
    box(p, butter, 0, -0.046, 0.01, 0.13, 0.11, 0.047, 0.02)
    box(p, 0xfbb535, 0, -0.019, 0.033, 0.13, 0.063, 0.018, 0.009)
    for (const side of sides) {
      seams(p, vanilla, 7, (v) => [side * 0.054, -0.023 - v * 0.063, 0.034])
      seams(p, vanilla, 5, (v) => [side * 0.055, -0.001 - v * 0.035, 0.0425])
    }
    seams(p, vanilla, 11, (v) => [(v - 0.5) * 0.107, -0.093 + 0.012 * (v - 0.5) ** 2, 0.034])
    seams(p, vanilla, 11, (v) => [(v - 0.5) * 0.107, -0.043 + 0.012 * (v - 0.5) ** 2, 0.043])
  })
  finish(root, cloth, true, 6.7)
  gloss(
    model(bag, null, 0, -0.031, 0.045, (p) => {
      plush(p, 0xf3af33, 0, 0, 0, 0.012, 0.012, 0.006)
      ring(p, 0xcb841b, 0, 0, 0, 0.012, 0.0019).rotation.x = 0
    }),
    'gold'
  )
  return bag
}

export function wardrobe(body, head, shape) {
  if (shape === styles.penguin) return { cap: hat(head, body), bag: satchel(body, body) }
  const tint = shape === styles.rabbit ? 0xe98b74 : 0x8a803d
  band(body, shape, tint, body)
  return { tails: knot(body, shape, tint, body), nut: shape === styles.bear ? acorn(body, shape) : null }
}
