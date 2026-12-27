import * as T from 'three'
import { hasCarrot, isWorking, pantryOf } from '../kitchen/pantry.js'
import { deliveryBasket, doorstep } from './kitchen/delivery.js'
import { createPatioMotion } from './patioMotion.js'
import { catShadow } from './catShadow.js'
import { oval, place } from './shapes.js'
import { model } from './lifeShapes.js'
import { dressKitten } from './wardrobe.js'
import { createCatMotion, leapPose } from './catMotion.js'
import { bridgePoint, initialLanding } from './gardenBridge.js'
import { createNavigation } from './navigation.js'
import { islands, nearestIsland } from './archipelago.js'
import { makeButterfly } from './catMotionButterfly.js'

const { clamp, lerp, smoothstep, smootherstep } = T.MathUtils
const { PI, sin, cos, abs, max, min, hypot, atan2 } = Math
const wet = (weather) => ['rain', 'storm', 'drizzle'].includes(weather)

// 足迹按脚掌的落点生成，固定容量、原位更新，雪停立即清空。旧脚印随时间被新雪覆盖。
function footprints(parent, pathHeight) {
  const source = model(parent, null, 0, 0, 0, (p) => {
    oval(p, 0x8097ae, 0, 0, -0.014, 0.041, 0.006, 0.032)
    for (const s of [-1, 0, 1]) oval(p, 0x7c91aa, s * 0.036, 0, 0.038 - abs(s) * 0.013, 0.014, 0.006, 0.017)
  })
  source.removeFromParent()
  const capacity = 18
  const marks = place(parent, new T.InstancedMesh(source.geometry, source.material, capacity), 0, 0, 0)
  marks.raycast = () => {}
  marks.frustumCulled = false
  marks.visible = false
  const trail = Array.from({ length: capacity }, () => ({ time: -20, obj: new T.Object3D() }))
  let index = 0,
    previous = 0
  return (cat, now, snow, landing, step) => {
    if (!snow) {
      if (marks.visible) for (const mark of trail) mark.time = -20
      previous = 0
      marks.visible = false
      return
    }
    if (landing && ((previous <= 0 && step > 0) || (previous >= 0 && step < 0))) {
      const side = step > 0 ? 1 : -1
      const mark = trail[index++ % capacity]
      const { x, y, z } = cat.position
      const a = cat.rotation.y
      const px = x + 0.073 * side * cos(a) + 0.039 * sin(a)
      const pz = z - 0.073 * side * sin(a) + 0.039 * cos(a)
      const h = pathHeight(px, pz)
      if (abs(y - h) < 0.081) {
        // 只在脚掌落地时采样一次石面的坡度。爪印留在原处，不随脚尖转向。
        const pitch = atan2(pathHeight(px, pz - 0.043) - pathHeight(px, pz + 0.043), 0.086)
        const roll = atan2(pathHeight(px + 0.043, pz) - pathHeight(px - 0.043, pz), 0.086)
        mark.obj.position.set(px, h + 0.008, pz)
        mark.obj.rotation.set(pitch, a + 0.064 * side, roll, 'ZXY')
        mark.time = now
      }
    }
    previous = step
    marks.count = 0
    for (const { time, obj } of trail) {
      const age = now - time
      if (age > 8) continue
      obj.scale.setScalar(1 - smoothstep(age, 4.5, 8))
      obj.updateMatrix()
      marks.setMatrixAt(marks.count++, obj.matrix)
    }
    marks.visible = marks.count > 0
    if (marks.visible) marks.instanceMatrix.needsUpdate = true
  }
}

function butterfly(parent) {
  const { insect: body, beat } = makeButterfly(parent)
  body.visible = false
  return (t, x, y, z, amount) => {
    body.visible = amount > 0.005
    if (!body.visible) return
    body.position.set(
      x + 0.558 * sin(t * 1.68),
      y + 0.837 + 0.102 * cos(t * 3.22),
      z + 0.333 + 0.173 * cos(t * 1.7),
    )
    body.scale.setScalar(amount)
    body.rotation.z = 0.27 * sin(t * 2.62)
    body.rotation.y = 0.513 * cos(t * 1.51)
    body.rotation.x = -0.281 + 0.153 * cos(t * 2.31)
    beat(t)
    return body.position
  }
}

// 保留可编辑的房屋、船和座椅锚点。走路与日常表演分开，天气、新物件和触摸可以打断闲逛。
export function createOutdoorCat(scene, cat, spots, applyLook, anchors = {}) {
  const actor = createCatMotion(cat)
  const vessel = anchors.boat?.getObjectByName('boatHull')
  const { throne, garden, plots, jetty, umbrella, towel } = anchors
  const house = anchors.house ?? cat.parent.getObjectByName('houseAnchor')
  const landing = () => garden?.userData.bridge || initialLanding
  const birds = []
  scene.parent?.traverse((o) => {
    if (o.userData.part === 'gull') birds.push(o)
  })
  const local = new T.Vector3()
  const stops = { ...structuredClone(spots), seat: [0, 0, 0] }
  const shadow = catShadow(scene)
  const nav = createNavigation()
  const patio=createPatioMotion(cat,shadow,actor,anchors,nav,settle)
  const tracks = footprints(scene, nav.height)
  const flutter = butterfly(scene)
  const drive = { yaw: 0, speed: 0, load: 0, jump: 0 }
  let current = 'home',
    route = [],
    progress = 0,
    pace = 0,
    pause = 7
  let weather, dark, personality, bond, boat, season, hour, identity, greetAt
  let seatReady = false,
    seated = false
  let intent = '',
    watchTime = 0,
    loop = 0,
    arrival = 0
  let bird,
    viewYaw = 0
  let harvestAge = -1,
    previousYaw = 0
  const previousPosition = new T.Vector3()
  const returning = { yaw: 0, speed: 0, busy: true }
  const bridge = { yaw: 0.75, speed: 0, busy: true, carrot: 1, pitch: -0.101 }

  let destination = null,
    order,
    produce,
    carry = 0,
    carryTime = 0,
    refuge
  let initialized = false,
    working = false,
    returningMeal = false
  const special = (id) => id === 'seat' || id === 'boat'
  const here = () => (harvestAge >= 0 ? previousPosition : cat.position)
  function spot(id) {
    if (id === 'boat' && vessel) vessel.localToWorld(local.set(-0.413, 0.457, 0.164)).toArray(stops.boat)
    if (id === 'seat' && throne) throne.localToWorld(local.set(0, 0.512, 0.155)).toArray(stops.seat)
    if (id === 'porch' && house) house.localToWorld(local.set(-0.061, 0.126, 1.328)).toArray(stops.porch)
    if (id === 'pier' && jetty) jetty.localToWorld(local.set(0.015, 0.34, 1.48)).toArray(stops.pier)
    if (id === 'flowers' && plots) plots.localToWorld(local.set(-0.51, 0, 0.76)).toArray(stops.flowers)
    if (id === 'umbrella' && umbrella)
      umbrella.localToWorld(local.set(0.116, 0.035, 0.34)).toArray(stops.umbrella)
    if (id === 'towel' && towel) towel.localToWorld(local.set(0, 0.048, 0)).toArray(stops.towel)
    return stops[id]
  }

  function ground({ x, z }) {
    return [x, nav.height(x, z), z]
  }

  function motion() {
    const { x, y, z } = cat.position
    const region = nav.area(x, z) ?? nearestIsland(x, z)
    return { x, y, z, yaw: cat.rotation.y, moving: patio.active?patio.moving:harvestAge < 0 && route.length > 0, region, destination }
  }

  // 中途折返就从脚下重新规划。椅子、船只的最后一跳是专门的短动作，不能当成普通通道。
  function go(target, rest = '', requested = null) {
    if (!initialized || working || patio.working || patio.locked()) return false
    if(patio.active)patio.clear()
    const id = typeof target === 'string' ? target : 'point'
    const [x, , z] = id === 'point' ? [target.x, 0, target.z] : spot(id)
    let goal
    if (id === 'seat') {
      const p = throne.localToWorld(local.set(0, 0, 0.875))
      goal = nav.closest(p.x, p.z, 0.62)
    } else goal = nav.closest(x, z, id === 'boat' ? 1.72 : 1.8)
    if (!goal || (special(id) && !nav.clear(goal.x, goal.z, x, z, id === 'seat' ? 'throne' : 'boat')))
      return false
    const hopping = !!route.length && (special(current) || special(route[0]))
    const last = hopping ? route[0] : current
    const leaving = special(last)
    const start = leaving ? refuge : hopping ? { x: stops[last][0], z: stops[last][2] } : here()
    if (!start) return false
    const points = nav.route(start, goal)
    if (!points) return false
    const next = []
    if (hopping) {
      // 保存尚在空中的一段，落地以后再转向。
      if (leaving) {
        stops.launch = stops[current]
        current = 'launch'
        next.push(last)
      } else {
        stops.landing = stops[last]
        next.push('landing')
      }
    } else if (!leaving && (route.length || (current !== 'porch' && current !== 'towel'))) {
      current = 'start'
      stops.start = ground(start)
      progress = 0
    }
    if (leaving) points.unshift(start)
    points.forEach((point, i) => {
      const key = !special(id) && i === points.length - 1 ? id : 'step' + i
      if (key === 'point' || key.startsWith('step')) stops[key] = ground(point)
      else if (point.x !== x || point.z !== z) {
        stops.nearby = ground(point)
        next.push('nearby')
        return
      }
      next.push(key)
    })
    if (special(id)) {
      refuge = goal
      next.push(id)
    }
    returningMeal = rest === 'delivery'
    route = next
    seated = id === 'seat'
    intent = rest
    destination = requested
    order = target
    arrival = carryTime = 0
    bird = null
    pause = 7 + Math.random() * 7
    return true
  }

  function walkTo(x, z) {
    const region = nav.area(x, z)
    if (!islands[region]) return false
    endHarvest()
    return go({ x, z }, '', region)
  }
  function travel(id) {
    if (!Object.hasOwn(islands, id)) return false
    return walkTo(...islands[id].arrival)
  }
  function kitchenTrip(id, instant = false) {
    if (!initialized || working || patio.working || patio.locked()) return false
    if(patio.active)patio.clear()
    endHarvest()
    const toCart = id === 'food'
    const gate = doorstep(nav, toCart ? anchors.foodCart : house, toCart)
    const [x, z] = islands[id].arrival
    const end = gate ?? nav.landing(x, z)
    if (instant) {
      settle('home', end)
      return true
    }
    if (!toCart && !cat.userData.rig.basket) deliveryBasket(cat.userData.rig)
    const why = toCart ? 'cooking' : 'delivery'
    return go(end, why, id) || go({ x, z }, why, id)
  }
  function summon() {
    if (!seatReady || !throne?.visible) return null
    return go(seated ? 'home' : 'seat') ? seated : null
  }

  // 与菜园共用桥板尺寸。主岛的行路进度暂停，入场只在栈桥上走三步，不穿过树林和房子。
  function endHarvest() {
    if (harvestAge < 0) return
    cat.position.copy(previousPosition)
    cat.scale.setScalar(1)
    shadow.scale.set(1, 1, 1)
    harvestAge = -1
    actor.reset(previousYaw)
  }

  function harvest(dt, still) {
    const t = (harvestAge = still ? 1.128 : harvestAge + dt)
    if (t >= 4.48) {
      endHarvest()
      return false
    }
    const away = t >= 0.135 && t < 4.254
    const scale = away
      ? smoothstep(t, 0.135, 0.35) * (1 - smoothstep(t, 4.013, 4.254))
      : t < 0.135
        ? 1 - smoothstep(t, 0, 0.135)
        : smoothstep(t, 4.254, 4.48)
    cat.scale.setScalar(max(0.001, scale))
    if (away) {
      const u = clamp((t - 0.46) / 1.548, 0, 1)
      const line = smootherstep(u, 0, 1)
      const frame = landing()
      const { x, y, z } = bridgePoint(frame, local, 0.369 - 0.386 * line, 0.091 - 0.185 * line)
      bridge.jump = bridge.load = bridge.stretch = 0
      leapPose(bridge, t, 0.107, 0.383, 0.16)
      leapPose(bridge, t, 2.535, 0.47, 0.218)
      bridge.air = bridge.stretch
      bridge.carryTime = t
      bridge.yaw = frame.face - (still ? 0.157 : 0.352 * (1 - smootherstep(t, 1.443, 2.119)))
      bridge.gaze = frame.face
      bridge.speed = still ? 0 : ((30 * 0.467) / 1.548) * u * u * (1 - u) * (1 - u)
      const p = actor.tick(dt, still, bridge)
      cat.position.set(x, y + p.jump, z)
      shadow.position.set(x, y + 0.003, z)
      shadow.rotation.set(0, p.yaw, 0)
      shadow.setPosture(p.rest)
      shadow.scale.set(scale, 1, scale)
      shadow.material.opacity = 0.776 * (1 - smoothstep(p.jump, 0, 0.41))
    } else {
      cat.position.copy(previousPosition)
      if (t >= 4.254) {
        returning.yaw = previousYaw
        actor.tick(dt, false, returning)
        shadow.position.copy(previousPosition)
      }
      shadow.scale.set(scale, 1, scale)
    }
    return true
  }
  function react(id, direction) {
    if (id === 'towel' && towel?.visible) return go(id, dark ? 'sleep' : 'nap')
    if (id === 'stroke') return actor.react(id, direction)
    if (id === 'harvestEnd') return endHarvest()
    if (id === 'harvest') {
      if(patio.working||patio.locked())return
      if(patio.active)patio.clear()
      if (harvestAge < 0) {
        previousPosition.copy(cat.position)
        previousYaw = cat.rotation.y
      }
      harvestAge = harvestAge >= 0.135 && harvestAge < 4.254 ? 0.507 : 0
      actor.reset(landing().face - 0.352)
      flutter(0, 0, 0, 0, 0)
      return
    }
    if (id === 'pet' || id === 'cat') {
      actor.react('pet')
      if (!seated && intent !== 'shelter') intent = ''
      pause = max(pause, 2)
      return
    }
    if (id === 'watch' || id === 'chase') {
      intent = id
      arrival = 0
      bird = null
      pause = 6
      return
    }
    if (id === 'welcome' && !seated) go('gate', 'welcome')
    else {
      if (intent !== 'shelter') intent = ''
      pause = max(pause, 5)
    }
    actor.react(id)
  }

  // 下雨时在当前岛上找屋檐。天气预览不能把留在美食岛的猫悄悄送回家。
  function shelter() {
    const { x, z } = here()
    if (nearestIsland(x, z) === 'food') {
      const cart = anchors.foodCart
      if (!cart) return
      const pos = cart.localToWorld(local.set(-0.13, 0, 0.923))
      return go({ x: pos.x, z: pos.z }, 'shelter')
    }
    if (house?.visible !== false) return go('porch', 'shelter')
    if (umbrella?.visible && nearestIsland(umbrella.position.x, umbrella.position.z) === 'home')
      return go('umbrella', 'shelter')
  }

  function choose() {
    pause = 3
    if (wet(weather)) return shelter()
    if (nav.area(cat.position.x, cat.position.z) === 'food') {
      const { arrival, districts } = islands.food
      const [x, z] = [arrival, districts.promenade, districts.queue, districts.dining][loop++ % 4]
      return go({ x, z }, dark ? 'nap' : 'watch')
    }
    if (seated) return
    const sunny = !dark && weather === 'clear'
    loop++
    if ((personality === 'clingy' || bond >= 7) && loop % 3 === 1) {
      // 从可走的小径中选择最靠近当前镜头的一段。镜头转到岛后也不会直穿房子。
      let nearest = -Infinity,
        target = 'gate'
      for (const id of ['home', 'gate', 'dune', 'flowers']) {
        const [x, , z] = spot(id)
        const distance = sin(viewYaw) * x + cos(viewYaw) * z
        if (distance > nearest) {
          nearest = distance
          target = id
        }
      }
      go(target, 'approach')
      return
    }
    // 让每种性格都偶尔去追蝶、看海鸟，保留性格对其余目的地的偏好。
    if (!dark && loop % 5 === 2) return go('pier', 'watch')
    if (sunny && season !== 'winter' && loop % 5 === 1) return go('flowers', 'chase')
    const choices = ['home', 'gate', 'flowers', 'towel', 'umbrella']
    if (personality === 'foodie') choices.push('watch', 'pier', 'pier')
    if (personality === 'cool') choices.push('towel', 'umbrella')
    if (personality === 'shy') choices.push('porch', 'home')
    if (personality === 'playful') choices.push('flowers', 'flowers', 'sand')
    if (hour >= 16 && hour < 20) choices.push('pier', 'pier', 'pier')
    if (dark) choices.push('porch', 'home', 'umbrella')
    if (boat && (personality === 'playful' || Math.random() < 0.48)) choices.push('boat', 'boat')
    const onward = choices.filter(
      (id) =>
        id !== current && !(id === 'porch' && house?.visible === false) && anchors[id]?.visible !== false,
    )
    const target = onward[Math.floor(Math.random() * onward.length)]
    let activity = ''
    if (target === 'flowers' && sunny && season !== 'winter') activity = 'chase'
    else if (['pier', 'watch'].includes(target)) activity = 'watch'
    else if (weather !== 'snow' && ['towel', 'umbrella', 'boat'].includes(target))
      activity = dark ? 'sleep' : 'nap'
    go(target, activity)
    if (personality === 'playful') pause *= 0.75
  }
  function settle(id, position) {
    const [x, , z] = spot(id)
    const anchor = position ?? { x, z }
    const safe = nav.landing(anchor.x, anchor.z)
    current = !position && safe.x === x && safe.z === z ? id : 'start'
    if (current === 'start') stops.start = ground(safe)
    here().fromArray(stops[current])
    destination = null
    returningMeal = false
    seated = false
    intent = ''
    route = []
    pause = 8
    progress = pace = arrival = carry = 0
  }

  function sync(state, now, night, sky, own, incidental) {
    const life = state.life || {}
    const who =
      (own ? 'owner' : state.trial ? 'trial' : (state.username ?? state.owner ?? state.name ?? 'visitor')) +
      '/' +
      (state.expedition || '')
    const changed = nav.sync(state, incidental)
    initialized = true
    produce = hasCarrot(state) || (!Object.keys(pantryOf(state)).length && !!state.farm?.produce)
    const offDuty = working && !isWorking(state)
    working = isWorking(state)
    cat.visible = shadow.visible = !working
    boat = state.placed.includes('boat')
    seatReady = own && state.placed.includes('throne')
    applyLook(cat, life.catLook)
    dressKitten(cat, state.placed)
    const switched=identity !== who
    if (switched) {
      endHarvest()
      identity = who
      weather = undefined
      loop = 0
      settle('home')
      actor.reset(viewYaw)
      tracks(cat, 0, false)
    } else if (changed) {
      const resume = route.length > 0 || special(current)
      const rest = intent,
        target = destination
      const speed = pace,
        holding = carry,
        age = carryTime
      settle('home', here())
      if (
        resume &&
        !(order === 'boat' && !boat) &&
        !(order === 'seat' && !seatReady) &&
        go(order, rest, target)
      ) {
        pace = speed
        carry = holding
        carryTime = age
      }
    }
    patio.sync(state,now,changed || switched)
    if(patio.working || patio.active)return
    if (offDuty && state.rules && !state.expedition) kitchenTrip('food', true)
    const next = sky.weather
    if (
      (own || state.trial) &&
      life.greetAt &&
      greetAt !== life.greetAt &&
      Math.abs(now - life.greetAt) < 60000
    ) {
      greetAt = life.greetAt
      settle(house?.visible === false ? 'home' : 'porch')
      if (wet(next)) actor.react('welcome')
      else react('welcome')
    }
    if (!seated && !destination && weather !== next && wet(next)) {
      shelter()
    } else if (!destination && weather !== next && wet(weather)) {
      intent = ''
      pause = 1.42
    }
    if (!seated && weather !== next && next === 'snow') pause = min(1.27, pause)
    weather = next
    dark = night
    season = sky.season
    personality = life.personality
    bond = life.bond || 0
    hour = (Math.floor(now / 3600000) + 8) % 24
  }

  // 材质、网格与帧循环内的临时向量都复用，不为每一步创建补间或事件计时器。
  function tick(time, dt, still, yaw = 0) {
    if(patio.tick(time,dt,still))return
    if (working) return
    viewYaw = yaw
    if (harvestAge >= 0 && harvest(dt, still)) {
      tracks(cat, time, !still && weather === 'snow', false, 0)
      return
    }
    if (still && !destination) {
      if (route.length) current = route.at(-1)
      route = []
      intent = ''
      progress = pace = 0
    }
    if (!still && !seated && !route.length && !actor.stroking && !actor.active && (pause -= dt) <= 0) choose()
    const next = route[0]
    const bySeat = current === 'seat' || next === 'seat'
    const aboard = current === 'boat' || next === 'boat'
    if (aboard) spot('boat')
    if (bySeat) spot('seat')
    const from = stops[current],
      to = stops[next] || from
    const dx = to[0] - from[0],
      dz = to[2] - from[2]
    const distance = max(0.01, hypot(dx, dz))
    const moving = !!next
    const crossing = moving && (bySeat || aboard)
    const damp = 1 - Math.exp(-dt * 9.71)
    const rain = wet(weather)
    const targetSpeed = destination
      ? 1.63
      : bySeat
        ? max(1.72, distance / 1.71)
        : aboard
          ? 2.51
          : rain
            ? 2.03
            : intent === 'welcome' || intent === 'approach'
              ? 1.26
              : personality === 'playful'
                ? 1.29
                : 0.79
    if (moving) {
      const slow =
        route.length === 1 && !crossing
          ? lerp(0.35, 1, smoothstep((1 - progress) * distance, 0.005, 0.265))
          : 1
      const stopped =
        !still &&
        !crossing &&
        (actor.stroking || actor.active === 'gift' || (!destination && actor.active === 'curious'))
      pace = lerp(pace, stopped ? 0 : targetSpeed * slow, damp)
      progress = min(1, progress + (pace * dt) / distance)
      arrival = 0
    } else {
      pace = 0
      arrival += dt
    }
    const groundTurn = atan2(dx, dz)
    const hop = bySeat ? min(1, 1.27 / distance) : 1
    const fromSeat = current === 'seat'
    const jumpProgress = fromSeat ? progress / hop : (progress + hop - 1) / hop
    let ground = lerp(from[1], to[1], bySeat ? clamp(jumpProgress, 0, 1) : progress)
    let x = from[0] + dx * progress,
      z = from[2] + dz * progress
    if (!bySeat && !aboard) {
      ground = nav.height(x, z)
      for (const key of ['porch', 'towel']) {
        if (current !== key && next !== key) continue
        const [px, py, pz] = stops[key]
        ground = lerp(ground, max(ground, py), 1 - smoothstep(hypot(px - x, pz - z), 0.055, 0.28))
      }
    }

    drive.jump = drive.load = drive.stretch = drive.air = 0
    if (crossing) {
      const flight = (hop * distance) / targetSpeed
      leapPose(drive, jumpProgress * flight, 0, flight, aboard ? 0.687 : 0.45)
    }
    const onSeat = current === 'seat' && !next
    drive.yaw = onSeat ? throne.rotation.y : moving ? groundTurn : viewYaw
    drive.gaze = undefined
    drive.pitch = -0.117
    // 过桥时短暂望向玩家，脚仍沿木板前进，镜头平移不会改变实际航向。
    if (moving && destination && nav.area(x, z) === 'boardwalk') {
      const delta = atan2(sin(viewYaw - groundTurn), cos(viewYaw - groundTurn))
      const glance = smoothstep(progress, 0.16, 0.4) * (1 - smoothstep(progress, 0.62, 0.86))
      drive.gaze = groundTurn + clamp(delta, -0.43, 0.43) * glance
      drive.pitch -= 0.118 * glance
    }
    drive.reach = drive.curious = 0
    drive.speed = moving ? pace : 0
    const delivering = (destination === 'food' && produce) || (destination === 'home' && returningMeal)
    cat.userData.rig.carryBasket = returningMeal
    carry = lerp(carry, Number(delivering), damp)
    drive.carrot = carry
    carryTime += dt
    drive.carryTime = carryTime
    drive.rest = ''
    drive.busy = moving
    if (actor.stroking || actor.active === 'gift' || (!destination && actor.active === 'curious'))
      drive.yaw = viewYaw
    if (!moving && !still && !actor.stroking) {
      if (intent === 'nap' || intent === 'sleep') drive.rest = intent
      if (intent === 'shelter') {
        drive.yaw = current === 'porch' ? (house?.rotation.y ?? viewYaw) + 0.569 : viewYaw
        drive.rest = current === 'porch' ? 'shelter' : dark ? 'sleep' : 'nap'
      }
      if (intent === 'approach' || intent === 'welcome') {
        drive.curious = 0.685 * sin(min(PI, arrival * 1.38))
        if (intent === 'approach' && arrival > 2.46) intent = ''
      }
      if (intent === 'watch') {
        if (!bird && birds.length) {
          let best = Infinity
          for (const gull of birds) {
            const r = gull.position.distanceToSquared(cat.position)
            if (r < best) {
              bird = gull
              best = r
            }
          }
        }
        drive.gaze = bird
          ? atan2(bird.position.x - x, bird.position.z - z)
          : viewYaw + 0.57 * sin(time * 0.79)
        drive.pitch = bird
          ? -clamp(
              atan2(bird.position.y - ground - 0.47, hypot(bird.position.x - x, bird.position.z - z)),
              0.12,
              0.78,
            )
          : -0.465
        drive.yaw = drive.gaze - 0.173 * sin(time)
        drive.curious = 0.713 * sin(min(PI, arrival * 0.763))
        drive.busy = true
      }
    }
    const chase = !moving && intent === 'chase' && !still && !actor.stroking
    watchTime = chase ? watchTime + dt : 0
    const amount = chase ? smoothstep(watchTime, 0, 0.442) * smoothstep(pause, 0, 0.52) : 0
    const bug = flutter(watchTime, x, ground, z, amount)
    if (bug) {
      const f = watchTime
      const dx = 0.182 * sin((f - 0.273) * 1.68) * amount
      const dz = 0.136 * sin(f * 1.542) * amount
      if (nav.walkable(x + dx, z + dz)) {
        x += dx
        z += dz
        ground = nav.height(x, z)
      }
      drive.speed = 0.33 * abs(cos(f * 1.68))
      drive.gaze = atan2(bug.x - x, bug.z - z)
      drive.yaw = drive.gaze * 0.399 + viewYaw * 0.32
      drive.pitch = -0.344
      drive.reach = 0.724 * smoothstep(sin(f * 3.09), 0.056, 0.983)
      drive.busy = true
      leapPose(drive, f % 3.16, 1.122, 0.431, 0.164)
    }
    drive.air = drive.stretch
    const finish = route.length === 1 && progress >= 1
    if (still && finish) {
      drive.yaw = viewYaw
      drive.carrot = carry = 0
    }
    const p = actor.tick(dt, still && (!destination || finish), drive)
    cat.position.set(x, ground + p.jump, z)
    shadow.position.set(x, ground + 0.002, z)
    if (crossing || bySeat || aboard) shadow.rotation.set(0, p.yaw, 0)
    else {
      const pitch = atan2(nav.height(x, z - 0.083) - nav.height(x, z + 0.083), 0.166)
      const roll = atan2(nav.height(x + 0.083, z) - nav.height(x - 0.083, z), 0.166)
      shadow.rotation.set(clamp(pitch, -0.43, 0.43), p.yaw, clamp(roll, -0.43, 0.43), 'ZXY')
    }
    shadow.setPosture(p.rest)
    shadow.material.opacity = 0.741 * (1 - smoothstep(p.jump, 0, 0.84))
    tracks(
      cat,
      time,
      !still && weather === 'snow',
      moving && !crossing && p.jump < 0.006 && ground > 0.598,
      p.step,
    )
    if (progress >= 1) {
      current = route.shift()
      progress = 0
      if (!route.length) {
        destination = null
        pace = 0
      }
    }
  }
  function visitPatio(...args){
    if(!initialized||working||patio.working||patio.locked())return false
    endHarvest()
    if(!patio.active)settle('home',cat.position)
    return patio.start(...args)
  }
  return { nav, patio, visitPatio, sync, tick, react, summon, travel, walkTo, motion, kitchenTrip }
}
