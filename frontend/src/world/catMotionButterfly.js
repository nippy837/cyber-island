import * as T from 'three'
import { mesh, oval, partGroup } from './shapes.js'
import { model, rod, sides } from './lifeShapes.js'

const fore = [
  [0.004, 0.006],
  [0.023, 0.035],
  [0.061, 0.063],
  [0.1, 0.072],
  [0.108, 0.052],
  [0.1, 0.027],
  [0.086, 0.013],
  [0.073, 0],
  [0.026, -0.01],
]
const hind = [
  [0.005, -0.004],
  [0.05, 0.006],
  [0.078, -0.013],
  [0.075, -0.037],
  [0.061, -0.046],
  [0.055, -0.06],
  [0.04, -0.052],
  [0.026, -0.053],
  [0.012, -0.034],
]
const colors = [
  [0, 0x2353b2],
  [0.33, 0x2688d7],
  [0.66, 0x57e1ef],
  [0.783, 0x68efff],
  [0.893, 0x243a76],
  [1, 0x202e59],
]

// 在闭合的翅缘内逐圈收拢，弯曲翼面本身承载渐变、翅脉和深色镶边。
function lobe(parent, side, outline, cx, cy) {
  const contour = new T.CatmullRomCurve3(
    outline.map(([x, y]) => new T.Vector3(x, y, 0)),
    true,
    'catmullrom',
    0.414
  )
  const points = contour.getPoints(32)
  const n = points.length - 1,
    xyz = [],
    rgb = [],
    triangles = []
  const shade = new T.Color()
  for (const [r, color] of colors) {
    for (let i = 0; i < n; i++) {
      const x = cx + r * (points[i].x - cx)
      const y = cy + r * (points[i].y - cy)
      const index = xyz.length / 3
      xyz.push(side * x, y, 0.004 * (1 - r * r) + 0.041 * x + (cy > 0 ? 0.001 : 0))
      shade.set(color).multiplyScalar(i % 5 === 0 && r < 0.78 ? 0.59 : 1)
      rgb.push(shade.r, shade.g, shade.b)
      if (r === 0) continue
      const next = i === n - 1 ? index + 1 - n : index + 1
      triangles.push(index - n, index, next)
      if (r > 0.33) triangles.push(index - n, next, next - n)
    }
  }
  const wing = new T.BufferGeometry()
  wing.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  wing.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  wing.setIndex(triangles)
  wing.computeVertexNormals()
  mesh(parent, wing, 0xffffff, 0, 0, 0)
}

// 同一种蓝蝶在花丛访客和小猫追逐时共用，沿 +Y 为头，+Z 为背面法线。
export function makeButterfly(parent) {
  const insect = partGroup(parent, 'butterfly')
  model(insect, null, 0, 0, 0, (p) => {
    oval(p, 0x182a51, 0, -0.008, 0, 0.008, 0.038, 0.008)
    oval(p, 0x2e547b, 0, 0.011, 0, 0.011, 0.017, 0.009)
    oval(p, 0x152341, 0, 0.026, 0, 0.009, 0.008, 0.009)
    for (const s of sides) {
      rod(p, 0x24335e, [s * 0.003, 0.023, 0.003], [s * 0.016, 0.047, 0.009], 0.0016, 0.001)
      oval(p, 0xffdc8b, s * 0.016, 0.047, 0.009, 0.003)
    }
  })
  const wings = sides.map((s) =>
    model(insect, null, 0, 0, 0, (p) => {
      lobe(p, s, hind, 0.026, -0.017)
      lobe(p, s, fore, 0.035, 0.02)
      for (const [x, y, r] of [
        [0.091, 0.061, 0.005],
        [0.098, 0.048, 0.004],
        [0.094, 0.035, 0.003],
        [0.058, -0.036, 0.006],
      ]) {
        oval(p, 0xfff7dc, s * x, y, 0.0049, r, r * 0.94, 0.0028)
      }
      oval(p, 0xffbd47, s * 0.058, -0.036, 0.0074, 0.0037, 0.0037, 0.0016)
    })
  )
  insect.traverse((item) => (item.castShadow = false))
  function beat(t) {
    const fold = 0.533 + 0.608 * Math.sin(20.52 * t + 0.66 * Math.sin(2.42 * t))
    wings[0].rotation.y = fold
    wings[1].rotation.y = -fold
  }
  return { insect, beat }
}
