import * as T from 'three'
import { islands, nearestIsland } from './archipelago.js'
import { batch, group, oval, place, tau } from './shapes.js'

// 指尖碰到的是真实水面。特效没有拾取面，也不改变钓鱼、天气或图鉴状态。
export function createWaterTouch(scene, invalidate) {
  const root = group(scene, 0, 0, 0)
  const ring = new T.RingGeometry(0.945, 1, 52)
  const foam = new T.MeshBasicMaterial({ color: 0xe1fffa, transparent: true, depthWrite: false })
  const waves = Array.from({ length: 4 }, () => {
    const mesh = place(root, new T.Mesh(ring, foam.clone()), 0, 0.018, 0)
    mesh.rotation.x = -Math.PI / 2
    mesh.visible = false
    return mesh
  })
  const splash = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), foam, 7)
  const bead = new T.Object3D()
  splash.frustumCulled = false
  root.add(splash)

  const shape = new T.Group()
  oval(shape, 0xff8d35, 0, 0, 0, 0.223, 0.098, 0.082)
  oval(shape, 0xffedb4, 0.012, -0.041, 0, 0.192, 0.059, 0.071)
  for (const side of [-1, 1]) {
    oval(shape, 0xff592e, -0.236, 0.052 * side, 0, 0.099, 0.048, 0.018).rotation.z = -0.64 * side
    oval(shape, 0x1e3647, 0.121, 0.025, 0.068 * side, 0.021)
    oval(shape, 0xffb92c, -0.049, -0.022, 0.093 * side, 0.064, 0.027, 0.029).rotation.y = side * 0.45
  }
  const fish = place(root, batch(shape), 0, 0, 0)
  fish.castShadow = fish.receiveShadow = false
  root.traverse((part) => {
    part.raycast = () => {}
  })
  root.visible = false

  let first = 0,
    birth = 0,
    leap,
    nextLeap = 0,
    quiet
  function circle(x, z, at, scale) {
    const wave = waves[first++ % waves.length]
    wave.position.x = x
    wave.position.z = z
    wave.userData = { at, scale }
    wave.visible = true
  }

  function clear() {
    clearTimeout(quiet)
    leap = quiet = null
    nextLeap = 0
    root.visible = fish.visible = splash.visible = false
    for (const wave of waves) wave.visible = false
  }

  function touch(point, view, now, still) {
    clearTimeout(quiet)
    quiet = null
    birth = now
    const scale = T.MathUtils.clamp(view.pixelSize * 53, 0.16, 1.86)
    root.visible = true
    if (still) {
      // 只给一次静止的触点提示，避免为减少动态模式启动持续的动画帧。
      clear()
      root.visible = true
      circle(point.x, point.z, now - 0.16, scale)
      quiet = setTimeout(() => {
        clear()
        invalidate()
      }, 230)
      return
    }
    circle(point.x, point.z, now, scale)
    circle(point.x, point.z, now + 0.13, scale)
    splash.position.copy(point)
    splash.scale.setScalar(scale)
    // 朝远离岸边的方向跃出，一段时间只出一条小鱼。
    const shore = islands[nearestIsland(point.x, point.z)]
    const x = point.x - shore.x,
      z = point.z - shore.z
    if (now < nextLeap || Math.hypot(x / shore.rx, z / shore.rz) <= 1.15) return
    nextLeap = now + 2.2
    const m = view.camera.matrixWorld.elements
    const side = x * m[0] + z * m[2] > 0 ? 1 : -1
    const dx = m[0] * side,
      dz = m[2] * side
    // 再次点海面时，已跃出水面的小鱼仍沿自己的轨迹落水。
    leap = { x: point.x, z: point.z, dx, dz, start: now + 0.16, landed: false }
    fish.rotation.order = 'YXZ'
    fish.rotation.y = Math.atan2(-dz, dx)
    fish.scale.setScalar(scale)
  }

  function tick(now, still) {
    if (!root.visible) return
    if (still && !quiet) return clear()
    const elapsed = now - birth
    const t = leap ? (now - leap.start) / 0.62 : -1
    fish.visible = t >= 0 && t <= 1
    if (fish.visible) {
      const { x, z, dx, dz } = leap
      const scale = fish.scale.x
      fish.position.set(x + dx * scale * t, scale * (1.7 * t * (1 - t) - 0.11), z + dz * scale * t)
      fish.rotation.z = Math.atan(1.7 * (1 - 2 * t))
      if (!leap.landed && t >= 0.91) {
        leap.landed = true
        circle(x + dx * scale, z + dz * scale, now, scale)
      }
    }
    splash.visible = !still && elapsed < 0.48
    if (splash.visible) {
      for (let i = 0; i < splash.count; i++) {
        const p = Math.min(1, elapsed / (0.34 + 0.022 * i))
        const a = (i * tau) / splash.count
        const r = 0.039 * (1 - p * p)
        bead.position.set(
          Math.sin(a) * p * 0.45,
          p * (1 - p) * (0.8 + 0.41 * (i % 3)),
          Math.cos(a) * p * 0.45
        )
        bead.scale.set(r, r * 1.54, r)
        bead.updateMatrix()
        splash.setMatrixAt(i, bead.matrix)
      }
      splash.instanceMatrix.needsUpdate = true
    }
    for (const wave of waves) {
      if (!wave.visible) continue
      const p = (now - wave.userData.at) / 0.81
      wave.visible = p < 1
      wave.material.opacity = p < 0 ? 0 : 0.92 * (1 - p) ** 2
      wave.scale.setScalar(wave.userData.scale * (0.095 + Math.max(0, p) * (1.6 - p * 0.68)))
    }
    root.visible = fish.visible || splash.visible || waves.some((wave) => wave.visible)
  }

  return { touch, tick, clear }
}
