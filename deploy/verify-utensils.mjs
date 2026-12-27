// node deploy/verify-utensils.mjs
// 使用生产相机、模型、液面和输入控制器，不访问服务端。这里只替代脚下阴影的画布，不测试着色。
import assert from 'node:assert/strict'
import * as T from '../frontend/node_modules/three/build/three.module.js'
import { createCamera } from '../frontend/src/world/camera.js'
import { handSpace, trace } from '../frontend/src/world/hand.js'
import { createChef } from '../frontend/src/world/kitchen/chef.js'
import { createBroth } from '../frontend/src/world/kitchen/broth.js'
import { kitchenCamera, composition } from '../frontend/src/world/kitchen/framing.js'
import { kitchenWork } from '../frontend/src/world/kitchen/work.js'
import { ingredients } from '../frontend/src/world/kitchen/utensils.js'
import { jobProgress } from '../frontend/src/kitchen/recipe.js'
globalThis.document = {
  createElement(name) {
    assert.equal(name, 'canvas')
    return { getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }
  },
}
const near = (a, b, epsilon = 1e-6) => assert(Math.abs(a - b) < epsilon, a + ' 应接近 ' + b)
const view = createCamera(true, kitchenCamera)
const space = handSpace(view)
const scene = new T.Scene()
const aim = (name) => view.compose(composition(name, view.aspect), true)
const byName = (name) => scene.getObjectByName('cook:' + name)
const targets = {
  wash: [
    [-1.52, 0.81, 0.63],
    [-1.12, 0.81, 0.63],
    [-1.015, 0.844, 0.874],
  ],
  slice: [
    [-0.619, 0.781, 0.638],
    [-0.181, 0.781, 0.638],
  ],
  stir: [
    [0.57, 0.935, 0.51],
    [0.87, 0.935, 0.51],
    [0.72, 0.935, 0.66],
    [0.72, 0.935, 0.36],
  ],
  heat: [
    [0.554, 0.563, 0.939],
    [0.886, 0.563, 0.939],
  ],
  ladle: [
    [0.72, 0.919, 0.51],
    [1.5, 0.967, 0.63],
  ],
  garnish: ingredients.map(([, x, z]) => [x, 0.743, z]),
}
for (const [w, h] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [2560, 1080],
]) {
  view.resize(w, h)
  for (const [name, points] of Object.entries(targets)) {
    aim(name)
    for (const [x, y, z] of points) {
      const p = space.screen(x, y, z)
      assert(p.x > 12 && p.x < w - 12 && p.y > 12 && p.y < h - 12, [name, w, h, p.x, p.y].join(' '))
      const point = space.onPlane(p, y)
      near(point.x, x)
      near(point.z, z)
    }
  }
  aim('welcome')
  const [x, y, z] = [0.72, 0.93, 0.51]
  for (let i = 0; i < 16; i++) {
    view.rotate(Math.PI / 8, 0, true)
    const point = space.onPlane(space.screen(x, y, z), y)
    near(point.x, x)
    near(point.z, z)
  }
}
// 限制轨迹体积并保留首末采样。同一时间戳不会插出更长的操作。
const history = trace({ at: 0 }, 0.5, 0.1)
for (let i = 1; i <= 2600; i++) for (let j = 0; j < 2; j++) history.add({ at: i }, 0.5, Math.sin(i))
assert(history.path.length <= 48 && history.path.length >= 3)
assert(history.path.every((p, i, a) => !i || a[i - 1][2] < p[2]))
assert.equal(history.ms, 2600)
const job = { startedAt: 5000, readyAt: 44000, work: { at: 20000, progress: 0.25 } }
near(jobProgress(job, 13200), 0.25)
near(jobProgress(job, 32000), 0.625)
near(jobProgress(job, 46000), 1)

const results = []
for (const [i, recipe] of ['carrotSoup', 'tomatoSoup', 'pumpkinSoup'].entries()) {
  const chef = createChef(scene, { body: ['cream', 'mochi', 'cloud'][i] })
  const events = []
  const hands = kitchenWork(view, { onInstruction() {}, onWork: (r) => events.push(r) })
  view.resize(...(i === 0 ? [1440, 900] : i === 1 ? [390, 844] : [844, 390]))
  const state = { id: 'test-' + i, recipe }
  hands.sync(state, false)
  let now = 0,
    work
  const frame = (at, dt = 1 / 60) => {
    now += 1000 * dt
    const step = hands.tick(now, at, dt, false)
    work = step.work
    const env = {
      recipe,
      phase: 'cooking',
      elapsed: step.elapsed,
      camera: view.camera,
      dt,
      work,
      still: false,
      quality: 0.9,
      time: now * 0.001,
    }
    chef.tick(env)
    scene.updateMatrixWorld()
    return work
  }
  const start = (p) =>
    hands.begin(
      p,
      'mouse',
      () => null,
      (k) => hands.select(k)
    )
  const pos = (angle, r = 0.13) => ({
    ...space.screen(0.72 + r * Math.cos(angle), 0.935, 0.51 + r * Math.sin(angle)),
    at: now,
  })
  aim('stir')
  frame(16)
  for (let j = 0; j < 12; j++) {
    const p = pos(j)
    start(p).end(p, false)
    frame(16)
  }
  assert.equal(events.length, 1)
  assert(events[0].begin)
  const point = pos(0)
  const drag = start(point)
  const spoon = byName('spoon')
  const v = new T.Vector3()
  const scratch = new T.Vector3()
  const grip = (j) => {
    byName('paw:' + j).getWorldPosition(scratch)
    spoon.worldToLocal(scratch)
    assert(
      Math.abs(scratch.x) < 0.04 && Math.abs(scratch.z) < 0.04 && scratch.y > 0.25 && scratch.y < 0.49,
      '爪子脱离了勺柄'
    )
  }
  let afterTurn, forward, back, last
  const part = work.float[0]
  const first = part.angle
  for (let n = 1; n <= 138; n++) {
    const a = ((n <= 72 ? n : 144 - n) * Math.PI) / 36
    frame(16)
    drag.move((last = pos(a)))
    spoon.getWorldPosition(v)
    if (n > 12) {
      assert(
        Math.hypot(v.x - 0.72 - 0.13 * Math.cos(a), v.z - 0.51 - 0.13 * Math.sin(a)) < 0.065,
        '木勺跟随误差超限'
      )
      grip(0)
      grip(1)
    }
    if (n === 72) forward = work.flow
    if (n === 76) afterTurn = work.flow
    if (n === 138) back = work.flow
    assert(work.float.every((p) => Number.isFinite(p.y) && Math.hypot(p.x - 0.72, p.z - 0.51) <= 0.14801))
  }
  assert(forward > 1 && afterTurn > 0 && back < -0.9, [recipe, forward, afterTurn, back].join(' '))
  drag.end(last, false)
  assert(events[1].path.length <= 48 && events[1].kind === 'stir')
  for (let n = 0; n < 23; n++) frame(16)
  const coast = work.flow
  assert(coast < 0 && Math.abs(coast) < Math.abs(back))
  assert(Math.abs(part.angle - first) > 0.08)
  const final = spoon.position.clone()
  for (let n = 0; n < 100; n++) {
    frame(16)
    assert(final.distanceTo(spoon.position) < 0.027, '松手后木勺跳动')
    final.copy(spoon.position)
  }
  assert.equal(work.spoon.weight, 0)
  assert(work.flow < 0 && Math.abs(work.flow) < Math.abs(back), '小猫没有沿最后的方向继续慢搅')
  frame(16)
  assert(final.distanceTo(spoon.position) > 0.002, '小猫没有接手')
  const surface = byName('surface').geometry.attributes.position
  for (let k = 0; k < surface.count; k++) assert(Math.abs(surface.getY(k)) <= 0.03)
  // 双指、失焦或换任务都要中止拖动，不得给下一锅发送旧轨迹。
  const other = start(pos(0))
  other.move(pos(1))
  other.end(null, true)
  assert(!hands.holding)
  const old = start(pos(0))
  hands.sync({ ...state, id: 'another' }, false)
  old.end(pos(2), false)
  assert.equal(events.length, 2)
  hands.sync(state, true)
  frame(16)
  assert(!start(pos(0)))
  results.push({ recipe, forward, afterTurn, back, coast })
  chef.dispose()
  assert.equal(scene.children.length, 0)
  // 另测没有任何后续外力的锅，区分液体本身的衰减与小猫恢复工作后持续施加的力。
  const broth = createBroth(new T.Group())
  let initial
  const liquid = { tip: new T.Vector3(), seams: [0.25, 0.5, 0.75] }
  for (let n = 0; n < 240; n++) {
    const a = (Math.min(n, 60) * Math.PI) / 30
    liquid.tip.set(0.72 + 0.14 * Math.cos(a), 0.912, 0.51 + 0.14 * Math.sin(a))
    broth.tick({ work: liquid, recipe, time: n / 60, dt: 1 / 60, still: false }, 18, 0)
    if (n === 60) {
      initial = liquid.flow
      assert(initial > 1)
    }
  }
  assert(Math.abs(liquid.flow) < 0.02 * initial, '木勺静止三秒后角速度应降到初值的 2% 以下')
  broth.surface.geometry.dispose()
  broth.surface.material.dispose()
}
assert(results.every((r, i) => !i || results[i - 1].forward > r.forward))
console.table(results)
console.log('七种画幅投影、重复点击、正反搅拌、惯性、餐具握点与换单取消通过')
