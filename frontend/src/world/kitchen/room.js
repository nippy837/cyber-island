import * as T from 'three'
import { batch, box, contactShadows, cylinder, group, mesh, oval, ring, tau } from '../shapes.js'
import { board, turned } from '../miniature.js'
import { idealHeat, dials } from './utensils.js'
import { model, rod, sides } from '../lifeShapes.js'
import { at, joinery, pipe, weave } from './joinery.js'
import { galleyWall, kitchenShelves, produceBasket, recipeBook, towel } from './sundries.js'

const oak = 0xd38a4e,
  walnut = 0x874222,
  brass = 0xefaf48,
  cream = 0xffefd6

// 窗框只包围开口，玻璃内的海岛由 stage 使用室外相机绘制。
function wall({ timber, details, metal }) {
  const frame = at(timber, 0, 0, 0, 'window')
  for (const [x, w, n, h, y] of [
    [-1.225, 2.15, 10, 2.58, 1.29],
    [2.075, 0.45, 2, 2.58, 1.29],
    [0.85, 2, 9, 0.92, 0.46],
    [0.85, 2, 9, 0.27, 2.455],
  ]) {
    board(frame, walnut, x, y, -1.3, w, h, 0.092)
    for (let i = 0; i < n; i++) {
      board(
        frame,
        [0xc47437, 0xab5c32, 0xb9632e, 0xb76838][i % 4],
        x + ((i + 0.5) / n - 0.5) * w,
        y,
        -1.238,
        w / n - 0.004,
        h,
        0.062,
        0.008
      )
    }
  }
  for (const s of sides) {
    board(frame, 0x9b4a22, 0.85 + s * 1.04, 1.615, -1.17, 0.111, 1.58, 0.18, 0.013)
    board(frame, 0xe4964c, 0.85 + s * 0.993, 1.615, -1.071, 0.031, 1.45, 0.041)
    board(frame, 0x93481e, s * 2.248, 1.28, -1.144, 0.105, 2.58, 0.203)
    for (let i = 0; i < 5; i++) oval(metal, brass, s * 2.248, 0.23 + 0.51 * i, -1.038, 0.015, 0.015, 0.008)
  }
  board(frame, oak, 0.85, 0.891, -1.085, 2.27, 0.09, 0.46, 0.015)
  board(frame, 0x8f431f, 0.85, 0.84, -0.894, 2.18, 0.051, 0.046)
  board(frame, 0x834223, 0, 2.49, -1.13, 4.62, 0.176, 0.24, 0.017)
  board(frame, 0xe59043, 0, 2.405, -1.02, 4.64, 0.053, 0.08)
  for (let i = 0; i < 9; i++) {
    const x = 0.85 + (i - 4) * 0.22,
      shade = i % 2 ? 0xffe8c4 : 0xdf3629
    const cloth = mesh(
      details,
      turned(
        [
          [0, -0.102],
          [0.065, -0.087],
          [0.103, -0.044],
          [0.11, 0],
          [0.11, 0.297],
          [0, 0.3],
        ],
        20
      ),
      shade,
      x,
      1.915 + 0.038 * (1 - ((i - 4) / 4) ** 2),
      -1.084
    )
    cloth.scale.set(1, 1.34, 0.24)
    cloth.rotation.x = -0.185
  }
  board(frame, 0xf2a052, 0.85, 2.313, -1.071, 2.14, 0.076, 0.083)
  board(frame, 0x894225, 0, 0.06, -1.138, 4.56, 0.134, 0.18)
}

function cabinet(room, x, z, w, h, d, part) {
  const wood = at(room.timber, x, 0, z, part),
    knobs = at(room.metal, x, 0, z, part)
  board(wood, 0x46553e, 0, h * 0.47, 0, w - 0.012, h * 0.94, d - 0.057)
  board(wood, 0x384434, 0, 0.055, 0, w - 0.044, 0.109, d - 0.018)
  const count = Math.max(1, Math.round(w / 0.47)),
    gap = w / count
  for (let i = 0; i < count; i++) {
    const mid = -w * 0.5 + gap * (i + 0.5)
    board(wood, 0x96ad84, mid, h * 0.5, d * 0.5, gap - 0.009, h - 0.1, 0.047)
    board(wood, 0x788b64, mid, h * 0.5, d * 0.5 + 0.024, gap - 0.079, h - 0.176, 0.012)
    board(wood, 0x91a378, mid, h * 0.5, d * 0.5 + 0.031, gap - 0.109, h - 0.208, 0.012)
    if (part === 'stove') continue
    const handle = mid + (i % 2 ? -1 : 1) * (gap * 0.5 - 0.067)
    cylinder(knobs, 0x945621, handle, h - 0.131, d * 0.5 + 0.045, 0.032, 0.032, 0.032).rotation.x =
      Math.PI / 2
    oval(knobs, brass, handle, h - 0.131, d * 0.5 + 0.072, 0.033, 0.035, 0.029)
  }
  board(wood, 0x86512a, 0, h - 0.084, 0, w, 0.045, d + 0.086)
  board(wood, oak, 0, h - 0.038, 0, w, 0.076, d + 0.108, 0.013)
}

function sink(room) {
  const basin = at(room.glaze, -1.32, 0.68, 0.63, 'sink')
  const brassware = at(room.metal, -1.32, 0.68, 0.63, 'sink')
  // 围出下沉的白瓷池，龙头位于右侧，避免挡住小猫的脸。
  box(basin, 0xdac8aa, 0, -0.129, 0, 0.76, 0.057, 0.481, 0.023)
  for (const s of sides) {
    box(basin, cream, s * 0.362, -0.067, 0, 0.061, 0.163, 0.515, 0.024)
    box(basin, cream, 0, -0.068, s * 0.228, 0.737, 0.161, 0.061, 0.024)
  }
  ring(brassware, 0x877466, 0, -0.099, 0, 0.047, 0.009)
  cylinder(brassware, 0x6d5b47, 0, -0.101, 0, 0.039, 0.04, 0.01, 24)
  pipe(
    brassware,
    brass,
    [
      [0.305, 0, 0.157],
      [0.305, 0.346, 0.157],
      [0.289, 0.452, 0.149],
      [0.17, 0.52, 0.081],
      [0.024, 0.488, 0],
      [0, 0.41, 0],
    ],
    0.021
  )
  for (const [r, y] of [
    [0.054, 0.027],
    [0.036, 0.076],
    [0.04, 0.16],
  ])
    cylinder(brassware, brass, 0.305, y, 0.157, r, r + 0.003, 0.04)
  cylinder(brassware, brass, 0, 0.415, 0, 0.032, 0.032, 0.046)
  ring(brassware, 0x9b5d1c, 0, 0.397, 0, 0.032, 0.004)
  rod(brassware, brass, [0.305, 0.164, 0.166], [0.305, 0.164, 0.239], 0.016)
  oval(brassware, brass, 0.305, 0.164, 0.244, 0.028)
  towel(at(room.cotton, -1.507, 0.695, 0.817, 'sink'))
}

function hearth(room) {
  const hob = at(room.metal, 0.72, 0.68, 0.51, 'stove')
  const iron = 0x403736
  board(hob, 0x746156, 0, -0.008, 0, 0.717, 0.032, 0.566)
  board(hob, 0xa69886, 0, -0.006, 0, 0.67, 0.033, 0.52)
  cylinder(hob, iron, 0, 0.015, 0, 0.185, 0.184, 0.013, 32)
  ring(hob, 0x242122, 0, 0.025, 0, 0.151, 0.013)
  for (let i = 0; i < 4; i++) {
    const bar = group(hob, 0, 0, 0, (i * tau) / 4)
    const size = i % 2 ? 0.288 : 0.234
    board(bar, iron, 0, 0.026, size, i % 2 ? 0.49 : 0.608, 0.036, 0.034)
    board(bar, iron, 0, 0.034, (size + 0.127) * 0.5, 0.041, 0.052, size - 0.096)
  }
  for (const s of sides) {
    cylinder(hob, iron, 0.166 * s, -0.117, 0.363, 0.056, 0.056, 0.055, 32).rotation.x = Math.PI / 2
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.454
      const tick = box(
        hob,
        i === 5 ? 0xe96433 : 0xffedc4,
        0.166 * s + 0.071 * Math.sin(a),
        -0.117 + 0.071 * Math.cos(a),
        0.381,
        i % 5 ? 0.003 : 0.005,
        i % 5 ? 0.007 : 0.012,
        0.005
      )
      tick.rotation.z = -a
    }
  }
  board(hob, 0x544843, 0, -0.117, 0.341, 0.7, 0.093, 0.039)
}

function bench(room, x, z, w, d, y, kitchen = false) {
  const surface = at(room.timber, x, y, z)
  if (kitchen) {
    box(surface, 0xffb660, 0, -0.041, 0, w, 0.082, d, 0.019)
    board(surface, 0xf3a045, 0, -0.082, 0, w - 0.035, 0.019, d - 0.034)
  } else {
    board(surface, 0xd98b47, 0, -0.037, 0, w, 0.074, d, 0.019)
  }
  board(surface, 0x91502b, 0, -0.085, 0, w - 0.095, 0.042, d - 0.065)
  const pairs = Math.ceil(w / 1.1) + 1
  for (let i = 0; i < pairs; i++) {
    const a = i / (pairs - 1) - 0.5
    for (const s of sides) {
      const xx = (w - 0.159) * a
      rod(
        surface,
        0xc67335,
        [(w - 0.104) * a, -y + 0.012, (d / 2 - 0.043) * s],
        [xx, -0.069, (d / 2 - 0.077) * s],
        0.026,
        0.038
      )
      if (kitchen) oval(room.metal, 0x894215, x + xx, y - 0.034, z + s * d * 0.502, 0.017, 0.017, 0.006)
      oval(room.metal, brass, x + xx, y - 0.034, z + s * d * 0.511, 0.012, 0.012, 0.006)
    }
  }
}

function workshop(room, prep, basin) {
  const { timber, cotton } = room
  for (let i = 0; i < 52; i++) {
    const plank = (i - 17) * 0.202 - 1.162
    board(timber, [0x985126, 0xbb6b38, 0xac5e32][i % 3], 0, -0.071, plank, 11.6, 0.142, 0.201, 0.006)
  }
  board(timber, 0x80401e, 0, -0.18, 0.454, 11.6, 0.071, 11.4)
  // 水池下留出滑轨空间。切片转移到托盘之后，案台降低并滑回，露出小板凳。
  const ledge = at(basin.timber, -1.32, 0.499, 0.609, 'sink')
  board(ledge, oak, 0, 0, 0, 0.831, 0.06, 0.572)
  board(ledge, 0x718064, -0.365, -0.249, 0, 0.09, 0.498, 0.537)
  board(ledge, 0x637753, 0, -0.249, -0.25, 0.821, 0.492, 0.043)
  board(ledge, 0x748363, 0, -0.249, 0.25, 0.82, 0.492, 0.043)
  board(ledge, 0x80946d, 0, -0.24, 0.276, 0.729, 0.409, 0.019)
  board(ledge, 0x4f6642, 0, -0.24, 0.289, 0.633, 0.331, 0.01)
  cabinet(room, -2.03, 0.605, 0.561, 0.68, 0.524, 'shelf')
  const boardTop = at(prep.timber, -0.403, 0.64, 0.64, 'board')
  board(boardTop, oak, 0, 0, 0, 0.977, 0.08, 0.444, 0.013)
  board(boardTop, walnut, 0, -0.057, 0, 0.936, 0.037, 0.41)
  for (const s of sides) {
    board(boardTop, 0x8ca17a, s * 0.353, -0.147, 0, 0.048, 0.156, 0.383)
    board(boardTop, 0x93ab82, 0, -0.163, s * 0.186, 0.923, 0.202, 0.052)
    board(boardTop, 0x6b805c, 0, -0.162, s * 0.216, 0.842, 0.134, 0.013)
    oval(prep.metal, brass, -0.403, 0.476, 0.64 + s * 0.246, 0.03)
  }
  // 滑台下的两道套筒只改变伸出量，板面和拉手保持原始比例。
  for (const s of sides) {
    cylinder(boardTop, 0x836045, s * 0.372, -0.28, 0, 0.037, 0.04, 0.178, 10)
  }
  cabinet(room, 0.72, 0.516, 0.737, 0.68, 0.562, 'stove')
  cabinet(room, 1.679, 0.63, 1.17, 0.68, 0.52, 'serve')
  board(at(prep.timber, -0.4, 0.715, 0.64, 'board'), 0xe9a450, 0, -0.0175, 0, 0.779, 0.035, 0.45, 0.012)
  // 案板把手及铁箍。
  board(prep.timber, oak, 0.013, 0.701, 0.61, 0.139, 0.034, 0.108, 0.012)
  ring(prep.metal, 0x996236, 0.052, 0.718, 0.61, 0.022, 0.004)
  board(at(cotton, 1.5, 0.684, 0.63, 'serve'), 0xfff1db, 0, 0, 0, 0.574, 0.012, 0.439, 0.004).rotation.y =
    -0.09
  // 相邻踏板留窄缝，炉前凳面略宽，正面可辨包边、铆钉和猫爪接触。
  bench(room, -1.069, 0.14, 1.562, 0.34, 0.33)
  bench(room, 0.032, 0.14, 0.623, 0.421, 0.33, true)
  bench(room, 0.948, 0.14, 1.193, 0.34, 0.33)
  sink(basin)
  hearth(room)
  produceBasket(room, -1.987, 0.68, 0.618)
  recipeBook(room, 2.013, 0.68, 0.604)
}

function dining(room) {
  const wood = at(room.timber, -1.43, 0, 1.75, 'table')
  for (const s of sides) {
    for (const t of sides)
      rod(wood, walnut, [s * 0.348, 0, t * 0.232], [s * 0.318, 0.481, t * 0.217], 0.031, 0.037)
  }
  board(wood, oak, 0, 0.49, 0, 0.83, 0.06, 0.59, 0.016)
  board(at(room.cotton, -1.43, 0.523, 1.75, 'table'), cream, 0, 0, 0, 0.381, 0.008, 0.6, 0.002)
  bench(room, -1.43, 1.33, 0.46, 0.379, 0.265)
  for (const s of sides) rod(wood, walnut, [s * 0.182, 0.266, -0.563], [s * 0.182, 0.607, -0.6], 0.019)
  board(wood, 0xe3a555, 0, 0.559, -0.609, 0.435, 0.138, 0.031)
}

// 对面的三块木板挂着本店的招牌食材，浮雕和壁板一起合批。
function gardenRelief(panel, offset) {
  board(panel, offset < 0 ? 0x63836e : offset ? 0x4d797b : 0x913f32, 0, 0, 0, 0.862, 1.03, 0.041)
  oval(panel, cream, 0, 0, 0.018, 0.326, 0.336, 0.031)
  const fruit = group(panel, 0, -0.031, 0.055)
  if (offset < 0) {
    fruit.rotation.z = -0.52
    cylinder(fruit, 0xf99932, 0, 0, 0, 0.093, 0.02, 0.321, 20)
    oval(fruit, 0xfb8d28, 0, 0.151, 0, 0.095, 0.041, 0.094)
    for (const s of [-1, 0, 1])
      oval(fruit, 0x74a32f, s * 0.044, 0.219, 0, 0.027, 0.072, 0.014).rotation.z = -s * 0.67
    return
  }
  const pumpkin = offset > 0
  for (const n of [-2, 2, -1, 1, 0]) {
    if (pumpkin)
      oval(
        fruit,
        n % 2 ? 0xe68120 : 0xfba028,
        n * 0.065,
        0,
        0.019 - 0.007 * Math.abs(n),
        0.09,
        0.163 - 0.009 * n * n,
        0.039
      )
    else {
      const sprig = group(fruit, 0, 0.124, 0.06, n * 1.257)
      oval(sprig, 0x639838, 0, 0, 0.071, 0.028, 0.017, 0.083).rotation.x = 0.23
    }
  }
  if (!pumpkin) oval(fruit, 0xdb4729, 0, -0.019, 0, 0.191, 0.162, 0.091)
  cylinder(fruit, 0x568434, 0.008, 0.173, 0.03, 0.021, 0.029, 0.109).rotation.z = -0.34
}

// 相机可以绕过迎客面；从车内回望时看见的也是木墙、横梁和装饰。
// 只显示背向相机的一侧，分开合批，隐藏的墙不挡射线和光。
function lining(root, grain, cloth) {
  const walls = []
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2
    const extent = i === 2 ? 2.34 : i === 0 ? 1.42 : 2.45
    const frame = group(root, -extent * Math.sin(yaw), 0, -extent * Math.cos(yaw), yaw)
    const parts = joinery(),
      timber = parts.timber
    box(timber, 0x754123, 0, 2.38, -0.08, 11, 4.84, 0.12)
    for (let n = -19; n <= 19; n++) {
      const x = n * 0.28
      box(timber, [0xb76a3e, 0xa95431, 0xc07745, 0xbf6d3b][(n + 20) % 4], x, 2.35, -0.005, 0.277, 4.76, 0.068)
      if (n % 5 === 0) board(timber, 0x8d492a, x, 2.23, 0.034, 0.073, 4.47, 0.075)
    }
    for (const y of [0.07, 0.83, 2.49, 3.53]) {
      board(timber, 0x8f4726, 0, y, 0.042, 11, 0.138, 0.101)
      board(timber, 0xe5a75b, 0, y + 0.069, 0.047, 11, 0.029, 0.11)
    }
    if (i === 2) {
      for (const offset of [-1.39, 0, 1.39]) {
        for (const edge of sides) {
          board(timber, 0x773b20, offset + edge * 0.46, 1.64, 0.109, 0.069, 1.14, 0.075)
          board(timber, oak, offset, 1.64 + edge * 0.55, 0.109, 0.94, 0.073, 0.075)
        }
        gardenRelief(at(parts.details, offset, 1.64, 0.097), offset)
      }
    }
    parts.mount(frame, grain, cloth)
    for (const child of frame.children) child.castShadow = false
    walls.push({ frame, x: Math.sin(yaw), z: Math.cos(yaw) })
  }
  return (eye) => {
    for (const wall of walls)
      wall.frame.visible =
        wall.x * (eye.x - wall.frame.position.x) + wall.z * (eye.z - wall.frame.position.z) > 0.14
  }
}

function flameDials(root) {
  const knobs = dials.map((x) => {
    const knob = model(root, 'stove', x, 0.563, 0.917, (p) => {
      cylinder(p, 0xbc692d, 0, 0, -0.002, 0.052, 0.053, 0.042, 36).rotation.x = Math.PI / 2
      cylinder(p, 0xf1a547, 0, 0, 0.019, 0.049, 0.046, 0.01, 36).rotation.x = Math.PI / 2
      ring(p, 0xd47821, 0, 0, 0.022, 0.045, 0.003).rotation.x = Math.PI / 2
      box(p, 0xffda7b, 0, 0, 0.029, 0.017, 0.081, 0.021, 0.004)
      oval(p, 0x864215, 0, 0.029, 0.041, 0.004, 0.006, 0.003)
    })
    knob.name = 'cook:dial:' + x
    knob.material.shininess = 45
    const target = oval(root, 0x65eda2, x, 0.563, 0.908, 0.009, 0.009, 0.007)
    return { x, knob, target }
  })
  return (work, t, recipe) => {
    const ideal = idealHeat(recipe)
    const live = t >= 15 && t < 23
    for (const { x, knob, target } of knobs) {
      const angle = 4.54 * (ideal - 0.5)
      target.visible = live
      target.position.set(x + 0.074 * Math.sin(angle), 0.563 + 0.074 * Math.cos(angle), 0.909)
      knob.rotation.z = (0.5 - (work.heat.power ?? ideal)) * 4.54
    }
  }
}

export function createKitchenRoom(scene) {
  const root = group(scene, 0, 0, 0)
  const dialsTick = flameDials(root)
  const grain = weave(false),
    cloth = weave(true)
  const drawWalls = lining(root, grain, cloth)
  const tapHandle = model(root, 'sink', -1.015, 0.844, 0.874, (p) => {
    rod(p, brass, [-0.054, 0, 0], [0.054, 0, 0], 0.009)
    for (const side of sides) oval(p, cream, side * 0.054, 0, 0, 0.014)
  })
  tapHandle.name = 'cook:faucet'
  const shell = joinery(),
    furnishings = joinery(),
    back = group(root, 0, 0, 0)
  // 旋到侧面时，靠近相机的一侧逐渐隐去，远侧保留木墙和挂件。
  const sidesOfCart = sides.map((s) => {
    const wing = group(root, 2.354 * s, 0, 0.436, (-s * Math.PI) / 2)
    const panels = joinery()
    galleyWall(panels, s)
    panels.mount(wing, grain, cloth)
    for (const piece of wing.children) {
      piece.castShadow = false
      piece.material.transparent = true
      piece.material.forceSinglePass = true
    }
    return (eye) => {
      const opacity = T.MathUtils.smoothstep(2.24 - s * eye, 0, 0.245)
      wing.visible = opacity > 0.001
      if (wing.visible) for (const piece of wing.children) piece.material.opacity = opacity
    }
  })
  wall(shell)
  const timer = kitchenShelves(shell, back)
  shell.mount(back, grain, cloth)
  const prep = joinery(),
    basin = joinery(),
    drawer = group(root, 0, 0, 0),
    plumbing = group(root, 0, 0, 0)
  workshop(furnishings, prep, basin)
  basin.mount(plumbing, grain, cloth)
  plumbing.add(tapHandle)
  // 出菜一侧的前沿延长成一块小案台，切菜时仍使用水池边的滑动大砧板。
  const serve = at(furnishings.timber, 1.417, 0.68, 0.961, 'serve')
  board(serve, 0x9e5027, 0, -0.056, 0, 0.766, 0.104, 0.417, 0.02)
  board(serve, 0xe5984e, 0, -0.017, 0, 0.78, 0.031, 0.426, 0.014)
  board(serve, 0xffbc68, 0, 0.015, 0, 0.692, 0.04, 0.303, 0.012)
  for (let i = 0; i < 14; i++) {
    const cut = box(
      serve,
      0xdb904f,
      0.285 * Math.sin(i * 2.3),
      0.035,
      0.083 * Math.cos(i * 5.6),
      0.0013,
      0.0009,
      0.044 + 0.026 * Math.sin(i)
    )
    cut.rotation.y = 0.3 + 0.91 * Math.cos(i * 3.5)
  }
  const trolley = at(new T.Group(), -0.403, 0, 0.64, 'board')
  for (const s of sides) {
    cylinder(trolley, 0x9fb58c, s * 0.372, 0.141, 0, 0.051, 0.062, 0.271)
    board(trolley, 0x85946a, s * 0.372, 0.057, 0, 0.111, 0.09, 0.351)
    for (const t of sides)
      cylinder(trolley, 0x553b2a, s * 0.372, 0.041, t * 0.121, 0.04, 0.04, 0.15).rotation.z = Math.PI / 2
  }
  const chassis = group(root, 0, 0, 0)
  const carriage = batch(trolley)
  chassis.add(carriage)
  prep.mount(drawer, grain, cloth)
  dining(furnishings)
  furnishings.mount(root, grain, cloth)
  contactShadows(
    root,
    [
      [-0.155, 0, 0.14, 1.99, 0.305],
      [-1.43, 0, 1.68, 0.78, 0.59],
      [-1.984, 0.68, 0.61, 0.299, 0.246],
      [0.72, 0.684, 0.512, 0.43, 0.311],
      [2, 0.68, 0.61, 0.241, 0.202],
      [0, 0, 0.58, 3.51, 0.82],
      [0.53, 0, -1.12, 3.77, 0.444],
    ],
    '#40220f'
  )
  const bounce = new T.HemisphereLight(0xfff8ea, 0xffbd8c, 1.66)
  const key = new T.DirectionalLight(0xffebcc, 1.93)
  key.position.set(3, 5, 3.75)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, bottom: -3.1, top: 3.1, near: 0.1, far: 13 })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.bias = -0.00031
  key.shadow.normalBias = 0.007
  key.shadow.radius = 2.5
  // 同一帧先渲染窗外场景会消费共享 renderer 的更新标记。只在厨房上屏前重设。
  const previousRender = scene.onBeforeRender
  scene.onBeforeRender = function (renderer, ...args) {
    previousRender.call(this, renderer, ...args)
    if (key.shadow.needsUpdate) renderer.shadowMap.needsUpdate = true
  }
  key.shadow.autoUpdate = false
  let lastShadow = -1
  const midnight = new T.Color(0x182945)
  const sunsetColor = new T.Color(0xff8b42)
  const rim = new T.DirectionalLight(0xffdc9a, 1.22)
  rim.position.set(-3, 2, -5)
  root.add(bounce, key, rim)
  const morning = new T.Color(0xffe2b2),
    moon = new T.Color(0xa6bad5)
  scene.background = morning.clone()
  return {
    tick({ time, night, camera, phase, elapsed, quality, still, work, recipe, sunset = 0 }) {
      const t = phase === 'cooking' ? elapsed : phase === 'eating' ? 12.62 + elapsed * 6.8 : 0
      const slide = T.MathUtils.smoothstep(t, 13.37, 14.84) * (1 - T.MathUtils.smoothstep(t, 26.5, 28.32))
      const lower = T.MathUtils.smoothstep(t, 12.62, 13.37) * (1 - T.MathUtils.smoothstep(t, 28.32, 29.01))
      const rest = phase === 'idle' ? 1 : phase === 'cooking' ? 1 - T.MathUtils.smoothstep(t, 0, 1.62) : 0
      plumbing.position.x = 0.382 * rest
      drawer.position.set(-0.721 * slide - 0.742 * rest, -0.255 * lower - 0.269 * rest, 0)
      chassis.position.x = drawer.position.x
      if (time < lastShadow || time - lastShadow > (quality > 0.5 ? 0.077 : 0.167) || still) {
        key.shadow.needsUpdate = true
        lastShadow = time
      }
      // 从背面观看自动移开后墙，避免遮住操作台。
      drawWalls(camera.position)
      tapHandle.rotation.z =
        (1 -
          work.wash.tap * work.wash.weight -
          (1 - work.wash.weight) *
            T.MathUtils.smoothstep(t, 3, 3.28) *
            (1 - T.MathUtils.smoothstep(t, 5.86, 6.24))) *
        1.39
      back.visible = camera.position.z > -1.076
      for (const update of sidesOfCart) update(camera.position.x)
      timer(time, phase, elapsed)
      dialsTick(work, t, recipe)
      bounce.intensity = 1.66 - 0.47 * night
      key.intensity = 1.93 - 0.29 * night
      rim.color.copy(morning).lerp(moon, night).lerp(sunsetColor, sunset)
      rim.intensity = 1.26 + sunset * 1.34 - 0.46 * night
      scene.background.copy(morning).lerp(midnight, night)
    },
    dispose() {
      const assets = new Set([grain, cloth])
      root.traverse((o) => {
        if (o.geometry) assets.add(o.geometry)
        if (o.material) {
          assets.add(o.material)
          if (o.material.map) assets.add(o.material.map)
        }
        if (o.isInstancedMesh) o.dispose()
      })
      for (const asset of assets) asset.dispose()
      scene.onBeforeRender = previousRender
      key.shadow.dispose()
      root.removeFromParent()
    },
  }
}
