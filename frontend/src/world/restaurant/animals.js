import * as T from 'three'
import { group } from '../shapes.js'
import { sides } from '../lifeShapes.js'
import { updateFur, setCoatMotion } from '../fur.js'
import { styles, face, ears, torso, forelimb, foot, tail, fitDetail } from './guestCoat.js'
import { expression } from './expression.js'
import { wardrobe } from './guestWear.js'

const { sin, cos, PI, abs, max } = Math
const { smoothstep: s, lerp, clamp } = T.MathUtils
const axis = new T.Vector3(0, 1, 0)
const reach = new T.Vector3()
function arm(mesh, x, y, z) {
  reach.set(x, y, z).sub(mesh.position)
  // 掌心在臂长的 75% 左右。以肩为支点，捧碗时统一对准碗边。
  mesh.scale.y = clamp(reach.length() / 0.144, 0.78, 1.81)
  mesh.quaternion.setFromUnitVectors(axis, reach.normalize())
}

// 两耳各有独立的惯性。急停、转身和起跳用同一组阻尼，不启动第二个时钟。
function spring(frequency) {
  let angle = 0,
    speed = 0
  return (target, dt, still) => {
    if (still) {
      speed = 0
      return (angle = target)
    }
    const delta = angle - target,
      rate = speed + frequency * delta
    const decay = Math.exp(-frequency * dt)
    angle = target + (delta + rate * dt) * decay
    speed = (speed - frequency * rate * dt) * decay
    return angle
  }
}
export function animal(root, id) {
  const bear = id === 'bear',
    rabbit = id === 'rabbit',
    bird = id === 'penguin'
  const shape = styles[id]
  const body = group(root, 0, 0, 0)
  const head = group(body, 0, shape.height, 0.012)
  face(head, shape)
  const trunk = torso(body, shape)
  const tuft = tail(body, shape)
  const ear = bird ? [] : sides.map((side) => ears(head, shape, side))
  const arms = sides.map(() => forelimb(body, shape))
  const feet = sides.map((side) => foot(body, shape, side))
  const { eyes, lids, mouth, puff } = expression(head, shape)
  const { cap, bag, tails, nut } = wardrobe(body, head, shape)
  body.traverse((m) => {
    m.castShadow = false
  })
  updateFur(body, shape, false)
  fitDetail(body)
  const lip = new T.Vector3(),
    grip = new T.Vector3(),
    inverse = new T.Quaternion()
  const flex = [spring(rabbit ? 17 : 23), spring(rabbit ? 10 : 21)]
  const lag = spring(13)
  const seed = Math.random() * 9
  let blinkAt = 0,
    blinkStart = -1,
    peekAt = 0,
    peek = 0,
    last = 0,
    glance = 0
  function pose(t, options) {
    const {
      walk,
      sit,
      lift,
      happy,
      wave,
      waiting,
      dt,
      phase,
      still,
      u = 0,
      turn = 0,
      elapsed = 0,
      sip = 0,
      favorite = false,
      neighbor,
      bowl,
    } = options
    const time = still ? 0 : t + seed
    const breathe = still ? 0 : sin(time * (bear ? 2.08 : bird ? 3.3 : 2.82))
    const f = time * (rabbit ? 9.1 : bird ? 10.2 : 7.4)
    const step = still ? 0 : sin(f) * walk
    const hop = rabbit && !still ? (0.5 + 0.5 * sin(f * 1.5)) * walk : 0
    const bounce = rabbit ? 0.064 * hop : (bear ? 0.023 : 0.034) * abs(step)
    const wind = still ? 0 : sin(time * 2.19) * 0.043
    const sway = lag(still ? 0 : 0.12 * step + 0.083 * turn + wind, dt, still)
    const waitingMeal = phase === 'deliver'
    const sniff = waitingMeal ? s(u, 0.24, 0.58) * (1 - s(u, 0.78, 0.96)) : 0
    const taste = phase === 'eat' ? s(elapsed, 0.29, 1.1) * (1 - s(elapsed, 2.2, 2.8)) : 0
    const belly = phase === 'pay' ? s(elapsed, 0, 0.7) * (1 - s(elapsed, 3.6, 4.88)) : 0
    const skip = bird && favorite && waitingMeal && !still ? sin(PI * s(u, 0.59, 0.81)) : 0
    const flap =
      bird && !still
        ? (0.21 * walk + 0.57 * sniff + 0.39 * happy * (1 - lift)) *
          (0.76 + 0.24 * sin(time * 4)) *
          sin(time * 21)
        : 0
    const yaw = still ? 0 : turn
    setCoatMotion(body, sway, 0.11 * hop + 0.08 * skip + 0.054 * step)
    if (t < last) {
      blinkAt = peekAt = 0
    }
    if (!blinkAt || t > blinkAt) {
      blinkStart = blinkAt ? t : -1
      blinkAt = t + 1.91 + Math.random() * 3.71
    }
    if (t > peekAt) {
      peekAt = t + 1.23 + Math.random() * 2.55
      peek = (Math.random() - 0.5) * 0.68
    }
    last = t
    const lookAtFriend = neighbor != null && waiting && sin(time * 1.16) > 0.21
    const target = lookAtFriend ? clamp(neighbor, -0.63, 0.63) : peek
    glance = still ? 0 : lerp(glance, target, 1 - Math.exp(-dt * 4.1))
    const blink = still ? 0 : sin(PI * clamp((t - blinkStart) / 0.181, 0, 1))
    const joy = happy > 0.54 || sniff > (favorite ? 0.34 : 0.81) || belly > 0.46
    eyes.visible = !joy
    eyes.scale.y = 1 - 0.953 * blink
    lids.visible = joy
    puff.visible = taste > 0.31
    puff.scale.setScalar(1 + 0.13 * sin(time * 9))
    mouth.visible = bird || !puff.visible
    mouth.scale.x = 1 + 0.073 * happy - (bird ? 0.23 : 0.088) * taste
    mouth.scale.y = 1 - 0.068 * sip
    const tilt = still ? 0 : 0.056 * sin(time * 1.73) + 0.12 * glance
    body.rotation.set(
      0.073 * walk - 0.056 * sit - (bear ? 0.102 : 0.061) * belly + 0.044 * sniff,
      0,
      step * (bird ? 0.182 : bear ? 0.067 : 0.035)
    )
    body.position.y = bounce + skip * 0.067 - 0.036 * sit + 0.003 * breathe
    trunk.scale.set(1 + 0.012 * breathe, 1 + 0.023 * breathe, 1 + 0.015 * breathe)
    head.position.y = shape.height + 0.005 * breathe - 0.012 * sip + 0.006 * sniff
    head.rotation.set(
      0.08 * walk +
        0.047 * waiting +
        0.09 * lift -
        0.064 * sip +
        0.14 * taste +
        0.14 * sniff -
        0.102 * belly +
        0.025 * breathe,
      (glance + 0.11 * yaw) * (1 - lift) * (1 - sniff),
      tilt * (1 - lift) + 0.051 * step
    )
    tuft.rotation.set(0.15 * breathe - 0.32 * hop, 0.19 * step, wind)
    // 桌面相对座位高 .248，碗心在前 .345。以嘴部在座位坐标中的实际位置解出碗底，
    // 再将把手反变换到肩部坐标。不同身高、前倾和呼吸时仍捧着同一只碗。
    let hold = 0
    if (bowl) {
      const a = 0.43 * sip
      lip
        .set(0, bird ? 0 : -0.011, bird ? 0.028 : 0.004)
        .add(mouth.position)
        .applyQuaternion(head.quaternion)
        .add(head.position)
        .applyQuaternion(body.quaternion)
        .add(body.position)
      bowl.position.set(
        lip.x * lift,
        lift * max(0, lip.y - 0.248 - 0.09 * cos(a) + 0.102 * sin(a) - 0.039 + 0.035 * sip),
        lift * (lip.z - 0.345 + 0.102 * cos(a) + 0.09 * sin(a) + 0.027 - 0.024 * sip)
      )
      bowl.rotation.x = -a
      inverse.copy(body.quaternion).invert()
      grip.set(0, 0.044, -0.024).applyQuaternion(bowl.quaternion).add(bowl.position)
      grip.y += 0.248
      grip.z += 0.345
      grip.sub(body.position).applyQuaternion(inverse)
      hold = phase === 'eat' ? s(elapsed, 0.36, 1.48) * (1 - s(elapsed, 10.26, 11.85)) : 0
    }
    for (const [i, side] of sides.entries()) {
      if (ear[i]) {
        const twitch = still ? 0 : max(0, cos(time * (i ? 1.43 : 1.77) + i * 2)) ** 28 * sin(time * 28)
        const angle =
          (rabbit ? -0.28 : -0.063) * step +
          0.114 * yaw +
          wind +
          side * (0.12 * twitch + 0.06 * sniff + 0.057 * happy + 0.064 * sip)
        const follow = flex[i](angle, dt, still)
        ear[i].rotation.set(
          -0.17 * walk + 0.31 * hop + follow + 0.1 * taste,
          0.075 * step + side * 0.057 * twitch,
          rabbit ? (i ? -0.054 : 0.084) + follow - 0.14 * hop : side * -0.292 + follow * 0.54
        )
      }
      const a = arms[i]
      const y = shape.neck - 0.063
      a.position.set(side * (bird ? 0.149 : bear ? 0.151 : 0.133), y, 0.047)
      const greet = i === 1 ? wave : 0
      const preen = belly * (0.5 + 0.5 * sin(time * 4.6 + side))
      const spread = bird ? 0.005 + 0.035 * walk + 0.026 * happy : 0
      const x = bird ? 0.205 + spread : bear ? 0.109 : 0.064
      const armY = bird ? 0.139 : y - 0.021
      const armZ = bird ? 0.065 : bear ? 0.185 : 0.158
      const restX = x + side * 0.017 * step - 0.033 * preen
      const restY =
        armY + (!bird ? 0.015 * waiting : 0.013 * step) + 0.009 * breathe - 0.056 * preen + flap * 0.115
      const restZ = armZ - side * 0.034 * step + 0.025 * preen
      const waveX = bird ? 0.259 : 0.217
      const waveY = bird ? 0.348 : 0.36
      arm(
        a,
        lerp(side * lerp(restX, waveX, greet), grip.x + side * (bear ? 0.149 : 0.134), hold),
        lerp(lerp(restY, waveY + 0.023 * sin(time * 16), greet), grip.y, hold),
        lerp(lerp(restZ, 0.142, greet), grip.z, hold)
      )
      const paw = feet[i]
      // 支撑脚落地，摆动脚向前跨。入座时把掌心移至凳缘前方，脚背与凳面留出间距。
      const toe = still ? 0 : sin(time * 4 + side)
      const planted = rabbit ? 0 : bounce + side * shape.stance * body.rotation.z
      paw.position.set(
        side * shape.stance,
        shape.foot[1] + max(0, side * step) * 0.042 - planted + sit * (0.02 + 0.009 * toe),
        0.054 + 0.136 * sit - (still ? 0 : 0.069 * side * cos(f) * walk)
      )
      paw.rotation.x = 0.29 * sit - 0.15 * step + 0.13 * waiting * toe
      paw.rotation.y = side * (bird ? 0.32 : 0.105)
    }
    if (tails) tails.rotation.set(-0.054 - 0.29 * walk + 0.23 * sway, wind, 0.52 * sway)
    if (nut) nut.rotation.set(-0.044 - 0.23 * walk + 0.15 * sway, 0, sway - 0.104 * step)
    if (cap) cap.rotation.set(0.126 + wind * 0.35, 0.031, -0.335 + sway * 0.22)
    if (bag) bag.rotation.set(-0.115 + 0.067 * step, 0.55 - sway * 0.28, 0.127 + sway * 0.52)
  }
  return { body, pose }
}
