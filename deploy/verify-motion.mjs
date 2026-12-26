// node deploy/verify-motion.mjs。用真实骨架按固定步长推进，不启动浏览器或服务端。
import assert from 'node:assert/strict'
import { createCompanion, makeKitten } from '../frontend/src/world/companion.js'
import { catShadow } from '../frontend/src/world/catShadow.js'
import { createRoomCat } from '../frontend/src/world/catMotionRoom.js'
import { group } from '../frontend/src/world/shapes.js'

const cat = makeKitten()
const rig = cat.userData.rig
const scene = new cat.constructor()
const stage = group(scene, 0, 0, 0)
group(scene, 0.31, 0.62, -0.8, -0.407).name = 'houseAnchor'
scene.add(cat)

// 仅替代接触阴影的 2D 渐变绘制。位置、穿戴、动画控制器均与实际场景相同。
const context = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
globalThis.document = { createElement: () => ({ getContext: () => context }) }
const outdoor = createCompanion(stage, cat)
const shadow = catShadow(scene, 1.45)
delete globalThis.document

const state = { life: { bond: 10 }, placed: ['hollyBow', 'snowCape', 'candyApple'] }
let time = 0
function advance(actor, seconds, hz = 60, still = false) {
  const dt = 1 / hz
  for (let frame = 0; frame < Math.round(seconds * hz); frame++) {
    time += dt
    actor.tick(time, dt, still, 0)
    assert.ok(rig.head.quaternion.toArray().every(Number.isFinite))
  }
}
function sky(weather) {
  outdoor.sync(state, time * 1000, false, { weather, season: 'winter' }, true)
}

sky('snow')
advance(outdoor, 5.7)
const marks = stage.children.find((obj) => obj.isInstancedMesh && obj.name !== 'paw-shadow' && obj.count > 3)
assert.ok(marks?.visible && cat.position.z > 2.5, '亲近镜头，雪地留下爪印')
sky('rain')
advance(outdoor, 4.5)
assert.ok(!marks.visible && cat.position.z < 0.57 && cat.position.y > 0.7, '雪停后收起脚印，跑回门廊')
state.life.greetAt = time * 1000
sky('clear')
advance(outdoor, 3.3)
assert.ok(cat.position.z > 1.8, '回来时迎接')
const origin = cat.position.clone()

for (const hz of [24, 60, 120]) {
  outdoor.react('harvest')
  advance(outdoor, 1.12, hz)
  assert.ok(cat.position.x < -3.4 && cat.position.z < -2, '在菜园栈桥上')
  assert.ok(rig.carrot.visible && !rig.candyApple.visible, '抱萝卜时暂存手持物')
  advance(outdoor, 1.64, hz)
  assert.ok(rig.lids.visible && cat.position.y > 0.54, '起跳时眯眼笑')
  advance(outdoor, 1.9, hz)
  assert.ok(cat.position.distanceTo(origin) < 0.01 && !rig.carrot.visible && rig.candyApple.visible)
}
outdoor.react('harvest')
advance(outdoor, 0.1, 30, true)
assert.ok(rig.carrot.visible, '减少动态时保留收获定格')
outdoor.react('harvestEnd')
advance(outdoor, 0.1, 30, true)
assert.ok(!rig.carrot.visible && rig.candyApple.visible)
outdoor.react('gift')
advance(outdoor, 0.33)
outdoor.react('pet')
advance(outdoor, 0.13)
assert.ok(cat.position.y > origin.y + 0.3, '空中摸头不能打断抛物线')
advance(outdoor, 1.4)
outdoor.react('pet')
advance(outdoor, 1.03)
assert.ok(rig.lids.visible, '连续抚摸时持续蹭手')

const anchor = group(scene, 0, 0, 0)
const bowl = group(scene, 0, 0, 0)
anchor.add(cat)
const room = createRoomCat(scene, cat, anchor, shadow, bowl, [])
room.configure(state, 1, true)
room.react('fireplace')
advance(room, 4)
assert.ok(anchor.position.x < -1.4 && rig.lids.visible, '靠近壁炉')
room.react('watch')
advance(room, 5)
assert.ok(anchor.position.x > 0.7, '走到窗边的鱼缸')
assert.ok(shadow.instanceMatrix.array[3 * 16] > 0.1, '前爪触地时出现接触阴影')
room.configure({ ...state, life: { ...state.life, voyage: { placement: 'shelf' } } }, 1, true)
room.react('watch')
advance(room, 4)
assert.ok(anchor.position.x < 0 && anchor.position.z > 0.8, '换到矮柜后小猫也跟着鱼游到新位置')
room.react('stove')
advance(room, 2.1)
assert.ok(bowl.visible && anchor.position.x < 0.4, '回到地毯才上汤')
advance(room, 3)
assert.ok(!bowl.visible && rig.candyApple.visible)
console.log('小猫动作回归通过')
