// 全岛建成后为每一件物品寻找一个不同的落点。可把同一批坐标交给真实服务端复核。
import assert from 'node:assert/strict'
import items from '../frontend/src/decor/placements.json' with { type: 'json' }
import { islands, bridges } from '../frontend/src/world/archipelago.js'
import {
  footprint,
  nearIsland,
  onTerrain,
  overlaps,
  radial,
  reserved,
  roomPlan,
} from '../frontend/src/decor/placement.js'
import { createCamera } from '../frontend/src/world/camera.js'
import { createEditor } from '../frontend/src/world/layout.js'
import { createNavigation } from '../frontend/src/world/navigation.js'
import { group } from '../frontend/src/world/shapes.js'

const map = new Map()
function fits(shape) {
  if (!onTerrain(shape)) return false
  for (const other of map.values()) if (overlaps(shape, other)) return false
  return true
}

for (const [id, { x, z, angle }] of Object.entries(items)) {
  const shape = footprint(id, x, z, angle)
  assert(fits(shape), id + ' 初始位置不可用')
  map.set(id, shape)
}

// 桥面、抵达点和餐厅扩建地不能被建筑封住。旋转后的两段窄栅栏也不能相交。
for (const { a, b } of bridges) {
  for (let i = 0; i <= 20; i++)
    assert(reserved(footprint('fence1', a[0] + ((b[0] - a[0]) * i) / 20, a[1] + ((b[1] - a[1]) * i) / 20, 0)))
}
for (const island of Object.values(islands)) {
  assert(!onTerrain(footprint('pine8', ...island.arrival, 0)))
  if (island.districts?.expansion)
    assert(!onTerrain(footprint('pine8', ...island.districts.expansion.slice(0, 2), 0)))
}
assert(overlaps(footprint('fence0', 0, 0, 0), footprint('fence1', 0, 0, Math.PI / 2)))
assert(!onTerrain(footprint('boat', 0, 0, 0)))
assert(!onTerrain(footprint('jetty', items.jetty.x, items.jetty.z, Math.PI)))
assert(!onTerrain(footprint('house', 1.32, 0.89, (35 * Math.PI) / 180)), '升级后的门廊柱不能压住桥头')
assert(!onTerrain(footprint('lighthouse', 1.33, 1.56, 0)), '灯塔基座不能压住桥头')
const { x, z } = map.get('tree1')
const plan = roomPlan(
  footprint('mailbox', x, z, 0),
  [...map.values()].filter((p) => p.id !== 'mailbox'),
  items.mailbox
)
assert.deepEqual(plan, [{ id: 'tree1', x: items.mailbox.x, z: items.mailbox.z, degrees: 0 }])

const moves = {}
const cross = { foodBench: 'home', windmill: 'food', boat: 'food', tree0: 'food' }
for (const [id, origin] of Object.entries(items)) {
  map.delete(id)
  const base = Math.round((origin.angle * 180) / Math.PI)
  const center = islands[cross[id]] ?? origin
  // 商品和树木跨岛，长椅搬回家。其余建筑模拟在邻居之间微调位置和朝向。
  search: for (const offset of [7, -9, 180, 0]) {
    const degrees = (base + offset + 360) % 360
    const angle = (degrees * Math.PI) / 180
    for (const skip of [0.21, 0.12, 0.07, 0.04, 0.35, 0.6, 0.96, 1.5, 2.5, 3, 4, 6]) {
      for (let i = 0; i < 32; i++) {
        const x = +(center.x + Math.cos((i * Math.PI) / 16) * skip).toFixed(2)
        const z = +(center.z + Math.sin((i * Math.PI) / 16) * skip).toFixed(2)
        const shape = footprint(id, x, z, angle)
        if (fits(shape) && (!cross[id] || nearIsland(x, z) === cross[id])) {
          moves[id] = [x, z, degrees].join(',')
          map.set(id, shape)
          break search
        }
      }
    }
  }
  assert(moves[id], id + ' 没有找到第二处可用位置')
}
const state = {
  placed: ['tent', 'balloons', 'windmill', 'throne', 'boat'],
  life: {
    layout: moves,
    house: 5,
    areas: ['garden', 'forest', 'spring', 'observatory', 'aquarium', 'archipelago'],
    tank: ['clown'],
    treeTarget: 7,
  },
}
const nav = createNavigation()
nav.sync(state)
const arrival = ({ arrival: [x, z] }) => ({ x, z })
assert(nav.route(arrival(islands.home), arrival(islands.food)), '重排全岛之后仍要能过桥')

// 由相机将目标坐标投影成屏幕触点，再通过真实编辑器投射回地面。
function checkPointer(width, height) {
  const rig = createCamera()
  rig.resize(width, height)
  const root = group(rig.camera, 0, 0, 0).removeFromParent()
  const entries = Object.entries(items).map(([id, { x, z, angle, zone }]) => {
    const y = zone === 'sea' ? 0.055 : ['umbrella', 'towel'].includes(id) ? 0.233 : 0.62
    const obj = group(root, x, y, z, angle)
    return { id, obj, defaultPose: [x, z, (angle * 180) / Math.PI] }
  })
  const canvas = { getBoundingClientRect: () => ({ width, height, left: 0, top: 0 }) }
  const editor = createEditor(
    root,
    entries,
    rig.camera,
    canvas,
    () => {},
    () => {}
  )
  const island = { ...state, owned: state.placed, life: { ...state.life, layout: {} } }
  editor.sync(island)
  for (const [id, value] of Object.entries(moves)) {
    editor.begin(id, island)
    const [x, z, degrees] = value.split(',').map(Number)
    rig.focusArea(nearIsland(x, z), true, true)
    rig.tick(1 / 60, true)
    const point = rig.camera.position.clone().set(x, editor.current().y, z).project(rig.camera)
    assert(Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1, id + ' 目标应在画面内')
    editor.rotate(id === 'jetty' ? ((degrees - radial(x, z) + 540) % 360) - 180 : degrees)
    editor.move({
      clientX: ((point.x + 1) * width) / 2,
      clientY: ((1 - point.y) * height) / 2,
      pointerType: 'touch',
    })
    const pose = editor.current()
    assert(pose.valid, id + ' 预览应该可以保存')
    assert.equal([pose.x, pose.z, pose.degrees].join(','), value, id + ' 投影后坐标应保持一致')
    island.life.layout[id] = value
    editor.end(island)
  }
}

if (process.argv.includes('--poses')) console.log(JSON.stringify(moves))
else {
  for (const size of [
    [390, 844],
    [844, 390],
    [1024, 768],
  ])
    checkPointer(...size)
  console.log(
    Object.keys(moves).length,
    '处均可移动，横竖屏触点、跨岛布置、桥面保护、让位和重排后通行测试通过'
  )
}
