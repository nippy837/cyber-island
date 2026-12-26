import * as T from 'three'
import { createTraveler } from './traveler.js'
import { contactShadows } from './shapes.js'

// 复用港口的真实模型。静止时没有渲染循环，拖动事件合并到下一帧。
export function createPortrait(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  const sun = new T.DirectionalLight(0xffefd8, 2.22)
  const back = new T.DirectionalLight(0xfff9ec, 1.06)
  sun.position.set(-4, 7, 5)
  back.position.set(4, 3, -4)
  scene.add(new T.HemisphereLight(0xfffbff, 0xffded7, 1.91), sun, back)
  const shadow = contactShadows(scene, [[0, -0.006, 0, 0.36, 0.27]])
  const traveler = createTraveler(scene)
  const angle = -0.26
  const events = new AbortController()
  let pointer,
    frame,
    disposed = false
  let center = 0.4
  let previousLook, fittedAt
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  traveler.figure.rotation.y = angle
  function draw(now) {
    frame = null
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h || disposed) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2, 640 / Math.max(w, h))
    const width = Math.round(w * ratio)
    const height = Math.round(h * ratio)
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
    // 横向按尾巴旋转半径留白，窄画布转到侧面也不会裁掉尾尖。
    const zoom = Math.min(w / 0.641, h / (center + 0.092))
    Object.assign(camera, { left: -w / zoom, right: w / zoom, top: h / zoom, bottom: -h / zoom })
    camera.position.set(0, center + 0.75, 4)
    camera.lookAt(0, center, 0)
    camera.updateProjectionMatrix()
    // 换装时微微歪头、抬爪。两端速度都归零，静止时不保留动画循环。
    if (fittedAt != null) {
      const elapsed = T.MathUtils.clamp((now - fittedAt) / 440, 0, 1)
      const t = calm.matches || canvas.closest('.calm') ? 1 : elapsed
      traveler.pose(0, false, 0, 16 * t ** 2 * (1 - t) ** 2)
      if (t < 1) schedule()
      else fittedAt = null
    }
    renderer.render(scene, camera)
  }
  function schedule() {
    if (!frame && !disposed) frame = requestAnimationFrame(draw)
  }
  function rotate(deltaRadians) {
    traveler.figure.rotation.y += deltaRadians
    schedule()
  }
  function reset() {
    traveler.figure.rotation.y = angle
    schedule()
  }
  const observer = new ResizeObserver(schedule)
  observer.observe(canvas)
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: traveler.figure.rotation.y, moved: false }
      canvas.setPointerCapture(e.pointerId)
    },
    { signal: events.signal },
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (pointer?.id !== e.pointerId) return
      const dx = e.clientX - pointer.x
      if (!pointer.moved && Math.hypot(dx, e.clientY - pointer.y) < 4) return
      pointer.moved = true
      traveler.figure.rotation.y = pointer.angle + (dx * 4) / Math.max(1, canvas.clientWidth)
      schedule()
    },
    { signal: events.signal },
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (pointer?.id === e.pointerId && !pointer.moved) reset()
    },
    { signal: events.signal },
  )
  canvas.addEventListener('lostpointercapture', () => (pointer = null), { signal: events.signal })
  return {
    rotate,
    reset,
    sync(avatar, outfit = []) {
      if (disposed) return
      const look = avatar?.type === 'human' ? null : [...outfit].sort().join(',')
      if (look == null) fittedAt = null
      else if (previousLook != null && look !== previousLook) fittedAt = performance.now()
      previousLook = look
      center = avatar?.type === 'human' ? 0.464 : 0.406
      traveler.sync(avatar, outfit)
      traveler.pose(0, false, 0)
      schedule()
    },
    dispose() {
      disposed = true
      events.abort()
      observer.disconnect()
      cancelAnimationFrame(frame)
      shadow.dispose()
      scene.traverse((obj) => {
        obj.geometry?.dispose()
        obj.material?.map?.dispose()
        obj.material?.dispose()
      })
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
