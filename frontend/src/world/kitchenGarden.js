import { plantBorder } from './meadow.js'
import { leaves, soil, createNursery } from './botany.js'
import { bead, fabric, trim } from './tailoring.js'
import * as T from 'three'
import { group, cylinder, box, oval, ring, tau } from './shapes.js'
import { model, islet, rod, grassTuft, ivory, sides, oak, cocoa, teal, gold } from './lifeShapes.js'
import { visibleBeds } from '../garden/seeds.js'
import { bead as grain, board } from './miniature.js'

const { PI, cos, sin, pow } = Math

const colors = [0x3e9e4b, 0x8ace3f, 0x72b331]
function garden(p) {
  islet(p, 1.43, 1.17, 0x94d061, false)
  // 短栈桥顺着浅滩接回岛上。围栏和水壶只占边角，菜地始终可点。
  const walk = group(p, 0.93, 0.32, 0.59, 0.93)
  for (let i = 0; i < 6; i++) {
    box(walk, i % 2 ? 0xd89253 : 0xf3b170, 0, i * 0.025, i * 0.155, 0.48, 0.077, 0.147, 0.012)
    for (const s of sides)
      cylinder(walk, cocoa, s * 0.19, 0.041 + i * 0.025, i * 0.155, 0.012, 0.012, 0.009, 6)
  }
  for (const y of [0.44, 0.545]) box(p, 0xf6dbab, 0, y, -0.733, 1.52, 0.066, 0.04)
  for (let i = -3; i <= 3; i++) {
    box(p, ivory, i * 0.237, 0.479, -0.693, 0.095, 0.325, 0.059, 0.012)
    cylinder(p, ivory, i * 0.237, 0.67, -0.693, 0.005, 0.069, 0.061, 4).rotation.y = Math.PI / 4
  }
  const can = group(p, -0.93, 0.33, -0.117, 0.68)
  cylinder(can, teal, 0, 0.113, 0, 0.119, 0.151, 0.216)
  cylinder(can, 0x095b5f, 0, 0.224, 0, 0.087, 0.087, 0.009)
  ring(can, 0x53c9bd, 0, 0.224, 0, 0.108, 0.014)
  ring(can, 0x2ab1ac, 0.12, 0.133, 0, 0.101, 0.021).rotation.x = 0
  rod(can, 0x2eb8ad, [-0.083, 0.069, 0], [-0.304, 0.315, 0], 0.043, 0.025)
  const spout = group(can, -0.305, 0.318, 0)
  spout.rotation.z = 0.73
  cylinder(spout, gold, 0, 0, 0, 0.074, 0.029, 0.074)
  ring(spout, 0xffe399, 0, 0.038, 0, 0.069, 0.006)
  for (let i = 0; i < 16; i++) {
    const r = 0.058 * Math.sqrt((i + 0.5) / 16),
      a = i * 2.4
    bead(spout, 0x835229, r * Math.sin(a), 0.037, r * Math.cos(a), 0.006, 0.002, 0.006)
  }
  const sign = group(p, 0.912, 0.33, -0.21, -0.47)
  box(sign, cocoa, 0, 0.231, 0, 0.055, 0.55, 0.04)
  box(sign, 0xf5be78, 0, 0.463, 0, 0.38, 0.26, 0.054, 0.027)
  box(sign, 0x1a715c, 0, 0.465, 0.03, 0.32, 0.203, 0.026, 0.02)
  for (const side of sides)
    oval(sign, 0xc8f275, side * 0.045, 0.496, 0.05, 0.033, 0.074, 0.014).rotation.z = -side * 0.98
  rod(sign, ivory, [0, 0.394, 0.05], [0, 0.48, 0.05], 0.008)
  for (const [x, z] of [
    [0.8, -0.51],
    [-0.91, -0.48],
    [-0.86, 0.38],
    [0.5, 0.75],
  ]) {
    grassTuft(p, x, z, 0.51)
    for (let i = 0; i < 4; i++)
      oval(p, i % 2 ? 0xff956a : ivory, x + i * 0.04, 0.42 + (i % 2) * 0.045, z + 0.024, 0.036)
  }
}

function raisedBed(p) {
  soil(p, 0.54, 0.39, 0.158, 277)
  board(p, 0x754631, 0, 0.076, 0, 0.709, 0.162, 0.538, 0.016)
  for (const side of sides) {
    const panel = group(p, 0, 0.092, side * 0.276, side < 0 ? PI : 0)
    board(panel, 0xc87a41, 0, -0.036, 0, 0.761, 0.098, 0.052, 0.007)
    board(panel, 0xe5a055, 0, 0.05, 0, 0.761, 0.074, 0.052, 0.007)
    board(p, oak, side * 0.354, 0.09, 0, 0.056, 0.18, 0.514, 0.009)
    for (const x of [-0.314, 0.314]) {
      for (const y of [-0.041, 0.051]) {
        grain(panel, cocoa, x, y, 0.026, 0.013, 0.013, 0.006)
        grain(panel, 0xe3b16c, x, y + 0.001, 0.031, 0.007, 0.007, 0.003)
      }
    }
    for (let j = 0; j < 7; j++) {
      const a = j * 0.018 - 0.059
      fabric(panel, j % 3 ? 0xb76a35 : 0xefab67, 12, 1, (u, v) => {
        const t = (u - 0.5) * 0.57
        const knot = Math.exp(-160 * (t - 0.079) ** 2)
        const w = (0.001 + 0.0013 * cos(j * 6.9)) * sin(PI * u)
        return [t, a + 0.0034 * sin(u * 10 + j) + knot * 0.005 * cos(j * 2) + w * (2 * v - 1), 0.0268]
      })
    }
    grain(panel, 0xb36530, 0.075, 0.047, 0.027, 0.022, 0.005, 0.001)
  }
}

function carrot(p, stage) {
  for (const side of sides) {
    const root = group(p, side * 0.148, 0, side * 0.03)
    root.rotation.z = side * 0.14
    const height = stage < 2 ? 0 : stage === 2 ? 0.102 : 0.206
    if (height) {
      const orange = new T.Color(0xff7816)
      const tip = new T.Color(0xffba59)
      fabric(
        root,
        0xffffff,
        22,
        14,
        (u, v) => {
          const a = u * tau
          const r =
            (0.121 + 0.004 * Math.sin(7 * a + v)) *
            (1 - 0.08 * Math.sin(PI * v)) *
            Math.pow(Math.cos(PI * v * 0.5), 0.58)
          return [r * Math.sin(a), v * height - 0.008, r * Math.cos(a)]
        },
        (c, u, v) =>
          c
            .copy(orange)
            .lerp(tip, v ** 3)
            .multiplyScalar(0.78 + 0.27 * v + Math.sin(61 * v + 3 * u) * 0.055)
      )
      for (let j = 0; j < 7; j++) {
        const y = 0.13 + 0.105 * j
        const a = j * 2.4
        const r = 0.122 * (1 - 0.08 * Math.sin(PI * y)) * Math.pow(Math.cos(PI * y * 0.5), 0.58)
        grain(
          root,
          j % 2 ? 0xcd5413 : 0xffb13a,
          r * Math.sin(a),
          height * y - 0.007,
          r * Math.cos(a),
          0.024 + 0.004 * (j % 3),
          0.004,
          0.003
        ).rotation.y = a
      }
    }
    const top = Math.max(0, height - 0.038)
    for (let i = 0; i < 5; ++i) {
      const leaf = group(root, 0, top, 0, (i * tau) / 5)
      const len = (0.147 + Math.sin(i * 6.7) * 0.027) * (i % 2 ? 0.91 : 1.18)
      trim(leaf, colors[i % 3], 0.009, [
        [0, 0, 0],
        [0, 0.119, 0.029],
        [0, len + 0.077, 0.104],
      ])
      const stalk = leaves(leaf, 0, len + 0.031, 0.072, 0.072, 4, 0.23, 0.61)
      stalk.rotation.x = 0.52
      for (const s of sides) {
        grain(leaf, colors[(i + 1) % 3], s * 0.019, len * 0.94, 0.054, 0.021, 0.051, 0.011).rotation.z =
          -s * 0.56
      }
    }
  }
}

// 横切面随高度收束。果实色泽与高光直接烘焙在表皮曲面上，侧看没有悬空的圆点。
function berry(branch, green) {
  const lower = new T.Color(green ? 0x65a43d : 0xf83829)
  const shoulder = new T.Color(green ? 0xd6df56 : 0xff8433)
  const fruit = group(branch, 0, 0, 0)
  fruit.scale.setScalar(green ? 0.67 : 1)
  const radius = 0.112
  const surface = (a, t) => {
    const r = radius * cos(t) * (1 + 0.021 * cos(5 * a) * sin(t) ** 2)
    const y = 0.098 * sin(t) - 0.019 * Math.max(0, sin(t)) ** 14
    return [r * sin(a), y, r * cos(a)]
  }
  fabric(
    fruit,
    0xffffff,
    18,
    10,
    (u, v) => surface(u * tau, (v - 0.5) * PI),
    (c, u, v) =>
      c
        .copy(lower)
        .lerp(shoulder, v ** 4)
        .multiplyScalar(0.6 + 0.57 * v)
  )
  for (const [angle, height, w, h] of [
    [-0.64, 0.58, 0.086, 0.19],
    [-0.47, 0.77, 0.048, 0.049],
  ]) {
    fabric(fruit, 0xffe3a6, 7, 1, (u, v) => {
      const a = angle + (0.5 - v) * w * 2 * sin(u * PI) ** 0.55 + 0.09 * (u - 0.5)
      const t = height + (u - 0.5) * 2 * h
      return surface(a, t).map((value) => 1.009 * value)
    })
  }
  for (let i = 0; i < 5; i++) {
    const calyx = group(fruit, 0, 0.084, 0, (i * tau) / 5)
    fabric(calyx, colors[i % 3], 2, 4, (u, v) => [
      0.017 * (1 - 2 * u) * sin(PI * v),
      0.006 + 0.008 * sin(PI * v) - 0.018 * v ** 2 + 0.003 * sin(PI * u),
      0.073 * v,
    ])
  }
}

function tomato(p, stage) {
  rod(p, oak, [-0.085, 0, -0.078], [-0.039, 0.58, -0.088], 0.019)
  rod(p, colors[0], [0, 0, 0], [-0.031, 0.44, 0], 0.027, 0.014)
  ring(p, ivory, -0.034, 0.344, -0.041, 0.065, 0.009)
  leaves(p, -0.021, 0.366, 0.009, 0.167).rotation.y = 0.036
  leaves(p, -0.03, 0.12, -0.024, 0.121, 3)
  if (stage === 1) return
  for (const [x, y, z] of [
    [-0.151, 0.29, 0.06],
    [0.141, 0.25, 0.039],
    [-0.018, 0.145, 0.142],
  ]) {
    const top = y + (stage === 2 ? 0.084 : 0.092)
    rod(p, colors[0], [-0.02, 0.401, 0], [x, top + 0.047, z], 0.011)
    rod(p, colors[0], [x, top + 0.05, z], [x, top - 0.015, z], 0.011)
    berry(group(p, x, stage === 2 ? y + 0.026 : y, z), stage === 2)
  }
}

function pumpkin(p, stage) {
  for (const side of sides) leaves(p, side * 0.193, 0.008, -0.061, 0.127)
  trim(p, colors[2], 0.009, [
    [-0.16, 0.014, 0],
    [-0.234, 0.026, 0.058],
    [-0.26, 0.069, 0.125],
    [-0.216, 0.13, 0.113],
    [-0.19, 0.111, 0.092],
    [-0.212, 0.093, 0.083],
  ])
  if (stage === 1) {
    leaves(p, 0, 0.025, 0, 0.157, 3, 0.58, 1.12)
    return
  }
  const g = group(p, 0, 0, 0, 0.18)
  if (stage === 2) g.scale.setScalar(0.81)
  const deep = new T.Color(stage === 2 ? 0x428550 : 0xdf6122)
  const bright = new T.Color(stage === 2 ? 0xb2d457 : 0xffad21)
  // 九瓣相连，蒂头略凹。沟壑收暗，南瓜底部留一圈柔和的土色反光。
  const rib = (u) => (0.5 + 0.5 * cos(9 * u * tau)) ** 0.6
  fabric(
    g,
    0xffffff,
    54,
    14,
    (u, v) => {
      const a = u * tau
      const t = (v - 0.5) * PI
      const r = (0.213 + 0.04 * rib(u)) * pow(Math.max(0, cos(t)), 0.86)
      const y = 0.158 + sin(t) * (0.191 - 0.068 * sin(t) ** 14 + 0.009 * rib(u) * cos(t))
      return [r * sin(a), y, r * cos(a)]
    },
    (c, u, v) =>
      c
        .copy(deep)
        .lerp(bright, 0.24 + 0.73 * rib(u))
        .multiplyScalar(0.58 + 0.57 * v)
  )
  fabric(
    g,
    0x87913a,
    14,
    7,
    (u, v) => {
      const a = tau * u
      const r = (0.024 + 0.061 * (1 - v) ** 5) * (0.94 + 0.11 * cos(7 * a + 2 * v))
      return [r * sin(a) - 0.073 * v * v, 0.277 + 0.15 * v - 0.023 * v * v, 0.023 * v + r * cos(a)]
    },
    (c, u, v) => c.setScalar(0.8 + 0.26 * v + 0.21 * sin(PI * v + u * 7 * tau))
  )
  grain(g, 0xc6b25b, -0.073, 0.403, 0.023, 0.024, 0.015, 0.024)
  const blade = group(g, -0.018, 0.373, 0.006, 0.88)
  fabric(
    blade,
    0x659c30,
    6,
    8,
    (u, v) => {
      const s = 1 - u * 2
      const shape = pow(sin(PI * v), 0.71) * (1.11 + 0.14 * cos(6 * PI * v))
      return [s * 0.074 * shape, 0.037 * shape - 0.049 * v + 0.019 * s * s * shape, 0.195 * v]
    },
    (c, u, v) => c.setScalar((0.77 + 0.44 * v) * (u === 0.5 ? 1.64 : 0.95))
  )
  // 贴近果蒂的弯曲藤须，细节保持在果实占地范围内。
  trim(g, 0x8dbd42, 0.005, [
    [-0.03, 0.377, 0.017],
    [-0.114, 0.38, 0.074],
    [-0.16, 0.352, 0.086],
    [-0.178, 0.36, 0.059],
    [-0.145, 0.37, 0.04],
    [-0.138, 0.365, 0.06],
  ])
}

export function createKitchenGarden(parent) {
  const root = group(parent, -4.72, 0, -3.12, -0.18)
  model(root, 'area:garden', 0, 0, 0, garden).userData.climate = 'garden'
  plantBorder(root)
  const species = { carrot, tomato, pumpkin }
  const plantAt = createNursery((p, kind, stage) => species[kind](p, stage))
  const slots = Array.from({ length: 4 }, (_, i) => {
    const bed = group(root, 0, 0.329, 0)
    bed.name = bed.userData.part = 'bed:' + i
    const planter = model(bed, null, 0, 0, 0, raisedBed)
    planter.userData.climate = 'planter'
    const plant = plantAt(bed, [0, 0.158, 0], bed.name)
    const glint = model(bed, null, 0.222, 0.68, 0.04, (p) => {
      for (const s of sides) {
        cylinder(p, 0xffe963, 0, 0.048 * s, 0, s < 0 ? 0.057 : 0, s < 0 ? 0 : 0.057, 0.096, 4)
      }
    })
    glint.material.emissive.set(0xffbb45)
    glint.castShadow = false
    glint.raycast = () => {}
    return { bed, glint, plant }
  })
  let lastCount, lastTick, previous
  return {
    sync(state, now, seeds) {
      const beds = visibleBeds(state)
      // 旧照片保留菜园有无。新照片始终只按拍摄时刻判断成熟。
      const count = beds.length || (state.life?.areas?.includes('garden') ? 1 : 0)
      const tick = Math.floor(now / 1000)
      if (lastCount === count && lastTick === tick && previous === state) return false
      let changed = lastCount !== count
      previous = state
      lastCount = count
      lastTick = tick
      root.visible = count > 0
      slots.forEach((slot, i) => {
        const { bed, glint } = slot
        bed.visible = i < count
        if (!bed.visible) return
        const single = count === 1 || (count === 3 && i === 2)
        bed.position.x = single ? 0 : i % 2 ? 0.406 : -0.406
        bed.position.z = count <= 2 ? 0.04 : i < 2 ? 0.353 : -0.296
        bed.scale.setScalar(count === 1 ? 1.58 : count === 2 ? 1.06 : 1)
        const plot = beds[i]
        const left = (plot?.readyAt ?? 0) - now
        if (slot.plant.sync(plot, now, seeds)) changed = true
        const ripe = !!plot && left <= 0
        if (glint.visible !== ripe) changed = true
        glint.visible = ripe
      })
      return changed
    },
    tick(time, dt, still) {
      if (!root.visible) return
      slots.forEach(({ bed, glint, plant }, i) => {
        if (!bed.visible) return
        plant.tick(time, dt, still)
        if (!glint.visible) return
        glint.position.y = 0.706 + 0.04 * Math.sin(time * 3 + i)
        glint.rotation.y = time * 1.4
      })
    },
  }
}
