import { Box3, Frustum, Matrix4, Vector3, MathUtils } from 'three'
import { islands, bridges, extent, centerX, centerZ } from './archipelago.js'
import { createFoodIsland } from './foodIsland.js'

// 岛的静态景观和跨海桥一起做粗剔除。可搬走的物品挂在公共根节点，仍由各自的包围球剔除。
const builders = { food: createFoodIsland }

function bounds(id, { x, z, rx, rz }) {
  const box = new Box3(new Vector3(x - rx, -0.4, z - rz), new Vector3(x + rx, 4, z + rz))
  for (const { from, to, a, b } of bridges) {
    if (from !== id && to !== id) continue
    for (const [u, v] of [a, b]) box.expandByPoint(new Vector3(u, 1, v))
  }
  return box.expandByScalar(1.2)
}

export function createDistricts(root, renderer, sun, apples) {
  const areas = Object.entries(islands)
    .filter(([id]) => builders[id])
    .map(([id, region]) => ({ ...builders[id](root, apples), box: bounds(id, region) }))
  const clip = new Matrix4()
  const frustum = new Frustum()
  const all = {
    x: centerX,
    z: centerZ,
    radius: Math.ceil(Math.hypot(extent.right - centerX, extent.front - centerZ)),
  }
  const local = Object.values(islands).map(({ x, z, rx, rz }) => ({
    x,
    z,
    radius: Math.ceil(Math.max(rx, rz) + 2),
  }))
  let coverage

  // 只在远近景切换时重绘静态阴影。光源与目标一起移动，保持两岸光线方向相同。
  function light(view, quality) {
    const { x, z } = view.center
    const half = 0.5 * Math.max(view.span, view.span / view.aspect)
    const next =
      local.find(
        (zone) => Math.hypot(zone.x - x, zone.z - z) + half < zone.radius - (coverage === zone ? 0.3 : 1.6)
      ) ?? all
    const pixels = Math.min(renderer.capabilities.maxTextureSize, quality < 0.3 ? 1024 : 2048)
    const shadow = sun.shadow
    if (coverage === next && shadow.mapSize.x === pixels) return
    if (shadow.mapSize.x !== pixels) {
      shadow.map?.dispose()
      shadow.map = null
      shadow.mapSize.set(pixels, pixels)
    }
    coverage = next
    const r = next.radius
    sun.target.position.set(next.x, 0, next.z)
    sun.position
      .set(-6, 10, 5)
      .multiplyScalar(1 + r / 11)
      .add(sun.target.position)
    Object.assign(shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 32 + 3 * r })
    shadow.camera.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate = true
  }

  return {
    fixtures: areas.flatMap(({ fixtures }) => fixtures),
    tick(view, quality, env) {
      const camera = view.camera
      frustum.setFromProjectionMatrix(
        clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      )
      const detail = MathUtils.smoothstep(1 / view.pixelSize, 24, 105) * (0.55 + 0.45 * quality)
      light(view, quality)
      for (const area of areas) {
        const visible = frustum.intersectsBox(area.box)
        if (area.visible !== visible) {
          area.visible = visible
          renderer.shadowMap.needsUpdate = true
        }
        area.tick({ ...env, visible, detail })
      }
    },
  }
}
