import { MathUtils, Vector3 } from 'three'
import { createCamera } from '../camera.js'

const { clamp, lerp, smoothstep } = MathUtils

// 坐标与家具使用同一单位。横屏保留沙发、火炉或花架两翼，竖屏沿猫、坐垫、窗的纵轴取景。
// 只在最宽的屏幕增加横向视野，避免长屏底部工具栏碰到猫爪。
export function roomShot(floor, width, height) {
  const aspect = width / height
  const landscape = smoothstep(aspect, 0.49, 1.68)
  const tall = 1 - smoothstep(aspect, 0.55, 1)
  const short = 1 - smoothstep(height, 335, 655)
  const [x, y, z, yaw, pitch, extent] = [
    [],
    [0.136, 1.04, 0.09, 0.37, 0.34, 5.92],
    [0.146, 1.027, -0.03, 0.26, 0.32, 5.26],
    [0.13, 1.016, 0.06, 0.43, 0.45, 5.47],
  ][floor]
  const span = Math.max(
    Math.min(extent, aspect * lerp(4.65, 3.65, landscape)),
    aspect * (2.86 + 0.31 * short),
  )
  return {
    x: lerp(0.22, x, landscape),
    y: y + tall * 0.13 - short * 0.09 - smoothstep(aspect, 1.6, 2) * (1 - short) * 0.186,
    z: z - 0.23 * tall,
    yaw: lerp(0.17, yaw, 1 - tall),
    pitch: pitch + 0.045 * tall - 0.069 * short,
    span,
  }
}

// 正交投影下沿视线平移没有视觉差异。限制的是画框中心在地面、门框内的位置，
// 保留靠墙物件的微距空间。两道实墙始终背对视线，转到墙边不会绕到模型外面。
export function keepInRoom(pose, width, height, span) {
  const wide = smoothstep(span * pose.scale, 2.9, 7.2)
  const high = smoothstep((span * pose.scale * height) / width, 1.4, 5.3)
  pose.yaw = clamp(pose.yaw, 0.035, 1.49)
  pose.pitch = clamp(pose.pitch, 0.2 + 0.095 * high, 1.18 - 0.23 * high)
  pose.x = clamp(pose.x, -3.19 + 1.33 * wide, 3.17 - 1.23 * wide)
  pose.y = clamp(pose.y, 0.015 + 0.31 * high, 3.42 - 1.44 * high)
  pose.z = clamp(pose.z, -2.41 + 0.68 * high, 2.34 - 0.8 * high)
}

export function createHomeCamera() {
  let floor = 1, w = 1, h = 1, original, before, subject, guardCat = false
  const settings = {
    pose: { x: 0, y: 1, z: 0, yaw: 0.3, pitch: 0.34 },
    span: (width, height) => roomShot(floor, width, height).span,
    maxScale: 1.2,
    constrain: keepInRoom,
  }
  const view = createCamera(true, settings)
  const resize = view.resize
  function changed() {
    return !!before || (original && Object.keys(original).some(key => Math.abs(view.center[key] - original[key]) > 0.01))
  }
  function frame(level, immediate = true) {
    floor = level
    before = subject = null
    guardCat = false
    resize(w, h)
    view.compose(roomShot(floor, w, h), immediate, 12)
    original = view.snapshot()
  }
  function restore(immediate = false) {
    if (!before) return false
    view.grab()
    view.move(before, immediate)
    before = subject = null
    guardCat = false
    return true
  }
  return Object.assign(view, {
    resize(width, height) {
      const natural = !changed()
      w = width
      h = height
      if (natural) return frame(floor)
      resize(w, h)
      // 转屏重新构图，已手动移动过的镜头仍留在同一地点。
      const { x, y, z, yaw, pitch } = roomShot(floor, w, h)
      const naturalStart = before === original
      original = { x, y, z, yaw, pitch, scale: 1 }
      if (naturalStart) before = original
      if (subject) {
        const shot = indoorShot(subject.id, subject.room, view)
        if (shot) view.compose({ ...shot.point, ...shot }, true)
      }
    },
    frame,
    inspect(id, room, shot) {
      if (!before) before = changed() ? view.snapshot() : original
      subject = { id, room }
      guardCat = id === 'cat' || id === 'face'
      view.grab()
      view.compose({ ...shot.point, ...shot }, false, 11)
    },
    subject: () => subject?.id,
    // 手动接管只解除追踪。猫脸仍在画面中央时，栏杆继续让出视线。
    guardCat: () => guardCat && view.close,
    manual() {
      subject = null
    },
    restore,
    reset(immediate = false) {
      if (!restore(immediate)) frame(floor, immediate)
    },
    changed,
  })
}

// 以真实交互锚点为原点，分别保留物件横向尺寸、必要的动作高度和控件边距。
// 不用包围盒直接取景，避免光晕、粒子和高处的装饰物撑大主体。
export function indoorShot(id, room, view) {
  const aspect = view.aspect
  const wide = smoothstep(aspect, 0.68, 1.5)
  const side = smoothstep(aspect, 1.65, 2.25)
  const point = new Vector3()
  const shot = (width, height, yaw, pitch) => ({
    point,
    yaw,
    pitch,
    span: Math.max(width, (height + 0.24 * side) * aspect),
  })
  if (id === 'table') {
    point.set(0.17, 1.088 - 0.028 * wide, -1.18)
    return shot(1.62, 1.91, 0.29, 0.35)
  }
  if (id === 'watch') {
    const tank = room.scene.getObjectByName('room:aquarium')
    if (!tank?.visible) return
    const { cat, yaw, pitch } = tank.userData.spot
    tank.getWorldPosition(point)
    point.x = (point.x + cat[0]) / 2
    point.y += 0.11 - 0.1 * wide
    point.z = (point.z + cat[2]) / 2
    return shot(2.73, 2.28, yaw, pitch)
  }
  const part = { face: 'cat', pot: 'stove' }[id] ?? id
  const object = room.scene.getObjectByName('room:' + part)
  if (!object?.visible) return
  object.getWorldPosition(point)
  if (id === 'face') {
    // 直接读取头骨，趴睡、低头喝汤或仰起看鱼时也让眼睛留在画面中间。
    const head = object.userData.head
    head.localToWorld(point.set(0, 0.011, 0.043))
    return { ...shot(1.1, 1.14, 0.35, 0.21), tracking: head }
  }
  if (id === 'cat') {
    object.localToWorld(point.set(0, 0.56 - 0.093 * wide, 0.04))
    return shot(1.44, 1.83, 0.32, 0.33)
  }
  if (id === 'stove' && room.scene.getObjectByName('room:cat')?.visible) {
    // 小猫在火炉和汤锅之间等候，横向为烹饪按钮留出右侧空间。
    const yaw = 0.91 + 0.074 * wide
    point.set(
      -1.61 + 0.34 * wide * Math.cos(yaw),
      0.523 + 0.126 * wide,
      -1.32 - 0.34 * wide * Math.sin(yaw),
    )
    return shot(2.095, 2.214, yaw, 0.465)
  }
  if (id === 'pot') {
    point.y = 1.119
    return shot(1.166, 0.968, 0.37, 0.694)
  }
  if (id === 'fireplace') {
    point.set(-2.025, 0.793 - 0.204 * wide, -0.985)
    return shot(2.31, 2.18, 0.796, 0.32)
  }
  if (id === 'aquarium') {
    point.y += 0.371
    return shot(1.341, 1.258, 0.34, 0.244)
  }
  if (id === 'window') {
    if (room.floor === 3) point.set(0.98, 1.96, -2.4)
    else point.y = room.floor === 2 ? 2.22 : 1.97
    return shot(2.49, room.floor === 2 ? 2.65 : 2, 0.091, 0.21)
  }
  if (id === 'sofa') {
    point.y = 0.96 - 0.073 * wide
    return shot(1.91, 1.92, 0.224, room.floor === 2 ? 0.41 : 0.32)
  }
  if (id === 'lamp' && room.floor > 1) {
    point.y = 1.98
    return shot(1.53, 1.44, 0.47, 0.24)
  }
  const profile = {
    // 局部中心高度、框宽、框高、水平角和俯角。
    stove: [1.002, 1.733, 1.699, 0.319, 0.498],
    wardrobe: [1.047, 2.01, 2.73, 1.217, 0.347],
    tree: [1.288, 2.24, 3.3, 0.36, 0.316],
    lamp: [1.52, 1.42, 1.46, 0.48, 0.317],
    scope: [1.037, 1.782, 2.17, 0.51, 0.367],
    radio: [0.743, 1.627, 1.77, 0.526, 0.314],
    greenhouse: [0.588, 2.04, 1.935, 0.45, 0.447],
    grow: [0.652, 1.872, 1.675, 0.414, 0.407],
    album: [0.458, 1.395, 1.23, 0.462, 0.51],
    diary: room.floor === 2 ? [1.065, 2.15, 2.42, 1.224, 0.41] : [0.609, 1.687, 1.338, 0.443, 0.826],
  }[id]
  if (!profile) return
  const [height, ...composition] = profile
  point.y += height
  return shot(...composition)
}
