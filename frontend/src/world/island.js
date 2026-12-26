import placements from '../decor/placements.json' with { type: 'json' }
import { plantMeadow, scatterShells } from './meadow.js'
import { soil } from './botany.js'
import * as T from 'three'
import {
  batch,
  box,
  contactShadows,
  cylinder,
  group,
  mesh,
  oval,
  partGroup,
  place,
  randomSequence,
  tau,
} from './shapes.js'
import { makeKitten } from './companion.js'
import { makeCottage } from './cottage.js'
import { addFruit, crown, fruitTree, pine } from './orchard.js'
import { lighthouse, jetty } from './marine.js'
import { coast } from './sea.js'
import { steppingStones } from './footpath.js'

import { islands } from './archipelago.js'

const { gx, gz, rx, rz, offset, y: lawn } = islands.home
const red = 0xf34d31,
  white = 0xfff9dc,
  ink = 0x294454,
  bark = 0x955537
const wood = 0xd89450,
  gold = 0xffbf20
export const plotX = [-0.74, 0, 0.74]

// 每个截面沿同一条岸线扫一圈，逐层收窄坡面，保持俯视和侧视都圆润。
export function terrace(root, part, color, width, depth, z, rings) {
  const vertices = [],
    indices = []
  const count = 112
  rings.forEach(([scale, y], row) => {
    for (let i = 0; i < count; i++) {
      const t = (i * tau) / count
      const r = scale * coast(t)
      vertices.push(Math.cos(t) * width * r, y, Math.sin(t) * depth * r + z)
      if (!row) continue
      const a = (row - 1) * count + i,
        b = (row - 1) * count + ((i + 1) % count)
      indices.push(a, a + count, b, b, a + count, b + count)
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mesh(root, geo, color, 0, 0, 0).userData.part = part
}

function bush(p, x, z, s) {
  for (let i = 0; i < 4; i++) {
    const r = [1, 0.76, 0.63, 0.7][i] * s
    crown(
      p,
      [0x5eaf33, 0x7ac435, 0x4f9740, 0x69b432][i],
      x + Math.sin(i * 2) * s,
      lawn + 0.12 * r,
      z + Math.cos(i * 2) * s * 0.48,
      r,
      r * 0.94,
      r,
      2.4 * i + x
    )
  }
}

function planters(parent) {
  for (const [index, x] of plotX.entries()) {
    const bed = partGroup(parent, 'plot' + index, x, 0, 0)
    soil(bed, 0.54, 0.684, 0.195, 109 + index)
    box(bed, 0xaa6133, 0, 0.086, 0, 0.725, 0.18, 0.91, 0.055)
    box(bed, 0x754127, 0, 0.164, 0, 0.62, 0.06, 0.78, 0.028)
    for (const side of [-1, 1]) {
      box(bed, 0xe2944c, 0, 0.18, side * 0.42, 0.7, 0.072, 0.075, 0.018)
      box(bed, 0xd98c40, side * 0.323, 0.18, 0, 0.068, 0.072, 0.86, 0.018)
      oval(bed, 0x975537, 0.13 * side, 0.198, -0.02 + 0.18 * side, 0.11, 0.047, 0.1, true)
    }
  }
}

function pathToShore(root) {
  const path = partGroup(root, 'path')
  for (const [x, z, y, r] of steppingStones) {
    oval(path, 0xd99b63, x, y - 0.01, z, r * 1.23, 0.066, r * 0.8)
    oval(path, 0xffdb98, x, y + 0.022, z, r * 1.18, 0.054, r * 0.8)
  }
}

function railing(fence, n) {
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) * 0.5) * 0.37
    box(fence, white, u, 0.25, 0, 0.175, 0.5, 0.099, 0.032)
    cylinder(fence, white, u, 0.537, 0, 0.019, 0.125, 0.105, 4).rotation.y = 0.78
  }
  for (const y of [0.14, 0.36]) box(fence, 0xffebc2, 0, y, -0.053, (n - 0.5) * 0.37, 0.079, 0.088)
}

function mailbox(post) {
  box(post, bark, 0, 0.35, 0, 0.104, 0.72, 0.104, 0.01)
  box(post, red, 0, 0.76, 0, 0.4, 0.34, 0.44, 0.086)
  box(post, 0xb63020, 0, 0.73, 0.217, 0.33, 0.052, 0.023)
  box(post, white, 0, 0.826, 0.226, 0.22, 0.039, 0.02, 0.006)
  box(post, ink, 0.205, 0.897, 0, 0.024, 0.32, 0.034)
  box(post, gold, 0.211, 1.022, 0.06, 0.032, 0.085, 0.129)
}

function umbrella(parasol) {
  const pole = new T.Group()
  cylinder(pole, wood, 0, 0.64, 0, 0.032, 0.04, 1.28)
  parasol.add(batch(pole))
  const canopy = new T.Group()
  for (let i = 0; i < 12; i++) {
    const color = i % 2 ? white : 0xffac0c
    const theta = (i * tau) / 12
    mesh(canopy, new T.SphereGeometry(0.845, 4, 5, theta, tau / 12, 0, 1.37), color, 0, 0, 0).scale.y = 0.51
    oval(
      canopy,
      color,
      -0.785 * Math.cos(theta + tau / 24),
      0.084,
      0.785 * Math.sin(theta + tau / 24),
      0.213,
      0.09,
      0.064
    ).rotation.y = theta + tau / 24 + Math.PI / 2
  }
  oval(canopy, wood, 0, 0.45, 0, 0.056)
  const shade = group(parasol, 0, 1.19, 0)
  shade.rotation.z = 0.17
  const top = batch(canopy)
  top.name = 'sunshade'
  shade.add(top)
}

function stripes(towel) {
  box(towel, white, 0, 0.015, 0, 0.7, 0.035, 1.03)
  for (let i = -2; i <= 2; i++) box(towel, 0x3cbdbd, 0, 0.041, i * 0.185, 0.7, 0.02, 0.086)
}

function beach(root, stage) {
  const ball = new T.Group()
  for (let i = 0; i < 6; i++)
    mesh(
      ball,
      new T.SphereGeometry(0.203, 5, 12, (i * tau) / 6, tau / 6),
      [red, white, gold, white, 0x1caad9, white][i],
      0,
      0,
      0
    )
  const toy = place(stage, batch(ball), -1.82, 0.436, 3.89)
  toy.userData.part = 'ball'
  toy.name = 'beachBall'
  toy.rotation.z = -0.61
  const starfish = partGroup(root, 'starfish')
  for (const [x, z] of [
    [-4.74, 2.244],
    [1.464, 3.948],
    [4.188, 2.676],
    [-1.116, 4.428],
    [2.952, 3.432],
  ]) {
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5 + x
      oval(
        starfish,
        0xff6b36,
        x + 0.081 * Math.sin(a),
        0.248,
        z + 0.081 * Math.cos(a),
        0.053,
        0.04,
        0.112
      ).rotation.y = a
    }
  }
}

export function makeIsland(scene) {
  const root = new T.Group()
  const rand = randomSequence(42)
  const shadows = []
  terrace(root, 'sand', 0xffda8d, rx, rz, 0, [
    [1.04, -0.18],
    [1, 0.01],
    [0.958, 0.151],
    [0.915, 0.222],
    [0.86, 0.233],
    [0.01, 0.233],
    [0, 0.233],
  ])
  terrace(root, 'soil', 0xd39a5d, gx, gz, offset, [
    [1.036, 0.21],
    [1, 0.407],
    [0.963, 0.555],
    [0.91, 0.567],
    [0, 0.567],
  ])
  terrace(root, 'grass', 0x99d85a, gx, gz, offset, [
    [1.004, 0.416],
    [0.993, 0.528],
    [0.976, 0.588],
    [0.94, 0.62],
    [0.86, 0.62],
    [0, 0.62],
  ])
  const bushes = partGroup(root, 'bush')
  for (const [x, z, s] of [
    [-3.9, 0.08, 0.35],
    [-3.28, -0.14, 0.37],
    [-0.94, -0.16, 0.3],
    [1.69, 0.22, 0.27],
    [3.99, 0.19, 0.22],
    [4.79, 0.45, 0.23],
    [-1.89, 2.01, 0.17],
    [0.65, 1.18, 0.23],
    [1.05, 2.94, 0.18],
    [2.74, 2.72, 0.15],
  ]) {
    bush(bushes, x, z, s)
    shadows.push([x, lawn, z, 2.1 * s, 1.62 * s])
  }
  const meadow = plantMeadow(scene)
  scatterShells(root)
  const rocks = partGroup(root, 'rock')
  for (let i = 0; i < 68; i++) {
    const a = rand() * tau,
      r = coast(a) * (0.85 + rand() * 0.17)
    const x = Math.cos(a) * r * rx,
      z = Math.sin(a) * r * rz
    if (z > 1.5 && (Math.abs(x) < 4.2 || (x > 0 && z < 2.87))) continue
    const s = 0.085 + rand() ** 2 * 0.38
    const y = r / coast(a) > 0.96 ? 0.01 : 0.164
    oval(
      rocks,
      [0x818787, 0x9e9990, 0xb5ac96, 0x737d85][i % 4],
      x,
      y,
      z,
      s * 1.25,
      s * 0.93,
      s,
      true
    ).rotation.x = a
  }
  pathToShore(root)
  beach(root, scene)
  shadows.push([-0.47, lawn, 1.39, 0.52, 1.24])
  const sand = partGroup(root, 'sand')
  for (let i = 0; i < 128; i++) {
    const a = rand() * tau,
      r = coast(a) * (0.852 + rand() * 0.062)
    const x = Math.cos(a) * r * rx,
      z = Math.sin(a) * r * rz
    if (z < 0.4 || (x < 0 && z > 2.4)) continue
    const s = 0.018 + rand() * 0.025
    oval(sand, i % 2 ? 0xe8ae63 : 0xffedc4, x, 0.231, z, s * 1.21, 0.018, s, true)
  }
  const terrain = batch(root)
  terrain.name = 'islandTerrain'
  scene.add(terrain)
  const patches = contactShadows(scene, shadows)
  const fixtures = []
  const apples = []

  // 场景、编辑器和服务端使用同一份默认坐标。模型和关联特效只保存局部坐标。
  function anchor(id, y = lawn) {
    const { x, z, angle } = placements[id]
    const obj = partGroup(scene, id, x, y, z, angle)
    fixtures.push({ id, obj, defaultPose: [x, z, T.MathUtils.radToDeg(angle)] })
    return obj
  }
  function shade(obj, width, depth = width, z = 0, y = 0) {
    const shadow = place(obj, new T.Mesh(patches.geometry, patches.material), 0, y + 0.006, z)
    shadow.rotation.x = -Math.PI / 2
    shadow.scale.set(width, depth, 1)
    shadow.raycast = () => {}
  }
  function fixture(id, build, y, climate = id) {
    const obj = anchor(id, y)
    const parts = new T.Group()
    build(parts)
    const mesh = batch(parts)
    mesh.userData.climate = climate
    obj.add(mesh)
    return obj
  }

  shade(fixture('lighthouse', lighthouse), 1.33)
  shade(fixture('mailbox', mailbox), 0.27)
  shade(fixture('plots', planters, lawn, 'planter'), 1.59, 0.8)
  shade(fixture('jetty', jetty, 0), 0.78, 1.14, 1.51, 0.01)
  for (const [i, n] of [5, 4, 4, 5].entries()) {
    fixture('fence' + i, (p) => railing(p, n), lawn, 'fence')
  }
  fixture('towel', stripes, 0.241)
  const parasol = anchor('umbrella', 0.21)
  shade(parasol, 0.88, 0.88, 0, 0.023)
  umbrella(parasol)

  // 海面建筑初始不显示。小屋、菜园和生态模块各自根据当前岛屿建模并控制显隐。
  for (const id of [
    'garden',
    'forest',
    'spring',
    'observatory',
    'aquarium',
    'archipelago',
    'goalTree',
    'tank',
  ]) {
    anchor(id, id === 'tank' ? 0.076 : 0).visible = false
  }

  const house = anchor('house')
  shade(house, 2.04, 1.62)
  house.name = 'houseAnchor'
  // 仅屋顶、阁楼和烟囱随楼层升高。它们和灯光始终使用相对房屋的坐标。
  const cottage = makeCottage()
  const attic = cottage.children.find((part) => part.userData.part === 'attic')
  attic.removeFromParent()
  delete attic.userData.part
  const walls = batch(cottage)
  const roof = batch(attic)
  walls.userData.climate = roof.userData.climate = 'house'
  roof.name = 'cottageRoof'
  house.add(walls, roof)
  const chimney = new T.Vector3(0.68, 2.68, -0.43)
  house.userData.chimney = chimney
  const lamps = [
    new T.Vector3(0, 3.19, 0.36),
    new T.Vector3(-0.78, 0.82, 1.11),
    new T.Vector3(0.78, 0.82, 1.11),
    new T.Vector3(1.35, 0.82, 0),
    new T.Vector3(0, 1.72, 1.09),
  ]

  // 每种树只合并一次网格。单独缩放树身，不改变枝头苹果和拖动锚点的坐标系。
  const pines = [0.76, 1.23, 0.82, 1.04, 1.2, 1.38, 1.04, 0.78, 0.59]
  const orchard = [1.04, 0.75]
  function plant(rows, tree, kind, radius) {
    tree.userData.climate = kind
    rows.forEach((size, index) => {
      const obj = anchor(kind + index)
      shade(obj, radius * size)
      const trunk = tree.clone()
      if (kind === 'pine') trunk.rotation.y = index * 2.39
      trunk.scale.setScalar(size)
      obj.add(trunk)
      if (kind === 'tree') addFruit(obj, size, apples, fixtures)
    })
  }
  plant(pines, pine(), 'pine', 0.88)
  plant(orchard, fruitTree(), 'tree', 1.13)
  const kitten = place(scene, makeKitten(), 0.39, lawn, 1.67, -0.28)
  kitten.userData.part = 'cat'
  return { chimney, kitten, lamps, apples, fixtures, meadow }
}
