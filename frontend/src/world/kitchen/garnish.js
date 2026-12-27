import { MathUtils } from 'three'
import { model } from '../lifeShapes.js'
import { group, cylinder, ring, oval, tau } from '../shapes.js'
import { trim, plush, sample } from '../tailoring.js'
import { ingredients } from './utensils.js'

const { sin, cos } = Math

// 在调味碟、自己的餐碗和顾客的餐碗里沿用同一组局部坐标与模型。
function sprig(parent, item) {
  return model(parent, 'serve', 0, 0, 0, (p) => {
    if (item === 'carrot') {
      cylinder(p, 0xeb6506, 0, 0, 0, 0.029, 0.028, 0.009, 28)
      ring(p, 0xff8c0d, 0, 0.004, 0, 0.026, 0.003)
      oval(p, 0xffac30, 0, 0.005, 0, 0.017, 0.003, 0.016)
      for (let i = 0; i < 7; i++) {
        const a = (i * tau) / 7
        oval(p, 0xffca4d, 0.016 * sin(a), 0.0058, 0.016 * cos(a), 0.002, 0.001, 0.005).rotation.y = a
      }
    } else if (item === 'cream') {
      trim(
        p,
        0xfff6d6,
        0.006,
        sample(41, (u) => {
          const r = 0.026 * (1 - u),
            a = u * tau * 2.2
          return [r * cos(a), u * 0.016, r * sin(a)]
        })
      )
    } else if (item === 'seed') {
      for (let i = -1; i <= 1; i++) {
        const seed = group(p, i * 0.011, 0, 0.006 * i, -0.63 + 0.36 * i)
        oval(seed, 0x68822c, 0, 0, 0, 0.007, 0.004, 0.016)
        oval(seed, 0x9ba741, 0, 0.003, 0, 0.004, 0.002, 0.013)
      }
    } else {
      const basil = item === 'basil'
      for (let i = 0; i < 3; i++) {
        const leaf = group(p, 0, 0.002 * i, 0, i * 2.1 + 0.13)
        leaf.rotation.x = -0.23
        plush(
          leaf,
          i === 1 ? 0x498c26 : basil ? 0x288639 : 0x73b133,
          0,
          0,
          0.014,
          basil ? 0.012 : 0.009,
          0.004,
          0.018
        )
        if (!basil) for (const s of [-1, 1]) oval(leaf, 0x6ea127, s * 0.008, 0, 0.018, 0.006, 0.003, 0.008)
        oval(leaf, 0xb3d475, 0, 0.004, 0.014, 0.001, 0.001, 0.013)
      }
    }
  })
}

export function garnishSet(bowl) {
  const root = group(bowl, 0, 0, 0)
  root.name = 'cook:plating'
  const shapes = new Map()
  const ornaments = []
  // 每种小料仅第一次出现时建模。重复使用时共享同一碗内的几何体。
  return (items, soup) => {
    const n = items?.length || 0
    root.visible = n > 0 && soup.visible
    if (!root.visible) return
    root.position.y = soup.position.y + 0.012
    root.scale.setScalar(soup.scale.x)
    for (const child of ornaments) child.visible = false
    for (let i = 0; i < n; i++) {
      const { item, x, y, angle } = items[i]
      let prototype = shapes.get(item)
      if (!prototype) {
        prototype = sprig(root, item)
        prototype.raycast = () => {}
        prototype.visible = false
        shapes.set(item, prototype)
      }
      const piece = (ornaments[i] ??= prototype.clone())
      if (!piece.parent) {
        root.add(piece)
        piece.raycast = () => {}
      }
      piece.visible = true
      piece.name = 'garnish:' + item
      piece.geometry = prototype.geometry
      piece.material = prototype.material
      piece.position.set((x - 0.5) * 0.249, 0.0018 * i, (y - 0.5) * 0.249)
      piece.rotation.y = angle || 0
    }
  }
}

export function condimentTray(parent) {
  const palette = group(parent, 0, 0, 0)
  const pieces = ingredients.map(([item, x, z]) => {
    const saucer = model(palette, 'serve', x, 0.693, z, (p) => {
      cylinder(p, 0xffe2a6, 0, 0.008, 0, 0.058, 0.037, 0.016, 32)
      cylinder(p, 0xffedcf, 0, 0.015, 0, 0.058, 0.054, 0.009, 32)
      ring(p, 0xfbf1de, 0, 0.022, 0, 0.056, 0.005)
      ring(p, 0x478575, 0, 0.018, 0, 0.059, 0.0019)
    })
    saucer.name = 'seasoning:' + item
    const piece = sprig(palette, item)
    piece.name = 'pick:' + item
    return { piece, item, x, z }
  })
  return (t, work) => {
    const amount = MathUtils.smoothstep(t, 28.07, 28.49) * (1 - MathUtils.smoothstep(t, 30.45, 30.85))
    palette.visible = amount > 0
    if (!palette.visible) return
    palette.position.y = -(1 - amount) * 0.127
    for (const { piece, item, x, z } of pieces) {
      const held = work.picked?.item === item ? work.picked : null
      if (held) piece.position.set(held.x, 0.845, held.z)
      else piece.position.set(x, 0.721, z)
      piece.rotation.y = held?.angle || 0
      piece.scale.setScalar(held ? 1.18 : 1.26)
    }
  }
}
