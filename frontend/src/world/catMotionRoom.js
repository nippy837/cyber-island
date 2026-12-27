import { windowTable } from './kitchen/supper.js'
import { isWorking, onTable, pantryOf } from '../kitchen/pantry.js'
import * as T from 'three'
import { fishPlacement, fishSpots } from './interior/fishPlacement.js'
import { createCatMotion, leapPose } from './catMotion.js'

const { lerp, smoothstep, smootherstep, clamp } = T.MathUtils
const { sin, cos, PI, hypot, atan2 } = Math
const mat = [0.275, 0.046, 0.29]
const stops = {
  mat,
  sofa: [0.061, 0.563, -1.511],
  hearth: [-1.547, 0.023, -0.866],
  passage: [-0.543, 0.043, -0.54],
  window: fishSpots.window.cat,
  shelf: fishSpots.shelf.cat,
}
const centerYaw = 0.44
const facing = {
  mat: centerYaw,
  sofa: centerYaw,
  window: fishSpots.window.facing,
  shelf: fishSpots.shelf.facing,
  hearth: -0.133,
  passage: -1.581,
}
const interval = (t, a, b, c, d) => smootherstep(t, a, b) * (1 - smootherstep(t, c, d))

// 移动路线绕过茶几和沙发扶手。喝汤等猫走回碗前才计时，避免汤碗出现在远处。
export function createRoomCat(scene, cat, anchor, shadow, bowl, hearts) {
  const actor = createCatMotion(cat, true)
  const drive = { seatedPose: true, baseYaw: centerYaw, yaw: centerYaw, speed: 0 }
  let room = 1,
    fishPosition = 'window',
    fish,
    watched,
    hasFish = false,
    dark = false
  let here = 'mat',
    target = 'mat',
    step = '',
    elapsed = 0,
    duration = 0,
    loiter = 11.58
  let meal = 0,
    hungry = false,
    heart = 2,
    glance = 0,
    lookYaw = 0,
    wait = 0,
    nextFish = false
  let supper,
    dinner = null,
    tableRecipe,
    working = false,
    servedAtHome = false
  const rig = cat.userData.rig
  const eye = new T.Vector3()
  function configure(state, floor, night, table) {
    const kitchen = pantryOf(state)
    working = isWorking(state) || !!kitchen.restaurant?.shift
    anchor.visible = shadow.visible = !working
    servedAtHome = onTable(state) && floor === 1
    tableRecipe = kitchen.tableRecipe || 'carrotSoup'
    if (working || floor !== 1) {
      dinner = null
      rig.dining = 0
      meal = 0
      hungry = false
      bowl.visible = false
    }
    if (servedAtHome) {
      supper ??= windowTable(scene)
      if (dinner == null) supper.recipe(tableRecipe, kitchen.tableGarnish || [])
    }
    if (supper) supper.table.visible = servedAtHome || dinner != null
    const spot = fishPlacement(state)
    fish = table?.shoal
    if (dark !== night) nextFish = night
    dark = night
    hasFish = !!state.life?.tank?.length
    if (room !== floor) {
      room = floor
      here = target = here === 'sofa' && !step ? 'sofa' : 'mat'
      anchor.position.fromArray(stops[here])
      step = ''
      hungry = false
      meal = glance = wait = 0
      heart = 2
      loiter = 11.58
      actor.reset(centerYaw)
    } else if (target === fishPosition && fishPosition !== spot) target = spot
    fishPosition = spot
  }
  function go(place) {
    target = place
    loiter = 7.24 + Math.random() * 4.23
    wait = 0
  }
  function react(id, direction) {
    if (working || dinner != null) return
    if (id === 'table' && servedAtHome) {
      go('sofa')
      return
    }
    if (id === 'dinner') {
      supper ??= windowTable(scene)
      supper.recipe(direction?.recipe || tableRecipe, direction?.garnish || [])
      supper.table.visible = true
      dinner = 0
      hungry = false
      meal = 0
      go('sofa')
      return
    }
    if (id === 'stroke') return actor.react(id, direction)
    if (id === 'cat' || id === 'pet') {
      actor.react('pet')
      heart = 0
      loiter = Math.max(loiter, 3)
      return
    }
    if (id === 'sofa' || id === 'rest') {
      hungry = false
      meal = 0
      go(target === 'sofa' && id === 'sofa' ? 'mat' : 'sofa')
      return
    }
    if (id === 'stove') {
      go('mat')
      hungry = true
      meal = 0
      return
    }
    if (!meal && !hungry && room === 1) {
      if (id === 'watch' || id === 'aquarium' || id === 'feed' || id.startsWith('feed:')) {
        watched = id.startsWith('feed:') ? id.slice(5) : ''
        go(fishPosition)
        return
      }
      if (id === 'warm' || id === 'fireplace') {
        go('hearth')
        return
      }
    }
    actor.react(id)
    const item = scene.getObjectByName('room:' + id)
    if (item?.visible) {
      item.getWorldPosition(eye)
      lookYaw = atan2(eye.x - anchor.position.x, eye.z - anchor.position.z)
      glance = 1.39
    }
  }

  function beginStep() {
    // 从两处狭窄角落先回地毯中间，再前往下一个目标。
    if (here === 'hearth') step = 'passage'
    else if (here === 'passage') step = target === 'hearth' ? 'hearth' : 'mat'
    else if (here !== 'mat') step = 'mat'
    else step = target === 'hearth' ? 'passage' : target
    elapsed = 0
    duration = here === 'sofa' || step === 'sofa' ? 1.023 : hungry ? 0.591 : 1.331
  }
  function travel(dt) {
    if (!step && here !== target) beginStep()
    if (!step) return
    elapsed += dt
    const from = stops[here],
      to = stops[step]
    const jumping = here === 'sofa' || step === 'sofa'
    const launch = jumping ? 0.224 : 0.113
    const flight = duration - launch - (jumping ? 0.16 : 0.082)
    const fraction = clamp((elapsed - launch) / flight, 0, 1)
    const line = lerp(fraction, smootherstep(fraction, 0, 1), jumping ? 0.34 : 0.73)
    const dx = to[0] - from[0],
      dz = to[2] - from[2]
    const forward = atan2(dx, dz)
    anchor.position.set(from[0] + dx * line, lerp(from[1], to[1], line), from[2] + dz * line)
    drive.yaw = forward
    drive.speed = (hypot(dx, dz) * sin(PI * fraction)) / flight
    if (jumping) {
      leapPose(drive, elapsed, launch, flight, 0.556)
      drive.speed *= 0.26
      if (fraction > 0.597) drive.yaw = centerYaw
    } else if (fraction > 0.84 && step === target) drive.yaw = facing[step]
    if (elapsed >= duration) {
      here = step
      step = ''
      wait = 0
    }
  }

  function tick(time, dt, still, subject) {
    if (working) {
      if (servedAtHome) supper.tick(time, 0)
      return
    }
    if (still) {
      dinner = null
      step = ''
      here = target
      hungry = false
      heart = 2
      meal = glance = 0
    }
    drive.jump = drive.stretch = drive.load = drive.speed = drive.curious = 0
    drive.pitch = -0.141
    drive.gaze = undefined
    drive.rest = ''
    drive.yaw = facing[here]
    drive.busy = false
    if (!step && here === target) {
      wait += dt
      if (hungry) {
        hungry = false
        meal = 0.001
      }
      if (
        !still &&
        !meal &&
        !actor.active &&
        !actor.stroking &&
        here !== 'sofa' &&
        !(here === 'hearth' && (subject === 'stove' || subject === 'fireplace')) &&
        !(here === fishPosition && subject === 'watch') &&
        room === 1 &&
        (loiter -= dt) <= 0
      ) {
        if (here !== 'mat') go('mat')
        else {
          nextFish = hasFish && !nextFish
          go(nextFish ? fishPosition : 'hearth')
          watched = ''
        }
      }
    }
    if (!still) travel(dt)
    if (step || here !== target) drive.busy = true
    else {
      anchor.position.fromArray(stops[here])
      if (here === 'sofa' && !servedAtHome && dinner == null && (still || wait > 0.7) && !actor.stroking) {
        drive.rest = dark || room === 2 ? 'sleep' : 'nap'
        drive.yaw = 0.517
        drive.pitch = -0.053
      } else if (here === 'hearth' && subject === 'stove' && !actor.stroking) {
        drive.yaw = 0.64
        drive.pitch = -0.18
      } else if (here === 'hearth' && !actor.stroking) {
        drive.rest = 'warm'
        drive.gaze = -0.374
        drive.pitch = -0.046
      } else if (here === fishPosition && !actor.stroking) {
        drive.rest = 'fish'
        const fishes = fish?.members() || []
        const swimmer =
          fishes.find((o) => o.id === watched) || fishes[Math.floor(wait / 4) % Math.max(1, fishes.length)]
        if (swimmer) {
          swimmer.body.getWorldPosition(eye)
          const dx = eye.x - anchor.position.x,
            dz = eye.z - anchor.position.z
          drive.gaze = atan2(dx, dz)
          drive.pitch = -clamp(atan2(eye.y - 0.492, hypot(dx, dz)), 0.039, 0.46)
        }
      }
      if (actor.stroking || actor.active === 'gift') drive.yaw = centerYaw
    }
    if (glance > 0) {
      const diff = lookYaw - drive.yaw
      drive.gaze = drive.yaw + atan2(sin(diff), cos(diff)) * 0.649 * sin((PI * glance) / 1.39)
      glance = Math.max(0, glance - dt)
    }
    if (meal) {
      meal += dt
      if (meal >= 4.09) {
        heart = 0
        meal = 0
      }
    }
    const served = interval(meal, 0, 0.321, 3.334, 3.798)
    bowl.visible = served > 0.01
    if (bowl.visible) bowl.scale.setScalar(served)
    drive.sip = interval(meal, 0.414, 1.168, 2.79, 3.434)
    drive.smile = interval(meal, 2.823, 3.338, 3.68, 4.09)
    drive.busy = drive.busy || meal > 0 || hungry
    if (dinner != null) {
      drive.busy = true
      if (!step && here === 'sofa') dinner += dt
      drive.smile = interval(dinner, 1.4, 1.82, 4.8, 5.1) + interval(dinner, 5.28, 5.7, 6.8, 7.2)
      if (dinner >= 7.2) {
        dinner = null
        heart = wait = 0
      }
    }
    if (supper) {
      supper.table.visible = servedAtHome || dinner != null
      rig.dining = supper.table.visible ? supper.tick(time, dinner || 0) : 0
    }
    drive.air = drive.stretch
    const pose = actor.tick(dt, still, drive)
    const ground = anchor.position.y
    anchor.position.y += pose.jump * (step ? 1 : 1.45)
    shadow.position.set(anchor.position.x, ground + (here === 'sofa' ? 0.005 : -0.002), anchor.position.z)
    shadow.rotation.y = pose.yaw
    // 趴卧时腹部和前爪分担体重，坐垫略微下陷，接触阴影沿身体铺开。
    if (here === 'sofa' && !step) anchor.position.y -= 0.012 * pose.rest
    shadow.scale.set(1 + 0.12 * pose.rest, 1, 1 + 0.18 * pose.rest)
    shadow.setPosture(pose.rest)
    shadow.material.opacity = 1 - smoothstep(pose.jump, 0, 0.561)
    heart += dt
    for (let i = 0; i < hearts.length; i++) {
      const t = clamp(heart / 1.58 - i * 0.075, 0, 1)
      const gem = hearts[i]
      gem.visible = t > 0 && t < 1
      if (gem.visible) {
        gem.position.y = 1.071 + 0.519 * t + 0.08 * i
        gem.scale.setScalar(sin(PI * t) * (1.21 - 0.461 * i))
      }
    }
  }
  return { configure, tick, react }
}
