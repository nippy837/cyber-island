import * as T from 'three'
import { model } from '../lifeShapes.js'
import { randomSequence, tau, partGroup, ring } from '../shapes.js'
import { plush, trim } from '../tailoring.js'
import { produceSize, cutSlice, sliceGeometry, support } from './produceShape.js'

export { produceSize, skinPoint } from './produceShape.js'

const { sin, cos, atan2, hypot } = Math
const { smoothstep: step } = T.MathUtils
const resolution = 192
const swatches = new Map()

// 只有三种基础材质。果皮沿食材的长轴展开，切面使用另一半纹理空间。
// 放射纹、维管束、种子与果瓤在 CPU 上一次性生成，旋转时由切面和灯光决定高光。
function pigments(recipe) {
  if (recipe !== 'tomatoSoup' && recipe !== 'pumpkinSoup') recipe = 'carrotSoup'
  if (swatches.has(recipe)) return swatches.get(recipe)
  const data = new Uint8ClampedArray(resolution * resolution * 8)
  const random = randomSequence(325)
  const pumpkin = recipe === 'pumpkinSoup',
    carrot = recipe === 'carrotSoup'
  function paint(x, y, r, g, b, k = 1) {
    const i = 4 * (y * resolution + x)
    data[i] = r * k
    data[i + 1] = g * k
    data[i + 2] = b * k
    data[i + 3] = 255
  }
  for (let j = 0; j < resolution; j++) {
    for (let i = 0; i < resolution; i++) {
      const u = (i + 0.5) / resolution,
        v = (j + 0.5) / resolution
      const a = tau * v
      const grain = (random() - 0.5) * 0.059
      if (carrot) {
        const folds = (0.5 + 0.5 * cos(83 * u + 0.9 * sin(32 * u + 2 * a) + 0.33 * cos(5 * a))) ** 10
        const nick = folds * (0.38 + 0.55 * cos(4 * a + 21 * u))
        paint(i, j, 244, 103 + 13 * sin(4 * a + u), 19, 0.983 - 0.24 * nick + grain)
      } else if (pumpkin) {
        const fleck = sin(79 * u + 1.8 * sin(4 * a + u)) + sin(41 * u + 9 * sin(a)) + sin(u * 17 + a * 2)
        paint(
          i,
          j,
          62 + 18 * fleck,
          111 + 15 * fleck,
          45 - 6 * fleck,
          0.98 + grain + (random() > 0.972 ? 0.38 : 0)
        )
      } else {
        const haze = 0.5 + 0.5 * cos(5 * a + u * 7)
        paint(i, j, 232, 35 + 19 * haze, 17 + 6 * haze, 1 + grain * 0.5)
      }
      const x = (u - 0.5) / 0.486,
        y = (v - 0.5) / 0.486
      const r = hypot(x, y),
        angle = atan2(y, x)
      const fibre = sin(angle * 47 + sin(9 * r)) + cos(81 * angle + r * 5)
      const cy = j + resolution
      const light = 1 + grain + 0.018 * fibre
      if (carrot) {
        const d = r + 0.018 * sin(angle * 7) + 0.011 * fibre
        const core = step(d, 0.435, 0.469)
        const ring = 1 - step(Math.abs(d - 0.46), 0.004, 0.053)
        const peel = step(r, 0.913, 0.955)
        paint(
          i,
          cy,
          251,
          117 + 32 * core + 44 * ring - 61 * peel,
          23 + 14 * core + 32 * ring - 11 * peel,
          light
        )
      } else if (pumpkin) {
        const cavity = 1 - step(r + 0.018 * fibre, 0.44, 0.52)
        const rind = step(r, 0.878, 0.948)
        paint(i, cy, 255 - 205 * rind, 189 - 57 * cavity - 68 * rind, 43 + 17 * rind, light)
      } else {
        const locule = r * (0.87 + 0.59 * cos(3 * angle)) ** 2
        const gel = step(r, 0.24, 0.44) * (1 - step(r, 0.68, 0.754)) * (1 - step(locule, 0.66, 1.05))
        const pith = 1 - step(r - 0.163 * cos(3 * angle), 0.126, 0.34)
        const skin = step(r, 0.91, 0.958)
        paint(
          i,
          cy,
          255 - 42 * gel - 33 * skin,
          88 + 60 * pith - 57 * gel - 58 * skin,
          59 + 27 * pith - 43 * gel - 39 * skin,
          light
        )
      }
    }
  }
  // 豆形籽旁留一圈较暗的胶质，番茄籽沿三个瓤室排布。
  if (!carrot)
    for (let j = 0; j < (pumpkin ? 8 : 15); j++) {
      const a = pumpkin ? (j * tau) / 8 : ((Math.floor(j / 5) + 0.5) * tau) / 3 + ((j % 5) - 2) * 0.257
      const radius = (pumpkin ? 0.292 : 0.55) + 0.106 * (random() - 0.5)
      const x0 = resolution * (0.5 + 0.486 * radius * cos(a)),
        y0 = resolution * (1.5 + 0.486 * radius * sin(a))
      const tilt = a - 0.27 + random() * 0.54
      for (let j = Math.floor(y0) - 13; j <= y0 + 13; j++)
        for (let i = Math.floor(x0) - 13; i <= x0 + 13; i++) {
          const x = i - x0,
            y = j - y0
          const d = (x * cos(tilt) + y * sin(tilt)) / (pumpkin ? 10 : 5.9)
          const s = (-x * sin(tilt) + y * cos(tilt)) / (pumpkin ? 5.7 : 3.1)
          const r = d * d + s * s * (1 + 0.38 * d)
          if (r < 1.3)
            paint(
              i,
              j,
              255,
              pumpkin ? 228 : 182,
              pumpkin ? 146 : 75,
              1.05 - 0.155 * s - 0.277 * step(r, 0.66, 1.12)
            )
        }
    }
  const rgb = new Uint8Array(data.buffer)
  swatches.set(recipe, rgb)
  return rgb
}

function carrotLeaf(p) {
  for (let i = 0; i < 7; i++) {
    const y = 0.086 * cos(i * 4.33),
      z = 0.084 * sin(i * 4.33)
    trim(p, 0x84af20, 0.0046, [
      [0.018, 0, 0],
      [-0.051, 0.33 * y, 0.33 * z],
      [-0.094, y, z],
    ])
    const leaf = plush(
      p,
      i % 2 ? 0x579526 : 0x8eb72c,
      -0.103,
      y,
      z,
      0.057 + 0.015 * sin(i * 5.7),
      0.021,
      0.01
    )
    leaf.rotation.set(i * 0.91, z * 5, -y * 6, 'YZX')
  }
}
function stem(p) {
  trim(p, 0x51762b, 0.008, [
    [0, -0.024, 0],
    [0, 0.011, 0],
    [0.012, 0.037, -0.006],
  ])
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5
    const leaf = plush(
      p,
      i % 2 ? 0x79972b : 0x56822d,
      0.034 * cos(a),
      -0.002,
      0.034 * sin(a),
      0.037,
      0.006,
      0.013
    )
    leaf.rotation.set(0, -a, -0.05, 'YXZ')
  }
}

function skinTexture(data = null) {
  const map = new T.DataTexture(data, resolution, resolution * 2)
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 2
  map.colorSpace = T.SRGBColorSpace
  if (data) map.needsUpdate = true
  return map
}

// 出餐柜的小案板是独立的陈设，和本锅实际食材共用同一套表皮与切面建模。
export function servingCarrot(root) {
  const board = partGroup(root, 'serve')
  board.name = 'cook:serving-board'
  const map = skinTexture(pigments('carrotSoup'))
  const skin = new T.MeshPhongMaterial({ map, vertexColors: true, shininess: 48, specular: 0x4f331f })
  const slices = []
  function add(lo, hi, x, z, scale, pitch, yaw, roll) {
    const item = new T.Mesh(cutSlice(sliceGeometry(), 'carrotSoup', lo, hi), skin)
    board.add(item)
    item.castShadow = item.receiveShadow = true
    item.userData.part = 'serve'
    item.rotation.set(pitch, yaw, roll, 'YXZ')
    item.scale.setScalar(scale)
    item.position.set(x, 0.715 + scale * support(item.geometry, item.quaternion, 0, -1, 0), z)
    slices.push({ item, to: item.position })
    return item
  }
  const carrot = add(0, 1, 1.442, 0.926, 0.695, 0, Math.PI - 0.177, 0)
  const tip = model(carrot, 'serve', -0.223, 0.018, 0, carrotLeaf)
  tip.scale.set(1.19, 0.56, 0.91)
  add(0.33, 0.397, 1.274, 1.035, 0.94, 0.318, -0.56, 1.22)
  add(0.23, 0.295, 1.372, 1.022, 0.88, 0.34, -0.24, 1.055)
  add(0.14, 0.203, 1.452, 1.02, 0.876, 0.373, -0.13, 1.067)
  model(board, 'serve', 1.194, 0.72, 0.93, (p) => {
    const random = randomSequence(212)
    for (let i = 0; i < 17; i++) {
      const x = (random() - 0.5) * 0.137,
        z = (random() - 0.5) * 0.126
      if (i % 3 === 0) ring(p, 0x9fbb4a, x, 0.001, z, 0.009, 0.0038)
      else {
        const leaf = plush(
          p,
          i % 2 ? 0x4b862b : 0x6ca228,
          x,
          0.002,
          z,
          0.015 * random() + 0.008,
          0.0055,
          0.009
        )
        leaf.rotation.set(0.26, random() * tau, random() * 0.38)
      }
    }
  })
  return slices
}

export function createProduce(root, food) {
  const tip = model(food, 'board', -0.223, 0, 0, carrotLeaf)
  const crown = model(food, 'board', 0, 0.102, 0, stem)
  const map = skinTexture()
  const surface = new T.MeshPhongMaterial({ map, vertexColors: true, specular: 0x593020, shininess: 40 })
  const chunks = Array.from({ length: 9 }, (_, i) => {
    const mesh = new T.Mesh(sliceGeometry(), surface)
    root.add(mesh)
    mesh.name = 'produce:' + i
    mesh.userData.part = 'board'
    mesh.castShadow = mesh.receiveShadow = true
    mesh.visible = false
    return mesh
  })
  let current
  function change(recipe) {
    if (current === recipe) return
    current = recipe
    map.image.data = pigments(recipe)
    map.needsUpdate = true
    crown.position.y = recipe === 'pumpkinSoup' ? 0.094 : 0.101
    crown.scale.setScalar(recipe === 'pumpkinSoup' ? 1.33 : 1)
    surface.shininess = recipe === 'tomatoSoup' ? 65 : 48
  }
  function cut(index, recipe, lo, hi) {
    const item = chunks[index]
    if (item.userData.from !== lo || item.userData.to !== hi || item.userData.recipe !== recipe) {
      cutSlice(item.geometry, recipe, lo, hi)
      Object.assign(item.userData, {
        from: lo,
        to: hi,
        recipe,
        thickness: (hi - lo) * produceSize(recipe).length,
      })
    }
    return item
  }
  function leaves(t, recipe, wet) {
    const amount = 1 - step(t, 6.91, 7.43)
    tip.visible = amount > 0 && recipe === 'carrotSoup'
    if (tip.visible) tip.scale.setScalar(amount)
    crown.visible = amount > 0 && recipe !== 'carrotSoup'
    if (crown.visible) crown.scale.setScalar((recipe === 'pumpkinSoup' ? 1.33 : 1) * amount)
    const gloss = (recipe === 'tomatoSoup' ? 0.292 : 0.051) + 0.166 * wet
    surface.specular.setRGB(gloss, gloss * 0.81, gloss * 0.67)
  }
  return { change, cut, leaves, chunks }
}
