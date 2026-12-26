import * as T from 'three'
import { box, cylinder, group, mesh, oval, place, ring, tau } from '../shapes.js'
import { model, sides } from '../lifeShapes.js'
import { finish } from './finish.js'

export const wood = 0xad5f39
export const walnut = 0x673621
export const honey = 0xf2b16a
export const pine = 0x14675b
export const mint = 0x46a18a
export const cider = 0xb71f37
export const red = 0xfa4950
export const cream = 0xffefcd
export const gilt = 0xffbd4a
export const ink = 0x212c36

// 每个家具只保留一个拾取根节点，固定细节合批，动画部件独立。
export function station(scene, id, x, z, yaw, build) {
  const root = group(scene, x, 0, z, yaw)
  root.name = root.userData.part = 'room:' + id
  if (build) {
    const piece = model(root, null, 0, 0, 0, build)
    if (['wardrobe', 'diary', 'album', 'fireplace', 'radio', 'window'].includes(id)) finish(scene, piece)
  }
  return root
}

// 小物件用低面数模型。经 batch 烘焙后无需每一粒装饰单独绘制。
const beadGeo = new T.SphereGeometry(1, 8, 5)
const stud = new T.SphereGeometry(1, 6, 4)
export function bead(p, color, x, y, z, w, h = w, d = w) {
  const obj = mesh(p, Math.max(w, h, d) < 0.055 ? stud : beadGeo, color, x, y, z)
  obj.scale.set(w, h, d)
  return obj
}

export function cord(p, color, radius, coords) {
  const path = new T.CatmullRomCurve3(coords.map((xyz) => new T.Vector3(...xyz)))
  mesh(p, new T.TubeGeometry(path, coords.length * 3, radius, 5), color, 0, 0, 0)
}

export function star(p, color, x, y, z, size) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const r = size * (i % 2 ? 0.48 : 1)
    const a = (i * tau) / 10
    const point = [r * Math.sin(a), r * Math.cos(a)]
    if (i === 0) shape.moveTo(...point)
    else shape.lineTo(...point)
  }
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, {
    depth: size * 0.13,
    bevelSize: size * 0.05,
    bevelThickness: size * 0.08,
    bevelSegments: 2,
  })
  return mesh(p, geo, color, x, y, z)
}

export function bow(p, color, x, y, z, size) {
  const ribbon = group(p, x, y, z)
  ribbon.scale.setScalar(size)
  for (const s of sides) {
    oval(ribbon, color, 0.53 * s, 0.09, 0, 0.54, 0.37, 0.16).rotation.z = 0.24 * s
    box(ribbon, color, 0.34 * s, -0.44, -0.01, 0.33, 1, 0.12, 0.06).rotation.z = s * 0.58
    bead(ribbon, cider, 0.46 * s, 0.06, 0.15, 0.27, 0.06, 0.035).rotation.z = 0.18 * s
  }
  oval(ribbon, color, 0, 0, 0.1, 0.26, 0.28, 0.21)
  bead(ribbon, gilt, 0, 0, 0.3, 0.106)
  return ribbon
}

export function plant(root, x, y, z, size, color = cream) {
  const pot = group(root, x, y, z)
  pot.scale.setScalar(size)
  cylinder(pot, color, 0, 0.12, 0, 0.16, 0.113, 0.24)
  ring(pot, honey, 0, 0.23, 0, 0.151, 0.018)
  cylinder(pot, walnut, 0, 0.234, 0, 0.145, 0.145, 0.01)
  for (let i = 0; i < 9; i++) {
    const sprig = group(pot, 0, 0.24, 0, i * 2.4)
    const h = i % 2 ? 0.15 : 0.22
    bead(sprig, [pine, 0x669e45, mint][i % 3], 0.1, h * 0.78, 0, 0.057, h, 0.084).rotation.z =
      -0.4 - (i % 4) * 0.18
  }
}

// 纹理由画布原生绘制。尺寸随场景固定，放大依然能看见墙纸和木纹。
export function paint(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function surface(parent, map, x, y, z, w, h, light = true) {
  // 低角度近看时保留墙纸和地板的细纹。
  map.anisotropy = 4
  const material = light ? new T.MeshLambertMaterial({ map }) : new T.MeshBasicMaterial({ map })
  const obj = place(parent, new T.Mesh(new T.PlaneGeometry(w, h), material), x, y, z)
  obj.receiveShadow = light
  return obj
}

export function emissive(obj, color, intensity = 0.5) {
  obj.material.emissive.set(color)
  obj.material.emissiveIntensity = intensity
  obj.castShadow = false
  return obj
}

// 小面积的暖光用柔光精灵，避免给每个灯泡都加实时光源。
export function halo(parent, color, x, y, z, scale, strength = 0.4) {
  const map = paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.22, '#ffffff8c')
    g.addColorStop(0.65, '#ffffff20')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const mat = new T.SpriteMaterial({
    map,
    color,
    transparent: true,
    depthWrite: false,
    opacity: strength,
    blending: T.AdditiveBlending,
  })
  const obj = place(parent, new T.Sprite(mat), x, y, z)
  obj.scale.setScalar(scale)
  obj.raycast = () => {}
  return obj
}
