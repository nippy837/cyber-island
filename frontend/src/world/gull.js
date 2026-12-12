import * as T from 'three'
import { batch, box, cylinder, group, oval, place, ring } from './shapes.js'

const cream = 0xfffdf0
const dark = 0x293d59
const orange = 0xff9915
const sand = new T.Vector3(1.87, 0.249, 3.04)
const release = new T.Vector3(2.78, 1.98, 3.04)
const circuit = 5.6

// 鸟的原点在喙尖。身体侧倾、翅膀扇动时，礼物仍然衔在嘴中。
function makeGull(parent) {
  const bird = group(parent, 0, 0, 0)
  const body = new T.Group()
  oval(body, cream, 0, 0, -0.61, 0.195, 0.185, 0.378)
  oval(body, cream, 0, 0.128, -0.331, 0.209, 0.208, 0.209)
  oval(body, orange, 0, 0.089, -0.09, 0.069, 0.046, 0.131).rotation.x = 0.34
  oval(body, 0xe9690a, 0, 0.05, -0.086, 0.054, 0.024, 0.11).rotation.x = 0.23
  const wings = []
  for (const side of [-1, 1]) {
    oval(body, dark, side * 0.147, 0.143, -0.182, 0.036)
    oval(body, 0xffffff, side * 0.158, 0.157, -0.153, 0.011)
    oval(body, 0xffac81, side * 0.164, 0.084, -0.215, 0.035, 0.016, 0.036)
    oval(body, cream, side * 0.08, 0.058, -0.974, 0.091, 0.035, 0.221).rotation.y = -side * 0.293
    oval(body, orange, side * 0.079, -0.103, -0.9, 0.046, 0.025, 0.096)
    const shoulder = group(bird, side * 0.11, 0.064, -0.58)
    const inside = new T.Group()
    oval(inside, 0xebf4fb, side * 0.198, 0, 0, 0.323, 0.064, 0.171)
    shoulder.add(batch(inside))
    const outside = new T.Group()
    for (let j = 0; j < 4; j++) {
      oval(
        outside,
        j < 2 ? dark : 0x9cb5c9,
        side * (0.255 - j * 0.051),
        -0.011,
        -0.058 - j * 0.047,
        0.285 - j * 0.039,
        0.036,
        0.072,
      ).rotation.y = side * 0.48
    }
    oval(outside, 0xd4e4ed, side * 0.109, 0.014, -0.04, 0.235, 0.046, 0.134).rotation.y = side * 0.31
    const wrist = place(shoulder, batch(outside), side * 0.39, 0, 0.023)
    wings.push({ shoulder, wrist, side })
  }
  bird.add(batch(body))
  return {
    bird,
    flap(t) {
      const beat = t * 10.6
      const effort = 0.22 + 0.78 * (0.5 + 0.5 * Math.cos(2.4 * t))
      for (const { shoulder, wrist, side } of wings) {
        shoulder.rotation.z = side * (0.28 + Math.sin(beat) * 0.56 * effort)
        wrist.rotation.z = side * (-0.39 + Math.sin(beat - 1.15) * 0.57 * effort)
      }
    },
  }
}

function fries(root) {
  const carton = cylinder(root, 0xf44435, 0, 0.176, 0, 0.238, 0.177, 0.35, 12)
  carton.scale.z = 0.62
  ring(root, cream, 0, 0.35, 0, 0.235, 0.018).scale.y = 0.62
  oval(root, 0xffd348, 0, 0.184, 0.129, 0.083, 0.086, 0.024)
  for (let i = -2; i <= 2; i++) {
    box(
      root,
      i % 2 ? 0xffbe12 : 0xffdf5a,
      i * 0.078,
      0.441,
      (i % 2) * 0.041,
      0.063,
      0.43 - Math.abs(i) * 0.058,
      0.072,
      0.014,
    ).rotation.z = -i * 0.126
  }
}

function crumbs(root) {
  const slice = group(root, -0.023, 0.06, -0.036)
  slice.rotation.z = 0.13
  box(slice, 0xbf5b22, 0, 0.198, 0, 0.414, 0.426, 0.212, 0.065)
  oval(slice, 0xd77629, 0, 0.352, 0, 0.258, 0.173, 0.132)
  box(slice, 0xffdf91, 0, 0.187, 0.077, 0.333, 0.333, 0.089, 0.044)
  oval(slice, 0xffdf91, 0, 0.336, 0.061, 0.213, 0.137, 0.083)
  for (const [x, y] of [
    [-0.087, 0.27],
    [0.07, 0.105],
    [0.109, 0.332],
  ]) {
    oval(slice, 0xeeac5a, x, y, 0.127, 0.03, 0.02, 0.018)
  }
  for (const [x, z, r] of [
    [0.235, 0.114, 0.071],
    [-0.149, 0.151, 0.047],
    [0.067, 0.18, 0.055],
  ]) {
    oval(root, 0xe79b3f, x, r * 0.75, z, r, r, r, true)
  }
}

function rod(root) {
  const pole = group(root, -0.241, 0.026, 0)
  pole.rotation.z = -0.534
  cylinder(pole, 0x70401b, 0, 0.123, 0, 0.052, 0.05, 0.246)
  cylinder(pole, 0x155788, 0, 0.57, 0, 0.019, 0.039, 0.725)
  for (const y of [0.251, 0.514, 0.803, 0.912]) cylinder(pole, orange, 0, y, 0, 0.042, 0.042, 0.042)
  cylinder(pole, dark, 0.068, 0.214, 0.054, 0.099, 0.099, 0.092).rotation.x = Math.PI / 2
  oval(pole, 0x50d7dd, 0.068, 0.214, 0.098, 0.069, 0.069, 0.029)
  cylinder(root, cream, 0.231, 0.588, 0, 0.01, 0.01, 0.465)
  oval(root, 0xff453b, 0.231, 0.32, 0, 0.069, 0.117, 0.069)
  cylinder(root, cream, 0.231, 0.319, 0, 0.071, 0.071, 0.055)
}

function diamond(root) {
  const crown = cylinder(root, 0x4ce7ff, 0, 0.408, 0, 0.167, 0.308, 0.165, 8)
  const base = cylinder(root, 0x297ff5, 0, 0.164, 0, 0.308, 0.02, 0.328, 8)
  for (const item of [base, crown]) {
    item.geometry = item.geometry.toNonIndexed()
    item.geometry.computeVertexNormals()
  }
  cylinder(root, 0xe5ffff, 0, 0.491, 0, 0.163, 0.163, 0.018, 8)
  ring(root, 0xacffff, 0, 0.327, 0, 0.309, 0.014)
}

const types = { fries, crumbs, rod, diamond }
const path = new T.CatmullRomCurve3(
  [
    [5.3, 2.54, 2.6],
    [1, 2.33, 4.93],
    [-3.38, 2.61, 4.26],
    [-5.38, 3.04, 0.36],
    [-3.28, 3.11, -3.83],
    [1.7, 3.29, -4.32],
    [5.3, 2.79, -1.04],
    [4.8, 2.22, 2.47],
    release.toArray(),
  ].map((p) => new T.Vector3(...p)),
)

export function createDelivery(scene) {
  const root = group(scene, 0, 0, 0)
  root.userData.part = 'loot'
  root.visible = false
  const { bird, flap } = makeGull(root)
  const models = new Map()
  for (const [type, build] of Object.entries(types)) {
    const item = new T.Group()
    build(item)
    const mesh = batch(item)
    mesh.visible = false
    mesh.geometry.computeBoundingBox()
    models.set(type, mesh)
    root.add(mesh)
  }
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.25, 24),
    new T.MeshBasicMaterial({
      color: 0xb46a1d,
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.copy(sand)
  shadow.position.y -= 0.012
  root.add(shadow)
  root.traverse((obj) => {
    obj.castShadow = false
  })

  let key,
    item,
    height,
    started,
    landed = false
  const direction = new T.Vector3()
  const grip = new T.Vector3()
  const offset = new T.Vector3()

  function sync(state, now, time) {
    const type = state.gullItem
    const next = models.has(type) && state.gullReadyAt <= now ? type + state.gullReadyAt : null
    if (key === next) return false
    key = next
    landed = false
    root.visible = Boolean(key)
    if (item) item.visible = false
    if (key) {
      started = time
      item = models.get(type)
      item.visible = true
      height = item.geometry.boundingBox.max.y
      grip.set(type === 'rod' ? 0.23 : 0, height, 0)
    }
    return true
  }

  function tick(time, still) {
    if (!key) return false
    const t = still ? circuit + 4 : time - started
    if (still) started = time - t
    bird.visible = t < circuit + 2.4
    if (bird.visible) {
      if (t < circuit) {
        const u = t / circuit
        const along = u * (1.52 - 0.52 * u)
        path.getPointAt(along, bird.position)
        path.getTangentAt(along, direction)
        bird.position.y += Math.sin(t * 10.6) * 0.04 * (1 - u)
        bird.rotation.y = Math.atan2(direction.x, direction.z)
        bird.rotation.z = 0.27 * Math.sin(u * Math.PI)
        bird.scale.setScalar(T.MathUtils.smoothstep(t, 0, 0.3))
      } else {
        const away = t - circuit
        bird.position.copy(release)
        bird.position.x -= 2.4 * away + 0.97 * away * away
        bird.position.z += 0.65 * away
        bird.position.y += 0.79 * away * away
        bird.rotation.y = -1.31
        bird.rotation.z = 0
        bird.scale.setScalar(1 - T.MathUtils.smoothstep(away, 1.7, 2.4))
      }
      flap(t)
    }

    const elapsed = t - circuit
    const flight = Math.sqrt((release.y - height - sand.y) / 6)
    const falling = T.MathUtils.clamp(elapsed / flight, 0, 1)
    const bounce = T.MathUtils.clamp((elapsed - flight) / 0.26, 0, 1)
    const wasLanded = landed
    landed = falling === 1
    shadow.visible = elapsed >= 0
    shadow.material.opacity = 0.31 * falling * falling
    item.rotation.set(0, -0.29 + (landed && !still ? 0.18 * Math.sin((elapsed - flight) * 1.45) : 0), 0)
    if (elapsed < 0) {
      item.position.copy(bird.position)
      item.rotation.z = 0.084 * Math.sin(t * 5) * T.MathUtils.smoothstep(-elapsed, 0, 0.4)
      item.scale.copy(bird.scale)
      item.position.sub(offset.copy(grip).applyEuler(item.rotation).multiplyScalar(bird.scale.x))
    } else {
      offset.copy(grip).applyEuler(item.rotation)
      item.position.copy(release).sub(offset).lerp(sand, falling)
      item.position.y = Math.max(sand.y, release.y - height - 6 * elapsed * elapsed) + 0.46 * bounce * (1 - bounce)
      item.rotation.z = Math.sin(falling * Math.PI) * -0.32 + Math.sin(bounce * Math.PI) * 0.148
      item.scale.setScalar(1)
    }
    return wasLanded !== landed
  }

  return {
    sync,
    tick,
    marker(project) {
      if (!landed) return null
      return project(item.position.x, item.position.y + height, item.position.z)
    },
    near(point, project, radius) {
      if (!key) return false
      const p = project(item.position.x, item.position.y + height / 2, item.position.z)
      if (Math.hypot(point.x - p.x, point.y - p.y) <= radius) return true
      if (!bird.visible) return false
      const b = project(bird.position.x, bird.position.y, bird.position.z)
      return Math.hypot(point.x - b.x, point.y - b.y) <= radius
    },
  }
}
