// node deploy/verify-table-service.mjs
// 使用桌边道具和真实订单状态切换，只记录送交相机的请求，不用计时器。
import assert from 'node:assert/strict'
import { Group, Scene } from '../frontend/node_modules/three/build/three.module.js'
import { createTableService } from '../frontend/src/world/restaurant/service.js'

const scene = new Scene()
const anchors = { foodTable0: new Group() }
const cat = new Group()
scene.add(anchors.foodTable0, cat)
const shots = []
const view = {
  aspect: 1.6,
  compose: () => shots.push('tool'),
  focusArea: (id) => shots.push(id),
}
const focus = {
  release() {},
  aim(id) {
    shots.push(id)
    return true
  },
}
const service = createTableService(
  scene,
  view,
  anchors,
  cat,
  { assist() {} },
  {
    focus,
    onWork: assert.fail,
    onInstruction() {},
  }
)
function sync(phase, helped = [], pausedAt = 0) {
  const guest = { id: 'rabbit', orderedAt: 123, phase, table: 0, seat: 0, helped }
  const shift = { id: 's', guests: [guest], pausedAt }
  service.sync({ farm: { kitchen: { restaurant: { shift } } } })
}

for (const manual of [false, true]) {
  for (const [kind, phase, next] of [
    ['clean', 'clean', 'leave'],
    ['water', 'waiting', 'cook'],
    ['deliver', 'deliver', 'eat'],
  ]) {
    shots.length = 0
    sync(phase)
    assert.ok(service.engage(kind, 'rabbit'))
    sync(phase, [kind])
    if (manual) service.manual()
    service.tick(performance.now() + 800, 0.016, false)
    sync(next, [kind])
    assert.equal(service.active, null)
    assert.deepEqual(shots, manual ? ['tool'] : ['tool', 'guest:rabbit'])
  }

  // 顾客离开太快、餐厅暂停也不能让自动相机留在桌布上。
  shots.length = 0
  sync('clean')
  assert.ok(service.engage('clean', 'rabbit'))
  if (manual) service.manual()
  sync('clean', [], 123)
  assert.deepEqual(shots, manual ? ['tool'] : ['tool', 'food'])
  assert.equal(service.active, null)
}
console.log('倒水、送餐、清台及暂停后自动取景通过，手动镜头未被覆盖')
