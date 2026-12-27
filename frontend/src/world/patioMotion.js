import { Vector3, MathUtils } from 'three'
import { dressKitten, alignLimbs } from './wardrobe.js'
import { dressChef } from './kitchen/chefWear.js'
import { makeCup } from './kitchen/simmer.js'
import { normalizeCatLook } from '../life/catLooks.js'
import { group, place, cylinder, ring, box } from './shapes.js'
import { model, ivory } from './lifeShapes.js'
import { apple } from './orchard.js'
import { seat } from './restaurant/seats.js'

const { sin, cos, PI, hypot, atan2, max, min } = Math
const { lerp, smoothstep: smooth } = MathUtils
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z)
const forward = (a, length) => ({ x: a.x + sin(a.yaw) * length, z: a.z + cos(a.yaw) * length })
const v = new Vector3()

function outfit(cat) {
  const rig = cat.userData.rig
  const scale = rig.collar.scale.clone()
  const tail = rig.tail.position.x,
    bell = rig.bell.position.clone(),
    collar = rig.collar.material.color.clone()
  const wear = dressChef(cat, normalizeCatLook())
  wear.hat.userData.part = wear.dress.userData.part = 'cat'
  rig.tail.position.x = tail
  rig.tail.scale.x = 1
  return (state, work) => {
    dressKitten(cat, work ? [] : state.placed)
    wear.hat.visible = wear.dress.visible = work
    rig.collar.scale.copy(scale)
    if (!work) {
      rig.bell.position.copy(bell)
      rig.collar.material.color.copy(collar)
      return
    }
    const look = normalizeCatLook(state.life.catLook)
    const size =
      1 + (look.roundness - 55) * 0.0013 + (look.fur === 'fluffy' ? (0.055 * look.length) / 100 : 0)
    wear.hat.scale.setScalar(look.ears === 'round' ? 0.89 : 0.95)
    wear.dress.scale.set(size - (look.body === 'mochi' ? 0.09 : 0), 1, size)
    rig.collar.material.color.setHex(0xd72b19)
    rig.collar.visible = rig.bell.visible = true
    rig.collar.scale.set(1.13, 1.05, 1.22)
    rig.bell.position.set(0, 0.203, 0.191)
  }
}

function props(cat) {
  const rig = cat.userData.rig
  const rack = group(rig.spine, 0, 0.18, 0.31)
  rack.userData.part = 'cat'
  const tray = model(rack, 'cat', 0, 0, 0, (p) => {
    cylinder(p, 0xb66324, 0, 0, 0, 0.2, 0.18, 0.021, 36)
    cylinder(p, 0xeaa955, 0, 0.012, 0, 0.177, 0.178, 0.006, 36)
    ring(p, 0xffc678, 0, 0.018, 0, 0.19, 0.011)
    for (let j = -2; j <= 2; j++)
      box(p, 0xc37b37, 0, 0.015, j * 0.055, 2 * Math.sqrt(0.029 - j * j * 0.003), 0.001, 0.002)
  })
  tray.name = 'patio:tray'
  const mug = model(rack, 'cat', 0, 0, 0, (p) => {
    cylinder(p, ivory, 0, 0, 0, 0.083, 0.07, 0.13)
    ring(p, 0x5a9873, 0, 0.063, 0, 0.079, 0.008)
    cylinder(p, 0x76bfd5, 0, 0.065, 0, 0.07, 0.07, 0.003)
  })
  const fruit = place(rack, apple(), 0, 0, 0)
  const wipe = model(rack, 'cat', 0, 0, 0, (p) => {
    box(p, ivory, 0, 0, 0, 0.17, 0.047, 0.16, 0.019)
    for (const i of [-1, 1]) box(p, 0x269b97, i * 0.054, 0.023, 0, 0.014, 0.003, 0.15)
  })
  const cup = makeCup(rack)
  cup.bowl.traverse((o) => {
    o.raycast = () => {}
  })
  rack.visible = false
  return (kind, t, recipe, progress = 0, assistance, garnish) => {
    const withTray = kind === 'deliver' || kind === 'collect'
    const eating = kind === 'eat'
    const apple = kind === 'apple' || kind === 'pick'
    const tea = kind === 'tea'
    rack.visible = !!kind
    rig.dining = kind ? 1 : 0
    if (!kind) return
    if (rig.held) rig[rig.held].visible = false
    rig.foreleg.visible = false
    fruit.visible = apple
    mug.visible = tea
    wipe.visible = kind === 'clean'
    tray.visible = withTray
    cup.bowl.visible = eating || kind === 'deliver' || (kind === 'collect' && progress >= 0.83)
    const sip = tea || eating || kind === 'apple' ? smooth(t, 0.45, 1.42) * (1 - smooth(t, 5.3, 6.4)) : 0
    const tilt = sip * (0.5 + 0.5 * sin(t * 4.7))
    const lean = withTray
      ? smooth(progress, 0.68, 0.88) * (kind === 'collect' ? 1 - smooth(progress, 0.88, 1) : 1)
      : 0
    const y = withTray ? 0.177 + 0.267 * lean : 0.172 + 0.099 * sip + 0.019 * tilt
    const z = withTray ? 0.37 + 0.102 * lean : 0.258 + 0.019 * sip
    rack.position.set(0, y, z)
    rack.rotation.set(-tilt * 0.41, 0, 0.027 * sin(t * 6))
    if (kind === 'deliver') {
      rack.rotation.z += 0.105 * (assistance?.tilt || 0)
      rack.position.y += 0.026 * Math.abs(assistance?.tilt || 0)
    }
    if (kind === 'clean') rack.position.set(0.13 * sin(t * 11), 0.434, 0.493 + 0.053 * cos(t * 7))
    if (cup.bowl.visible) {
      cup.recipe?.(recipe)
      cup.bowl.scale.setScalar(withTray ? 0.83 : 0.74)
      cup.bowl.position.set(0, withTray ? 0.024 : -0.044, 0)
      cup.fill(kind === 'collect' ? 0 : eating ? 1 - smooth(t, 1.5, 5.5) : 1, t, 0.66, 1, garnish)
    }
    if (apple) fruit.scale.setScalar(0.726 * (kind === 'apple' ? 1 - smooth(t, 2.4, 5.4) : 1))
    for (const { paw, side, end } of rig.paws)
      if (end > 0) {
        const spread = withTray ? 0.157 : 0.1
        if (kind === 'clean' && side < 0) continue
        paw.position.set(
          rack.position.x + (kind === 'clean' ? 0 : side * spread),
          rack.position.y + (withTray ? -0.023 : 0.018),
          rack.position.z - (withTray ? 0.075 : 0.012)
        )
      }
  }
}

// 末段才从可行走网格起跳，预留的座位和送餐点都在家具的局部坐标中定义。
function approach(nav, from, target) {
  const start = nav.walkable(from.x, from.z) ? from : nav.landing(from.x, from.z)
  for (const offset of [0, 0.47, -0.47, 0.93, -0.93, 1.52, -1.52, PI]) {
    const direction = target.approach + offset
    const x = target.x + sin(direction) * target.gap,
      z = target.z + cos(direction) * target.gap
    const point = nav.closest(x, z, 0.4)
    if (!point || !nav.clear(point.x, point.z, target.x, target.z, target.id)) continue
    const path = nav.route(start, point)
    if (path) return path
  }
}
function pathOf(nav, from, to) {
  let path = approach(nav, from, to)
  if (!path && !to.sit) path = nav.route(nav.landing(from.x, from.z), nav.landing(to.x, to.z))
  if (!path) return null
  const pts = [{ x: from.x, z: from.z }]
  if (!nav.walkable(from.x, from.z)) pts.push(nav.landing(from.x, from.z))
  pts.push(...path)
  const lengths = [0]
  for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + dist(pts[i], pts[i - 1]))
  const total = lengths.at(-1)
  return {
    total,
    end: pts.at(-1),
    at(f) {
      const travel = total * f
      let i = 1
      while (i < pts.length - 1 && lengths[i] < travel) i++
      const a = pts[i - 1],
        b = pts[i],
        u = (travel - lengths[i - 1]) / max(0.001, lengths[i] - lengths[i - 1])
      const x = lerp(a.x, b.x, u),
        z = lerp(a.z, b.z, u)
      return { x, z, y: nav.height(x, z), yaw: atan2(b.x - a.x, b.z - a.z) }
    },
  }
}

function destination(anchors, id, index, action) {
  const anchor = anchors[id]
  if (!anchor?.visible) return
  const angle = anchor.rotation.y
  if (action === 'pick' || id === 'foodCart') {
    const pick = action === 'pick'
    const p = anchor.localToWorld(v.set(pick ? 0 : 0.82, 0, pick ? 0.64 : 0.87))
    return { x: p.x, z: p.z, id, approach: angle, yaw: angle + (pick ? PI : 0), gap: 0.03 }
  }
  if (['deliver', 'clean', 'collect'].includes(action)) {
    const yaw = angle + 1.13
    const p = forward({ ...anchor.position, yaw: yaw + PI }, 0.92)
    return { ...p, id, yaw, approach: yaw + PI, gap: 0.08 }
  }
  const bench = id === 'foodBench'
  const s = seat(anchors, id, index)
  return { ...s, id, sit: true, bench, approach: s.yaw + (bench ? 0 : PI), gap: bench ? 0.66 : 0.47 }
}

export function createPatioMotion(cat, shadow, actor, anchors, nav, settle) {
  const rig = cat.userData.rig
  let assistance,
    dress,
    hands,
    state,
    task,
    shift,
    key,
    clock = 0,
    work = false
  function clear() {
    if (!task && !work) return
    if (task?.action === 'pick') anchors[task.id].rotation.z = 0
    if (task?.target.sit) settle('home', task.path.end)
    else settle('home', cat.position)
    task = null
    hands?.('', 0)
    cat.scale.setScalar(1)
    shadow.visible = cat.visible = true
    rig.dining = 0
    if (work) dress(state, false)
    key = null
    work = false
  }
  function plan(id, index, action, recipe, job) {
    const target = destination(anchors, id, index, action)
    if (!target) return false
    const seated = (shift?.guests ?? [])
      .filter((g) => !['arrive', 'menu'].includes(g.phase))
      .map((g) => seat(anchors, 'foodTable' + g.table, g.seat))
    // 狭窄的老布局可能只剩一条通道，先绕开椅背，再退回已校验的家具通道。
    const path =
      nav.around(seated, () => pathOf(nav, cat.position, target)) ||
      (seated.length && pathOf(nav, cat.position, target))
    if (!path) return false
    if (task?.action === 'pick') anchors[task.id].rotation.z = 0
    const walk = Math.max(0.14, path.total / 1.78)
    const duration = job ? Math.max(0.1, job.duration) : walk + (target.sit ? 0.49 : 0)
    task = {
      id,
      index,
      action,
      recipe,
      target,
      path,
      age: 0,
      duration,
      walk: job ? Math.min(duration * 0.78, Math.max(walk, duration * 0.64)) : walk,
      job,
      bonk: Math.random() < 0.2,
    }
    hands ??= props(cat)
    return true
  }
  function start(id, index = 0, action = 'rest', recipe) {
    if (work || !state?.rules || state.expedition || locked()) return false
    return plan(id, index, action, recipe)
  }
  function locked() {
    return task && ['eat', 'apple', 'tea'].includes(task.action) && task.age < task.duration + 6.5
  }
  function tick(time, dt, still) {
    if (work && !shift.pausedAt) clock += dt * 1000
    if (!task || !cat.visible) return work
    if (work && shift.pausedAt) {
      dt = 0
      time = clock / 1000
    }
    const { target, path, walk, action, id, recipe, job } = task
    task.age = job ? max(0, (clock - job.start) / 1000) : task.age + dt
    const age = task.age
    let u = still ? 1 : Math.min(1, age / walk)
    if (action === 'deliver' && job) {
      const steer = assistance?.kind === 'deliver' ? assistance : null
      const prev = job.guide || 0
      const lead = steer ? Math.min(0.98, steer.progress) : 0
      job.guide = lerp(prev, max(lead, prev), still ? 1 : 1 - Math.exp(-dt * 5.3))
      u = max(u, job.guide)
      if (steer) steer.tilt = lerp(steer.tilt || 0, (lead - job.guide) * 2.4, 1 - Math.exp(-dt * 9))
    }
    const step = u * (1 + 0.17 * (1 - u) * (2 * u - 1))
    const point = path.at(step)
    const t = max(0, age - task.duration),
      sit = target.sit
    const jump = sit ? (still ? 1 : smooth(age, walk, walk + 0.49)) : 0
    const rise = sin(jump * PI)
    const ground = lerp(point.y, sit ? target.y : point.y, jump)
    const x = lerp(point.x, target.x, jump),
      z = lerp(point.z, target.z, jump)
    const walkSpeed = u < 1 ? min(path.total / walk, 2.8) : 0
    const turn = target.yaw + (action === 'sign' ? PI : 0)
    const drive = {
      yaw: u < 1 ? point.yaw : turn,
      speed: walkSpeed,
      jump: rise * 0.203,
      busy: true,
      pitch: -0.082,
    }
    let kind = ''
    if (sit && jump >= 1) {
      drive.gaze = turn + 0.39 * sin(t * 0.73)
      drive.pitch = -0.189 - 0.14 * sin(t * 0.87)
      if (action === 'rest' && target.bench && t > 13 && t % 38 > 19) drive.rest = 'sleep'
      if (action !== 'rest' && t < 6.4) {
        kind = action
        drive.smile = smooth(t, 1.3, 3.8)
      }
      if (t > 6.4 && t < 7.2) drive.smile = 1
    } else if (action === 'pick' && u === 1) {
      const shake = smooth(t, 0, 0.32) * (1 - smooth(t, 1.1, 1.38))
      anchors[id].rotation.z = sin(t * 18) * shake * 0.039
      drive.reach = shake
      drive.pitch = -0.68 * shake + 0.58 * sin(PI * smooth(t, 1.27, 2.12))
      drive.jump = 0.065 * shake
      if (t > 1.75) {
        kind = 'pick'
        drive.yaw = turn + PI
        drive.smile = 1
      }
      if (task.bonk && t > 1.12 && t < 1.68) drive.curious = 0.97
      if (t > 2.3) {
        const a = smooth(t, 2.3, 3.6)
        const h = forward({ x, z, yaw: turn + PI }, 0.71 * a)
        if (nav.line(point, h)) {
          point.x = h.x
          point.z = h.z
          drive.speed = 0.68
        }
      }
      if (t > 4.2) {
        clear()
        return false
      }
    } else if (job) {
      const progress = age / task.duration
      kind = job.prop || ''
      if (kind === 'clean' && (u < 0.95 || assistance?.kind === 'clean')) kind = ''
      if (kind === 'clean') drive.pitch = 0.42
      if (action === 'sign' && u === 1) {
        if (job.opening && age < 9.5) drive.reach = sin(smooth(age, 7.15, 9.25) * PI)
        else drive.yaw = turn + PI
      }
      if (kind === 'deliver' && progress > 0.78) drive.pitch = 0.19
      drive.smile = u === 1 ? 0.82 : 0
      if (shift.goldUntil - clock > 28200 && !kind) {
        drive.smile = 1
        drive.reach = 1
      }
    }
    const p = actor.tick(dt, still, drive)
    cat.position.set(action === 'pick' ? point.x : x, ground + p.jump, action === 'pick' ? point.z : z)
    if (jump > 0) {
      const doze = !!drive.rest
      for (const { paw, side, end } of rig.paws)
        if (end < 0) {
          paw.position.set(
            0.074 * side,
            0.052 + jump * (doze ? 0.02 : -0.08 + 0.026 * sin(time * 3.4 + side)),
            0.145 * jump
          )
          paw.rotation.x = -0.83 * jump
        }
      rig.tail.rotation.y = (target.bench ? 1.61 : 0.59) + sin(time * 1.65) * 0.28
    }
    hands(kind, job ? age : t, recipe, age / task.duration, assistance, job?.garnish)
    alignLimbs(rig)
    shadow.position.set(x, ground + 0.006, z)
    shadow.rotation.set(0, p.yaw, 0)
    shadow.material.opacity = jump > 0 ? 0.29 : 0.61
    return true
  }
  function sync(next, now, changed) {
    state = next
    clock = now
    shift = state.farm?.kitchen?.restaurant?.shift
    if (changed || state.expedition || (!shift && work) || (!work && shift)) clear()
    if (!shift || state.expedition) {
      if (!shift && state.farm?.kitchen?.job && task) {
        clear()
        cat.visible = shadow.visible = false
      }
      return
    }
    clock = shift.pausedAt || now
    work = true
    dress ??= outfit(cat)
    dress(next, true)
    const g = shift.guests.find((o) => ['cook', 'deliver', 'pay', 'clean'].includes(o.phase))
    const rest =
      !g && shift.guests.some((o) => o.phase === 'leave' && o.id === 'penguin') && anchors.foodBench?.visible
    const action = g ? (g.phase === 'pay' ? 'collect' : g.phase) : rest ? 'rest' : 'sign'
    const phase = shift.id + action + (g ? g.id + g.courses : '')
    cat.visible = shadow.visible = action !== 'cook'
    if (key === phase) {
      if (task?.job && g) {
        task.job.start = g.since
        task.duration = (g.until - g.since) / 1000
        task.walk = Math.min(task.walk, task.duration * 0.82)
      }
      if (!g && task?.job && action === 'sign' && task.job.opening) task.job.start = shift.startedAt
      return
    }
    key = phase
    // 离座从当前姿势转身，经原来的落脚点回到步行区。
    task = null
    hands?.('', 0)
    const cart = destination(anchors, 'foodCart', 0, 'sign')
    if (!cart) return
    if (action === 'cook' || (clock - shift.startedAt > 11000 && dist(cat.position, cart) > 9)) {
      const safe = nav.landing(cart.x, cart.z)
      cat.position.set(safe.x, nav.height(safe.x, safe.z), safe.z)
      if (action === 'cook') return
    }
    if (g) {
      plan('foodTable' + g.table, g.seat, action, g.recipe, {
        start: g.since,
        duration: (g.until - g.since) / 1000,
        prop: action,
        garnish: g.garnish,
      })
    } else if (rest) plan('foodBench', 0, 'rest')
    else {
      const opening = clock - shift.startedAt < 9500
      plan('foodCart', 0, 'sign', null, {
        opening,
        start: opening ? shift.startedAt : clock,
        duration: opening ? 9.5 : 3.1,
      })
    }
  }
  return {
    sync,
    tick,
    assist(next) {
      if (next && next.kind === assistance?.kind) assistance.progress = next.progress
      else assistance = next
    },
    start,
    clear,
    locked,
    get open() {
      return !!shift && clock - shift.startedAt > 7500
    },
    get active() {
      return !!task
    },
    get working() {
      return work
    },
    get serving() {
      return task?.action === 'deliver'
    },
    get moving() {
      return !!task && task.age < task.duration
    },
  }
}
