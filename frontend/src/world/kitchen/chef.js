import * as T from 'three'
import { petTouch } from '../pet.js'
import { makeKitten } from '../companion.js'
import { createCatMotion, leapPose } from '../catMotion.js'
import { poseWardrobe } from '../wardrobe.js'
import { disposeFur } from '../fur.js'
import { catShadow } from '../catShadow.js'
import { group, partGroup, place } from '../shapes.js'
import { normalizeCatLook } from '../../life/catLooks.js'
import { dressChef } from './chefWear.js'
import { createPot, makeCup, soups } from './simmer.js'
import { condimentTray } from './garnish.js'
import { prep, woodenSpoon } from './prep.js'

const { sin, cos, PI, max } = Math
const { smoothstep: step, lerp } = T.MathUtils
const band = (t, a, b, c, d) => step(t, a, b) * (1 - step(t, c, d))
const up = new T.Vector3(0, 1, 0)

// 取样时只读取服务端时间轴。中途重新进厨房时，即使没有播放前面的动作也能对位。
function pose(t, eating, time) {
  const rinsing = band(t, 2.01, 3.14, 5.5, 6.54)
  const fetch = step(t, 2.08, 3.22),
    wash = step(t, 5.87, 7.2)
  const pour = step(t, 11.81, 13.52),
    move = step(t, 25.9, 27.77)
  const stir = band(t, 14.57, 15.64, 22.76, 23.52),
    taste = band(t, 22.91, 24.17, 25.21, 26.24)
  const cut = band(t, 7.14, 7.65, 11.09, 11.71)
  const beat = cos(((t - 7.82) * PI * 2) / 0.58) * cut
  const warm = band(t, 16.02, 16.47, 19.77, 20.43)
  const pickup = step(t, 30.42, 31.18)
  const cross = eating ? 1.503 * step(time, 0.013, 0.931) + 1.202 * step(time, 1.512, 2.621) : 0
  const approach = eating ? step(time, 0.842, 1.583) : 0
  const seat = eating ? step(time, 2.34, 2.85) : 0
  const sip = eating ? band(time, 3.39, 4.39, 6.37, 7.23) : 0
  const enjoy = eating ? step(time, 4.07, 4.62) : 0
  const wobble = stir * sin(t * 3.26)
  const x =
    -1.704 +
    1.736 * (1 - step(t, 0.04, 1.65)) +
    0.383 * fetch +
    0.861 * wash +
    0.565 * step(t, 12.32, 13.94) +
    1.17 * move +
    0.019 * wobble -
    0.053 * stir -
    0.123 * rinsing -
    cross
  const yaw =
    0.32 -
    0.88 * step(t, 0, 0.48) +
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
        band(t, 0, 0.24, 1.42, 1.68),
        band(t, 2.12, 2.38, 2.92, 3.24),
        band(t, 5.89, 6.12, 6.91, 7.26),
        band(t, 11.94, 12.19, 13.22, 13.61),
        band(t, 25.96, 26.17, 27.42, 27.79),
        eating ? band(time, 0.06, 0.14, 2.29, 2.68) : 0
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
  // 靠近镜头的上臂要保持蓬松，手掌仍由同一套骨骼和握点驱动。
  for (const [i, arm] of rig.arms.entries()) {
    arm.scale.set(1.18, 1, 1.18)
    rig.paws[2 * i + 1].paw.name = 'cook:paw:' + i
  }
  const { hat, dress, mitts } = dressChef(cat, normalizeCatLook(look))
  const shade = catShadow(root, 1.5)
  const pot = createPot(root)
  const cup = makeCup(root)
  const prepare = prep(root)
  const season = condimentTray(root)
  const spoon = woodenSpoon(root)
  spoon.name = 'cook:spoon'
  hat.name = 'cook:toque'
  let lean = 0,
    clothLag = 0,
    earLag = 0,
    turn = 0,
    fluidX = 0,
    fluidZ = 0,
    cycle = 0,
    direction = 1
  const glaze = new T.MeshStandardMaterial({ color: 0xff991c, roughness: 0.17 })
  const ladle = place(spoon, new T.Mesh(new T.SphereGeometry(1, 18, 10), glaze), 0, 0, 0.026)
  ladle.scale.set(0.048, 0.055, 0.013)
  const ribbon = place(
    root,
    new T.Mesh(new T.CylinderGeometry(0.014, 0.01, 1, 10), glaze),
    1.495,
    0.804,
    0.638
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
  function stir(t, d, env) {
    const { work, dt, still } = env
    const scoop = work.ladle
    const input = work.spoon
    const waiting = 1 - step(t, 0, 0.38)
    const gripAmount = waiting + band(t, 14.74, 15.48, 27.94, 28.92)
    spoon.visible = gripAmount > 0
    ribbon.visible = false
    if (!spoon.visible) return
    // 接管时间内任务时钟会短暂停留。松开木勺后，从手掌实际所在的角度、方向续搅。
    if (waiting || t < 15 || t >= 23.6) {
      cycle = waiting ? env.time * 1.73 : (t - 15) * 3.26
      direction = 1
    } else if (input.weight > 0.995) {
      if (Math.hypot(input.x, input.z) > 0.022) cycle = Math.atan2(input.z, input.x)
      if (Math.abs(work.flow) > 0.22) direction = Math.sign(work.flow)
    } else if (!still) cycle += direction * 3.26 * dt
    const a = cycle,
      taste = d.taste
    // 手动舀起一半松手，自动动作从最后的勺位接下去，不回锅再舀一次。
    const plate = max(step(t, 26.51, 27.66), t >= 26 ? scoop.travel : 0)
    const stirAmount = input.weight
    const response = still ? 1 : 1 - Math.exp(-dt * (d.thick ? 21 : env.recipe === 'tomatoSoup' ? 29 : 38))
    fluidX = stirAmount ? lerp(fluidX, input.x, response) : work.tip.x - 0.72
    fluidZ = stirAmount ? lerp(fluidZ, input.z, response) : work.tip.z - 0.51
    const x = lerp(0.09 * cos(a) * d.stir, fluidX, stirAmount)
    const z = lerp(0.108 * sin(a) * d.stir, fluidZ, stirAmount)
    const edge = step(Math.hypot(x, z), 0.092, 0.16)
    tip.set(0.72 + x, 0.91 + 0.016 * edge + 0.006 * sin(a) * d.stir * (1 - stirAmount), 0.51 + z)
    // 靠近锅的左沿时稍微抬腕，让勺柄越过锅边。向远端伸手时手掌留在胸前。
    const lift = step(-x, 0.028, 0.153)
    handle.set(
      0.261 + 0.49 * x + 0.04 * lift,
      1.063 + 0.109 * z + 0.081 * lift + 0.029 * edge,
      0.486 + 0.69 * z
    )
    tip.lerp(point.set(mouth.x + 0.057, mouth.y - 0.057, mouth.z + 0.074), taste)
    handle.lerp(point.set(0.235, 0.778, 0.591), taste)
    tip.lerp(point.set(1.49, 0.947, 0.631), plate)
    handle.lerp(point.set(1.082, 1.022, 0.48), plate)
    tip.y += 0.153 * sin(taste * PI) + 0.212 * sin(plate * PI)
    handle.y += 0.132 * sin(plate * PI)
    if (scoop.weight) {
      tip.lerp(point.set(scoop.x, scoop.y, scoop.z), scoop.weight)
      handle.lerp(point.set(scoop.x - 0.396, scoop.y + 0.189, scoop.z - 0.048), scoop.weight)
    }
    work.tip.copy(tip)
    work.handle.copy(handle)
    const tipped = lerp(max(step(t, 27.58, 28.1), scoop.tilt), scoop.tilt, scoop.weight)
    ladle.visible =
      band(t, 23.12, 23.45, 24.16, 24.61) > 0.04 ||
      (t > 26 && t < 28.24 && tipped < 0.86 && scoop.level < 0.85)
    // 木勺沿握把和勺头的连线转动。双手同取这根轴上的两个点，切换姿态也不会脱手。
    spoon.position.copy(tip)
    point.subVectors(handle, tip)
    spoon.quaternion.setFromUnitVectors(up, point.normalize())
    const scoopAngle = band(t, 22.82, 23.42, 24.14, 24.74) + band(t, 25.81, 26.24, 28.24, 28.79)
    spoon.rotateY(-0.49 - 0.79 * scoopAngle + tipped * 1.47)
    spoon.scale.set(gripAmount, gripAmount * rig.spine.scale.y, gripAmount)
    const stream = lerp(
      band(t, 27.58, 27.75, 28.2, 28.43) * (1 - scoop.level),
      step(scoop.tilt, 0.22, 0.6) * (1 - step(scoop.level, 0.78, 1)),
      scoop.weight
    )
    ribbon.visible = stream > 0.01
    const width = stream * (d.thick ? 1.47 : 1)
    const bottom = 0.725 + 0.075 * Math.max(scoop.level, step(t, 27.59, 28.48))
    ribbon.scale.set(width, max(0.01, tip.y - bottom), width)
    ribbon.position.set(tip.x, tip.y - 0.5 * ribbon.scale.y - 0.016, tip.z)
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
    const level =
      max(env.work.ladle.level, step(t, 27.59, 28.48) * (1 - env.work.ladle.weight)) *
      (eating ? 1 - step(env.elapsed, 4.08, 6.33) : 1)
    bowl.position.set(1.5, 0.688, 0.63 - 0.16 * (1 - step(t, 0, 1.65)))
    const carryX = d.x + 0.033 + 0.363 * sin(d.yaw) * Number(eating),
      carryY = d.y + 0.403 + 0.11 * lift
    if (eating || lift > 0) {
      bowl.position.lerp(
        point.set(carryX, carryY, d.z + 0.432 + 0.29 * (cos(d.yaw) - 1) * Number(eating)),
        d.pickup
      )
      if (eating) {
        bowl.position.x -= 0.033 * d.seat
        bowl.position.y -= 0.111 * d.seat
        bowl.position.lerp(
          point.set(mouth.x, mouth.y - 0.148 + 0.013 * sin(env.elapsed * 11), mouth.z + 0.136),
          sip
        )
        bowl.position.lerp(point.set(-1.43, 0.517, 1.748), setDown)
      }
    }
    bowl.rotation.y = d.yaw * Number(eating)
    bowl.rotation.x = -sip * (0.22 + 0.086 * sin(env.elapsed * 11))
    bowl.rotation.z = 0.058 * d.pickup * (1 - d.approach) * sin(env.time * 3)
    cup.recipe(env.recipe)
    cup.fill(level, env.time, env.quality, step(t, 28.21, 28.99), eating ? env.dinnerDecor : env.work.garnish)
    for (const side of [-1, 1]) {
      handle
        .set(side * 0.164, 0.066, -0.04)
        .applyEuler(bowl.rotation)
        .add(bowl.position)
      grip(side, handle.x, handle.y, handle.z, gripAmount)
      if (eating) grip(side, -1.43 + 0.12 * side, 0.475 + 0.039 * sin(env.time * 6), 1.611, setDown)
    }
  }
  let hatRoll = 0.185,
    angle = hatRoll,
    before = hatRoll,
    holding = false,
    proud = 0
  function adjust(dx, end) {
    if (end) {
      holding = false
      if (dx === null && Math.abs(angle) < 0.083 && Math.abs(angle - before) > 0.045) {
        hatRoll = 0
        proud = 1.55
        motion.react('pet')
      } else if (dx !== null) angle = before
      else hatRoll = angle
      return
    }
    if (!holding) {
      holding = true
      before = hatRoll
    }
    angle = T.MathUtils.clamp(before - 0.43 * dx, -0.33, 0.33)
  }
  return {
    petTool(view, point, contact, tap) {
      if (contact?.part === 'chef') return petTouch(view, point, contact, motion.react, adjust, tap)
    },
    frameFace(frame) {
      rig.head.getWorldPosition(point)
      Object.assign(frame, { x: point.x, y: point.y + 0.025, z: point.z + 0.09 })
    },
    pet() {
      motion.react('pet')
    },
    tick(env) {
      const { phase, time, elapsed, dt, still, recipe, serving } = env
      // 出餐后小猫在露台，清空上一次做菜的道具并停止更新室内骨骼。
      if (serving) {
        if (anchor.visible) {
          anchor.visible = shade.visible = cup.bowl.visible = spoon.visible = ribbon.visible = false
          season(-1, env.work)
          prepare(-1, grip, recipe, 0, env)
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
      if (t < 0.42) {
        const ready = 1 - step(t, 0, 0.42)
        d.stir = ready * 0.45
        d.gaze -= ready * 0.215
        d.curious += ready * 0.54
        d.pitch -= 0.104 * ready
        d.wobble += ready * 0.28 * sin(time * 1.73)
      }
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
      if (phase === 'idle') d.smile = step(sin(time * 0.94), -0.81, -0.38)
      const w = env.work
      const input = w.spoon.weight
      const leanTo = input * w.spoon.x * 5
      const lag = still ? 1 : 1 - Math.exp(-dt * 9.1)
      lean = lerp(lean, leanTo, lag)
      clothLag = lerp(clothLag, lean, lag * 0.48)
      earLag = lerp(earLag, lean, lag * 0.72)
      turn = lerp(turn, w.flow, lag * 0.63)
      d.x += 0.095 * lean
      d.z += 0.063 * input * w.spoon.z - 0.073 * band(t, 6.85, 7.55, 11.55, 12.26)
      d.yaw += 0.14 * lean
      d.wobble = lerp(d.wobble, lean, input)
      d.gaze += input * (0.25 + 0.23 * lean)
      d.pitch += 0.103 * input + 0.088 * w.blade.weight
      d.beat = lerp(d.beat, w.blade.impact, w.blade.weight)
      const thanks = band(w.smile, 0, 0.44, 0.92, 1.23)
      d.smile = max(d.smile, thanks, input * step(Math.abs(turn), 0.7, 1.32))
      d.gaze = lerp(d.gaze, env.camera?.rotation.y || 0, 0.46 * thanks)
      d.pitch -= 0.21 * thanks
      d.curious += 0.29 * thanks
      if (t >= 12 && t < 14.9 && w.pour.travel > 0) {
        const carried = step(t, 12.4, 13.51)
        const travel = max(carried, w.pour.travel)
        const progress = (travel - carried) * (1 - step(t, 14.16, 14.9))
        d.x += 0.43 * progress
        d.yaw += 0.52 * progress
        d.gaze += 0.33 * progress
        d.y += 0.034 * progress
        d.speed = max(d.speed, progress * (1 - travel) * 4)
      }
      if (t >= 26 && t < 28.5 && w.ladle.travel > 0) {
        const ahead = Math.max(0, w.ladle.travel - step(t, 25.9, 27.77))
        d.x += 1.17 * ahead
        d.yaw -= 0.78 * ahead
        d.gaze -= 0.93 * ahead
        d.speed *= 1 - w.ladle.weight
      }
      if (!holding) angle = lerp(angle, hatRoll, lag)
      d.gaze += 0.33 * (angle - hatRoll)
      if (proud > 0) {
        proud = max(0, proud - dt)
        d.smile = max(d.smile, step(proud, 0, 0.31))
        d.curious += 0.34 * sin(proud * 2)
      }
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
      hat.rotation.z = angle + 0.028 * sin(time * 2.13) + 0.061 * d.beat + 0.15 * (lean - clothLag)
      rig.tail.rotation.z += 0.32 * clothLag
      for (const ear of rig.ears) ear.rotation.z += 0.18 * (lean - earLag)
      dress.rotation.z = -0.018 * d.wobble - 0.069 * clothLag
      rig.spine.updateWorldMatrix(true, false)
      local.copy(rig.spine.matrixWorld).invert()
      rig.mouth.getWorldPosition(mouth)
      stir(t, d, env)
      pot(env, t)
      prepare(t, grip, recipe, sway, env)
      dinner(env, t, d, eating)
      season(t, env.work)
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
