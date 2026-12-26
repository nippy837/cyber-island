import * as T from 'three'

// 把曲面按面积加权，避免模型在耳尖、尾巴和极点的密集三角形上长出一撮硬毛。
function collect(parts) {
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  const tables = []
  let area = 0
  parts.forEach(({ geometry, mesh }, joint) => {
    const { index, attributes } = geometry
    const pos = attributes.position
    const faces = (index?.count ?? pos.count) / 3
    const end = new Float64Array(faces)
    const region = mesh.userData.furRegion
    const weight = region === 'ear' ? 2.1 : region === 'trim' ? 1.58 : region === 'head' ? 1.2 : 1
    for (let j = 0; j < faces; j++) {
      const start = j * 3
      a.fromBufferAttribute(pos, index ? index.getX(start) : start)
      b.fromBufferAttribute(pos, index ? index.getX(start + 1) : start + 1)
      c.fromBufferAttribute(pos, index ? index.getX(start + 2) : start + 2)
      a.sub(c).multiply(mesh.scale)
      b.sub(c).multiply(mesh.scale)
      area += a.cross(b).length() * weight
      end[j] = area
    }
    tables.push({ area, end, joint })
  })
  return { area, tables }
}

function faceAt(end, sample) {
  let lo = 0,
    hi = end.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (sample < end[mid]) hi = mid
    else lo = mid + 1
  }
  return lo * 3
}

// 保存毛根所在的三角形和重心坐标。改变脸型时沿原来的三角形移动，不重抽毛根。
function distribute(parts, count, dyes, random) {
  const { tables, area } = collect(parts)
  const faces = new Uint32Array(count)
  const weights = new Uint16Array(count * 2)
  let seed = 0x71e9a
  const next = () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return seed >>> 0
  }
  for (let i = 0; i < count; i++) {
    // 黄金角递进铺满整个模型。远景只绘制前若干根，推近时原来的毛丝不会跳动。
    const pick = ((0.5 + i * 0.6180339887498949) % 1) * area
    let part = 0
    while (part + 1 < tables.length && pick >= tables[part].area) part++
    const { end, joint } = tables[part]
    faces[i] = faceAt(end, pick)
    const t = Math.sqrt(next() / 4294967296)
    weights[i * 2] = 65535 * (1 - t)
    weights[i * 2 + 1] = (65535 * t * next()) / 4294967296
    const p = i * 4
    dyes[p + 3] = joint
    const noise = next()
    random[p] = noise
    random[p + 1] = noise >>> 8
    random[p + 2] = noise >>> 16
    random[p + 3] = noise >>> 24
  }
  return { faces, weights }
}

export function refreshRoots(geometry, anchors, parts, changed) {
  const { faces, weights } = anchors
  const source = parts.map(({ mesh, geometry }, i) => {
    if (changed && !changed[i]) return null
    const { position, normal, color, furFlow, furJoin } = geometry.attributes
    return {
      origin: position.array,
      n: normal.array,
      paint: color?.array,
      flow: furFlow.array,
      join: furJoin.array,
      index: geometry.index?.array,
      region: mesh.userData.furRegion,
      tint: mesh.material.color.toArray(),
    }
  })
  const { hairRoot, hairN, hairFlow, hairDye } = geometry.attributes
  const points = hairRoot.array,
    normals = hairN.array,
    directions = hairFlow.array
  const dyes = new Uint8ClampedArray(hairDye.array.buffer)
  for (let i = 0; i < faces.length; i++) {
    const p = i * 4
    const part = source[dyes[p + 3]]
    if (!part) continue
    const { origin, n, paint, flow, join, index, region, tint } = part
    const v = faces[i]
    const a = index ? index[v] : v
    const b = index ? index[v + 1] : v + 1
    const c = index ? index[v + 2] : v + 2
    const r = weights[i * 2] / 65535,
      s = weights[i * 2 + 1] / 65535,
      q = 1 - r - s
    for (let k = 0; k < 3; k++) {
      const x = a * 3 + k,
        y = b * 3 + k,
        z = c * 3 + k
      points[i * 3 + k] = origin[x] * r + origin[y] * s + origin[z] * q
      normals[p + k] = Math.round((n[x] * r + n[y] * s + n[z] * q) * 127)
      directions[p + k] = Math.round((flow[x + a] * r + flow[y + b] * s + flow[z + c] * q) * 127)
      const shade = paint ? paint[x] * r + paint[y] * s + paint[z] * q : 1
      dyes[p + k] = 255 * Math.sqrt(shade * tint[k])
    }
    const mask = flow[4 * a + 3] * r + flow[4 * b + 3] * s + flow[4 * c + 3] * q
    directions[p + 3] = Math.min(127, Math.round(63.5 * mask))
    normals[p + 3] = region === 'trim' ? 127 : region === 'ear' || region === 'innerEar' ? 64 : 0
    if (region === 'head') normals[p + 3] = -(join[a] * r + join[b] * s + join[c] * q) * 0.5
  }
  if (changed) {
    for (const attr of [hairRoot, hairN, hairFlow, hairDye]) attr.needsUpdate = true
  }
}

export function strandRoots(parts, count) {
  const points = new Float32Array(count * 3)
  const normals = new Int8Array(count * 4)
  const directions = new Int8Array(count * 4)
  const dyes = new Uint8Array(count * 4)
  const random = new Uint8Array(count * 4)
  const anchors = distribute(parts, count, dyes, random)
  const geometry = new T.InstancedBufferGeometry()
  // 一根细丝的截面始终朝向镜头，四段弧形共用扁带的十个端点。
  const vertices = [],
    triangles = []
  for (let j = 0; j <= 4; j++) {
    vertices.push(-1, j / 4, 0, 1, j / 4, 0)
    if (j > 0) {
      const n = j * 2
      triangles.push(n - 2, n - 1, n, n, n - 1, n + 1)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(triangles)
  geometry.setAttribute('hairRoot', new T.InstancedBufferAttribute(points, 3))
  geometry.setAttribute('hairN', new T.InstancedBufferAttribute(normals, 4, true))
  geometry.setAttribute('hairFlow', new T.InstancedBufferAttribute(directions, 4, true))
  geometry.setAttribute('hairDye', new T.InstancedBufferAttribute(dyes, 4, true))
  geometry.setAttribute('hairSeed', new T.InstancedBufferAttribute(random, 4, true))
  // 只用于视锥剔除，实际的顶点在着色器中随关节姿态变化。
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0.4, 0), 0.77)
  geometry.boundingBox = new T.Box3(new T.Vector3(-0.45, -0.06, -0.43), new T.Vector3(0.47, 0.87, 0.39))
  geometry.instanceCount = 0
  refreshRoots(geometry, anchors, parts)
  return { geometry, anchors }
}
