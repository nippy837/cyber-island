import { QuadraticBezierCurve, Vector2 } from 'three'
import { sand, turf } from '../decor/placement.js'
import { bridges, districts, islands } from './archipelago.js'

// x、z、底座高度和半径。主路下坡到沙滩，支路从岔口缓缓弯到桥头。
export const steppingStones = [
  [-0.24, 0.84, 0.617, 0.33],
  [-0.43, 1.33, 0.613, 0.37],
  [-0.44, 1.84, 0.6, 0.34],
  [-0.29, 2.26, 0.594, 0.33],
  [-0.07, 2.68, 0.594, 0.34],
  [0.04, 3.09, 0.592, 0.31],
  [0.11, 3.44, 0.549, 0.32],
  [0.12, 3.68, 0.391, 0.33],
  [0.14, 3.93, 0.244, 0.3],
]

const approach = bridges.find((bridge) => bridge.from === 'home')
if (approach) {
  const [x, z] = approach.a
  const count = Math.ceil(Math.hypot(x - 0.29, z - 2.38) / 0.52)
  for (let i = 0; i < count; i++) {
    const t = i / count
    steppingStones.push([
      0.29 + (x - 0.29) * t,
      2.38 + (z - 2.38) * t + Math.sin(t * Math.PI) * 0.193,
      islands.home.y - 0.033,
      0.257 + 0.014 * Math.cos(i * 2.3),
    ])
  }
}

export function foodStones(island, bridge) {
  const [cx, cz] = island.arrival
  const [k, kZ] = island.districts.counter
  const trails = [
    [bridge.b, [cx - 0.71, cz - 0.052], [cx, cz]],
    [
      [cx, cz],
      [cx + 0.05, cz - 0.659],
      [k - 0.334, kZ + 0.095],
    ],
    [
      [cx, cz],
      [cx + 0.502, cz + 0.111],
      [cx + 0.75, cz + 0.556],
    ],
  ]
  const stones = []
  for (const points of trails) {
    const track = new QuadraticBezierCurve(...points.map(([x, z]) => new Vector2(x, z)))
    const count = Math.max(2, Math.floor(track.getLength() / 0.405))
    for (let i = 1; i <= count; i++) {
      const t = i / count
      const { x, y: z } = track.getPoint(t)
      const tangent = track.getTangent(t)
      const yaw = -Math.atan2(tangent.y, tangent.x)
      const rx = 0.19 + Math.sin(i * 2.41) * 0.012,
        rz = 0.243 + Math.cos(i * 1.8) * 0.014
      stones.push({ x, z, yaw, i, rx, rz })
    }
  }
  return stones
}

const foodWalk = bridges.filter((b) => b.to === 'food').flatMap((b) => foodStones(islands.food, b))

export const decks = bridges.map((bridge) => {
  const [x, z] = bridge.a
  const length = Math.hypot(bridge.b[0] - x, bridge.b[1] - z)
  return { ...bridge, x, z, length, dx: (bridge.b[0] - x) / length, dz: (bridge.b[1] - z) / length }
})

export function deckAt(x, z) {
  for (const deck of decks) {
    const u = x - deck.x,
      v = z - deck.z
    const d = u * deck.dx + v * deck.dz
    if (d >= 0 && d <= deck.length && Math.abs(u * deck.dz - v * deck.dx) <= deck.width / 2) return deck
  }
}

export function districtAt(x, z) {
  for (const area of districts) {
    if (Math.abs(x - area.x) > area.rx * 1.12 || Math.abs(z - area.z) > area.rz * 1.12) continue
    if (sand(x, z, area) <= 0.957) return area
  }
}

function slope(a, b, t) {
  return a + (b - a) * Math.min(1, Math.max(0, t))
}

function soilHeight(x, z, area) {
  const d = turf(x, z, 0, area)
  const y = area.y
  if (d <= 0.94) return y
  if (d < 0.976) return slope(y, y - 0.032, (d - 0.94) / 0.036)
  if (d < 0.993) return slope(y - 0.032, y - 0.092, (d - 0.976) / 0.017)
  if (d < 1.005) return slope(y - 0.092, y - 0.207, (d - 0.993) / 0.012)
  if (d < 1.036) return slope(y - 0.207, 0.233, (d - 1.005) / 0.031)
  const edge = sand(x, z, area)
  return edge <= 0.915
    ? slope(0.233, 0.222, (edge - 0.86) / 0.055)
    : slope(0.222, 0.151, (edge - 0.915) / 0.043)
}

// 与建模的椭球形上层石面和正弦桥面同源。腿部、影子和脚印均按同一高度落地。
export function pathHeight(x, z) {
  const deck = deckAt(x, z)
  if (deck) {
    const d = (x - deck.x) * deck.dx + (z - deck.z) * deck.dz
    return deck.base + deck.rise * Math.sin((Math.PI * d) / deck.length)
  }
  const area = districtAt(x, z)
  if (!area) return 0
  let y = soilHeight(x, z, area)
  if (area.id === 'food') {
    for (const stone of foodWalk) {
      const dx = x - stone.x,
        dz = z - stone.z
      if (Math.abs(dx) > 0.31 || Math.abs(dz) > 0.31) continue
      const c = Math.cos(stone.yaw),
        s = Math.sin(stone.yaw)
      const d = ((dx * c - dz * s) / stone.rx) ** 2 + ((dx * s + dz * c) / stone.rz) ** 2
      if (d < 1) y = Math.max(y, area.y + 0.029 - 0.009 * d ** 3)
    }
  }
  if (area.id !== 'home') return y
  for (const [cx, cz, h, radius] of steppingStones) {
    const u = (x - cx) / (1.18 * radius)
    const v = (z - cz) / (0.8 * radius)
    const d = 1 - u * u - v * v
    if (d > 0) y = Math.max(y, h + 0.022 + 0.054 * Math.sqrt(d))
  }
  return y
}
