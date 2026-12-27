import * as T from 'three'
import { group, oval, ring, cylinder, box, tau } from '../shapes.js'
import { model } from '../lifeShapes.js'
import { trim } from '../tailoring.js'
import { seat } from './seats.js'
import { handSpace, carryPath, trace, unit } from '../hand.js'
import { utensilSound } from '../../shell/sound.js'
import { serviceId } from '../../kitchen/useWork.js'
const { sin, cos, hypot, abs, max, min } = Math
const { smoothstep: s, lerp } = T.MathUtils
const instructions = {
  water: '把水壶拖向杯子，顺势倾斜倒水',
  deliver: '从小猫的托盘拖向客人桌上的圆垫',
  clean: '按住小抹布，来回擦去汤渍',
}
const from = new T.Vector3(),
  v = new T.Vector3(),
  up = new T.Vector3(0, 1, 0)
const cupX = -0.189,
  cupZ = -0.204
const possible = (g, kind) =>
  g &&
  !g.helped?.includes(kind) &&
  (kind === 'water' ? ['waiting', 'cook', 'eat'].includes(g.phase) : g.phase === kind)

function washing(parent) {
  const cloth = model(parent, 'clean', 0, 0, 0, (p) => {
    box(p, 0xffffe3, 0, 0, 0, 0.172, 0.034, 0.136, 0.013)
    for (const side of [-1, 1]) {
      for (const stroke of [0, 1])
        box(p, stroke ? 0x71b896 : 0x319281, side * (0.057 + 0.012 * stroke), 0.016, 0, 0.008, 0.004, 0.123)
      for (let i = 0; i < 12; i++) oval(p, 0xffeddb, (i - 5.5) * 0.012, 0, side * 0.067, 0.004, 0.008, 0.011)
    }
    oval(p, 0x58885f, 0, 0.018, 0, 0.016, 0.002, 0.012)
    for (let i = -1; i <= 1; i++)
      oval(p, 0x58885f, 0.014 * i, 0.019, -0.017 + 0.005 * abs(i), 0.005, 0.002, 0.006)
  })
  cloth.name = 'patio:cloth'
  const marks = []
  for (let i = 0; i < 24; i++) {
    const a = i * 2.399,
      r = 0.29 * Math.sqrt((0.5 + i) / 24)
    const spot = model(
      parent,
      'clean',
      r * cos(a),
      0.006,
      r * sin(a),
      (p) => {
        const color = i % 3 === 0 ? 0xb14816 : 0xe48223
        oval(p, color, 0, 0, 0, 0.014 + 0.014 * (1 + cos(i)), 0.002, 0.017 + 0.009 * sin(i))
        oval(p, 0xffb742, 0.008, 0.002, 0.004, 0.009, 0.001, 0.007)
        for (let j = 0; j < 2; j++)
          oval(p, color, 0.034 * cos(j * 2), 0, 0.034 * sin(j * 2), 0.005, 0.002, 0.006)
      },
      a
    )
    marks.push(spot)
  }
  const sheen = oval(parent, 0xffe9af, 0, 0.009, 0, 0.021, 0.001, 0.19)
  sheen.material = new T.MeshBasicMaterial({
    color: 0xfff0c1,
    transparent: true,
    depthWrite: false,
    opacity: 0.32,
  })
  sheen.rotation.y = -0.35
  function clear() {
    cloth.position.set(-0.196, 0.036, 0.12)
    for (const spot of marks) {
      spot.visible = true
      spot.scale.setScalar(1)
    }
    sheen.visible = false
  }
  function wipe(x, z) {
    const dx = x - cloth.position.x,
      dz = z - cloth.position.z
    cloth.position.set(x, 0.036, z)
    cloth.rotation.y = 0.21 * Math.sin(10 * x + 3 * z)
    cloth.rotation.z = T.MathUtils.clamp(dx * 3, -0.13, 0.13)
    if (abs(dx) + abs(dz) < 0.001) return
    for (const spot of marks) {
      const distance = hypot(spot.position.x - x, spot.position.z - z)
      if (distance >= 0.132) continue
      spot.scale.multiplyScalar(s(distance, 0.052, 0.132))
      if (spot.scale.x < 0.112) spot.visible = false
    }
  }
  return { cloth, clear, wipe, sheen }
}

function glassware(parent) {
  const pitcher = group(parent, 0, 0, 0)
  pitcher.name = 'patio:jug'
  const body = model(pitcher, 'water', 0, 0, 0, (p) => {
    cylinder(p, 0x5ba79c, 0, 0.079, 0, 0.084, 0.073, 0.143, 36)
    cylinder(p, 0xefedcb, 0, 0.102, 0, 0.076, 0.089, 0.082, 32)
    cylinder(p, 0x65a692, 0, 0.174, 0, 0.06, 0.054, 0.091, 32)
    ring(p, 0xffdc8c, 0, 0.214, 0, 0.06, 0.008)
    ring(p, 0xeac782, 0, 0.014, 0, 0.073, 0.005)
    trim(p, 0x4b897b, 0.013, [
      [0.06, 0.16, 0],
      [0.114, 0.184, 0],
      [0.142, 0.117, 0],
      [0.081, 0.059, 0],
    ])
    trim(p, 0x4c9c88, 0.021, [
      [-0.056, 0.097, 0],
      [-0.101, 0.132, 0],
      [-0.124, 0.194, 0],
      [-0.142, 0.211, 0],
    ])
    oval(p, 0x385f5a, -0.144, 0.214, 0, 0.018, 0.008, 0.019)
    for (let i = 0; i < 7; i++)
      oval(
        p,
        0xe48b3a,
        0.021 * sin((i * tau) / 7),
        0.1 + 0.021 * cos((i * tau) / 7),
        0.085,
        0.009,
        0.01,
        0.003
      )
    oval(p, 0xf5cc50, 0, 0.101, 0.087, 0.012, 0.013, 0.005)
    cylinder(p, 0x72c7d9, 0, 0.199, 0, 0.056, 0.055, 0.004)
  })
  body.material.shininess = 57
  const glass = model(parent, 'water', cupX, 0, cupZ, (p) => {
    ring(p, 0xfffbdd, 0, 0.125, 0, 0.056, 0.005)
    ring(p, 0x31928a, 0, 0.104, 0, 0.054, 0.005)
    cylinder(p, 0x499487, 0, 0.007, 0, 0.047, 0.044, 0.011)
    trim(p, 0xffe9ab, 0.007, [
      [-0.048, 0.1, 0],
      [-0.089, 0.091, 0],
      [-0.087, 0.054, 0],
      [-0.047, 0.039, 0],
    ])
  })
  glass.name = 'patio:glass'
  const shell = cylinder(parent, 0xcaf3ee, cupX, 0.069, cupZ, 0.056, 0.044, 0.112, 28)
  shell.material = new T.MeshPhongMaterial({
    color: 0xd7ffff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    shininess: 76,
  })
  const water = cylinder(parent, 0x6ec7ea, cupX, 0.008, cupZ, 0.051, 0.042, 0.104, 32)
  water.name = 'patio:water'
  const stream = cylinder(parent, 0xabeeff, 0, 0, 0, 0.008, 0.01, 1, 10)
  stream.material = new T.MeshPhongMaterial({
    color: 0xabefff,
    transparent: true,
    opacity: 0.81,
    depthWrite: false,
  })
  const lip = new T.Vector3()
  function draw(flight, tilt, level, t) {
    pitcher.rotation.z = tilt * 1.01
    const dx = 0.216 * cos(pitcher.rotation.z) - 0.141 * sin(pitcher.rotation.z)
    const dz = 0.216 * sin(pitcher.rotation.z) + 0.141 * cos(pitcher.rotation.z)
    pitcher.position.set(
      lerp(0.197, cupX + dz, flight),
      0.006 + (0.294 - dx) * s(flight, 0, 0.64) + 0.16 * sin(flight * Math.PI),
      lerp(0.087, cupZ, flight)
    )
    pitcher.position.x += 0.017 * (1 - tilt) * flight
    stream.visible = tilt > 0.31 && flight > 0.76 && level < 0.999
    water.scale.y = max(0.005, level)
    water.position.y = 0.012 + 0.052 * level
    if (stream.visible) {
      from.set(cupX, 0.01 + 0.104 * level, cupZ)
      lip.set(-0.142, 0.214, 0).applyQuaternion(pitcher.quaternion).add(pitcher.position)
      v.subVectors(lip, from)
      const width = 0.46 + tilt * 0.7 + 0.11 * sin(t * 27)
      stream.scale.set(width, v.length(), width)
      stream.position.lerpVectors(from, lip, 0.5)
      stream.quaternion.setFromUnitVectors(up, v.normalize())
    }
  }
  return { pitcher, glass, draw }
}

function serviceProps(scene) {
  const root = group(scene, 0, 0, 0)
  root.name = 'patio:tools'
  const washingRoot = group(root, 0, 0, 0),
    waterRoot = group(root, 0, 0, 0)
  const clean = washing(washingRoot)
  const water = glassware(waterRoot)
  const mat = model(root, 'deliver', 0, 0.004, -0.245, (p) => {
    cylinder(p, 0xf9e0a7, 0, 0, 0, 0.133, 0.131, 0.006, 36)
    ring(p, 0x619077, 0, 0.005, 0, 0.12, 0.006)
    ring(p, 0xfff4db, 0, 0.006, 0, 0.087, 0.003)
    oval(p, 0xdf9a43, 0, 0.005, 0.008, 0.032, 0.002, 0.024)
    for (let j = -1; j <= 1; j++)
      oval(p, 0xdf9a43, j * 0.024, 0.005, -0.027 + 0.008 * abs(j), 0.009, 0.002, 0.012)
  })
  mat.name = 'patio:mat'
  return {
    root,
    clean,
    water,
    mat,
    show(kind) {
      root.visible = !!kind
      mat.visible = kind === 'deliver'
      washingRoot.visible = kind === 'clean'
      waterRoot.visible = kind === 'water'
    },
  }
}

// 坐标系随玩家实际摆设与顾客座位变化；选桌或点顾客不会产生协作，拖错桌也不会扣除库存。
export function createTableService(scene, view, anchors, kitten, patio, options) {
  const { onWork, onInstruction, focus } = options
  const space = handSpace(view)
  let props,
    kind,
    id,
    guest,
    flight = 0,
    tilt = 0,
    level = 0,
    fill = 0,
    held = false,
    heading = 0,
    fade = 0,
    autoFrame = false,
    watching
  let shift, vase, garland
  function close(keepWatching = false) {
    if (kind) onInstruction('')
    if (vase) vase.visible = true
    if (garland) garland.visible = true
    vase = garland = null
    kind = null
    autoFrame = false
    held = false
    props?.show(null)
    patio.assist(null)
    if (!keepWatching) watching = null
  }
  // 工具淡出时回到正在服务的客人，离岛后由跟拍镜头退回全景。
  // 送餐要等顾客真正用餐再跟拍。玩家自行取景后不再移动镜头。
  function finish(atTable) {
    const resume = autoFrame && (kind !== 'deliver' || !atTable)
    const guestId = guest?.id
    close(atTable)
    if (resume && (!atTable || !focus.aim('guest:' + guestId, view))) view.focusArea('food')
  }
  function sync(state) {
    shift = state?.farm?.kitchen?.restaurant?.shift
    if (!shift || shift.pausedAt) {
      finish(false)
      return
    }
    if (watching) {
      const next = shift.guests.find((g) => g.id === watching)
      if (next?.phase === 'eat') {
        close()
        focus.aim('guest:' + next.id, view)
      } else if (next?.phase !== 'deliver') watching = null
    }
    if (!kind) return
    const current = shift.guests.find((g) => g.id === guest.id)
    if (!current || id !== serviceId(shift, current)) {
      finish(false)
      return
    }
    guest = current
    if (!possible(guest, kind)) {
      if (guest.helped?.includes(kind) && !fade) fade = performance.now()
      else if (!guest.helped?.includes(kind)) finish(true)
    }
  }
  function world(x, y, z) {
    return props.root.localToWorld(v.set(x, y, z))
  }
  function screen(x, y, z) {
    const p = world(x, y, z)
    return space.screen(p.x, p.y, p.z)
  }
  function engage(key, guestId, automatic = false) {
    const g = shift?.guests.find((o) => o.id === guestId)
    if (!g || shift.pausedAt || !possible(g, key) || !instructions[key]) return false
    close()
    props ??= serviceProps(scene)
    kind = key
    autoFrame = true
    guest = g
    id = serviceId(shift, g)
    const table = 'foodTable' + g.table
    vase = anchors[table].getObjectByName('patio:vase')
    if (vase && kind !== 'deliver') vase.visible = false
    garland = scene.getObjectByName('patio:festoon')
    if (garland) garland.visible = false
    heading = seat(anchors, table, g.seat).yaw
    props.root.position.copy(anchors[table].position)
    props.root.position.y += 0.579
    props.root.rotation.y = heading
    props.show(kind)
    props.clean.clear()
    flight = tilt = level = fill = fade = 0
    focus.release()
    onInstruction(instructions[kind])
    const mid = props.root.position
    const delivery = kind === 'deliver',
      clean = kind === 'clean'
    const pose = {
      x: mid.x,
      y: mid.y + (clean ? 0.01 : 0.136),
      z: mid.z,
      yaw: heading + (clean ? -0.46 : 0.15),
      pitch: clean ? 1.048 : 0.68,
    }
    if (delivery) {
      const pt = kitten.getWorldPosition(v)
      const dist = hypot(pt.x - mid.x, pt.z - mid.z)
      pose.yaw = Math.atan2(pt.x - mid.x, pt.z - mid.z) - 1.17
      pose.x = lerp(pt.x, mid.x, 0.5)
      pose.z = lerp(pt.z, mid.z, 0.5)
      pose.span = max(1.67, dist + 1.51, max(1.34, dist * 0.39 + 1.25) * view.aspect)
      watching = guestId
    } else pose.span = max(clean ? 1.164 : 1.41, (clean ? 1.235 : 1.552) * view.aspect)
    view.compose(pose, false, automatic ? 6.3 : 10.2)
    patio.assist({ kind, progress: 0 })
    return true
  }
  function tick(now, dt, still) {
    if (!kind) return
    if (fade && now - fade > 620) {
      finish(true)
      return
    }
    if (kind === 'water') {
      if (!held) {
        flight = lerp(flight, 0, still ? 1 : 1 - Math.exp(-dt * 7))
        tilt = lerp(tilt, 0, still ? 1 : 1 - Math.exp(-dt * 11))
      }
      level = lerp(level, fill, still ? 1 : 1 - Math.exp(-dt * 6.5))
      props.water.draw(flight, tilt, level, now / 1000)
    } else if (kind === 'clean' && fade) {
      const u = unit((now - fade) / 559)
      props.clean.sheen.visible = !still
      props.clean.sheen.position.x = lerp(-0.265, 0.265, u)
      props.clean.sheen.material.opacity = 0.4 * sin(u * Math.PI)
    }
  }
  function begin(start, pointerType) {
    if (!kind || fade || !possible(guest, kind)) return
    const action = kind,
      order = id
    const local = (point) => {
      const p = space.onPlane(point, props.root.position.y + 0.023)
      if (!p) return null
      return props.root.worldToLocal(p)
    }
    const first = local(start)
    if (!first) return
    let a, b
    if (kind === 'clean') {
      if (hypot(first.x, first.z) > 0.451) return
    } else if (kind === 'water') {
      a = screen(0.197, 0.104, 0.087)
      b = screen(cupX, 0.115, cupZ)
      if (hypot(a.x - start.x, a.y - start.y) > max(33, 0.162 / view.pixelSize)) return
    } else {
      const tray = kitten.getObjectByName('patio:tray')
      if (!tray?.visible) return
      tray.getWorldPosition(from)
      a = space.screen(from.x, from.y + 0.064, from.z)
      b = screen(0, 0.028, -0.245)
      if (hypot(a.x - start.x, a.y - start.y) > max(38, 0.314 / view.pixelSize)) return
    }
    const route = a && carryPath(a, b, start)
    const record =
      kind === 'clean' ? trace(start, 0.5 + first.x / 0.77, 0.5 + first.z / 0.77) : trace(start, 0, 0)
    view.grab()
    held = true
    let moved = false,
      valid = false
    function move(p) {
      if (kind !== action || id !== order || !held) return
      if (!moved && hypot(p.x - start.x, p.y - start.y) < 4) return
      moved = true
      if (kind === 'clean') {
        const q = local(p)
        if (!q || hypot(q.x, q.z) > 0.447) return
        const k = min(1, 0.33 / max(0.01, hypot(q.x, q.z)))
        props.clean.wipe(q.x * k, q.z * k)
        record.add(p, 0.5 + q.x / 0.77, 0.5 + q.z / 0.77)
        utensilSound('clean', 0.82)
        valid = record.ms >= 400 && record.length >= 0.85
      } else {
        const travel = route(p)
        flight = travel.travel
        tilt = travel.tilt
        const atTarget =
          hypot(p.x - b.x, p.y - b.y) < max(36, (kind === 'water' ? 0.206 : 0.394) / view.pixelSize)
        if (kind === 'water') {
          if (tilt > 0.26 && atTarget) {
            fill = max(fill, s(tilt, 0.25, 0.74))
            utensilSound('wash', tilt)
          }
          valid = atTarget && flight >= 0.72 && tilt >= 0.5
        } else {
          patio.assist({ kind, progress: flight })
          valid = flight >= 0.72 && atTarget
        }
        record.add(p, flight, tilt)
      }
    }
    return {
      move,
      end(p, canceled) {
        if (!held || order !== id || kind !== action) return
        if (!canceled) move(p)
        held = false
        if (
          canceled ||
          !valid ||
          !moved ||
          record.path.length < 3 ||
          record.ms < (kind === 'deliver' ? 160 : 180)
        ) {
          if (kind === 'deliver') patio.assist({ kind, progress: 0 })
          return
        }
        onWork({ id, kind, path: record.path })
        if (kind === 'water') fill = 1
        if (kind === 'deliver') utensilSound('garnish', 0.45, pointerType === 'touch')
      },
    }
  }
  return {
    begin,
    sync,
    engage,
    tick,
    close,
    manual() {
      watching = null
      autoFrame = false
    },
    get active() {
      return kind
    },
  }
}
