import * as T from 'three'
import { partGroup } from '../shapes.js'
import { sides } from '../lifeShapes.js'
import { createProduce, produceSize, servingCarrot } from './produce.js'
import { arrange, support, cutCoordinates, stackInBowl, skinPoint } from './produceShape.js'
import { createWash, washPicker } from './rinsing.js'
import { knife, smallDish, cutGuide, sideShelf, contact } from './prepTools.js'

export { woodenSpoon } from './prepTools.js'

const { sin, cos, PI, max, min } = Math
const { smoothstep: step, lerp, clamp } = T.MathUtils
const impacts = [7.82, 8.4, 8.98, 9.56, 10.14, 10.72]
const point = new T.Vector3()
const spin = new T.Quaternion()
const pose = new T.Euler(0, 0, 0, 'YXZ')

// 已有的刀口作为永久边界。接手时只在最大未分段中取下一刀，
// 即使中途变更操作方式，也不把原来已经切开的两块合回去。
function nextCut(seams, recipe) {
  if (!seams.length && recipe !== 'carrotSoup') return 0.5
  let a = 0,
    b = 0
  for (let i = 0; i <= seams.length; i++) {
    const from = seams[i - 1] ?? 0,
      to = seams[i] ?? 1
    if (to - from > b - a + 1e-6) {
      a = from
      b = to
    }
  }
  return recipe === 'carrotSoup' ? b - (b - a) / max(2, Math.round((b - a) * 7)) : (a + b) / 2
}

function markCut(cuts, u) {
  if (
    !Number.isFinite(u) ||
    cuts.length >= 8 ||
    u < 0.055 ||
    u > 0.945 ||
    cuts.some((p) => Math.abs(p - u) < 0.06499)
  )
    return false
  cuts.push(u)
  cuts.sort((a, b) => a - b)
  return true
}

// 只对新增的切面重算顶点。分裂成两片时从上一帧母块的真实姿态起步，
// 然后按自己的厚度、重心和刀势翻倒，落板后不再执行物理积分。
function split(produce, recipe, seams, previous, clock, force) {
  const size = produceSize(recipe),
    parts = []
  for (let i = 0; i <= seams.length; i++) {
    const lo = seams[i - 1] ?? 0,
      hi = seams[i] ?? 1
    const x = size.center + ((lo + hi) * 0.5 - 0.5) * size.length
    const was = previous.find((q) => q.lo <= lo && q.hi >= hi)
    const fromRot = was ? was.item.quaternion.clone() : new T.Quaternion()
    const origin = was
      ? new T.Vector3(x - was.x, 0, 0).applyQuaternion(fromRot).add(was.item.position)
      : new T.Vector3(x, size.base + size.height * 0.5, size.z)
    const item = produce.cut(i, recipe, lo, hi)
    item.visible = true
    const duration = (recipe === 'pumpkinSoup' ? 0.43 : 0.32) * (1 - 0.15 * force)
    const kick =
      was && (was.hi !== hi || was.lo !== lo)
        ? (0.009 + 0.018 * force) * (recipe === 'pumpkinSoup' ? 0.65 : 1)
        : 0
    parts.push({
      item,
      x,
      lo,
      hi,
      width: hi - lo,
      origin,
      fromRot,
      duration,
      kick,
      axis: new T.Vector3(),
      to: new T.Vector3(),
      rotation: new T.Quaternion(),
      start: clock,
      drop: null,
      hit: false,
    })
  }
  for (let j = parts.length; j < produce.chunks.length; j++) produce.chunks[j].visible = false
  arrange(parts, recipe)
  return parts
}

function settle(p, clock, base) {
  const { item } = p
  const u = clamp((clock - p.start) / p.duration, 0, 1)
  if (u >= 1) {
    item.position.copy(p.to)
    item.quaternion.copy(p.rotation)
    return
  }
  const slide = 1 - (1 - u) ** 3
  const roll = step(u, 0, 0.83) + 0.039 * sin(PI * 2 * max(0, u - 0.67) * 3)
  item.quaternion.slerpQuaternions(p.fromRot, p.rotation, roll)
  item.position.lerpVectors(p.origin, p.to, slide)
  const hop = max(0, 1 - ((u - 0.29) / 0.29) ** 2) + 0.21 * max(0, 1 - ((u - 0.73) / 0.15) ** 2)
  const ground = base + support(item.geometry, item.quaternion, 0, -1, 0)
  item.position.y = max(ground, item.position.y) + p.kick * hop
}

// 水池与砧板共用一份果实坐标。手的位置只影响当前姿态，蒙版保留已经洗净的格子。
function lift(food, recipe, t, env, sway, grip) {
  const { height, length } = produceSize(recipe)
  const take = step(t, 1.65, 2.14),
    wash = step(t, 2.08, 3.27),
    move = step(t, 5.95, 7.18)
  const scrub = step(t, 3.07, 3.38) * (1 - step(t, 5.68, 6.19))
  const hand = env.work?.wash
  const w = (hand?.weight ?? 0) * (1 - move)
  const roll = lerp(0.31 * sin(t * 6) * scrub, hand?.roll ?? 0, w)
  const dx = lerp(0.015 * sin(6 * t) * scrub, 0.023 * (hand?.x ?? 0), w)
  food.position.set(
    -1.99 + 0.426 * take + 0.244 * wash + 0.92 * move + dx + 0.041 * sway,
    0.904 +
      height * 0.5 +
      0.057 * take -
      0.258 * wash +
      0.012 * move +
      0.18 * sin(move * PI) +
      0.062 * sin(take * PI) -
      0.019 * sway * sway +
      0.013 * roll,
    0.6 - 0.105 * sin(take * PI) + 0.03 * wash + 0.008 * move + w * (hand?.y ?? 0) * 0.015
  )
  food.rotation.set(roll, 0.072 * roll, (1 - wash) * (0.146 + 0.055 * sin(t * 7)) - 0.12 * sway)
  if (env.work) env.work.foodBounds = food.position
  for (const side of sides) {
    const reach = length * 0.391
    point
      .set(side * reach, -0.013, -0.055)
      .applyQuaternion(food.quaternion)
      .add(food.position)
    const hold = step(t, 1.28, 1.74) * (1 - step(t, 7.09, 7.54))
    grip(side, point.x, point.y, point.z, hold)
  }
}

// 番茄汁和落锅水花共用粒子池，每片首次穿过汤面时才触发喷溅。
function droplets(root) {
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshPhongMaterial({
      color: 0xff4925,
      shininess: 57,
      transparent: true,
      opacity: 0.81,
      depthWrite: false,
    }),
    54
  )
  drops.name = 'cook:splash'
  drops.frustumCulled = false
  drops.raycast = () => {}
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(drops)
  const bead = new T.Object3D()
  let n
  function draw(r, h) {
    bead.scale.set(r, h, r)
    bead.updateMatrix()
    drops.setMatrixAt(n++, bead.matrix)
  }
  return (t, recipe, seq, env) => {
    const { clock, hit, force, parts } = seq
    const age = clock - hit
    n = 0
    if (!env.still && recipe === 'tomatoSoup' && t <= 11.72 && age >= 0 && age < 0.63) {
      drops.material.color.setHex(0xff4925)
      for (let i = 0; i < 10; i++) {
        const a = 2.4 * i
        const f = clamp(age * (2.3 + 0.22 * (i % 3)), 0, 1)
        bead.position.set(
          seq.lastX + 0.09 * f * cos(a),
          0.717 + (1 - f) * (0.081 + 0.166 * f * force),
          0.638 + sin(a) * f * 0.18
        )
        const r = (0.0032 + force * 0.0029) * (1 - step(age, 0.39, 0.63))
        draw(r, r * (1.24 - 0.91 * f))
      }
    } else if (!env.still && t > 11.72) {
      drops.material.color.setHex(0xffe5b4)
      for (const p of parts) {
        const event = p.ripple
        if (!event || clock - event.at > 0.37) continue
        const { x, y, z, at, energy } = event
        for (let i = 0; i < (env.quality < 0.5 ? 3 : 6); i++) {
          const f = (clock - at) * (3.1 + 0.45 * (i % 4))
          if (f >= 1) continue
          const angle = i * 2.4 + p.lo * 7.3
          const reach = 0.014 + f * (0.033 + 0.031 * energy)
          const h = (1 - f) * (0.013 + (0.238 + 0.23 * energy) * f)
          bead.position.set(x + reach * cos(angle), y + h, z + reach * sin(angle))
          const r = (0.004 + 0.004 * energy) * (1 - f * 0.65)
          draw(r, r * (1.1 + Math.abs(f - 0.5) * 0.94))
        }
      }
    }
    drops.visible = n > 0
    drops.count = n
    if (n) drops.instanceMatrix.needsUpdate = true
  }
}

function cut(knife, guide, t, recipe, seq, hand, grip) {
  const { length, height, base, z } = produceSize(recipe)
  const w = hand?.weight ?? 0
  const show =
    step(t, 7.02, 7.37) * (1 - step(t, 11.09, 11.5)) * (1 - w) +
    w * step(t, 7, 7.13) * (1 - step(t, 11.76, 11.94))
  knife.visible = show > 0
  if (!knife.visible) {
    guide(recipe, 0, 0)
    return
  }
  const { cutX } = seq.axis
  const f = clamp((t - (impacts[seq.beats - 1] ?? 7.24)) / 0.58, 0, 1)
  const aim = nextCut(seq.seams, recipe)
  const finished = seq.beats >= impacts.length || seq.seams.length >= 6
  const autoX = lerp(seq.lastX ?? cutX(aim), cutX(aim), finished ? 0 : step(f, 0.22, 0.73))
  const u = w > 0.01 ? hand.u : aim
  const target = seq.parts.find((p) => p.lo <= u && u <= p.hi)
  const current = hand?.down > 0.8 && Math.abs(u - seq.lastU) < 0.01 ? seq.lastX : cutX(u)
  const lift = finished
    ? step(t - (seq.lastBeat ?? 0), 0, 0.31)
    : seq.beats === 0
      ? 1 - step(f, 0.69, 1)
      : sin(PI * f)
  const up = lerp(lift, 1 - (hand?.down ?? 0), w)
  const bounce = 0.013 * seq.force * sin(PI * clamp((seq.clock - seq.hit) / 0.129, 0, 1)) * (1 - up)
  let top = height
  if (target && w > 0) {
    skinPoint(point, recipe, u, 0)
    point.x -= (target.lo + target.hi - 1) * length * 0.5
    const crest = target.item.position.y - base + point.applyQuaternion(target.item.quaternion).y
    top = lerp(height, clamp(crest + 0.006, height * 0.63, height), w)
  }
  knife.position.set(lerp(autoX, current, w), base + (top + 0.044) * up + bounce, z + 0.076 * up)
  knife.rotation.set(-0.173 * up, 0, 0.289 * up)
  knife.scale.set(show, show * (1 + (0.25 * height) / 0.242), show)
  point
    .set(0, 0.084 * knife.scale.y, -0.217 * knife.scale.z)
    .applyQuaternion(knife.quaternion)
    .add(knife.position)
  grip(1, point.x, point.y, point.z, show)
  const valid = seq.seams.length < 8 && !seq.seams.some((v) => Math.abs(v - u) < 0.06499)
  const line = w > 0.01 ? w * (1 - step(hand.down, 0.36, 0.86)) : seq.seams.length ? 0 : 1
  guide(recipe, u, valid ? line * show : 0, target, knife.position.x)
}

// 炉子侧面的抽板先伸出再上升。空碗沿相反方向收纳，在同一块托板上停放。
function carry(tray, shelf, t, grip, work) {
  const hand = work?.pour
  const open = step(t, 10.01, 10.64) * (1 - step(t, 15.91, 16.65))
  shelf.visible = tray.visible = open > 0
  if (!tray.visible) return
  const raise = step(t, 10.59, 11.11) * (1 - step(t, 15.29, 15.92))
  shelf.position.set(0.526 - 0.307 * open, 0.476 + 0.241 * raise, 0.606)
  const take = step(t, 11.28, 11.97)
  const automatic = step(t, 12.4, 13.51)
  const travel = hand?.travel ?? automatic
  const move = lerp(max(travel, automatic), travel, hand?.weight ?? 0)
  const lift = step(t, 11.79, 12.39)
  const tilt = max(hand?.tilt ?? 0, step(t, 13.28, 14.04)) * (1 - step(t, 14.45, 14.96))
  const exit = step(t, 14.45, 15.24)
  const hold = step(t, 11.14, 11.54) * (1 - step(t, 15.03, 15.32))
  const w = (hand?.weight ?? 0) * hold
  // 先沿桌面托住，再越过锅沿，避免中途举到猫眼前。
  const overRim = step(move, 0.5, 0.955)
  const x = -0.368 + 0.923 * move
  const y = 0.718 + 0.202 * lift + 0.227 * overRim - 0.046 * tilt
  const z = 0.703 - 0.162 * lift - 0.04 * move
  const clearance = 0.734 + 0.207 * step(move, 0.37, 0.67) + 0.158 * step(move, 0.62, 0.819) - 0.018 * tilt
  const ceiling = 0.92 + 0.229 * overRim
  tray.position
    .set(
      lerp(x, hand?.x ?? x, w),
      lerp(y, clamp(hand?.y ?? y, clearance, ceiling), w),
      min(0.73, lerp(z, hand?.z ?? z, w) + 0.126 * sin(PI * move) + 0.054 * move)
    )
    .lerp(shelf.position, 1 - take * (1 - exit))
  tray.position.y += 0.059 * sin(PI * take) + 0.096 * sin(PI * exit)
  tray.position.z += 0.084 * sin(PI * take)
  tray.rotation.z = -1.179 * lerp(tilt, hand?.tilt ?? 0, w)
  if (work) work.tray = tray.position
  const rim = lerp(2.34, 0.166, take)
  point
    .set(0.184 * cos(rim), 0.067, -0.184 * sin(rim))
    .applyQuaternion(tray.quaternion)
    .add(tray.position)
  grip(1, point.x, point.y, point.z, hold)
  point.set(-0.171, 0.063, -0.023).applyQuaternion(tray.quaternion).add(tray.position)
  const sweep = step(t, 11.39, 11.99)
  grip(-1, lerp(-0.79, point.x, sweep), lerp(0.83, point.y, sweep), lerp(0.572, point.z, sweep), hold)
}

function pour(p, i, n, tray, t, clock, env, recipe, amount, seeking) {
  const { item } = p
  const work = env.work
  const carrot = recipe === 'carrotSoup'
  const pumpkin = recipe === 'pumpkinSoup'
  const { scale, rot, position } = p.pile
  const u = (i + 0.5) / n
  const a = i * 2.399
  const scoop = step(t, 11.39 + u * 0.16, 12.13 + u * 0.16)
  if (scoop < 1) settle(p, clock, 0.715)
  if (!p.drop && tray.visible) {
    const slide = step(amount, max(0, 1 - u - 0.211), 1 - u)
    // 高处朝向碗沿的切片先滑出，后续各片分别记录自己的离碗时刻。
    point.copy(position)
    point.x = lerp(point.x, 0.169, slide)
    point.y = lerp(point.y, max(point.y, 0.125), slide)
    point.z *= 1 - 0.57 * slide
    point.applyQuaternion(tray.quaternion).add(tray.position)
    spin.multiplyQuaternions(tray.quaternion, rot)
    item.position.lerp(point, scoop)
    item.position.y += sin(PI * scoop) * 0.138
    item.quaternion.slerp(spin, scoop)
    item.scale.setScalar(lerp(1, scale, scoop))
  }
  if (!p.drop && (amount >= 1 - u || t >= 14.85)) {
    p.drop = {
      start: clock - (seeking || t >= 14.85 ? 1 : 0),
      from: item.position.clone(),
      rot: item.quaternion.clone(),
    }
  }
  if (!p.drop) return
  item.userData.part = 'stove'
  const age = clock - p.drop.start
  const hit = clamp(0.168 + 0.218 * (p.drop.from.y - 0.94), 0.146, 0.29)
  const flight = clamp(age / hit, 0, 1)
  const sample = work?.float?.[i]?.y > 0 ? work.float[i] : null
  const orbit = a - 0.63 * min(t, 23)
  const x = sample?.x ?? 0.72 + 0.131 * sin(orbit)
  const y = sample?.y ?? 0.938 - 0.052 * step(t, 27, 29)
  const z = sample?.z ?? 0.51 + 0.131 * cos(orbit)
  if (flight >= 1 && !p.hit) {
    p.hit = true
    if (age < hit + max(0.12, (env.dt ?? 0) + 0.01) && !seeking) {
      const energy = clamp(p.width * 5, 0.42, 1.27)
      p.ripple = { x, y, z, at: clock, energy }
      work?.splash?.(x, z, energy)
    }
  }
  const after = max(0, age - hit)
  const dip = 0.079 * Math.exp(-6.3 * after) * sin(after * 19)
  const bob = 0.004 * cos(a + clock * 4)
  item.position.set(
    lerp(p.drop.from.x, x, flight),
    lerp(p.drop.from.y, y + bob - dip, flight * (0.18 + 0.82 * flight)),
    lerp(p.drop.from.z, z, flight)
  )
  spin.setFromEuler(
    pose.set(
      0.123 * sin(a + clock * 1.8),
      sample?.angle ?? orbit,
      ((p.hi === 1 ? -1 : 1) * PI) / 2 + 0.15 * cos(a + clock * 2)
    )
  )
  item.quaternion.slerpQuaternions(p.drop.rot, spin, step(age, 0, hit + 0.25))
  const tiny = min(scale, carrot ? 0.68 : pumpkin ? 0.31 : 0.384)
  item.scale.setScalar(lerp(scale, tiny, step(age, 0, hit + 0.095)))
}

export function prep(root) {
  const trayGroup = partGroup(root, 'board')
  const food = partGroup(trayGroup, 'board')
  food.name = 'cook:food'
  const produce = createProduce(trayGroup, food)
  const wash = createWash(trayGroup, food)
  const washAt = washPicker(produce.chunks[0])
  const blade = knife(trayGroup)
  const guide = cutGuide(trayGroup)
  const splashes = droplets(trayGroup)
  const tray = smallDish(trayGroup)
  const shelf = sideShelf(trayGroup)
  const shadows = contact(trayGroup)
  const garnish = servingCarrot(root)
  contact(root, 1.417, 0.961, 0.34, 0.148)(garnish, 1)
  let seq, previousWork
  return (t, grip, recipe, sway = 0, env = {}) => {
    const work = env.work
    trayGroup.visible = t >= 0
    if (!trayGroup.visible) return
    // 接管发生在正常阶段的边缘时，让出相邻动作，避免食材提早从手上交给下一道工序。
    if (t >= 3 && t < 7) t = lerp(t, clamp(t, 3.32, 5.89), work?.wash?.weight ?? 0)
    if (t >= 7 && t < 12) t = lerp(t, clamp(t, 7.39, 11.11), work?.blade?.weight ?? 0)
    if (t >= 12 && t < 15) t = lerp(t, clamp(t, 12.39, 14.4), work?.pour?.weight ?? 0)
    const id = work?.jobId ?? recipe
    const reset = !seq || seq.id !== id || seq.recipe !== recipe || (t <= 1 && seq.t > 9)
    const seeking = reset || env.still || Math.abs(t - seq.t) > 0.65
    if (reset) {
      const saved = work !== previousWork ? work?.seams : null
      seq = {
        id,
        recipe,
        seams: [],
        beats: 0,
        t,
        clock: t,
        parts: [],
        drop: 0,
        hit: -Infinity,
        axis: cutCoordinates(recipe),
      }
      if (saved?.length) {
        for (const u of saved) markCut(seq.seams, u)
        seq.beats = work.cutBeat ?? impacts.filter((beat) => beat <= t).length
      }
      wash.reset()
      produce.change(recipe)
      previousWork = work
    } else seq.clock += max(0, env.dt ?? 0, seeking || env.dt == null ? t - seq.t : 0)
    seq.t = t
    const clock = seq.clock
    const size = produceSize(recipe)
    const { center, base } = size
    const manual = work?.blade
    const prior = seq.seams.length
    if (t >= 7) {
      for (const u of work?.cuts ?? []) if (markCut(seq.seams, u)) seq.lastU = u
      while (seq.beats < impacts.length && t >= impacts[seq.beats]) {
        seq.beats++
        if (seq.seams.length >= 6 || (manual?.weight ?? 0) > 0) continue
        const u = nextCut(seq.seams, recipe)
        if (markCut(seq.seams, u)) {
          seq.lastU = u
          seq.lastBeat = impacts[seq.beats - 1]
        }
      }
    }
    if (work) {
      if (reset || prior !== seq.seams.length || work.seams?.length !== seq.seams.length)
        work.seams = seq.seams.slice()
      work.cutBeat = seq.beats
      work.washAt = t >= 2.85 && t < 7 ? washAt : null
    }
    if (reset || seq.seams.length !== prior) {
      seq.force = manual?.weight ? (manual.impact ?? 0.74) : 0.74
      if (seq.lastU != null) seq.lastX = seq.axis.cutX(seq.lastU)
      seq.parts = split(produce, recipe, seq.seams, seq.parts, clock - (seeking ? 1 : 0), seq.force)
      if (!seeking) seq.hit = clock
    }
    const whole = t < 7.18
    food.userData.part = t >= 2 && t < 6.6 ? 'sink' : 'board'
    if (t < 7.55) lift(food, recipe, t, env, sway, grip)
    const wet = wash.tick(recipe, t, clock, env)
    produce.leaves(t, recipe, wet)
    carry(tray, shelf, t, grip, work)
    if (t > 11.39 && !seq.parts[0].pile) stackInBowl(seq.parts, recipe)
    const pouring = work?.pour
    const goal = max(seq.drop, pouring?.dropped ?? 0, (pouring?.weight ?? 0) > 0 ? 0 : step(t, 13.43, 14.48))
    seq.drop = seeking ? goal : min(goal, seq.drop + max(1 / 90, env.dt ?? 1 / 30) * 2.56)
    for (const [i, p] of seq.parts.entries()) {
      const { item } = p
      if (whole) {
        item.userData.part = food.userData.part
        item.position
          .set(p.x - center, 0, 0)
          .applyQuaternion(food.quaternion)
          .add(food.position)
        item.quaternion.copy(food.quaternion)
        item.scale.setScalar(1)
      } else if (t <= 11.39) {
        item.userData.part = 'board'
        item.scale.setScalar(1)
        settle(p, clock, base)
      } else pour(p, i, seq.parts.length, tray, t, clock, env, recipe, seq.drop, seeking)
    }
    splashes(t, recipe, seq, env)
    shadows(seq.parts, step(t, 6.94, 7.19) * (1 - step(t, 11.46, 11.92)))
    if (t >= 7 && t <= 11.39) {
      seq.axis.update(seq.parts)
      if (work) {
        work.cutAt = seq.axis.cutAt
        work.cutX = seq.axis.cutX
      }
    }
    cut(blade, guide, t, recipe, seq, manual, grip)
  }
}
