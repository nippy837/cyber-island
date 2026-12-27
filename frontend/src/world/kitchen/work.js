import { MathUtils, Vector3 } from 'three'
import { handSpace } from '../hand.js'
import { actionAt } from '../../kitchen/recipe.js'
import { utensilSound } from '../../shell/sound.js'
import { idealHeat, pickTool, moveTool } from './utensils.js'
const { lerp, clamp, smoothstep: step } = MathUtils

const shots = {
  wash: 'wash',
  cut: 'slice',
  pour: 'pour',
  stir: 'stir',
  heat: 'heat',
  ladle: 'ladle',
  garnish: 'garnish',
}
const hold = { wash: 3.39, cut: 7.58, pour: 12.42, stir: 15.59, heat: 15.59, ladle: 26.09, garnish: 28.62 }
const tips = {
  wash: '来回搓洗泥点，轻点龙头开关水流',
  cut: '对准食材向下划，换个位置再切一刀',
  pour: '拖小碗到锅上方，再往前推一点',
  stir: '按住木勺或汤面，沿锅画圈',
  heat: '沿着旋钮转，金色指针朝向绿点',
  ladle: '从锅里舀一勺，拖到碗上方再往前推',
  garnish: '拖小料到汤面，松手摆好',
}
const axis = { cut: 'blade', stir: 'spoon' }
const phaseOf = (kind) => (kind === 'heat' ? 'stir' : kind)
const restore = (recipe) => ({
  blade: { u: 0.5, down: 0, weight: 0, impact: 0 },
  wash: { x: 0, y: 0, roll: 0, wet: 0, tap: 1, speed: 0, mask: 0, weight: 0 },
  pour: { x: -0.368, y: 0.92, z: 0.541, tilt: 0, dropped: 0, travel: 0, weight: 0 },
  spoon: { x: 0, z: 0, weight: 0 },
  heat: { power: idealHeat(recipe), weight: 0 },
  ladle: { x: 0.72, y: 0.903, z: 0.51, travel: 0, tilt: 0, filling: 0, level: 0, weight: 0 },
  tip: new Vector3(0.72, 0.903, 0.51),
  handle: new Vector3(0.26, 1.104, 0.479),
  cuts: [],
  seams: [],
  garnish: [],
  picked: null,
  flow: 0,
  smile: 0,
})
const toolKeys = ['wash', 'cut', 'pour', 'stir', 'heat', 'ladle']
export function kitchenWork(view, { onWork, onInstruction }) {
  const space = handSpace(view)
  let work = restore(),
    job,
    paused = false,
    active,
    selected,
    until = 0,
    task,
    t,
    clock = 0
  let engagedAt = 0
  const requested = new Set()
  const quiet = () => {
    selected = null
    onInstruction('')
  }
  function release() {
    active = null
    until = 0
    work.picked = null
    quiet()
  }
  function sync(next, frozen, decor) {
    const thanked = job?.id === next?.id && next?.work?.helped?.some((k) => !job?.work?.helped?.includes(k))
    if (job?.id !== next?.id) {
      release()
      requested.clear()
      work = restore(next?.recipe)
      work.jobId = next?.id
    }
    job = next
    paused = frozen
    if (!job) work.garnish = decor || []
    if (paused) release()
    const state = next?.work
    if (!state) return
    if (thanked) work.smile = 1.23
    for (const phase of state.begun || []) requested.add(phase)
    work.wash.mask |= state.washMask || 0
    work.wash.wet = Math.max(work.wash.wet, (state.washMs || 0) / 550)
    for (const u of state.cuts || []) if (!work.cuts.some((x) => Math.abs(x - u) < 0.065)) work.cuts.push(u)
    if (state.garnish && state.garnish.length >= work.garnish.length) work.garnish = [...state.garnish]
    if (state.helped?.includes('pour')) {
      work.pour.dropped = 1
      if (!work.pour.weight) work.pour.travel = work.pour.tilt = 1
    }
    if (state.helped?.includes('ladle')) {
      work.ladle.filling = 1
      if (!work.ladle.weight) work.ladle.level = work.ladle.travel = work.ladle.tilt = 1
    }
  }
  function select(kind) {
    const phase = phaseOf(kind)
    if (!job || paused || task !== phase) return false
    if (!requested.has(phase)) {
      requested.add(phase)
      onWork({ id: job.id, kind, begin: true })
    }
    if (selected !== kind) engagedAt = clock
    selected = kind
    onInstruction(tips[kind])
    until = clock + 1350
    return true
  }
  function begin(start, pointerType, hit, focus) {
    if (!job || paused || !task) return
    const ctx = { space, view, work, recipe: job.recipe }
    const picked = pickTool(ctx, task, start) || pickTool(ctx, task, start, hit(start))
    if (!picked) return
    const faucet = picked.kind === 'tap'
    const kind = faucet ? 'wash' : picked.kind
    const token = { kind }
    active = token
    const id = job.id
    let drag,
      used = false
    ctx.send = (record, extras) => {
      if (record.path.length < 3 || active !== token || id !== job?.id) return
      if (job.work?.helped?.includes(kind) && !['cut', 'wash', 'garnish'].includes(kind)) return
      onWork({ id, kind, path: record.path, ...extras })
    }
    ctx.effect = (type, strength) => utensilSound(type, strength, pointerType === 'touch')
    function move(point, final = false) {
      if (active !== token || faucet) return
      if (!used) {
        if (Math.hypot(point.x - start.x, point.y - start.y) < 4) return
        used = true
        // 先确定为真实拖动，再锁住当前投影；轻点只负责取景。
        view.grab()
        select(kind)
        const hand = work[axis[kind] || kind]
        if (hand) hand.weight = 1
        drag = moveTool(ctx, kind, start, picked.arg)
      }
      drag?.(point, final)
    }
    return {
      move,
      end(point, canceled) {
        if (active !== token) return
        if (!canceled) {
          move(point, true)
          if (faucet) {
            select('wash')
            work.wash.tap = 1 - work.wash.tap
            work.wash.weight = 1
            ctx.effect('heat', 0.4)
          } else if (!used) focus(kind)
        }
        active = null
        work.picked = null
        until =
          clock +
          (canceled ? 0 : faucet ? 2400 : used ? (kind === 'cut' ? 820 : kind === 'heat' ? 1280 : 620) : 1600)
        if (canceled) quiet()
      },
    }
  }
  function tick(now, seconds, dt, still) {
    clock = now
    const action = job && !paused && actionAt(seconds)
    task = action?.[2]
    if (selected && task !== phaseOf(selected)) release()
    if (active && task !== phaseOf(active.kind)) active = null
    work.kind = selected
    work.task = task
    const easing = still ? 1 : 1 - Math.exp(-dt * 10)
    const direct = active || clock < until
    // 松手后将当前姿态交回骨骼，不重建食材，不清空已摆好的配料。
    for (const kind of toolKeys) {
      const body = work[axis[kind] || kind]
      const engaged = selected === kind && direct
      if (!engaged) body.weight *= 1 - easing
      if (body.weight < 0.004) body.weight = 0
    }
    work.blade.impact *= Math.exp(-dt * 14)
    if (!active && work.blade.weight && clock >= until - 630) work.blade.down *= Math.exp(-dt * 11)
    work.wash.speed *= Math.exp(-dt * 7)
    const heat = work.heat
    if (!heat.weight) heat.power = idealHeat(job?.recipe)
    else if (!direct || selected !== 'heat')
      heat.power = lerp(heat.power, idealHeat(job?.recipe), 0.43 * easing)
    const ladle = work.ladle
    ladle.level = lerp(ladle.level, ladle.filling, still ? 1 : 1 - Math.exp(-dt * 5.7))
    if (ladle.level > 0.998) ladle.level = 1
    work.smile = Math.max(0, work.smile - dt)
    if (selected && task === phaseOf(selected)) {
      const [start, end] = action
      t = lerp(seconds, clamp(seconds, hold[selected], end - 0.1), step((clock - engagedAt) / 1000, 0, 0.28))
      t = clamp(t, start, end)
    } else {
      // 收起指引、手动平移或刷新时，前一道工序已经交出的工具不会再回到原位。
      t = requested.has(task) ? Math.max(seconds, hold[task]) : seconds
    }
    return { work, elapsed: t, shot: selected && shots[selected], dragging: !!active }
  }
  return {
    select,
    begin,
    sync,
    tick,
    release,
    quiet,
    get selected() {
      return selected
    },
    get holding() {
      return !!active
    },
  }
}
