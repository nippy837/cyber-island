import { Plane, Raycaster, Vector3, MathUtils } from 'three'

export const unit = (v) => MathUtils.clamp(v, 0, 1)
export const deltaAngle = (n) => Math.atan2(Math.sin(n), Math.cos(n))
const horizontal = new Vector3(0, 1, 0)

// 所有坐标都是画布 CSS 像素。工作面和场景共用真实相机，设备像素比、缩放和转动无需补偿。
export function handSpace(view) {
  const ray = new Raycaster()
  const plane = new Plane()
  const local = new Vector3()
  function screen(x, y, z) {
    local.set(x, y, z).project(view.camera)
    return {
      x: ((local.x + 1) * view.span) / view.pixelSize / 2,
      y: ((1 - local.y) * view.span) / (view.aspect * view.pixelSize * 2),
    }
  }
  function onPlane(p, y) {
    ray.setFromCamera(
      {
        x: (2 * p.x * view.pixelSize) / view.span - 1,
        y: 1 - (p.y * 2 * view.aspect * view.pixelSize) / view.span,
      },
      view.camera
    )
    return ray.ray.intersectPlane(plane.set(horizontal, -y), local)
  }
  function nearby(p, x, y, z, r, tolerance = 18) {
    const q = screen(x, y, z)
    return Math.hypot(q.x - p.x, q.y - p.y) <= Math.max(tolerance, r / view.pixelSize)
  }
  return { screen, onPlane, nearby }
}

// 连续碰撞在本机逐样本计算。仅在松手或落刀后发送有限长度的轨迹，保留首尾和转折。
// 相同时间戳的触控板事件不能凭空增加操作时长。
export function trace(start, x, y) {
  const round = (v) => Math.round(unit(v) * 10000) / 10000
  const path = [[round(x), round(y), 0]]
  let step = 8
  function add(point, x, y) {
    const t = Math.round(point.at - start.at)
    if (!Number.isFinite(t + x + y) || t < 1 || t > 12000) return
    const last = path.at(-1)
    if (t < last[2]) return
    if (last[2] && (t === last[2] || t - path.at(-2)[2] < step)) path.pop()
    path.push([round(x), round(y), t])
    if (path.length > 48) {
      for (let i = path.length - 2; i > 0; i -= 2) path.splice(i, 1)
      step *= 2
    }
  }
  return {
    add,
    path,
    get ms() {
      return path.at(-1)[2]
    },
    get length() {
      let length = 0
      for (let i = 1; i < path.length; i++)
        length += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
      return length
    },
  }
}

export function cell(u, v) {
  return 1 << (Math.min(3, Math.floor(unit(v) * 4)) * 6 + Math.min(5, Math.floor(unit(u) * 6)))
}

// 从起点移动到目标上方，再顺势推远或向下压使器皿倾斜。
// 沿两点的投影量求进度，横竖屏和旋转相机共用一套拖拽。
export function carryPath(a, b, start) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    size = Math.max(1, Math.hypot(dx, dy))
  return (p) => {
    const x = p.x - start.x,
      y = p.y - start.y
    const progress = (x * dx + y * dy) / (size * size)
    const extra = Math.abs(y * dx - x * dy) / size
    return {
      travel: unit(progress),
      tilt:
        unit((progress - 0.76) / 0.34 + Math.max(0, extra - 0.05 * size) / (size * 0.27)) *
        MathUtils.smoothstep(progress, 0.65, 0.96),
    }
  }
}
