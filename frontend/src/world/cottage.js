import * as T from 'three'
import { tileColors } from '../home/perks.js'
import { box, cylinder, group, mesh, randomSequence, tau } from './shapes.js'
import { bead, board, leaf, surface } from './miniature.js'
import { sides } from './lifeShapes.js'

const walnut = 0x74412e,
  oak = 0xb46b39,
  plaster = 0xffdea7,
  cream = 0xffefd2
const teal = 0x1c756d,
  cocoa = 0x593629,
  brass = 0xf4ae37

function disc(p, color, x, y, z, radius, depth, sides = 24) {
  cylinder(p, color, x, y, z, radius, radius, depth, sides).rotation.x = Math.PI / 2
}

function loop(p, color, x, y, z, radius, tube, arc = tau) {
  mesh(p, new T.TorusGeometry(radius, tube, 5, 24, arc), color, x, y, z)
}

// 木窗、坡屋顶天窗和二楼共用同一种分格玻璃。上格倒映天空，下格透出室内暖光。
function glass(top, bottom) {
  const a = new T.Color(top).toArray(),
    b = new T.Color(bottom).toArray()
  return surface([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], [0, 1, 2, 0, 2, 3], [...b, ...b, ...a, ...a])
}
const sky = glass(0x23587a, 0x79bcc8)
const warm = glass(0xf09f58, 0xffdc8b)
const glint = surface(
  [
    -0.39, 0.13, 0, -0.33, 0.13, 0, -0.08, 0.43, 0, -0.14, 0.43, 0, 0.125, 0.211, 0, 0.155, 0.211, 0, 0.31,
    0.41, 0, 0.28, 0.41, 0,
  ],
  [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]
)
export function sash(p, x, y, z, w, h) {
  const frame = group(p, x, y, z)
  board(frame, walnut, 0, 0, 0.021, w + 0.11, h + 0.115, 0.085, 0.017)
  board(frame, cream, 0, 0, 0.067, w + 0.041, h + 0.04, 0.031)
  mesh(frame, sky, 0xffffff, 0, 0, 0.084).scale.set(w, h / 2, 1)
  mesh(frame, warm, 0xffffff, 0, -h / 2, 0.084).scale.set(w, h / 2, 1)
  mesh(frame, glint, 0x89c1cb, 0, 0, 0.086).scale.set(w, h, 1)
  board(frame, cream, 0, 0, 0.093, w + 0.022, 0.031, 0.032)
  board(frame, cream, 0, 0, 0.096, 0.031, h + 0.014, 0.037)
  board(frame, 0xd59354, 0, h / 2 + 0.058, 0.061, w + 0.156, 0.043, 0.101)
  board(frame, 0xe4a568, 0, -h / 2 - 0.055, 0.076, w + 0.153, 0.064, 0.154)
}

export function blossom(p, color, x, y, z, size) {
  const flower = group(p, x, y, z)
  flower.rotation.set(-0.46, 0.24 * Math.sin(x * 6), y * 7)
  flower.scale.setScalar(size)
  for (let i = 0; i < 5; i++) {
    const t = (i * tau) / 5
    bead(flower, color, -0.59 * Math.sin(t), 0.59 * Math.cos(t), 0, 0.38, 0.51, 0.31).rotation.z = t
  }
  bead(flower, color === 0xffc443 ? 0xb25b21 : 0xffb823, 0, 0, 0.252, 0.365)
}

function windowBox(parent, x, z, angle, width) {
  const frame = group(parent, x, 0.82, z, angle)
  sash(frame, 0, 0, 0, width, 0.504)
  for (const side of sides) {
    const shutter = group(frame, side * (width * 0.5 + 0.132), 0, 0.028, -side * 0.097)
    board(shutter, 0x105e5d, 0, 0, 0, 0.136, 0.569, 0.068)
    for (let i = -3; i <= 3; i++)
      box(shutter, i % 2 ? 0x349786 : 0x2e917e, 0, i * 0.065, 0.037, 0.102, 0.053, 0.025).rotation.x = -0.34
    for (const end of sides) board(shutter, teal, 0, end * 0.251, 0.038, 0.132, 0.053, 0.036)
  }
  const pot = group(frame, 0, -0.372, 0.162)
  board(pot, oak, 0, 0, 0, width + 0.144, 0.126, 0.187, 0.013)
  board(pot, 0x88472b, 0, 0.066, 0, width + 0.179, 0.043, 0.217)
  box(pot, cocoa, 0, 0.087, 0, width + 0.12, 0.014, 0.147)
  for (const s of sides) {
    box(pot, 0x82462c, s * width * 0.44, 0, 0.094, 0.034, 0.128, 0.015)
    bead(pot, brass, s * width * 0.44, -0.012, 0.104, 0.012)
  }
  const n = width < 0.45 ? 3 : 5
  for (let i = 0; i < n; i++) {
    const px = (i - (n - 1) / 2) * 0.157
    for (const s of sides) {
      leaf(pot, s === 1 ? 0x4d9c45 : 0x80b82f, px, 0.078, 0.022, 0.127, 0.048, s * 1.05, 0.24)
      leaf(pot, 0x438849, px, 0.082, 0, 0.167, 0.045, s * 0.51, -0.2)
    }
    blossom(pot, [0xff5c50, 0xfffbdf, 0xffc443, 0xff7c68][i % 4], px, 0.151 + (i % 2) * 0.04, 0.065, 0.074)
  }
}

// 山墙上下分开，扩成两层时整片山墙和圆窗一起抬高。
function walls(house, attic) {
  board(house, 0xa77d68, 0, 0.092, 0, 2.508, 0.182, 1.972, 0.03)
  box(house, 0xf3cf96, 0, 0.782, 0, 2.414, 1.256, 1.897)
  const wall = new T.Shape()
  wall.moveTo(-1.212, 1.355)
  wall.lineTo(1.212, 1.355)
  wall.lineTo(1.212, 1.423)
  wall.lineTo(0, 2.447)
  wall.lineTo(-1.212, 1.423)
  mesh(attic, new T.ExtrudeGeometry(wall, { depth: 1.9, bevelEnabled: false }), plaster, 0, 0, -0.95)
  for (let i = 0; i < 4; i++) {
    const face = group(house, 0, 0, 0, (i * Math.PI) / 2)
    const length = i % 2 ? 1.9 : 2.43
    const z = i % 2 ? 1.211 : 0.952
    const count = i % 2 ? 6 : 7
    for (let j = 0; j < count; j++) {
      const stone = [0xd4a681, 0xe0b794, 0xedc79b][(i + j) % 3]
      board(
        face,
        stone,
        length * ((j + 0.5) / count - 0.5),
        0.083,
        z + 0.021,
        length / count - 0.006,
        0.154,
        0.076,
        0.015
      )
    }
    for (let j = 0; j < 7; j++) {
      const shade = [plaster, 0xffe2af, 0xffdfa8][j % 3]
      board(face, shade, 0, 0.271 + j * 0.168, z, length, 0.166, 0.029, 0.004).rotation.x = -0.047
    }
    board(face, oak, 0, 0.192, z + 0.016, length, 0.064, 0.074)
    board(face, walnut, 0, 1.367, z + 0.016, length, 0.075, 0.065)
  }
  for (const a of sides)
    for (const b of sides) {
      board(house, walnut, a * 1.19, 0.787, b * 0.93, 0.106, 1.252, 0.117, 0.013)
      board(house, 0x965337, a * 1.19, 0.266, b * 0.93, 0.13, 0.131, 0.138)
    }
  for (const side of sides) {
    const gable = group(attic, 0, 0, 0, side === 1 ? 0 : Math.PI)
    board(gable, walnut, 0, 1.363, 0.966, 2.365, 0.076, 0.067)
    for (const s of sides) {
      board(gable, oak, s * 0.594, 1.554, 0.961, 0.509, 0.064, 0.057).rotation.z = s * 0.712
      board(gable, 0x985533, s * 0.795, 1.57, 0.965, 0.061, 0.39, 0.075)
      bead(gable, brass, s * 0.787, 1.369, 1.005, 0.021)
    }
    board(gable, oak, 0, 2.124, 0.962, 0.074, 0.386, 0.059)
    disc(gable, walnut, 0, 1.726, 0.97, 0.259, 0.091)
    disc(gable, cream, 0, 1.726, 1.013, 0.22, 0.045)
    disc(gable, 0x337083, 0, 1.726, 1.034, 0.182, 0.023)
    loop(gable, 0xe4a353, 0, 1.726, 1.044, 0.186, 0.011)
    board(gable, cream, 0, 1.726, 1.052, 0.033, 0.367, 0.027)
    board(gable, cream, 0, 1.726, 1.052, 0.367, 0.033, 0.027)
  }
}

function doorway(house) {
  const door = group(house, 0, 0, 0.959)
  function arch(r, color, depth) {
    const shape = new T.Shape()
    shape.moveTo(-r, 0.178)
    shape.lineTo(-r, 0.889)
    shape.absarc(0, 0.889, r, Math.PI, 0, true)
    shape.lineTo(r, 0.178)
    mesh(door, new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 9 }), color, 0, 0, 0)
  }
  arch(0.357, walnut, 0.055)
  arch(0.302, 0x462b23, 0.072)
  arch(0.275, oak, 0.081)
  loop(door, 0xe1ad69, 0, 0.889, 0.065, 0.321, 0.014, Math.PI)
  for (const s of sides) {
    board(door, 0xe1ad69, s * 0.321, 0.546, 0.063, 0.026, 0.69, 0.021)
    board(door, 0x8c472e, s * 0.33, 0.275, 0.046, 0.089, 0.153, 0.085)
  }
  for (let i = -2; i <= 2; i++) {
    const x = 0.109 * i
    const h = 0.714 + Math.sqrt(0.274 ** 2 - (Math.abs(x) + 0.048) ** 2)
    board(
      door,
      [0xc6743c, 0xb96432, 0xc7793e, 0xbd6a35, 0xbc6836][i + 2],
      x,
      0.174 + h / 2,
      0.078,
      0.106,
      h,
      0.016,
      0.004
    )
    box(door, 0xa45d34, x + 0.022, 0.473 + Math.sin(i) * 0.103, 0.087, 0.006, 0.236, 0.005)
  }
  for (const y of [0.363, 0.77]) {
    board(door, 0x3c4242, -0.224, y, 0.093, 0.115, 0.037, 0.018)
    bead(door, brass, -0.181, y, 0.105, 0.009)
  }
  disc(door, cocoa, 0, 0.906, 0.094, 0.134, 0.022)
  disc(door, 0x416f75, 0, 0.906, 0.106, 0.103, 0.018)
  loop(door, brass, 0, 0.906, 0.115, 0.112, 0.018)
  board(door, 0x573632, 0.181, 0.558, 0.098, 0.082, 0.149, 0.031, 0.013)
  disc(door, 0xda833e, 0.181, 0.588, 0.124, 0.054, 0.035, 14)
  bead(door, brass, 0.181, 0.592, 0.158, 0.047)
  board(door, brass, 0, 0.453, 0.101, 0.169, 0.055, 0.026)
  box(door, cocoa, 0, 0.449, 0.116, 0.133, 0.012, 0.012)
  board(house, 0xc38860, 0, 0.053, 1.14, 0.981, 0.113, 0.48, 0.029)
  board(house, 0xf4c999, 0, 0.107, 1.144, 0.997, 0.037, 0.492)
  board(house, 0xce996c, 0, 0.156, 1.083, 0.81, 0.077, 0.307)
  board(house, 0xffe1b1, 0, 0.197, 1.091, 0.852, 0.035, 0.336)
}

// 每片陶瓦在下缘搭住下一排，弧形瓦头下方留有较深的卷边。
const pitch = Math.atan(0.84)
const slope = 1.435 / Math.cos(pitch)
function shingle() {
  const vertices = [],
    indices = [],
    shade = []
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i <= 6; i++) {
      const k = i / 3 - 1
      const lip = slope / 7 - 0.055 * k * k
      const x = [-0.061, lip - 0.027, lip, lip - 0.002][j]
      const y = [0.069, 0.127, 0.126, 0.078][j] - 0.017 * k * k
      const light = [0.62, 0.96, 1.03, 0.48][j] * (1 - 0.061 * k * k)
      vertices.push(x, y, k * 0.116)
      shade.push(light, light, light)
      if (!j || !i) continue
      const n = j * 7 + i
      indices.push(n - 8, n - 7, n, n - 8, n, n - 1)
    }
  }
  return surface(vertices, indices, shade)
}

const clay = shingle()
function roofTiles(attic) {
  const random = randomSequence(205)
  function tile(part) {
    // 合并前标明瓦色，便于在同一网格内切换外观时保留明暗和屋脊材质。
    part.userData.part = 1 + Math.floor(random() * tileColors[1].length)
    return part
  }
  for (const side of sides) {
    const roof = group(attic, 0, 2.445, 0)
    roof.rotation.set(0, side > 0 ? 0 : Math.PI, -pitch, 'YXZ')
    board(roof, cocoa, slope / 2, -0.009, 0, slope + 0.01, 0.135, 2.296)
    for (const end of sides) {
      board(roof, cream, slope / 2, -0.014, end * 1.159, slope + 0.053, 0.138, 0.065)
      board(roof, 0xc07a44, slope / 2, -0.081, end * 1.183, slope + 0.068, 0.035, 0.034)
    }
    board(roof, 0x8c4d2e, slope - 0.025, -0.024, 0, 0.085, 0.163, 2.342)
    for (let i = -3; i <= 3; i++) board(roof, 0x985431, slope - 0.219, -0.096, i * 0.33, 0.373, 0.056, 0.079)
    for (let row = 0; row < 7; row++) {
      const stagger = row % 2
      for (let i = 0; i < 10 + stagger; i++) {
        const half = stagger && (i === 0 || i === 10)
        const z = half ? (i === 0 ? -1 : 1) * 1.121 : (i - 4.5 - 0.5 * stagger) * 0.236
        const piece = tile(mesh(roof, clay, 0xffffff, (row * slope) / 7, 0, z))
        if (half) piece.scale.z = 0.493
      }
    }
  }
  for (let i = 0; i < 10; i++) {
    const ridge = cylinder(attic, 0xffffff, 0, 2.536, (i - 4.5) * 0.24, 0.123, 0.105, 0.244, 14)
    tile(ridge).rotation.x = Math.PI / 2
  }
  for (const end of sides) {
    disc(attic, walnut, 0, 2.536, end * 1.203, 0.082, 0.018)
    disc(attic, brass, 0, 2.536, end * 1.216, 0.04, 0.012, 12)
  }
}

function stack(attic) {
  const chimney = group(attic, 0.68, 1.799, -0.43)
  board(chimney, 0xe1ad87, 0, 0.391, 0, 0.323, 0.788, 0.323, 0.014)
  const bricks = [0xba6244, 0xd48154, 0xb45e42, 0xc96f45, 0xdf905f]
  for (let i = 0; i < 4; i++) {
    const face = group(chimney, 0, 0, 0, (i * Math.PI) / 2)
    for (let j = 0; j < 8; j++) {
      const divide = 0.042 * ((j + i) % 2 ? 1 : -1)
      for (const s of sides) {
        const w = 0.158 - s * divide
        board(
          face,
          bricks[(j * 3 + i + s + 1) % 5],
          divide + s * (w * 0.5 + 0.006),
          j * 0.095 + 0.061,
          0.161,
          w,
          0.086,
          0.018,
          0.005
        )
      }
    }
    board(face, 0x88432e, 0, 0.803, 0.174, 0.419, 0.111, 0.076)
    board(face, 0xb75d38, 0, 0.858, 0.179, 0.433, 0.046, 0.081)
  }
  box(chimney, 0x341d21, 0, 0.792, 0, 0.278, 0.032, 0.278)
}

// 门廊朝本地 +Z。与房屋同一锚点，摆放、旋转和收纳均保留原来的占地。
export function makeCottage() {
  const house = new T.Group()
  const attic = group(house, 0, 0, 0)
  attic.userData.part = 'attic'
  walls(house, attic)
  doorway(house)
  for (const side of sides) {
    windowBox(house, side * 0.78, 0.95, 0, 0.38)
    windowBox(house, side * 1.22, 0, (side * Math.PI) / 2, 0.67)
  }
  const rear = group(house, 0, 0.809, -0.955, Math.PI)
  for (const side of sides) sash(rear, side * 0.523, 0, 0, 0.56, 0.503)
  roofTiles(attic)
  stack(attic)
  return house
}
