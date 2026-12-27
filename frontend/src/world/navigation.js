import { definition, footprint, overlaps } from '../decor/placement.js'
import { decorations, stored, unlocked } from '../decor/furnishings.js'
import placements from '../decor/placements.json' with { type: 'json' }
import regions from '../decor/regions.json' with { type: 'json' }
import { extent, islands, nearestIsland } from './archipelago.js'
import { decks, deckAt, districtAt, pathHeight } from './footpath.js'

// 网格只在绕障时使用。每份布置共用一份可走格缓存，角色持有独立的平滑折线路径。
const cell = 0.125
const x0 = Math.floor(extent.left - 1),
  z0 = Math.floor(extent.back - 1)
const width = Math.ceil((extent.right + 1 - x0) / cell)
const count = width * Math.ceil((extent.front + 1 - z0) / cell)
const xAt = (i) => x0 + (i % width) * cell
const zAt = (i) => z0 + Math.floor(i / width) * cell
const directions = [1, -1, width, -width, width + 1, width - 1, -width + 1, -width - 1]

const posts = regions.obstacles
  .filter((o) => !o.path)
  .map(({ x, z, radius, span = 0, angle = 0 }) => {
    const dx = Math.cos(angle) * span,
      dz = Math.sin(angle) * span
    return { ax: x - dx, az: z + dz, bx: x + dx, bz: z - dz, radius }
  })

function corridor(x, z, deck, margin) {
  const u = x - deck.x,
    v = z - deck.z
  const along = u * deck.dx + v * deck.dz
  if (along < -margin || along > deck.length + margin) return
  const side = Math.abs(u * deck.dz - v * deck.dx)
  // 桥桩伸进桥面约 0.13。即使桥下有陆地也必须从两端上桥。
  if (side <= deck.width / 2 - margin) return along >= 0 && along <= deck.length ? true : undefined
  const beyond = Math.max(0, -along, along - deck.length)
  if ((side - deck.width / 2) ** 2 + beyond ** 2 < margin ** 2) return false
}

export function placedShapes(state) {
  const island = state.life ? state : { ...state, life: {} }
  const layout = island.life.layout || {}
  const shapes = []
  for (const id of new Set([...Object.keys(placements), ...Object.keys(layout)])) {
    const info = definition(id)
    if (!info || stored(island, id)) continue
    if (info.zone === 'islet' && !unlocked(island, id)) continue
    const [x, z, degrees] = layout[id]?.split(',').map(Number) || [info.x, info.z]
    const angle = degrees == null ? info.angle : (degrees * Math.PI) / 180
    shapes.push(footprint(id, x, z, angle, island.life.house ?? 1))
  }
  return shapes
}

export function createNavigation(radius = 0.216) {
  const grid = new Int8Array(count)
  const via = new Int32Array(count)
  const queue = new Int32Array(count)
  let blocks, dock, stamp
  function sync(state, incidental = []) {
    const life = state.life || {}
    const { layout = {}, hidden, treeTarget, tank, house } = life
    const key = JSON.stringify([
      layout,
      hidden,
      !!treeTarget,
      !!tank?.length,
      house,
      incidental,
      state.placed.filter((id) => decorations.includes(id)),
    ])
    if (stamp === key) return false
    stamp = key
    grid.fill(0)
    blocks = [...posts, ...incidental]
    dock = null
    for (const obstacle of placedShapes(state)) {
      const { id, x, z, angle } = obstacle
      if (id === 'jetty') {
        const dx = Math.sin(angle),
          dz = Math.cos(angle)
        dock = { x: x - 0.25 * dx, z: z - 0.25 * dz, dx, dz, width: 1.03, length: 2.22 }
      } else if (id !== 'towel') {
        // 猫能钻入伞下，行走时只需避让伞柄。
        if (id === 'umbrella') obstacle.radius = 0.08
        blocks.push(obstacle)
      }
    }
    return true
  }

  function land(x, z, extra = 0) {
    for (const bridge of decks) {
      const pass = corridor(x, z, bridge, radius + 0.13 + extra)
      if (pass !== undefined) return pass
    }
    const pier = dock && corridor(x, z, dock, radius + 0.094 + extra)
    return pier ?? !!districtAt(x, z)
  }

  function height(x, z) {
    if (dock && corridor(x, z, dock, 0)) return 0.341
    return pathHeight(x, z)
  }

  function area(x, z) {
    return deckAt(x, z)?.id ?? districtAt(x, z)?.id ?? null
  }

  function clear(ax, az, bx, bz, ignore, extra = 0) {
    const ray = { ax, az, bx, bz, radius: radius + extra }
    for (const part of blocks) {
      if (ignore && ignore === part.id) continue
      if (overlaps(part, ray)) return false
    }
    return true
  }

  function walkable(x, z) {
    return land(x, z) && clear(x, z, x, z)
  }

  // 压缩网格折线时不能削掉墙角。用连续的胶囊相交测试和岸线采样验证整条候选边。
  function line(a, b) {
    if (!clear(a.x, a.z, b.x, b.z)) return false
    const dx = b.x - a.x,
      dz = b.z - a.z
    const n = Math.ceil((Math.hypot(dx, dz) * 2) / cell)
    for (let i = 1; i < n; i++) {
      if (!land(a.x + (dx * i) / n, a.z + (dz * i) / n)) return false
    }
    return true
  }

  function free(i) {
    if (i < 0 || i >= count) return false
    if (!grid[i]) {
      const x = xAt(i),
        z = zAt(i)
      // 格点留出相邻采样之间的弦高，避免两点都能站、连线却刚好擦过圆角。
      grid[i] = land(x, z, 0.008) && clear(x, z, x, z, null, 0.008) ? 1 : -1
    }
    return grid[i] === 1
  }

  // 寻找被点击点附近可供站立的落点，也用于玩家把建筑放在角色脚下后的脱困。
  function closest(x, z, reach = 1.8, connected = false) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null
    const here = { x, z }
    if (!connected && walkable(x, z)) return here
    const cx = Math.round((x - x0) / cell),
      cz = Math.round((z - z0) / cell)
    const steps = Math.ceil(reach / cell)
    let dist = reach ** 2,
      best = null
    for (let d = 0; d <= steps && (d - 0.5) * cell <= Math.sqrt(dist); d++) {
      for (let u = -d; u <= d; u++) {
        for (let v = -d; v <= d; v++) {
          if (Math.max(Math.abs(u), Math.abs(v)) !== d) continue
          const i = (cz + v) * width + cx + u
          const px = xAt(i),
            pz = zAt(i)
          const next = (x - px) ** 2 + (z - pz) ** 2
          if (next > dist || !free(i)) continue
          const p = { x: px, z: pz, i }
          if (connected && !line(here, p)) continue
          best = p
          dist = next
        }
      }
    }
    return best
  }

  function findPath(start, end) {
    if (!walkable(start.x, start.z) || !walkable(end.x, end.z)) return null
    if (line(start, end)) return [end]
    const a = closest(start.x, start.z, 0.26, true)
    const b = closest(end.x, end.z, 0.26, true)
    if (!a || !b) return null
    via.fill(-1)
    let n = 0
    queue[n++] = a.i
    via[a.i] = a.i
    for (let cursor = 0; cursor < n && via[b.i] === -1; cursor++) {
      const i = queue[cursor]
      for (const step of directions) {
        const next = i + step
        if (via[next] !== -1 || !free(next)) continue
        if (Math.abs(step) !== 1 && Math.abs(step) !== width) {
          const side = Math.sign(step) * width
          if (
            (!free(i + side) || !free(next - side)) &&
            !line({ x: xAt(i), z: zAt(i) }, { x: xAt(next), z: zAt(next) })
          )
            continue
        }
        via[next] = i
        queue[n++] = next
      }
    }
    if (via[b.i] < 0) return null
    // 从终点回溯，一次尽可能多地跨过共线格，保留精确的起点和终点。
    const raw = [end]
    for (let i = b.i; ; i = via[i]) {
      raw.push({ x: xAt(i), z: zAt(i) })
      if (i === a.i) break
    }
    const result = []
    let from = start
    for (let i = raw.length - 1; i >= 0; ) {
      let j = i
      while (j > 0 && line(from, raw[j - 1])) j--
      if (!line(from, raw[j])) return null
      from = raw[j]
      result.push(from)
      i = j - 1
    }
    return result
  }
  function approach(start, end, district) {
    const [x, z] = islands[district].arrival
    const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
    const gate = { x, z }
    if (
      d(start, gate) > 0.15 &&
      d(end, gate) > 0.15 &&
      d(start, gate) + d(gate, end) < d(start, end) + 0.86
    ) {
      const toGate = findPath(start, gate)
      const onward = findPath(gate, end)
      if (toGate && onward) return [...toGate, ...onward]
    }
    return findPath(start, end)
  }

  // 岛间行走优先使用桥中心线。玩家在桥边发出指令时不用先反向折回岔路口。
  function route(start, end) {
    const a = area(start.x, start.z),
      b = area(end.x, end.z)
    if (a !== b && islands[a] && islands[b]) {
      const bridge = decks.find(({ from, to }) => (from === a && to === b) || (from === b && to === a))
      if (bridge) {
        const [entry, exit] = bridge.from === a ? [bridge.a, bridge.b] : [bridge.b, bridge.a]
        const head = { x: entry[0], z: entry[1] },
          tail = { x: exit[0], z: exit[1] }
        const first = approach(start, head, a)
        const last = approach(tail, end, b)
        if (first && last && line(head, tail)) return [...first, tail, ...last]
      }
    }
    return findPath(start, end)
  }

  // 只在规划这一次行程时给在座顾客让位，不把临时占位带进其他角色的格点缓存。
  function around(seats, plan) {
    if (!seats.length) return plan()
    const length = blocks.length
    try {
      for (const { x, z } of seats) blocks.push({ ax: x, az: z, bx: x, bz: z, radius: 0.38 })
      grid.fill(0)
      return plan()
    } finally {
      blocks.length = length
      grid.fill(0)
    }
  }

  // 改建可能恰好封住猫的初始位置。只在载入或布置变动时校验能否回到本岛通道。
  function landing(x, z) {
    const point = closest(x, z, 2.4)
    const [ax, az] = islands[nearestIsland(x, z)].arrival
    const fallback = closest(ax, az, 3)
    if (!point) return fallback
    if (!fallback || route(point, fallback)) return point
    return fallback
  }

  return { sync, walkable, line, route, around, closest, landing, clear, height, area }
}
