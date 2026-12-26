import * as T from 'three'
import { batch, box, cylinder, group, oval, ring } from './shapes.js'

const cream = 0xfffdf0
const dark = 0x293d59
const orange = 0xff9915

// 海鸥共用躯干和双翼几何。投递会临时改写整只海鸥的位置和交互名，翅膀仍独立扇动。
export function createFlock(scene, birds) {
  const body = new T.Group()
  oval(body, 0xfffafa, 0, 0, 0, 0.157, 0.069, 0.079)
  oval(body, 0xffffff, 0.12, 0.055, 0, 0.076)
  const beak = cylinder(body, 0xffa82b, 0.208, 0.05, 0, 0.007, 0.031, 0.1, 9)
  beak.rotation.z = -1.66
  beak.scale.x = 0.68
  for (const s of [-1, 1]) {
    oval(body, 0x282138, 0.149, 0.071, s * 0.067, 0.012, 0.015, 0.009)
    oval(body, 0xffac80, 0.127, 0.045, s * 0.073, 0.017, 0.009, 0.005)
    oval(body, 0xeaf4ff, -0.156, 0.008, s * 0.032, 0.087, 0.018, 0.042).rotation.y = s * 0.24
  }
  const wing = new T.Group()
  oval(wing, 0xfffff7, 0.004, 0.005, 0.139, 0.099, 0.029, 0.186).rotation.x = -0.12
  oval(wing, 0xe1ebfc, -0.025, 0.011, 0.266, 0.08, 0.021, 0.117).rotation.x = 0.24
  for (let j = 0; j < 4; j++) {
    const feather = oval(
      wing,
      j === 0 ? 0x334969 : j === 1 ? 0x496381 : 0xc0cfe5,
      0.014 - j * 0.039,
      -0.022 + j * 0.003,
      0.366 - j * 0.024,
      0.027,
      0.014,
      0.137 - j * 0.013
    )
    feather.rotation.set(0.362, -0.327 - j * 0.04, 0)
  }
  const trunk = batch(body)
  const fin = batch(wing)
  trunk.castShadow = fin.castShadow = false
  // 一个材质、两份几何，避免飞过视野时每次重新提交喙、眼睛和羽毛。
  fin.material = trunk.material
  const flock = Array.from({ length: 5 }, () => {
    const bird = group(scene, 0, 0, 0)
    bird.userData.part = 'gull'
    const left = fin.clone(),
      right = fin.clone()
    left.position.y = right.position.y = 0.015
    left.scale.z = -1
    bird.add(trunk.clone(), left, right)
    birds.push(bird)
    return { bird, left, right }
  })
  return (time, close) =>
    flock.forEach(({ bird, left, right }, i) => {
      const angle = time * 0.115 + i * 0.24 + (i > 2 ? 2.99 : 0.1)
      bird.position.set(
        Math.sin(angle) * (6.7 + i * 0.29),
        1.4 + close * 2.6 + Math.sin(angle * 3 + i * 0.7) * 0.32,
        -Math.cos(angle) * 5.15
      )
      bird.rotation.y = -angle
      bird.rotation.z = Math.cos(3 * angle) * 0.13
      const stroke = Math.max(0, Math.sin(time * 0.8 + i * 0.74))
      const phase = time * 6.7 + i
      const lift = 0.23 + stroke * (0.54 * Math.sin(phase) + 0.058 * Math.sin(2 * phase))
      left.rotation.x = lift
      right.rotation.x = -lift
      right.scale.z = 1 - stroke * 0.077 * (1 + Math.cos(phase))
      left.scale.z = -right.scale.z
    })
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
      0.014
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

// 避开码头、沙滩球和海星。会话中只记录这次投递选定的落点。
const beaches = [
  [-0.73, 3.34],
  [1.83, 2.93],
  [3.01, 2.69],
]
const seen = new Map()

function beachFor(key) {
  let index = seen.get(key)
  if (index === undefined) {
    try {
      const saved = sessionStorage.getItem(key)
      if (saved !== null && beaches[Number(saved)]) index = Number(saved)
    } catch {
      // 浏览器禁用存储时，仅在本页内去重。
    }
  }
  const delivered = index !== undefined
  if (!delivered) {
    index = Math.floor(Math.random() * beaches.length)
    seen.set(key, index)
    try {
      sessionStorage.setItem(key, String(index))
    } catch {
      // 当前页面仍可复用落点。
    }
  }
  const [x, z] = beaches[index]
  return { sand: new T.Vector3(x, 0.249, z), delivered }
}

// 从编队中海鸥的真实位置沿当前朝向出发，绕过树梢，从沙滩右侧滑翔至投放点。
function depart(bird, sand, time) {
  const a = -bird.rotation.y
  const circle = Math.PI * 2
  const arc = T.MathUtils.euclideanModulo(2.32 - a - 0.58, circle) + 0.58
  const points = [
    bird.position.clone(),
    new T.Vector3(1, 0, 0).applyQuaternion(bird.quaternion).add(bird.position),
  ]
  const steps = Math.ceil(arc / 0.64)
  for (let i = 1; i <= steps; i++) {
    const angle = a + (arc * i) / steps
    points.push(
      new T.Vector3(
        6.25 * Math.sin(angle),
        2.44 + Math.sin((i / steps) * Math.PI) * 0.55,
        -5.4 * Math.cos(angle)
      )
    )
  }
  points.push(new T.Vector3(sand.x + 0.82, 1.7, sand.z + 0.08))
  const path = new T.CatmullRomCurve3(points)
  bird.userData.part = 'loot'
  return { bird, path, time, duration: 1.44 + path.getLength() / 6, facing: bird.rotation.clone() }
}

// 归队与拾取互相独立。即使提前领取，海鸥也会继续飞回实时移动的编队。
function returnToFlock(bird, time) {
  bird.userData.part = 'gull'
  const start = bird.position.clone()
  const ahead = new T.Vector3(2.55, 0, 0).applyQuaternion(bird.quaternion).add(start)
  return { bird, time, returning: true, path: new T.CubicBezierCurve3(start, ahead) }
}

const holdScale = 0.36
const fallTime = 0.44

export function createDelivery(scene, birds) {
  const root = group(scene, 0, 0, 0)
  root.userData.part = 'loot'
  root.visible = false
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
    new T.CircleGeometry(0.22, 24),
    new T.MeshBasicMaterial({ color: 0xb46a1d, transparent: true, opacity: 0.29, depthWrite: false })
  )
  shadow.rotation.x = -Math.PI / 2
  root.add(shadow)
  root.traverse((obj) => {
    obj.castShadow = false
  })

  let gift, flight
  const direction = new T.Vector3()
  const offset = new T.Vector3()
  const facing = new T.Euler()

  function sync(state, now, time, own) {
    const { gullItem: type, gullReadyAt: ready } = state
    const mode = own ? 'member' : 'guest'
    const key = models.has(type) && ready <= now ? `gull:${mode}:${type}:${ready}` : undefined
    if (gift?.key === key) return false
    if (flight && !flight.returning) flight = returnToFlock(flight.bird, time)
    root.visible = false
    if (gift) gift.item.visible = false
    gift = undefined
    if (key) {
      const item = models.get(type)
      const height = item.geometry.boundingBox.max.y
      gift = {
        key,
        item,
        height,
        grip: new T.Vector3(type === 'rod' ? 0.23 : 0, height, 0),
        landed: false,
      }
    }
    return true
  }

  function orient(time, target, weight, climb = 0) {
    const { bird } = flight
    const yaw = Math.atan2(-direction.z, direction.x)
    const delta = target.y - yaw
    const desired = yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * weight
    const previous = flight.yaw ?? desired
    const turn = desired - previous
    const limit = (time - (flight.last ?? time)) * 4
    bird.rotation.y = previous + T.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -limit, limit)
    const pitch = T.MathUtils.lerp(
      T.MathUtils.clamp(Math.asin(direction.y) + climb, -0.35, 0.35),
      target.z,
      weight
    )
    bird.rotation.z = T.MathUtils.clamp(
      pitch,
      (flight.pitch ?? pitch) - limit,
      (flight.pitch ?? pitch) + limit
    )
    flight.yaw = bird.rotation.y
    flight.pitch = bird.rotation.z
    flight.last = time
  }

  function rejoin(time) {
    const { bird, path } = flight
    const u = (time - flight.time) / 3.15
    if (u >= 1) {
      flight = undefined
      return
    }
    // updateAir 已更新本帧的编队坐标，末端切线也跟随这只鸟的原始朝向。
    facing.copy(bird.rotation)
    path.v3.copy(bird.position)
    path.v2.set(-3, 0, 0).applyEuler(facing).add(path.v3)
    const t = u + u * (1 - u) * (0.7 + 0.3 * u)
    path.getPoint(t, bird.position)
    path.getTangent(t, direction)
    const lift = T.MathUtils.clamp(path.v0.distanceTo(path.v3) * 0.5, 0.62, 4.5)
    bird.position.y += Math.sin(t * Math.PI) ** 1.4 * lift
    orient(time, facing, T.MathUtils.smoothstep(t, 0.65, 0.92), 0.24 * Math.sin(t * 2 * Math.PI))
  }

  function carry(time) {
    const { bird, path, duration } = flight
    const { item, grip } = gift
    const age = time - flight.time
    const u = Math.min(1, age / duration)
    const t = u - Math.sin(u * 2 * Math.PI) * 0.1
    path.getPointAt(t, bird.position)
    path.getTangentAt(t, direction)
    orient(time, flight.facing, 1 - T.MathUtils.smoothstep(u, 0, 0.12))
    // 原模型的喙尖沿本地 +X 方向，独立计算衔物的位置，不改变鸟的大小和拍翅。
    item.rotation.set(0, -0.29, 0.1 * Math.sin(age * 5) * T.MathUtils.smoothstep(1 - u, 0, 0.15))
    item.scale.setScalar(holdScale * T.MathUtils.smoothstep(age, 0, 0.22))
    item.position.set(0.246, 0.045, 0).applyQuaternion(bird.quaternion).add(bird.position)
    item.position.sub(offset.copy(grip).applyEuler(item.rotation).multiplyScalar(item.scale.x))
    if (u === 1) {
      gift.release = item.position.clone()
      gift.dropAt = time
      flight = returnToFlock(bird, time)
    }
  }

  function tick(time, still) {
    if (still && flight) {
      flight.bird.userData.part = 'gull'
      flight = undefined
    }
    if (flight?.returning) rejoin(time)
    if (!gift) return false
    const { item } = gift
    if (!root.visible) {
      if (flight?.returning && !seen.has(gift.key)) return false
      const { sand, delivered } = beachFor(gift.key)
      gift.sand = sand
      shadow.position.copy(sand)
      shadow.position.y -= 0.012
      shadow.visible = false
      root.visible = item.visible = true
      if (delivered || still) gift.dropAt = -Infinity
      else flight = depart(birds[Math.floor(Math.random() * birds.length)], sand, time)
    }
    if (still) gift.dropAt = -Infinity
    if (gift.dropAt === undefined) {
      carry(time)
      return false
    }
    const age = time - gift.dropAt
    const falling = Math.min(1, age / fallTime)
    const bounce = T.MathUtils.clamp((age - fallTime) / 0.26, 0, 1)
    const landed = falling === 1
    const changed = landed !== gift.landed
    gift.landed = landed
    shadow.visible = true
    shadow.material.opacity = 0.31 * falling ** 2
    item.position.copy(gift.sand)
    if (!landed) {
      item.position.lerp(gift.release, 1 - falling)
      item.position.y = T.MathUtils.lerp(gift.release.y, gift.sand.y, falling ** 2)
    }
    item.position.y += 0.46 * bounce * (1 - bounce)
    item.scale.setScalar(T.MathUtils.lerp(holdScale, 1, T.MathUtils.smoothstep(falling, 0, 1)))
    item.rotation.set(
      0,
      -0.29 + (still ? 0 : 0.12 * Math.sin(time * 1.45) * T.MathUtils.smoothstep(age, fallTime, 1.2)),
      Math.sin(falling * Math.PI) * -0.32 + Math.sin(bounce * Math.PI) * 0.148
    )
    return changed
  }

  return {
    sync,
    tick,
    marker(project) {
      if (!gift?.landed) return null
      const { x, y, z } = gift.item.position
      return project(x, y + gift.height, z)
    },
    near(point, project, radius) {
      if (!gift || !root.visible) return false
      const { item, height } = gift
      const p = project(item.position.x, item.position.y + (height * item.scale.y) / 2, item.position.z)
      if (Math.hypot(point.x - p.x, point.y - p.y) <= radius) return true
      if (!flight || flight.returning) return false
      const { x, y, z } = flight.bird.position
      const b = project(x, y, z)
      return Math.hypot(point.x - b.x, point.y - b.y) <= radius
    },
  }
}
