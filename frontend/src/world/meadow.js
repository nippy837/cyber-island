import * as T from 'three'
import { group, partGroup, randomSequence, tau } from './shapes.js'
import { bead, fabric } from './tailoring.js'
import { islands } from './archipelago.js'
import { coast } from './sea.js'
const { sin, cos, abs } = Math

// 随机散布只在建岛时进行。草叶共享索引、着色和风场，每根草由宽根、折面和尖端组成。
export class Field {
  points = []
  shades = []
  indices = []
  normals = []
  sways = []
  vertex(x, y, z, nx, ny, nz, c, shade, sway) {
    this.points.push(x, y, z)
    this.normals.push(nx, ny, nz)
    this.shades.push(
      Math.min(255, c.r * shade * 255),
      Math.min(255, c.g * shade * 255),
      Math.min(255, c.b * shade * 255)
    )
    this.sways.push(Math.round(255 * sway))
  }
  blade(x, y, z, a, w, h, tilt, c, shine) {
    const i = this.points.length / 3
    const dx = cos(a),
      dz = sin(a)
    const lx = dz * tilt,
      lz = -dx * tilt
    this.vertex(x - dx * w, y, z - dz * w, dz * 0.47, 0.77, -dx * 0.47, c, 0.68, 0)
    this.vertex(x + dx * w, y, z + dz * w, dz * 0.47, 0.77, -dx * 0.47, c, 0.76, 0)
    this.vertex(
      x + lx * 0.31 - dx * w * 0.64,
      y + h * 0.63,
      z + lz * 0.31 - dz * w * 0.64,
      dz * 0.39,
      0.86,
      -dx * 0.39,
      c,
      0.93,
      0.19
    )
    this.vertex(
      x + lx * 0.31 + dx * w * 0.64,
      y + h * 0.61,
      z + lz * 0.31 + dz * w * 0.64,
      dz * 0.44,
      0.86,
      -dx * 0.44,
      c,
      0.95,
      0.25
    )
    this.vertex(x + lx, y + h, z + lz, dz * 0.21, 0.95, -dx * 0.21, c, shine, 0.64)
    this.indices.push(i, i + 2, i + 1, i + 2, i + 3, i + 1, i + 2, i + 4, i + 3)
  }
  petal(x, y, z, a, w, l, h, c, light, sway) {
    const i = this.points.length / 3
    const dx = sin(a),
      dz = cos(a)
    this.vertex(x, y, z, 0, 1, 0, c, light, sway)
    this.vertex(
      x + dx * l * 0.48 - dz * w,
      y + h * 0.74,
      z + dz * l * 0.48 + dx * w,
      -dz * 0.39,
      0.84,
      dx * 0.39,
      c,
      0.84,
      sway
    )
    this.vertex(
      x + dx * l * 0.48 + dz * w,
      y + h * 0.8,
      z + dz * l * 0.48 - dx * w,
      dz * 0.24,
      0.89,
      -dx * 0.24,
      c,
      1,
      sway
    )
    this.vertex(
      x + dx * l * 0.79 - dz * w * 0.73,
      y + h,
      z + dz * l * 0.79 + dx * w * 0.73,
      -dz * 0.37,
      0.9,
      dx * 0.37,
      c,
      1.13,
      sway
    )
    this.vertex(
      x + dx * l * 0.79 + dz * w * 0.81,
      y + h,
      z + dz * l * 0.79 - dx * w * 0.81,
      dz * 0.27,
      0.88,
      -dx * 0.27,
      c,
      1.14,
      sway
    )
    this.vertex(x + dx * l, y + h * 0.85, z + dz * l, dx * 0.28, 0.94, dz * 0.28, c, 1.17, sway)
    this.indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2, i + 2, i + 3, i + 4, i + 3, i + 5, i + 4)
  }
  bake(parent) {
    if (!this.indices.length) return
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    geometry.setAttribute('color', new T.Uint8BufferAttribute(this.shades, 3, true))
    geometry.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute('sway', new T.Uint8BufferAttribute(this.sways, 1, true))
    geometry.setIndex(this.indices)
    const plant = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
    plant.userData.climate = 'meadow'
    plant.receiveShadow = true
    // 不挡住地块、任务和放置手势，阴影贴服在土壤上。
    plant.raycast = () => {}
    parent.add(plant)
    return plant
  }
}

const greens = [0x74bf40, 0x93ce43, 0xb2d951, 0x82ba36, 0x8dd25e, 0x6dba43].map((c) => new T.Color(c))
const clover = [0x5bb234, 0x48a34a, 0x5ba546, 0x9acb3f].map((c) => new T.Color(c))
const petals = [0xfffae8, 0xffcc28, 0xff806b, 0xfffbfb, 0xffa577].map((c) => new T.Color(c))
const warm = new T.Color(0xffbb12)
const stems = new T.Color(0x55962b)
const y = 0.617

export function blossom(field, x, base, z, size, n, tint) {
  const h = base + size * 1.97
  field.blade(x, base, z, 1.6, 0.009, size * 2, 0, stems, 1.04)
  field.blade(x, base, z, 0.1, 0.009, size * 2, 0, stems, 1.04)
  for (let k = 0; k < 5; k++)
    field.petal(
      x,
      base + 0.003,
      z,
      (k * tau) / 5,
      0.33 * size,
      0.94 * size,
      size * (k % 2 ? 0.69 : 0.95),
      greens[k],
      0.45,
      0.17
    )
  for (let k = 0; k < n; k++) {
    const a = (k * tau) / n
    field.petal(
      x,
      h,
      z,
      a,
      0.31 * size,
      size * (1 + 0.05 * sin(k * 5)),
      size * (0.22 + 0.27 * sin(a)),
      tint,
      0.82,
      0.63
    )
  }
  for (let k = 0; k < 5; k++)
    field.petal(
      x,
      h + size * 0.315,
      z,
      (k * tau) / 5,
      size * 0.23,
      size * 0.424,
      -0.21 * size,
      warm,
      1.1,
      0.63
    )
}
export function tuft(field, rand, x, h, z, base) {
  const lean = 0.26 * sin(x * 4 - z * 6)
  for (let n = 0; n < 4; n++) {
    const a = (n * tau) / 4 + rand() * 1.3 + lean
    const height = h * (0.5 + rand() * 0.76)
    field.blade(
      x + rand() * 0.023,
      base,
      z + rand() * 0.025,
      a,
      0.0033 + rand() * 0.0045,
      height,
      height * (0.25 + rand() * 0.65),
      greens[Math.floor(rand() * greens.length)],
      1.03 + rand() * 0.49
    )
  }
}

// 近处能辨认的三叶草与成簇的小雏菊，保留玩家走的小径、岛屿边缘和木箱边的留白。
export function plantMeadow(parent) {
  const field = new Field()
  const rand = randomSequence(1138)
  const { gx, gz, offset } = islands.home
  const blades = new Field()
  for (let i = 0; i < 9800; i++) {
    const angle = rand() * tau
    const radius = Math.sqrt(rand()) * 0.932 * coast(angle)
    const x = gx * cos(angle) * radius
    const z = gz * sin(angle) * radius + offset
    const v = sin(3.81 * x + sin(z * 4)) * sin(z * 5.4 + x * 1.29) + 0.53 * cos(x * 7.6 + z * 2.3)
    const path = z > 0.22 && abs(x + 0.331) < 0.35 + 0.12 * cos(4 * z)
    if (x > 0 && x < 4.35 && Math.abs(z - (2.62 - 0.13 * x)) < 0.34) continue
    if (path || (x > 0.83 && x < 3.12 && z > 0.866 && z < 1.85)) continue
    if ((z < 0.03 && abs(x) < 1.28) || (v < -0.79 && rand() < 0.62)) continue
    const h = 0.021 + 0.034 * rand() + 0.026 * Math.max(0, v)
    tuft(blades, rand, x, h, z, y)
    if (i % 37 === 1 && v > -0.3)
      for (let j = 0; j < 3; j++) {
        const a = angle + (j * tau) / 3
        const c = clover[i % 4]
        field.petal(x, y + 0.014, z, a - 0.16, 0.015, 0.047, 0.025, c, 0.53, 0.24)
        field.petal(x, y + 0.014, z, a + 0.16, 0.015, 0.049, 0.026, c, 0.62, 0.22)
      }
    if (i % 53 === 2 && v > 0.07)
      blossom(field, x, y, z, 0.027 + rand() * 0.015, 7, petals[i % petals.length])
  }
  for (const [x, z] of [
    [-3.8, 0.61],
    [-1.65, 1.69],
    [0.63, 2.16],
    [1.79, 2.89],
    [1.09, 1.99],
    [0.7, 3.04],
    [3.28, 2.66],
    [3.63, 1.58],
    [-4.4, 0.91],
    [-3.15, 2.11],
    [4.91, 0.37],
    [3.39, 1.56],
    [-3.31, -0.42],
    [1.42, 0.44],
  ]) {
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4
      const r = Math.sqrt((i + 0.5) / 13) * 0.29
      blossom(
        field,
        x + cos(a) * r,
        y,
        z + sin(a) * r,
        0.044 + rand() * 0.045,
        i % 2 ? 6 : 8,
        petals[i % petals.length]
      )
    }
  }
  field.bake(parent)
  // 花和三叶草保留轮廓。成簇的草叶随机分布，只改变绘制范围，不重建几何。
  const grass = blades.bake(parent).geometry
  return (detail) => {
    const fraction = 0.22 + 0.78 * detail
    grass.setDrawRange(0, Math.floor((grass.index.count * fraction) / 3) * 3)
  }
}

export function plantBorder(parent) {
  const field = new Field()
  const rand = randomSequence(315)
  for (let i = 0; i < 620; i++) {
    const a = rand() * tau
    const r = 0.46 + Math.sqrt(rand()) * 0.315
    const x = cos(a) * r * 1.426,
      z = sin(a) * r * 1.166
    if ((abs(x) < 0.778 && abs(z) < 0.67) || (x > 0.54 && z > 0.37) || (x < -0.79 && z < 0.21 && z > -0.36))
      continue
    tuft(field, rand, x, 0.04 + rand() * 0.036, z, 0.328)
    if (i % 9 === 0) blossom(field, x, 0.328, z, 0.026 + rand() * 0.026, 6, petals[i % petals.length])
  }
  field.bake(parent)
}

export function scatterShells(parent) {
  const sand = partGroup(parent, 'sand')
  const rand = randomSequence(928)
  for (let i = 0; i < 15; i++) {
    const a = 0.71 + rand() * 1.85
    const r = coast(a) * (0.856 + rand() * 0.054)
    const x = cos(a) * r * islands.home.rx,
      z = sin(a) * r * islands.home.rz
    if (x > 0.24 && x < 1.21) continue
    const root = group(sand, x, 0.234, z, rand() * tau)
    const size = 0.048 + rand() ** 2 * 0.072
    root.scale.setScalar(size)
    fabric(
      root,
      i % 2 ? 0xffc7a1 : 0xffebcc,
      26,
      5,
      (u, v) => {
        const t = (u - 0.5) * 2.58
        const d = (0.13 + 0.87 * v) * (1 + 0.035 * cos(14 * t))
        return [
          d * sin(t),
          0.039 + sin(Math.PI * (v * 0.87 + 0.087)) * (0.21 + 0.037 * cos(22 * t)),
          d * cos(t) - 0.5,
        ]
      },
      (c, u, v) => c.setRGB(1, 0.68 + 0.32 * v, 0.67 + 0.28 * v).multiplyScalar(0.91 + 0.09 * sin(u * 79))
    )
    bead(root, 0xefaf91, 0, 0.091, -0.38, 0.28, 0.103, 0.131)
    bead(root, 0xd5965f, 0, -0.048, 0, 0.98, 0.104, 0.624)
  }
}
