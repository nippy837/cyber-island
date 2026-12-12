import * as T from 'three'
import { box, cylinder, group, mesh, oval, ring, tau } from './shapes.js'
import {
  cocoa,
  evergreen,
  flame,
  gold,
  grassTuft,
  ink,
  islet,
  ivory,
  model,
  oak,
  pool,
  rod,
  sides,
  teal,
} from './lifeShapes.js'

function flowerBeds(root) {
  for (const side of sides) {
    const pot = group(root, side * 0.84, 0, 1.196)
    box(pot, 0xee7645, 0, 0.13, 0, 0.73, 0.236, 0.23, 0.03)
    box(pot, 0xffac64, 0, 0.25, 0, 0.78, 0.052, 0.256, 0.02)
    for (let i = 0; i < 7; i++) {
      const x = i * 0.098 - 0.294
      oval(pot, i % 2 ? 0x419047 : 0x60b529, x, 0.309, 0, 0.119, 0.134, 0.127, true)
      oval(pot, [0xfd5286, gold, ivory][i % 3], x, 0.388 + Math.sin(i * 2) * 0.036, 0.044, 0.064)
    }
    // 拱门两边的三角支架撑着小雨棚，前门通道留空。
    rod(root, cocoa, [side * 0.41, 1.04, 0.97], [side * 0.41, 1.32, 1.42], 0.024)
  }
  for (let i = -4; i <= 4; i++) {
    const color = i % 2 ? ivory : teal
    box(root, color, 0.115 * i, 1.366, 1.165, 0.115, 0.055, 0.45).rotation.x = 0.19
    oval(root, color, 0.115 * i, 1.321, 1.38, 0.058, 0.055, 0.04)
  }
}

function windowPane(root, x, y, z, w, h) {
  box(root, cocoa, x, y, z, w + 0.085, h + 0.085, 0.053)
  box(root, 0x3f95b8, x, y, z + 0.03, w, h, 0.043)
  box(root, 0xffc971, x, y - h * 0.26, z + 0.057, w, h * 0.48, 0.025)
  box(root, ivory, x, y, z + 0.073, w, 0.027, 0.036)
  box(root, ivory, x, y, z + 0.073, 0.035, h, 0.034)
}

function dormer(root) {
  for (const s of sides) {
    const window = group(root, s * 0.89, 1.999, 0.32, (s * Math.PI) / 2)
    box(window, 0xffdc9d, 0, -0.075, -0.22, 0.682, 0.54, 0.622)
    windowPane(window, 0, -0.023, 0.107, 0.48, 0.32)
    box(window, teal, 0, 0.231, -0.19, 0.85, 0.12, 0.93, 0.022).rotation.x = 0.16
    for (let i = -2; i <= 2; i++) {
      box(window, 0x259e97, i * 0.18, 0.296, -0.19, 0.025, 0.031, 0.94, 0.01).rotation.x = 0.16
    }
    box(window, ivory, 0, 0.156, 0.266, 0.86, 0.068, 0.057)
    box(window, oak, 0, -0.275, 0.161, 0.698, 0.081, 0.18, 0.024)
  }
}

const lift = 0.84
function villa(root) {
  const wall = new T.Shape()
  wall.moveTo(-1.212, 1.26)
  wall.lineTo(1.212, 1.26)
  wall.lineTo(1.212, 1.42 + lift)
  wall.lineTo(0, 2.45 + lift)
  wall.lineTo(-1.212, 1.42 + lift)
  const geo = new T.ExtrudeGeometry(wall, { depth: 1.914, bevelEnabled: false })
  mesh(root, geo, 0xffdfaa, 0, 0, -0.957)
  for (const s of sides) {
    box(root, cocoa, 1.182 * s, 1.704, 0.946, 0.087, 0.96, 0.078)
    const side = group(root, s * 1.222, 1.719, 0, s * Math.PI * 0.5)
    box(side, ivory, 0, -0.406, 0.038, 2.09, 0.088, 0.103)
    for (const z of sides) windowPane(side, z * 0.42, 0, 0, 0.44, 0.429)
  }
  box(root, oak, 0, 1.355, 1.136, 2.65, 0.098, 0.55, 0.018)
  for (const x of [-0.73, 0, 0.73]) windowPane(root, x, 1.774, 0.961, 0.489, 0.545)
  for (let i = -7; i <= 7; i++) box(root, ivory, i * 0.175, 1.57, 1.392, 0.045, 0.337, 0.047)
  box(root, teal, 0, 1.747, 1.392, 2.597, 0.063, 0.086, 0.017)
  for (const side of sides) box(root, teal, 1.226 * side, 1.747, 1.195, 0.073, 0.063, 0.393)
}

function conservatory(root) {
  const glass = group(root, 1.19, 2.304, 0)
  box(glass, oak, 0, 0, 0, 0.961, 0.159, 1.873, 0.033)
  for (const side of sides) {
    box(glass, 0x8ce5e6, 0.128, 0.39, side * 0.862, 0.664, 0.679, 0.061)
    box(glass, ivory, 0.106, 0.742, side * 0.86, 0.765, 0.071, 0.08)
    box(glass, ivory, 0.101, 0.422, side * 0.912, 0.054, 0.724, 0.055)
  }
  box(glass, 0x4cbbcb, 0.445, 0.4, 0, 0.053, 0.685, 1.783)
  box(glass, 0x8ce5e6, 0.016, 0.868, 0, 1.073, 0.056, 1.83).rotation.z = -0.31
  for (let i = -2; i <= 2; i++) {
    const z = 0.436 * i
    box(glass, ivory, 0.474, 0.406, z, 0.071, 0.691, 0.058)
    box(glass, ivory, 0.031, 0.905, z, 1.073, 0.05, 0.058).rotation.z = -0.31
    oval(glass, 0x49ae65, 0.533, 0.163, z, 0.106, 0.16, 0.166, true)
    oval(glass, [0xff6681, gold, ivory][(i + 2) % 3], 0.571, 0.274, z, 0.091)
  }
  box(glass, teal, 0.513, 0.746, 0, 0.099, 0.099, 1.94)
}

// 升楼时保留原屋瓦和真实投影。阁楼整组顶点始终使用原高度，不累积升降误差。
function createResidence(scene, root) {
  const land = scene.getObjectByName('islandTerrain')
  const atticLamp = scene.getObjectByName('atticLamp')
  const { position, part } = land.geometry.attributes
  const roof = []
  for (let i = 0; i < part.count; i++) if (part.getX(i) === land.userData.attic) roof.push([i, position.getY(i)])
  const base = land.userData.chimney.y
  const lampY = atticLamp?.position.y
  const house = group(root, 0.31, 0.62, -0.8, -0.407)
  const garden = model(house, 'house', 0, 0, 0, flowerBeds)
  const attic = model(house, 'house', 0, 0, 0, dormer)
  const upper = model(house, 'house', 0, 0, 0, villa)
  const glass = model(house, 'house', 0, 0, 0, conservatory)
  let last = 0
  return (level = 1) => {
    if (level === last) return
    const dy = level >= 4 ? lift : 0
    garden.visible = level >= 2
    attic.visible = level >= 3
    attic.position.y = dy
    upper.visible = level >= 4
    glass.visible = level === 5
    for (const [i, y] of roof) position.setY(i, y + dy)
    position.needsUpdate = true
    land.userData.chimney.y = base + dy
    if (atticLamp) atticLamp.position.y = lampY + dy
    last = level
  }
}

function createTree(root) {
  const grove = group(root, -4.78, 0, 0.25)
  model(grove, 'goalTree', 0, 0, 0, (p) => {
    islet(p, 0.76, 0.77)
    for (let i = 0; i < 5; i++) grassTuft(p, 0.42 * Math.sin(i * 1.31), 0.47 * Math.cos(i * 1.31), 0.55)
    box(p, oak, 0.34, 0.503, 0.407, 0.047, 0.36, 0.044)
    box(p, ivory, 0.34, 0.652, 0.409, 0.311, 0.142, 0.052, 0.023)
    oval(p, flame, 0.342, 0.657, 0.444, 0.052)
  })
  const tree = group(grove, 0, 0.33, -0.11)
  model(tree, 'goalTree', 0, 0, 0, (p) => {
    cylinder(p, cocoa, 0, 0.694, 0, 0.082, 0.174, 1.388, 9)
    for (let i = 0; i < 5; i++) {
      const b = group(p, 0, 0.286 + i * 0.142, 0, 2.38 * i)
      rod(b, oak, [0, 0, 0], [0.491, 0.719, 0], 0.087, 0.041)
      oval(b, i % 2 ? 0x50b67c : 0x77c967, 0.489, 0.932, 0, 0.453, 0.49, 0.54)
    }
    oval(p, 0x9edb48, 0, 2.04, 0, 0.69, 0.68, 0.67)
  })
  const petals = model(tree, 'goalTree', 0, 0, 0, (p) => {
    for (let i = 0; i < 23; i++) {
      const n = group(p, 0, 1.34 + i * 0.043, 0, 2.34 * i)
      oval(n, i % 2 ? 0xff8bba : 0xffb9c7, i > 14 ? 0.62 : 0.878, 0, 0, 0.13)
      oval(n, 0xffe89e, i > 14 ? 0.72 : 0.98, 0.041, 0, 0.067)
    }
  })
  const ribbons = model(tree, 'goalTree', 0, 0, 0, (p) => {
    for (let i = 0; i < 9; i++) {
      const n = group(p, 0, 1.27 + i * 0.063, 0, 2.41 * i)
      cylinder(n, flame, 0.733, -0.199, 0, 0.012, 0.011, 0.4, 6)
      oval(n, gold, 0.733, -0.45, 0, 0.102, 0.14, 0.102)
    }
  })
  return (life) => {
    grove.visible = life.treeTarget > 0
    const days = life.treeDays || 0
    const ratio = days / (life.treeTarget || 1)
    tree.scale.setScalar(0.34 + Math.min(1, Math.sqrt(ratio)) * 0.69)
    petals.visible = days >= Math.min(30, Math.ceil(0.3 * life.treeTarget))
    ribbons.visible = ratio >= 1
  }
}

function createTrophies(root) {
  const shelves = [
    model(
      root,
      'trophy',
      -1.426,
      0.619,
      0.577,
      (p) => {
        box(p, oak, 0, 0.253, 0, 0.511, 0.506, 0.254, 0.018)
        for (let i = 0; i < 5; i++) {
          const h = 0.265 + 0.07 * Math.sin(i * 4)
          box(p, [teal, flame, gold, 0x4b64ab, ivory][i], i * 0.086 - 0.171, 0.08 + h / 2, 0.124, 0.071, h, 0.07)
        }
      },
      0.35,
    ),
    model(
      root,
      'trophy',
      -2.901,
      0.266,
      3.2,
      (p) => {
        rod(p, ink, [-0.245, 0.1, 0], [0.245, 0.1, 0], 0.023)
        for (const side of sides)
          cylinder(p, teal, 0.169 * side, 0.087, 0, 0.097, 0.097, 0.106, 10).rotation.z = Math.PI / 2
      },
      -0.61,
    ),
    model(
      root,
      'trophy',
      0.95,
      0.621,
      0.754,
      (p) => {
        box(p, flame, 0, 0.109, 0, 0.388, 0.219, 0.212, 0.029)
        box(p, ink, 0, 0.228, 0, 0.232, 0.088, 0.03, 0.013)
        box(p, gold, 0, 0.14, 0.116, 0.056, 0.052, 0.02)
      },
      -0.36,
    ),
    model(
      root,
      'trophy',
      -0.677,
      2.362,
      -0.085,
      (p) => {
        for (let i = 0; i < 12; i++) {
          const t = 0.438 + i * 0.459
          oval(p, gold, 0.15 * Math.cos(t), 0.15 * Math.sin(t), 0, 0.043 + 0.025 * Math.sin((i / 11) * Math.PI))
        }
      },
      -0.407,
    ),
    model(root, 'trophy', -1.363, 0.62, 2.287, (p) => {
      cylinder(p, 0x97a9ac, 0, 0.083, 0, 0.236, 0.209, 0.16)
      cylinder(p, pool, 0, 0.155, 0, 0.207, 0.207, 0.025)
      oval(p, 0x61efff, 0, 0.271, 0, 0.056, 0.15, 0.056)
      oval(p, 0x9cf3ff, 0, 0.455, 0, 0.063)
    }),
    model(root, 'trophy', 0.265, 0.62, 2.361, (p) => {
      box(p, ivory, 0, 0.15, 0, 0.221, 0.231, 0.244, 0.035)
      box(p, ink, 0, 0.337, 0, 0.34, 0.204, 0.263, 0.059)
      for (const side of sides) oval(p, 0x49ffff, 0.067 * side, 0.344, 0.132, 0.026, 0.045, 0.027)
      cylinder(p, ink, 0, 0.48, 0, 0.011, 0.011, 0.091)
      oval(p, flame, 0, 0.54, 0, 0.042)
    }),
    model(root, 'trophy', -4.27, 0.47, 0.906, (p) => {
      cylinder(p, 0x6a8992, 0, 0.164, 0, 0.16, 0.261, 0.33, 8)
      ring(p, gold, 0, 0.55, 0, 0.209, 0.042).rotation.x = 0
      oval(p, gold, 0, 0.551, 0, 0.133, 0.192, 0.134, true)
    }),
  ]
  const tags = ['study', 'sport', 'work', 'sleep', 'water', 'code', 'goal']
  return (items = [], level) => {
    shelves[3].position.y = 2.362 + (level >= 4 ? lift : 0)
    shelves.forEach((m, i) => {
      m.visible = items.includes(tags[i])
    })
  }
}

function veggiePatch(p) {
  for (let i = 0; i < 3; i++) {
    const z = -0.35 + i * 0.35
    box(p, 0x77432e, 0, 0.371, z, 1.19, 0.122, 0.327, 0.043)
    for (let x = -2; x <= 2; x++) {
      if (i === 0) grassTuft(p, x * 0.234, z, 0.95)
      else {
        oval(p, i === 2 ? 0xff8531 : flame, x * 0.234, 0.458, z, 0.115)
        cylinder(p, 0x399d3e, x * 0.234, 0.565, z, 0.02, 0.08, 0.06, 5)
      }
    }
  }
  for (const side of sides) box(p, oak, side * 0.657, 0.41, 0, 0.064, 0.19, 1.218)
}
function waterfall(p) {
  for (let i = 0; i < 9; i++) {
    const x = Math.cos(i * 2.41) * 0.789
    const z = -0.478 + Math.sin(i * 4.75) * 0.399
    evergreen(p, x, 0.33, z, 0.567 + (0.563 * (i % 3)) / 2)
  }
  oval(p, 0x728e98, 0, 0.684, -0.236, 0.8, 0.579, 0.475, true)
  oval(p, pool, 0, 0.333, 0.327, 0.628, 0.047, 0.453)
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.086
    rod(p, i % 2 ? pool : 0x99efff, [x, 1.145, 0.032], [x, 0.362, 0.429], 0.074)
    oval(p, ivory, x, 0.39, 0.454, 0.092)
  }
}
function spring(p) {
  oval(p, 0x24b9c0, 0, 0.357, 0, 0.68, 0.078, 0.503)
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14
    oval(p, i % 2 ? 0x96a8ad : 0x607c82, 0.633 * Math.cos(a), 0.421, 0.48 * Math.sin(a), 0.173, 0.173, 0.192, true)
  }
  for (const x of [-0.46, 0, 0.46]) rod(p, cocoa, [x, 0.33, -0.48], [x, 1, -0.48], 0.038)
  box(p, oak, 0, 0.978, -0.48, 1.19, 0.096, 0.162)
  for (let i = -1; i < 2; i++) box(p, 0x3755a7, i * 0.283, 0.775, -0.479, 0.25, 0.304, 0.05)
}
function observatory(p) {
  cylinder(p, ivory, 0, 0.658, 0, 0.626, 0.652, 0.659, 24)
  cylinder(p, ink, 0, 1, 0, 0.676, 0.676, 0.117, 24)
  mesh(p, new T.SphereGeometry(0.63, 24, 12, 0, tau, 0, Math.PI / 2), 0x4569ae, 0, 1.023, 0)
  box(p, ink, 0, 1.285, 0.341, 0.28, 0.52, 0.531)
  const lens = group(p, 0, 1.389, 0.412, 0.38)
  lens.rotation.x = -0.6
  for (const [z, r, h, c] of [
    [0.312, 0.153, 0.619, ivory],
    [0.664, 0.181, 0.151, gold],
    [0.744, 0.15, 0.032, ink],
  ])
    cylinder(lens, c, 0, 0, z, r, r, h, 20).rotation.x = Math.PI / 2
  for (let i = -1; i < 2; i++) oval(p, 0x267a9a, i * 0.231, 0.703, 0.607, 0.059, 0.122, 0.067)
}
function reefGate(p) {
  cylinder(p, pool, 0, 0.382, 0, 0.593, 0.678, 0.139)
  ring(p, ivory, 0, 0.454, 0, 0.569, 0.036)
  for (let i = 0; i < 3; i++) {
    const arc = mesh(p, new T.TorusGeometry(0.53, 0.038, 6, 18, Math.PI), teal, 0, 0.459, 0)
    arc.rotation.y = (i * Math.PI) / 3
  }
  for (const s of sides) {
    rod(p, flame, [0, 0.455, 0], [0, 0.76, 0], 0.043)
    rod(p, flame, [0, 0.577, 0], [s * 0.14, 0.733, 0], 0.035)
  }
}
function privateIslands(p) {
  for (const side of sides) {
    const island = group(p, side * 0.913, -0.057, side * 0.143)
    island.scale.setScalar(0.661)
    islet(island, 0.702, 0.654)
    evergreen(island, 0, 0.33, 0, 0.686)
  }
  box(p, ivory, 0, 0.593, 0, 0.676, 0.531, 0.592)
  cylinder(p, flame, 0, 0.983, 0, 0, 0.64, 0.321, 4).rotation.y = Math.PI / 4
  box(p, teal, 0, 0.513, 0.301, 0.181, 0.351, 0.03)
}
const expansion = {
  garden: [-4.81, -3.091, 1.07, 0.826, veggiePatch],
  forest: [4.353, -3.927, 1.32, 1.15, waterfall],
  spring: [5.436, -1.131, 0.981, 0.82, spring],
  observatory: [-5.316, 2.596, 1.042, 0.961, observatory],
  aquarium: [5.478, 1.248, 0.89, 0.84, reefGate],
  archipelago: [-0.27, -5.697, 0.791, 0.659, privateIslands],
}

export function createHomestead(scene, root) {
  const house = createResidence(scene, root)
  const tree = createTree(root)
  const trophies = createTrophies(root)
  const areas = new Map()
  const steam = Array.from({ length: 5 }, () => oval(root, ivory, 0, 0, 0, 0.18, 0.151, 0.129))
  const vapour = new T.MeshBasicMaterial({ color: 0xe7ffff, transparent: true, opacity: 0.48, depthWrite: false })
  for (const puff of steam) {
    puff.material = vapour
    puff.raycast = () => {}
    puff.visible = false
  }
  return {
    sync(life) {
      house(life.house)
      tree(life)
      trophies(life.trophies, life.house)
      for (const [id, item] of areas) item.visible = life.areas?.includes(id) ?? false
      for (const id of life.areas || []) {
        if (areas.has(id) || !expansion[id]) continue
        const [x, z, w, h, build] = expansion[id]
        areas.set(
          id,
          model(root, 'area:' + id, x, 0, z, (p) => {
            islet(p, w, h)
            build(p)
          }),
        )
      }
    },
    tick(t) {
      const active = !!areas.get('spring')?.visible
      steam.forEach((puff, i) => {
        puff.visible = active
        if (!active) return
        const u = (t * 0.406 + i / 5) % 1
        puff.position.set(
          expansion.spring[0] + Math.cos(i * 4.67) * 0.27 + u * 0.172,
          0.446 + u * 0.782,
          expansion.spring[1] + Math.sin(i * 4.67) * 0.228,
        )
        puff.scale.setScalar(0.13 * Math.sin(Math.PI * u))
      })
    },
  }
}
