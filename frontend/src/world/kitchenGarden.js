import * as T from 'three'
import { group, cylinder, box, oval, ring, tau } from './shapes.js'
import { model, islet, rod, grassTuft, ivory, sides, oak, cocoa, teal, gold } from './lifeShapes.js'
import { visibleBeds } from '../garden/seeds.js'

const colors = [0x3e9e4b, 0x8ace3f, 0x72b331]
function leaves(p, x, y, z, radius, count = 5) {
  const stem = group(p, x, y, z)
  for (let j = 0; j < count; j++) {
    const branch = group(stem, 0, 0, 0, (j * tau) / count)
    oval(
      branch,
      colors[j % 3],
      0,
      radius * 0.52,
      radius * 0.49,
      radius * 0.42,
      radius * 0.82,
      radius * 0.19,
      true
    ).rotation.x = 0.77
  }
}

function garden(p) {
  islet(p, 1.43, 1.17, 0x9ed75d)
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
  cylinder(can, gold, -0.305, 0.318, 0, 0.074, 0.029, 0.074).rotation.z = 0.73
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
  box(p, 0x754631, 0, 0.076, 0, 0.709, 0.162, 0.538, 0.04)
  for (const side of sides) {
    box(p, 0xd18949, 0, 0.092, side * 0.276, 0.761, 0.174, 0.052, 0.012)
    box(p, oak, side * 0.354, 0.09, 0, 0.056, 0.18, 0.514, 0.011)
    for (const x of [-0.314, 0.314]) oval(p, cocoa, x, 0.126, side * 0.303, 0.017, 0.017, 0.008)
    oval(p, 0x915337, 0.087, 0.138, side * 0.113, 0.125, 0.046, 0.055)
    oval(p, 0x533225, side * 0.16, 0.152, 0, 0.105, 0.019, 0.074)
  }
}

function carrot(p) {
  for (const side of sides) {
    const root = group(p, side * 0.148, 0, side * 0.03)
    root.rotation.z = side * 0.14
    oval(root, 0xff7723, 0, 0.003, 0, 0.126, 0.206, 0.124)
    for (const j of [0, 1]) {
      oval(root, 0xffb339, 0.023 - j * 0.061, 0.076 + j * 0.047, 0.106 - j * 0.014, 0.048, 0.012, 0.01)
    }
    leaves(root, 0, 0.165, 0, 0.143)
  }
}

function tomato(p) {
  rod(p, oak, [-0.085, 0, -0.078], [0.033, 0.58, -0.078], 0.019)
  rod(p, colors[0], [0, 0, 0], [-0.031, 0.44, 0], 0.027, 0.014)
  ring(p, ivory, 0, 0.344, -0.032, 0.065, 0.009)
  leaves(p, 0, 0.366, 0, 0.173)
  for (const [x, y, z] of [
    [-0.151, 0.29, 0.06],
    [0.141, 0.25, 0.039],
    [-0.018, 0.145, 0.142],
  ]) {
    rod(p, colors[0], [-0.02, 0.401, 0], [x, y + 0.067, z], 0.013)
    oval(p, 0xff412a, x, y, z, 0.109, 0.103, 0.108)
    oval(p, 0xffb88b, x - 0.033, y + 0.038, z + 0.094, 0.018)
    leaves(p, x, y + 0.088, z, 0.048)
  }
}

function pumpkin(p) {
  for (const side of sides) leaves(p, side * 0.193, 0.008, -0.061, 0.127)
  for (let j = 0; j < 9; j++) {
    const lobe = group(p, 0, 0.163, 0, (j * tau) / 9)
    oval(lobe, j % 2 ? 0xffac1f : 0xff9415, 0, 0, 0.122, 0.084, 0.179, 0.134)
  }
  rod(p, 0x897427, [0, 0.3, 0], [-0.048, 0.417, 0.014], 0.045, 0.028)
  oval(p, colors[0], 0.08, 0.364, 0.057, 0.121, 0.03, 0.054).rotation.z = 0.29
}

export function createKitchenGarden(parent) {
  const root = group(parent, -4.72, 0, -3.12, -0.18)
  model(root, 'area:garden', 0, 0, 0, garden)
  const templates = { sprout: (p) => leaves(p, 0, 0, 0, 0.121), carrot, tomato, pumpkin }
  const slots = Array.from({ length: 4 }, (_, i) => {
    const bed = group(root, 0, 0.329, 0)
    bed.name = bed.userData.part = 'bed:' + i
    model(bed, null, 0, 0, 0, raisedBed)
    const glint = model(bed, null, 0.222, 0.68, 0.04, (p) => {
      for (const s of sides) {
        cylinder(p, 0xffe963, 0, 0.048 * s, 0, s < 0 ? 0.057 : 0, s < 0 ? 0 : 0.057, 0.096, 4)
      }
    })
    glint.material.emissive.set(0xffbb45)
    glint.castShadow = false
    glint.raycast = () => {}
    return { bed, glint, plants: {}, visible: null, scale: 1 }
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
        const { bed, glint, plants } = slot
        bed.visible = i < count
        if (!bed.visible) return
        const single = count === 1 || (count === 3 && i === 2)
        bed.position.x = single ? 0 : i % 2 ? 0.406 : -0.406
        bed.position.z = count <= 2 ? 0.04 : i < 2 ? 0.353 : -0.296
        bed.scale.setScalar(count === 1 ? 1.58 : count === 2 ? 1.06 : 1)
        const plot = beds[i]
        const left = (plot?.readyAt ?? 0) - now
        const duration = (plot?.starterSeconds ?? seeds?.[plot?.kind]?.seconds ?? 180) * 1000
        const growth = T.MathUtils.clamp(1 - left / duration, 0, 1)
        const kind = plot && (growth < 0.22 ? 'sprout' : plot.kind)
        if (kind && !plants[kind] && templates[kind]) {
          plants[kind] = model(bed, null, 0, 0.158, 0, templates[kind])
        }
        const visible = plants[kind] ?? null
        if (visible !== slot.visible) {
          if (slot.visible) slot.visible.visible = false
          if (visible) {
            visible.visible = true
            // 照片与重进小岛直接恢复比例，只有正在长大的菜会从叶芽舒展开。
            slot.scale = 0
            visible.scale.setScalar(plot?.starterSeconds && left > 0 ? 0.12 : 0.32 + growth * 0.68)
          }
          slot.visible = visible
          changed = true
        }
        if (visible) {
          const scale = kind === 'sprout' ? 0.7 + growth * 1.8 : 0.32 + growth * 0.68
          if (Math.abs(slot.scale - scale) > 0.008 || (growth === 1 && slot.scale !== 1)) {
            slot.scale = scale
            changed = true
          }
        }
        const ripe = !!plot && left <= 0
        if (glint.visible !== ripe) changed = true
        glint.visible = ripe
      })
      return changed
    },
    tick(time, dt, still) {
      if (!root.visible) return
      slots.forEach(({ bed, glint, visible, scale }, i) => {
        if (!bed.visible) return
        if (visible && visible.scale.x !== scale) {
          const snap = still || Math.abs(visible.scale.x - scale) < 0.001
          visible.scale.setScalar(snap ? scale : T.MathUtils.damp(visible.scale.x, scale, 9, dt))
        }
        if (!glint.visible) return
        glint.position.y = 0.706 + 0.04 * Math.sin(time * 3 + i)
        glint.rotation.y = time * 1.4
      })
    },
  }
}
