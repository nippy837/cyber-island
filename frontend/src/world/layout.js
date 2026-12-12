import * as T from 'three'

// 用场景单位表示草坪和摆件，保存时服务端会独立校验。
const footprints = { tent: 0.62, balloons: 0.23, windmill: 0.43 }

export function createEditor(root, decorations, camera, canvas, change, render) {
  const movable = decorations.filter(({ id }) => id in footprints)
  const ray = new T.Raycaster()
  const lawn = new T.Plane(new T.Vector3(0, 1, 0), -0.62)
  const point = new T.Vector3()
  const tile = new T.Matrix4()
  // 选址提示画在模型上方，否则手机上容易被帐篷、树冠和遮阳伞挡住。
  const guide = { transparent: true, depthTest: false, depthWrite: false, fog: false }
  const dots = new T.InstancedMesh(
    new T.CircleGeometry(0.049, 12).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ ...guide, color: 0xf4fffa, opacity: 0.85 }),
    700,
  )
  dots.frustumCulled = false
  const halo = new T.Mesh(
    new T.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ ...guide, color: 0x00a17e, opacity: 0.94 }),
  )
  dots.renderOrder = 20
  halo.renderOrder = 21
  halo.raycast = () => {}
  dots.visible = halo.visible = false
  root.add(dots, halo)
  const choices = []
  let selected, pose, layout
  function sync(state) {
    layout = state?.life?.layout ?? {}
    for (const entry of movable) {
      if (selected === entry) continue
      const [x, z, degrees] = layout[entry.id]?.split(',').map(Number) ?? entry.defaultPose
      entry.obj.position.x = x
      entry.obj.position.z = z
      entry.obj.rotation.y = T.MathUtils.degToRad(degrees)
    }
  }
  function allowed(x, z) {
    const r = footprints[selected.id]
    return (
      z >= 0.12 &&
      Math.hypot(x / (4.77 - r), (z + 0.32) / (3.25 - r)) <= 1 &&
      (z >= 0.34 + r || Math.abs(x - 0.3) >= 1.12 + r) &&
      (Math.abs(x - 1.97) >= 1.1 + r || Math.abs(z - 1.36) >= 0.4 + r) &&
      Math.hypot(x + 1.17, z - 1.41) >= 0.23 + r &&
      Math.hypot(x + 1.89, z + 0.46) >= 0.33 + r &&
      Math.hypot(x - 2.93, z + 0.68) >= 0.5 + r &&
      Math.abs(x) >= 0.2 + r &&
      movable.every(
        ({ id, obj }) =>
          selected.id === id || Math.hypot(x - obj.position.x, z - obj.position.z) >= r + footprints[id],
      )
    )
  }
  function update(x, z, degrees) {
    const { id, obj } = selected
    const valid = allowed(x, z)
    pose = { id, x, z, degrees, valid }
    obj.position.set(x, valid ? 0.64 : 0.74, z)
    obj.rotation.y = T.MathUtils.degToRad(degrees)
    halo.position.set(x, 0.665, z)
    halo.scale.setScalar(footprints[id] + 0.11)
    halo.material.color.set(valid ? 0x007564 : 0xdf4331)
    change(pose)
    render()
  }
  function end(state) {
    if (selected) selected.obj.position.y = 0.622
    selected = pose = null
    dots.visible = halo.visible = false
    sync(state)
    change(null)
    render()
  }
  function begin(id, state) {
    if (!state?.placed.includes(id) || !footprints[id]) return
    if (selected) end(state)
    selected = movable.find((row) => row.id === id)
    dots.visible = halo.visible = true
    choices.length = 0
    dots.count = 0
    for (let i = -21; i <= 21; ++i) {
      for (let j = 1; j <= 14; ++j) {
        if (!allowed(i / 5, j / 5)) continue
        choices.push({ x: i / 5, z: j / 5 })
        dots.setMatrixAt(dots.count++, tile.makeTranslation(i / 5, 0.635, j / 5))
      }
    }
    dots.instanceMatrix.needsUpdate = true
    const { position, rotation } = selected.obj
    update(position.x, position.z, (Math.round(T.MathUtils.radToDeg(rotation.y)) + 360) % 360)
  }
  function move(e) {
    if (!selected) return
    ray.setFromCamera(
      { x: (2 * e.clientX) / canvas.clientWidth - 1, y: 1 - (2 * e.clientY) / canvas.clientHeight },
      camera,
    )
    if (!ray.ray.intersectPlane(lawn, point)) return
    const x = T.MathUtils.clamp(Math.round(point.x * 10) / 10, -4.6, 4.6)
    const z = T.MathUtils.clamp(Math.round(point.z * 10) / 10, -2.8, 3.2)
    if (allowed(x, z)) return update(x, z, pose.degrees)
    // 轻微偏离边界时，吸附到手指附近最近的可用点。距离过远则明确提示不可放置。
    let best = e.pointerType === 'touch' ? 0.34 : 0.16
    let nearest
    for (const choice of choices) {
      const distance = Math.hypot(x - choice.x, z - choice.z)
      if (distance < best) {
        nearest = choice
        best = distance
      }
    }
    update(nearest?.x ?? x, nearest?.z ?? z, pose.degrees)
  }
  return {
    sync,
    begin,
    end,
    move,
    active: () => !!selected,
    rotate: () => pose && update(pose.x, pose.z, (pose.degrees + 45) % 360),
  }
}
