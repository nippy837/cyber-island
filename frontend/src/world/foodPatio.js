import * as T from 'three'
import { batch, cylinder, group, mesh, randomSequence, tau } from './shapes.js'
import { bead, board, leaf, turned } from './miniature.js'
import { cocoa, ivory, oak, rod, sides } from './lifeShapes.js'
import { blossom } from './cottage.js'
import { fabric } from './tailoring.js'
import { warmLights } from './foodLights.js'

export function seasideBench(p) {
  for (const s of sides) {
    const x = 0.486 * s
    for (const d of sides) {
      rod(p, cocoa, [x, 0.013, 0.218 * d], [x, 0.334, 0.166 * d], 0.036, 0.049)
      board(p, 0x633629, x, 0.033, 0.218 * d, 0.092, 0.065, 0.103)
    }
    board(p, oak, x, 0.288, 0, 0.086, 0.075, 0.539)
    board(p, cocoa, x, 0.502, -0.201, 0.072, 0.518, 0.071).rotation.x = -0.129
    board(p, cocoa, x, 0.39, 0.164, 0.06, 0.275, 0.066)
    board(p, 0xe99e54, x, 0.515, 0.026, 0.095, 0.049, 0.451, 0.017)
  }
  for (let j = -1; j <= 1; ++j) {
    const color = j === 0 ? 0xeb9c50 : 0xd88541
    board(p, color, 0, 0.342, j * 0.154, 1.262, 0.058, 0.145, 0.018)
    board(p, color, 0, 0.586 + j * 0.133, -0.185 - j * 0.017, 1.28, 0.116, 0.052, 0.016).rotation.x = -0.129
    for (const side of sides) bead(p, 0x6e432d, side * 0.486, 0.586 + 0.133 * j, -0.154 - j * 0.017, 0.015)
  }
}

// 双向纱线交织的格纹。纹理仅生成一次并由两桌共享，mipmap 让远景的小格不闪烁。
function woven() {
  const n = 64
  const data = new Uint8Array(n * n * 4)
  const rand = randomSequence(177)
  const colors = [
    [255, 241, 212],
    [255, 146, 115],
    [219, 50, 44],
  ]
  for (let v = 0; v < n; v++) {
    for (let u = 0; u < n; u++) {
      const tint = colors[Math.floor((2 * u) / n) + Math.floor((2 * v) / n)]
      const thread = (u % 4 === 0 || v % 4 === 0 ? 0.91 : 0.99) + 0.05 * (rand() - 0.5)
      const i = 4 * (v * n + u)
      for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, tint[c] * thread)
      data[i + 3] = 255
    }
  }
  const texture = new T.DataTexture(data, n, n)
  texture.colorSpace = T.SRGBColorSpace
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export function tablecloth() {
  // 圆桌中央平整，布面越过桌沿后依重力垂落，褶皱从边缘自然散开。
  const segments = 52
  const drape = [
    [0.001, 0, 0],
    [0.383, 0, 0],
    [0.406, -0.008, 0.002],
    [0.418, -0.026, 0.005],
    [0.43, -0.093, 0.026],
    [0.447, -0.168, 0.041],
    [0.451, -0.187, 0.045],
  ]
  const uv = []
  const napkin = fabric(new T.Group(), 0xffffff, segments, drape.length - 1, (u, v) => {
    const [radius, h, fold] = drape[Math.round(v * (drape.length - 1))]
    const a = tau * u
    const wrinkle = Math.sin(a * 11 + 0.23 * Math.cos(a * 4))
    const r = radius + fold * (wrinkle + 0.32 * Math.sin(a * 5))
    const spread = (radius - h) * 4.01
    uv.push(Math.sin(a) * spread + 0.22, Math.cos(a) * spread)
    return [r * Math.sin(a), 0.575 + h + fold * 0.6 * Math.cos(4 * a), r * Math.cos(a)]
  })
  napkin.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const gingham = woven()
  napkin.material = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    map: gingham,
    emissive: 0xffaf67,
    emissiveMap: gingham,
    emissiveIntensity: 0,
  })
  napkin.castShadow = napkin.receiveShadow = true
  return napkin
}

import {angles} from './restaurant/seats.js'
function stool(root, angle) {
  const p = group(root, 0.567 * Math.sin(angle), 0, 0.567 * Math.cos(angle), angle)
  p.userData.part = 'stool:'+root.name+':'+angles.indexOf(angle)
  for (let i = 0; i < 3; i++) {
    const leg = group(p, 0, 0, 0, (i * tau) / 3)
    rod(leg, cocoa, [0, 0, 0.118], [0, 0.269, 0.069], 0.019, 0.026)
  }
  cylinder(p, oak, 0, 0.273, 0, 0.142, 0.11, 0.046, 12)
  cylinder(p, 0xe69951, 0, 0.301, 0, 0.142, 0.146, 0.039)
  cylinder(p, 0xffc476, 0, 0.324, 0, 0.129, 0.142, 0.014)
}

export function teaTable(p) {
  cylinder(p, oak, 0, 0.043, 0, 0.151, 0.204, 0.07, 12)
  cylinder(p, cocoa, 0, 0.295, 0, 0.052, 0.078, 0.469)
  cylinder(p, oak, 0, 0.508, 0, 0.394, 0.382, 0.114, 26)
  for (const angle of angles) stool(p, angle)
}

// 花瓶单独合批，倒水和收桌时给水壶、抹布让出位置。
export function tableVase(p, accent) {
  p=group(p,0.226,0.11,0.102)
  p.scale.setScalar(0.81)
  const vase = turned(
    [
      [0, 0],
      [0.046, 0],
      [0.065, 0.046],
      [0.072, 0.103],
      [0.041, 0.132],
      [0.037, 0.16],
      [0.045, 0.165],
      [0.029, 0.172],
    ],
    12
  )
  mesh(p, vase, ivory, 0, 0.573, 0)
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4
    const x = 0.048 * Math.cos(a),
      z = 0.044 * Math.sin(a)
    const h = 0.825 + 0.035 * Math.sin(5 * i)
    rod(p, 0x568530, [0, 0.713, 0], [x, h, z], 0.006)
    leaf(p, 0x63a731, 0, 0.733, 0, 0.111, 0.038, Math.cos(a), Math.sin(a))
    blossom(p, i % 3 ? accent : ivory, x, h, z, 0.055)
  }
}

export function festoon(terrain, endpoints, height) {
  const [a, b] = endpoints
  const posts = new T.Group()
  const y = height + 1.491
  for (const { x, z } of endpoints) {
    cylinder(posts, oak, x, height + 0.754, z, 0.05, 0.068, 1.555, 9)
    cylinder(posts, 0x70442d, x, height + 0.101, z, 0.075, 0.086, 0.215, 10)
    cylinder(posts, 0xfcbe68, x, y, z, 0.067, 0.073, 0.061, 10)
    bead(posts, 0x633128, x, y + 0.061, z, 0.071, 0.078, 0.071)
  }
  const bulb = new T.Group(),
    lamps = []
  let prev = [a.x, y, a.z]
  for (let i = 1; i <= 18; i++) {
    const t = i / 18
    const point = [a.x + (b.x - a.x) * t, y - 0.316 * Math.sin(Math.PI * t), a.z + (b.z - a.z) * t]
    rod(posts, 0x5b4531, prev, point, 0.009)
    prev = point
    if (i % 2 === 0) continue
    const [x, h, z] = point
    cylinder(posts, 0x643f29, x, h - 0.035, z, 0.018, 0.027, 0.077, 7)
    bead(bulb, i % 4 === 1 ? 0xffbe54 : 0xffeea0, x, h - 0.117, z, 0.057, 0.071, 0.057)
    lamps.push([x, h - 0.117, z, 0.276, i % 6 === 3 ? height : null])
  }
  const timber = batch(posts),
    glass = batch(bulb)
  timber.userData.climate = 'fence'
  glass.material = new T.MeshBasicMaterial({ vertexColors: true })
  glass.castShadow = false
  terrain.add(timber, glass)
  return warmLights(terrain, lamps)
}
