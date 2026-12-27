import { gloss, tintScarf } from './catDetails.js'
import { cylinder, group, mesh, oval, ring, tau } from './shapes.js'
import { model, gold, ivory, sides } from './lifeShapes.js'
import * as T from 'three'
import {
  appleGlaze,
  carrot,
  candyApple,
  candyCane,
  gingerbread,
  hollyBow,
  snowCape,
  whiteTrim,
} from './festive.js'
import { bead, fabric } from './tailoring.js'

const petals = [0xec4762, 0xf7ac45, ivory, 0xeb7891]
const leaves = [0x278759, 0x61a654, 0x90b744, 0x4d9e64]

function blade(parent, color, length, width) {
  fabric(
    parent,
    color,
    8,
    7,
    (u, v) => {
      const a = tau * u
      const span = width * Math.sin(v * Math.PI) ** 0.712
      const x = span * Math.sin(a)
      return [
        x,
        -length * v,
        span * (0.31 * Math.cos(a) - 0.27 * Math.abs(Math.sin(a))) + length * v * v * 0.107,
      ]
    },
    (c, u, v) => c.setScalar(0.317 + 0.58 * v + 0.153 * Math.abs(Math.sin(u * tau))),
  )
}

function blossom(parent, color, x, y, z, size) {
  const bud = group(parent, x, y, z)
  bud.scale.setScalar(size)
  bud.rotation.x = -0.249
  for (let j = 0; j < 5; j++) {
    const petal = group(bud, 0, 0, 0)
    petal.rotation.z = (j * tau) / 5
    fabric(
      petal,
      color,
      6,
      6,
      (u, v) => {
        const a = u * tau
        const r = Math.sin(Math.PI * v) ** 0.88 * (0.569 + v * 0.84)
        return [
          0.398 * Math.sin(a) * r,
          0.5 - 0.5 * Math.cos(v * Math.PI),
          0.157 * r * Math.cos(a) + 0.276 * v ** 2,
        ]
      },
      (c, u, v) => c.setScalar(0.42 + 0.66 * v + 0.14 * Math.sin(tau * u)),
    )
  }
  bead(bud, 0xffb835, 0, 0, 0.139, 0.289, 0.289, 0.173)
}

function garland(root) {
  ring(root, 0x4c7d3c, 0, 0, 0, 0.19, 0.019)
  for (let i = 0; i < 12; i++) {
    const sprig = group(root, 0, 0, 0, (i * tau) / 12)
    const leaf = group(sprig, 0.007, -0.013, 0.199)
    leaf.rotation.z = 2.263 + 0.143 * Math.sin(i * 3.74)
    blade(leaf, leaves[i % 4], 0.108, 0.031)
    blossom(sprig, petals[i % 4], 0, i % 2 ? 0.017 : -0.004, 0.208, i % 3 ? 0.051 : 0.065)
  }
}

// 两层错开的叶尖绕腰旋转，只给整条裙子设置一个关节。
function skirt(root) {
  cylinder(root, 0x397747, 0, -0.049, 0, 0.208, 0.248, 0.096, 24)
  for (let i = 0; i < 22; i++) {
    const stem = group(root, 0, 0, 0, (i * tau) / 22)
    const lower = i % 2
    const leaf = group(stem, 0, 0, lower ? 0.212 : 0.219)
    leaf.rotation.x = lower ? -0.406 : -0.62
    leaf.rotation.z = 0.138
    blade(leaf, leaves[i % 4], lower ? 0.197 : 0.164, 0.061)
  }
  ring(root, 0x84a946, 0, 0, 0, 0.221, 0.016)
  for (let i = -2; i <= 2; i++) {
    blossom(group(root, 0, 0, 0, i * 0.42), petals[(i + 2) % 4], 0, -0.008, 0.241, i === 0 ? 0.059 : 0.047)
  }
}

function scepter(root) {
  cylinder(root, gold, 0, 0.045, 0, 0.02, 0.017, 0.484, 9)
  cylinder(root, 0xb51b49, 0, 0, 0, 0.023, 0.023, 0.158, 9)
  for (const y of [-0.081, 0.081, 0.24]) ring(root, 0xffe178, 0, y, 0, 0.024, 0.009)
  oval(root, gold, 0, -0.2, 0, 0.032)
  cylinder(root, gold, 0, 0.298, 0, 0.09, 0.024, 0.07, 8)
  const jewel = mesh(root, new T.OctahedronGeometry(0.097), 0xf10e3e, 0, 0.381, 0)
  jewel.scale.y = 1.17
  jewel.rotation.y = 0.34
  for (const side of sides) {
    oval(root, gold, side * 0.085, 0.358, 0, 0.018, 0.087, 0.039).rotation.z = -side * 0.45
    oval(root, 0xffe482, side * 0.12, 0.433, 0, 0.023)
  }
  oval(root, 0xffe482, 0, 0.486, 0, 0.028)
  oval(root, ivory, -0.022, 0.405, 0.064, 0.012, 0.023, 0.009).rotation.z = -0.54
}

const pawItems = { scepter, candyApple, candyCane, gingerbread }
const inHand = Object.keys(pawItems)
const hats = ['hollyBow', 'garland', 'crown']
const cloaks = ['snowCape', 'cape']

export function makeWardrobe(hand, head, body) {
  const pieces = {
    garland: model(head, null, 0, 0.145, 0, garland),
    hollyBow: model(head, null, 0.154, 0.131, 0.119, hollyBow),
    skirt: model(body, null, 0, -0.003, -0.009, skirt),
    snowCape: model(body, null, 0, 0.152, 0, snowCape),
    carrot: model(hand, null, 0, 0, 0, carrot),
  }
  pieces.hollyBow.scale.setScalar(0.61)
  pieces.whiteTrim = model(pieces.snowCape, null, 0, 0, 0, whiteTrim)
  pieces.whiteTrim.userData.plush = 'trim'
  pieces.skirt.scale.setScalar(0.839)
  for (const id of inHand) {
    pieces[id] = model(hand, null, 0, 0, 0, pawItems[id])
    pieces[id].scale.setScalar(0.581)
  }
  gloss(model(pieces.candyApple, null, 0, 0.246, 0, appleGlaze), 'glazed')
  gloss(pieces.candyCane, 'glazed')
  gloss(pieces.scepter, 'gold')
  gloss(pieces.gingerbread, 'baked')
  return pieces
}

export function dressKitten(cat, outfit = []) {
  const rig = cat.userData.rig
  rig.skirt.visible = outfit?.includes('skirt') ?? false
  for (const slot of [hats, cloaks, inHand]) {
    const active = slot.find((id) => outfit?.includes(id))
    for (const id of slot) rig[id].visible = id === active
    if (slot === inHand) rig.held = active
  }
  rig.foreleg.visible = !!rig.held
  rig.carrot.visible = false
  tintScarf(rig, rig.neck)
}

const up = new T.Vector3(0, 1, 0)
const reach = new T.Vector3()
const goal = new T.Vector3()
const { smoothstep, lerp } = T.MathUtils

function connect(limb, target) {
  reach.subVectors(target, limb.position)
  limb.scale.y = reach.length() / 0.13
  limb.quaternion.setFromUnitVectors(up, reach.normalize())
}

// 手脚始终由同一套活动关节驱动，临时动作只借用手掌，不改玩家的穿戴记录。
export function poseWardrobe(rig, stride, raise, sleeping = 0, options = {}) {
  const { skirt, paws, hollyBow, snowCape, foreleg, carrot } = rig
  const { lick = 0, wash = 0, sip = 0, yawn = 0, turn = 0, lag = 0, breath = 0, speed = 0 } = options
  const hug = options.carrot || 0
  const taste = options.tongue ?? Math.max(lick, wash, sip)
  rig.lids.visible = rig.eyes.scale.y < 0.28
  rig.eyes.visible = !rig.lids.visible
  rig.lip.visible = yawn > 0.04
  rig.lip.scale.y = yawn
  rig.tongue.visible = taste > 0.02 || yawn > 0.11
  rig.tongue.scale.y = Math.max(taste, 0.47 * yawn)
  rig.tongue.position.set(-0.008 * lick, -0.01 - 0.014 * taste - yawn * 0.012, 0.222 + 0.012 * taste)
  rig.mouth.visible = yawn < 0.65
  if (skirt.visible) skirt.rotation.set(0, 0.09 * stride, 0.04 * stride)
  hollyBow.rotation.z = -0.569 + 0.023 * stride + 0.043 * raise + 0.379 * rig.ears[1].rotation.z
  const sway = -0.115 * speed + 0.042 * lag - 0.048 * raise + 0.018 * breath
  snowCape.rotation.set(sway, 0.063 * lag + 0.086 * turn, 0.022 * stride)
  rig.cape.rotation.set(sway, 0.048 * lag + 0.067 * turn, 0.018 * stride)
  if (snowCape.visible) {
    // 系带和铃铛随衣领摆动，避免转身时脱节。
    rig.bell.position
      .set(0, -0.044, 0.184)
      .applyQuaternion(snowCape.quaternion)
      .add(snowCape.position)
      .add(rig.body.position)
  }

  const grip = paws[1].paw
  const other = paws[3].paw
  // 双手从披风开襟里伸出，避免袖口切进手掌。
  const occupied = Math.max(wash, sip, sleeping, hug, rig.dining || 0)
  if (snowCape.visible) {
    for (const palm of [grip, other]) {
      const hand = palm.position
      const rest = (1 - smoothstep(occupied, 0, 0.57)) * (1 - smoothstep(hand.y, 0.189, 0.258))
      hand.y = lerp(hand.y, 0.143 + 0.009 * stride, rest)
      hand.z = lerp(hand.z, 0.182, rest)
    }
  }
  const hold = 1 - smoothstep(occupied, 0, 0.48)
  foreleg.visible = !!rig.held || hug > 0
  if (rig.held) {
    const item = rig[rig.held]
    const bite = rig.held === 'candyApple' ? lick : 0
    grip.position.lerp(goal.set(-0.194, 0.224 + 0.016 * stride + 0.038 * raise, 0.196), hold)
    grip.position.lerp(goal.set(-0.158, 0.174, 0.256), bite)
    item.visible = hold > 0.015
    item.position.copy(grip.position)
    item.position.x -= 0.014 * (1 - bite)
    item.position.z += 0.006
    item.rotation.z = lerp(0.182 + 0.061 * stride - 0.075 * raise, -0.586, bite)
    item.rotation.y = 0.068
    item.scale.setScalar((rig.held === 'candyApple' ? 0.587 : 0.607) * hold)
  }
  if (rig.basket) {
    rig.basket.visible = hug > 0.08 && !!rig.carryBasket
    if (rig.basket.visible) {
      const amount = smoothstep(hug, 0.08, 0.74)
      const y = 0.166 + stride * 0.008
      grip.position.lerp(goal.set(-0.116, y, 0.207), amount)
      other.position.lerp(goal.set(0.116, y, 0.207), amount)
      rig.basket.scale.setScalar(amount)
      rig.basket.rotation.z = lag * 0.055
      rig.basket.position.set(0, y, 0.218)
    }
  }
  carrot.visible = hug > 0.08 && !rig.carryBasket
  if (carrot.visible) {
    const amount = smoothstep(hug, 0.08, 0.74)
    grip.position.lerp(goal.set(0.024, 0.214, 0.224), amount)
    other.position.lerp(goal.set(0.143, 0.25, 0.19), amount)
    carrot.position.set(0.085, 0.246 + 0.006 * stride, 0.185)
    carrot.scale.setScalar(amount)
    carrot.rotation.z = -0.47 + 0.043 * lag
  }
  if (rig.dining) {
    grip.position.lerp(goal.set(-0.115, 0.259, 0.282), rig.dining)
    other.position.lerp(goal.set(0.115, 0.259, 0.282), rig.dining)
  }
  alignLimbs(rig)
}

export function alignLimbs(rig) {
  const {paws} = rig
  for (let i = 0; i < 2; i++) {
    const side = sides[i]
    const arm = rig.arms[i],
      leg = rig.legs[i]
    arm.position.set(side * 0.092, 0.197, 0.038)
    connect(arm, paws[2 * i + 1].paw.position)
    leg.position
      .set(side * 0.065, 0.016, 0.007)
      .multiply(rig.spine.scale)
      .applyQuaternion(rig.spine.quaternion)
      .add(rig.spine.position)
    connect(leg, paws[2 * i].paw.position)
  }
}
