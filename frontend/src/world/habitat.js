import * as T from 'three'
import { box, cylinder, group, mesh, oval, ring } from './shapes.js'
import { cocoa, flame, gold, ink, ivory, model, oak, pool, rod, sides, teal } from './lifeShapes.js'
import { drift, shore, traces } from './shore.js'

function shell(p, rare) {
  const colors = rare
    ? [0xfc7eaa, 0xff8b38, 0xffc42d, 0x7ee493, 0x53d8db, 0x7096fd, 0xb988e9]
    : [0xff6982, ivory]
  box(p, 0xf98667, 0, 0.031, 0.075, 0.146, 0.052, 0.084, 0.016)
  for (let i = 0; i < 7; i++) {
    const blade = group(p, 0, 0, 0.083, (i - 3) * 0.323)
    oval(blade, colors[i % colors.length], 0, 0.063, -0.119, 0.057, 0.046, 0.181).rotation.x = 0.26
  }
}

export function chest(p) {
  box(p, cocoa, 0, 0.169, 0, 0.52, 0.331, 0.361, 0.038)
  for (let i = 0; i < 3; i++) box(p, oak, 0, 0.063 + i * 0.087, 0, 0.495, 0.072, 0.378, 0.019)
  cylinder(p, 0xc67132, 0, 0.305, 0, 0.189, 0.189, 0.53, 16).rotation.z = Math.PI / 2
  box(p, ink, 0, 0.28, 0, 0.539, 0.043, 0.396, 0.013)
  for (const s of sides) {
    cylinder(p, gold, 0.184 * s, 0.305, 0, 0.197, 0.197, 0.049, 16).rotation.z = Math.PI / 2
    box(p, gold, 0.184 * s, 0.151, 0, 0.05, 0.303, 0.402, 0.014)
  }
  box(p, gold, 0, 0.272, 0.212, 0.108, 0.13, 0.041, 0.017)
  oval(p, ink, 0, 0.284, 0.234, 0.021)
}

function driftwood(p) {
  for (const s of sides) {
    rod(p, cocoa, [s * 0.316, 0.101, 0], [s * 0.031, 0.093, 0], 0.081, 0.116)
    rod(p, 0xfbc282, [s * 0.318, 0.101, 0], [s * 0.32, 0.101, 0], 0.066)
  }
  rod(p, oak, [0.021, 0.146, 0], [0.161, 0.246, -0.079], 0.058, 0.031)
}

function snowman(p) {
  oval(p, 0xffffff, 0, 0.286, 0, 0.308)
  oval(p, 0xffffff, 0, 0.678, 0, 0.236)
  for (const s of sides) {
    oval(p, ink, 0.089 * s, 0.712, 0.212, 0.026)
    rod(p, cocoa, [s * 0.203, 0.374, 0], [s * 0.476, 0.51, 0], 0.032, 0.023)
    rod(p, cocoa, [s * 0.388, 0.467, 0], [s * 0.382, 0.553, 0], 0.023, 0.016)
  }
  rod(p, 0xff7e14, [0, 0.668, 0.202], [0, 0.624, 0.387], 0.046, 0.004)
  for (let i = 0; i < 3; i++) oval(p, ink, 0, 0.21 + i * 0.091, 0.295, 0.028)
  ring(p, flame, 0, 0.497, 0, 0.202, 0.046)
  box(p, flame, 0.081, 0.387, 0.284, 0.091, 0.246, 0.047, 0.019).rotation.z = 0.24
  oval(p, teal, 0, 0.854, 0, 0.237, 0.183, 0.234)
  ring(p, 0x32bbbe, 0, 0.818, 0, 0.224, 0.04)
  oval(p, ivory, 0, 1.044, 0, 0.071)
}

function pet(p, fox) {
  const fur = fox ? 0xff762d : 0xfff7da
  oval(p, fur, 0, 0.203, 0, 0.207, 0.219, 0.195)
  oval(p, fur, 0, 0.417, 0.054, 0.23, 0.191, 0.21)
  oval(p, ivory, 0, 0.361, 0.164, 0.182, 0.114, 0.121)
  oval(p, fox ? ink : 0xf38476, 0, 0.389, 0.285, 0.03, 0.019, 0.018)
  if (fox) {
    oval(p, fur, 0.211, 0.157, -0.11, 0.226, 0.084, 0.091).rotation.z = 0.37
    oval(p, ivory, 0.404, 0.248, -0.116, 0.081, 0.088, 0.076)
  }
  for (const s of sides) {
    oval(p, ink, s * 0.093, 0.456, 0.241, 0.024, 0.032, 0.024)
    oval(p, ivory, s * 0.117, 0.067, 0.113, 0.079, 0.068, 0.113)
    if (fox) {
      cylinder(p, fur, 0.139 * s, 0.59, 0.028, 0.007, 0.126, 0.254, 3).rotation.z = -s * 0.29
    } else {
      oval(p, ivory, 0.116 * s, 0.678, 0, 0.089, 0.237, 0.071).rotation.z = -s * 0.26
      oval(p, 0xf69c97, 0.118 * s, 0.687, 0.042, 0.058, 0.173, 0.037).rotation.z = -s * 0.26
    }
  }
}

function snail(p) {
  oval(p, 0xffce72, 0, 0.062, 0, 0.226, 0.066, 0.085)
  oval(p, 0xfc9054, -0.044, 0.175, 0, 0.146)
  for (const s of sides) {
    rod(p, 0xffcb76, [0.158, 0.074, 0], [0.206, 0.209, s * 0.079], 0.018)
    oval(p, ink, 0.206, 0.209, s * 0.079, 0.024)
  }
  ring(p, cocoa, -0.044, 0.175, 0.123, 0.077, 0.014).rotation.x = 0
}
function frog(p) {
  oval(p, 0x73c929, 0, 0.126, 0, 0.198, 0.142, 0.157)
  oval(p, ivory, 0, 0.081, 0.071, 0.154, 0.081, 0.106)
  for (const s of sides) {
    oval(p, 0x63bc31, s * 0.097, 0.238, 0.052, 0.071)
    oval(p, ink, s * 0.097, 0.246, 0.111, 0.036)
    oval(p, 0x519928, 0.148 * s, 0.036, 0.059, 0.074, 0.036, 0.116)
  }
}

function ship(p) {
  cylinder(p, cocoa, 0, 0.139, 0, 0.969, 0.617, 0.434, 12).scale.z = 0.466
  cylinder(p, oak, 0, 0.359, 0, 0.978, 0.978, 0.087, 12).scale.z = 0.467
  for (const s of sides) {
    const mast = group(p, 0.362 * s, 0.349, 0)
    mast.scale.setScalar(s === 1 ? 0.83 : 1)
    cylinder(mast, cocoa, 0, 0.816, 0, 0.026, 0.05, 1.64)
    for (const h of [0.486, 1.081]) {
      box(mast, 0x364e67, 0, h, 0.091, 0.651, 0.491, 0.128, 0.043)
      oval(mast, gold, 0, h, 0.162, 0.086)
      rod(mast, ivory, [-0.373, h + 0.258, 0], [0.373, h + 0.258, 0], 0.022)
    }
    box(mast, flame, -0.154, 1.567, 0, 0.311, 0.138, 0.039)
  }
}
const residents = {
  ...shore,
  shell: [-1.516, 0.236, 3.766, (p) => shell(p, false)],
  rareShell: [-3.347, 0.234, 2.742, (p) => shell(p, true)],
  wood: [3.465, 0.237, 2.527, driftwood, -0.235],
  chest: [2.364, 0.237, 2.667, chest, -0.267],
  snail: [-0.876, 0.62, 2.095, snail, -0.438],
  frog: [0.884, 0.623, 1.992, frog, -0.474],
  bunny: [-0.881, 0.62, 0.873, (p) => pet(p, false), 0.34],
  fox: [2.924, 0.628, 1.979, (p) => pet(p, true), -0.36],
  snowman: [-1.026, 0.618, 2.214, snowman, 0.39],
  ship: [-4.068, 0.034, -4.601, ship, -0.39],
  puddle: [
    0.617,
    0.619,
    2.568,
    (p) => {
      oval(p, 0x5fbec4, 0, 0, 0, 0.373, 0.018, 0.241)
      oval(p, 0x86dfea, -0.124, 0.009, 0.083, 0.241, 0.011, 0.113)
      ring(p, 0xe4ffff, 0.113, 0.019, -0.073, 0.088, 0.009).scale.z = 0.6
    },
  ],
  wildflower: [
    -1.848,
    0.619,
    1.863,
    (p) => {
      for (let i = 0; i < 6; i++) {
        const x = Math.sin(i * 2.39) * 0.21,
          z = Math.cos(i * 2.39) * 0.17
        cylinder(p, 0x389945, x, 0.152, z, 0.011, 0.015, 0.31)
        oval(p, i % 2 ? 0xc884ff : 0xff75af, x, 0.321, z, 0.091, 0.124, 0.091)
      }
    },
  ],
}

const colors = {
  clown: 0xff6a1a,
  puffer: 0xd2823e,
  lantern: 0x3976bf,
  snowfish: 0xe4fbff,
  rainfish: 0xdb47ad,
  jelly: 0xb677fb,
  koi: 0xffba09,
  bluefish: 0x296fde,
}
export function fishModel(p, id) {
  const color = colors[id] || pool
  if (id === 'jelly') {
    mesh(p, new T.SphereGeometry(0.172, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), color, 0, 0, 0)
    for (let i = -2; i <= 2; i++) oval(p, 0xffc4f6, i * 0.063, -0.079, 0, 0.019, 0.128, 0.023)
    return
  }
  const high = id === 'puffer' ? 0.167 : 0.116
  oval(p, color, 0, 0, 0, 0.219, high, 0.092)
  oval(p, ivory, 0.015, -0.044, 0, 0.164, high - 0.031, 0.085)
  if (id === 'clown' || id === 'rainfish') {
    for (let i = 0; i < 3; i++)
      oval(
        p,
        id === 'rainfish' ? [gold, pool, 0x80eb9a][i] : ivory,
        i * 0.089 - 0.107,
        0,
        0,
        0.026,
        0.118,
        0.103,
      )
  }
  for (const s of sides) {
    oval(p, ink, 0.13, 0.029, s * 0.077, 0.024)
    oval(p, color, -0.219, s * 0.053, 0, 0.105, 0.038, 0.018).rotation.z = -s * 0.49
    oval(p, color, 0, -0.033, s * 0.083, 0.065, 0.029, 0.021).rotation.z = 0.45
  }
  if (id === 'lantern') {
    rod(p, ink, [0.012, 0.092, 0], [0.12, 0.222, 0], 0.012)
    oval(p, 0xfaef7d, 0.138, 0.223, 0, 0.046)
  }
}

function createTank(root) {
  const tank = group(root, 4.881, 0.076, 2.498, -0.176)
  model(tank, 'tank', 0, 0, 0, (p) => {
    box(p, oak, 0, 0.088, 0, 1.22, 0.228, 0.74, 0.029)
    box(p, 0x49bed5, 0, 0.52, -0.278, 1.116, 0.739, 0.034)
    box(p, ivory, 0, 0.874, 0, 1.161, 0.067, 0.636, 0.018)
    for (const side of sides) {
      box(p, teal, side * 0.547, 0.548, 0, 0.064, 0.667, 0.593)
      for (let i = 0; i < 4; i++)
        oval(p, 0x48ad6b, side * (0.421 - 0.065 * i), 0.239, 0.058, 0.051, 0.142, 0.039).rotation.z = i * 0.28
    }
  })
  const glass = box(tank, pool, 0, 0.519, 0, 1.112, 0.653, 0.553)
  glass.userData.part = 'tank'
  glass.material = new T.MeshPhongMaterial({
    color: 0x99faff,
    transparent: true,
    opacity: 0.241,
    depthWrite: false,
    shininess: 64,
  })
  let fish = []
  let last
  return {
    sync(items = []) {
      tank.visible = items.length > 0
      const key = items.join()
      if (key === last) return
      last = key
      for (const f of fish) {
        f.removeFromParent()
        f.geometry.dispose()
        f.material.dispose()
      }
      fish = items.map((id) => model(tank, 'tank', 0, 0, 0, (p) => fishModel(p, id)))
    },
    tick(time) {
      fish.forEach((f, i) => {
        const a = time * (0.77 + i * 0.04) + i * 2.47
        f.position.set(
          0.316 * Math.sin(a),
          0.38 + (i % 3) * 0.139 + Math.cos(a * 2) * 0.035,
          0.142 * Math.cos(a),
        )
        f.scale.setScalar(fish.length > 6 ? 0.43 : 0.62)
        f.rotation.y = Math.atan2(0.45 * Math.sin(a), Math.cos(a))
      })
    },
  }
}

function previewLife(current, sky) {
  const visible = current.filter(
    (id) => !['ship', 'snail', 'puddle', 'frog', 'snowman', 'bee', 'mushroom'].includes(id),
  )
  if (sky === 'fog') visible.push('ship')
  if (sky === 'snow') visible.push('snowman')
  if (sky === 'drizzle') visible.push('puddle', 'snail')
  if (sky === 'rain' || sky === 'storm') visible.push('puddle', 'frog')
  return visible
}

export function createHabitat(root) {
  const items = new Map()
  const keeps = new Map()
  const tank = createTank(root)
  const gutter = group(root, 0.31, 0.62, -0.8, -0.407)
  let eaves = 1.239
  const drops = Array.from({ length: 8 }, (_, i) =>
    oval(gutter, 0x76dcfc, i % 2 === 0 ? 1.48 : -1.48, 0, 1.015 - (i % 4) * 0.562, 0.028, 0.069, 0.028),
  )
  const line = group(root, 0.944, 0.34, 5.097)
  model(line, 'bobber', 0, 0, 0, (p) => {
    rod(p, cocoa, [0, 0, 0], [-0.27, 0.415, -0.064], 0.038)
    rod(p, 0x268579, [-0.27, 0.415, -0.064], [-1.011, 0.781, 0.006], 0.031, 0.016)
    rod(p, ivory, [-1.011, 0.781, 0.006], [-1.371, -0.27, 0.205], 0.007)
  })
  const bobber = model(line, 'bobber', -1.371, -0.271, 0.205, (p) => {
    oval(p, ivory, 0, 0, 0, 0.116, 0.138, 0.116)
    oval(p, flame, 0, 0.052, 0, 0.109)
    cylinder(p, flame, 0, 0.185, 0, 0.018, 0.023, 0.244)
  })
  const ripple = ring(line, 0xecffff, -1.371, -0.313, 0.205, 0.243, 0.017)
  ripple.raycast = () => {}
  let biting = false
  return {
    sync(life, preview, visits = []) {
      const current = life.environment || []
      const environment = preview ? previewLife(current, preview) : current
      for (const [id, item] of items) item.visible = environment.includes(id)
      for (const id of environment) {
        if (items.has(id) || !residents[id]) continue
        const [x, y, z, build, yaw] = residents[id]
        const result = model(root, 'eco:' + id, x, y, z, build, yaw)
        if (id === 'ship') result.castShadow = false
        items.set(id, result)
      }
      // 好友的脚印和礼物独立于生态，切岛、访友、退出登录时立即隐藏。
      for (const item of keeps.values()) item.visible = false
      for (const { type } of visits) {
        if (!traces[type]) continue
        if (!keeps.has(type)) keeps.set(type, model(root, 'trace:' + type, ...traces[type]))
        keeps.get(type).visible = true
      }
      gutter.visible = environment.includes('puddle')
      eaves = 1.239 + (life.house >= 4 ? 0.84 : 0)
      tank.sync(life.tank)
    },
    bite(life, now) {
      line.visible = life.biteAt > 0
      const before = biting
      biting = line.visible && now >= life.biteAt
      return before !== biting
    },
    tick(time, still) {
      drift(items, time, still)
      if (gutter.visible)
        drops.forEach((drop, i) => {
          const u = (i * 0.723 + time * 1.16) % 1
          drop.position.y = eaves * (1 - u * u)
        })
      if (line.visible) {
        bobber.position.y =
          -0.271 +
          Math.sin(time * 2.66) * 0.025 -
          (biting ? 0.157 * (still ? 1 : Math.abs(Math.sin(time * 9))) : 0)
        ripple.scale.setScalar(biting ? 1.39 + 0.41 * Math.cos(time * 7.56) : 1)
      }
      const ship = items.get('ship')
      if (ship?.visible) ship.position.y = 0.033 + 0.061 * Math.sin(time * 1.45)
      for (const id of ['frog', 'bunny', 'fox']) {
        const item = items.get(id)
        if (item?.visible)
          item.position.y =
            residents[id][1] +
            Math.max(0, Math.cos(time * 1.13 + id.length)) ** 31 * (id === 'fox' ? 0.05 : 0.152)
      }
      tank.tick(time)
    },
  }
}
