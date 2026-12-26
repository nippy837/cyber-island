import * as T from 'three'
import {
  box,
  contactShadows,
  cylinder,
  group,
  mesh,
  oval,
  place,
  randomSequence,
  ring,
  tau,
} from '../shapes.js'
import { model, rod, sides } from '../lifeShapes.js'
import {
  bead,
  bow,
  cider,
  cord,
  cream,
  emissive,
  gilt,
  halo,
  honey,
  ink,
  pine,
  red,
  star,
  station,
  walnut,
  wood,
} from './craft.js'

const evergreen = [0x0d5845, 0x237856, 0x22875d, 0x50984a]
const baubles = [red, gilt, cream, 0xeb274e, 0x60d6ac]
function garland(p, width, sections) {
  for (let i = 0; i < sections; i++) {
    const size = width / sections
    const at = (u) => [(u + i) * size, 3.123 - 0.275 * Math.sin(Math.PI * u), 0.146]
    const count = Math.round(size * 12)
    cord(p, pine, 0.049, [at(0), at(0.25), at(0.5), at(0.75), at(1)])
    for (let j = 0; j < count; j++) {
      const [x, y, z] = at(j / count)
      const sprig = group(p, x, y, z)
      sprig.rotation.z = -0.397 * Math.cos((j / count) * Math.PI)
      for (const s of sides) {
        bead(sprig, evergreen[(j + 1 + s) % 4], 0.01, s * 0.037, 0.046, 0.106, 0.042, 0.05).rotation.z =
          s * 0.59
      }
      if (j % 5 === 1) bead(sprig, baubles[j % 3], 0, -0.03, 0.086, 0.043)
      if (j % 9 === 4) {
        cylinder(sprig, gilt, 0, -0.149, 0, 0.006, 0.006, 0.17, 5)
        bead(sprig, j % 2 ? gilt : red, 0, -0.208, 0, 0.071)
      }
    }
    if (i) bow(p, red, ...at(0), 0.146).position.z += 0.135
  }
}

function swags(scene) {
  const root = model(scene, 'room:tree', 0, 0, 0, (p) => {
    garland(group(p, -3.21, 0, -2.405), 6.414, 3)
    garland(group(p, -3.269, 0, 2.338, Math.PI / 2), 4.693, 2)
    bow(p, red, -3.057, 3.077, -2.173, 0.175).rotation.y = 0.78
  })
  root.castShadow = false
}

function parcel(p, x, z, size, wrap, ribbon, yaw) {
  const gift = group(p, x, 0, z, yaw)
  gift.scale.setScalar(size)
  box(gift, wrap, 0, 0.446, 0, 1, 0.872, 0.939, 0.068)
  box(gift, wrap, 0, 0.809, 0, 1.032, 0.226, 0.978, 0.032)
  box(gift, ribbon, 0, 0.478, 0, 0.192, 0.94, 0.994, 0.022)
  box(gift, ribbon, 0, 0.478, 0, 1.053, 0.94, 0.172, 0.021)
  for (const s of sides) {
    const loop = ring(gift, ribbon, s * 0.15, 1.018, 0, 0.12, 0.036)
    loop.rotation.set(0, 0, s * 0.41)
    loop.scale.set(1.28, 0.83, 0.88)
  }
  bead(gift, ribbon, 0, 0.997, 0, 0.093)
}

// 彩灯与挂球以同一条绕树螺旋线为准，近看也不会漂浮在树外。
function festoon(u) {
  const y = 0.421 + u * 1.707
  const r = 0.905 - (y - 0.421) * 0.378 - Math.max(0, y - 1.776) * 0.147
  const angle = u * tau * 4.517
  return [Math.sin(angle) * r, y + 0.056 * Math.sin(4 * angle), Math.cos(angle) * r]
}

function spruce(p) {
  cylinder(p, wood, 0, 0.328, 0, 0.115, 0.136, 0.63, 9)
  cylinder(p, cider, 0, 0.165, 0, 0.332, 0.269, 0.331, 12)
  ring(p, gilt, 0, 0.33, 0, 0.333, 0.018)
  const random = randomSequence(625)
  for (let i = 0; i < 4; i++) {
    const y = 0.466 + i * 0.421
    const r = 0.868 - i * 0.159
    const count = 16 - i * 2
    cylinder(p, evergreen[i], 0, y + 0.389, 0, i === 3 ? 0.017 : r * 0.21, r, 0.773, count)
    for (let j = 0; j < count; j++) {
      const angle = (j * tau) / count
      const branch = group(p, 0, y, 0, angle + i * 0.71)
      const bough = bead(branch, evergreen[i], 0, 0.092, r * 0.8, r * 0.248, 0.292, r * 0.178)
      bough.rotation.x = -0.57
    }
  }
  cord(
    p,
    0xecab43,
    0.011,
    Array.from({ length: 131 }, (_, j) => festoon(j / 130))
  )
  for (let i = 0; i < 31; i++) {
    const size = 0.051 + random() * 0.048
    const [x, y, z] = festoon((i + 1) / 32)
    const ornament = group(p, x, y, z, Math.atan2(x, z))
    const dy = size + 0.023
    cylinder(ornament, gilt, 0, -0.019, 0, 0.015, 0.019, 0.061, 7)
    oval(ornament, baubles[i % baubles.length], 0, -dy, 0, size)
    bead(ornament, cream, -size * 0.34, -dy + size * 0.37, size * 0.76, size * 0.164)
  }
  for (const [x, z, y, rotation] of [
    [-0.366, 0.532, 1.131, -0.21],
    [0.593, 0.415, 0.827, 0.127],
    [0.209, 0.449, 1.54, 0.232],
  ]) {
    const cane = group(p, x, y, z, 0.31)
    cane.rotation.z = rotation
    cord(cane, cream, 0.031, [
      [0, -0.17, 0],
      [0, -0.01, 0],
      [0.008, 0.089, 0],
      [0.084, 0.147, 0],
      [0.155, 0.073, 0],
    ])
    for (const h of [-0.13, -0.034, 0.048])
      cylinder(cane, red, 0, h, 0, 0.032, 0.033, 0.043, 10).rotation.z = 0.23
    bead(cane, red, 0.076, 0.143, 0, 0.029, 0.036, 0.034)
  }
}

function tree(scene) {
  const root = station(scene, 'tree', 2.302, -1.508, 0.288)
  model(root, null, 0, 0, 0, (p) => {
    parcel(p, -0.487, 0.747, 0.371, red, cream, 0.11)
    parcel(p, 0.549, 0.725, 0.372, 0x42b798, gilt, -0.17)
    parcel(p, 0.039, 0.926, 0.278, 0xffca59, cider, 0.3)
  })
  contactShadows(root, [
    [-0.487, 0.012, 0.747, 0.389],
    [0.549, 0.012, 0.725, 0.4],
    [0.039, 0.012, 0.926, 0.3],
  ])
  const fir = group(root, 0, 0, 0)
  model(fir, null, 0, 0, 0, spruce)
  const light = emissive(
    model(fir, null, 0, 0, 0, (p) => {
      star(p, gilt, 0, 2.538, 0, 0.242)
      star(p, cream, 0, 2.535, 0.041, 0.143)
      for (let i = 0; i < 65; i++) bead(p, cream, ...festoon(i / 64), 0.026)
    }),
    0xff982d
  )
  const shimmer = halo(fir, 0xffc64c, 0, 2.547, 0.119, 1.39)
  return (t, progress) => {
    const sway = Math.sin(progress * Math.PI)
    shimmer.material.opacity = 0.46 + Math.sin(t * 2.185) * 0.12 + sway * 0.4
    light.material.emissiveIntensity = 0.84 + 0.21 * Math.sin(t * 2.84) + sway * 0.9
    fir.rotation.y = Math.sin(progress * tau * 2) * sway * 0.219
  }
}

function wreath(p, x, y, z) {
  const base = group(p, x, y, z)
  ring(base, pine, 0, 0, 0, 0.368, 0.077).rotation.x = 0
  for (let n = 0; n < 21; n++) {
    const sprig = group(base, 0, 0, 0)
    sprig.rotation.z = (n * tau) / 21
    for (const s of sides) {
      bead(sprig, evergreen[(n + 1 + s) % 4], 0.373 + s * 0.043, 0, 0.081, 0.063, 0.125, 0.056).rotation.z =
        0.6 * s
    }
    if (n % 2) bead(sprig, n % 3 ? red : gilt, 0.368, 0, 0.137, 0.049)
  }
  bow(base, red, 0, -0.309, 0.178, 0.216)
}

function hearth(p) {
  box(p, 0xab6749, 0, 0.671, 0, 1.662, 1.254, 0.581, 0.046)
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      box(
        p,
        [0xedab78, 0xf8c68e, 0xe39b69][i % 3],
        s * 0.692,
        0.204 + i * 0.171,
        0.271,
        0.317,
        0.16,
        0.157,
        0.026
      )
    }
  }
  box(p, 0x4c2b26, 0, 0.579, 0.269, 1.128, 0.955, 0.061, 0.035)
  box(p, 0x211721, 0, 0.591, 0.312, 1.016, 0.842, 0.037, 0.034)
  box(p, honey, 0, 1.135, 0.025, 1.751, 0.218, 0.681, 0.021)
  box(p, walnut, 0, 1.299, 0.054, 1.912, 0.145, 0.879, 0.035)
  box(p, wood, 0, 1.382, 0.057, 1.953, 0.088, 0.907, 0.035)
  box(p, 0xc58667, 0, 0.099, 0.115, 1.963, 0.17, 1.004, 0.044)
  box(p, ink, 0, 0.196, 0.417, 1.049, 0.043, 0.307, 0.014)
  for (const x of [-0.26, 0, 0.26]) {
    rod(p, walnut, [x - 0.16, 0.236, 0.538], [x + 0.181, 0.319, 0.375], 0.081)
    bead(p, wood, x - 0.16, 0.236, 0.538, 0.073, 0.074, 0.071)
  }
  for (const s of sides) {
    const stocking = group(p, s * 0.566, 1.212, 0.51, -0.21)
    stocking.rotation.z = 0.175
    oval(stocking, cider, 0, -0.139, 0, 0.103, 0.179, 0.054)
    oval(stocking, red, -0.04, -0.268, 0.013, 0.148, 0.087, 0.058)
    bead(stocking, cream, -0.139, -0.269, 0.017, 0.066, 0.074, 0.058)
    box(stocking, cream, 0, -0.024, 0.011, 0.242, 0.111, 0.144, 0.042)
    star(stocking, gilt, 0, -0.134, 0.058, 0.047)
    for (let i = 0; i < 2; i++) {
      const x = (0.605 + 0.145 * i) * s
      const h = i ? 0.291 : 0.187
      cylinder(p, cream, x, 1.43 + h / 2, 0.188, 0.061, 0.061, h)
    }
  }
  wreath(p, 0, 2.135, -0.383)
}

function fireplace(scene) {
  const root = station(scene, 'fireplace', -2.706, -1.147, 1.36, hearth)
  const candles = emissive(
    model(root, null, 0, 0, 0, (p) => {
      for (const s of sides) {
        for (let i = 0; i < 2; i++)
          bead(p, cream, (0.605 + 0.145 * i) * s, i ? 1.763 : 1.659, 0.188, 0.026, 0.059, 0.029)
      }
    }),
    gilt,
    0.94
  )
  const kindling = group(root, 0, 0.257, 0.41)
  const wick = new T.LatheGeometry(
    [
      [0, 0],
      [0.67, 0.03],
      [0.94, 0.13],
      [1, 0.25],
      [0.78, 0.51],
      [0.29, 0.76],
      [0, 1],
    ].map(([x, y]) => new T.Vector2(x, y)),
    10
  )
  const flame = sides.map((s) =>
    emissive(
      model(kindling, null, 0, 0, 0, (p) => {
        for (let i = -2; i <= 2; i++) {
          const h = 0.274 + Math.cos(i * 2.46 + s * 0.56) * 0.109
          const tongue = group(p, i * 0.145 + s * 0.049, 0.016, 0.043 * s)
          tongue.rotation.z = i * 0.056
          mesh(tongue, wick, s > 0 ? 0xff9e24 : 0xe43b0c, 0, 0, 0).scale.set(0.126, h * 1.55, 0.057)
          if (s > 0) mesh(tongue, wick, 0xffda6b, 0, 0, 0.043).scale.set(0.082, h, 0.053)
        }
      }),
      s > 0 ? 0xff7718 : 0xfe2701,
      0.95
    )
  )
  const cast = place(root, new T.PointLight(0xff9138, 3.1, 3.91, 1.6), 0, 0.67, 0.676)
  const glow = halo(root, 0xff7027, 0, 0.519, 0.612, 1.628, 0.82)
  const sparks = model(root, null, 0, 0.657, 0.571, (p) => {
    for (let i = 0; i < 13; i++)
      bead(p, gilt, Math.cos(79 * i) * 0.249, Math.sin(i) * 0.171, 0, 0.013, 0.023, 0.014)
  })
  emissive(sparks, 0xff9027, 1.44)
  sparks.material.side = T.FrontSide
  sparks.material.transparent = true
  sparks.material.depthWrite = false
  return (t, progress) => {
    const flare = Math.sin(progress * Math.PI)
    const breath = Math.sin(t * 7.31) + 0.51 * Math.cos(t * 13.53)
    cast.intensity = 2.32 + breath * 0.12 + flare * 3.53
    candles.material.emissiveIntensity = 0.91 + 0.191 * Math.cos(t * 3.15)
    glow.material.opacity = 0.75 + breath * 0.041 + flare * 0.22
    flame[0].scale.y = 1.114 + 0.098 * breath + flare * 0.19
    flame[1].scale.y = 0.883 + 0.105 * Math.cos(t * 9.65) + flare * 0.264
    flame[1].rotation.z = 0.041 * Math.cos(t * 5.51)
    sparks.visible = progress > 0
    if (sparks.visible) {
      sparks.position.y = 0.477 + progress * 0.573
      sparks.material.opacity = flare
      sparks.scale.x = 1 + progress * 0.374
    }
  }
}

export function festival(scene) {
  swags(scene)
  const lights = tree(scene)
  const fire = fireplace(scene)
  return (time, progress) => {
    lights(time, progress('tree', 1.51))
    fire(time, progress('fireplace', 1.06))
  }
}
