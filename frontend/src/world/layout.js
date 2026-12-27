import * as T from 'three'
import { decorations, stored, unlocked } from '../decor/furnishings.js'
import {
  definition,
  degreesOf,
  footprint,
  onGrass,
  onTerrain,
  overlaps,
  precise,
  radial,
  reserved,
  roomPlan,
  waterBounds,
} from '../decor/placement.js'
import { isMemorial } from '../life/goalTree.js'
import { memorialTree } from './memorial.js'

const lawn = 0.62
const sandLevel = 0.233
const grid = {
  minX: Math.floor(waterBounds.left * 4),
  maxX: Math.ceil(waterBounds.right * 4),
  minZ: Math.floor(waterBounds.top * 4),
  maxZ: Math.ceil(waterBounds.bottom * 4),
}
const { degToRad } = T.MathUtils
const free = new T.Color(0xffffff)
const shared = new T.Color(0xffbb36)
const color = { ready: 0x007564, occupied: 0xd78104, invalid: 0xdf4331 }

// 长按和点击共用拾取结果。轻点仍进入原来的互动，长按拖动所属建筑。
function target(part) {
  if (!part) return part
  if (part === 'area:garden') return 'garden'
  if (part === 'serviceSign') return 'foodCart'
  if (part.startsWith('stool:')) return part.split(':')[1]
  if (part.startsWith('bed:')) return 'garden'
  if (/^(flower|plot)\d+$/.test(part)) return 'plots'
  if (part === 'beacon' || part === 'flag') return 'lighthouse'
  if (part === 'lifebuoy' || part === 'bobber') return 'jetty'
  return part
}

function elevation(entry, x, z) {
  if (definition(entry.id).zone === 'beach') {
    if (onGrass(x, z)) return lawn
    return entry.base === lawn ? sandLevel : entry.base
  }
  return entry.base
}

function guideY(entry, x, z) {
  const { zone } = definition(entry.id)
  if (zone === 'dock') return 0.35
  if (zone === 'islet') return entry.id === 'tank' ? 0.25 : 0.33
  return elevation(entry, x, z)
}

export function createEditor(root, entries, camera, canvas, change, render) {
  const movable = new Map()
  for (const entry of entries) {
    if (!definition(entry.id)) continue
    entry.base = entry.tree ? lawn : entry.obj.position.y
    movable.set(entry.id, entry)
  }
  const ray = new T.Raycaster()
  const plane = new T.Plane(new T.Vector3(0, 1, 0))
  const point = new T.Vector3()
  const tile = new T.Matrix4()
  const guide = { transparent: true, depthTest: false, depthWrite: false, fog: false }
  const dots = new T.InstancedMesh(
    new T.CircleGeometry(0.04, 10).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ ...guide, opacity: 0.64 }),
    (grid.maxX - grid.minX + 1) * (grid.maxZ - grid.minZ + 1)
  )
  const halo = new T.InstancedMesh(
    new T.RingGeometry(0.91, 1, 64).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ ...guide, opacity: 0.94 }),
    12
  )
  dots.renderOrder = 20
  halo.renderOrder = 21
  halo.raycast = dots.raycast = () => {}
  halo.frustumCulled = dots.frustumCulled = false
  dots.visible = halo.visible = false
  root.add(dots, halo)

  let selected, pose, template, source
  let occupied = []
  const choices = []
  const preview = []

  function growMemorial(id) {
    template ??= memorialTree()
    const obj = template.clone()
    obj.userData.part = id
    const { x, z } = definition(id)
    obj.position.set(x, lawn, z)
    root.add(obj)
    movable.set(id, { id, obj, base: lawn, defaultPose: [x, z, 0] })
  }

  // 枝头苹果跟随原树。菜园、纪念树和鱼缸的显隐由生活模块决定。
  function sync(state) {
    const layout = state.life?.layout ?? {}
    for (const id of Object.keys(layout)) {
      if (isMemorial(id) && !movable.has(id)) growMemorial(id)
    }
    for (const entry of movable.values()) {
      const { id, obj, tree, defaultPose } = entry
      if (obj.userData.editing) continue
      if (isMemorial(id) && !layout[id]) {
        root.remove(obj)
        movable.delete(id)
        continue
      }
      const branch = tree && !layout[id] ? movable.get(tree).obj : null
      const parent = branch || root
      if (obj.parent !== parent) parent.add(obj)
      const [x, z, degrees] = layout[id]?.split(',').map(Number) ?? defaultPose
      obj.position.set(x, branch ? 0 : elevation(entry, x, z), z)
      obj.rotation.y = degToRad(degrees)
      if (!decorations.includes(id) && definition(id).zone !== 'islet') {
        obj.visible = !state.life?.hidden?.includes(id)
      }
    }
  }

  function position(entry, move) {
    const { x, z, degrees } = move
    entry.obj.position.set(x, elevation(entry, x, z), z)
    entry.obj.rotation.y = degToRad(degrees)
  }

  function showRing(index, move) {
    const { id, x, z, degrees } = move
    const { radius, span = 0, offset = 0, zone } = definition(id)
    const dock = zone === 'dock'
    const width = Math.max(0.29, radius + 0.08)
    const y = guideY(movable.get(id), x, z)
    const angle = degToRad(degrees)
    const dx = dock ? Math.sin(angle) : Math.cos(angle)
    const dz = dock ? Math.cos(angle) : -Math.sin(angle)
    const shift = dock ? 1.015 : offset
    tile.makeRotationY(dock ? angle - Math.PI / 2 : angle)
    tile.scale(point.set(width + (dock ? 1.015 : span), 1, width))
    tile.setPosition(x + dx * shift, y + 0.015, z + dz * shift)
    halo.setMatrixAt(index, tile)
  }

  function publish(next) {
    pose = next
    const { valid, blocked, plan = [] } = pose
    halo.material.color.set(valid ? color.ready : blocked ? color.occupied : color.invalid)
    halo.count = 1 + plan.length
    showRing(0, pose)
    plan.forEach((move, i) => showRing(i + 1, move))
    halo.instanceMatrix.needsUpdate = true
    change(pose)
    render()
  }

  function clearPreview() {
    for (const { entry, previous } of preview) {
      entry.obj.userData.editing = false
      entry.obj.position.copy(previous.position)
      entry.obj.rotation.y = previous.angle
    }
    preview.length = 0
  }

  function inspect(x, z, degrees) {
    const { id } = selected
    const shape = footprint(id, x, z, degToRad(degrees))
    const fits = onTerrain(shape)
    const blocked = fits ? occupied.find((other) => overlaps(shape, other)) : null
    return { id, x, z, y: guideY(selected, x, z), degrees, valid: fits && !blocked, blocked: blocked?.id }
  }

  function update(next) {
    clearPreview()
    position(selected, next)
    if (!next.valid && !next.blocked) {
      next.reserved = reserved(footprint(next.id, next.x, next.z, degToRad(next.degrees)))
    }
    publish(next)
  }

  function makeRoom() {
    if (!pose?.blocked) return
    const next = footprint(pose.id, pose.x, pose.z, degToRad(pose.degrees))
    const plan = roomPlan(next, occupied, source)
    if (!plan) return publish({ ...pose, blocked: null, full: true })
    for (const move of plan) {
      const entry = movable.get(move.id)
      const obj = entry.obj
      preview.push({ entry, previous: { position: obj.position.clone(), angle: obj.rotation.y } })
      obj.userData.editing = true
      position(entry, move)
    }
    publish({ ...pose, blocked: null, valid: true, plan })
  }

  function end(state) {
    clearPreview()
    if (selected) {
      selected.obj.userData.editing = false
      if (decorations.includes(selected.id) && !state.placed.includes(selected.id)) {
        selected.obj.visible = false
        selected.amount = 0
      }
    }
    selected = pose = source = null
    occupied.length = choices.length = 0
    dots.visible = halo.visible = false
    sync(state)
    change(null)
    render()
  }

  // 码头跟着岸线转向。用户仍可在两侧各微调 35°。
  function heading(x, z, angle) {
    return selected.id === 'jetty' ? (radial(x, z) + angle + 360) % 360 : angle
  }

  function markChoices(angle) {
    choices.length = dots.count = 0
    for (let i = grid.minX; i <= grid.maxX; i++) {
      for (let j = grid.minZ; j <= grid.maxZ; j++) {
        const x = i / 4,
          z = j / 4
        const next = inspect(x, z, heading(x, z, angle))
        if (!next.valid && !next.blocked) continue
        choices.push(next)
        const size = next.valid ? 1 : 0.72
        tile.makeScale(size, 1, size).setPosition(x, next.y + 0.01, z)
        dots.setColorAt(dots.count, next.valid ? free : shared)
        dots.setMatrixAt(dots.count++, tile)
      }
    }
    dots.instanceMatrix.needsUpdate = true
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true
  }

  // 地形以外只吸附到指尖附近。与邻居重叠时不擅自挪动，要先看过让位预览。
  function snap(x, z, limit, angle) {
    let next = inspect(x, z, heading(x, z, angle))
    if (!next.valid && (limit === Infinity || !next.blocked)) {
      for (const choice of choices) {
        if (choice.blocked) continue
        const distance = Math.hypot(x - choice.x, z - choice.z)
        if (distance < limit) {
          next = { ...choice, degrees: heading(choice.x, choice.z, angle) }
          limit = distance
        }
      }
    }
    update(next)
  }

  function begin(part, state) {
    const id = target(part)
    if (!state || !unlocked(state, id)) return
    if (selected) end(state)
    if (isMemorial(id) && !movable.has(id)) growMemorial(id)
    if (!movable.has(id)) return
    selected = movable.get(id)
    occupied = []
    for (const entry of movable.values()) {
      if (entry === selected || entry.obj.parent !== root) continue
      if (stored(state, entry.id) || !unlocked(state, entry.id)) continue
      const { position, rotation } = entry.obj
      occupied.push(footprint(entry.id, position.x, position.z, rotation.y))
    }
    dots.visible = halo.visible = true
    const { obj } = selected
    source = !stored(state, id) && obj.parent === root ? obj.position.clone() : null
    obj.visible = true
    obj.userData.editing = true
    if (obj.parent !== root) {
      obj.getWorldPosition(point)
      root.add(obj)
      obj.position.copy(point)
    }
    const x = precise(obj.position.x),
      z = precise(obj.position.z)
    const yaw = degreesOf(obj.rotation.y)
    const angle = id === 'jetty' ? ((yaw - radial(x, z) + 540) % 360) - 180 : yaw
    markChoices(angle)
    snap(x, z, source ? 0 : Infinity, angle)
  }

  function rotation() {
    return selected.id === 'jetty'
      ? ((pose.degrees - radial(pose.x, pose.z) + 540) % 360) - 180
      : pose.degrees
  }

  function move(e, offset) {
    if (!pose) return
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left + (offset?.x || 0)
    const y = e.clientY - rect.top + (offset?.y || 0)
    ray.setFromCamera({ x: (2 * x) / rect.width - 1, y: 1 - (2 * y) / rect.height }, camera)
    plane.constant = -pose.y
    if (!ray.ray.intersectPlane(plane, point)) return
    // 沙滩物件可以摆上草坪。换层后重新投射一次，避免拖动时跳到手指外。
    const nextHeight = guideY(selected, point.x, point.z)
    if (nextHeight !== pose.y) {
      plane.constant = -nextHeight
      ray.ray.intersectPlane(plane, point)
    }
    snap(precise(point.x), precise(point.z), e.pointerType === 'touch' ? 0.42 : 0.23, rotation())
  }

  function rotate(value) {
    if (!pose) return
    const angle =
      value ??
      (selected.id === 'jetty' ? (rotation() >= 20 ? -30 : rotation() + 15) : (rotation() + 45) % 360)
    const { x, z } = pose
    if (definition(selected.id).span || selected.id === 'jetty') markChoices(angle)
    update(inspect(x, z, heading(x, z, angle)))
  }

  return {
    sync,
    begin,
    end,
    move,
    rotate,
    target,
    makeRoom,
    active: () => !!selected,
    has: (part) => movable.has(target(part)),
    current: () => pose,
  }
}
