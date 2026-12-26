import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const tau = Math.PI * 2
export function randomSequence(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

export function place(parent, obj, x, y, z, rotation = 0) {
  parent.add(obj)
  obj.position.set(x, y, z)
  obj.rotation.y = rotation
  return obj
}

export function group(parent, ...position) {
  return place(parent, new T.Group(), ...position)
}

export function partGroup(parent, part, x = 0, y = 0, z = 0, rotation = 0) {
  const node = group(parent, x, y, z, rotation)
  node.userData.part = part
  return node
}

function partOfObject(object) {
  for (let node = object; node; node = node.parent) {
    if (node.userData.part) return node.userData.part
  }
  return null
}

// 合并前每个三角形都只属于一个物件，取命中面的任一顶点即可还原物件名。
export function partOfHit({ object, face }) {
  const ids = object.geometry?.attributes.part
  const part = ids && face ? object.userData.parts[ids.getX(face.a)] : null
  return part ?? partOfObject(object)
}

const sphere = new T.SphereGeometry(1, 12, 8)
const pebble = new T.DodecahedronGeometry(1)
const paints = new Map()
export function mesh(parent, geo, color, x, y, z) {
  if (!paints.has(color)) paints.set(color, new T.MeshLambertMaterial({ color }))
  return place(parent, new T.Mesh(geo, paints.get(color)), x, y, z)
}

export function oval(p, c, x, y, z, w, h = w, d = w, rough = false) {
  const m = mesh(p, rough ? pebble : sphere, c, x, y, z)
  m.scale.set(w, h, d)
  return m
}

export function box(p, c, x, y, z, w, h, d, r = 0) {
  const geo = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)
  return mesh(p, geo, c, x, y, z)
}

export function cylinder(p, c, x, y, z, top, bottom, height, sides = 16) {
  return mesh(p, new T.CylinderGeometry(top, bottom, height, sides), c, x, y, z)
}

export function ring(p, c, x, y, z, radius, thickness) {
  const m = mesh(p, new T.TorusGeometry(radius, thickness, 6, 32), c, x, y, z)
  m.rotation.x = Math.PI / 2
  return m
}

// 把固定摆件的位置、法线和颜色烘焙到同一个网格，避免每片叶子都发起绘制请求。
export function batch(root) {
  root.updateMatrixWorld(true)
  let size = 0
  const meshes = []
  root.traverse((obj) => {
    if (!obj.isMesh) return
    size += obj.geometry.attributes.position.count
    meshes.push(obj)
  })
  const positions = new T.BufferAttribute(new Float32Array(size * 3), 3)
  const normals = new T.BufferAttribute(new Float32Array(size * 3), 3)
  const colors = new T.BufferAttribute(new Float32Array(size * 3), 3)
  const partIds = new T.Uint8BufferAttribute(size, 1)
  const parts = [null]
  const indices = []
  const vector = new T.Vector3()
  const matrix = new T.Matrix3()
  let offset = 0
  for (const m of meshes) {
    const { index, attributes: a } = m.geometry
    const color = m.material.color
    const part = partOfObject(m)
    if (!parts.includes(part)) parts.push(part)
    partIds.array.fill(parts.indexOf(part), offset, offset + a.position.count)
    matrix.getNormalMatrix(m.matrixWorld)
    for (let i = 0; i < a.position.count; i++) {
      const j = offset + i
      vector.fromBufferAttribute(a.position, i).applyMatrix4(m.matrixWorld)
      positions.setXYZ(j, vector.x, vector.y, vector.z)
      vector.fromBufferAttribute(a.normal, i).applyNormalMatrix(matrix)
      normals.setXYZ(j, vector.x, vector.y, vector.z)
      const shade = m.geometry === sphere ? 0.83 + 0.17 * a.position.getY(i) : 1
      // 允许局部模型在曲面上烘焙渐变，合批后仍共用材料和拾取编号。
      if (a.color) {
        colors.setXYZ(
          j,
          color.r * shade * a.color.getX(i),
          color.g * shade * a.color.getY(i),
          color.b * shade * a.color.getZ(i)
        )
      } else colors.setXYZ(j, color.r * shade, color.g * shade, color.b * shade)
    }
    for (let i = 0; i < (index?.count ?? a.position.count); i++) {
      indices.push(offset + (index ? index.getX(i) : i))
    }
    offset += a.position.count
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', positions)
  geo.setAttribute('normal', normals)
  geo.setAttribute('color', colors)
  geo.setIndex(indices)
  const obj = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  if (parts.length > 1) {
    geo.setAttribute('part', partIds)
    obj.userData.parts = parts
  }
  obj.castShadow = obj.receiveShadow = true
  return obj
}

// 接触阴影只用一张渐变贴图，弥补散射光下物体脚部缺少的遮蔽。
export function contactShadows(scene, spots, tint = '#253023') {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, tint + '92')
  grad.addColorStop(0.5, tint + '44')
  grad.addColorStop(1, tint + '00')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const material = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
  })
  const patches = new T.InstancedMesh(new T.PlaneGeometry(2, 2), material, spots.length)
  patches.raycast = () => {}
  const dummy = new T.Object3D()
  dummy.rotation.x = -Math.PI / 2
  spots.forEach(([x, y, z, w, d = w], i) => {
    dummy.scale.set(w, d, 1)
    dummy.position.set(x, y + 0.006, z)
    dummy.updateMatrix()
    patches.setMatrixAt(i, dummy.matrix)
  })
  scene.add(patches)
  return patches
}
