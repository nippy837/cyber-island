import { group, oval, tau, ring } from '../shapes.js'
import { model, sides } from '../lifeShapes.js'
import { fabric, sample, trim, plush } from '../tailoring.js'
import { finish } from '../interior/finish.js'

const cream = 0xffecc6
const edge = 0xf8d39f
const seam = 0xb77843
const { sin, cos, PI } = Math

// 小顶帽的布料褶皱在接缝处收紧，在顶部自然摊开，留出两侧耳廓。
function toque(p) {
  fabric(
    p,
    0xfff7e6,
    96,
    22,
    (u, v) => {
      const a = u * tau,
        t = v * 2.52
      const r =
        0.125 *
        sin(t) *
        (1 - 0.109 * v - 0.131 * (0.5 + 0.5 * cos(12 * a + 0.25 * sin(5 * a) + v)) ** 2 * v)
      return [r * sin(a), 0.081 + 0.071 * cos(t), r * 0.846 * cos(a)]
    },
    (ink, u, v) => ink.setScalar(1.045 - 0.24 * v - 0.17 * v * cos(u * tau * 12 + v))
  )
  fabric(p, 0xfff9ea, 54, 10, (u, v) => {
    const r = 0.081 + 0.004 * sin(v * PI) + 0.001 * cos(7 * u * tau)
    return [r * sin(u * tau), 0.047 - 0.055 * v, r * 0.88 * cos(u * tau)]
  })
  for (const y of [0, 0.046]) ring(p, 0xffedcd, 0, y, 0, 0.081, 0.003).scale.y = 0.88
}

export function stamp(p, ink, x, y, z, size) {
  const at = group(p, x, y, z)
  at.scale.setScalar(size)
  plush(at, ink, 0, -0.29, 0, 0.604, 0.416, 0.064)
  for (const side of sides) {
    oval(at, ink, side * 0.622, 0.12, 0.011, 0.186, 0.245, 0.081).rotation.z = -side * 0.54
    oval(at, ink, side * 0.218, 0.448, 0.057, 0.181, 0.26, 0.084).rotation.z = -side * 0.24
  }
}

// 只包住身体的前半部。背面只有腰带，尾巴可以自由摆动。
function apron(p) {
  function shell(a, y, d = 0) {
    const pleat = 0.0031 * cos(10 * a - 3 * y)
    const bulge = Math.max(0, y) ** 2
    return [(0.202 - 1.9 * bulge + d + pleat) * sin(a), y, (0.182 - 1.7 * bulge + d + pleat) * cos(a)]
  }
  const skirt = (u, v) =>
    shell((u - 0.5) * (3.34 + 0.28 * v), 0.051 - 0.137 * v - 0.006 * cos(9 * u) * v)
  fabric(p, cream, 50, 10, skirt, (c, u, v) => c.setScalar(0.871 + 0.122 * v + 0.066 * cos(16 * u * PI)))
  trim(
    p,
    edge,
    0.004,
    sample(49, (u) => skirt(u, 1))
  )
  const bib = (u, v) => shell((u - 0.5) * 1.11, 0.134 - 0.099 * v)
  fabric(p, cream, 24, 12, bib)
  for (const s of sides) {
    trim(
      p,
      edge,
      0.004,
      sample(13, (v) => bib((s + 1) / 2, v))
    )
    trim(p, cream, 0.009, [
      shell(s * 0.47, 0.129),
      [s * 0.081, 0.186, 0.052],
      [s * 0.094, 0.15, -0.068],
      shell(s * 2.49, 0.039),
    ])
  }
  const belt = (u, v) =>
    shell((u - 0.5) * tau, 0.048 - 0.024 * v, 0.005).map((n, i) =>
      i !== 1 ? n * (0.967 + 0.047 * Math.max(0, -cos(u * tau)) ** 3) : n
    )
  fabric(p, 0xffe5b8, 52, 6, belt)
  trim(
    p,
    edge,
    0.002,
    sample(52, (u) => belt(u, 0))
  )
  const pocket = (u, v) =>
    shell((u - 0.5) * 0.787 * (1 - 0.24 * v ** 7), 0.022 - v * (0.089 - 0.009 * (2 * u - 1) ** 2), 0.012)
  fabric(p, 0xffe2ac, 24, 14, pocket)
  for (const path of [
    (u) => pocket(u, 0),
    (u) => pocket(u, 1),
    (v) => pocket(0, v),
    (v) => pocket(1, v),
  ]) {
    trim(p, edge, 0.003, sample(13, path))
    for (let i = 0; i < 9; i++) {
      const a = path(i / 9),
        b = path((i + 0.53) / 9)
      a[2] += 0.003
      b[2] += 0.003
      trim(p, seam, 0.0011, [a, b])
    }
  }
  stamp(p, 0xa75522, 0, -0.023, 0.198, 0.036)
  const bow = group(p, -0.203, 0.033, 0.008, -1.76)
  for (const s of sides) {
    trim(bow, cream, 0.009, [
      [0, 0, 0],
      [s * 0.035, 0.026, 0.006],
      [s * 0.048, 0.002, 0.009],
      [0, 0, 0],
    ])
    trim(bow, cream, 0.008, [
      [0, 0, 0],
      [s * 0.019, -0.036, 0.008],
      [s * 0.026, -0.073, 0.027],
    ])
  }
  plush(bow, edge, 0, 0, 0.013, 0.017)
}

export function dressChef(cat, look) {
  const rig = cat.userData.rig
  const hat = finish(cat, model(rig.head, 'chef', -0.008, 0.183, 0.034, toque), true, 4.4)
  hat.scale.setScalar(look.ears === 'round' ? 0.89 : 0.95)
  const dress = finish(cat, model(rig.body, 'chef', 0, 0, 0, apron), true, 4.7)
  const wool = look.fur === 'fluffy' ? (0.055 * look.length) / 100 : 0
  dress.scale.set(
    1 + (look.roundness - 55) * 0.0013 + (look.body === 'mochi' ? -0.09 : 0) + wool,
    1,
    1 + (look.roundness - 55) * 0.001 + wool
  )
  rig.collar.material.color.setHex(0xd72b19)
  rig.collar.visible = rig.bell.visible = true
  rig.collar.scale.set(1.13, 1.05, 1.22)
  rig.bell.position.set(0, 0.203, 0.191)
  // 让尾巴在汤锅另一侧露出，保留玩家的尾型和花色。
  rig.tail.position.x = -0.109
  rig.tail.scale.x = -1
  const mitts = rig.paws
    .filter((p) => p.end > 0)
    .map(({ paw }) => {
      const mitt = finish(
        cat,
        model(paw, 'chef', 0, 0, 0, (p) => {
          plush(p, 0xf9b051, 0, 0, 0, 0.058, 0.063, 0.068)
          plush(p, cream, 0.032, 0.013, 0.043, 0.035, 0.029, 0.03)
          ring(p, 0xc24227, 0, -0.046, 0, 0.043, 0.009)
        }),
        true,
        5
      )
      mitt.visible = false
      return mitt
    })
  return { hat, dress, mitts }
}
