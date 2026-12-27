// node deploy/verify-interior.mjs。只使用前端已有的 Three.js，不访问数据库或网络。
import assert from 'node:assert/strict'
import { createHomeCamera, indoorShot } from '../frontend/src/world/interior/framing.js'
import { createSightlines } from '../frontend/src/world/interior/visibility.js'
import * as T from '../frontend/node_modules/three/build/three.module.js'

const matrixClose = (a, b) => {
  for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'scale'])
    assert.ok(Math.abs(a[k] - b[k]) < 1e-6, k + ' ' + a[k] + ' ≠ ' + b[k])
}

// 校验画框四角的视线落到实际墙板或地板上。即使相机中心仍合法，
// 横竖切换、转角和大幅缩小时也可能从画框边缘看到房间外。
const ray = new T.Raycaster()
const point = new T.Vector3()
const planes = [
  new T.Plane(new T.Vector3(0, 1, 0), -0.005),
  new T.Plane(new T.Vector3(1, 0, 0), 3.431 + 0.16),
  new T.Plane(new T.Vector3(0, 0, 1), 2.572 + 0.16),
]
const coverage = view => {
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      ray.setFromCamera({ x, y }, view.camera)
      const covered = planes.some((plane, i) => {
        if (!ray.ray.intersectPlane(plane, point)) return false
        if (i === 0) return Math.abs(point.x) < 6.57 * 3.5 && Math.abs(point.z) < 4.86 * 3.5
        if (point.y < 0 || point.y > 8.95) return false
        return i === 1 ? point.z >= -2.73 && point.z <= 13.27 : point.x >= -3.58 && point.x <= 12.42
      })
      assert.ok(covered, JSON.stringify({ x, y, pose: view.center, aspect: view.aspect }))
    }
  }
}

const sizes = [[320,568], [390,844], [430,932], [768,1024], [568,320], [844,390], [1024,768], [1440,900], [1920,760], [3440,1440]]
const scene = new T.Scene()
const cat = new T.Group()
cat.name = 'room:cat'
cat.position.set(0.275, 0.046, 0.29)
const head = new T.Group()
cat.userData.head = head
cat.add(head)
head.position.set(0, 0.671, 0.012)
scene.add(cat)
for (const [width, height] of sizes) {
  const view = createHomeCamera()
  view.resize(width, height)
  for (const floor of [1, 2, 3]) {
    const room = { scene, floor }
    view.frame(floor)
    const initial = view.snapshot()
    assert.equal(view.changed(), false)
    coverage(view)
    for (const h of [0.04, 1.208]) {
      point.set(0.275, h, 0.29).project(view.camera)
      assert.ok(Math.abs(point.x) < 0.4 && point.y > -0.68 && point.y < 0.72)
    }
    view.rotate(0.168, 0.027)
    view.tick(0, true)
    const manual = view.snapshot()
    assert.ok(view.changed())
    for (const id of ['cat', 'face']) {
      view.inspect(id, room, indoorShot(id, room, view))
      view.tick(0, true)
      if (id === 'face') {
        head.getWorldPosition(point).project(view.camera)
        assert.ok(Math.abs(point.x) < 0.12 && Math.abs(point.y) < 0.12)
      }
      assert.ok(view.changed())
      coverage(view)
    }
    view.manual()
    view.zoom(400)
    view.tick(0, true)
    assert.equal(view.magnification, 24)
    view.reset()
    view.tick(0, true)
    matrixClose(view.center, manual)
    view.reset()
    view.tick(0, true)
    matrixClose(view.center, initial)
    for (const sign of [-1, 1]) {
      for (const direction of [-1, 1]) {
        const center = { x: width / 2, y: height / 2 }
        view.gesture(center, { x: 5000 * sign, y: 5000 * direction }, 0.01, 8 * sign)
        view.rotate(3 * direction, 2 * sign, true)
        coverage(view)
        view.reset()
        for (let n = 0; n < 65; n++) {
          view.tick(1 / 45, false)
          coverage(view)
        }
        view.tick(0, true)
        matrixClose(view.center, initial)
      }
    }
    view.inspect('cat', room, indoorShot('cat', room, view))
    view.resize(height, width)
    coverage(view)
    view.reset(true)
    const rotated = view.snapshot()
    view.frame(floor)
    matrixClose(view.center, rotated)
    view.resize(width, height)
    matrixClose(view.center, initial)
  }
}
// 书桌和楼梯遮住视线时同时停止绘制和拾取。移开后保留它原来的可见属性。
const blocker = new T.Mesh(new T.BoxGeometry(0.65, 0.65, 0.65), new T.MeshBasicMaterial())
blocker.name = 'room:diary'
scene.add(blocker)
const view = createHomeCamera()
view.resize(1440, 900)
const room = { scene, floor: 1 }
view.inspect('cat', room, indoorShot('cat', room, view))
view.tick(0, true)
blocker.position.copy(view.center).lerp(view.camera.position, 0.12)
const sight = createSightlines(scene)
sight.refresh()
assert.ok(sight.update(view))
assert.equal(blocker.layers.test(view.camera.layers), false)
view.reset(true)
assert.ok(sight.update(view))
assert.equal(blocker.layers.test(view.camera.layers), true)
console.log('通过', sizes.length, '种画幅、三层实墙边界、恢复手动构图、转屏、24 倍微距与前景遮挡')
