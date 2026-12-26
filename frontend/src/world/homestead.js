import * as T from 'three'
import { createResidence, floorRise } from './additions.js'
import { crown } from './orchard.js'
import { decorateHouse } from './houseTrim.js'
import { treeStage } from '../life/goalTree.js'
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
      crown(b, i % 2 ? 0x50b67c : 0x77c967, 0.489, 0.932, 0, 0.453, 0.49, 0.54)
    }
    crown(p, 0x9edb48, 0, 2.04, 0, 0.69, 0.68, 0.67)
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
    const stage = treeStage(days, life.treeTarget)
    petals.visible = stage === 'bloom' || stage === 'grown'
    ribbons.visible = ratio >= 1
  }
}

function createTrophies(root, house) {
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
          box(
            p,
            [teal, flame, gold, 0x4b64ab, ivory][i],
            i * 0.086 - 0.171,
            0.08 + h / 2,
            0.124,
            0.071,
            h,
            0.07
          )
        }
      },
      0.35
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
      -0.61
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
      -0.36
    ),
    model(house, 'trophy', -0.623, 1.742, 1.047, (p) => {
      for (let i = 0; i < 12; i++) {
        const t = 0.438 + i * 0.459
        oval(p, gold, 0.15 * Math.cos(t), 0.15 * Math.sin(t), 0, 0.043 + 0.025 * Math.sin((i / 11) * Math.PI))
      }
    }),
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
    shelves[3].position.y = 1.742 + floorRise(level)
    shelves.forEach((m, i) => {
      m.visible = items.includes(tags[i])
    })
  }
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
    oval(
      p,
      i % 2 ? 0x96a8ad : 0x607c82,
      0.633 * Math.cos(a),
      0.421,
      0.48 * Math.sin(a),
      0.173,
      0.173,
      0.192,
      true
    )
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
  forest: [4.353, -3.927, 1.32, 1.15, waterfall],
  spring: [5.436, -1.131, 0.981, 0.82, spring],
  observatory: [-5.316, 2.596, 1.042, 0.961, observatory],
  aquarium: [5.478, 1.248, 0.89, 0.84, reefGate],
  archipelago: [-0.27, -5.697, 0.791, 0.659, privateIslands],
}

export function createHomestead(scene, root) {
  const anchor = scene.getObjectByName('houseAnchor')
  const house = createResidence(anchor)
  const trim = decorateHouse(anchor, anchor.getObjectByName('cottageRoof'))
  const tree = createTree(root)
  const trophies = createTrophies(root, anchor)
  const areas = new Map()
  const steam = Array.from({ length: 5 }, () => oval(root, ivory, 0, 0, 0, 0.18, 0.151, 0.129))
  const vapour = new T.MeshBasicMaterial({
    color: 0xe7ffff,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  })
  for (const puff of steam) {
    puff.material = vapour
    puff.raycast = () => {}
    puff.visible = false
  }
  return {
    sync(life, now) {
      house.sync(life.house)
      trim.sync(life.house || 1, now)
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
          })
        )
      }
    },
    tick(t) {
      house.tick()
      trim.tick(t)
      const active = !!areas.get('spring')?.visible
      steam.forEach((puff, i) => {
        puff.visible = active
        if (!active) return
        const u = (t * 0.406 + i / 5) % 1
        puff.position.set(
          expansion.spring[0] + Math.cos(i * 4.67) * 0.27 + u * 0.172,
          0.446 + u * 0.782,
          expansion.spring[1] + Math.sin(i * 4.67) * 0.228
        )
        puff.scale.setScalar(0.13 * Math.sin(Math.PI * u))
      })
    },
  }
}
