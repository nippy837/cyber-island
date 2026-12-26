import * as T from 'three'
import { batch, group, mesh, randomSequence, tau } from '../shapes.js'

// 材质按用途合批。所有拾取区域保留在三角形上，抽屉拉手和柜门可以共用操作。
export function joinery() {
  const timber = new T.Group()
  const glaze = new T.Group()
  const metal = new T.Group()
  const glass = new T.Group()
  const cotton = new T.Group()
  const details = new T.Group()
  const parts = { timber, glaze, metal, glass, cotton, details }
  function mount(parent, grain, cloth) {
    const finishes = {
      timber: { map: grain, shininess: 21, specular: 0x251605 },
      glaze: { shininess: 49, specular: 0x8c8671 },
      metal: { shininess: 28, specular: 0xffe8cf },
      glass: { shininess: 42, specular: 0xffffff, transparent: true, opacity: 0.21, depthWrite: false },
      cotton: { map: cloth, shininess: 3, specular: 0x130905 },
      details: { shininess: 9, specular: 0x18140c },
    }
    for (const [key, piece] of Object.entries(parts)) {
      if (!piece.children.length) continue
      const model = batch(piece)
      if (finishes[key].map) planar(model.geometry, key === 'cotton')
      model.material.dispose()
      model.material = new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, ...finishes[key] })
      if (key === 'glass') model.castShadow = false
      parent.add(model)
    }
  }
  return { ...parts, mount }
}

// 木纹按平面投影，避免倒角板材被拉成纯色。布巾前幅和台面均使用同一经纬密度。
function planar(geo, cloth) {
  const { position: p, normal: n } = geo.attributes
  const uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const top = Math.abs(n.getY(i)) > 0.65,
      side = Math.abs(n.getX(i)) > 0.65
    const u = side ? z : x,
      v = top ? z : y
    if (cloth) uv.setXY(i, u * 3, v * 3)
    else if (z < -1 && !top) uv.setXY(i, y * 0.54, u * 1.55)
    else uv.setXY(i, u * 0.76, v * 2.04)
  }
  geo.setAttribute('uv', uv)
}

// 低分辨率循环纹理只包含纤维，物件的形状和颜色由三维模型决定。
export function weave(plaid) {
  const size = 256
  const data = new Uint8Array(size * size * 4)
  const rand = randomSequence(64)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = 4 * (y * size + x)
      if (plaid) {
        const dye = (((x >> 5) % 2) + ((y >> 5) % 2)) * 0.45
        const fiber = 255 - 12 * ((x + y) % 2) - rand() * 21
        data[offset] = fiber * (1 - dye * 0.16)
        data[offset + 1] = fiber * (1 - dye)
        data[offset + 2] = fiber * (0.91 - dye * 0.95)
      } else {
        const a = (x / size) * tau,
          b = (y / size) * tau
        const v = b + 0.083 * Math.sin(a + 1.2 * Math.sin(b * 2)) + 0.015 * Math.sin(a * 4 + b * 3)
        const stripe = Math.sin(19 * v + 1.4 * Math.sin(3 * v)) + 0.48 * Math.sin(41 * v)
        const fiber = Math.min(255, 207 + 16 * stripe + 10 * Math.cos(v * 7) + rand() * 28)
        data[offset] = fiber
        data[offset + 1] = fiber * 0.98
        data[offset + 2] = fiber * 0.95
      }
      data[offset + 3] = 255
    }
  }
  const map = new T.DataTexture(data, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export function pipe(parent, color, path, radius, steps = 15) {
  const curve = new T.CatmullRomCurve3(path.map((a) => new T.Vector3(...a)))
  return mesh(parent, new T.TubeGeometry(curve, steps, radius, 8, false), color, 0, 0, 0)
}

export function at(node, x, y, z, part) {
  const p = group(node, x, y, z)
  if (part) p.userData.part = part
  return p
}
