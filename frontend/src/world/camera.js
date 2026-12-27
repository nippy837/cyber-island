import { MathUtils, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { areaShot, extent, worldSize, islands } from './archipelago.js'

const { clamp } = MathUtils
const keys = ['x', 'y', 'z', 'yaw', 'pitch', 'scale']
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))

// 以相框在世界中的尺寸（倍率的倒数）插值。中心和尺寸使用同一个弹簧，
// 滚轮连续缩放时，光标下那一点在每一帧都留在原位置。
export function createCamera(indoor = false, studio = null) {
  const camera = studio?.distance
    ? new PerspectiveCamera(30, 1, 0.045, 32)
    : new OrthographicCamera(-10, 10, 6, -6, 0.1, 150)
  const home = studio
    ? { ...studio.pose, scale: 1 }
    : indoor
      ? { x: 0, y: 1.37, z: 0, yaw: 0.52, pitch: 0.53, scale: 1 }
      : { x: 0, y: 0.94, z: 0, yaw: 0, pitch: 0.59, scale: 1 }
  const view = { ...home }
  const goal = { ...home }
  const speed = Object.fromEntries(keys.map((key) => [key, 0]))
  const right = new Vector3()
  const up = new Vector3()
  const normal = new Vector3()
  const target = new Vector3()
  const localMin = indoor ? [-3.3, 0, -2.45] : [-7, 0, -7]
  const localMax = indoor ? [3.3, 3.35, 2.45] : [7, 4.9, 7]
  const worldMin = [extent.left, 0, extent.back]
  const worldMax = [extent.right, 5.75, extent.front]
  const minScale = 1 / (indoor ? 24 : 48)
  let maxScale = 1.2,
    remote = false,
    frequency = 20,
    area
  const archipelago = () => !indoor && !remote
  const top = indoor ? 0.5 : 0.46
  let width = 1,
    height = 1,
    span = 1,
    minPitch = 0.2
  let moving = false
  let diving = false
  let tier = 1

  // 取景跟着所在海域和屋脊高度变化。只要玩家自己移动了镜头，升级和换装就不抢回视角。
  function framing() {
    const portrait = width < height
    home.pitch = diving ? 0.43 : portrait ? 0.72 : 0.59
    home.scale = diving ? (portrait ? 0.643 : 0.64) : 1
    home.y = diving ? 0.12 : tier >= 5 ? 1.62 : tier >= 3 ? 1.18 : 0.94
    home.z = diving ? 0.54 : 0
  }

  function frame(underwater, house, away = underwater) {
    if (indoor || (diving === underwater && tier === house && remote === away)) return
    const crossing = diving !== underwater || remote !== away
    const natural = !changed()
    diving = underwater
    tier = house
    remote = away
    if (crossing) {
      area = undefined
      resize(width, height)
    }
    framing()
    if (crossing || natural) reset(crossing)
  }

  function axes(pose) {
    const c = Math.cos(pose.yaw),
      s = Math.sin(pose.yaw)
    const sin = Math.sin(pose.pitch),
      cos = Math.cos(pose.pitch)
    right.set(c, 0, -s)
    up.set(-s * sin, cos, -c * sin)
    normal.set(s * cos, sin, c * cos)
  }

  // 正交投影沿视线移动焦点不改变画面。优先沿视线找落在岛内的点，
  // 到达最外沿才限制平移，避免高倍率时在树梢、屋顶处撞上地面边界。
  function constrain(pose, followingGuest = false) {
    const low = archipelago() ? worldMin : localMin
    const high = archipelago() ? worldMax : localMax
    pose.pitch = clamp(pose.pitch, minPitch, 1.28)
    pose.scale = clamp(pose.scale, minScale, maxScale)
    // 顾客的小船会驶出常规观察边界。跟拍中心取自场景坐标，手动操作仍受地图边界约束。
    if (followingGuest && archipelago()) return
    if (indoor && !studio) pose.yaw = clamp(pose.yaw, 0.04, 1.4)
    axes(pose)
    let near = -Infinity,
      far = Infinity
    for (let i = 0; i < 3; ++i) {
      const d = normal.getComponent(i)
      if (Math.abs(d) < 0.00001) continue
      const p = pose[keys[i]]
      const a = (low[i] - p) / d
      const b = (high[i] - p) / d
      near = Math.max(near, Math.min(a, b))
      far = Math.min(far, Math.max(a, b))
    }
    const t = near <= far ? clamp(0, near, far) : 0
    pose.x = clamp(pose.x + normal.x * t, low[0], high[0])
    pose.y = clamp(pose.y + normal.y * t, low[1], high[1])
    pose.z = clamp(pose.z + normal.z * t, low[2], high[2])
    studio?.constrain?.(pose, width, height, span)
  }

  function layout() {
    // 弧形转场的两端都合法，途中仍可能越过墙角。用同一组室内边界裁定每帧。
    studio?.constrain?.(view, width, height, span)
    const w = span * view.scale
    const h = (w * height) / width
    // 贴近时缩短视线穿过雾气的距离，同时保证低俯角下近裁面不切断海面。
    const distance =
      studio?.distance?.(w, h) ??
      Math.max(
        24 - 13 * MathUtils.smoothstep(1 / view.scale, 1.45, 4.8),
        (h * (1 - top)) / Math.tan(view.pitch) + 2
      )
    axes(view)
    target.set(view.x, view.y, view.z)
    camera.position.copy(target).addScaledVector(normal, distance)
    camera.lookAt(target)
    if (camera.isPerspectiveCamera) {
      // span 定义在焦平面上，取景时同时求出视角。平移、手势和操作都有同一个度量。
      camera.aspect = width / height
      camera.fov = MathUtils.radToDeg(2 * Math.atan(h / (2 * distance)))
      camera.focus = distance
    } else {
      camera.far = Math.max(150, distance + h / Math.sin(view.pitch) + worldSize)
      Object.assign(camera, { left: -w / 2, right: w / 2, top: h * top, bottom: h * (top - 1) })
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  function resize(w, h) {
    width = Math.max(1, w)
    height = Math.max(1, h)
    span = studio
      ? studio.span(width, height)
      : indoor
        ? Math.max(9.15, (8.25 * width) / height)
        : remote
          ? Math.max(13.05, ((height < 780 ? 11.45 : 11.1) * width) / height)
          : Math.max(islands.home.rx * 2.44, ((height < 700 ? 12.92 : 12.38) * width) / height)
    maxScale = archipelago()
      ? Math.max(1.3, (worldSize * 1.2) / span, areaShot('world', width, height, true).span / span)
      : (studio?.maxScale ?? 1.2)
    if (studio) constrain(goal)
    if (!indoor) {
      const pitch = home.pitch
      const scale = home.scale
      framing()
      if (goal.pitch === pitch) goal.pitch = view.pitch = home.pitch
      if (goal.scale === scale) goal.scale = view.scale = home.scale
      minPitch = Math.max(0.2, Math.asin(Math.min(0.59, (span * height * maxScale * 0.61) / (width * 198))))
      view.pitch = Math.max(view.pitch, minPitch)
      goal.pitch = Math.max(goal.pitch, minPitch)
    }
    if (area && archipelago()) focusArea(area.id, area.edit, true)
    else layout()
  }

  function stop() {
    for (const key of keys) speed[key] = 0
    moving = false
    frequency = 20
    area = undefined
  }

  function settle() {
    const targetArea = area
    Object.assign(view, goal)
    stop()
    area = targetArea
    layout()
  }

  function tick(dt, still) {
    if (!moving) return false
    if (still) {
      settle()
      return true
    }
    // 临界阻尼的解析解；不同刷新率使用相同的物理时间，不依赖固定帧数。
    const decay = Math.exp(-frequency * dt)
    moving = false
    for (const key of keys) {
      const x = view[key] - goal[key]
      const b = speed[key] + frequency * x
      const difference = (x + b * dt) * decay
      speed[key] = (speed[key] - frequency * b * dt) * decay
      view[key] = goal[key] + difference
      if (Math.abs(difference) + Math.abs(speed[key]) / frequency > 0.00001) moving = true
    }
    if (!moving) settle()
    else {
      view.scale = clamp(view.scale, minScale, maxScale)
      layout()
    }
    return true
  }

  function move(next, immediate = false, followingGuest = false) {
    area = undefined
    Object.assign(goal, next)
    constrain(goal, followingGuest)
    goal.yaw = view.yaw + wrap(goal.yaw - view.yaw)
    if (immediate) settle()
    else moving = true
  }

  function startFlight(x, z) {
    const distance = Math.hypot(x - view.x, z - view.z)
    stop()
    frequency = 18 - 9 * MathUtils.smoothstep(distance, 2, 13)
  }

  function reset(immediate = false) {
    startFlight(home.x, home.z)
    move(home, immediate)
  }

  function focusArea(id, edit = false, immediate = false) {
    if (!archipelago()) return
    if (id === 'home' && !edit) return reset(immediate)
    const shot = areaShot(id, width, height, edit, tier)
    startFlight(shot.x, shot.z)
    move(
      { x: shot.x, y: shot.y, z: shot.z, yaw: shot.yaw, pitch: shot.pitch, scale: shot.span / span },
      immediate
    )
    area = { id, edit }
  }

  function focus(point, size, yaw, pitch, followingGuest = false) {
    startFlight(point.x, point.z)
    const scale = Math.max(size, (size * width) / height) / span
    move({ ...point, scale, yaw, pitch }, false, followingGuest)
  }

  // 室内镜头给出投影后的横向尺寸，避免窄屏按短边取景时丢掉操作物。
  // 跟拍移动目标只更新终点，保留上一帧的速度。
  function compose({ x, y, z, yaw, pitch, span: size }, immediate = false, damping = 7.5) {
    frequency = damping
    move({ x, y, z, yaw, pitch, scale: size / span }, immediate)
  }

  // 触摸移动以帧上最新姿态开始，打断尚未结束的复位或追踪。
  function grab(pivot) {
    stop()
    Object.assign(goal, view)
    if (!pivot || camera.isPerspectiveCamera) return
    axes(goal)
    const depth = target.copy(pivot).sub(view).dot(normal)
    goal.x += normal.x * depth
    goal.y += normal.y * depth
    goal.z += normal.z * depth
    constrain(goal)
    Object.assign(view, goal)
  }

  // 拇指和食指中心从 from 到 to，缩放、旋转、平移作为同一个变换，
  // 即使两个手指一起移动，指间捏住的物件也保持跟手。
  function gesture(from, to, ratio = 1, turn = 0, immediate = true) {
    const unit = span / width
    axes(goal)
    target
      .set(goal.x, goal.y, goal.z)
      .addScaledVector(right, (from.x - 0.5 * width) * unit * goal.scale)
      .addScaledVector(up, (top * height - from.y) * unit * goal.scale)
    const scale = clamp(goal.scale / ratio, minScale, maxScale)
    let yaw = goal.yaw + turn
    if (indoor && !studio) yaw = clamp(yaw, 0.04, 1.4)
    axes({ yaw, pitch: goal.pitch })
    target
      .addScaledVector(right, (0.5 * width - to.x) * unit * scale)
      .addScaledVector(up, (to.y - top * height) * unit * scale)
    move({ x: target.x, y: target.y, z: target.z, scale, yaw }, immediate)
  }

  function zoom(ratio, point = { x: width * 0.5, y: top * height }) {
    if (frequency < 20) grab()
    gesture(point, point, ratio, 0, false)
  }

  function rotate(yaw, pitch = 0, immediate = false) {
    if (frequency < 20) grab()
    move({ yaw: goal.yaw + yaw, pitch: goal.pitch + pitch }, immediate)
  }

  function changed() {
    return (
      Math.abs(wrap(view.yaw - home.yaw)) > 0.01 ||
      ['x', 'y', 'z', 'scale', 'pitch'].some((key) => Math.abs(view[key] - home[key]) > 0.01)
    )
  }

  return {
    camera,
    focusArea,
    frame,
    resize,
    move,
    rotate,
    zoom,
    gesture,
    grab,
    focus,
    compose,
    reset,
    changed,
    tick,
    snapshot: () => ({ ...goal }),
    get aspect() {
      return width / height
    },
    get distance() {
      return camera.position.distanceTo(target)
    },
    get center() {
      return view
    },
    get span() {
      return span * view.scale
    },
    get map() {
      return !!studio || archipelago()
    },
    get yaw() {
      return view.yaw
    },
    get magnification() {
      return 1 / view.scale
    },
    get pixelSize() {
      return (span * view.scale) / width
    },
    get close() {
      return view.scale < 0.85
    },
    get centerY() {
      return height * top
    },
  }
}
