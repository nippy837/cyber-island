// node deploy/verify-produce.mjs
// 使用前端真实食材网格和操作轨迹，在无 DOM、无服务端的环境复现厨房交接。
import assert from 'node:assert/strict'
import { group } from '../frontend/src/world/shapes.js'
import { createCamera } from '../frontend/src/world/camera.js'
import { prep } from '../frontend/src/world/kitchen/prep.js'
import { produceSize, skinPoint } from '../frontend/src/world/kitchen/produce.js'
import { moveTool } from '../frontend/src/world/kitchen/utensils.js'

const near = (a, b, tol = 1e-5) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`)
const root = group({ add() {} }, 0, 0, 0)
const prepare = prep(root)
const tool = (name) => root.getObjectByName('cook:' + name)
const pieces = () => root.children[0].children.filter((o) => o.name.startsWith('produce:') && o.visible)
const seen = () => {
  const set = new Set()
  root.traverse((o) => {
    if (o.geometry) set.add(o.geometry)
    if (o.material) set.add(o.material)
    if (o.material?.map) set.add(o.material.map)
    set.add(o)
  })
  return set
}
const assets = seen()
const camera = createCamera(true).camera
Object.assign(camera, { left: -0.4, right: 0.4, bottom: -0.4, top: 0.4 })
camera.up.set(0, 0, -1)
camera.updateProjectionMatrix()
const view = { camera, centerY: 400, pixelSize: 0.001, span: 0.8 }
let frames = 0
function run(recipe, work, t, n = 1, dt = 1 / 60) {
  for (let i = 0; i < n; i++) {
    prepare(
      t,
      (side, x, y, z, w = 1) => {
        assert.ok([x, y, z, w].every(Number.isFinite))
        assert.ok(w >= 0 && w <= 1 && Math.abs(side) === 1)
      },
      recipe,
      0,
      { work, time: ++frames * dt, dt }
    )
  }
  root.updateMatrixWorld(true)
  root.traverseVisible((node) => assert.ok(node.matrixWorld.elements.every(Number.isFinite), node.name))
}

// 对网格而非仅对元数据检查切口厚度与落板高度。顶点法线应与相邻三角形绕序一致。
function checkBoard(recipe, cuts) {
  const { base, length, center } = produceSize(recipe)
  assert.equal(pieces().length, cuts.length + 1)
  for (const [i, o] of pieces().entries()) {
    const lo = cuts[i - 1] ?? 0,
      hi = cuts[i] ?? 1
    const { geometry: g, userData: d } = o
    near(d.from, lo)
    near(d.to, hi)
    near(d.thickness, (hi - lo) * length)
    const { min, max } = g.boundingBox
    near(max.x - min.x, d.thickness, 0.003)
    const { position, normal, uv } = g.attributes
    assert.ok([position, normal, uv].every((a) => a.array.every(Number.isFinite)))
    const a = o.position.clone(),
      b = a.clone(),
      c = a.clone(),
      n = a.clone()
    let floor = Infinity
    for (let j = 0; j < position.count; j++) {
      a.fromBufferAttribute(position, j).applyMatrix4(o.matrixWorld)
      floor = Math.min(floor, a.y)
      assert.ok(Math.abs(a.x - center) < 0.39)
    }
    near(floor, base, 0.002)
    let opposing = 0,
      faces = 0
    for (let j = 0; j < g.index.count; j += 3) {
      const v = g.index.getX(j)
      a.fromBufferAttribute(position, v)
      b.fromBufferAttribute(position, g.index.getX(j + 1)).sub(a)
      c.fromBufferAttribute(position, g.index.getX(j + 2)).sub(a)
      b.cross(c)
      if (b.lengthSq() < 1e-16) continue
      if (b.dot(n.fromBufferAttribute(normal, v)) < 0) opposing++
      faces++
    }
    assert.ok(opposing < faces * 0.01, '切片出现反向三角形')
  }
}

for (const recipe of ['carrotSoup', 'tomatoSoup', 'pumpkinSoup']) {
  const hits = []
  const wash = { weight: 1, tap: 1, wet: 0.8, mask: 0, speed: 1, roll: 0.27 }
  const work = { jobId: recipe, cuts: [], wash, splash: (...args) => hits.push(args) }
  const tick = (t, n) => run(recipe, work, t, n)
  tick(3.39, 20)
  const soil = tool('soil')
  const stamp = soil.instanceMatrix.array.slice(0, 16 * 3)
  assert.equal(soil.count, 72)
  assert.ok(tool('jet').visible && tool('beads').visible && tool('spray').visible)
  const [item] = pieces()
  for (const u of [0.14, 0.52, 0.92]) {
    const a = Math.asin(0.25)
    const target = skinPoint(item.position.clone(), recipe, u, a).applyMatrix4(item.matrixWorld)
    camera.position
      .set(0, 2 * Math.cos(a), 2 * Math.sin(a))
      .applyQuaternion(item.quaternion)
      .add(target)
    camera.lookAt(target)
    camera.updateMatrixWorld(true)
    const hit = work.washAt(view, { x: 400, y: 400 })
    near(hit[0], u, 0.005)
    near(hit[1], 0.625, 0.02)
    assert.equal(work.washAt(view, { x: 4, y: 4 }), null)
  }
  wash.mask = 1 << 13
  tick(3.39, 11)
  assert.equal(soil.count, 69)
  assert.deepEqual(soil.instanceMatrix.array.slice(0, 16 * 3), stamp)
  wash.tap = 0
  tick(3.39)
  assert.ok(!tool('jet').visible && !tool('spray').visible)
  wash.mask = 0xffffff
  tick(3.39, 11)
  assert.equal(soil.count, 0)
  wash.weight = 0
  tick(5.3)
  assert.equal(soil.count, 0)

  const requests = []
  work.blade = { weight: 1, u: 0.22, down: 0, impact: 0 }
  const screen = (x) => ({ x: x * 1000 + 900, y: 0 })
  const ctx = {
    view: { pixelSize: 0.001 },
    space: { screen, onPlane: () => null },
    work,
    recipe,
    effect() {},
    send: (r) => requests.push(r.path),
  }
  tick(7.58, 25)
  assert.equal(work.washAt, null)
  assert.ok(tool('cut-line').visible)
  const locations = [0.29, 0.91, 0.52, 0.676]
  for (const u of locations) {
    const x = work.cutX(u)
    near(work.cutAt(x), u)
    const start = { ...screen(x), at: 0 }
    const move = moveTool(ctx, 'cut', start)
    move({ ...start, y: 24, at: 46 })
    tick(7.58)
    near(tool('knife').position.x, x)
    move({ ...start, y: 168, at: 143 })
    move({ ...start, y: 182, at: 165 })
    tick(7.58)
    assert.ok(!tool('cut-line').visible)
    near(tool('knife').position.x, x)
    assert.ok(tool('knife').position.y <= 0.727)
    tick(7.58, 32)
    checkBoard(recipe, work.seams)
  }
  assert.deepEqual(work.cuts, locations)
  assert.equal(requests.length, locations.length)
  const saved = work.seams
  tick(9, 28)
  assert.deepEqual(saved, [...locations].sort())
  assert.deepEqual(work.seams, saved)
  work.blade.weight = 0
  tick(10.19, 35)
  assert.equal(work.seams.length, 6)
  assert.ok(saved.every((u) => work.seams.includes(u)))
  assert.equal(saved.length, 4)
  checkBoard(recipe, work.seams)
  const all = pieces()
  const originals = all.map((o) => [o.geometry, o.userData.from, o.userData.to])

  const pour = (work.pour = { weight: 1, x: -0.368, y: 0.92, z: 0.541, tilt: 0, dropped: 0, travel: 0 })
  work.float = all.map((_, i) => ({
    x: 0.72 + 0.14 * Math.sin(i),
    z: 0.51 + 0.14 * Math.cos(i),
    angle: i,
    y: 0.93,
  }))
  tick(12.42, 24)
  assert.ok(all.every((o) => o.position.x < 0 && o.position.y > 0.92))
  near(work.tray.x, pour.x)
  Object.assign(pour, { travel: 1, tilt: 0.53, dropped: 0.42, x: 0.56, y: 1.13, z: 0.501 })
  tick(12.42, 23)
  assert.ok(tool('splash').visible)
  tick(12.42, 18)
  assert.equal(hits.length, 3)
  assert.equal(all.filter((o) => o.userData.part === 'stove').length, 3)
  pour.tilt = pour.dropped = 1
  tick(12.42, 65)
  assert.ok(!tool('splash').visible)
  assert.equal(hits.length, all.length)
  assert.ok(hits.flat().every(Number.isFinite))
  for (const [i, o] of all.entries()) {
    near(o.position.x, work.float[i].x)
    near(o.position.z, work.float[i].z)
    near(o.position.y, work.float[i].y, 0.005)
    assert.equal(o.geometry, originals[i][0])
    near(o.userData.from, originals[i][1])
    near(o.userData.to, originals[i][2])
  }
  pour.weight = 0
  tick(15.27)
  near(tool('tray').position.y, tool('shelf').position.y, 0.001)
  tick(17.24)
  assert.ok(!tool('tray').visible && !tool('shelf').visible)
  assert.equal(hits.length, all.length)
  const order = { jobId: recipe + '-next', cuts: [] }
  run(recipe, order, 7.58)
  assert.equal(pieces().length, 1)
  assert.equal(order.seams.length, 0)
  tick(10.28, 36)
  checkBoard(recipe, work.seams)
  assert.ok(saved.every((u) => work.seams.includes(u)))
  const eight = [0.055, 0.156, 0.285, 0.4, 0.531, 0.661, 0.795, 0.945]
  const full = {
    jobId: recipe + '-full',
    cuts: [0.01, ...eight, 0.91, 0.96],
    blade: { weight: 1, u: 0.55, down: 0, impact: 0 },
  }
  run(recipe, full, 7.58)
  assert.deepEqual(full.seams, eight)
  checkBoard(recipe, eight)
  run(recipe, full, 12.42)
  assert.equal(pieces().length, 9)
  run(recipe, full, 17.5)
  assert.ok(pieces().every((o) => o.userData.part === 'stove'))
}

// 无手势、低帧率、跳进已经下锅的订单，以及多轮出餐后的固定网格池。
for (let k = 0; k < 21; k++) {
  const recipe = ['carrotSoup', 'pumpkinSoup', 'tomatoSoup'][k % 3]
  const work = { jobId: String(k), cuts: [] }
  if (k < 3) {
    for (let i = 0; i < 32 * 12; i++) run(recipe, work, i / 12, 1, 1 / 12)
  } else {
    work.float = Array.from({ length: 9 }, () => ({ x: 0, y: 0, z: 0 }))
    run(recipe, work, 16.32)
  }
  assert.equal(work.seams.length, 6)
  assert.equal(pieces().length, 7)
  assert.ok(pieces().every((o) => Math.hypot(o.position.x - 0.72, o.position.z - 0.51) < 0.22))
}
run('carrotSoup', undefined, 7.59)
run('carrotSoup', undefined, 11.14, 40)
assert.equal(pieces().length, 7)
run('carrotSoup', undefined, -1)
assert.ok(!tool('knife').parent.visible && tool('serving-board').visible)
const allocated = seen()
assert.equal(allocated.size, assets.size)
assert.ok([...allocated].every((o) => assets.has(o)))
console.log(`三种食材通过 ${frames} 帧检查，切面、交接、清洗、下锅和资源复用正常`)
