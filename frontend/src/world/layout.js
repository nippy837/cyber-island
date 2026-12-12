import * as T from 'three'
import { decorations, pines, apples } from '../decor/furnishings.js'
import { isMemorial } from '../life/goalTree.js'
import { memorialTree } from './memorial.js'

// 草坪坐标、占地半径和 Java 的 LayoutService 保持一致，保存时再由服务端校验。
const footprints = {
  tent: 0.62,
  balloons: 0.23,
  windmill: 0.43,
  throne: 0.56,
  house: 1.16,
  tree0: 0.47,
  tree1: 0.39,
}
const radius = (id) =>
  isMemorial(id) ? 0.34 : pines.includes(id) ? 0.23 : apples.includes(id) ? 0.14 : footprints[id]
const height = 0.62

export function createEditor(root, entries, camera, canvas, change, render) {
  const movable = new Map(entries.filter((e) => radius(e.id)).map((e) => [e.id, e]))
  const ray = new T.Raycaster()
  const lawn = new T.Plane(new T.Vector3(0, 1, 0), -height)
  const point = new T.Vector3()
  const tile = new T.Matrix4()
  const guide = { transparent: true, depthTest: false, depthWrite: false, fog: false }
  const dots = new T.InstancedMesh(
    new T.CircleGeometry(0.037, 10).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ ...guide, color: 0xffffff, opacity: 0.54 }),
    1100,
  )
  dots.frustumCulled = false
  const halo = new T.Mesh(
    new T.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ ...guide, color: 0x00a17e, opacity: 0.94 }),
  )
  dots.renderOrder = 20
  halo.renderOrder = 21
  halo.raycast = () => {}
  dots.visible = halo.visible = false
  root.add(dots, halo)
  const choices = []
  let selected, pose, occupied
  let template

  function growMemorial(id) {
    template ??= memorialTree()
    const obj = template.clone()
    obj.userData.part = id
    obj.position.set(-2.84, height, 0.24)
    root.add(obj)
    movable.set(id, { id, obj })
  }

  // 枝头苹果跟随果树。移到草地后只改变父节点和位置，仍沿用原来的成熟时间。
  function sync(state) {
    const layout = state.life?.layout ?? {}
    for (const id of Object.keys(layout)) {
      if (isMemorial(id) && !movable.has(id)) growMemorial(id)
    }
    for (const entry of movable.values()) {
      if (selected === entry) continue
      const { id, obj, tree, defaultPose } = entry
      if (isMemorial(id) && !layout[id]) {
        root.remove(obj)
        movable.delete(id)
        continue
      }
      const branch = tree && !layout[id] ? movable.get(tree).obj : null
      const parent = branch || root
      if (obj.parent !== parent) parent.add(obj)
      const [x, z, degrees] = layout[id]?.split(',').map(Number) ?? defaultPose
      obj.position.set(x, branch ? 0 : height, z)
      obj.rotation.y = T.MathUtils.degToRad(degrees)
      if (!decorations.includes(id)) obj.visible = !state.life?.hidden?.includes(id)
    }
  }

  function allowed(x, z) {
    const r = radius(selected.id)
    return (
      Math.hypot(x / (4.66 - r), (z + 0.31) / (3.37 - r)) <= 1 &&
      Math.hypot(x + 3.03, z + 1.25) >= 0.65 + r &&
      Math.hypot(x + 1.17, z - 1.41) >= 0.2 + r &&
      (Math.abs(x - 1.97) >= 1.1 + r || Math.abs(z - 1.36) >= 0.39 + r) &&
      occupied.every((other) => Math.hypot(x - other.x, z - other.z) >= r + other.r)
    )
  }

  function update(x, z, degrees) {
    const { id, obj } = selected
    const valid = allowed(x, z)
    pose = { id, x, z, degrees, valid }
    obj.position.set(x, valid ? height : height + 0.09, z)
    obj.rotation.y = T.MathUtils.degToRad(degrees)
    halo.position.set(x, height + 0.015, z)
    halo.scale.setScalar(Math.max(0.36, radius(id) + 0.1))
    halo.material.color.set(valid ? 0x007564 : 0xdf4331)
    change(pose)
    render()
  }

  function end(state) {
    if (selected) {
      selected.obj.userData.editing = false
      if (decorations.includes(selected.id) && !state.placed.includes(selected.id)) {
        selected.obj.visible = false
        selected.amount = 0
      }
    }
    selected = pose = null
    dots.visible = halo.visible = false
    sync(state)
    change(null)
    render()
  }

  // 指尖稍微偏离可放区域时吸附到最近的白点，位置不合适时明确显示红圈。
  function snap(x, z, limit, degrees) {
    if (!allowed(x, z)) {
      let nearest
      for (const choice of choices) {
        const d = Math.hypot(x - choice.x, z - choice.z)
        if (d < limit) {
          nearest = choice
          limit = d
        }
      }
      if (nearest) return update(nearest.x, nearest.z, degrees)
    }
    update(x, z, degrees)
  }

  function begin(id, state) {
    if (isMemorial(id) && !movable.has(id) && state) growMemorial(id)
    if (!movable.has(id) || !state || (decorations.includes(id) && !state.owned?.includes(id))) return
    if (selected) end(state)
    selected = movable.get(id)
    occupied = []
    for (const entry of movable.values()) {
      if (entry === selected || entry.obj.parent !== root) continue
      if (decorations.includes(entry.id) ? !state.placed.includes(entry.id) : !entry.obj.visible) continue
      const { x, z } = entry.obj.position
      occupied.push({ x, z, r: radius(entry.id) })
    }
    dots.visible = halo.visible = true
    choices.length = 0
    dots.count = 0
    for (let i = -18; i <= 18; i++) {
      for (let j = -14; j <= 12; j++) {
        const x = i / 4,
          z = j / 4
        if (!allowed(x, z)) continue
        choices.push({ x, z })
        dots.setMatrixAt(dots.count++, tile.makeTranslation(x, height + 0.01, z))
      }
    }
    dots.instanceMatrix.needsUpdate = true
    const { obj } = selected
    obj.visible = true
    obj.userData.editing = true
    if (obj.parent !== root) {
      obj.getWorldPosition(point)
      root.add(obj)
      obj.position.copy(point)
    }
    const { position, rotation } = obj
    const degrees = (Math.round(T.MathUtils.radToDeg(rotation.y)) + 360) % 360
    snap(+position.x.toFixed(2), +position.z.toFixed(2), Infinity, degrees)
  }

  function move(e, offset) {
    if (!selected) return
    const rect = canvas.getBoundingClientRect()
    const x = e.clientX - rect.left + (offset?.x || 0),
      y = e.clientY - rect.top + (offset?.y || 0)
    ray.setFromCamera({ x: (2 * x) / rect.width - 1, y: 1 - (2 * y) / rect.height }, camera)
    if (!ray.ray.intersectPlane(lawn, point)) return
    const step = (v) => Math.round(T.MathUtils.clamp(v, -5, 5) * 10) / 10
    snap(step(point.x), step(point.z), e.pointerType === 'touch' ? 0.36 : 0.19, pose.degrees)
  }
  return {
    sync,
    begin,
    end,
    move,
    active: () => !!selected,
    has: (id) => movable.has(id),
    current: () => pose,
    rotate: () => pose && update(pose.x, pose.z, (pose.degrees + 45) % 360),
  }
}
