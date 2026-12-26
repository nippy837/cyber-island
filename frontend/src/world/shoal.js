import * as T from 'three'
import { group, oval, tau } from './shapes.js'
import { ink, ivory, model, sides } from './lifeShapes.js'
import { bead, fabric, trim } from './tailoring.js'
import { fishTypes } from '../life/catalog.js'

const { clamp, lerp, smoothstep, smootherstep } = T.MathUtils
const waterway = [-0.61, 2.47, 0.084]
const white = new T.Color(0xfff7de)
const dark = new T.Color(0x253349)
const blue = new T.Color(0x1f5ac9)
const mint = new T.Color(0x61f1ec)
const red = new T.Color(0xef4816)
const yellow = new T.Color(0xffbf28)
const pink = new T.Color(0xff8fc1)

function eyes(p, x, y, z, size) {
  for (const s of sides) {
    oval(p, ivory, x, y, s * z, size)
    oval(p, ink, x + size * 0.23, y, s * (z + size * 0.43), size * 0.78)
    bead(p, 0xffffff, x + size * 0.31, y + size * 0.29, s * (z + size * 1.1), size * 0.262)
  }
}

// 星光水母的小裙摆和触须在同一张网格上，游动时钟帽先收缩，再带动触须。
function jelly(root) {
  fabric(
    root,
    0xffffff,
    32,
    12,
    (u, v) => {
      const a = tau * u
      const r = 0.161 * Math.cos((v * Math.PI) / 2)
      return [
        r * Math.cos(a),
        0.014 + 0.143 * Math.sin((v * Math.PI) / 2) + 0.012 * Math.cos(8 * a) * (1 - v) ** 5,
        r * Math.sin(a),
      ]
    },
    (color, u, v) =>
      color
        .setHex(0x9052cb)
        .lerp(pink, 1 - smoothstep(v, 0, 0.32))
        .lerp(mint, 0.84 * v ** 2)
        .multiplyScalar(1 + 0.12 * Math.cos(u * tau * 8))
  )
  for (let i = 0; i < 7; i++) {
    const stem = group(root, 0, 0, 0, (tau * i) / 7)
    const h = 0.119 + 0.061 * Math.sin(i * 4.2) ** 2
    trim(stem, i % 2 ? 0xf8b6eb : 0xb59cff, 0.013, [
      [0.091, 0.048, 0],
      [0.078, -0.046, 0.01],
      [0.092, -h * 0.69, 0.018],
      [0.071, -h, 0],
    ])
    bead(stem, 0xfff6bd, 0.106, 0.119, 0, 0.018, 0.011, 0.012)
  }
  for (const s of sides) {
    oval(root, ink, s * 0.054, 0.062, 0.14, 0.015, 0.02, 0.011)
    bead(root, ivory, s * 0.054 - 0.003, 0.07, 0.15, 0.005)
    oval(root, 0xff869e, s * 0.085, 0.039, 0.133, 0.019, 0.008, 0.008)
  }
}

// 身体朝局部 +X。斑纹跟随体轴，没有与鱼身分离的装饰球。
function fish(root, id) {
  if (id === 'jelly') return jelly(root)
  const base = new T.Color(fishTypes[id].color)
  const koi = id === 'koi',
    puffer = id === 'puffer',
    clown = id === 'clown',
    lantern = id === 'lantern'
  const height = puffer ? 0.157 : koi ? 0.094 : 0.114
  const depth = puffer ? 0.134 : 0.082
  const radius = (t) => Math.sqrt(Math.max(0, 4 * t * (1 - t))) * (puffer ? 1 : 0.65 + 0.57 * t)
  fabric(
    root,
    0xffffff,
    18,
    30,
    (u, v) => {
      const t = 0.5 - 0.5 * Math.cos(Math.PI * v)
      const r = radius(t)
      return [0.377 * t - 0.171, height * r * Math.cos(tau * u), depth * r * Math.sin(tau * u)]
    },
    (color, u, v, [x, y]) => {
      const h = y / height
      const t = (x + 0.171) / 0.377
      color.copy(base)
      if (clown) {
        const band = Math.abs(Math.cos(10.1 * (t - 0.13) - h * h * 0.33))
        color
          .copy(dark)
          .lerp(base, smoothstep(band, 0.61, 0.74))
          .lerp(white, 1 - smoothstep(band, 0.25, 0.46))
      } else if (id === 'bluefish') {
        color.lerp(blue, smoothstep(h, 0.1, 0.48)).lerp(mint, 1 - smoothstep(Math.abs(h + 0.02), 0, 0.21))
      } else if (id === 'rainfish') {
        color
          .setHSL(0.94 - 0.84 * t, 0.86, 0.62)
          .lerp(white, 0.37 * (1 - smoothstep(Math.abs(h), 0.03, 0.27)))
      } else if (koi) {
        color
          .lerp(white, smoothstep(Math.sin(t * 11 + 2 * h), 0.023, 0.55))
          .lerp(red, smoothstep(Math.sin(t * 24 - h) + h, 1.05, 1.76))
      } else if (lantern) color.lerp(dark, smoothstep(h, 0, 0.8))
      return color
        .lerp(white, smoothstep(-h, 0.12, 0.59) * (lantern || clown ? 0.24 : 0.94))
        .multiplyScalar(0.96 + h * 0.22)
    }
  )

  const fin = id === 'bluefish' ? yellow : lantern ? mint : base
  const tailLength = koi ? 0.228 : puffer ? 0.127 : 0.171
  fabric(
    root,
    0xffffff,
    12,
    8,
    (u, v) => {
      const h = 2 * u - 1
      const tip = clown || puffer ? 1 - 0.22 * h * h : 0.69 + 0.29 * h * h
      return [-0.136 - tailLength * v * tip, h * (0.016 + 0.094 * v), 0.016 * Math.sin(h * 3) * v]
    },
    (color, u, v) =>
      color
        .copy(fin)
        .multiplyScalar(0.81 + 0.13 * Math.cos(tau * 6 * u))
        .lerp(clown ? dark : white, smoothstep(v, 0.65, 0.91))
  )
  // 背鳍微微弯向后方，胸鳍的外缘比根部浅。
  fabric(
    root,
    0xffffff,
    14,
    4,
    (u, v) => {
      const wave = Math.sin(u * Math.PI)
      return [
        0.091 - 0.203 * u - v * 0.071,
        height * (0.48 + 0.21 * wave) + v * (0.058 + 0.026 * wave),
        0.011 * wave * v,
      ]
    },
    (color, u, v) => color.copy(fin).lerp(clown ? dark : white, v ** 3)
  )
  for (const s of sides) {
    oval(root, fin.getHex(), -0.006, -0.026, s * depth * 0.99, 0.062, 0.029, 0.014).rotation.z = 0.48
    if (puffer || lantern || id === 'snowfish') {
      for (let i = 0; i < 6; i++) {
        const t = 0.205 + i * 0.074
        const angle = puffer ? 0.45 + 0.21 * Math.cos(i * Math.PI) : 0.43
        bead(
          root,
          puffer ? 0xa45c2e : 0xcbfffc,
          0.377 * t - 0.171,
          height * radius(t) * Math.sin(angle),
          s * depth * radius(t) * Math.cos(angle),
          i % 2 ? 0.008 : 0.011
        )
      }
    }
    if (koi) {
      trim(root, 0xffcc46, 0.004, [
        [0.191, -0.009, s * 0.027],
        [0.219, -0.017, s * 0.055],
        [0.197, -0.048, s * 0.068],
      ])
    }
  }
  eyes(root, 0.121, 0.023, depth * 0.901, puffer ? 0.034 : 0.028)
  oval(root, 0xc95749, 0.203, -0.008, 0, 0.009, 0.012, 0.025)
  if (lantern) {
    trim(root, 0x40357a, 0.009, [
      [0, 0.09, 0],
      [0.048, 0.213, 0],
      [0.19, 0.203, 0],
      [0.216, 0.14, 0],
    ])
    oval(root, 0xffed6b, 0.216, 0.129, 0, 0.038)
    bead(root, ivory, 0.205, 0.145, 0.027, 0.013)
  }
}

function swimmer(root, id, part) {
  const body = model(root, part, 0, 0, 0, (p) => fish(p, id))
  body.castShadow = false
  const geometry = body.geometry
  const positions = geometry.attributes.position
  const bend = new T.BufferAttribute(new Float32Array(positions.count * 3), 3)
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      y = positions.getY(i),
      z = positions.getZ(i)
    if (id === 'jelly') {
      const stem = smoothstep(-y, 0.018, 0.168)
      bend.setXYZ(i, x * 0.09 + 0.033 * stem, -y * 0.14, z * 0.09 + 0.023 * stem)
    } else {
      bend.setXYZ(i, 0, 0, 0.083 * smoothstep(-x, 0.012, 0.34))
    }
  }
  geometry.morphAttributes.position = [bend]
  geometry.morphTargetsRelative = true
  body.updateMorphTargets()
  return body
}

function heartBubble(parent) {
  const heart = new T.Shape()
  heart.moveTo(0, 0.51)
  heart.bezierCurveTo(-0.814, 1.59, -1.93, 0.19, 0, -1.09)
  heart.bezierCurveTo(1.93, 0.19, 0.814, 1.59, 0, 0.51)
  const geometry = new T.ExtrudeGeometry(heart, {
    curveSegments: 12,
    depth: 0.26,
    bevelSize: 0.061,
    bevelThickness: 0.089,
    bevelSegments: 3,
  })
  const material = new T.MeshLambertMaterial({ color: 0xff5678, emissive: 0x8a213f })
  const mesh = new T.Mesh(geometry, material)
  mesh.raycast = () => {}
  parent.add(mesh)
  return mesh
}

// 接近 ±π 时继续沿原方向转弯。连续喂食从当前姿态开始，吃完的鱼会自己游回原来的水层。
function turn(from, to, near = 0) {
  const delta = to - from - near
  return near + Math.atan2(Math.sin(delta), Math.cos(delta))
}

// 室内缸与海湾共享鱼种、尾鳍摆动和投喂轨迹。重复鱼共享网格，各自有独立动作相位。
export function createShoal(parent, route) {
  const open = !!route
  const root = group(parent, 0, 0, 0)
  const food = group(root, 0, 0, 0)
  // 每个场景只持有自己的饲料缓冲。特写关闭、释放资源时，不影响屋内同款鱼缸。
  const grains = 6
  const pellets = new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), new T.MeshLambertMaterial(), grains)
  const pellet = new T.Object3D()
  for (let i = 0; i < pellets.count; i++) pellets.setColorAt(i, new T.Color(i % 2 ? 0xe88435 : 0xffce5c))
  pellets.raycast = () => {}
  pellets.boundingSphere = new T.Sphere(new T.Vector3(0, 0.13, 0), 0.18)
  food.add(pellets)
  const heart = heartBubble(food)
  food.scale.setScalar(open ? 5 : 1)
  food.visible = false
  const bodies = new Map()
  let members = [],
    previous,
    feeding,
    highlighted
  let bonds = {}
  function sync(ids = [], affinity = {}, focus) {
    const live = Array.isArray(ids) ? ids.filter((id) => Object.hasOwn(fishTypes, id)).slice(0, 10) : []
    const key = live.join(',')
    bonds = affinity || {}
    highlighted = focus
    if (previous === key) return
    previous = key
    feeding = null
    food.visible = false
    for (const { body } of members) body.removeFromParent()
    for (const [id, body] of bodies) {
      if (live.includes(id)) continue
      body.geometry.dispose()
      body.material.dispose()
      bodies.delete(id)
    }
    members = live.map((id, i) => {
      if (!bodies.has(id)) bodies.set(id, swimmer(root, id, open ? 'reefFish:' + id : null))
      const first = live.indexOf(id) === i
      const body = first ? bodies.get(id) : bodies.get(id).clone(false)
      root.add(body)
      return { id, body, first }
    })
  }
  const find = (id) => members.find((f) => f.id === id)
  function feed(id, selected) {
    const eater = (selected && selected.id === id ? selected : find(id)) || (id ? null : members[0])
    if (!eater) return
    const { position, rotation } = eater.body
    feeding = {
      at: null,
      from: position.clone(),
      start: rotation.y,
      tilt: rotation.z,
      x: position.x * 0.47,
      yaw: eater.id === 'jelly' ? 0 : position.x <= 0 ? -0.17 : Math.PI + 0.17,
    }
    eater.meal = feeding
  }
  function tick(t, still = false) {
    const n = members.length
    if (feeding && feeding.at == null) feeding.at = t
    const elapsed = feeding ? (t - feeding.at) / 3.3 : 1
    if (elapsed >= 1 || still) feeding = null
    const level = open ? 1.56 : 0.483
    const front = open ? 1.76 : 0.153
    food.visible = !!feeding && elapsed < 0.91
    if (food.visible) {
      food.position.set(feeding.x, level, front)
      const rise = smoothstep(elapsed, 0.454, 0.91)
      heart.visible = rise > 0
      heart.rotation.set(-0.28, 0.26 * Math.sin(5 * rise), 0.15 * Math.sin(7 * rise))
      heart.position.set(0.012 * Math.sin(5 * rise), 0.044 + 0.127 * rise, 0.041)
      heart.scale.setScalar(0.038 * Math.sin(rise * Math.PI) ** 0.5)
      pellets.count = 0
      for (let i = 0; i < grains; i++) {
        const f = Math.max(0, Math.min(1, (elapsed - i * 0.036) / 0.369))
        if (f >= 1) continue
        pellet.position.set(
          0.047 * Math.sin(3.7 * i + f) * (1 - f),
          0.26 * (1 - f ** 0.82),
          0.023 * Math.cos(i)
        )
        pellet.scale.setScalar(0.012 * (1 - smoothstep(f, 0.887, 1)))
        pellet.updateMatrix()
        pellets.setMatrixAt(pellets.count++, pellet.matrix)
      }
      pellets.visible = pellets.count > 0
      if (pellets.visible) pellets.instanceMatrix.needsUpdate = true
    }
    for (let i = 0; i < n; ++i) {
      const { id, body, first } = members[i]
      const special = id === highlighted && first
      const row = i % 3
      const count = Math.ceil((n - row) / 3)
      // 初始时按水层错开，同种鱼也各有轨迹。前后交错时上下让开，避免整排互相遮挡。
      const start =
        count === 1
          ? waterway[row]
          : count === 2
            ? 0.62 + row * 0.18
            : count === 3
              ? -0.079 + row * 0.089
              : Math.PI / 8
      const phase = start + (Math.floor(i / 3) * tau) / count + (row === 1 && count > 1 ? Math.PI : 0)
      const a =
        special && open ? 0.86 * Math.sin(t * 0.47) : phase + t * (open ? 0.279 : 0.406) * (1 + row * 0.16)
      const affection = clamp((Number(bonds[id]) || 0) / 8, 0, 1)
      const scale = open
        ? special
          ? 2.52
          : 1.35 + 0.18 * (i % 3)
        : (n <= 3 ? 0.467 : n <= 6 ? 0.38 : 0.316) * (1 + 0.069 * affection)
      let x = open
        ? Math.sin(a) * (special ? 1.03 : 3.31)
        : Math.asin(0.911 * Math.sin(a)) * (n <= 3 ? 0.258 : 0.301)
      let y = open ? (special ? 1.38 : 1.156 + row * 0.543) : 0.391 + (row - (Math.min(n, 3) - 1) / 2) * 0.145
      let z = open ? 1.312 * Math.cos(a) - 0.217 : 0.017 + 0.071 * Math.cos(a) + (row === 0 ? 0.017 : 0)
      if (special && open) {
        z = 1.682
        if (route === 'reef') x += 0.283
      }
      y += open
        ? Math.cos(phase + t * 1.31) * 0.128
        : 0.012 * Math.cos(phase + t * 1.31) - 0.023 * Math.cos(a) + (row === 0 ? 0.013 : 0)
      if (!open && id === 'lantern' && row === 2) y -= 0.033
      if (!open && id === 'jelly' && row === 0) y += 0.034
      if (!open && id === 'puffer') y += (1 - row) * 0.022
      let yaw = Math.atan2((open ? 0.49 : 0.284) * Math.sin(a), Math.cos(a))
      if (special && open) yaw = -Math.PI / 2 + 1.358 * Math.tanh(2.4 * Math.cos(t * 0.47))
      if (id === 'jelly') yaw = 0.23 * Math.sin(a)
      let bob = Math.sin(t * 1.644 + i) * 0.059
      const meal = members[i].meal
      if (meal && meal.at == null) meal.at = t
      if (meal && (still || t - meal.at >= 3.3)) members[i].meal = null
      if (members[i].meal) {
        const progress = (t - meal.at) / 3.3
        const reach = smootherstep(progress, 0, 0.337)
        const leave = smootherstep(progress, 0.58, 1)
        const heading = meal.yaw
        const nose = id === 'jelly' ? 0 : 0.202 * scale
        if (leave) meal.turn = turn(heading, yaw, meal.turn)
        yaw = leave ? heading + leave * meal.turn : meal.start + reach * turn(meal.start, heading)
        x = lerp(lerp(meal.from.x, meal.x - Math.cos(heading) * nose, reach), x, leave)
        z = lerp(lerp(meal.from.z, front + Math.sin(heading) * nose, reach), z, leave)
        y = lerp(lerp(meal.from.y, level - 0.082 * scale, reach), y, leave)
        bob = lerp(lerp(meal.tilt, 0.298 + 0.088 * Math.sin(25 * t), reach), bob, leave)
      }
      body.position.set(x, y, z)
      body.rotation.set(0, yaw, bob, 'YXZ')
      body.scale.setScalar(scale)
      body.morphTargetInfluences[0] = Math.sin(t * (id === 'jelly' ? 2.67 : 6.93) + phase * 3)
    }
  }
  return { sync, tick, feed, target: (id) => find(id)?.body, members: () => members }
}
