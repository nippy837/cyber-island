import * as T from 'three'
import { contactShadows, cylinder, group, oval, place, randomSequence, ring, tau } from '../shapes.js'
import { model, rod, sides } from '../lifeShapes.js'
import { board, leaf } from '../miniature.js'
import {
  bead,
  cord,
  cream,
  gilt,
  honey,
  mint,
  paint,
  pine,
  plant,
  red,
  station,
  walnut,
  wood,
} from './craft.js'
import { finish, smudge } from './finish.js'
import { cushion, piping } from './textiles.js'
import { greenhouse } from './upgrades.js'

const iron = 0x20645e
const celadon = 0x62a88e
const bronze = 0xca8246

// 两面玻璃沿转角展开到一张画布上，远山和海平线在拐角处连续。
function horizon(night) {
  return paint(1536, 464, (c, w, h) => {
    const random = randomSequence(953)
    const colors = night
      ? ['#101e42', '#134071', '#4187a0', '#e9ac94', '#126576']
      : ['#4599bd', '#76d2e5', '#c8ede3', '#fff3c4', '#49adbc']
    const sky = c.createLinearGradient(0, 0, 0, h)
    for (let i = 0; i < 5; i++) sky.addColorStop([0, 0.338, 0.579, 0.796, 1][i], colors[i])
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 320; i++) {
      const x = random() * w,
        y = random() * 294
      if (night) {
        const radius = 0.4 + 1.68 * random() ** 4
        if (i % 11 === 0) smudge(c, x, y, 17, 17, '#bedfff9b')
        c.beginPath()
        c.arc(x, y, radius, 0, tau)
        c.fillStyle = '#fffec8da'
        c.fill()
      } else if (i % 8 === 0) {
        for (let k = 0; k < 4; k++) {
          c.beginPath()
          c.ellipse(x + k * 24, y, 22 + random() * 45, 4 + random() * 12, 0, 0, tau)
          c.fillStyle = '#fff9de4a'
          c.fill()
        }
      }
    }
    smudge(c, 978, 102, 170, 170, night ? '#bdf0ffba' : '#ffed98eb')
    c.fillStyle = '#fffbd4'
    c.beginPath()
    c.arc(978, 102, 28, 0, tau)
    c.fill()
    for (let i = 0; i < 3; i++) {
      c.fillStyle = (night ? ['#3c698b', '#22566b', '#12515f'] : ['#80babb', '#559e9d', '#408e90'])[i]
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w; x += 4) {
        c.lineTo(
          x,
          320 + i * 31 + Math.cos(0.029 * x + i * 8) * 16 + Math.cos(0.014 * x + i) * 39 + random() * 7
        )
      }
      c.lineTo(w, h)
      c.fill()
    }
    c.fillStyle = night ? '#267784' : '#73c4cc'
    c.fillRect(0, 393, w, h - 393)
    for (let i = 0; i < 450; i++) {
      const x = random() * w,
        y = 394 + random() * 70
      c.fillStyle = Math.abs(x - 978) < 87 ? '#fff0b79c' : '#c6f0ea5e'
      c.fillRect(x, y, 3 + random() * 36, random() * 2)
    }
    for (let i = 0; i < 13; i++) {
      c.save()
      c.translate(i * 171 - 213, 140)
      c.rotate(0.49)
      c.fillStyle = night ? '#ccf5fb0e' : '#ffffff25'
      c.fillRect(-14, -544, 28, 1088)
      c.fillRect(26, -544, 6, 1088)
      c.restore()
    }
  })
}

function glasshouse(parent) {
  const day = horizon(false),
    night = horizon(true)
  // 三角山墙和侧窗共用不透明的天景，避免多层半透明玻璃在手机上排序穿帮。
  const geom = new T.BufferGeometry()
  const back = -2.421,
    left = -3.28,
    right = 3.28,
    top = 2.609
  const points = [
    [left, 0.281, 2.398],
    [left, 0.281, back],
    [left, top, 2.398],
    [left, top, back],
    [right, 0.281, back],
    [right, top, back],
    [0, 3.69, back],
  ]
  geom.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3))
  const uv = points.flatMap(([x, y, z]) => [(2.398 - z + x - left) / 11.379, (y - 0.281) / 3.409])
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setIndex([0, 1, 2, 1, 3, 2, 1, 4, 3, 4, 5, 3, 3, 5, 6])
  const glass = place(parent, new T.Mesh(geom, new T.MeshBasicMaterial({ map: day })), 0, 0, 0)
  finish(
    parent,
    model(parent, null, 0, 0, 0, (p) => {
      for (const side of [false, true]) {
        const wall = side ? group(p, -3.28, 0, 0, Math.PI / 2) : group(p, 0, 0, -2.421)
        const len = side ? 4.84 : 6.56
        const cols = side ? 5 : 7
        board(wall, iron, 0, 0.198, 0, len, 0.396, 0.164, 0.039)
        board(wall, bronze, 0, 0.423, 0, len, 0.072, 0.235, 0.018)
        for (let j = 0; j <= cols; j++) {
          const x = len * (j / cols - 0.5)
          const height = side ? top : 3.69 - Math.abs(x) * 0.3295
          const outer = j === 0 || j === cols
          board(
            wall,
            outer ? iron : celadon,
            x,
            height / 2,
            0.015,
            outer ? 0.14 : 0.071,
            height,
            outer ? 0.177 : 0.097,
            0.017
          )
          for (const y of [0.483, 1.984, 2.573]) bead(wall, gilt, x, y, 0.101, 0.027)
        }
        board(wall, iron, 0, 1.977, 0.037, len, 0.078, 0.128, 0.017)
        board(wall, iron, 0, 2.598, 0, len + 0.101, 0.147, 0.224, 0.022)
        board(wall, bronze, 0, 2.502, 0.049, len, 0.046, 0.136, 0.016)
      }
      for (const s of sides) {
        const pitch = group(p, s * 1.645, 3.14, back)
        pitch.rotation.z = -0.319 * s
        board(pitch, iron, 0, 0, 0, 3.618, 0.159, 0.202, 0.026)
        board(pitch, honey, 0, 0.105, 0, 3.613, 0.059, 0.232, 0.022)
        for (let i = 0; i < 3; i++) {
          const x = 2.809 - i * 0.935
          const branch = group(p, x * s, 2.282, 0.081 + back)
          branch.rotation.z = 0.756 * s
          board(branch, celadon, 0, 0, 0, 0.873, 0.048, 0.046)
        }
      }
      board(p, iron, 0, 3.178, back, 0.092, 1.112, 0.145, 0.019)
      ring(p, bronze, 0, 3.043, -2.311, 0.316, 0.037).rotation.x = 0
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8
        const flower = group(p, 0, 3.043, -2.29)
        flower.rotation.z = a
        bead(flower, honey, 0, 0.174, 0, 0.056, 0.124, 0.024)
      }
      oval(p, gilt, 0, 3.043, -2.276, 0.085)
    })
  )
  return {
    sync(dark) {
      glass.material.map = dark ? night : day
    },
    dispose() {
      ;(glass.material.map === day ? night : day).dispose()
    },
  }
}

function blossom(p, x, y, z, r, c) {
  const flower = group(p, x, y, z)
  flower.rotation.x = -0.42
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5
    bead(flower, c, r * Math.sin(a), r * Math.cos(a), 0, 0.789 * r, r, 0.463 * r).rotation.z = -a
  }
  bead(flower, gilt, 0, 0, r * 0.346, r * 0.665, r * 0.662, r * 0.53)
}

function lemonTree(p, x, z, size) {
  const tree = group(p, x, 0, z)
  tree.scale.setScalar(size)
  cylinder(tree, 0xbd623c, 0, 0.261, 0, 0.386, 0.273, 0.514, 20)
  cylinder(tree, 0xe88452, 0, 0.485, 0, 0.415, 0.406, 0.103, 20)
  cylinder(tree, walnut, 0, 0.531, 0, 0.37, 0.36, 0.018, 20)
  for (const y of [0.129, 0.209, 0.445]) ring(tree, honey, 0, y, 0, 0.277 + y * 0.231, 0.011)
  rod(tree, wood, [0, 0.491, 0], [0, 1.614, 0], 0.071, 0.038)
  for (let i = 0; i < 14; i++) {
    const sprig = group(tree, 0, 0, 0, i * 2.399)
    const h = 1.228 + i * 0.063,
      radius = 0.546 - 0.329 * (i / 13) ** 3
    rod(sprig, wood, [0, h - 0.528, 0], [radius * 0.83, h, 0], 0.023, 0.013)
    for (let j = -1; j <= 1; j++) {
      const a = 0.532 * j
      const foliage = group(sprig, 0.68 * radius, h - 0.071, 0, a)
      leaf(
        foliage,
        [0x74a642, 0x499254, 0x388657][j + 1],
        0,
        0,
        0,
        0.308,
        0.119,
        -1.243 + a,
        0.381 + j * 0.214
      )
      leaf(foliage, 0x8db44e, 0, 0.033, 0, 0.247, 0.079, -0.194 + a, -0.14)
    }
    if (i % 3 !== 0) {
      oval(sprig, 0xffac26, radius, h - 0.087, 0, 0.111, 0.133, 0.108)
      bead(sprig, 0xfadb60, radius, h - 0.207, 0, 0.038)
    }
  }
}

function baskets(p) {
  for (const [x, z, y] of [
    [-3.01, -0.136, 1.693],
    [-3.012, 1.528, 1.489],
    [-1.305, -2.071, 1.586],
  ]) {
    const hanging = group(p, x, y, z, x < -2 ? Math.PI / 2 : 0)
    board(hanging, bronze, 0, 2.505 - y, -0.191, 0.061, 0.076, 0.456, 0.018)
    for (const s of sides) rod(hanging, honey, [0, 2.477 - y, 0], [s * 0.201, 0.181, 0], 0.009)
    cylinder(hanging, 0xd17c46, 0, 0.128, 0, 0.226, 0.155, 0.201, 18)
    for (let j = 0; j < 5; j++) ring(hanging, honey, 0, 0.056 + j * 0.036, 0, 0.163 + j * 0.014, 0.009)
    for (let i = 0; i < 6; i++) {
      const shoot = group(hanging, 0, 0.184, 0, i * 2.399)
      const length = 0.209 + 0.224 * (0.5 + 0.5 * Math.cos(i * 3))
      cord(shoot, pine, 0.012, [
        [0, 0, 0],
        [0.185, 0.092, 0],
        [0.259, 0, 0],
        [0.264, -length, 0],
      ])
      for (let j = 0; j < 5; j++) {
        const y = 0.076 - (length * j) / 4
        bead(shoot, j % 2 ? mint : 0x81ad4c, j ? 0.266 : 0.194, y, 0, 0.071, 0.076, 0.041).rotation.z =
          j % 2 ? 0.61 : -0.53
      }
      if (i % 2) blossom(shoot, 0.222, 0.063, 0, 0.054, i === 3 ? cream : 0xf495a0)
    }
  }
}

function bench(parent) {
  const root = station(parent, 'sofa', 0.148, -1.57, 0)
  finish(
    parent,
    model(root, null, 0, 0, 0, (p) => {
      for (const s of sides) {
        for (const z of sides) board(p, iron, s * 1.022, 0.324, z * 0.342, 0.102, 0.628, 0.103, 0.026)
        board(p, bronze, 1.026 * s, 0.667, 0, 0.124, 0.096, 0.822, 0.027)
        oval(p, gilt, 1.026 * s, 0.678, -0.379, 0.082)
      }
      for (let i = 0; i < 6; i++) board(p, honey, 0, 0.347, -0.362 + i * 0.145, 2.168, 0.119, 0.127, 0.024)
      for (let i = -6; i <= 6; i++) board(p, celadon, i * 0.153, 0.714, -0.382, 0.127, 0.621, 0.074, 0.023)
      board(p, iron, 0, 1.012, -0.392, 2.076, 0.105, 0.117, 0.025)
      const base = group(p, 0, 0.472, 0.033)
      base.rotation.x = -Math.PI / 2
      cushion(base, cream, 1.987, 0.794, 0.175, 8)
      piping(base, 0xdf9b4f, 1.987, 0.794, 8, 0.011)
      for (const s of sides) {
        const pillow = group(p, s * 0.713, 0.756, -0.077, -0.341 * s)
        pillow.rotation.x = -0.27
        pillow.rotation.z = 0.194 * s
        cushion(pillow, s < 0 ? 0xf59478 : 0xfcd76b, 0.415, 0.413, 0.233, 4)
        piping(pillow, cream, 0.415, 0.413, 4, 0.009)
        blossom(pillow, 0, 0, 0.117, 0.057, cream)
      }
    }),
    true
  )
  contactShadows(root, [[0, 0.013, 0, 1.415, 0.758]])
}

// 这里是菜园的种子展示箱。点箱子打开已有菜地，进度和收益仍由同一份农场存档维护。
function produce(parent) {
  const root = station(parent, 'grow', -1.94, 0.672, 0.392)
  finish(
    parent,
    model(root, null, 0, 0, 0, (p) => {
      for (const x of sides) {
        for (const z of sides) {
          board(p, walnut, x * 0.581, 0.274, z * 0.246, 0.106, 0.542, 0.094, 0.024)
          bead(p, gilt, x * 0.581, 0.474, z * 0.364, 0.027)
        }
        for (let i = 0; i < 2; i++) {
          const y = 0.374 + i * 0.139
          board(p, wood, 0, y, x * 0.311, 1.364, 0.133, 0.086, 0.015)
          board(p, wood, x * 0.641, y, 0, 0.088, 0.133, 0.637, 0.015)
        }
        board(p, honey, 0, 0.598, x * 0.307, 1.392, 0.059, 0.096, 0.014)
      }
      board(p, walnut, 0, 0.502, 0, 1.288, 0.111, 0.585, 0.019)
      board(p, wood, 0, 0.156, 0, 1.298, 0.071, 0.517, 0.013)
      for (let i = 0; i < 3; i++) {
        cylinder(p, 0xe18757, -0.296 + i * 0.273, 0.224, 0, 0.106, 0.081, 0.108, 12)
        ring(p, 0xf9ae64, -0.296 + i * 0.273, 0.268, 0, 0.103, 0.009)
      }
      const carrot = group(p, -0.46, 0.607, 0)
      for (const s of sides) {
        const sprig = group(carrot, 0.062 * s, 0, -s * 0.087)
        sprig.rotation.z = -s * 0.172
        oval(sprig, 0xf48325, 0, 0.023, 0, 0.101, 0.182, 0.104)
        for (let j = -2; j <= 2; j++)
          leaf(sprig, j % 2 ? 0x93b834 : 0x3e963e, 0, 0.174, 0, 0.227, 0.048, j * 0.412, j * 0.161)
        for (const y of [0.029, 0.091]) bead(sprig, 0xfdb355, 0, y, 0.096, 0.039, 0.012, 0.007)
      }
      for (let i = 0; i < 9; i++) {
        const lobe = group(p, 0.393, 0.69, 0.05, (tau * i) / 9)
        bead(lobe, i % 2 ? 0xffaf26 : 0xff9125, 0, 0, 0.107, 0.086, 0.161, 0.119)
      }
      rod(p, 0x66712a, [0.396, 0.822, 0.064], [0.444, 0.933, 0.036], 0.043, 0.026)
      leaf(p, 0x699937, 0.41, 0.889, 0.061, 0.186, 0.064, -1.413, 0.199)
      rod(p, honey, [0, 0.503, -0.138], [0, 1.228, -0.138], 0.022)
      cord(p, pine, 0.014, [
        [-0.072, 0.523, -0.021],
        [0.017, 0.851, -0.093],
        [-0.076, 1.142, -0.079],
      ])
      for (const [x, y, z] of [
        [-0.055, 0.683, 0.081],
        [0.092, 0.85, 0.041],
        [-0.115, 0.955, 0.045],
      ]) {
        rod(p, pine, [-0.026, y + 0.142, -0.126], [x, y, z], 0.014)
        oval(p, red, x, y, z, 0.115, 0.105, 0.115)
        bead(p, 0xffc890, x - 0.03, y + 0.027, z + 0.095, 0.024, 0.029, 0.009)
        for (let j = -1; j <= 1; j++) leaf(p, 0x85a735, x, y + 0.081, z, 0.096, 0.031, j * 1.116, -0.124)
      }
      for (const s of sides) leaf(p, 0x759b36, -0.016, 1.107, -0.113, 0.231, 0.067, s * 0.958, 0.153)
      const tag = group(p, 0.072, 0.465, 0.365)
      board(tag, cream, 0, 0, 0, 0.364, 0.171, 0.035, 0.023)
      const carrotMark = group(tag, 0, 0, 0.026)
      carrotMark.rotation.z = -0.81
      bead(carrotMark, 0xe27831, 0, -0.024, 0, 0.031, 0.062, 0.011)
      for (const s of sides)
        bead(carrotMark, pine, s * 0.013, 0.043, 0, 0.014, 0.039, 0.012).rotation.z = -s * 0.51
    })
  )
  contactShadows(root, [[0, 0.014, 0, 0.981, 0.573]])
  return root
}

function wateringCan(parent) {
  const can = model(
    parent,
    null,
    0.295,
    0,
    0.731,
    (p) => {
      cylinder(p, iron, 0, 0.199, 0, 0.194, 0.229, 0.387, 24)
      cylinder(p, 0x16424a, 0, 0.392, 0, 0.189, 0.174, 0.016, 24)
      ring(p, celadon, 0, 0.399, 0, 0.189, 0.023)
      ring(p, bronze, 0, 0.051, 0, 0.22, 0.016)
      ring(p, bronze, 0, 0.334, 0, 0.201, 0.013)
      ring(p, mint, 0.213, 0.221, 0, 0.152, 0.026).rotation.x = 0
      rod(p, celadon, [-0.138, 0.081, 0], [-0.485, 0.489, 0], 0.071, 0.034)
      cylinder(p, bronze, -0.493, 0.511, 0, 0.103, 0.032, 0.098).rotation.z = 0.679
      cylinder(p, honey, -0.529, 0.554, 0, 0.103, 0.103, 0.023).rotation.z = 0.679
      for (let i = 0; i < 5; i++) {
        const a = (tau * i) / 5
        bead(p, walnut, -0.536 + 0.045 * Math.cos(a), 0.568 + 0.038 * Math.cos(a), 0.063 * Math.sin(a), 0.012)
      }
      blossom(p, 0, 0.19, 0.204, 0.059, cream)
    },
    -0.07
  )
  contactShadows(parent, [[0.295, 0.013, 0.731, 0.39, 0.327]])
  return can
}

function butterfly(parent) {
  const insect = group(parent, 0, 0, 0, 0.527)
  insect.scale.setScalar(1.26)
  const wings = sides.map((s) =>
    model(insect, null, 0, 0, 0, (p) => {
      for (const [x, y, r] of [
        [0.051, 0.017, 0.057],
        [0.042, -0.029, 0.036],
      ]) {
        bead(p, 0x803937, s * x, y, 0, r, 0.671 * r, 0.013).rotation.z = 0.432 * s
        bead(p, gilt, s * x, y, 0.004, 0.802 * r, 0.534 * r, 0.011).rotation.z = 0.47 * s
        bead(p, cream, s * x * 1.478, y + 0.007, 0.014, 0.139 * r)
      }
      bead(p, walnut, 0, 0, 0, 0.007, 0.037, 0.009)
    })
  )
  return (t, n) => {
    insect.position.set(
      0.23 + 0.917 * Math.sin(t * 0.591),
      1.673 + 0.123 * Math.cos(t * 1.57) + 0.311 * Math.sin(n * Math.PI),
      -0.731 - 0.416 * Math.cos(t * 0.591)
    )
    insect.rotation.z = 0.133 * Math.cos(1.623 * t)
    for (let i = 0; i < 2; i++) wings[i].rotation.y = sides[i] * (0.618 + 0.568 * Math.sin(15 * t))
  }
}

export function sunroom(parent) {
  const window = glasshouse(parent)
  finish(
    parent,
    model(parent, null, 0, 0, 0, (p) => {
      baskets(p)
      lemonTree(p, 2.294, -1.359, 1.173)
      const stand = group(p, -2.432, -0.01, -1.16, 1.22)
      for (const s of sides) {
        for (const z of sides) board(stand, wood, 0.827 * s, 0.442, 0.219 * z, 0.11, 0.883, 0.098, 0.018)
        board(stand, honey, 0, s < 0 ? 0.323 : 0.857, 0, 1.876, 0.091, 0.616, 0.027)
        for (let i = -1; i <= 1; i++) {
          const x = 0.566 * i,
            y = s < 0 ? 0.368 : 0.903
          const h = s < 0 ? 0.777 : i ? 1.168 : 1.441
          plant(stand, x, y, 0, h, s < 0 ? 0xe99466 : cream)
          if (s > 0) {
            rod(stand, 0x497e35, [x, y + 0.256, 0], [x, y + 0.744 * h, 0], 0.019)
            blossom(stand, x, y + 0.741 * h, 0.038, 0.098, i ? 0xf57e68 : 0xffd348)
          }
        }
      }
    })
  )
  contactShadows(parent, [
    [2.294, 0.013, -1.359, 0.802, 0.723],
    [-2.432, 0.012, -1.16, 0.704, 1.41],
  ])
  bench(parent)
  const box = produce(parent)
  const table = greenhouse(parent)
  const can = wateringCan(table.root)
  const flutter = butterfly(parent)
  return {
    sync(state, dark) {
      window.sync(dark)
    },
    tick(time, progress) {
      const water = progress('greenhouse', 1.804)
      table.tick(time, progress)
      can.rotation.z = 0.085 * Math.sin(water * Math.PI * 4) * Math.sin(water * Math.PI)
      can.position.y = 0.047 * Math.sin(Math.PI * water)
      box.scale.y = 1 + 0.053 * Math.sin(Math.PI * progress('grow', 0.62))
      flutter(time, water)
    },
    dispose: window.dispose,
  }
}
