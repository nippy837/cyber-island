import { MathUtils } from 'three'

// 毛丝与皮肤共享骨骼。命中帽沿、耳朵或脸颊时，按头部局部坐标判定左右侧。
export function regionOf(contact) {
  if (!contact?.object) return
  let node = contact.object
  while (node && !node.userData.furRegion) {
    if (node.name === 'cook:toque') return { zone: 'hat', side: 0 }
    node = node.parent
  }
  if (!node) return
  const local = node.worldToLocal(contact.point.clone())
  const side = Math.sign(local.x) || 1
  switch (node.userData.furRegion) {
    case 'ear':
      return { zone: 'ear', side: Math.sign(node.position.x) || side }
    case 'head':
      return { zone: local.y < 0.072 && local.z > 0 && Math.abs(local.x) > 0.04 ? 'cheek' : 'head', side }
    default:
      return { zone: 'back', side }
  }
}

export function petTouch(view, start, contact, react, adjust, tap) {
  const area = regionOf(contact)
  if (!area) return
  const hat = area.zone === 'hat'
  const span = MathUtils.clamp(0.16 / view.pixelSize, 32, 119)
  let moved = false
  function move(point) {
    const dx = point.x - start.x,
      dy = point.y - start.y
    if (Math.hypot(dx, dy) < 4 && !moved) return
    moved = true
    const direction = MathUtils.clamp(dx / span, -1, 1)
    const down = MathUtils.clamp(dy / span, -1, 1)
    if (hat) adjust(MathUtils.clamp((dx - dy * 0.19) / span, -1, 1), false)
    else react('stroke', { ...area, direction, down })
  }
  return {
    move,
    end(p, canceled) {
      if (canceled) {
        if (hat) adjust(0, true)
        return
      }
      move(p)
      if (!moved) tap?.(p)
      else if (hat) adjust(null, true)
    },
  }
}
