import * as T from 'three'
import placements from '../decor/placements.json' with { type: 'json' }
import { districts, bridges, islands } from './archipelago.js'
import { nearIsland, sand } from '../decor/placement.js'
import { group, place } from './shapes.js'

const { sin, cos, atan2, hypot, PI } = Math
const { clamp, smoothstep } = T.MathUtils

// 只在起航时检查航线。无论船头停泊时朝向哪里，都先调头驶向外海、避开沿途的礁台。
export function passage(anchors) {
  const {
    position: { x, z },
    rotation,
  } = anchors.boat
  const obstacles = []
  for (const [id, place] of Object.entries(placements)) {
    const obj = anchors[id]
    if (!obj?.visible) continue
    if (place.zone === 'islet')
      obstacles.push([obj.position.x, obj.position.z, place.radius + (place.span || 0) + 0.51])
    if (place.zone === 'dock') {
      for (const d of [0, 1, 2]) {
        const p = obj.localToWorld(new T.Vector3(0, 0, d))
        obstacles.push([p.x, p.z, 1.09])
      }
    }
  }
  for (const { a, b, width } of bridges) {
    const count = Math.ceil((hypot(b[0] - a[0], b[1] - a[1]) / width) * 2)
    for (let i = 0; i <= count; i++) {
      obstacles.push([
        a[0] + ((b[0] - a[0]) * i) / count,
        a[1] + ((b[1] - a[1]) * i) / count,
        width / 2 + 0.61,
      ])
    }
  }
  let score = -Infinity,
    turn = 0
  const origin = islands[nearIsland(x, z)]
  const outward = atan2(origin.z - z, x - origin.x)
  for (let i = -16; i <= 16; i++) {
    const heading = outward + (i * PI) / 24
    const yaw = atan2(sin(heading - rotation.y), cos(heading - rotation.y))
    let clearance = 1
    for (const [cx, cz, r] of obstacles) {
      const dx = cx - x,
        dz = cz - z
      const d = dx * cos(heading) - dz * sin(heading)
      if (d <= 0) continue
      clearance = Math.min(clearance, hypot(dx - d * cos(heading), dz + d * sin(heading)) - r)
    }
    // 船可停在任一岸边，夹在两岛之间时也不能朝着另一片陆地出航。
    for (const area of districts) {
      for (let d = 0.4; d <= 10.4; d += 0.36) {
        const edge = sand(x + d * cos(heading), z - d * sin(heading), area, -0.51)
        clearance = Math.min(clearance, (edge - 1) * area.rz)
      }
    }
    const weight = clamp(clearance, -2, 0.32) * 7 - Math.abs(yaw) * 0.3 - Math.abs(i) * 0.064
    if (weight > score) {
      score = weight
      turn = yaw
    }
  }
  return turn
}

// 泊位是布局锚点，船体只做局部起伏、转向和加速。恢复或切岛时无需记住旧泊位。
export function createVoyage(scene, anchors) {
  const berth = anchors.boat
  const boat = berth.getObjectByName('boatHull')
  const mast = new T.Vector3()
  const wake = group(scene, 0, 0.025, 0)
  wake.visible = false
  const foam = new T.MeshBasicMaterial({ color: 0xe3ffff, transparent: true, depthWrite: false })
  const trail = new T.SphereGeometry(1, 10, 6)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const bubble = place(wake, new T.Mesh(trail, foam), 0, 0, side * (0.19 + 0.105 * i), side * 0.25)
      bubble.scale.set(0.39 - i * 0.035, 0.014, 0.071 - i * 0.01)
      bubble.raycast = () => {}
    }
  }
  let departure = null
  let turn = 0
  return {
    start() {
      if (departure !== null || !berth.visible) return
      turn = passage(anchors)
      departure = performance.now()
    },
    reset() {
      departure = null
      turn = 0
      boat.visible = true
      boat.position.setScalar(0)
      boat.rotation.set(0, 0, 0)
      wake.visible = false
    },
    tick(now, time, still, amount) {
      const progress = departure === null ? 0 : still ? 1 : clamp((now - departure) / 800, 0, 1)
      boat.visible = amount > 0 && progress < 1
      wake.visible = boat.visible && progress > 0
      if (!boat.visible) return
      const yaw = turn * smoothstep(progress, 0, 0.39)
      const run = Math.max(0, (progress - 0.14) / 0.86)
      const distance = run * (1.4 + 8.6 * run)
      boat.position.x = distance * cos(yaw)
      boat.position.z = -distance * sin(yaw)
      boat.position.y = cos(time * 1.72) * 0.049 + 0.079 * sin(progress * PI)
      boat.rotation.set(0, yaw, sin(time * 1.72) * 0.06 + 0.115 * sin(progress * PI))
      if (wake.visible) {
        boat.getWorldPosition(wake.position)
        wake.position.y = 0.025
        wake.rotation.y = berth.rotation.y + yaw
        wake.scale.setScalar(Math.min(1, distance / 2.8))
        foam.opacity = 0.79 * (1 - smoothstep(progress, 0.68, 1))
        wake.children.forEach((bubble, i) => {
          bubble.position.x = -0.54 - (i % 5) * 0.56 + 0.09 * sin(i + progress * 22)
        })
      }
    },
    marker(project) {
      if (!berth.visible || !boat.visible || departure !== null || berth.scale.x < 0.99) return null
      berth.localToWorld(mast.set(0.08, 2.02, 0.03))
      return project(mast.x, mast.y, mast.z)
    },
  }
}
