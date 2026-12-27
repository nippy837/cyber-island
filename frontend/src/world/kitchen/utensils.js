import { MathUtils } from 'three'
import { carryPath, cell, deltaAngle, trace, unit } from '../hand.js'
import { produceSize } from './produceShape.js'

const { clamp, lerp, smoothstep: step } = MathUtils
const { hypot, abs, atan2, max, min } = Math
export const idealHeat = (recipe) => (recipe === 'pumpkinSoup' ? 0.38 : recipe === 'tomatoSoup' ? 0.49 : 0.62)
export const dials = [0.554, 0.886]
export const ingredients = [
  ['herb', 1.279, 0.474],
  ['carrot', 1.273, 0.617],
  ['cream', 1.279, 0.761],
  ['basil', 1.715, 0.512],
  ['seed', 1.718, 0.706],
]
const clampR = (x, z, r) => {
  const scale = r / Math.max(r, hypot(x, z))
  return [x * scale, z * scale]
}

function knife({ view, space, work: w, recipe, send, effect }, start) {
  const size = produceSize(recipe)
  const at = space.screen(size.center, size.base + size.height * 0.53, size.z)
  const right = space.screen(size.center + size.length * 0.5, size.base + size.height * 0.53, size.z)
  const width = max(0.001, abs(right.x - at.x) * 2)
  // 从屏幕竖直下刀，不让俯拍时向下的切割意外改变沿食材长轴选好的位置。
  const edge = (p) => {
    const pos = space.onPlane(p, size.base + size.height * 0.53)
    const x =
      width * view.pixelSize < size.length * 0.18 && pos
        ? pos.x
        : size.center + ((p.x - at.x) / width) * Math.sign(right.x - at.x || 1) * size.length
    return w.cutAt?.(x) ?? 0.5 + (x - size.center) / size.length
  }
  const resistance = recipe === 'pumpkinSoup' ? 1.36 : recipe === 'tomatoSoup' ? 0.92 : 1
  const fall = clamp(0.139 / view.pixelSize, 40, 115) * resistance
  const b = w.blade
  b.u = clamp(edge(start), 0.055, 0.945)
  b.down = b.impact = 0
  let base = start.y,
    cut = false,
    record = trace(start, b.u, 0)
  function move(p) {
    if (cut && p.y < base + fall * 0.17) {
      base = p.y
      record = trace(p, b.u, 0)
      cut = false
    }
    base = min(base, p.y)
    if (!cut) b.u = clamp(edge(p), 0.055, 0.945)
    b.down = unit((p.y - base) / fall)
    if (cut) return
    record.add(p, b.u, b.down)
    if (b.down < 0.91 || record.ms < 70 || record.path.length < 3) return
    cut = true
    const u = record.path.at(-1)[0]
    if (
      w.seams.length >= 8 ||
      w.cuts.length >= 8 ||
      [...w.seams, ...w.cuts].some((v) => Math.abs(u - v) < 0.065 - 0.00001)
    )
      return
    b.down = 1
    b.impact = clamp(195 / (record.ms + 24), 0.38, 1)
    w.cuts.push(u)
    effect('cut', b.impact)
    send(record)
  }
  return move
}

function wash({ view, space, work: w, recipe, send, effect }, start) {
  const { height, depth, length } = produceSize(recipe)
  const hand = w.wash
  // x/深度映射到食材六列四行，与实际污点取样使用同一网格。
  function sample(p) {
    const hit = w.washAt?.(view, p)
    if (hit) return hit
    const q = space.onPlane(p, 0.703 + height * 0.7)
    return q ? [unit(0.5 + (q.x + 1.32) / length), unit(0.5 + (q.z - 0.63) / (depth * 1.03))] : [0.5, 0.5]
  }
  let [u, v] = sample(start),
    record = trace(start, u, v),
    previous = start
  function move(p, final) {
    const [x, y] = sample(p)
    const delta = hypot(x - u, y - v)
    if (hand.tap && delta > 0.001 && p.at > previous.at) {
      hand.x = x * 2 - 1
      hand.y = y * 2 - 1
      hand.roll = clamp(hand.roll + (y - v) * 0.78, -0.98, 0.98)
      hand.speed = unit((delta * 188) / max(6, p.at - previous.at))
      record.add(p, x, y)
      const visibleSteps = Math.ceil(delta * 9)
      for (let i = 0; i <= visibleSteps; i++)
        hand.mask |= cell(lerp(u, x, i / visibleSteps), lerp(v, y, i / visibleSteps))
      hand.wet = unit(hand.wet + delta * 0.22)
      effect('wash', hand.speed)
    }
    u = x
    v = y
    previous = p
    if (final && record.ms >= 100 && record.length >= 0.18) send(record)
  }
  return move
}

function stir({ space, work: w, send, effect }, start) {
  const hand = w.spoon
  const first = space.onPlane(start, 0.935)
  if (!first) return
  const handle = hypot(first.x - 0.72, first.z - 0.51) > 0.236
  const offsetX = handle ? w.tip.x - first.x : 0,
    offsetZ = handle ? w.tip.z - first.z : 0
  let record, last
  function move(p, final) {
    const pos = space.onPlane(p, 0.935)
    if (!pos) return
    const [x, z] = clampR(pos.x + offsetX - 0.72, pos.z + offsetZ - 0.51, 0.156)
    hand.x = x
    hand.z = z
    const u = 0.5 + x / 0.46,
      v = 0.5 + z / 0.46
    if (!record) record = trace(p, u, v)
    else {
      record.add(p, u, v)
      const speed = (hypot(x - last.x, z - last.z) * 1000) / max(4, p.at - last.at)
      if (speed > 0.04) effect('stir', unit(speed * 1.5))
      if (final && record.ms >= 360 && record.path.length >= 6 && record.length > 0.4) send(record)
    }
    last = { x, z, at: p.at }
  }
  move(start)
  return move
}

function turnDial({ space, view, work: w, send, effect }, start, knob) {
  const center = space.screen(knob, 0.563, 0.939)
  const hand = w.heat
  const a = (p) => atan2(p.x - center.x, center.y - p.y)
  let previous = a(start),
    last = start
  const record = trace(start, hand.power, 0.5)
  const radius = clamp(0.055 / view.pixelSize, 18, 80)
  return (p, final) => {
    const angle = a(p)
    const near = hypot(last.x - center.x, last.y - center.y) < radius * 0.37
    const delta = near ? (p.x - last.x + last.y - p.y) / (radius * 2) : deltaAngle(angle - previous)
    const before = hand.power
    hand.power = unit(before + clamp(delta, -1.15, 1.15) / 4.54)
    record.add(p, hand.power, 0.5)
    if (Math.floor(before * 14) !== Math.floor(hand.power * 14)) effect('heat', 0.45)
    previous = angle
    last = p
    if (final && record.ms >= 140 && record.length >= 0.1) send(record)
  }
}

function carry({ space, work: w, send, effect }, start, kind) {
  const pour = kind === 'pour'
  const item = pour ? w.pour : w.ladle
  const anchor = pour ? w.tray : w.tip
  const source = space.screen(anchor.x, anchor.y, anchor.z)
  const end = pour ? space.screen(0.662, 1.105, 0.51) : space.screen(1.5, 0.959, 0.63)
  const route = carryPath(source, end, start)
  const record = trace(start, 0, 0)
  const from = { ...anchor }
  const progress = item.travel,
    priorTilt = item.tilt
  let poured = false
  return (p, final) => {
    const segment = route(p)
    const travel = lerp(progress, 1, segment.travel)
    const tilt = lerp(priorTilt, 1, segment.tilt)
    item.travel = travel
    item.tilt = tilt
    const rise = step(segment.travel, 0, 0.32)
    const arc = Math.sin(segment.travel * Math.PI)
    if (pour) {
      item.x = lerp(from.x, 0.563, segment.travel)
      item.z = lerp(from.z, 0.501, segment.travel)
      item.y = lerp(from.y, 1.138, rise) + 0.079 * arc - 0.041 * (tilt - priorTilt)
      if (tilt > 0.25) item.dropped = max(item.dropped, step(tilt, 0.25, 0.77))
    } else {
      item.x = lerp(from.x, 1.49, segment.travel)
      item.z = lerp(from.z, 0.631, segment.travel)
      item.y =
        lerp(from.y, 1.11, step(segment.travel, 0.02, 0.24)) -
        0.148 * step(segment.travel, 0.52, 1) +
        0.047 * arc
      if (tilt > 0.23) item.filling = max(item.filling, step(tilt, 0.23, 0.78))
    }
    if (tilt > 0.39 && !poured) {
      effect(kind, 0.86)
      poured = true
    }
    record.add(p, travel, tilt)
    if (final && travel >= 0.72 && tilt >= 0.5 && record.ms >= 180) send(record)
  }
}

function garnish({ space, work: w, send, effect }, start, source) {
  const [item, x, z] = source
  const origin = space.onPlane(start, 0.823)
  if (!origin) return
  const dx = x - origin.x,
    dz = z - origin.z
  const part = (w.picked = { item, x, z, angle: 0 })
  const record = trace(start, 0.5 + (x - 1.5) / 0.249, 0.5 + (z - 0.63) / 0.249)
  return (p, final) => {
    const pos = space.onPlane(p, 0.823)
    if (!pos) return
    const x = pos.x + dx,
      z = pos.z + dz
    if (hypot(x - part.x, z - part.z) > 0.001) part.angle = atan2(part.z - z, x - part.x)
    part.x = x
    part.z = z
    const u = 0.5 + (x - 1.5) / 0.249,
      v = 0.5 + (z - 0.63) / 0.249
    record.add(p, u, v)
    if (!final) return
    w.picked = null
    if (hypot(u - 0.5, v - 0.5) > 0.52 || record.ms < 100 || record.length < 0.13 || w.garnish.length >= 6)
      return
    const [localX, localZ] = clampR(u - 0.5, v - 0.5, 0.425)
    const px = localX + 0.5,
      pz = localZ + 0.5
    if (w.garnish.some((a) => hypot(a.x - px, a.y - pz) < 0.069)) return
    const last = record.path.at(-1)
    last[0] = px
    last[1] = pz
    w.garnish.push({ item, x: px, y: pz, angle: part.angle })
    send(record, { item, angle: part.angle })
    effect('garnish', 0.51)
  }
}

export function pickTool({ space, work: w, recipe }, task, start, contact) {
  const near = (x, y, z, r) => space.nearby(start, x, y, z, r, 23)
  if (task === 'wash') {
    if (near(-1.015, 0.844, 0.874, 0.061)) return { kind: 'tap' }
    const { length, height } = produceSize(recipe)
    if (near(-1.32, 0.703 + height * 0.5, 0.63, 0.55 * length) || contact?.part === 'sink')
      return { kind: task }
  }
  if (task === 'cut') {
    const { height } = produceSize(recipe)
    const q = space.onPlane(start, 0.715 + height * 0.49)
    if ((q && abs(q.x + 0.4) < 0.354 && abs(q.z - 0.638) < 0.337) || contact?.part === 'board')
      return { kind: task }
  }
  if (
    task === 'pour' &&
    w.tray &&
    (near(w.tray.x, w.tray.y + 0.074, w.tray.z, 0.207) || contact?.part === 'board')
  )
    return { kind: task }
  if (task === 'stir') {
    // 调火特写下允许手指从刻度外缘起转，尤其是横屏手机。两个旋钮之间留出空隙。
    const reach = w.kind === 'heat' ? 0.117 : 0.075
    for (const knob of dials) if (near(knob, 0.563, 0.939, reach)) return { kind: 'heat', arg: knob }
  }
  if (task === 'stir' || task === 'ladle') {
    const pos = space.onPlane(start, 0.935)
    if (
      (pos && hypot(pos.x - 0.72, pos.z - 0.51) < 0.246) ||
      near(w.handle.x, w.handle.y, w.handle.z, 0.095) ||
      near(w.tip.x, w.tip.y, w.tip.z, 0.119) ||
      contact?.part === 'stove'
    )
      return { kind: task }
  }
  if (task === 'garnish') {
    const source = ingredients.find(([, x, z]) => near(x, 0.743, z, 0.063))
    if (source) return { kind: task, arg: source }
  }
}

export function moveTool(ctx, kind, start, arg) {
  switch (kind) {
    case 'cut':
      return knife(ctx, start)
    case 'wash':
      return wash(ctx, start)
    case 'stir':
      return stir(ctx, start)
    case 'heat':
      return turnDial(ctx, start, arg)
    case 'pour':
    case 'ladle':
      return carry(ctx, start, kind)
    case 'garnish':
      return garnish(ctx, start, arg)
  }
}
