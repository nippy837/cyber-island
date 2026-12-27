import * as T from 'three'
import { groom, velvetSurface } from './furGroom.js'
import { strandRoots, refreshRoots } from './furRoots.js'
import { maxJoints, strandMaterial } from './furStrands.js'

// 场景、衣橱和访客小猫共用同一个流程。画布时钟由调用者驱动，不自行注册动画或定时器。
const frames = new WeakMap()
const coats = new WeakMap()
const buffer = new T.Vector2()

// 焦平面上一个世界单位的实际像素数。跟随渲染倍率而非窗口的 CSS 宽度。
function pixelDensity(renderer, camera) {
  return (
    Math.max(
      1,
      (renderer.getDrawingBufferSize(buffer).y * camera.projectionMatrix.elements[5]) /
        (camera.isPerspectiveCamera ? camera.focus : 1)
    ) * 0.5
  )
}

export function coatDetail(renderer, camera) {
  const quality = frames.get(renderer)?.quality ?? 1
  return pixelDensity(renderer, camera) * (0.55 + 0.45 * quality)
}

export function setCoatMotion(root, sway, bounce) {
  const coat = coats.get(root)?.coat.value
  if (!coat) return
  coat.z = sway
  coat.w = bounce
}

export function setFurFrame(renderer, seconds, quality = 1) {
  let frame = frames.get(renderer)
  if (!frame) {
    frame = {}
    frames.set(renderer, frame)
  }
  frame.seconds = seconds
  frame.quality = T.MathUtils.clamp(quality, 0, 1)
}

export function attachFur(mesh, region) {
  mesh.userData.furRegion = region
  return mesh
}

function settings(look, vector) {
  const length = (look?.length ?? 55) / 100
  const puff = (look?.fluff ?? 52) / 100
  if (look?.fur === 'short') vector.set(0.006 + length * 0.017, puff * 0.71, 0, 0)
  else if (look?.fur === 'fluffy') vector.set(0.009 + length * 0.025, 0.13 + puff * 0.86, 0, 0)
  else vector.set(0.007 + length * 0.018, puff * 0.83, 0, 0)
}

function visible(mesh, root) {
  for (let p = mesh; p && p !== root; p = p.parent) {
    if (!p.visible) return false
  }
  return true
}

// 所有部位共用一批纤维。部位矩阵直接取动画完成后的最终姿态，无须每帧重建几何。
function bundle(root, parts, coat, compact) {
  const limit = compact ? 6144 : 49152
  const frame = new T.Vector4()
  const joints = Array.from({ length: maxJoints }, () => new T.Matrix4())
  const head = parts.find((p) => p.mesh.userData.furRegion === 'head')?.mesh ?? root
  const { geometry, anchors } = strandRoots(parts, limit)
  const fur = new T.Mesh(geometry, strandMaterial(coat, frame, joints))
  fur.name = 'furStrands'
  fur.raycast = () => {}
  fur.onBeforeRender = (renderer, scene, camera) => {
    const clock = frames.get(renderer)
    const quality = clock?.quality ?? 1
    const unit = 1 / pixelDensity(renderer, camera)
    const diameter = (head.matrixWorld.getMaxScaleOnAxis() * 0.53) / unit
    const alpha = T.MathUtils.smoothstep(diameter, 48, 108) * T.MathUtils.smoothstep(quality, 0, 0.24)
    if (!alpha) {
      geometry.instanceCount = 0
      return
    }
    const count = Math.min(limit, 8.9 * Math.pow(diameter - 36, 1.41)) * quality
    geometry.instanceCount = Math.ceil(count)
    // 景深缓存原本不透明，用 alpha 留下透过毛丝的背景比例。透明衣橱仍按标准方式合成。
    fur.material.blendSrcAlpha = renderer.getRenderTarget()?.depthTexture ? T.ZeroFactor : T.OneFactor
    frame.set(clock?.seconds ?? 0, unit, count, alpha)
    for (let i = 0; i < parts.length; i++) {
      const { mesh } = parts[i]
      if (visible(mesh, root)) joints[i].multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld)
      else joints[i].elements[15] = 0
    }
  }
  root.add(fur)
  return { fur, anchors }
}

function sameMesh(part, current) {
  return (
    part.mesh === current.mesh &&
    part.surface === current.mesh.material &&
    part.geometry.attributes.position.count === current.geometry.attributes.position.count &&
    part.geometry.index?.count === current.geometry.index?.count
  )
}

export function updateFur(root, look, compact = false) {
  const parts = []
  root.traverse((mesh) => {
    if (mesh.isMesh && mesh.userData.furRegion && parts.length < maxJoints)
      parts.push({ mesh, geometry: mesh.geometry, dye: mesh.geometry.attributes.color?.version })
  })
  const old = coats.get(root)
  if (
    old &&
    old.parts.length === parts.length &&
    old.compact === compact &&
    parts.every((part, i) => sameMesh(old.parts[i], part))
  ) {
    settings(look, old.coat.value)
    // 毛长和蓬松度只改 uniform。脸型或花色改变时只写入换过的表面，保留原来的 GPU 缓冲。
    const changed = parts.map(({ mesh, geometry, dye }, i) => {
      const part = old.parts[i]
      if (part.geometry === geometry && part.dye === dye) return false
      groom(mesh)
      part.geometry = geometry
      part.dye = dye
      return true
    })
    if (changed.some(Boolean)) refreshRoots(old.fur.geometry, old.anchors, old.parts, changed)
    return
  }
  if (old) disposeFur(root)
  if (!parts.length) return
  const coat = { value: new T.Vector4() }
  settings(look, coat.value)
  for (const part of parts) {
    groom(part.mesh)
    part.original = part.mesh.material
    part.surface = velvetSurface(part.original, coat)
    part.mesh.material = part.surface
  }
  coats.set(root, { parts, coat, compact, ...bundle(root, parts, coat, compact) })
}

export function disposeFur(root) {
  const row = coats.get(root)
  if (!row) return
  coats.delete(root)
  row.fur.removeFromParent()
  row.fur.geometry.dispose()
  row.fur.material.dispose()
  for (const { mesh, surface, original } of row.parts) {
    if (mesh.material === surface) mesh.material = original
    surface.dispose()
  }
}
