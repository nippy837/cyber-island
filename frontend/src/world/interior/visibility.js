import { Box3, Ray, Vector3 } from 'three'

// 斜向看火炉时茶几、看鱼时楼梯的栏杆可能正好挡住脸或缸沿。
// 只检测阻挡视线的家具。换层和摆放时重建包围盒，运动中不遍历模型三角形。
const furniture = [
  'up', 'down', 'wardrobe', 'diary', 'album', 'lamp', 'aquarium', 'stove', 'tree',
  'scope', 'radio', 'greenhouse', 'grow',
]

export function createSightlines(scene) {
  const ray = new Ray()
  const right = new Vector3(), up = new Vector3(), center = new Vector3()
  const face = new Vector3(), projected = new Vector3()
  const props = []
  let cat
  function hide(prop, hidden) {
    if (prop.hidden === hidden) return false
    prop.hidden = hidden
    // 不影响原有的显隐状态、灯光、布置和互动锚点。选取与主相机共用第零层。
    prop.node.traverse((piece) => {
      if (!piece.isMesh && !piece.isSprite) return
      if (hidden) piece.layers.disable(0)
      else piece.layers.enable(0)
    })
    return true
  }
  function refresh() {
    for (const prop of props) hide(prop, false)
    props.length = 0
    cat = scene.getObjectByName('room:cat')
    for (const id of furniture) {
      const object = scene.getObjectByName('room:' + id)
      if (!object?.visible) continue
      const node = id === 'aquarium' ? object.parent : object
      node.updateWorldMatrix(true, true)
      const bounds = new Box3()
      node.traverseVisible((piece) => {
        // 灯晕、地面阴影、热气和鱼群不决定遮挡范围。
        if (piece.isMesh && !piece.material.transparent) bounds.expandByObject(piece)
      })
      if (!bounds.isEmpty()) props.push({ id, node, bounds, hidden: false })
    }
  }
  function blocked(prop, key, guard) {
    if (prop.id === key) return false
    if (guard) {
      for (let i = -1; i <= 1; i++) {
        ray.origin.copy(face).addScaledVector(right, 0.24 * i).addScaledVector(up, -0.12)
        if (ray.intersectsBox(prop.bounds)) return true
      }
    }
    if (prop.bounds.containsPoint(center)) return false
    if (key === 'watch' && prop.id === 'aquarium') return false
    if (cat?.visible && (key === 'stove' || key === 'fireplace' || key === 'watch')) {
      // 柜子和小猫并排取景时保护两侧，而非只测它们中间的空隙。
      for (const side of [-1, 1]) {
        ray.origin.copy(cat.position).addScaledVector(right, 0.225 * side)
        ray.origin.y += 0.142
        if (ray.intersectsBox(prop.bounds)) return true
      }
    }
    ray.origin.copy(center)
    if (ray.intersectsBox(prop.bounds)) return true
    // 放大到生活细节时同时保护主体下缘，避免只露出脸、遮住猫爪。
    if (!key) return false
    const width = key === 'aquarium' ? 0.53 : 0.264
    const height = key === 'face' ? 0.21 : 0.34
    for (let i = -1; i <= 1; ++i) {
      ray.origin.copy(center).addScaledVector(right, width * i).addScaledVector(up, -height)
      if (ray.intersectsBox(prop.bounds)) return true
    }
    return false
  }
  function update(view) {
    const key = view.subject()
    const protect = ['cat', 'face', 'sofa', 'fireplace', 'aquarium', 'watch', 'table', 'stove', 'pot'].includes(key)
    const active = protect || (!key && view.close)
    if (active) {
      center.copy(view.center)
      ray.direction.subVectors(view.camera.position, center).normalize()
      right.setFromMatrixColumn(view.camera.matrixWorld, 0)
      up.setFromMatrixColumn(view.camera.matrixWorld, 1)
    }
    let guard = false
    if (cat?.visible && view.guardCat()) {
      cat.userData.head.getWorldPosition(face)
      projected.copy(face).project(view.camera)
      guard = Math.abs(projected.x) < 0.88 && Math.abs(projected.y) < 0.8
    }
    let changed = false
    for (const prop of props) {
      if (hide(prop, active && blocked(prop, key, guard))) changed = true
    }
    return changed
  }
  return { update, refresh }
}
