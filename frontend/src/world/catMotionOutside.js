import * as T from 'three'
import { catShadow } from './catShadow.js'
import { oval, place } from './shapes.js'
import { model } from './lifeShapes.js'
import { dressKitten } from './wardrobe.js'
import { createCatMotion, leapPose } from './catMotion.js'
import { pathHeight } from './footpath.js'
import { makeButterfly } from './catMotionButterfly.js'

const { clamp, lerp, smoothstep, smootherstep } = T.MathUtils
const { PI, sin, cos, abs, max, min, hypot, atan2 } = Math
const wet = (weather) => ['rain', 'storm', 'drizzle'].includes(weather)

// 足迹按脚掌的落点生成，固定容量、原位更新，雪停立即清空。旧脚印随时间被新雪覆盖。
function footprints(parent) {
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
      z + 0.333 + 0.173 * cos(t * 1.7)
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
export function createOutdoorCat(scene, cat, spots, path, applyLook) {
  const actor = createCatMotion(cat)
  const vessel = cat.parent.children.find((o) => o.userData.part === 'boat')
  const throne = cat.parent.children.find((o) => o.userData.part === 'throne')
  const house = cat.parent.getObjectByName('houseAnchor')
  const birds = []
  scene.parent?.traverse((o) => {
    if (o.userData.part === 'gull') birds.push(o)
  })
  const local = new T.Vector3()
  const stops = { ...spots, boat: [...spots.boat], porch: [...spots.porch], seat: [0, 0, 0] }
  const shadow = catShadow(scene)
  const tracks = footprints(scene)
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

  // 新指令在当前路段结束后转向，避免行进中途跳回节点。
  function go(target, rest = '') {
    const next = route[0]
    route = next ? [next, ...path(next, target)] : path(current, target)
    intent = rest
    arrival = 0
    bird = null
    pause = 7 + Math.random() * 7
  }
  function summon() {
    if (!seatReady || !throne?.visible) return null
    seated = !seated
    go(seated ? 'seat' : 'home')
    return seated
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
      // 靠岛的最后两块桥板与灯塔石基相接，猫从第四块斜着走到菜畦前。
      const distance = 0.369 - 0.386 * line
      const side = 0.091 - 0.185 * line
      const board = max(0, distance / 0.155)
      const y = 0.359 + 0.025 * (Math.floor(board) + smoothstep(board % 1, 0.282, 0.718))
      // garden 的原点是 (-4.72,0,-3.12)，先绕岛转 -.18，再绕栈桥转 .93。
      const x = -4.72 + 0.93 * cos(0.18) - 0.59 * sin(0.18) + sin(0.75) * distance + cos(0.75) * side
      const z = -3.12 + 0.59 * cos(0.18) + 0.93 * sin(0.18) + cos(0.75) * distance - sin(0.75) * side
      bridge.jump = bridge.load = bridge.stretch = 0
      leapPose(bridge, t, 0.107, 0.383, 0.16)
      leapPose(bridge, t, 2.535, 0.47, 0.218)
      bridge.air = bridge.stretch
      bridge.carryTime = t
      bridge.yaw = still ? -1.686 : lerp(-1.881, -1.529, smootherstep(t, 1.443, 2.119))
      bridge.gaze = -1.529
      bridge.speed = still ? 0 : ((30 * 0.467) / 1.548) * u * u * (1 - u) * (1 - u)
      const p = actor.tick(dt, still, bridge)
      cat.position.set(x, y + p.jump, z)
      shadow.position.set(x, y + 0.003, z)
      shadow.rotation.y = p.yaw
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
    if (id === 'stroke') return actor.react(id, direction)
    if (id === 'harvestEnd') return endHarvest()
    if (id === 'harvest') {
      if (harvestAge < 0) {
        previousPosition.copy(cat.position)
        previousYaw = cat.rotation.y
      }
      harvestAge = harvestAge >= 0.135 && harvestAge < 4.254 ? 0.507 : 0
      actor.reset(-1.881)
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

  function choose() {
    if (wet(weather)) return go(house?.visible === false ? 'umbrella' : 'porch', 'shelter')
    if (seated) return
    const sunny = !dark && weather === 'clear'
    loop++
    if ((personality === 'clingy' || bond >= 7) && loop % 3 === 1) {
      // 从可走的小径中选择最靠近当前镜头的一段。镜头转到岛后也不会直穿房子。
      let nearest = -Infinity,
        target = 'gate'
      for (const id of ['home', 'gate', 'dune', 'flowers']) {
        const [x, , z] = stops[id]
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
    const onward = choices.filter((id) => id !== current && !(id === 'porch' && house?.visible === false))
    const target = onward[Math.floor(Math.random() * onward.length)]
    let activity = ''
    if (target === 'flowers' && sunny && season !== 'winter') activity = 'chase'
    else if (['pier', 'watch'].includes(target)) activity = 'watch'
    else if (weather !== 'snow' && ['towel', 'umbrella', 'boat'].includes(target))
      activity = dark ? 'sleep' : 'nap'
    go(target, activity)
    if (personality === 'playful') pause *= 0.75
  }
  function sync(state, now, night, sky, own) {
    const life = state.life || {}
    const who = own ? 'owner' : (state.username ?? state.owner ?? state.name ?? 'visitor')
    const hasBoat = state.placed.includes('boat')
    seatReady = own && state.placed.includes('throne')
    const missing = (id, visible) => !visible && (route.includes(id) || current === id)
    applyLook(cat, life.catLook)
    dressKitten(cat, state.placed)
    if (
      identity !== who ||
      missing('boat', hasBoat) ||
      missing('seat', seatReady) ||
      missing('porch', house?.visible !== false)
    ) {
      endHarvest()
      identity = who
      seated = false
      current = 'home'
      intent = ''
      route = []
      weather = undefined
      pause = 8
      progress = pace = loop = arrival = 0
      actor.reset(viewYaw)
      tracks(cat, 0, false)
    }
    const next = sky.weather
    if (
      (own || state.trial) &&
      life.greetAt &&
      greetAt !== life.greetAt &&
      Math.abs(now - life.greetAt) < 60000
    ) {
      greetAt = life.greetAt
      current = house?.visible === false ? 'home' : 'porch'
      route = []
      progress = pace = 0
      seated = false
      if (wet(next)) actor.react('welcome')
      else react('welcome')
    }
    if (!seated && weather !== next && wet(next)) {
      go(house?.visible === false ? 'umbrella' : 'porch', 'shelter')
    } else if (weather !== next && wet(weather)) {
      intent = ''
      pause = 1.42
    }
    if (!seated && weather !== next && next === 'snow') pause = min(1.27, pause)
    weather = next
    dark = night
    season = sky.season
    boat = hasBoat
    personality = life.personality
    bond = life.bond || 0
    hour = (Math.floor(now / 3600000) + 8) % 24
  }

  // 材质、网格与帧循环内的临时向量都复用，不为每一步创建补间或事件计时器。
  function tick(time, dt, still, yaw = 0) {
    viewYaw = yaw
    if (harvestAge >= 0 && harvest(dt, still)) {
      tracks(cat, time, !still && weather === 'snow', false, 0)
      return
    }
    if (still) {
      if (route.length) current = route.at(-1)
      route = []
      intent = ''
      progress = pace = 0
    }
    if (!still && !seated && !route.length && !actor.stroking && !actor.active && (pause -= dt) <= 0) choose()
    const next = route[0]
    const bySeat = current === 'seat' || next === 'seat'
    const aboard = current === 'boat' || next === 'boat'
    if (vessel && aboard)
      local
        .set(-0.413, 0.457, 0.164)
        .applyQuaternion(vessel.quaternion)
        .add(vessel.position)
        .toArray(stops.boat)
    if (throne && bySeat)
      local.set(0, 0.512, 0.155).applyQuaternion(throne.quaternion).add(throne.position).toArray(stops.seat)
    if (house && (current === 'porch' || next === 'porch'))
      local
        .set(-0.061, 0.126, 1.301)
        .applyQuaternion(house.quaternion)
        .add(house.position)
        .toArray(stops.porch)
    const from = stops[current],
      to = stops[next] || from
    const dx = to[0] - from[0],
      dz = to[2] - from[2]
    const distance = max(0.01, hypot(dx, dz))
    const moving = !!next && !still
    const crossing = moving && (bySeat || aboard)
    const damp = 1 - Math.exp(-dt * 9.71)
    const rain = wet(weather)
    const targetSpeed = bySeat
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
      const stopped = !crossing && (actor.stroking || actor.active === 'gift' || actor.active === 'curious')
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
    const flowerPath =
      (current === 'flowers' && next === 'dune') || (current === 'dune' && next === 'flowers')
    const towelPath = (current === 'sand' && next === 'towel') || (current === 'towel' && next === 'sand')
    if (flowerPath || towelPath) z += (flowerPath ? 0.196 : 0.467) * sin(PI * progress)
    if (!bySeat && !aboard) {
      if (moving && (current === 'porch' || next === 'porch')) {
        const edge = current === 'porch' ? progress : 1 - progress
        ground = lerp(stops.porch[1], 0.62, smoothstep(edge, 0.015, 0.195))
      } else if (current !== 'porch') ground = min(ground, 0.62)
      ground = pathHeight(x, z, ground)
    }

    drive.jump = drive.load = drive.stretch = drive.air = 0
    if (crossing) {
      const flight = (hop * distance) / targetSpeed
      leapPose(drive, jumpProgress * flight, 0, flight, aboard ? 0.687 : 0.45)
    } else if (moving && abs(to[1] - from[1]) > 0.255 && distance < 1.73) {
      leapPose(drive, progress, 0.193, 0.651, 0.211)
    }
    const onSeat = current === 'seat' && !next
    drive.yaw = onSeat ? throne.rotation.y : moving ? groundTurn : viewYaw
    drive.gaze = undefined
    drive.pitch = -0.117
    drive.reach = drive.curious = 0
    drive.speed = moving ? pace : 0
    drive.rest = ''
    drive.busy = moving
    if (actor.stroking || actor.active === 'gift' || actor.active === 'curious') drive.yaw = viewYaw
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
              0.78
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
      x += dx
      z += 0.136 * sin(f * 1.542) * amount
      drive.speed = 0.33 * abs(cos(f * 1.68))
      drive.gaze = atan2(bug.x - x, bug.z - z)
      drive.yaw = drive.gaze * 0.399 + viewYaw * 0.32
      drive.pitch = -0.344
      drive.reach = 0.724 * smoothstep(sin(f * 3.09), 0.056, 0.983)
      drive.busy = true
      leapPose(drive, f % 3.16, 1.122, 0.431, 0.164)
    }
    drive.air = drive.stretch
    const p = actor.tick(dt, still, drive)
    cat.position.set(x, ground + p.jump, z)
    shadow.position.set(x, ground + 0.002, z)
    shadow.rotation.y = p.yaw
    shadow.setPosture(p.rest)
    shadow.material.opacity = 0.741 * (1 - smoothstep(p.jump, 0, 0.84))
    tracks(
      cat,
      time,
      !still && weather === 'snow',
      moving && !crossing && p.jump < 0.006 && ground > 0.598,
      p.step
    )
    if (progress >= 1) {
      current = route.shift()
      progress = 0
      if (!route.length) pace = 0
    }
  }
  return { sync, tick, react, summon }
}
