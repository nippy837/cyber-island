import * as T from 'three'
import { cylinder, oval, place, ring } from './shapes.js'
import { model, sides, ink, ivory, gold, teal } from './lifeShapes.js'
import { makeWardrobe, poseWardrobe, dressKitten } from './wardrobe.js'
import { makeCrown, makeCape } from './royal.js'
import { plush, trim } from './tailoring.js'

const fur = 0xffae48
const white = 0xfff8dc

// 头、四足和尾巴分别设关节，保持岛上原来的橘猫比例。
export function makeKitten() {
  const cat = new T.Group()
  const body = model(cat, null, 0, 0.225, 0, (root) => {
    plush(root, fur, 0, 0.007, -0.047, 0.197, 0.213, 0.22)
    plush(root, white, 0, -0.013, 0.092, 0.138, 0.165, 0.122)
    ring(root, teal, 0, 0.135, 0, 0.16, 0.021)
    oval(root, gold, 0, 0.109, 0.185, 0.036)
  })
  const head = model(cat, null, 0, 0.48, 0.03, (root) => {
    plush(root, fur, 0, 0, 0, 0.252, 0.212, 0.226)
    plush(root, white, 0, -0.065, 0.085, 0.223, 0.139, 0.164)
    for (const side of sides) {
      cylinder(root, fur, side * 0.157, 0.155, 0.007, 0.016, 0.115, 0.213, 4).rotation.z = -side * 0.19
      cylinder(root, 0xff8a69, side * 0.164, 0.16, 0.047, 0.005, 0.073, 0.141, 4).rotation.z = -side * 0.19
      oval(root, 0xff8964, side * 0.152, -0.033, 0.194, 0.035, 0.018, 0.026)
      for (const tilt of [-1, 1]) {
        trim(root, 0x8c5639, 0.00245, [
          [side * 0.119, -0.076 + tilt * 0.011, 0.22],
          [side * 0.181, -0.076 + tilt * 0.022, 0.205],
          [side * 0.235, -0.087 + tilt * 0.032, 0.159],
        ])
      }
      trim(root, 0x894329, 0.005, [[0, -0.049, 0.25], [0.021 * side, -0.068, 0.249], [0.043 * side, -0.058, 0.246]])
    }
    plush(root, 0x904124, 0, -0.04, 0.246, 0.026, 0.016, 0.016)
    for (const x of [-0.07, 0, 0.07]) oval(root, 0xd87f2f, x, 0.13, 0.155, 0.019, 0.057, 0.029).rotation.x = -0.59
  })
  const eyes = model(head, null, 0, 0.014, 0.218, (root) => {
    for (const side of sides) {
      plush(root, ink, side * 0.098, 0, 0, 0.027, 0.034, 0.025)
      oval(root, ivory, side * 0.098 - 0.007, 0.011, 0.022, 0.009)
    }
  })
  const tail = model(cat, null, 0.06, 0.122, -0.142, (root) => {
    plush(root, fur, 0.108, 0.01, -0.1, 0.174, 0.056, 0.068).rotation.y = 0.64
    plush(root, fur, 0.258, 0.057, -0.157, 0.123, 0.057, 0.063).rotation.z = 0.63
    plush(root, white, 0.346, 0.125, -0.157, 0.062)
  })
  const paws = sides.flatMap((side) =>
    sides.map((end) => {
      const paw = model(cat, null, side * 0.103, 0.066, end * 0.118, (root) =>
        plush(root, white, 0, 0, 0, 0.076, 0.066, 0.098),
      )
      return { paw, end, phase: side * end }
    }),
  )
  const crown = makeCrown(head)
  const cape = makeCape(body)
  cat.userData.rig = { head, body, eyes, tail, paws, crown, cape, ...makeWardrobe(cat, head, body) }
  dressKitten(cat)
  cat.traverse((m) => {
    m.castShadow = false
  })
  return cat
}

// 同一海港共享网格和材质，骨架独立，换装和挥手不会串到其他访客。
export function createKittenFactory() {
  let template
  return () => {
    template ??= makeKitten()
    const cat = new T.Group()
    const copies = new Map([[template, cat]])
    template.traverse((node) => {
      if (node === template) return
      const copy = node.clone(false)
      copies.get(node.parent).add(copy)
      copies.set(node, copy)
    })
    const { paws, ...parts } = template.userData.rig
    const rig = {}
    for (const [name, node] of Object.entries(parts)) rig[name] = copies.get(node)
    rig.paws = paws.map(({ paw, ...rest }) => ({ paw: copies.get(paw), ...rest }))
    cat.userData.rig = rig
    return cat
  }
}

// 走草地小径去门廊、遮阳伞和码头。两端有落差的路段由猫咪跳过。
const spots = {
  porch: [-0.23, 0.737, 0.52],
  home: [0.39, 0.62, 1.67],
  gate: [-0.32, 0.67, 1.99],
  dune: [-0.02, 0.663, 2.68],
  sand: [0.13, 0.335, 3.47],
  pier: [0.65, 0.34, 5.04],
  boat: [3.34, 0.497, 4.23],
  watch: [2.88, 0.282, 2.62],
  flowers: [1.46, 0.62, 2.12],
  towel: [-2.33, 0.286, 3.09],
  umbrella: [-3.44, 0.255, 2.48],
}
const paths = [
  ['porch', 'home'],
  ['home', 'seat'],
  ['home', 'gate'],
  ['gate', 'dune'],
  ['dune', 'sand'],
  ['sand', 'pier'],
  ['sand', 'towel'],
  ['towel', 'umbrella'],
  ['dune', 'flowers'],
  ['flowers', 'watch'],
  ['watch', 'boat'],
]

function path(start, end) {
  const queue = [[start]]
  const visited = new Set([start])
  while (queue.length) {
    const route = queue.shift()
    const current = route.at(-1)
    if (current === end) return route.slice(1)
    for (const [a, b] of paths) {
      const next = current === a ? b : current === b ? a : null
      if (!next || visited.has(next)) continue
      visited.add(next)
      queue.push([...route, next])
    }
  }
  return []
}

export function createCompanion(scene, cat) {
  const { head, eyes, paws, tail, body, cape } = cat.userData.rig
  const vessel = cat.parent.children.find((node) => node.userData.part === 'boat')
  const throne = cat.parent.children.find((node) => node.userData.part === 'throne')
  const house = cat.parent.getObjectByName('houseAnchor')
  const deck = new T.Vector3()
  const stops = { ...spots, boat: [...spots.boat], porch: [...spots.porch], seat: [0, 0, 0] }
  let seated = false
  let available = false
  const shadow = place(
    scene,
    new T.Mesh(
      new T.CircleGeometry(1, 20),
      new T.MeshBasicMaterial({
        color: 0x51381a,
        transparent: true,
        opacity: 0.17,
        depthWrite: false,
      }),
    ),
    0,
    0,
    0,
  )
  shadow.raycast = () => {}
  shadow.rotation.x = -Math.PI / 2
  const stamp = model(scene, null, 0, 0, 0, (paw) => {
    oval(paw, 0xa6bbc7, 0, 0, -0.013, 0.037, 0.008, 0.026)
    for (const x of [-0.034, 0, 0.034]) oval(paw, 0xa6bbc7, x, 0, 0.023 - Math.abs(x) * 0.38, 0.013, 0.008, 0.014)
  })
  const tracks = Array.from({ length: 12 }, (_, i) => {
    const step = i ? stamp.clone() : stamp
    if (i) scene.add(step)
    step.raycast = () => {}
    step.castShadow = false
    step.visible = false
    return step
  })
  const bug = new T.Group()
  scene.add(bug)
  bug.userData.part = 'butterfly'
  for (const s of sides) {
    const wing = oval(bug, 0x4993ff, 0.058 * s, 0, 0, 0.096, 0.021, 0.065)
    wing.rotation.y = 0.53 * s
  }
  let current = 'home',
    route = [],
    progress = 0,
    pause = 4
  let stride = 0,
    stepCount = 0,
    stepDistance = 0,
    sleeping = 0,
    chase = false,
    greetAt
  let weather,
    dark,
    personality,
    boat,
    hour,
    bond,
    butterflies,
    initial,
    greet = false

  // 途中再次点击时走完当前一步再掉头，避免瞬移。
  function summon() {
    if (!available || !throne?.visible) return null
    seated = !seated
    greet = false
    const target = seated ? 'seat' : 'home'
    const next = route[0]
    route = next ? [next, ...path(next, target)] : path(current, target)
    pause = 4
    return seated
  }

  function choose() {
    if (greet) {
      greet = false
      return 'gate'
    }
    if (['rain', 'storm', 'drizzle'].includes(weather)) return house?.visible === false ? 'umbrella' : 'porch'
    const choices = ['home', 'gate', 'flowers', 'towel', 'umbrella']
    if (personality === 'foodie') choices.push('watch', 'pier', 'pier')
    if (personality === 'cool') choices.push('towel', 'umbrella')
    if (personality === 'shy') choices.push('porch', 'home')
    if (personality === 'playful') choices.push('flowers', 'flowers', 'sand')
    if (personality === 'clingy' || bond > 6) choices.push('gate', 'home', 'home')
    if (hour >= 16 && hour < 20) choices.push('pier', 'pier', 'pier')
    if (dark) choices.push('porch', 'home', 'umbrella')
    if (boat && (personality === 'playful' || Math.random() < 0.48)) choices.push('boat', 'boat')
    const onward = choices.filter((s) => s !== current && !(s === 'porch' && house?.visible === false))
    return onward[Math.floor(Math.random() * onward.length)]
  }

  function sync(state, now, night, sky, own) {
    const life = state.life || {}
    dressKitten(cat, state.placed)
    const changed = initial !== own
    const hasBoat = state.placed.includes('boat')
    available = own && state.placed.includes('throne')
    const missing = (id, visible) => !visible && (route.includes(id) || current === id)
    if (
      changed ||
      missing('boat', hasBoat) ||
      missing('seat', available) ||
      missing('porch', house?.visible !== false)
    ) {
      initial = own
      seated = false
      greet = false
      current = 'home'
      progress = 0
      route = []
      chase = false
      sleeping = 0
      pause = 4
      for (const step of tracks) step.visible = false
    }
    if (own && life.greetAt && greetAt !== life.greetAt && now - life.greetAt < 60000) {
      greetAt = life.greetAt
      greet = true
      current = house?.visible === false ? 'home' : 'porch'
      seated = false
      route = []
      progress = 0
      pause = 0.75
    }
    if (!seated && weather !== sky.weather && ['drizzle', 'rain', 'storm'].includes(sky.weather)) {
      route = route.slice(0, 1)
      pause = 0
    }
    weather = sky.weather
    butterflies = weather === 'clear' && sky.season !== 'winter'
    dark = night
    boat = hasBoat
    personality = life.personality
    bond = life.bond || 0
    hour = (Math.floor(now / 3600000) + 8) % 24
  }

  function tick(time, dt, still, catTime) {
    const touched = Math.max(0, time - catTime)
    if (still && route.length) {
      current = route.at(-1)
      route = []
      progress = 0
    }
    if (!still && !seated && !route.length && (pause -= dt) <= 0) {
      route = path(current, choose())
      pause = personality === 'playful' ? 5 : 9 + Math.random() * 13
    }
    const next = route[0]
    // 直接随船舱起伏，航行和风速变化时也能落在甲板上。
    if (vessel && (current === 'boat' || next === 'boat')) {
      deck.set(-0.413, 0.457, 0.164).applyQuaternion(vessel.quaternion).add(vessel.position)
      deck.toArray(stops.boat)
    }
    // 以物件的局部坐标确定门前台阶和坐垫，布置期间跟随移动与旋转。
    if (house && (current === 'porch' || next === 'porch')) {
      deck.set(0, 0.12, 1.337).applyQuaternion(house.quaternion).add(house.position).toArray(stops.porch)
    }
    const onSeat = current === 'seat' && !next
    const bySeat = current === 'seat' || next === 'seat'
    if (throne && bySeat) {
      deck.set(0, 0.512, 0.155).applyQuaternion(throne.quaternion).add(throne.position).toArray(stops.seat)
    }
    const from = stops[current]
    const to = stops[next] || from
    const dx = to[0] - from[0],
      dz = to[2] - from[2]
    const moving = !!next && !still
    const strideLength = Math.max(0.01, Math.hypot(dx, dz))
    const boarding = moving && (current === 'boat' || next === 'boat')
    const speed = bySeat
      ? Math.max(1.9, strideLength / 1.55)
      : boarding
        ? 2.85
        : personality === 'playful' || weather === 'storm'
          ? 1.38
          : 0.83
    if (moving) {
      progress = Math.min(1, progress + (dt * speed) / strideLength)
      stride += dt * speed * 10
      stepDistance += dt * speed
    }
    const leap = Math.min(1, 1.28 / strideLength)
    const phase = current === 'seat' ? progress / leap : (1 - progress) / leap
    const hop = boarding ? 3.48 * progress * (1 - progress) : bySeat && phase < 1 ? 1.85 * phase * (1 - phase) : 0
    // 跑到椅边才起跳，脚底在飞跃前后始终贴住地面或坐垫。
    const lift = current === 'seat' ? Math.min(phase, 1) : Math.max(0, 1 - phase)
    const ground = T.MathUtils.lerp(from[1], to[1], bySeat ? lift : progress)
    const x = from[0] + dx * progress
    const z = from[2] + dz * progress
    chase = !moving && current === 'flowers' && !dark && butterflies
    const active = !moving && touched > 0.7 && !chase
    const resting = active && (['boat', 'umbrella', 'towel'].includes(current) || (dark && current === 'porch'))
    const turn = onSeat
      ? throne.rotation.y
      : moving
        ? Math.atan2(dx, dz)
        : chase
          ? Math.sin(time * 2)
          : current === 'pier'
            ? 0.42
            : -0.28
    const ease = still ? 1 : 1 - Math.exp(-dt * 8)
    sleeping += (Number(resting) - sleeping) * ease
    cat.rotation.y += Math.atan2(Math.sin(turn - cat.rotation.y), Math.cos(turn - cat.rotation.y)) * ease
    const jump = still ? 0 : Math.sin(Math.PI * Math.min(1, touched * 1.84)) * 0.34 + hop
    cat.position.set(x, ground + jump, z)
    const walk = moving ? Math.sin(stride) : 0
    const stretch = active && hour >= 6 && hour < 10 && !resting ? Math.max(0, Math.cos(0.48 * time)) ** 6 : 0
    if (cape.visible) {
      cape.rotation.z = 0.055 * walk
      cape.rotation.x = -0.065 + 0.042 * Math.sin(time * 3.1) - 0.23 * jump
      cape.rotation.y = 0.083 * walk
    }
    head.position.y = 0.48 - sleeping * 0.231 + 0.018 * Math.abs(walk) - stretch * 0.06
    head.position.z = 0.03 + sleeping * 0.15 + stretch * 0.13
    head.rotation.x = sleeping * 0.37 + 0.044 * Math.sin(time * 1.7) - jump * 0.39
    head.rotation.y = 0.27 * Math.sin(time * 1.19) * (1 - sleeping)
    eyes.scale.y = Math.max(0.1, (1 - sleeping) * (1 - Math.max(0, Math.cos((time - 1.84) * 1.6)) ** 146))
    body.scale.set(1, 1 - sleeping * 0.26 + Math.sin(time * 2.15) * 0.028, 1 + sleeping * 0.32 + stretch * 0.23)
    body.position.y = 0.225 - sleeping * 0.054 + Math.abs(walk) * 0.013
    tail.rotation.z = 0.38 + 0.49 * Math.sin(time * (moving ? 5 : 2)) - sleeping * 0.23
    tail.rotation.y = -0.47 * Math.cos(time * 1.86)
    for (const { paw, end, phase } of paws) {
      paw.position.y = 0.066 + Math.max(walk * phase, 0) * 0.069
      paw.position.z = end * (0.118 + stretch * 0.115 + sleeping * 0.061) + walk * phase * 0.061
    }
    poseWardrobe(cat.userData.rig, walk, Math.min(1, jump * 2), sleeping)
    shadow.position.set(x, ground + 0.012, z)
    shadow.scale.set(0.292, 0.249, 1)
    shadow.material.opacity = Math.max(0, 0.18 - jump * 0.34)
    bug.visible = chase && !still
    if (bug.visible) {
      bug.position.set(x + Math.sin(time * 2) * 0.36, 1.53 + Math.cos(time * 3) * 0.11, z + 0.27)
      bug.children[0].rotation.z = Math.cos(time * 23)
      bug.children[1].rotation.z = -Math.cos(time * 23)
    }
    if (moving && !bySeat && weather === 'snow' && ground >= 0.62 && stepDistance > 0.15) {
      const mark = tracks[stepCount++ % tracks.length]
      mark.position.set(x + 0.056 * (stepCount % 2 ? 1 : -1), ground + 0.009, z)
      mark.rotation.y = cat.rotation.y
      mark.userData.created = time
      mark.visible = true
      stepDistance = 0
    }
    for (const mark of tracks)
      if (mark.visible) {
        const age = time - mark.userData.created
        mark.visible = weather === 'snow' && age < 7 && !still
        mark.scale.setScalar(1 - T.MathUtils.smoothstep(age, 4, 7))
      }
    if (progress >= 1) {
      current = route.shift()
      progress = 0
      if (current === 'porch' && ['drizzle', 'rain', 'storm'].includes(weather)) pause = 15
    }
  }
  return { sync, tick, summon }
}
