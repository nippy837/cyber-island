import * as T from 'three'
import { batch, cylinder, group, oval, randomSequence, tau } from './shapes.js'
import { bead, fabric, trim } from './tailoring.js'
import { board, bead as grain } from './miniature.js'

const { sin, cos, PI } = Math
const colors = [0x4d9c42, 0x8dca35, 0x67ae38]

// 叶面从茎端伸出，有叶脊和微微上卷的边缘。几何和渐变与花盆一起合并。
export function leaves(root, x, y, z, length, n = 5, width = 0.37, rise = 1) {
  const stem = group(root, x, y, z)
  const detailed = length > 0.1
  for (let i = 0; i < n; i++) {
    const leaf = group(stem, 0, 0, 0, (i * tau) / n + 0.22)
    const tall = rise * (0.76 + 0.14 * sin(i * 8))
    // 主脉两侧密布两条顶点线，侧脉沿叶片向前弯曲。细小的幼芽只需要基本轮廓。
    fabric(
      leaf,
      colors[i % 3],
      detailed ? 6 : 4,
      detailed ? 8 : 4,
      (u, v) => {
        const side = 1 - u * 2
        const s = detailed ? Math.sign(side) * side * side : side
        const edge = 0.028 + Math.pow(sin(PI * v), 0.78) * (1.06 + 0.09 * cos(v * 8 * PI))
        const fold = 0.1 * Math.abs(s) + (u === 0.5 ? 0.025 : 0)
        return [
          length * (s * edge * width + 0.061 * v * sin(6 * v + i)),
          length * (tall * v + 0.36 * sin(PI * v * 0.93) + fold * edge),
          length * (0.55 * v + 0.56 * v * v + 0.108 * edge * Math.abs(s)),
        ]
      },
      (c, u, v) => {
        const veins = u === 0.5 ? 1.58 : detailed && Math.abs(u - 0.5) < 0.4 && v % 0.25 === 0 ? 1.18 : 0.9
        return c.setScalar(veins * (0.47 + 0.81 * v))
      }
    )
  }
  return stem
}

function petals(head, sunflower) {
  const count = sunflower ? 20 : 14
  for (let i = 0; i < count; i++) {
    const petal = group(head, 0, 0, 0)
    petal.rotation.z = (tau * i) / count
    const length = (sunflower ? 0.22 : 0.208) + 0.009 * Math.cos(i * 7) - (i % 2 ? 0.017 : 0)
    const width = sunflower ? 0.049 : 0.057
    const tint = sunflower ? (i % 2 ? 0xffba18 : 0xffcc10) : i % 2 ? 0xfffce4 : 0xfff9fa
    fabric(
      petal,
      tint,
      4,
      8,
      (u, v) => {
        const side = u * 2 - 1
        const span = Math.pow(Math.max(0.004, sin(PI * v)), sunflower ? 0.86 : 0.54)
        return [
          side * width * span * (0.81 + 0.34 * v),
          0.071 + length * v,
          0.021 * sin(PI * v * 1.9) +
            (i % 2 ? -0.023 : 0.011) +
            0.016 * side * side +
            0.029 * v * v +
            0.009 * sin(3 * i) * v,
        ]
      },
      (c, u, v) => c.setRGB(1, 0.64 + 0.43 * v, 0.58 + 0.48 * v).multiplyScalar(u === 0.5 ? 0.91 : 1)
    )
  }
  const radius = sunflower ? 0.132 : 0.094
  oval(head, sunflower ? 0x843922 : 0xf4a81b, 0, 0, 0.023, radius, radius, 0.064)
  const seeds = sunflower ? 46 : 22
  for (let i = 0; i < seeds; i++) {
    const a = i * 2.39996
    const k = Math.sqrt((i + 0.5) / seeds) * 0.93
    const r = k * radius
    const col = sunflower ? (k > 0.8 ? 0xc77223 : i % 3 ? 0xb45627 : 0x702f24) : i % 2 ? 0xffce31 : 0xffea70
    const tip = grain(
      head,
      col,
      r * cos(a),
      r * sin(a),
      0.023 + 0.064 * Math.sqrt(1 - k * k),
      0.012,
      0.014,
      0.012
    )
    tip.rotation.z = a
  }
}

function tulip(head) {
  const pink = new T.Color(0xff1f60),
    edge = new T.Color(0xffacc3)
  for (let i = 0; i < 6; i++) {
    const petal = group(head, 0, 0, 0, (i * tau) / 6)
    fabric(
      petal,
      0xffffff,
      8,
      10,
      (u, v) => {
        const t = (u - 0.5) * 1.72
        const r =
          0.029 +
          0.113 * sin(v * PI * 0.83) +
          0.061 * v +
          (i % 2 ? -0.021 : 0.008) +
          0.018 * v ** 5 * cos(t * 2.5)
        return [r * sin(t), 0.32 * v - 0.12 - 0.099 * t * t * v * v + 0.018 * cos(i * 2) * v, r * cos(t)]
      },
      (c, u, v) =>
        c
          .copy(pink)
          .lerp(edge, v ** 4 * 0.76)
          .multiplyScalar(0.69 + 0.38 * v + 0.054 * cos(8 * PI * u) + (u === 0 || u === 1 ? 0.17 : 0))
    )
  }
  for (let i = 0; i < 5; i++) {
    const x = 0.035 * sin((tau * i) / 5),
      z = 0.035 * cos((tau * i) / 5)
    cylinder(head, 0xfac94e, x, 0.025, z, 0.006, 0.007, 0.2, 6)
    bead(head, 0xec943a, x, 0.13, z, 0.012, 0.023, 0.012)
  }
}

export function flower(plant, kind, stage) {
  const sunflower = kind === 'sunflower'
  const h = sunflower ? 0.7 : 0.5
  const tilt = sunflower ? 0.025 : -0.018
  trim(plant, 0x488947, 0.022, [
    [0, 0.017, 0],
    [tilt, h * 0.45, 0.03],
    [0, h, 0],
  ])
  if (stage === 1) {
    leaves(plant, tilt, 0.087, 0.02, 0.192, 5, 0.42, 1.12)
    leaves(plant, 0, h * 0.62, 0.02, 0.115, 3, 0.36, 1.06)
    bead(plant, 0x91b930, 0, h, 0, 0.039, 0.07, 0.035)
    return
  }
  if (stage === 2) {
    leaves(plant, tilt, 0.15, 0.02, 0.2, 5, 0.45, 0.84)
    leaves(plant, 0, h - 0.071, 0, 0.106, 3, 0.34, 0.58)
    const bud = group(plant, 0, h + 0.068, 0)
    for (let j = 0; j < 6; j++) {
      const layer = group(bud, 0, 0, 0, (j * tau) / 6)
      oval(
        layer,
        kind === 'tulip' ? 0xff5a70 : sunflower ? 0xffcb35 : 0xfffee8,
        0,
        0,
        0.049,
        0.045,
        0.117,
        0.035
      ).rotation.x = -0.24
    }
    return
  }
  if (kind === 'tulip') {
    leaves(plant, 0, 0.015, 0, 0.19, 4, 0.32, 1.73)
    tulip(group(plant, 0, h, 0))
  } else {
    leaves(plant, tilt, 0.1, 0.02, 0.21, 3, 0.44, 0.64)
    leaves(plant, tilt, 0.22, 0.02, 0.173, 2, 0.4, 0.66).rotation.y = 1.29
    const head = group(plant, 0, h, 0)
    head.rotation.x = -0.68
    petals(head, sunflower)
  }
}

// 松土、碎陶粒和角钉只作为原地块的一部分，不会抢走花朵或蔬菜的点击。
export function soil(root, width, depth, y, seed) {
  const rand = randomSequence(seed)
  const halfX = width / 2 + 0.018
  const halfZ = depth / 2 + 0.028
  const height = (u, v) => {
    const r = (u - 0.5) ** 2 + (v - 0.5) ** 2
    const line = sin(14 * u + 0.7 * sin(9 * v)) * 0.0028 + cos(v * 22 + u * 3) * 0.004
    return 0.011 + 0.016 * r + line
  }
  // 土面围住根部，起伏沿松土痕走向。固定种子保证相册与实际地块一致。
  fabric(
    root,
    0x81452b,
    16,
    14,
    (u, v) => {
      const edge = u === 0 || v === 0 || u === 1 || v === 1
      const top = edge ? -0.001 : height(u, v) + 0.006 * (rand() - 0.5)
      return [(1 - 2 * u) * halfX, y + top, (2 * v - 1) * halfZ]
    },
    (c, u, v) => {
      const border = Math.min(u, v, 1 - u, 1 - v) * 8
      return c.setScalar((0.74 + 0.29 * rand()) * Math.min(1, 0.53 + border))
    }
  )
  for (let i = 0; i < 51; i++) {
    const u = 0.051 + rand() * 0.898,
      v = 0.055 + rand() * 0.89
    const x = (1 - 2 * u) * halfX,
      z = (2 * v - 1) * halfZ
    const size = 0.003 + rand() ** 3 * 0.018
    grain(
      root,
      [0x522c22, 0x976141, 0xb77b49, 0x663122, 0x966044][i % 5],
      x,
      y + height(u, v),
      z,
      size * 1.2,
      size * 0.74,
      size
    ).rotation.y = rand() * tau
  }
  for (const side of [-1, 1]) {
    const z = side * (depth / 2 + 0.068)
    for (const dir of [-1, 1]) {
      const x = dir * halfX
      board(root, 0x8a4e2f, x, y - 0.018, z, 0.058, 0.074, 0.051)
      cylinder(root, 0xd7bc84, x, y + 0.023, z, 0.012, 0.012, 0.01, 7)
    }
  }
}

// 一次场景中，相同品种和阶段只构建一次网格。各地块独立摇摆，复用 GPU 几何与材质。
export function createNursery(build) {
  const cache = new Map()
  const star = new T.Mesh(
    new T.OctahedronGeometry(1),
    new T.MeshLambertMaterial({ color: 0xffeb76, emissive: 0xffbb45 })
  )
  return function plantAt(parent, point, tag) {
    const [x, y, z] = point
    const plants = new Map()
    const height = y + (tag.startsWith('flower') ? 0.89 : 0.548)
    let glint,
      ready = false
    const phase = x * 7.9 + parent.id * 2.39996
    let visible,
      scale = 1
    return {
      sync(plot, now, seeds, markReady = false) {
        const left = (plot?.readyAt ?? 0) - now
        const duration = (plot?.starterSeconds ?? seeds?.[plot?.kind]?.seconds ?? 180) * 1000
        const progress = T.MathUtils.clamp(1 - left / duration, 0, 1)
        const stage = progress < 0.16 ? 0 : progress < 0.44 ? 1 : progress < 0.76 ? 2 : 3
        const key = stage === 0 ? 'sprout' : plot?.kind + ':' + stage
        let next = null
        if (plot && seeds?.[plot.kind]) {
          if (!plants.has(key)) {
            if (!cache.has(key)) {
              const root = new T.Group()
              if (stage === 0) {
                leaves(root, 0, 0, 0, 0.091, 3, 0.37, 1.34)
                bead(root, 0xb1da40, 0.007, 0.072, 0.011, 0.019, 0.047, 0.015)
              } else build(root, plot.kind, stage)
              cache.set(key, batch(root))
            }
            const obj = cache.get(key).clone()
            parent.add(obj)
            obj.position.set(x, y, z)
            obj.userData.part = tag
            plants.set(key, obj)
          }
          next = plants.get(key)
        }
        const target = stage === 0 ? 0.51 + progress * 3.9 : 0.47 + progress * 0.53
        const show = !!next && markReady && left <= 0
        const changed = next !== visible || show !== ready || (next && Math.abs(scale - target) > 0.001)
        ready = show
        if (show && !glint) {
          glint = star.clone()
          glint.scale.set(0.057, 0.096, 0.057)
          glint.position.set(x + 0.222, height, z + 0.04)
          glint.userData.part = tag
          parent.add(glint)
        }
        if (next !== visible) {
          if (visible) visible.visible = false
          if (next) {
            next.visible = true
            next.scale.setScalar(visible || (plot?.starterSeconds && left > 0) ? target * 0.79 : target)
          }
          visible = next
        }
        scale = target
        return changed
      },
      tick(time, dt, still, carrying = false) {
        if (glint) {
          glint.visible = ready && !carrying
          glint.position.y = height + 0.04 * sin(time * 3 + phase)
          glint.rotation.y = time * 1.4
        }
        if (!visible) return
        if (visible.scale.x !== scale) {
          const snap = still || Math.abs(visible.scale.x - scale) < 0.0004
          visible.scale.setScalar(snap ? scale : T.MathUtils.damp(visible.scale.x, scale, 10, dt))
        }
        visible.rotation.z = still ? 0 : 0.036 * sin(2.14 * time + phase) + 0.012 * sin(4.33 * time + phase)
        visible.rotation.x = still ? 0 : 0.021 * sin(1.74 * time - phase)
      },
    }
  }
}
