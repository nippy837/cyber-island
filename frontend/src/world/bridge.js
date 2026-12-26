import * as T from 'three'
import { batch, box, cylinder, group, mesh, partGroup, randomSequence, tau } from './shapes.js'
import { bead, board, surface } from './miniature.js'
import { rod, sides } from './lifeShapes.js'
import { lantern, warmLights } from './foodLights.js'

const rail = 0x98542f
const brass = 0xf1a14c
const binding = new T.TorusGeometry(0.113, 0.019, 4, 12)

// 每条绳沿下垂的弧线扫出截面，捻股的凹凸与纤维阴影直接烘焙进顶点。
function rope(p, x0, x1, z, height) {
  const vertices = [],
    colors = [],
    faces = []
  const n = 8,
    steps = 25
  const y0 = height(x0) + 0.304,
    y1 = height(x1) + 0.304
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = x0 + (x1 - x0) * t
    const y = y0 + (y1 - y0) * t - 0.25 * t * (1 - t)
    for (let j = 0; j < n; j++) {
      const a = (tau * (j + i * 0.85)) / n
      const r = i === 0 || i === steps ? 0.036 : j % 2 ? 0.029 : 0.035
      const tint = j % 2 ? 0.61 : 1.1
      vertices.push(x, y + r * Math.sin(a), z + r * Math.cos(a))
      colors.push(tint, tint, tint)
      if (!i) continue
      const b = i * n + j,
        c = i * n + ((j + 1) % n)
      faces.push(b - n, b, c, b - n, c, c - n)
    }
  }
  mesh(p, surface(vertices, faces, colors), 0xffcf81, 0, 0, 0)
}

// 桥桩的包边紧贴实心木柱，两端隐藏的封口不必提交给 GPU。
function sleeve(p, color, x, y, z, top, bottom, h) {
  mesh(p, new T.CylinderGeometry(top, bottom, h, 10, 1, true), color, x, y, z)
}

function mooring(p, trim, x, y, z, bearing) {
  // 承重桩下探海面。潮线以下的木料更暗，顶部留淡色年轮和麻绳绑扎。
  cylinder(p, rail, x, y * 0.5 + 0.16, z, 0.089, 0.112, y + 0.46, 10)
  sleeve(p, 0x63382c, x, 0.031, z, 0.112, 0.114, 0.189)
  // 潮水顺着木桩浸润，水线上方缠两道粗麻绳和压条。
  sleeve(p, 0x713d2c, x, 0.178, z, 0.112, 0.115, 0.141)
  cylinder(p, 0x542f23, x, 0.246, z, 0.122, 0.124, 0.043, 10)
  for (let i = 0; i < 3; i++) {
    const ring = mesh(trim, binding, i === 1 ? 0xab6940 : 0xdb9959, x, 0.164 + i * 0.029, z)
    ring.rotation.x = Math.PI * 0.5 + (i - 1) * 0.023
  }
  sleeve(p, 0x6d3b20, x, y - 0.061, z, 0.11, 0.115, 0.077)
  sleeve(p, 0xb86c3b, x, y + 0.16, z, 0.103, 0.112, 0.32)
  for (let i = 0; i < 3; i++)
    cylinder(p, i % 2 ? 0xe5a653 : 0xffd286, x, y + 0.27 + i * 0.025, z, 0.125, 0.119, 0.026, 12)
  cylinder(p, 0x824327, x, y + 0.378, z, 0.108, 0.11, 0.086, 12)
  cylinder(p, 0xe9a354, x, y + 0.426, z, 0.102, 0.108, 0.018, 12)
  cylinder(p, 0xffcf83, x, y + 0.438, z, 0.082, 0.082, 0.008, 13)
  if (!bearing) {
    cylinder(trim, 0xd88643, x, y + 0.444, z, 0.061, 0.058, 0.006, 12)
    cylinder(trim, 0xffb96b, x + 0.01, y + 0.448, z, 0.036, 0.034, 0.005, 10)
  }
}

function dimensions({ a, b, width }) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const intervals = Math.max(3, Math.round(length / 1.28))
  return { length, width, intervals, step: (length - 0.21) / intervals, edge: width / 2 - 0.019 }
}

// 与桥桩使用同一套局部坐标。加入海面已有的水波实例，一座桥只贡献几组变换矩阵。
export function bridgeWakes(bridge) {
  const { length, intervals, step, edge } = dimensions(bridge)
  const [x, z] = bridge.a
  const dx = (bridge.b[0] - x) / length,
    dz = (bridge.b[1] - z) / length
  const rings = []
  for (let i = 1; i < intervals; i++) {
    const along = 0.105 + step * i
    for (const side of sides) {
      const across = side * edge
      rings.push([x + dx * along - dz * across, z + dz * along + dx * across, 0.212, 0.189])
    }
  }
  return rings
}

function span(p, trim, bridge, lamps) {
  const { length, width, intervals, step, edge } = dimensions(bridge)
  const height = (x) => bridge.base + bridge.rise * Math.sin((Math.PI * x) / length)
  const angle = (a, b) => Math.atan2(height(b) - height(a), b - a)
  const rand = randomSequence(2352)
  const boards = Math.max(8, Math.round(length / 0.236))
  const tones = [0xf6b462, 0xdc8a44, 0xeaa153, 0xf6ae58, 0xe6984c]
  for (let i = 0; i < boards; i++) {
    const start = (i * length) / boards
    const end = ((i + 1) * length) / boards
    const x = (start + end) / 2
    const plank = group(p, x, height(x), 0)
    plank.rotation.z = angle(start, end)
    const nails = group(trim, x, height(x), 0)
    nails.rotation.z = plank.rotation.z
    const w = (end - start) / Math.cos(plank.rotation.z)
    board(
      plank,
      tones[Math.floor(rand() * tones.length)],
      0,
      -0.057,
      0,
      w - 0.006,
      0.112,
      width + rand() * 0.036,
      0.015
    )
    // 缝下另有一层暗色承板，沿中心点选也不会漏到海面。
    const e = w * 0.5 + 0.012
    const d = width * 0.486
    const under = surface([-e, 0, d, e, 0, d, e, 0, -d, -e, 0, -d], [0, 1, 2, 0, 2, 3])
    mesh(plank, under, 0x6f3418, 0, -0.015, 0)
    for (const side of sides) {
      bead(nails, 0x794626, 0, 0, side * width * 0.363, 0.019, 0.009, 0.019)
      box(plank, 0xaa592a, 0, -0.167, side * (width / 2 - 0.119), w + 0.009, 0.156, 0.139)
    }
    // 随木板方向渐细的节疤。保留很小的凸起，斜看也能读出纹路。
    const x0 = (rand() - 0.5) * w * 0.59,
      z0 = (rand() - 0.5) * width * 0.43
    bead(nails, 0xbf7035, x0, 0.0009, z0, 0.009, 0.0017, 0.145)
    if (i % 3 === 1) bead(nails, 0xb76535, x0, 0.0023, z0, 0.021, 0.0026, 0.05)
  }
  for (let i = 0; i <= intervals; i++) {
    const x = 0.105 + step * i
    const y = height(x)
    board(p, 0x7a4021, x, y - 0.23, 0, 0.14, 0.122, width - 0.034)
    for (const side of sides) {
      const z = side * edge
      const bearing = side === -1 && (i === 1 || i === intervals - 1)
      mooring(p, trim, x, y, z, bearing)
      if (i) rope(p, x - step, x, z, height)
      if (bearing) {
        lantern(p, x, y + 0.643, z, 1.15)
        lamps.push([x, y + 0.643, z, 0.71, y])
      }
    }
  }
}

// 路牌由立体图案指路，正反两面可辨，无需屏幕文字。
function sign(home, { x, z, tag }, height) {
  const east = tag === 'sign:food'
  const p = new T.Group()
  cylinder(p, rail, 0, 0.347, 0, 0.045, 0.068, 0.726, 9)
  cylinder(p, brass, 0, 0.711, 0, 0.063, 0.054, 0.034, 9)
  board(p, 0xaa572f, 0, 0.55, 0, 0.649, 0.342, 0.103, 0.045)
  for (const side of sides) {
    const face = group(p, 0, 0.55, side * 0.053, side === 1 ? 0 : Math.PI)
    const dir = east ? side : -side
    board(face, east ? 0x438d76 : 0x477897, 0, 0, 0, 0.589, 0.288, 0.012)
    const ink = 0xfff3c9
    for (const s of sides) rod(face, ink, [0.143 * dir, s * 0.064, 0.017], [0.214 * dir, 0, 0.017], 0.018)
    rod(face, ink, [0.041 * dir, 0, 0.017], [0.214 * dir, 0, 0.017], 0.018)
    const icon = group(face, -0.116 * dir, 0, 0.016)
    if (east) {
      // 汤碗与两道蒸汽
      bead(icon, ink, 0, -0.041, 0, 0.085, 0.058, 0.019)
      board(icon, 0xffc168, 0, -0.011, 0, 0.21, 0.029, 0.038)
      for (const s of sides) rod(icon, ink, [s * 0.032, 0.039, 0], [s * 0.032 - 0.017, 0.094, 0], 0.011)
    } else {
      board(icon, ink, 0, -0.039, 0, 0.156, 0.111, 0.021)
      board(icon, rail, 0, -0.066, 0.011, 0.047, 0.068, 0.014)
      for (const s of sides) rod(icon, 0xffb761, [s * 0.103, -0.009, 0], [0, 0.095, 0], 0.021)
    }
  }
  const marker = batch(p)
  marker.userData.climate = 'fence'
  partGroup(home, tag, x, height, z, east ? 0.195 : -0.101).add(marker)
}

export function createBoardwalk(home, bridge, obstacles) {
  const dx = bridge.b[0] - bridge.a[0],
    dz = bridge.b[1] - bridge.a[1]
  const anchor = partGroup(home, bridge.id, bridge.a[0], 0, bridge.a[1], -Math.atan2(dz, dx))
  const lamps = [],
    p = new T.Group()
  const trim = new T.Group()
  span(p, trim, bridge, lamps)
  p.add(trim)
  const deck = batch(p)
  // 钉头、年轮、木纹和水线绳圈放在索引末尾。拉远时只画主结构，不切换材质或重建网格。
  const full = deck.geometry.index.count
  let basic = full
  trim.traverse((obj) => {
    if (obj.isMesh) basic -= obj.geometry.index.count
  })
  deck.userData.climate = 'jetty'
  anchor.add(deck)
  for (const mark of obstacles) {
    if (mark.tag === 'sign:' + bridge.from || mark.tag === 'sign:' + bridge.to)
      sign(home, mark, bridge.base - 0.02)
  }
  const glow = warmLights(anchor, lamps)
  return (time, night, detail) => {
    deck.geometry.setDrawRange(0, detail > 0.18 ? full : basic)
    glow(time, night)
  }
}
