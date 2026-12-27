import * as T from 'three'
import { displayMode } from '../shell/display.js'
import { createQuality } from './quality.js'
import { box, cylinder, group, oval, randomSequence } from './shapes.js'
import { model, ivory, gold, sides } from './lifeShapes.js'
import { bead, fabric } from './tailoring.js'
import { bubbles, fanCoral, meadow, sandStar } from './shallows.js'
import { buildStudio } from './interior/studio.js'
import { createShoal } from './shoal.js'

const enamel = 0x175461
const brass = 0xf6b55b

// 桌面为局部原点，前玻璃朝 +Z。敞口方便从上方观察和投喂。
function stand(root) {
  box(root, 0x103849, 0, 0.029, 0, 1.04, 0.058, 0.54, 0.022)
  box(root, brass, 0, 0.048, 0, 1.032, 0.009, 0.535, 0.004)
  box(root, enamel, 0, 0.061, 0, 1.03, 0.022, 0.532, 0.008)
  for (const s of sides) {
    box(root, enamel, 0, 0.718, s * 0.246, 1.03, 0.036, 0.041, 0.009)
    box(root, enamel, s * 0.495, 0.718, 0, 0.04, 0.036, 0.516, 0.008)
    box(root, brass, 0, 0.718, s * 0.266, 1.008, 0.006, 0.005)
    box(root, brass, s * 0.514, 0.718, 0, 0.004, 0.006, 0.489)
    for (const side of sides) {
      cylinder(root, 0x9be7e4, s * 0.494, 0.39, side * 0.245, 0.008, 0.008, 0.65, 9)
      for (const y of [0.088, 0.686])
        cylinder(root, brass, s * 0.494, y, side * 0.245, 0.012, 0.012, 0.045, 9)
    }
  }
  box(root, enamel, 0, 0.728, -0.156, 0.82, 0.063, 0.18, 0.02)
  box(root, ivory, 0, 0.696, -0.155, 0.765, 0.012, 0.141, 0.005)
  // 黄铜鱼形铭牌。
  oval(root, gold, 0.007, 0.036, 0.271, 0.036, 0.018, 0.006)
  for (const s of sides)
    oval(root, brass, -0.036, 0.036 + 0.006 * s, 0.271, 0.017, 0.008, 0.004).rotation.z = -s * 0.52
  bead(root, enamel, 0.022, 0.038, 0.277, 0.004)
}

function seabed(root) {
  const r = randomSequence(858)
  box(root, 0xe2a974, 0, 0.082, 0, 0.992, 0.044, 0.494, 0.008)
  fabric(
    root,
    0xffdc97,
    30,
    13,
    (u, v) => {
      const ripple = 0.006 * Math.sin(u * 14 + v * 6) + 0.004 * Math.cos(u * 24 - v)
      const high = (1 + Math.cos(u * 6)) * (1 - v) * 0.015
      const height = 0.114 + ripple + high
      const skirt = u === 0 || v === 0 || u === 1 || v === 1
      return [0.991 * (u - 0.5), skirt ? 0.094 : height, 0.48 * (v - 0.5)]
    },
    (color, u, v) => color.setScalar(0.84 + 0.18 * Math.sin(u * 28 + v * 11) + 0.13 * r())
  )
  for (let i = 0; i < 75; i++) {
    const s = 0.004 + r() * 0.011
    bead(
      root,
      [ivory, brass, 0xe4b07b, 0xf09268][i % 4],
      r() * 0.918 - 0.461,
      0.115,
      r() * 0.443 - 0.22,
      s,
      s * 0.58,
      s * 1.16
    )
  }
  for (const side of sides) {
    for (let i = 0; i < 7; i++) {
      const size = 0.051 + r() * 0.045
      const z = 0.145 * r() - 0.163
      oval(
        root,
        [0x2d647c, 0x668997, 0x396f81][i % 3],
        side * (0.224 + r() * 0.177),
        0.131,
        z,
        size,
        0.04 + 0.67 * size,
        0.078,
        true
      )
    }
  }
  fanCoral(root, 0.293, 0.142, -0.085, 0.928)
  fanCoral(root, -0.393, 0.11, 0.128, 0.678, 0xfd986b)
  sandStar(root, -0.128, 0.125, 0.139, 0.78).rotation.x = 0.19
  const wreck = group(root, 0.301, 0.104, 0.103, -0.55)
  wreck.rotation.z = 0.57
  for (let i = 0; i < 9; i++) {
    const lip = group(wreck, 0, 0, 0, i * 0.692)
    oval(lip, i % 2 ? 0xffbab1 : 0xffd1ca, 0.043, 0.03, 0, 0.018, 0.055, 0.026).rotation.z = -0.44
  }
  oval(wreck, ivory, 0, 0.071, 0, 0.042)
}

function water(parent) {
  const clock = { value: 0 }
  const vertexShader = `
    varying vec3 p;
    varying vec3 n;
    void main() {
      p = position;
      n = normalMatrix * normal;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`
  const background = new T.Mesh(
    new T.BoxGeometry(0.994, 0.64, 0.495),
    new T.ShaderMaterial({
      uniforms: { time: clock },
      side: T.BackSide,
      vertexShader,
      fragmentShader: `
      varying vec3 p;
      uniform float time;
      void main() {
        float y = p.y * 1.56 + .5;
        float t = .35 * time;
        float x = p.x * (1. + abs(p.z + .2475)) - .215 * y + .011 * sin(17. * p.x + t);
        float shaft = .52 + .3 * sin(27. * x + .65 * t) + .18 * sin(64. * x - t);
        vec3 c = mix(vec3(.024,.16,.32), vec3(.08,.77,.81), y);
        c += vec3(.26,.21,.16) * shaft * y * (.94 + .21 * sin(t + 15. * x));
        c += vec3(.24,.11,.1) * smoothstep(.77,1.,y);
        gl_FragColor = vec4(c, 1.);
      }`,
    })
  )
  background.position.set(0, 0.383, 0)
  parent.add(background)
  // 仅在玻璃边缘和水线保留镜面反光，鱼游到正面时依然清楚。
  const glass = box(parent, 0xffffff, 0, 0.385, 0, 1.003, 0.643, 0.502, 0.011)
  glass.material = new T.ShaderMaterial({
    uniforms: { time: clock },
    transparent: true,
    depthWrite: false,
    vertexShader,
    fragmentShader: `
      varying vec3 p;
      varying vec3 n;
      uniform float time;
      void main() {
        float fresnel = pow(1. - abs(normalize(n).z), 2.);
        float x = p.x + p.z * .37;
        float water = .273 + .003 * cos(17. * x - time) + .002 * sin(41. * x + 1.2 * time);
        float edge = 1. - smoothstep(.002,.006,abs(p.y - water));
        float shine = p.x - .29 * p.y - .065 * n.x;
        float light = .18 * (1. - smoothstep(.0, .072, abs(shine + .34)))
          + .25 * (1. - smoothstep(.0, .012, abs(shine + .424)));
        float opacity = .044 + light + .22 * fresnel + edge * .41;
        vec3 tint = mix(vec3(.43,.92,.97), vec3(.95,1.,1.), edge + light * 2.);
        gl_FragColor = vec4(tint, opacity);
      }`,
  })
  glass.renderOrder = 2
  return clock
}

export function createAquarium(parent) {
  const shell = model(parent, null, 0, 0, 0, (p) => {
    stand(p)
    seabed(p)
  })
  shell.castShadow = false
  const plants = [
    meadow(parent, -0.341, 0.102, -0.137, 1.292, 87),
    meadow(parent, -0.279, 0.116, 0.038, 0.467, 185),
    meadow(parent, 0.386, 0.108, -0.112, 0.886, 267),
    meadow(parent, 0.394, 0.112, 0.128, 0.403, 413),
  ]
  const ripple = water(parent)
  const mist = bubbles(parent, 0.435, 0.127, 0.531, 0.159, 46)
  const shoal = createShoal(parent)
  return {
    sync(state) {
      shoal.sync(state?.life?.tank, state?.life?.voyage?.bonds)
    },
    tick(time, dt, still) {
      ripple.value = time
      mist(time)
      plants.forEach((plant, i) => {
        plant.rotation.z = 0.08 * Math.sin(time * 1.33 + i)
      })
      shoal.tick(time, still)
    },
    react(id) {
      if (id === 'feed') shoal.feed()
      else if (id.startsWith('feed:')) shoal.feed(id.slice(5))
    },
    shoal,
  }
}

// 缸内点选和桌面场景共用同一组游动中的网格，单独观察时相机平滑跟随选中的那一条鱼。
export function createTankView(canvas, onPick) {
  const quality = createQuality(displayMode.value)
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  const sun = new T.DirectionalLight(0xffefd8, 2.02)
  const back = new T.DirectionalLight(0xc9faff, 1.09)
  sun.position.set(-4, 7, 5)
  back.position.set(4, 3, -4)
  scene.add(new T.HemisphereLight(0xf5fcff, 0xffeaca, 1.95), sun, back)
  buildStudio(scene, true)
  const tank = createAquarium(scene)
  const { shoal } = tank
  const events = new AbortController()
  const signal = events.signal
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const touches = new Map()
  const ray = new T.Raycaster()
  const center = new T.Vector3(0, 0.382, 0)
  const aim = center.clone()
  const point = new T.Vector3()
  const offset = new T.Vector2()
  const pan = new T.Vector2()
  const { clamp, lerp } = T.MathUtils
  const originalAction = canvas.style.touchAction
  canvas.style.touchAction = 'none'
  let frame,
    last,
    selected,
    moved,
    disposed = false
  let time = 0,
    yaw = 0.092,
    pitch = 0.137,
    zoom = 1,
    targetZoom = 1
  function fit(w, h) {
    const depth = 0.53 * Math.abs(Math.sin(yaw)) + 0.27 * Math.cos(yaw)
    const radius = 0.38 * Math.cos(pitch) + depth * Math.abs(Math.sin(pitch)) + 0.038
    const width = 0.529 * Math.cos(yaw) + 0.269 * Math.abs(Math.sin(yaw)) + 0.034
    return Math.min(w / width, h / radius)
  }
  function draw(now) {
    frame = null
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h || disposed || document.hidden || renderer.getContext().isContextLost()) return
    const delta = last ? now - last : 16.7
    const still = calm.matches || !!canvas.closest('.calm')
    if (!still && quality.economy && delta < 31) return schedule()
    if (!still) quality.observe(delta)
    const ratio = Math.min(quality.ratio(devicePixelRatio || 1, w * h), Math.sqrt(2_100_000 / (w * h)))
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio)
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
    const dt = Math.min(delta / 1000, 0.05)
    last = now
    if (!still) time += dt
    tank.tick(time, dt, still)
    const follow = still ? 1 : 1 - Math.exp(-dt * 11)
    // 对取景范围的倒数做插值，变焦期间保持指尖下的同一处细节。
    zoom = 1 / lerp(1 / zoom, 1 / targetZoom, follow)
    aim.lerp(selected?.body.position || center, follow)
    offset.lerp(pan, follow)
    const scale = fit(w, h) * zoom
    Object.assign(camera, {
      left: offset.x - w / scale,
      right: offset.x + w / scale,
      top: offset.y + h / scale,
      bottom: offset.y - h / scale,
    })
    camera.position.setFromSphericalCoords(4, Math.PI / 2 - pitch, yaw).add(aim)
    camera.lookAt(aim)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    if (!still) schedule()
  }
  function schedule() {
    if (!frame && !disposed) frame = requestAnimationFrame(draw)
  }
  function focus(id, hit) {
    if (disposed) return
    selected = hit || (selected?.id === id ? selected : shoal.members().find((fish) => fish.id === id))
    targetZoom = selected ? 2.08 : 1
    pan.set(0, 0)
    if (!selected) {
      yaw = 0.092
      pitch = 0.137
    }
    schedule()
  }
  function pick(event) {
    const { left, top, width: w, height: h } = canvas.getBoundingClientRect()
    const x = event.clientX - left,
      y = event.clientY - top
    ray.setFromCamera({ x: (2 * x) / w - 1, y: 1 - (2 * y) / h }, camera)
    const school = shoal.members()
    const [hit] = ray.intersectObjects(
      school.map((m) => m.body),
      false
    )
    let choice = school.find((m) => m.body === hit?.object)
    // 小屏上不足一个指腹的鱼也能点到，先选择实际相交的鱼，再考虑附近的鱼。
    if (!choice) {
      let distance = 22
      for (const fish of school) {
        point.copy(fish.body.position).project(camera)
        const d = Math.hypot(((1 + point.x) * w) / 2 - x, ((1 - point.y) * h) / 2 - y)
        if (d < distance) {
          choice = fish
          distance = d
        }
      }
    }
    focus(choice?.id, choice)
    if (choice) onPick?.(choice.id)
  }
  function turn(dx, dy) {
    yaw = clamp(yaw - dx, -1.19, 1.19)
    pitch = clamp(pitch + dy, -0.096, 0.79)
    schedule()
  }
  function zoomBy(factor, x, y, dx = 0, dy = 0) {
    const from = targetZoom
    targetZoom = clamp(targetZoom * factor, 1, 4.75)
    if (targetZoom === 1) selected = undefined
    if (!selected && x != null) {
      const { left, top, width: w, height: h } = canvas.getBoundingClientRect()
      const unit = 2 / fit(w, h)
      const shift = unit * (1 / from - 1 / targetZoom)
      pan.x += (x - left - w / 2) * shift - (dx * unit) / targetZoom
      pan.y += (top + h / 2 - y) * shift + (dy * unit) / targetZoom
    }
    const limit = 1 - 1 / targetZoom
    pan.x = clamp(pan.x, -0.514 * limit, 0.514 * limit)
    pan.y = clamp(pan.y, -0.435 * limit, 0.435 * limit)
    schedule()
  }
  const distance = ([a, b]) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button || touches.size >= 2) return
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      moved = touches.size > 1
      canvas.setPointerCapture(e.pointerId)
    },
    { signal }
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const p = touches.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y
      if (!moved && Math.hypot(dx, dy) < 4) return
      moved = true
      const pinch = touches.size === 2 ? distance(touches.values()) : 0
      const [a, b] = touches.values()
      const x = pinch ? (a.x + b.x) / 2 : 0
      const y = pinch ? (a.y + b.y) / 2 : 0
      p.x += dx
      p.y += dy
      if (pinch) zoomBy(distance(touches.values()) / pinch, x, y, dx / 2, dy / 2)
      else turn((3.5 * dx) / Math.max(canvas.clientWidth, 1), (2 * dy) / Math.max(canvas.clientHeight, 1))
    },
    { signal }
  )
  function end(e) {
    if (touches.delete(e.pointerId) && !moved && e.type === 'pointerup') pick(e)
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, end, { signal })
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoomBy(Math.exp(-0.0024 * e.deltaY * (e.deltaMode ? 16 : 1)), e.clientX, e.clientY)
    },
    { signal, passive: false }
  )
  canvas.addEventListener(
    'keydown',
    (e) => {
      switch (e.key) {
        case 'ArrowLeft':
          turn(0.16, 0)
          break
        case 'ArrowRight':
          turn(-0.16, 0)
          break
        case 'ArrowUp':
          turn(0, 0.12)
          break
        case 'ArrowDown':
          turn(0, -0.12)
          break
        case '+':
        case '=':
          zoomBy(1.2)
          break
        case '-':
          zoomBy(1 / 1.2)
          break
        case 'Home':
          focus()
          break
        default:
          return
      }
      e.preventDefault()
    },
    { signal }
  )
  const resize = new ResizeObserver(schedule)
  resize.observe(canvas)
  document.addEventListener('visibilitychange', schedule, { signal })
  canvas.addEventListener('webglcontextrestored', schedule, { signal })
  calm.addEventListener('change', schedule, { signal })
  schedule()
  return {
    sync(ids, bonds) {
      if (disposed) return
      shoal.sync(ids, bonds)
      if (selected && !shoal.members().includes(selected)) {
        const id = selected.id
        selected = undefined
        focus(id)
      }
      schedule()
    },
    feed(id) {
      if (disposed) return
      shoal.feed(id, selected)
      schedule()
    },
    focus,
    dispose() {
      disposed = true
      events.abort()
      resize.disconnect()
      cancelAnimationFrame(frame)
      canvas.style.touchAction = originalAction
      scene.traverse((obj) => {
        if (obj.isInstancedMesh) obj.dispose()
        obj.geometry?.dispose()
        obj.material?.map?.dispose()
        obj.material?.dispose()
      })
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
