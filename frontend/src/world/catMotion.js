import { MathUtils } from 'three'
import { poseWardrobe } from './wardrobe.js'
import { setCoatMotion } from './fur.js'

const { lerp, clamp, smoothstep, smootherstep } = MathUtils
const { sin, cos, exp, max, min } = Math
const angle = (v) => Math.atan2(sin(v), cos(v))
const interval = (t, a, b, c, d) => smootherstep(t, a, b) * (1 - smootherstep(t, c, d))
const durations = {
  curious: 2.24,
  stretch: 4.05,
  wash: 4.95,
  lick: 3.36,
  nap: 8.8,
  sleep: 12.7,
  gift: 1.74,
  welcome: 3.4,
  harvest: 5.6,
}
const idle = ['curious', 'stretch', 'wash']
const behavior = Object.keys(durations)

// 起跳时先屈膝蓄力，离地后做抛物运动。落地的压缩、回弹共用落地时刻。
export function leapPose(pose, t, start, flight, height) {
  const end = start + flight
  if (t < start - 0.172 || t > end + 0.342) return
  const phase = clamp((t - start) / flight, 0, 1)
  const air = 4 * phase * (1 - phase)
  pose.jump += height * air
  pose.load +=
    0.87 * interval(t, start - 0.172, start - 0.047, start - 0.04, start + 0.032) +
    interval(t, end - 0.026, end + 0.064, end + 0.082, end + 0.218) -
    0.223 * interval(t, end + 0.1, end + 0.218, end + 0.226, end + 0.342)
  pose.stretch += air * (1 - phase) * 1.37
}

// 眼、耳和头部各有自己的间隔。所有计时都在场景时钟上推进，离开场景时自动冻结。
function expression() {
  let untilBlink = 1.45 + Math.random() * 2.2
  let pair = false
  const earIn = [1.02 + Math.random() * 3, 3.13 + Math.random() * 3]
  const ears = [0, 0]
  let untilGlance = 1.9,
    yaw = 0,
    tilt = 0
  return {
    ears,
    blink: 0,
    yaw: 0,
    tilt: 0,
    tick(dt, quiet) {
      if ((untilBlink -= dt) < -0.177) {
        pair = !pair && Math.random() < 0.167
        untilBlink = pair ? 0.094 : 2.51 + Math.random() * 3.394
      }
      this.blink = interval(-untilBlink, 0, 0.069, 0.094, 0.177)
      if ((untilGlance -= dt) < 0) {
        untilGlance = 1.55 + Math.random() * 2.6
        yaw = (Math.random() - 0.5) * 0.526
        tilt = Math.random() < 0.44 ? (Math.random() > 0.5 ? 1 : -1) * (0.14 + Math.random() * 0.152) : 0
      }
      this.yaw = lerp(this.yaw, yaw * (1 - quiet), 1 - exp(-dt * 5.22))
      this.tilt = lerp(this.tilt, tilt * (1 - quiet), 1 - exp(-dt * 3.27))
      for (let i = 0; i < 2; i++) {
        if ((earIn[i] -= dt) < -0.35) earIn[i] = 3.72 + Math.random() * 7.33
        const t = max(0, -earIn[i])
        ears[i] = 0.391 * sin(t * 33) * exp(-t * 8.7) * (1 - 0.7 * quiet)
      }
    },
  }
}

// 从动作和行进轨迹合成一套姿态。外景和屋内的猫共用骨架，穿戴物最后再跟随爪尖。
export function createCatMotion(cat, inside = false) {
  const rig = cat.userData.rig
  const { spine, head, body, paws, tail, eyes, ears } = rig
  const expressionState = expression()
  const lift = { jump: 0, load: 0, stretch: 0 }
  const pose = { jump: 0, rest: 0, yaw: inside ? 0.44 : 0, joy: 0, step: 0 }
  const options = {
    speed: 0,
    turn: 0,
    lag: 0,
    breath: 0,
    lick: 0,
    wash: 0,
    yawn: 0,
    tongue: 0,
    carrot: 0,
    sip: 0,
  }
  const mix = Object.fromEntries(behavior.map((id) => [id, 0]))
  let action = '',
    age = 0,
    wait = 3.6,
    idleIndex = 0,
    touchZone = 'head',
    touchSide = 1,
    brushDown = 0,
    stroke = 10,
    finger = 0,
    nuzzle = 0,
    rubbing = 0,
    pet = 0,
    rub = 0
  let velocity = 0,
    phase = 0,
    pace = 0,
    turn = 0,
    neck = 0,
    attention = 0,
    rest = 0,
    curl = 0,
    warm = 0,
    watch = 0
  let timePhase = 0,
    appleNext = true
  function reset(yaw) {
    action = ''
    pose.yaw = yaw
    stroke = 10
    wait = 3.6
    age = pet = rub = rubbing = finger = nuzzle = 0
    velocity = phase = pace = turn = 0
    neck = attention = 0
    rest = curl = warm = watch = 0
    for (const key of behavior) mix[key] = 0
  }
  function react(id, direction) {
    if (id === 'stroke') {
      // 头和身体以不同幅度追随指尖，松手或两指接管后自然回正。
      touchZone = direction?.zone ?? 'head'
      touchSide = direction?.side ?? 1
      brushDown = direction?.down ?? 0
      finger = direction?.direction ?? direction
      stroke = 0
      rubbing = 0.86
      wait = 3
      return
    }
    if (id === 'pet' || id === 'cat') {
      if (stroke < 0.075) return
      if (stroke < 1.72) rubbing = 1.63
      stroke = 0
      if (action !== 'harvest' && action !== 'gift') action = ''
      wait = 4.3
      return
    }
    if (!Object.hasOwn(durations, id) || (action === 'gift' && age < 1.36)) return
    action = id
    age = 0
    wait = durations[id] + 3.27 + Math.random() * 4.92
    if (id === 'lick') appleNext = false
  }
  function tick(dt, still, d) {
    if (still) {
      reset(d.yaw)
      timePhase = 0
    }
    const delta = still ? 0 : dt
    timePhase += delta
    const t = timePhase
    const blend = (k) => (still ? 1 : 1 - exp(-delta * k))
    const moving = d.speed > 0.032
    stroke += delta
    rubbing = max(0, rubbing - delta)
    age += delta
    if (action && age > durations[action]) action = ''
    if (
      (moving || d.rest || d.sip) &&
      action &&
      action !== 'harvest' &&
      action !== 'welcome' &&
      action !== 'gift' &&
      action !== 'curious'
    )
      action = ''
    if (
      !still &&
      !action &&
      !moving &&
      !d.rest &&
      !d.busy &&
      !d.sip &&
      stroke > 1.5 &&
      (wait -= delta) <= 0
    ) {
      const apple = rig.candyApple?.visible && appleNext
      react(apple ? 'lick' : idle[idleIndex++ % idle.length])
      appleNext = !apple
      wait = 3.36 + Math.random() * 4.8
    }
    for (const id of behavior) {
      const a =
        id === action
          ? interval(age, 0, id === 'gift' ? 0.084 : 0.283, durations[id] - 0.355, durations[id])
          : 0
      mix[id] = lerp(mix[id], a, blend(18))
    }

    const c = mix.curious,
      wash = mix.wash,
      lick = mix.lick
    const carrot = max(mix.harvest, d.carrot || 0),
      welcome = mix.welcome
    const carryTime = d.carryTime ?? age
    const sip = d.sip || 0
    const lively = max(carrot, welcome, mix.gift)
    pet = lerp(pet, stroke < 0.812 || rubbing > 0 ? 1 : 0, blend(stroke < 0.812 ? 18 : 6))
    rub = lerp(rub, rubbing > 0 ? 1 : 0, blend(7))
    nuzzle = lerp(nuzzle, finger, blend(15))
    if (stroke > 0.11) finger *= exp(-delta * 6)
    const rubWave = (sin(t * 5.13) * (1 - 0.78 * Math.abs(nuzzle)) - nuzzle) * rub
    const calm = 1 - max(pet, lively, sip)
    const atRest = !moving && (!still || !!d.seatedPose)
    const doze = max(mix.sleep, Number(atRest && d.rest === 'sleep'))
    const lie = max(
      mix.nap,
      doze,
      Number(atRest && (d.rest === 'nap' || d.rest === 'fish')),
      0.498 * Number(atRest && d.rest === 'warm'),
      0.306 * Number(atRest && d.rest === 'shelter')
    )
    rest = lerp(rest, lie * calm, blend(moving ? 13 : 3.8))
    curl = lerp(curl, doze * calm, blend(moving ? 13 : 3.22))
    warm = lerp(warm, Number(d.rest === 'warm') * min(1, 2.16 * rest), blend(5))
    watch = lerp(watch, Number(d.rest === 'fish') * rest, blend(5))
    const stretch = mix.stretch * interval(age, 0, 0.962, 2.101, 3.393) * calm
    const yawn = mix.stretch * interval(age, 0.86, 1.64, 2.017, 2.83) * calm
    const pawWash = wash * interval(age, 0.188, 0.891, 4.042, 4.722)
    const washFace = pawWash * interval(age, 2.017, 2.36, 3.927, 4.445)
    const sweep = washFace * (0.5 - 0.5 * cos(6.47 * (age - 2)))
    const lap = lick * interval(age, 0.075, 0.728, 2.652, 3.199)
    const tongue =
      max(
        (pawWash - washFace) * interval(age, 0.641, 0.876, 1.955, 2.098),
        lap * interval(age, 0.61, 0.962, 2.491, 2.718),
        sip
      ) * smoothstep(0.5 + 0.5 * cos(age * 12.1), 0.17, 0.79)
    const happy = max(
      pet,
      0.83 * warm,
      mix.gift,
      lap * 0.95,
      pawWash * 0.79,
      stretch * 0.85,
      welcome * interval(age, 0.45, 0.71, 1.63, 2.19),
      carrot * interval(carryTime, 2.345, 2.651, 3.097, 3.557),
      d.smile || 0
    )
    const curiousTilt = (d.curious || 0) + c
    const activity = max(rest, sip, stretch, wash, lick, lively, pet, curiousTilt)

    // 头先朝向目标，躯干稍后跟上，尾巴、披风和耳尖看滞后半拍的速度。
    const target = angle(d.yaw - pose.yaw)
    const omega = moving ? 16 : 9.4
    const damp = exp(-omega * delta)
    const swing = (velocity - omega * target) * delta
    velocity = (velocity - omega * swing) * damp
    pose.yaw = angle(pose.yaw + target + (swing - target) * damp)
    turn = lerp(turn, clamp(velocity * 0.153, -1, 1), blend(7))
    const gaze = clamp(angle((d.gaze ?? d.yaw) - pose.yaw), -0.78, 0.78)
    neck = lerp(neck, gaze, blend(19))
    attention = lerp(attention, d.pitch || 0, blend(7))
    cat.rotation.y = pose.yaw - (d.baseYaw || 0)
    const speed = clamp(d.speed, 0, 2.6)
    pace = lerp(pace, min(1, speed * 2), blend(13))
    phase += delta * min(22, speed * 13.44)
    const walk = sin(phase) * pace
    const bounce = sin(phase) ** 2 * pace
    const lag = sin(phase - 0.831) * pace
    const running = smoothstep(speed, 0.96, 1.91)
    const breath = sin(t * 2.31 + sin(t * 0.82) * 0.231) + 0.19 * sin(t * 4.62 - 0.43)
    const quiet = max(rest, activity, pace)
    expressionState.tick(delta, quiet)
    const glance = still ? 0 : expressionState.yaw + sin(t * 0.742) * 0.033 * (1 - quiet)
    const tilt = still ? 0 : expressionState.tilt
    const drift = sin(t * 0.814) * 0.0038 * (1 - quiet)

    lift.jump = d.jump || 0
    lift.load = d.load || 0
    lift.stretch = d.air || 0
    if (action === 'gift') {
      leapPose(lift, age, 0.181, 0.561, 0.337)
      leapPose(lift, age, 0.967, 0.377, 0.134)
    }
    const jump = lift.jump,
      load = lift.load
    const airy = clamp(jump * 3.46, 0, 1)
    const wave = welcome * (0.5 + 0.5 * sin(age * 10)) * interval(age, 0.036, 0.376, 2.161, 2.642)
    const height = lift.stretch * 0.047 - load * 0.066
    const prone = max(rest, sip)
    const grooming = max(lap, pawWash)
    const yaw = (neck + glance * (1 - curl)) * (1 - grooming) - 0.279 * lap - 0.13 * curl + 0.188 * pawWash
    const pitch = 1.086 * rest + 0.161 * curl + 1.103 * sip + 0.359 * stretch + 0.089 * running
    const roll = -0.049 * walk + 0.035 * turn + 0.115 * rubWave + 0.087 * carrot
    const sway = 0.016 * walk + 0.024 * rubWave + 0.014 * carrot
    spine.position.set(
      sway,
      0.09 + 0.046 * prone + 0.015 * bounce + height * 0.39,
      -0.097 * prone - 0.043 * stretch
    )
    spine.rotation.set(pitch, -0.031 * walk - 0.045 * turn, roll, 'YXZ')
    body.position.set(0, 0.09 + breath * 0.0024, 0)
    body.scale.set(
      1 + 0.045 * load + 0.014 * pet,
      1 + breath * 0.023 + height * 0.91 + 0.048 * stretch,
      1 - 0.018 * breath + 0.064 * load
    )
    const lower = 0.071 * prone + 0.031 * curl + 0.032 * pawWash + 0.021 * lap + 0.018 * load
    head.position.set(
      drift + 0.092 * curl + 0.018 * rubWave - 0.016 * carrot,
      0.441 - lower + 0.0041 * breath + 0.005 * lag + 0.418 * height,
      0.01 + 0.021 * prone + 0.018 * pet + 0.012 * pawWash + 0.021 * lap
    )
    const nod =
      0.017 * sin(t * 1.257) +
      0.009 * breath +
      0.026 * lag +
      attention * (1 - grooming) -
      0.122 * pet -
      0.132 * airy +
      0.039 * load
    const dip = 0.143 * pawWash - 0.115 * sweep + 0.119 * lap + 0.027 * tongue * grooming
    // 抬头抵消脊柱前倾，使晒太阳、看鱼和低头喝汤的视线各自落在目标上。
    head.rotation.set(
      -pitch +
        nod +
        dip -
        0.044 * watch +
        0.181 * curl +
        0.977 * sip +
        0.051 * sip * sin(t * 13) -
        0.313 * yawn -
        0.135 * stretch,
      yaw + 0.193 * curl + 0.082 * rubWave + 0.305 * nuzzle,
      0.019 * cos(t * 1.399) +
        tilt +
        0.302 * curiousTilt +
        0.243 * carrot -
        0.081 * pet +
        0.261 * rubWave -
        0.043 * lag -
        0.191 * curl +
        0.183 * lap +
        0.157 * sweep +
        0.118 * welcome,
      'YXZ'
    )
    const brush = still ? 0 : pet * exp(-max(0, stroke - 0.18) * 5.2)
    if (brush) {
      head.rotation.x += brush * (brushDown * 0.085 - (touchZone === 'head' ? 0.084 : 0))
      if (touchZone === 'cheek') {
        head.rotation.z -= brush * touchSide * 0.159
        head.position.x += brush * touchSide * 0.018
      } else if (touchZone === 'back') {
        spine.rotation.z += brush * 0.105 * nuzzle
        body.scale.y *= 1 + 0.036 * brush
      }
    }
    const close = max(
      still ? 0 : expressionState.blink,
      smoothstep(curl, 0, 0.78),
      pet,
      yawn,
      happy,
      sip * 0.833
    )
    eyes.scale.y = clamp(1 - close, 0.045, 1)
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1
      const ear = ears[i]
      const twitch = still ? 0 : expressionState.ears[i]
      ear.rotation.z = side * (twitch - 0.12 * pet - 0.12 * curl + 0.033 * breath + 0.044 * turn * side)
      if (touchZone === 'ear' && touchSide === side) ear.rotation.z += brush * (0.39 * side + 0.153 * nuzzle)
      ear.rotation.x = -0.27 * running - 0.096 * lag - 0.12 * airy + 0.134 * load + 0.087 * twitch
    }
    const tailWave = sin(t * 1.83 + sin(t * 0.973) * 0.41)
    tail.position.set(0.109 - 0.218 * carrot, 0.023, -0.068)
    tail.rotation.set(
      -pitch * 0.975 - 0.194 * airy - 0.084 * lag,
      -0.317 * tailWave * (1 - prone) - 0.605 * turn + 0.217 * lag - 1.097 * curl + 2.487 * carrot,
      -0.059 +
        (touchZone === 'back' ? brush * 0.43 : 0) +
        0.169 * sin(t * 2.12 - 0.5) * (1 - prone) +
        0.081 * lag -
        0.669 * curl +
        0.088 * happy +
        0.032 * breath,
      'XYZ'
    )

    // 手掌在脊柱局部空间，脚爪在地面空间。前后摆与左右移重相位错开四分之一周。
    for (const { paw, end, side } of paws) {
      const arm = end > 0
      const stride = sin(phase) * side * pace
      if (arm) {
        const reach = max(airy, wave * (side > 0 ? 1 : 0))
        const goal = stretch
        const groom = side > 0 ? pawWash : 0
        const gesture = (d.reach || 0) * (side > 0 ? 1 : 0)
        const x = side * (0.083 + 0.022 * pace + 0.047 * reach + 0.039 * stretch + 0.036 * gesture)
        const y =
          0.173 +
          0.01 * breath +
          0.016 * stride +
          0.054 * pet +
          0.131 * goal +
          0.092 * reach +
          0.059 * wave +
          0.091 * gesture
        const z = 0.138 + 0.033 * stride + 0.041 * pet + 0.076 * goal + 0.017 * reach + 0.086 * gesture
        // 躯干前倾时把肉垫的贴地点逆变换到脊椎局部空间，贴地且不穿过地板。
        const pad = 0.056 - spine.position.y,
          reachZ = 0.302 - spine.position.z
        const restY = pad * cos(pitch) + reachZ * sin(pitch)
        const restZ = -pad * sin(pitch) + reachZ * cos(pitch)
        paw.position.set(
          lerp(x, 0.062 + 0.063 * sweep, groom),
          lerp(lerp(y, restY, prone), 0.301 + 0.167 * sweep, groom),
          lerp(lerp(z, restZ, prone), 0.242 - 0.015 * sweep, groom)
        )
        paw.rotation.set(
          -0.218 * reach - 0.261 * groom,
          side * 0.09 * pace,
          side * (0.038 * stride - 0.144 * groom)
        )
      } else {
        // 站立脚往后蹬地，摆动脚向前抬。抱萝卜做大跨步时，另一只脚保持着地。
        const highStep = carrot * interval(carryTime, 0.52, 0.867, 1.253, 1.596)
        const step = max(0, -cos(phase) * side) * pace * (1 - prone) * (1 - smoothstep(highStep, 0.02, 0.27))
        const skip = side < 0 ? highStep : 0
        paw.position.set(
          side * (0.063 + 0.026 * prone + 0.013 * pace),
          0.041 + step * 0.062 + 0.038 * airy + 0.071 * skip,
          0.039 - 0.177 * prone - 0.071 * stride + 0.029 * airy + 0.073 * skip
        )
        paw.rotation.set(
          -0.246 * step - 0.258 * airy - 0.741 * skip + 0.328 * prone,
          side * 0.14 * prone,
          -side * 0.082 * step
        )
      }
    }
    options.speed = running
    options.turn = turn
    options.lag = lag
    options.breath = breath
    options.lick = lap
    options.wash = pawWash
    options.yawn = yawn
    options.tongue = tongue
    options.carrot = carrot
    options.sip = sip
    setCoatMotion(
      cat,
      still ? 0 : 0.114 * lag + 0.081 * turn + 0.34 * brush * nuzzle,
      still ? 0 : 0.092 * bounce + 0.067 * airy + 0.18 * brush * brushDown
    )
    poseWardrobe(rig, walk, max(airy, wave, pet * 0.293), prone, options)
    pose.jump = jump
    pose.joy = pet
    pose.step = walk
    pose.rest = prone
    return pose
  }
  return {
    react,
    tick,
    reset,
    get active() {
      return action
    },
    get stroking() {
      return stroke < 1.06 || rubbing > 0
    },
  }
}
