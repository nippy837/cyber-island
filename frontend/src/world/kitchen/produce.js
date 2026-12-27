import { MathUtils } from 'three'
import { model } from '../lifeShapes.js'
import { group, partGroup, tau } from '../shapes.js'
import { bead, fabric, plush, trim } from '../tailoring.js'

const { sin, cos, PI } = Math
const { lerp, smoothstep } = MathUtils
const cuts = [0, 1.12, 1.67, 0.57, -1.12, -0.57, -1.67]
const across = [0, 0, 1, 1, 0, 1, 1]

function stem(p, pumpkin) {
  const height = pumpkin ? 0.78 : 0.9
  trim(p, pumpkin ? 0x5c712c : 0x458826, pumpkin ? 0.092 : 0.046, [
    [0, height - 0.04, 0],
    [0, height + 0.12, 0],
    [0.092, height + 0.28, -0.02],
  ])
  for (let i = 0; i < 5; i++) {
    const leaf = group(p, 0, height, 0, (i * tau) / 5)
    plush(leaf, i % 2 ? 0x6a9d29 : 0x40802b, 0.24, -0.013, 0, 0.26, 0.059, 0.097).rotation.z = -0.18
  }
}

// 果实由八块拼合。三张切面和果皮共用边界，第一刀后翻开果肉，再横切成小块。
function piece(p, pumpkin, side, top, front, height) {
  const body = group(p, -0.39 * side, -0.39 * height * top, -0.39 * front)
  const rib = (a) => (pumpkin ? (0.5 + 0.5 * cos(a * 8)) ** 0.64 : 1)
  function skin(u, v, scale = 1) {
    const a = (u * PI) / 2,
      b = (v * PI) / 2
    const r = scale * cos(b) * (0.854 + 0.146 * rib(a))
    return [side * r * sin(a), top * scale * height * sin(b), front * r * cos(a)]
  }
  // 镜像的果块要翻转绕序，否则同一个果实会出现明暗不同的拼接线。
  const row = (u) => (side * top * front > 0 ? u : 1 - u)
  const peel = fabric(
    body,
    0xffffff,
    16,
    10,
    (u, v) => skin(row(u), v),
    (c, u, v) => {
      const tone = pumpkin ? 0xff9616 : 0xe21d13
      return c.setHex(tone).multiplyScalar(0.65 + 0.35 * rib((u * PI) / 2) + top * 0.11 * v)
    }
  )
  const { position, normal } = peel.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(position.getX(i)) < 1e-6) normal.setX(i, 0)
    if (Math.abs(position.getY(i)) < 1e-6) normal.setY(i, 0)
    if (Math.abs(position.getZ(i)) < 1e-6) normal.setZ(i, 0)
  }
  peel.geometry.normalizeNormals()
  const flesh = pumpkin ? 0xffb637 : 0xff5c38
  fabric(body, flesh, 16, 3, (u, v) => skin(row(u), 0, v))
  fabric(body, flesh, 10, 3, (u, v) => skin(1, row(u), v))
  fabric(
    body,
    0xffffff,
    10,
    16,
    (u, v) => skin(0, 1 - row(u), v),
    (c, u, v) => {
      const pocket = pumpkin ? v < 0.54 : (u - 0.5) ** 2 + (v - 0.53) ** 2 < 0.069
      if (v > 0.94) c.setHex(pumpkin ? 0xe87813 : 0xd52513)
      else if (pocket) c.setHex(pumpkin ? 0xe6781b : 0xcc1d0e)
      else c.setHex(v < 0.21 ? (pumpkin ? 0xf28927 : 0xffbb78) : flesh)
      return c
    }
  )
  for (let i = 0; i < 3; i++) {
    const a = 0.39 + 0.4 * i
    const r = pumpkin ? 0.33 : 0.51
    bead(
      body,
      pumpkin ? 0xffefab : 0xffbe50,
      -side * 0.007,
      top * height * r * sin(a),
      front * r * cos(a),
      0.017,
      0.046,
      pumpkin ? 0.114 : 0.074
    ).rotation.x = -top * front * a
  }
}

export function fruit(root, pumpkin) {
  const holder = partGroup(root, 'board')
  const radius = pumpkin ? 0.161 : 0.106
  const height = pumpkin ? 0.78 : 0.9
  const crown = model(holder, 'board', 0, 0, 0, (p) => stem(p, pumpkin))
  const pieces = Array.from({ length: 8 }, (_, i) => {
    const side = i < 4 ? 1 : -1
    const front = i % 4 < 2 ? 1 : -1
    const top = i % 2 ? -1 : 1
    const item = model(holder, 'board', 0, 0, 0, (p) => piece(p, pumpkin, side, top, front, height))
    return { item, side, top, front }
  })
  return {
    holder,
    crown,
    radius,
    height: radius * height,
    pieces,
    knifePose(knife, index, lift) {
      const i = Math.floor(index),
        j = Math.min(i + 1, 6)
      const move = smoothstep(index - i, 0.18, 0.82)
      const x = -0.4 + radius * lerp(cuts[i], cuts[j], move)
      const yaw = (-lerp(across[i], across[j], move) * PI) / 2
      knife.position.set(x, 0.715 + 2.05 * radius * lift, 0.637)
      knife.rotation.set(0.146 * lift, yaw, 0)
    },
    cut(piece, food, chop) {
      const { item, side, top, front } = piece
      const open = chop(0)
      const split = chop(side > 0 ? 1 : 4)
      const dice = chop(side > 0 ? (front > 0 ? 2 : 3) : front > 0 ? 6 : 5)
      const pitch = 0.44 * open + (PI / 2 - 0.44) * split
      const size = radius * (1 - 0.24 * dice)
      item.rotation.set(food.rotation.x - pitch, food.rotation.y + (side * open * PI) / 2, food.rotation.z)
      item.position
        .set(side * 0.39, top * height * 0.39, front * 0.39)
        .multiplyScalar(size)
        .applyEuler(item.rotation)
        .add(food.position)
      item.position.x += side * radius * (1.12 * open + 0.057 * front * split)
      item.position.y += lerp(0, size * Math.hypot(height * cos(pitch), sin(pitch)) - radius * height, open)
      item.position.z -= top * radius * 0.17 * dice
      return size
    },
  }
}
