import * as T from 'three'
import placements from '../../decor/placements.json' with { type: 'json' }

// 三扇窗共用同一张颜色缓冲。只为正在看见的窗绘制海岛，读原场景的实时天气、
// 摆设和潮汐。窗帘、窗框、挂件和花房的黄铜格栅留在近处，随室内相机遮挡远景。
export function createHomeWindow() {
  const target = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace })
  const eye = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 114)
  const clip = new T.Matrix4(), frustum = new T.Frustum()
  const panes = []
  let active, last = -Infinity
  function attach(floor, mesh) {
    panes[floor] = mesh
    mesh.material.map = target.texture
  }
  function due(view, floor, now, quality, still) {
    const pane = panes[floor]
    if (!pane || (!still && floor === active && now - last < (quality > 0.55 ? 113 : 232))) return false
    last = now
    const { camera } = view
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    pane.updateWorldMatrix(true, false)
    const visible = frustum.setFromProjectionMatrix(clip).intersectsObject(pane)
    active = floor
    return visible
  }
  function render(renderer, view, quality, world, { house }, cat) {
    const attic = active === 2
    const panoramic = active === 3
    const aspect = panoramic ? 11.379 / 3.409 : attic ? 1 : 2.34 / 1.519
    const width = (panoramic ? 1008 : 576) * (quality > 0.55 ? 1 : 0.5)
    target.setSize(width, Math.round(width / aspect))
    const w = panoramic ? 29 : attic ? 10.76 : 16.35
    eye.left = -w / 2
    eye.right = w / 2
    eye.top = w / (2 * aspect)
    eye.bottom = -eye.top
    eye.updateProjectionMatrix()
    const heading = house.rotation.y - placements.house.angle
    const yaw = heading - 0.32 + (view.yaw - 0.27) * 0.33
    const x = house.position.x - placements.house.x + (panoramic ? 0 : attic ? -1.57 : 1.57)
    const z = house.position.z - placements.house.z
    const cx = x - 0.41 * view.center.x
    const cy = 3.38 + 0.58 * (view.center.pitch - 0.32) + (attic ? 0.36 : 0)
    eye.position.set(cx + 28 * Math.sin(yaw), cy + 5.64 + active * 1.17, z + 28 * Math.cos(yaw))
    eye.lookAt(cx, cy, z)
    const old = renderer.getRenderTarget()
    const visible = cat.visible, open = house.visible
    const shadow = renderer.shadowMap
    const redraw = shadow.needsUpdate
    try {
      cat.visible = house.visible = false
      // 室外的影子在主场景刷新，不能让窗景抢走楼层更换时的阴影更新。
      shadow.needsUpdate = false
      renderer.setRenderTarget(target)
      renderer.render(world, eye)
    } finally {
      renderer.setRenderTarget(old)
      shadow.needsUpdate = redraw
      cat.visible = visible
      house.visible = open
    }
  }
  return {
    attach,
    due,
    render,
    dispose() {
      for (const pane of panes) if (pane) pane.material.map = null
      target.dispose()
    },
  }
}
