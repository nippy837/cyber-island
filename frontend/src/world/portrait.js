import * as T from 'three'
import { buildStudio } from './interior/studio.js'
import { createTraveler } from './traveler.js'
import { contactShadows } from './shapes.js'
import { displayMode } from '../shell/display.js'
import { setFurFrame } from './fur.js'
import { createQuality } from './quality.js'

const { clamp, damp } = T.MathUtils
const faceParts = ['face', 'eyes', 'eyeShape', 'ears', 'blush']
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

// 与出行共用同一套骨架和服饰。构图在角色空间中插值，双指开合可以锁住正在看的细节。
export function createPortrait(canvas, wardrobe = false) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  const quality = createQuality(displayMode.value)
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  const key = new T.DirectionalLight(0xffeedb, 1.86)
  const rim = new T.DirectionalLight(0xffe9cd, 2.16)
  const fill = new T.DirectionalLight(0xfff9f3, 0.6)
  key.position.set(-3, 4, 6)
  rim.position.set(2.2, 4.8, -5)
  fill.position.set(4, 1, 3)
  scene.add(new T.HemisphereLight(0xfff9f1, 0xffd5bf, 1.82), key, rim, fill)
  // 地面反光带一点杏色。左右脚各自着地，转身时不留下正面的投影。
  const shadow = contactShadows(
    scene,
    [
      [0, -0.007, -0.048, 0.38, 0.555],
      [0, -0.007, -0.018, 0.28, 0.342],
      [-0.063, -0.006, 0.039, 0.115, 0.17],
      [0.063, -0.006, 0.039, 0.115, 0.17],
    ],
    '#874e25'
  )
  shadow.material.opacity = 0.79
  const winter = wardrobe && buildStudio(scene)
  const traveler = createTraveler(scene)
  const events = new AbortController()
  const { signal } = events
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const pointers = new Map()
  let human = false,
    disposed = false,
    moved = false
  let pinch,
    last,
    frame,
    pending,
    previous,
    styleKey,
    joyAt,
    idleUntil = 0,
    happy = false,
    velocity = 0
  const home = () => ({
    x: 0,
    y: human ? 0.464 : 0.399,
    zoom: 1,
    yaw: human ? -0.24 : -0.034,
    pitch: human ? 0.15 : 0.057,
  })
  const view = home(),
    goal = home()
  const keys = Object.keys(view)
  const baseScale = () => Math.min(canvas.clientWidth / (wardrobe ? 0.838 : 0.91), canvas.clientHeight / (human ? 1.12 : 0.944))

  function schedule() {
    if (!disposed && !frame && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function show(part = '') {
    const target = home()
    if (faceParts.includes(part)) {
      target.y = part === 'ears' ? 0.6 : 0.55
      target.zoom = part === 'ears' ? 1.84 : 1.57
      target.pitch = part === 'ears' ? 0.124 : 0.011
    } else if (part === 'tail') {
      target.yaw = 2.53
      target.pitch = 0.159
      target.y = 0.351
      target.zoom = 1.08
    } else if (part === 'neck') {
      target.zoom = 1.51
      target.pitch = -0.02
      target.y = 0.361
    }
    const spin = target.yaw - view.yaw
    target.yaw = view.yaw + Math.atan2(Math.sin(spin), Math.cos(spin))
    velocity = 0
    Object.assign(goal, target)
    schedule()
  }
  function limit() {
    goal.zoom = clamp(goal.zoom, 1, 8)
    goal.pitch = clamp(goal.pitch, wardrobe ? -0.145 : -0.73, 1.12)
    goal.x = clamp(goal.x, -0.52, 0.52)
    goal.y = clamp(goal.y, 0.015, 0.9)
  }
  function rotate(delta) {
    velocity = 0
    goal.yaw += delta
    schedule()
  }
  function zoom(factor, from, to = from) {
    const scale = baseScale()
    if (!scale) return
    const center = { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 }
    const a = from ?? center,
      b = to ?? center
    const old = goal.zoom
    goal.zoom = clamp(old * factor, 1, 8)
    goal.x += ((a.x - center.x) / old - (b.x - center.x) / goal.zoom) / scale
    goal.y -= ((a.y - center.y) / old - (b.y - center.y) / goal.zoom) / scale
    if (goal.zoom === 1) {
      goal.x = 0
      goal.y = home().y
    }
    limit()
    schedule()
  }

  function draw(now) {
    frame = null
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h || disposed || document.hidden || renderer.getContext().isContextLost()) return
    const still = calm.matches || !!canvas.closest('.calm')
    const delta = last ? now - last : 16.7,
      dt = Math.min(0.05, delta * 0.001)
    if (!still && !pending && quality.economy && delta < 31) return schedule()
    if (!still) quality.observe(delta)
    last = now
    if (pending) {
      const { avatar, outfit } = pending
      pending = null
      if ((avatar?.type === 'human') !== human) {
        human = !human
        Object.assign(goal, home())
        Object.assign(view, goal)
      }
      traveler.sync(avatar, outfit)
    }
    const ratio = Math.min(
      quality.ratio(Math.max(1.65, devicePixelRatio || 1), w * h),
      Math.sqrt((wardrobe ? 2_100_000 : 1_400_000) / (w * h))
    )
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio)
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
    if (!pointers.size && !still && Math.abs(velocity) > 0.03) {
      goal.yaw += velocity * dt
      velocity *= Math.exp(-dt * 8)
      schedule()
    }
    for (const k of keys) {
      if (still || pointers.size || Math.abs(view[k] - goal[k]) < 0.0004) view[k] = goal[k]
      else {
        view[k] = damp(view[k], goal[k], k === 'yaw' ? 12 : 14, dt)
        schedule()
      }
    }
    const unit = baseScale() * view.zoom * 2
    Object.assign(camera, { left: -w / unit, right: w / unit, top: h / unit, bottom: -h / unit })
    camera.position.set(view.x, view.y + 4 * Math.sin(view.pitch), 4 * Math.cos(view.pitch))
    camera.lookAt(view.x, view.y, 0)
    camera.updateProjectionMatrix()
    traveler.figure.rotation.y = shadow.rotation.y = view.yaw
    const step = joyAt == null || still ? 1 : clamp((now - joyAt) / 670, 0, 1)
    const joy = Math.sin(Math.PI * step) ** 2
    const t = still ? 0 : now * 0.001
    const blink = Math.max(0, 1 - Math.abs((t % 4.31) - 2.89) * 10)
    traveler.pose(0, false, t, joy * 0.75, {
      smile: happy ? 1 : joy,
      blink,
      breath: 0.5 + 0.5 * Math.sin(2 * t),
    })
    setFurFrame(renderer, t, quality.quality)
    renderer.render(scene, camera)
    // 刚交互时有呼吸、眨眼。静置后保留最后一帧，避免后台重复渲染。
    if (!still && (now < idleUntil || step < 1 || blink > 0)) schedule()
  }
  function local(e) {
    const rect = canvas.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, t: e.timeStamp }
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || pointers.size >= 2) return
      if (!pointers.size) {
        Object.assign(goal, view)
        velocity = 0
      }
      const point = local(e)
      pointers.set(e.pointerId, { ...point, start: point })
      moved = pointers.size > 1
      canvas.setPointerCapture(e.pointerId)
      idleUntil = performance.now() + 7000
    },
    { signal }
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const p = pointers.get(e.pointerId)
      if (!p) return
      const next = { ...local(e), start: p.start }
      if (!moved && distance(next, p.start) < 3) return
      moved = true
      if (pointers.size > 1) {
        const q = [...pointers.values()].find((v) => v !== p)
        zoom(distance(q, next) / Math.max(1, distance(p, q)), middle(p, q), middle(next, q))
      } else {
        const dx = next.x - p.x,
          dy = next.y - p.y
        const amount = (dx * 5) / Math.max(1, canvas.clientWidth) / Math.sqrt(goal.zoom)
        goal.yaw += amount
        goal.pitch += (dy * 2.7) / Math.max(1, canvas.clientHeight) / Math.sqrt(goal.zoom)
        velocity = clamp(0.65 * velocity + (0.35 * amount) / Math.max(0.008, (next.t - p.t) * 0.001), -5, 5)
        limit()
      }
      pointers.set(e.pointerId, next)
      schedule()
    },
    { signal }
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      const point = pointers.get(e.pointerId)
      if (!point) return
      if (!moved && distance(point.start, local(e)) < 5) {
        joyAt = performance.now()
        show()
      }
      if (e.timeStamp - point.t > 95) velocity = 0
      pointers.delete(e.pointerId)
      schedule()
    },
    { signal }
  )
  function cancel(e) {
    if (pointers.delete(e.pointerId)) velocity = 0
  }
  canvas.addEventListener('pointercancel', cancel, { signal })
  canvas.addEventListener('lostpointercapture', cancel, { signal })
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (pinch || pointers.size) return
      zoom(
        Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -220, 220) * (e.ctrlKey ? 0.01 : 0.0027)),
        local(e)
      )
    },
    { signal, passive: false }
  )
  // Safari 的触控板有时只发 GestureEvent，触屏指针已接管时避免叠加缩放。
  for (const name of ['gesturestart', 'gesturechange', 'gestureend']) {
    canvas.addEventListener(
      name,
      (e) => {
        e.preventDefault()
        if (pointers.size || name === 'gestureend') {
          pinch = null
          return
        }
        if (name === 'gesturechange' && pinch && e.scale > 0)
          zoom(e.scale / pinch, Number.isFinite(e.clientX) ? local(e) : undefined)
        pinch = e.scale || 1
      },
      { signal, passive: false }
    )
  }
  const observer = new ResizeObserver(schedule)
  observer.observe(canvas)
  document.addEventListener('visibilitychange', schedule, { signal })
  calm.addEventListener('change', schedule, { signal })
  canvas.addEventListener('webglcontextrestored', schedule, { signal })
  return {
    rotate,
    zoom,
    show,
    reset: () => show(),
    showTail: () => show('tail'),
    holiday(visible) {
      if (winter && winter.visible !== visible) {
        winter.visible = visible
        schedule()
      }
    },
    smile(value) {
      happy = value
      schedule()
    },
    sync(avatar, outfit = []) {
      if (disposed) return
      const key = avatar?.type === 'human' ? null : [...outfit].sort().join(',')
      // 跨日、重连和好友同步都会下发新对象。只有实际外观变化才需要唤醒预览。
      const next = JSON.stringify([avatar, key])
      if (styleKey === next) return
      styleKey = next
      if (previous != null && key && previous !== key) joyAt = performance.now()
      previous = key
      idleUntil = performance.now() + 7200
      // 滑块和同一批响应中的多次变化只重建一次骨架。
      pending = { avatar, outfit }
      schedule()
    },
    dispose() {
      disposed = true
      events.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      traveler.dispose?.()
      shadow.dispose()
      scene.traverse((obj) => {
        if (obj.isInstancedMesh && obj !== shadow) obj.dispose()
        obj.geometry?.dispose()
        obj.material?.map?.dispose()
        obj.material?.dispose()
      })
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
