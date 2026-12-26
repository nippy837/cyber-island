import placements from './placements.json' with { type: 'json' }
import regions from './regions.json' with { type: 'json' }
import { isMemorial } from '../life/goalTree.js'

// 与后端 Placement 共用尺寸表。短圆形物件的 span 为 0，长条形用线段两端各加一个半圆。
const apple = { radius: 0.14 }
const memorial = { x: -2.84, z: 0.24, angle: 0, radius: 0.34 }

export function definition(id) {
  if (isMemorial(id)) return memorial
  if (/^apple(?:[0-9]|1[01])$/.test(id)) return apple
  return placements[id]
}

export function footprint(id, x, z, angle, level = Infinity) {
  const { radius, span = 0, offset = 0, zone, clearance } = definition(id)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  // 码头的锚点在岸边，沿局部 +Z 伸向水面。其余物件沿局部 X 轴展开。
  if (zone === 'dock') {
    return { id, x, z, angle, ax: x, az: z, bx: x + 2.03 * s, bz: z + 2.03 * c, radius }
  }
  const shape = {
    id,
    x,
    z,
    angle,
    ax: x + (offset - span) * c,
    az: z - (offset - span) * s,
    bx: x + (offset + span) * c,
    bz: z - (offset + span) * s,
    radius,
  }
  // 每行表示最低等级、局部线段起点和终点、半径。选址预留所有升级，寻路只避开当前可见结构。
  if (clearance) {
    shape.clearance = []
    for (const [minLevel, u, v, w, h, r] of clearance) {
      if (minLevel > level) continue
      shape.clearance.push({
        ax: x + u * c + v * s,
        az: z + v * c - u * s,
        bx: x + w * c + h * s,
        bz: z + h * c - w * s,
        radius: r,
      })
    }
  }
  return shape
}

function near(x, z, line, squared) {
  const dx = line.bx - line.ax,
    dz = line.bz - line.az
  const dot = (x - line.ax) * dx + (z - line.az) * dz
  const t = dot > 0 ? Math.min(1, dot / (dx * dx + dz * dz)) : 0
  return (x - line.ax - t * dx) ** 2 + (z - line.az - t * dz) ** 2 < squared
}

function straddles(line, other) {
  const dx = line.bx - line.ax,
    dz = line.bz - line.az
  return (
    (dx * (other.az - line.az) - dz * (other.ax - line.ax)) *
      (dx * (other.bz - line.az) - dz * (other.bx - line.ax)) <
    0
  )
}

export function overlaps(a, b) {
  const squared = (a.radius + b.radius) ** 2 - 1e-8
  return (
    near(a.ax, a.az, b, squared) ||
    near(a.bx, a.bz, b, squared) ||
    near(b.ax, b.az, a, squared) ||
    near(b.bx, b.bz, a, squared) ||
    (straddles(a, b) && straddles(b, a)) ||
    (a.clearance?.some((part) => overlaps(part, b)) ?? false) ||
    (b.clearance?.some((part) => overlaps(a, part)) ?? false)
  )
}

// 地形网格、海浪、上岸路径和选址共用同一条岸线。
export function coast(t) {
  return 1 + 0.053 * Math.sin(t * 3 + 0.4) + 0.038 * Math.sin(t * 5 - 1) + 0.019 * Math.cos(t * 9)
}

const edge = (x, z) => Math.hypot(x, z) / coast(Math.atan2(z, x))
const { islands, bridges, obstacles } = regions
const mainland = islands.home
const coasts = Object.values(islands)
const areas = Object.entries(islands)
const mooringX = 1.55
const mooringZ = 2.05

export const waterBounds = {
  left: Math.min(...coasts.map((area) => area.x - area.rx - mooringX)),
  right: Math.max(...coasts.map((area) => area.x + area.rx + mooringX)),
  top: Math.min(...coasts.map((area) => area.z - area.rz - mooringZ)),
  bottom: Math.max(...coasts.map((area) => area.z + area.rz + mooringZ)),
}

export const sand = (x, z, area = mainland, margin = 0) =>
  edge((x - area.x) / (area.rx - margin), (z - area.z) / (area.rz - margin))
export const turf = (x, z, margin = 0, area = mainland) =>
  edge((x - area.x) / (area.gx - margin), (z - area.z - area.offset) / (area.gz - margin))
export const regionAt = (x, z) => areas.find(([, area]) => turf(x, z, 0, area) < 1)?.[0] ?? null
export const onGrass = (x, z) => !!regionAt(x, z)
export const nearIsland = (x, z) =>
  areas.reduce((best, area) => (sand(x, z, best[1]) <= sand(x, z, area[1]) ? best : area))[0]
export const canTravel = (id) => {
  const { zone } = definition(id)
  return !zone || zone === 'beach' || zone === 'sea'
}

// 固定桥梁、道路和景物不能被让位操作移走。餐厅预留地形随区域配置读取。
const fixed = [
  ...coasts.map(({ arrival: [x, z] }) => ({ ax: x, az: z, bx: x, bz: z, radius: 0.34 })),
  ...bridges.map(({ a, b, width }) => ({ ax: a[0], az: a[1], bx: b[0], bz: b[1], radius: width / 2 })),
  ...obstacles.map(({ x, z, angle = 0, radius, span = 0 }) => {
    const dx = Math.cos(angle) * span,
      dz = Math.sin(angle) * span
    return { ax: x - dx, az: z + dz, bx: x + dx, bz: z - dz, radius }
  }),
]
const reserves = coasts.map((area) => area.districts?.expansion).filter(Boolean)

export function reserved(shape) {
  const { ax, bx, az, bz, radius } = shape
  return (
    fixed.some((line) => overlaps(shape, line)) ||
    reserves.some(
      ([x, z, w, h]) =>
        Math.max(ax, bx) + radius > x - w / 2 &&
        Math.min(ax, bx) - radius < x + w / 2 &&
        Math.max(az, bz) + radius > z - h / 2 &&
        Math.min(az, bz) - radius < z + h / 2
    )
  )
}

function surface(id, x, z) {
  const { zone, radius } = definition(id)
  switch (zone) {
    case 'sea':
      return coasts.every((area) => sand(x, z, area, -radius) >= 0.995)
    case 'islet':
      return (
        (id === 'goalTree' ? turf(x, z) >= 1 : turf(x, z, -radius * 0.58) >= 1 && sand(x, z) >= 0.95) &&
        coasts.every((area) => area === mainland || sand(x, z, area, -radius) >= 0.995)
      )
    case 'beach':
      return coasts.some(
        (area) =>
          turf(x, z, radius, area) <= 0.985 ||
          (turf(x, z, -radius * 0.68, area) >= 1 && sand(x, z, area, radius * 0.55) <= 0.966)
      )
    default:
      return zone
        ? turf(x, z, radius, islands[zone]) <= 0.985
        : coasts.some((area) => turf(x, z, radius, area) <= 0.985)
  }
}

function withinShallows(x, z, area) {
  return ((x - area.x) / (area.rx + mooringX)) ** 2 + ((z - area.z) / (area.rz + mooringZ)) ** 2 <= 1
}

export function onTerrain(shape) {
  const { id, x, z, angle, ax, az, bx, bz } = shape
  if (id === 'jetty') {
    const shore = sand(x, z)
    return (
      shore >= 0.84 &&
      shore <= 0.958 &&
      turf(x, z) >= 1.055 &&
      Math.cos(angle - Math.atan2(x, z)) >= Math.cos(Math.PI / 5) &&
      !reserved(shape)
    )
  }
  const bounded =
    definition(id).zone === 'islet'
      ? withinShallows(x, z, mainland)
      : coasts.some((area) => withinShallows(x, z, area))
  if (!bounded) return false
  return (
    surface(id, ax, az) &&
    ((ax === bx && az === bz) || (surface(id, bx, bz) && surface(id, x, z))) &&
    !reserved(shape)
  )
}

export const degreesOf = (angle) => ((Math.round((angle * 180) / Math.PI) % 360) + 360) % 360
export const radial = (x, z) => degreesOf(Math.atan2(x, z))
export const precise = (v) => Math.round(v * 100) / 100

// 只在玩家明确点了「预览」后运行。单件先尝试交换原位，再从邻居中心向外搜空位。
// 先挪占地较大的物件，所有候选点都必须与已确定的最终位置相容。
export function roomPlan(target, neighbors, source) {
  const displaced = []
  const taken = [target]
  for (const other of neighbors) {
    if (overlaps(target, other)) displaced.push(other)
    else taken.push(other)
  }
  if (!displaced.length || displaced.length > 11) return null
  const size = (obj) => obj.radius + (definition(obj.id).span || 0)
  displaced.sort((a, b) => size(b) - size(a))
  const plan = []
  for (const other of displaced) {
    const { id, x, z, angle } = other
    const yaw = degreesOf(angle)
    function tryAt(px, pz) {
      const degrees = id === 'jetty' ? radial(px, pz) : yaw
      const next = footprint(id, px, pz, (degrees * Math.PI) / 180)
      if (!onTerrain(next) || taken.some((old) => overlaps(next, old))) return false
      taken.push(next)
      plan.push({ id, x: px, z: pz, degrees })
      return true
    }
    if (displaced.length === 1 && source && tryAt(precise(source.x), precise(source.z))) continue
    let found = false
    for (let step = 1; step <= 130 && !found; ++step) {
      const count = 6 * step
      const r = step / 10
      for (let j = 0; j < count; ++j) {
        const theta = (j * 2 * Math.PI) / count
        const px = precise(x + r * Math.cos(theta)),
          pz = precise(z + r * Math.sin(theta))
        if (tryAt(px, pz)) {
          found = true
          break
        }
      }
    }
    if (!found) return null
  }
  return plan
}
