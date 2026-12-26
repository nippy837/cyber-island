import * as T from 'three'
import { sand, turf } from '../decor/placement.js'
import defaults from '../decor/placements.json' with { type: 'json' }
import { box, cylinder, batch } from './shapes.js'
import { cocoa, sides } from './lifeShapes.js'

const { sin, cos, atan2 } = Math
const spacing = 0.155
const capacity = 24

// 向主岛开一条通道，取最靠岸的空角作为桥头，避免斜穿菜畦。旋转菜园时作物和木栅栏照常转动。
function landing(x, y, z, angle) {
  const yaw = atan2(-x * 0.69, -z)
  const turn = yaw - angle
  const left = sin(turn) < 0
  const back = cos(turn) < 0
  const u = (left ? -1 : 1) * (back ? 1.004 : 0.93)
  const v = back ? -0.57 : 0.59
  const startX = x + u * cos(angle) + v * sin(angle)
  const startZ = z + v * cos(angle) - u * sin(angle)
  const dx = sin(yaw),
    dz = cos(yaw)
  const boards = []
  for (let i = 0; i < capacity; i++) {
    const px = startX + dx * spacing * i
    const pz = startZ + dz * spacing * i
    const grass = turf(px, pz)
    const rise = Math.min(5, i) * 0.025
    const base = 0.23 + 0.39 * (1 - T.MathUtils.smoothstep(grass, 0.972, 1.036))
    boards.push(Math.max(0.32 + rise, base - 0.025))
    if (i >= 4 && (sand(px, pz) <= 0.878 || grass < 1)) break
  }
  // 岸边是陡坎，提前起坡，避免突然悬空一节。镜头沿菜地的切线看小猫，留出两侧作物。
  for (let i = boards.length - 2; i >= 0; i--) boards[i] = Math.max(boards[i], boards[i + 1] - 0.061)
  const face = atan2(startX - x, startZ - z) + (left === back ? -2.08 : 2.08)
  return {
    x: startX,
    y,
    z: startZ,
    dx,
    dz,
    yaw,
    boards,
    face,
    localX: u,
    localZ: v,
    turn,
  }
}

const { x, z, angle } = defaults.garden
export const initialLanding = landing(x, 0, z, angle)

// 脚底和镜头使用实际桥板的坐标和高度。板与板间只在脚掌越过边缘时过渡。
export function bridgePoint(bridge, out, distance, side = 0) {
  const { x, y, z, dx, dz, boards } = bridge
  const board = T.MathUtils.clamp(distance / spacing, 0, boards.length - 1)
  const i = Math.floor(board)
  const h = T.MathUtils.lerp(
    boards[i],
    boards[i + 1] ?? boards[i],
    T.MathUtils.smoothstep(board - i, 0.282, 0.718)
  )
  return out.set(x + dx * distance + dz * side, y + h + 0.039, z + dz * distance - dx * side)
}

export function createBridge(root) {
  const p = new T.Group()
  box(p, 0xf3b170, 0, 0, 0, 0.48, 0.077, 0.147, 0.012)
  for (const s of sides) {
    box(p, 0x9e6442, s * 0.17, -0.078, 0, 0.072, 0.12, 0.179, 0.006)
    cylinder(p, cocoa, s * 0.19, 0.041, 0, 0.012, 0.012, 0.009, 6)
  }
  const plank = batch(p)
  const walk = new T.InstancedMesh(plank.geometry, plank.material, capacity)
  walk.userData.part = 'area:garden'
  walk.userData.climate = 'jetty'
  walk.castShadow = walk.receiveShadow = true
  const tile = new T.Matrix4()
  const stain = new T.Color(0.87, 0.67, 0.55)
  const wood = new T.Color(1, 1, 1)
  for (let i = 0; i < capacity; i++) walk.setColorAt(i, i % 2 ? wood : stain)
  root.add(walk)
  let lastX, lastY, lastZ, lastAngle
  return () => {
    const { x, y, z } = root.position
    const angle = root.rotation.y
    if (lastX === x && lastY === y && lastZ === z && lastAngle === angle) return
    lastX = x
    lastY = y
    lastZ = z
    lastAngle = angle
    const info = landing(x, y, z, angle)
    root.userData.bridge = info
    walk.position.set(info.localX, 0, info.localZ)
    walk.rotation.y = info.turn
    walk.count = info.boards.length
    info.boards.forEach((h, i) => {
      walk.setMatrixAt(i, tile.makeTranslation(0, h, i * spacing))
    })
    walk.instanceMatrix.needsUpdate = true
    walk.computeBoundingSphere()
  }
}
