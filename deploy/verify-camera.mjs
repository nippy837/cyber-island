// 只依赖前端已有的 Three.js，不启动浏览器、服务端或数据库。
// node deploy/verify-camera.mjs
import assert from 'node:assert/strict'
import { createQuality } from '../frontend/src/world/quality.js'
import { createCamera } from '../frontend/src/world/camera.js'
import { cameraInput } from '../frontend/src/world/cameraInput.js'
import { bridges, districts, islands } from '../frontend/src/world/archipelago.js'
import { coast, sand } from '../frontend/src/decor/placement.js'
import { passage } from '../frontend/src/world/sail.js'
import { createWaterTouch } from '../frontend/src/world/cameraWater.js'

const close = (a, b, tolerance = 1e-5) => assert.ok(Math.abs(a - b) < tolerance, `${a} ≠ ${b}`)
for (const indoor of [false, true]) {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1280, 800],
  ]) {
    const rig = createCamera(indoor)
    rig.resize(w, h)
    const initial = rig.snapshot()
    const project = (p) => {
      const v = p.clone().project(rig.camera)
      return { x: (w * (1 + v.x)) / 2, y: (h * (1 - v.y)) / 2 }
    }
    const anchor = rig.camera.position.clone()
    if (indoor) anchor.set(-1.9, 1.4, 0.9)
    else anchor.set(-4.72, 0.65, -3.12)
    const start = project(anchor)
    rig.zoom(7, start)
    for (let frame = 0; frame < 90; ++frame) {
      rig.tick(1 / 60, false)
      close(project(anchor).x, start.x)
      close(project(anchor).y, start.y)
    }
    close(rig.magnification, 7)
    rig.grab(anchor)
    const end = { x: w / 2, y: h / 2 }
    rig.gesture(start, end, 1.5, 0.12)
    close(project(anchor).x, end.x)
    close(project(anchor).y, end.y)
    close(rig.magnification, 10.5)
    // 两指几乎重合、极限缩放和越界拖动，都能立即回到初始构图。
    rig.gesture(end, end, 10000)
    close(rig.magnification, indoor ? 24 : 48)
    rig.gesture(end, { x: -500000, y: 900000 })
    rig.rotate(7, 2)
    rig.tick(0, true)
    assert.ok(rig.changed())
    assert.ok(Object.values(rig.snapshot()).every(Number.isFinite))
    assert.ok(rig.camera.projectionMatrix.elements.every(Number.isFinite))
    rig.reset()
    rig.tick(0, true)
    assert.equal(rig.changed(), false)
    close(project(anchor).x, start.x)
    close(project(anchor).y, start.y)
    for (const key in initial) close(rig.snapshot()[key], initial[key])
  }
}

// 取真实岸线的投影，覆盖横竖切换、相机飞行中止和区域定位。旋转重取景不能丢掉任一岛。
for (const [w, h] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1160, 780],
  [1920, 1080],
]) {
  const rig = createCamera()
  rig.resize(h, w)
  rig.focusArea('world', false, true)
  rig.resize(w, h)
  const point = rig.camera.position.clone()
  for (const area of districts) {
    for (let i = 0; i < 100; i++) {
      const a = (Math.PI * i) / 50
      point
        .set(area.x + Math.cos(a) * coast(a) * area.rx, 0, area.z + Math.sin(a) * coast(a) * area.rz)
        .project(rig.camera)
      assert(Math.max(Math.abs(point.x), Math.abs(point.y)) < 0.992, area.id + ' 海岸线被裁切')
    }
  }
  for (const link of bridges) {
    rig.focusArea(link.id, false, true)
    for (const [x, z] of [link.a, link.b]) {
      point.set(x, link.base, z).project(rig.camera)
      assert(Math.max(Math.abs(point.x), Math.abs(point.y)) < 0.95)
    }
  }
  rig.focusArea('home', false, true)
  rig.focusArea('food')
  rig.tick(1 / 30, false)
  const x = rig.center.x
  rig.zoom(1.3)
  rig.tick(0, true)
  close(rig.center.x, x)
  rig.focusArea('food', false, true)
  close(rig.center.x, islands.food.x)
  rig.frame(false, 1, true)
  assert(!rig.map)
  rig.focusArea('food', false, true)
  close(rig.center.x, 0)
  rig.frame(false, 1, false)
  assert(rig.map && !rig.changed())
}

// 两岸泊位、桥两侧和海峡中间都要能向外海起航。
for (const [x, z] of [
  [2.64, 5.52],
  [7.4, 0],
  [7.34, 4.1],
  [14.45, 7.33],
  [20.05, 2.28],
]) {
  const angle = -0.48
  const heading = passage({ boat: { position: { x, z }, rotation: { y: angle } } }) + angle
  for (let d = 0; d < 10; d += 0.1) {
    const a = x + d * Math.cos(heading)
    const b = z - d * Math.sin(heading)
    assert(
      districts.every((area) => sand(a, b, area) > 1),
      '帆船航线穿过陆地'
    )
  }
}

function zoomAt(hz) {
  const rig = createCamera()
  rig.resize(375, 812)
  rig.zoom(6)
  for (let i = 0; i < hz / 5; ++i) rig.tick(1 / hz, false)
  return rig.magnification
}
close(zoomAt(30), zoomAt(120))

// 模拟两个独立 pointerId，覆盖先后松开、系统中断、非全屏和下一次正常点击。
globalThis.window = new EventTarget()
const canvas = Object.assign(new EventTarget(), {
  getBoundingClientRect: () => ({ left: 17, top: 24 }),
  clientWidth: 375,
  clientHeight: 812,
  setPointerCapture() {},
})
const rig = createCamera()
rig.resize(canvas.clientWidth, canvas.clientHeight)
const calls = []
const strokes = []
const events = new AbortController()
const cancel = cameraInput(canvas, events.signal, {
  view: () => rig,
  hit: () => null,
  reduced: () => true,
  editor: { active: () => false },
  onDrag() {},
  invalidate() {},
  tap: (point) => calls.push(point),
  beginStroke: () => (value) => strokes.push(value),
  beginEdit: () => {
    throw new Error('双指触发了长按')
  },
})
function pointer(type, id, x) {
  const event = Object.assign(new Event(type), { pointerId: id, clientX: x, clientY: 360, button: 0 })
  canvas.dispatchEvent(event)
}
pointer('pointerdown', 1, 153)
pointer('pointerdown', 2, 209)
pointer('pointermove', 1, 41)
pointer('pointermove', 2, 321)
pointer('pointerup', 2, 321)
pointer('pointerup', 1, 41)
close(rig.magnification, 5)
pointer('pointerdown', 3, 89)
pointer('pointercancel', 3, 89)
pointer('pointerup', 3, 89)
pointer('pointerdown', 4, 223)
pointer('lostpointercapture', 4, 223)
pointer('pointerup', 4, 223)
assert.deepEqual(calls, [])
pointer('pointerdown', 5, 106)
pointer('pointerup', 5, 106)
assert.deepEqual(calls, [{ x: 89, y: 336 }])
const touchend = new Event('touchend', { cancelable: true })
canvas.dispatchEvent(touchend)
assert.ok(touchend.defaultPrevented, '触摸后不应再次点击刚出现的浮层')
// 触控板可能只发缩放比例。缺少触点坐标也不能令矩阵出现 NaN。
canvas.dispatchEvent(new Event('gesturestart'))
canvas.dispatchEvent(Object.assign(new Event('gesturechange'), { scale: 1.3 }))
canvas.dispatchEvent(new Event('gestureend'))
rig.tick(0, true)
close(rig.magnification, 6.5)
assert.ok(rig.camera.projectionMatrix.elements.every(Number.isFinite))
pointer('pointerdown', 6, 130)
pointer('pointerdown', 7, 200)
pointer('pointermove', 6, 280)
close(rig.snapshot().yaw, 0)
window.dispatchEvent(new Event('blur'))
pointer('pointerup', 7, 200)
pointer('pointerup', 6, 280)
assert.equal(calls.length, 1)
// 长按后单指左右轻揉不平移或重复点击。中途第二根手指接管，松开后不再扮演轻抚。
pointer('pointerdown', 8, 197)
await new Promise((resolve) => setTimeout(resolve, 530))
pointer('pointermove', 8, 46)
pointer('pointermove', 8, 348)
pointer('pointerdown', 9, 26)
pointer('pointermove', 8, 260)
pointer('pointerup', 9, 26)
pointer('pointerup', 8, 260)
assert.deepEqual(strokes, [-1, 1])
assert.equal(calls.length, 1)
cancel()
events.abort()

// 连点海面只复用已有网格，之前跃起的小鱼不会瞬移到新触点。
let water
const ripple = createWaterTouch(
  {
    add(group) {
      water = group
    },
  },
  () => {}
)
const objects = water.children.length
const touch = rig.camera.position.clone().set(-9, 0, 0)
ripple.touch(touch, rig, 0, false)
ripple.tick(0.42, false)
const fish = water.children.find((obj) => obj.visible && obj.position.y > 0.03)
assert.ok(fish && fish.position.x < -9)
for (let i = 0; i < 30; ++i) ripple.touch(touch.set(i + 6, 0, 1), rig, 0.44, false)
ripple.tick(0.48, false)
assert.equal(water.children.length, objects)
assert.ok(fish.visible && fish.position.x < -9)
ripple.tick(0.75, false)
ripple.tick(1.7, false)
assert.equal(water.visible, false)
ripple.touch(touch, rig, 2, true)
ripple.tick(2, true)
assert.ok(water.visible && !fish.visible)
ripple.clear()
assert.equal(water.visible, false)
const budget = createQuality('auto')
const ratio = () => budget.ratio(3, 390 * 844)
const run = (count, delta) =>
  Array.from({ length: count }, () => budget.observe(delta)).filter(Boolean).length
assert.equal(run(3, 1000), 0)
assert.equal(run(68, 33), 1)
const mid = ratio()
assert(mid < 2)
assert.equal(run(16, 179), 2)
assert(ratio() < mid)
assert.equal(run(60, 16.67), 0)
assert.equal(run(1200, 16.67), 3)
close(ratio(), 2)
budget.choose('soft')
assert(budget.economy)
assert.equal(run(600, 16.67), 0)
budget.choose('fine')
assert.equal(run(200, 70), 0)
assert(budget.ratio(3, 3840 * 2160) ** 2 * 3840 * 2160 <= 5200001)
console.log('通过镜头及画质测试，含四组视口、焦点、阻尼、复位、连续抚摸、手势取消、海面连点及自动升降档')
