import { createResidence, floorRise } from './additions.js'
import { crown } from './orchard.js'
import { decorateHouse } from './houseTrim.js'
import { treeStage } from '../life/goalTree.js'
import { box, cylinder, group, oval, ring } from './shapes.js'
import {
  cocoa,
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

function createTree(grove) {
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
  return (items = [], level, sites) => {
    shelves[3].position.y = 1.742 + floorRise(level)
    shelves.forEach((m, i) => {
      m.visible = items.includes(tags[i])
      if (m.visible && i !== 3) sites.place(m, 0.29, i === 1 ? 'beach' : 'grass')
    })
  }
}

export function createHomestead(root, anchors) {
  const anchor = anchors.house
  const house = createResidence(anchor)
  const trim = decorateHouse(anchor, anchor.getObjectByName('cottageRoof'))
  const tree = createTree(anchors.goalTree)
  const trophies = createTrophies(root, anchor)
  return {
    sync(life, now, sites) {
      house.sync(life.house)
      trim.sync(life.house || 1, now)
      tree(life)
      trophies(life.trophies, life.house, sites)
    },
    tick(t) {
      house.tick()
      trim.tick(t)
    },
  }
}
