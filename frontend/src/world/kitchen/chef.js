import * as T from 'three'
import { makeKitten } from '../companion.js'
import { createCatMotion, leapPose } from '../catMotion.js'
import { poseWardrobe } from '../wardrobe.js'
import { disposeFur } from '../fur.js'
import { catShadow } from '../catShadow.js'
import { group, partGroup, place } from '../shapes.js'
import { normalizeCatLook } from '../../life/catLooks.js'
import { dressChef } from './chefWear.js'
import { createPot, makeCup, soups } from './simmer.js'
import { prep, woodenSpoon } from './prep.js'

const { sin, cos, PI, max } = Math
const { smoothstep: step, lerp } = T.MathUtils
const band = (t, a, b, c, d) => step(t, a, b) * (1 - step(t, c, d))
const up = new T.Vector3(0, 1, 0)

// 取样时只读取服务端时间轴。中途重新进厨房时，即使没有播放前面的动作也能对位。
function pose(t, eating, time) {
  const rinsing = band(t, 2.01, 3.14, 5.5, 6.54)
  const fetch = step(t, 0.58, 2.99),
    wash = step(t, 5.87, 7.2)
  const pour = step(t, 11.81, 13.52),
    move = step(t, 25.9, 27.77)
  const stir = band(t, 14.57, 15.64, 22.76, 23.52),
    taste = band(t, 22.91, 24.17, 25.21, 26.24)
  const cut = band(t, 7.14, 7.65, 11.09, 11.71)
  const beat = cos(((t - 7.82) * PI * 2) / 0.534) * cut
  const warm = band(t, 16.02, 16.47, 19.77, 20.43)
  const pickup = step(t, 29.1, 30.28)
  const cross = eating ? 1.503 * step(time, 0.013, 0.931) + 1.202 * step(time, 1.512, 2.621) : 0
  const approach = eating ? step(time, 0.842, 1.583) : 0
  const seat = eating ? step(time, 2.34, 2.85) : 0
  const sip = eating ? band(time, 3.39, 4.39, 6.37, 7.23) : 0
  const enjoy = eating ? step(time, 4.07, 4.62) : 0
  const wobble = stir * sin(t * 3.26)
  const x =
    -1.704 +
    0.383 * fetch +
    0.861 * wash +
    0.565 * pour +
    1.17 * move +
    0.019 * wobble -
    0.053 * stir -
    0.123 * rinsing -
    cross
  const yaw =
    -0.56 * step(t, 0, 0.64) +
    0.49 * fetch +
    0.21 * wash +
    0.53 * pour -
    0.78 * move +
    0.043 * wobble -
    0.116 * stir +
    0.294 * rinsing -
    1.41 * (band(time, 0.014, 0.27, 0.608, 0.925) + band(time, 1.472, 1.716, 2.171, 2.56)) * Number(eating)
  const smile = max(warm, taste, band(t, 1.39, 1.66, 1.99, 2.45), enjoy, pickup * (1 - approach))
  const lift = { load: 0, stretch: 0, jump: 0 }
  if (!eating) leapPose(lift, t, 30.62, 0.484, 0.117)
  else leapPose(lift, time, 0.872, 0.699, 0.159)
  const floor = 0.33 - 0.33 * approach + 0.265 * seat
  const jump = lift.jump + (eating ? 0.164 * band(time, 2.21, 2.52, 2.53, 2.87) : 0)
  return {
    x,
    z: 0.14 + 1.19 * approach,
    y: floor + jump,
    yaw,
    smile,
    jump,
    load: lift.load,
    air: lift.stretch,
    speed:
      1.27 *
      max(
        band(t, 1.7, 1.95, 2.68, 3.14),
        band(t, 5.89, 6.12, 6.91, 7.26),
        band(t, 11.94, 12.19, 13.22, 13.61),
        band(t, 25.96, 26.17, 27.42, 27.79),
        eating ? band(time, 0.06, 0.14, 2.29, 2.68) : 0,
      ),
    gaze: yaw - 0.308 * rinsing - 0.263 * stir - 0.357 * taste - 0.22 * move * (1 - pickup),
    curious: 0.68 * warm + 0.181 * wobble + 0.32 * enjoy + 0.593 * pickup * (1 - approach),
    pitch: 0.045 + 0.095 * beat + 0.108 * cut + 0.067 * stir - 0.213 * warm - 0.131 * pickup + 0.31 * sip,
    beat,
    stir,
    taste,
    seat,
    drink: sip,
    wobble,
    pickup,
    approach,
    busy: true,
  }
}

export function createChef(scene, look) {
  const root = group(scene, 0, 0, 0)
  const anchor = partGroup(root, 'chef')
  const cat = makeKitten(look)
  anchor.add(cat)
  cat.scale.setScalar(1.5)
  cat.userData.rig.head.castShadow = cat.userData.rig.body.castShadow = true
  const motion = createCatMotion(cat)
  const rig = cat.userData.rig
  const { hat, dress, mitts } = dressChef(cat, normalizeCatLook(look))
  const shade = catShadow(root, 1.5)
  const pot = createPot(root)
  const cup = makeCup(root)
  const prepare = prep(root)
  const spoon = woodenSpoon(root)
  const glaze = new T.MeshStandardMaterial({ color: 0xff991c, roughness: 0.17 })
  const ladle = place(spoon, new T.Mesh(new T.SphereGeometry(1, 18, 10), glaze), 0, 0, 0.026)
  ladle.scale.set(0.048, 0.055, 0.013)
  const ribbon = place(
    root,
    new T.Mesh(new T.CylinderGeometry(0.014, 0.01, 1, 10), glaze),
    1.495,
    0.804,
    0.638,
  )
  ribbon.userData.part = 'serve'
  const tip = new T.Vector3(),
    handle = new T.Vector3(),
    point = new T.Vector3()
  const mouth = new T.Vector3()
  const local = new T.Matrix4()
  // 只在动作留白处偶发一小段歪头或轻晃。工位、投料与计时完全独立。
  let nextGlance = 0,
    glanceUntil = 0
  function grip(side, x, y, z, weight = 1) {
    if (weight <= 0) return
    const hand = rig.paws[side === -1 ? 1 : 3].paw
    point.set(x, y, z).applyMatrix4(local)
    hand.position.lerp(point, weight)
  }
  function stir(t, d) {
    const gripAmount = band(t, 14.74, 15.48, 27.94, 28.92)
    spoon.visible = gripAmount > 0
    ribbon.visible = false
    if (!spoon.visible) return
    const a = (t - 15) * 3.26,
      taste = d.taste
    const plate = step(t, 26.18, 27.67)
    ladle.visible = band(t, 23.12, 23.45, 24.16, 24.61) + band(t, 26.22, 26.52, 27.75, 28.27) > 0.04
    tip.set(0.721 + 0.069 * cos(a) * d.stir, 0.882 + 0.011 * sin(a) * d.stir, 0.507 + 0.105 * sin(a) * d.stir)
    handle.set(
      0.284 + 0.041 * cos(a) * d.stir,
      1.108 + 0.014 * cos(a) * d.stir,
      0.495 + 0.039 * sin(a) * d.stir,
    )
    tip.lerp(point.set(mouth.x + 0.057, mouth.y - 0.057, mouth.z + 0.074), taste)
    handle.lerp(point.set(0.235, 0.778, 0.591), taste)
    tip.lerp(point.set(1.49, 0.88, 0.639), plate)
    handle.lerp(point.set(1.082, 0.978, 0.48), plate)
    tip.y += 0.153 * sin(taste * PI) + 0.237 * sin(plate * PI)
    handle.y += 0.091 * sin(plate * PI)
    // 木勺沿握把和勺头的连线转动。双手同取这根轴上的两个点，切换姿态也不会脱手。
    spoon.position.copy(tip)
    point.subVectors(handle, tip)
    spoon.quaternion.setFromUnitVectors(up, point.normalize())
    spoon.scale.set(gripAmount, gripAmount * rig.spine.scale.y, gripAmount)
    const stream = band(t, 27.58, 27.75, 28.2, 28.43)
    ribbon.visible = stream > 0
    const width = stream * (d.thick ? 1.47 : 1)
    ribbon.scale.set(width, 0.138 - 0.068 * step(t, 27.6, 28.47), width)
    ribbon.position.y = tip.y - 0.5 * ribbon.scale.y - 0.015
    for (const side of [-1, 1]) {
      const dist = lerp((side < 0 ? 0.449 : 0.363) * rig.spine.scale.y, side < 0 ? 0.33 : 0.246, taste)
      handle
        .set(0.035 * side, dist, -0.037 * side)
        .applyQuaternion(spoon.quaternion)
        .add(tip)
      grip(side, handle.x, handle.y, handle.z, gripAmount)
    }
  }
  function dinner(env, t, d, eating) {
    const { bowl } = cup
    const setDown = eating ? step(env.elapsed, 6.47, 7.32) : 0
    const sip = d.drink
    const lift = d.pickup * (1 - d.approach)
    const gripAmount = d.pickup * (1 - setDown)
    const level = step(t, 27.59, 28.48) * (eating ? 1 - step(env.elapsed, 4.08, 6.33) : 1)
    bowl.position.set(1.5, 0.688, 0.63)
    const carryX = d.x + 0.033 + 0.363 * sin(d.yaw) * Number(eating),
      carryY = d.y + 0.403 + 0.11 * lift
    if (eating || lift > 0) {
      bowl.position.lerp(
        point.set(carryX, carryY, d.z + 0.432 + 0.29 * (cos(d.yaw) - 1) * Number(eating)),
        d.pickup,
      )
      if (eating) {
        bowl.position.x -= 0.033 * d.seat
        bowl.position.y -= 0.111 * d.seat
        bowl.position.lerp(
          point.set(mouth.x, mouth.y - 0.148 + 0.013 * sin(env.elapsed * 11), mouth.z + 0.136),
          sip,
        )
        bowl.position.lerp(point.set(-1.43, 0.517, 1.748), setDown)
      }
    }
    bowl.rotation.y = d.yaw * Number(eating)
    bowl.rotation.x = -sip * (0.22 + 0.086 * sin(env.elapsed * 11))
    bowl.rotation.z = 0.058 * d.pickup * (1 - d.approach) * sin(env.time * 3)
    cup.recipe(env.recipe)
    cup.fill(level, env.time, env.quality, step(t, 28.21, 28.99))
    for (const side of [-1, 1]) {
      handle
        .set(side * 0.164, 0.066, -0.04)
        .applyEuler(bowl.rotation)
        .add(bowl.position)
      grip(side, handle.x, handle.y, handle.z, gripAmount)
      if (eating) grip(side, -1.43 + 0.12 * side, 0.475 + 0.039 * sin(env.time * 6), 1.611, setDown)
    }
  }
  return {
    pet() {
      motion.react('pet')
    },
    tick(env) {
      const { phase, time, elapsed, dt, still, recipe, serving } = env
      // 出餐后小猫在露台，清空上一次做菜的道具并停止更新室内骨骼。
      if (serving) {
        if (anchor.visible) {
          anchor.visible = shade.visible = cup.bowl.visible = spoon.visible = ribbon.visible = false
          prepare(-1, grip, recipe)
          pot(env, -1)
        }
        return
      }
      anchor.visible = cup.bowl.visible = true
      const eating = phase === 'eating'
      const t = phase === 'idle' ? -1 : phase === 'cooking' ? elapsed : 33
      const d = pose(t, eating, elapsed)
      d.thick = recipe === 'pumpkinSoup'
      const sway = d.thick
        ? sin(t * 9.2) * (band(t, 1.03, 1.57, 2.61, 3.15) + band(t, 5.93, 6.19, 6.87, 7.18))
        : 0
      d.x += 0.025 * sway
      d.y -= 0.014 * sway ** 2
      glaze.color.setHex((soups[recipe] || soups.carrotSoup).broth)
      if (!still && time > nextGlance && (phase === 'idle' || phase === 'ready' || (t > 15.7 && t < 21.6))) {
        nextGlance = time + 5 + Math.random() * 4
        if (Math.random() < 0.67) glanceUntil = time + 1.3
      }
      if (!still && time < glanceUntil) {
        const amount = band(glanceUntil - time, 0, 0.44, 1, 1.3)
        d.curious += amount * 0.25
        d.gaze += amount * 0.11
      }
      if (phase === 'ready') d.smile = step(sin(time * 1.41), -0.95, -0.57)
      if (phase === 'idle') d.smile = step(sin(time * 0.94), 0.84, 0.98)
      if (still) d.speed = 0
      anchor.position.set(d.x, d.y, d.z)
      shade.position.set(d.x, d.y - d.jump, d.z)
      shade.rotation.y = d.yaw
      shade.visible = d.jump < 0.12
      motion.tick(dt, still, d)
      rig.tail.position.x = -0.109
      rig.tail.rotation.z -= 0.161 * d.stir
      rig.tail.rotation.z += 0.147 * sin(3 * time - 0.44) * d.stir + 0.087 * sin(time * 7) * d.pickup
      rig.spine.rotation.z -= 0.055 * d.wobble + 0.116 * sway
      rig.spine.position.y += 0.008 * d.beat - 0.026 * d.seat
      for (const ear of rig.ears) ear.rotation.z += 0.102 * d.beat
      hat.rotation.z = 0.096 + 0.028 * sin(time * 2.13) + 0.061 * d.beat
      dress.rotation.z = -0.018 * d.wobble
      rig.spine.updateWorldMatrix(true, false)
      local.copy(rig.spine.matrixWorld).invert()
      rig.mouth.getWorldPosition(mouth)
      pot(env, t)
      prepare(t, grip, recipe, sway)
      stir(t, d)
      dinner(env, t, d, eating)
      for (const mitt of mitts) mitt.visible = t >= 12 && t < 14.78
      const lick = eating ? band(elapsed, 6.64, 6.92, 7.23, 7.53) : band(t, 24.13, 24.37, 24.71, 25.04)
      poseWardrobe(rig, 0, 0, 0, { tongue: lick })
    },
    dispose() {
      disposeFur(cat)
      const resources = new Set()
      root.traverse((node) => {
        if (node.isInstancedMesh) resources.add(node)
        if (node.geometry) resources.add(node.geometry)
        if (node.material) resources.add(node.material)
        if (node.material?.map) resources.add(node.material.map)
      })
      for (const resource of resources) resource.dispose()
      root.removeFromParent()
    },
  }
}
