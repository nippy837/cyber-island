import * as T from 'three'
import { tau } from '../shapes.js'

const { cos, sin, abs, sqrt, PI } = Math
const { lerp, smoothstep: step } = T.MathUtils

// 刀位、触摸拾取与网格共用同一套案板坐标。u=0 是胡萝卜蒂，u=1 是根尖。
const dimensions = (length, height, depth) => ({ length, height, depth, center: -0.4, z: 0.638, base: 0.715 })
const sizes = {
  carrotSoup: dimensions(0.446, 0.148, 0.148),
  tomatoSoup: dimensions(0.258, 0.221, 0.237),
  pumpkinSoup: dimensions(0.332, 0.242, 0.303),
}
export const produceSize = (recipe) => sizes[recipe] ?? sizes.carrotSoup

// 任意垂直切面都可以从同一条轮廓重新取样。洗菜水珠也依附于这个表面。
export function skinPoint(p, recipe, u, angle) {
  const { length, height, depth } = produceSize(recipe)
  const carrot = recipe === 'carrotSoup'
  const x = 2 * u - 1
  const ca = cos(angle)
  const sa = sin(angle)
  let ry,
    rz,
    offset = 0
  if (carrot) {
    const cap = sqrt(1 - Math.max(0, 1 - u / 0.126) ** 2)
    const taper = 1 - 0.76 * u ** 1.55
    const tip = sqrt(Math.max(0, 1 - Math.max(0, (u - 0.931) / 0.069) ** 2))
    const crease = 0.992 + 0.011 * cos(5 * angle + u) + 0.009 * cos(36 * u + sa)
    ry = rz = cap * taper * tip * crease
    offset = -0.67 * u ** 1.43
  } else {
    const r = sqrt(Math.max(0, 1 - x * x))
    const pumpkin = recipe === 'pumpkinSoup'
    const a = Math.atan2(r * sa, x)
    const groove = (0.5 - 0.5 * cos((pumpkin ? 9 : 5) * a)) ** 2
    const top = Math.max(0, r * ca)
    const dimple = (pumpkin ? 0.208 : 0.114) * top ** 17
    ry = r * (1 - (pumpkin ? 0.134 : 0.034) * groove * (1 - top ** 6) - dimple)
    rz = r * (1 - (pumpkin ? 0.159 : 0.04) * groove) * (1 - 0.081 * ca)
  }
  return p.set((u - 0.5) * length, (offset + ry * ca) * height * 0.5, rz * sa * depth * 0.5)
}

// 每块食材独占一个固定拓扑的网格，仅在新增切口时更新顶点和法线。
// 表皮及两端切面共用边界，但切面的法线独立，近看仍有真实的刀口。
const columns = 40,
  rows = 24,
  cap = 7
const width = columns + 1
const count = (rows + 1 + (cap + 1) * 2) * width
const ids = []
function addGrid(first, height, flipped) {
  for (let i = 0; i < height; ++i) {
    for (let j = 0; j < columns; ++j) {
      const a = first + i * width + j,
        b = a + width
      if (flipped) ids.push(a, b, a + 1, b, b + 1, a + 1)
      else ids.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
}
const left = (rows + 1) * width,
  right = left + (cap + 1) * width
addGrid(0, rows, false)
addGrid(left, cap, false)
addGrid(right, cap, true)

export function sliceGeometry() {
  const geo = new T.BufferGeometry()
  geo.setIndex(ids)
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3))
  geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(count * 3), 3))
  geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(count * 2), 2))
  geo.setAttribute('color', new T.BufferAttribute(new Float32Array(count * 3), 3))
  return geo
}

const edge = new T.Vector3()
const aNorm = new T.Vector3()
const bNorm = new T.Vector3()
const capRings = [0, 0.23, 0.42, 0.57, 0.76, 0.89, 0.973, 1]
export function cutSlice(geo, recipe, start, end) {
  const size = produceSize(recipe)
  const midX = ((start + end) * 0.5 - 0.5) * size.length
  const { position: p, normal: n, uv, color } = geo.attributes
  const carrot = recipe === 'carrotSoup'
  const pumpkin = recipe === 'pumpkinSoup'
  for (let i = 0; i <= rows; ++i) {
    const u = lerp(start, end, 0.5 - 0.5 * cos((i * PI) / rows))
    for (let j = 0; j <= columns; ++j) {
      const k = i * width + j
      const angle = (tau * j) / columns
      skinPoint(edge, recipe, u, angle)
      p.setXYZ(k, edge.x - midX, edge.y, edge.z)
      const shade = pumpkin
        ? 0.74 + 0.26 * (0.5 + 0.5 * cos(9 * Math.atan2((edge.z * 2) / size.depth, 2 * u - 1)))
        : 0.965 + 0.035 * sin(angle * 4 + u * 4)
      color.setXYZ(k, shade, shade, shade)
      uv.setXY(k, u, 0.005 + (0.49 * j) / columns)
      if (i !== 0 && i !== rows) continue
      const atRight = i === rows
      const axis = carrot ? -0.335 * size.height * u ** 1.43 : 0
      const r = Math.hypot(edge.y - axis, edge.z)
      const skinOnly = u < 1e-5 || u > 0.99999
      for (let l = 0; l <= cap; ++l) {
        const f = capRings[l]
        const index = (atRight ? right : left) + width * l + j
        // 切面略微隆起，果瓤部分稍有凹陷，外缘保持鲜亮。
        const relief = (1 - f) * f * (0.024 + 0.012 * cos(angle * (carrot ? 9 : 3)))
        p.setXYZ(index, edge.x - midX + (atRight ? 1 : -1) * relief * r, lerp(axis, edge.y, f), edge.z * f)
        const phi = angle + 0.224 * sin(u * 7.3)
        const drift = (1 - f) * 0.025
        uv.setXY(
          index,
          0.5 + 0.486 * f * sin(phi) + drift * cos(4 * u),
          0.75 + 0.243 * f * cos(phi) + drift * 0.5 * sin(6 * u)
        )
        const glow = skinOnly ? 0.7 : l === cap ? 0.86 : 1
        color.setXYZ(index, glow, glow, glow)
      }
    }
  }
  for (const attr of [p, uv, color]) attr.needsUpdate = true
  geo.computeVertexNormals()
  for (let i = 0; i < count; i += width) {
    const last = i + columns
    if (i === left || i === right || (i === 0 && start === 0) || (i === width * rows && end === 1)) {
      for (let k = i; k <= last; ++k) n.setXYZ(k, i === 0 || i === left ? -1 : 1, 0, 0)
    } else {
      aNorm.fromBufferAttribute(n, i).add(bNorm.fromBufferAttribute(n, last)).normalize()
      n.setXYZ(i, aNorm.x, aNorm.y, aNorm.z)
      n.setXYZ(last, aNorm.x, aNorm.y, aNorm.z)
    }
  }
  n.needsUpdate = true
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  return geo
}

// 把每片真实的外皮投到给定方向，求支撑点。只在落刀重排和短暂翻倒时使用。
const localAxis = new T.Vector3(),
  inverse = new T.Quaternion()
const unitX = new T.Vector3(1, 0, 0)
export function support(geo, q, x, y, z) {
  localAxis.set(x, y, z).applyQuaternion(inverse.copy(q).invert())
  const a = geo.attributes.position.array
  const dx = localAxis.x,
    dy = localAxis.y,
    dz = localAxis.z
  let edge = -Infinity
  for (let i = 0; i < left * 3; i += 3) edge = Math.max(edge, a[i] * dx + a[i + 1] * dy + a[i + 2] * dz)
  return edge
}

function gap(a, b, axis) {
  const { x, y, z } = axis
  const x1 = support(a.item.geometry, a.rotation, x, y, z)
  const x2 = support(b.item.geometry, b.rotation, -x, -y, -z)
  return (x1 + x2 + (a.to.y - b.to.y) * y + (a.to.z - b.to.z) * z + 0.0025) / x
}

// 相邻切片可像一叠倾斜的硬币一样互相倚靠。优先沿刀面法线分开，
// 保持剩余大块的长轴不动，盘面空间不足时减小倾角。
export function arrange(parts, recipe) {
  const size = produceSize(recipe)
  let pivot = 0
  for (let i = 1; i < parts.length; i++) {
    if (parts[i].width > parts[pivot].width + 0.01) pivot = i
  }
  const rotation = new T.Euler(0, 0, 0, 'YXZ')
  const diagonal = new T.Vector3()
  const thickAngle = parts.length <= 3 ? 0.48 : 0.18
  for (const ease of [1, 0.79, 0.53, 0.27, 0]) {
    for (const [i, p] of parts.entries()) {
      const side = i < pivot ? -1 : 1
      const fan = i === pivot ? 0 : lerp(1.01, thickAngle, step(p.width, 0.095, 0.36)) * ease
      const roll = 0.14 * sin(p.lo * 31) * fan
      p.rotation.setFromEuler(rotation.set(roll + 0.14 * fan, 0.18 * side * fan, -side * fan))
      p.axis.copy(unitX).applyQuaternion(p.rotation)
      const geo = p.item.geometry
      p.to.set(
        p.x,
        size.base + support(geo, p.rotation, 0, -1, 0),
        size.z + fan * (0.027 + 0.021 * sin(i * 5.27))
      )
      if (i === 0) continue
      const prev = parts[i - 1]
      diagonal.addVectors(p.axis, prev.axis).normalize()
      const dx = Math.min(
        gap(prev, p, unitX),
        gap(prev, p, prev.axis),
        gap(prev, p, p.axis),
        gap(prev, p, diagonal)
      )
      p.to.x = prev.to.x + dx + Math.max(0, 4 - parts.length) * 0.008 * ease
    }
    const first = parts[0],
      last = parts[parts.length - 1]
    const leftEdge = first.to.x - support(first.item.geometry, first.rotation, -1, 0, 0)
    const rightEdge = last.to.x + support(last.item.geometry, last.rotation, 1, 0, 0)
    if (rightEdge - leftEdge > 0.744 && ease > 0) continue
    const offset = T.MathUtils.clamp(
      parts[pivot].x - parts[pivot].to.x,
      size.center - 0.372 - leftEdge,
      size.center + 0.372 - rightEdge
    )
    for (const p of parts) p.to.x += offset
    break
  }
}

// 切片滑动或翻倒后，把新的世界坐标映回原来的一条食材长轴。
// 手势只持有这几个标量，离开厨房时不会经由回调引用网格与贴图。
export function cutCoordinates(recipe) {
  const { length, center, height } = produceSize(recipe)
  const slots = []
  const dir = new T.Vector3()
  const curved = recipe === 'carrotSoup'
  function update(parts) {
    slots.length = parts.length
    for (const [i, p] of parts.entries()) {
      const { lo, hi, item } = p
      const halfWidth = 0.5 * length * (hi - lo) * dir.copy(unitX).applyQuaternion(item.quaternion).x
      const bend = curved ? -0.335 * height * dir.set(0, 1, 0).applyQuaternion(item.quaternion).x : 0
      const left = item.position.x - halfWidth + bend * lo ** 1.43
      const right = item.position.x + halfWidth + bend * hi ** 1.43
      slots[i] ??= {}
      Object.assign(slots[i], { lo, hi, left, right })
    }
  }
  function cutAt(x) {
    let distance = Infinity,
      u = 0.5
    for (const s of slots) {
      const at = T.MathUtils.clamp(x, s.left, s.right)
      if (abs(at - x) >= distance) continue
      distance = abs(at - x)
      u = lerp(s.lo, s.hi, (at - s.left) / Math.max(0.0001, s.right - s.left))
    }
    return u
  }
  function cutX(u) {
    for (const s of slots) {
      if (s.lo <= u && u <= s.hi) return lerp(s.left, s.right, (u - s.lo) / (s.hi - s.lo))
    }
    return center + (u - 0.5) * length
  }
  return { update, cutX, cutAt }
}

// 按切面的实际半径和厚度叠放。候选位置从碗底向外铺开，
// 各片的下沿由碗壁高度和上一个占据同一位置的切片共同确定。
export function stackInBowl(parts, recipe) {
  const carrot = recipe === 'carrotSoup'
  const size = produceSize(recipe)
  const shift = new T.Vector3(),
    ray = new T.Vector3(),
    angles = new T.Euler(0, 0, 0, 'YXZ')
  for (const [i, p] of parts.entries()) {
    const geo = p.item.geometry
    const a = i * 2.399
    const scale = Math.min(
      carrot ? 0.88 : recipe === 'pumpkinSoup' ? 0.503 : 0.632,
      0.145 / (size.length * p.width)
    )
    const rot = new T.Quaternion().setFromEuler(
      angles.set(0.083 * cos(a), a, ((p.hi === 1 ? -1 : 1) * PI) / 2 + 0.074 * sin(a))
    )
    geo.boundingBox.getCenter(shift).multiplyScalar(scale).applyQuaternion(rot)
    geo.boundingBox.getSize(ray)
    const radius = 0.495 * scale * Math.max(ray.y, ray.z)
    const lift = scale * support(geo, rot, 0, -1, 0)
    const over = scale * support(geo, rot, 0, 1, 0)
    let top = Infinity,
      x = 0,
      z = 0,
      best = Infinity
    for (let j = 0; j < 13; j++) {
      const angle = j < 2 ? (j + i) * PI + 0.15 * cos(i) : a + 2.399 * j
      const reach = (0.166 - radius) * (j < 2 ? 0.965 : 0.88 - 0.27 * (j % 3))
      const px = reach * cos(angle),
        pz = Math.max(-0.057, reach * sin(angle))
      let y = 0.033 + 0.055 * step(Math.hypot(px, pz) + radius, 0.095, 0.182)
      for (let k = 0; k < i; k++) {
        const prev = parts[k].pile
        if (Math.hypot(prev.x - px, prev.z - pz) < (radius + prev.radius) * 0.92)
          y = Math.max(y, prev.top - 0.002)
      }
      const cost = y + lift + over - (j < 2 ? 0.053 : 0)
      if (cost < best) {
        best = cost
        top = y + lift + over
        x = px
        z = pz
      }
    }
    const position = new T.Vector3(x - shift.x, top - over, z - shift.z)
    p.pile = { x, z, radius, top, position, rot, scale }
  }
  // 如果只有几刀，厚段的嵌套高度可能超过碗沿很多。整盘等比缩放，保留厚薄比例。
  const peak = Math.max(...parts.map((p) => p.pile.top))
  if (peak > 0.198) {
    const k = 0.164 / (peak - 0.034)
    for (const { pile } of parts) {
      pile.position.multiplyScalar(k)
      pile.position.y += 0.034 * (1 - k)
      pile.scale *= k
    }
  }
}
