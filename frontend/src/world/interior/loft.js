import * as T from 'three'
import { contactShadows, cylinder, group, mesh, oval, place, randomSequence, ring, tau } from '../shapes.js'
import { model, rod, sides } from '../lifeShapes.js'
import { board } from '../miniature.js'
import {
  bead,
  cider,
  cream,
  emissive,
  gilt,
  honey,
  paint,
  pine,
  plant,
  star,
  station,
  walnut,
  wood,
} from './craft.js'
import { finish, smudge } from './finish.js'
import { cushion, piping } from './textiles.js'
import { observatory, phonograph } from './upgrades.js'
import { stairway } from './stairs.js'

const blue = 0x243e5b
const ocean = 0x2e5974

function gable(p) {
  const section = new T.Shape()
  section.moveTo(-3.331, 0)
  section.lineTo(-3.331, 2.242)
  section.lineTo(0.06, 3.748)
  section.lineTo(3.331, 2.242)
  section.lineTo(3.331, 0)
  section.closePath()
  const g = new T.ExtrudeGeometry(section, { depth: 0.189, bevelEnabled: false })
  mesh(p, g, blue, 0, 0, -2.548)
  for (let i = -12; i <= 12; i++) {
    const x = i * 0.263,
      h = 3.717 - 0.46 * Math.abs(x)
    board(p, 0x34516b, x, h / 2, -2.35, 0.012, h, 0.021, 0.003)
  }
  board(p, 0x31506b, -3.271, 1.147, 0, 0.181, 2.298, 4.894, 0.041)
  for (let i = -9; i <= 9; i++) board(p, blue, -3.171, 1.143, 0.251 * i, 0.022, 2.295, 0.011, 0.003)
  for (const x of [-2.31, 0.009, 2.301]) {
    board(p, wood, -3.192, 1.132, x, 0.227, 2.333, 0.132, 0.022)
  }
  board(p, walnut, -3.261, 2.289, 0, 0.308, 0.213, 4.922, 0.031)
  board(p, honey, -3.174, 2.214, 0, 0.171, 0.036, 4.822, 0.011)
  board(p, walnut, 0, 0.117, -2.336, 6.689, 0.243, 0.183, 0.018)
  board(p, wood, 0, 0.26, -2.328, 6.689, 0.061, 0.211)
  board(p, wood, -3.216, 0.139, 0, 0.16, 0.279, 4.828)
  for (const s of sides) {
    const slope = group(p, 1.681 * s, 3.01, -2.366)
    slope.rotation.z = -s * 0.421
    board(slope, wood, 0, 0, 0, 3.801, 0.222, 0.321, 0.047)
    board(slope, honey, 0, -0.117, 0.1, 3.72, 0.045, 0.095, 0.018)
    for (const x of [1.39, 3.236]) {
      const h = 3.627 - 0.441 * x
      board(p, wood, s * x, h / 2, -2.317, 0.143, h, 0.203, 0.023)
      for (const y of [0.36, h - 0.156]) bead(p, gilt, s * x, y, -2.207, 0.03)
    }
    const bar = group(p, 2.286 * s, 1.607, -2.272)
    bar.rotation.z = -0.761 * s
    board(bar, 0x915132, 0, 0, 0, 2.56, 0.116, 0.116)
    for (let i = 0; i < 4; i++) {
      const x = 1.642 + 0.389 * i
      const top = 3.618 - 0.446 * x,
        drop = 0.272 + (i % 3) * 0.154
      rod(p, gilt, [x * s, top, -2.179], [x * s, top - drop, -2.179], 0.007)
      star(p, i % 2 ? cream : gilt, x * s, top - drop, -2.178, i % 2 ? 0.073 : 0.103)
    }
  }
}

function sky(night) {
  return paint(512, 512, (c) => {
    const rnd = randomSequence(85)
    const bg = c.createLinearGradient(0, 0, 0, 512)
    bg.addColorStop(0, night ? '#081333' : '#328ab9')
    bg.addColorStop(0.625, night ? '#50519b' : '#83d1f4')
    bg.addColorStop(0.856, night ? '#df928f' : '#ffedb9')
    bg.addColorStop(1, night ? '#142741' : '#437f99')
    c.fillStyle = bg
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 159; i++) {
      const x = rnd() * 512,
        y = rnd() * 395,
        r = 0.43 + rnd() ** 4 * 2.27
      c.fillStyle = '#f7faffac'
      if (night) {
        c.beginPath()
        c.arc(x, y, r, 0, tau)
        c.fill()
        if (i % 12 === 1) smudge(c, x, y, 14, 14, '#a8f2ff9e')
      } else {
        if (i % 9 === 0) {
          c.beginPath()
          c.ellipse(x, y, 16 + rnd() * 44, 3 + rnd() * 6, 0, 0, tau)
          c.fill()
        }
      }
    }
    smudge(c, 314, 168, 139, 139, '#ffdb95bf')
    c.fillStyle = '#fff6cb'
    c.beginPath()
    c.arc(314, 168, 57, 0, tau)
    c.fill()
    if (night) {
      c.beginPath()
      c.arc(339, 142, 52, 0, tau)
      c.fillStyle = bg
      c.fill()
      const points = [
        [104, 249],
        [162, 267],
        [184, 206],
        [138, 184],
        [104, 249],
        [84, 315],
        [124, 343],
      ]
      c.strokeStyle = '#b0c7ff8d'
      c.lineWidth = 2
      c.beginPath()
      for (const [x, y] of points) c.lineTo(x, y)
      c.stroke()
      for (const [x, y] of points) {
        smudge(c, x, y, 24, 24, '#fce8b1ca')
        c.beginPath()
        c.arc(x, y, 4, 0, tau)
        c.fillStyle = '#fffcde'
        c.fill()
      }
    }
    for (let i = 0; i < 14; i++) {
      const x = i * 43,
        top = 297 + rnd() * 105
      c.fillStyle = night ? '#313b6c' : '#456d95'
      c.beginPath()
      c.moveTo(x - 93, 496)
      c.lineTo(x, top)
      c.lineTo(x + 86, 496)
      c.fill()
      c.fillStyle = '#e7edfdda'
      c.beginPath()
      c.moveTo(x - 23, top + (496 - top) * 0.25)
      c.lineTo(x, top)
      c.lineTo(x + 21, top + (496 - top) * 0.25)
      c.lineTo(x - 1, top + 19)
      c.fill()
    }
    for (let i = 0; i < 36; i++) {
      const x = i * 15
      c.fillStyle = night ? '#182b4e' : '#236d73'
      c.beginPath()
      c.moveTo(x - 42, 512)
      c.lineTo(x, 345 + rnd() * 91)
      c.lineTo(x + 40, 512)
      c.fill()
    }
  })
}

function observatoryWindow(root) {
  const frame = station(root, 'window', 0.097, -2.158, 0, (p) => {
    for (const [r, d, z, color] of [
      [1.033, 0.097, -0.086, walnut],
      [1.016, 0.069, 0.006, honey],
      [0.959, 0.018, 0.036, gilt],
    ]) {
      ring(p, color, 0, 2.22, z, r, d).rotation.x = 0
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24
      bead(p, 0xbf724a, 1.019 * Math.sin(a), 2.22 + 1.019 * Math.cos(a), 0.069, 0.026)
    }
    board(p, wood, 0, 2.22, 0.069, 0.043, 1.96, 0.06)
    board(p, honey, 0, 2.066, 0.065, 1.978, 0.042, 0.06)
    board(p, honey, 0, 1.164, -0.036, 2.506, 0.104, 0.352, 0.03)
  })
  const day = sky(false),
    night = sky(true)
  const glass = place(
    frame,
    new T.Mesh(new T.CircleGeometry(1.019, 64), new T.MeshBasicMaterial({ map: day })),
    0,
    2.22,
    0.008
  )
  const meteor = emissive(
    model(frame, null, 0, 0, 0.023, (p) => {
      rod(p, cream, [-0.23, 0.119, 0], [0, 0, 0], 0.001, 0.017)
      star(p, cream, 0, 0, 0, 0.049)
    }),
    0xffdd99,
    1.32
  )
  return {
    sync(dark) {
      glass.material.map = dark ? night : day
    },
    tick(n) {
      meteor.visible = n > 0
      meteor.position.set(-0.502 + 1.142 * n, 2.732 - 0.722 * n, 0.022)
      meteor.scale.setScalar(Math.sin(n * Math.PI))
    },
    dispose() {
      const hidden = glass.material.map === day ? night : day
      hidden.dispose()
    },
  }
}

function bed(parent) {
  const root = station(parent, 'sofa', 0.148, -1.57, 0)
  const frame = model(root, null, 0, 0, 0, (p) => {
    for (const s of sides) {
      board(p, wood, 0, 0.262, s * 0.545, 2.56, 0.231, 0.112, 0.042)
      for (const z of sides) {
        board(p, walnut, 1.235 * s, 0.342, z * 0.514, 0.127, 0.681, 0.131, 0.034)
        oval(p, gilt, 1.235 * s, 0.705, z * 0.514, 0.074)
      }
      board(p, wood, 1.234 * s, 0.513, 0, 0.092, 0.233, 0.991, 0.032)
    }
    board(p, honey, 0, 0.329, 0.612, 2.422, 0.04, 0.043)
    const mattress = group(p, 0, 0.447, 0)
    mattress.rotation.x = -Math.PI / 2
    cushion(mattress, cream, 2.37, 1.127, 0.218, 8)
    piping(mattress, honey, 2.37, 1.127, 8, 0.011)
    const quilt = group(p, 0.372, 0.482, 0.037)
    quilt.rotation.x = -Math.PI / 2
    cushion(quilt, 0x267f83, 1.628, 1.146, 0.171, 8)
    piping(quilt, 0x7cbdac, 1.629, 1.142, 8, 0.013)
    board(p, 0x75c3b3, -0.316, 0.566, 0.033, 0.179, 0.041, 1.065, 0.018)
    for (const s of sides) {
      const pillow = group(p, -0.825, 0.637, 0.246 * s, -s * 0.04)
      pillow.rotation.x = -Math.PI / 2
      pillow.rotation.y = 0.326
      cushion(pillow, s < 0 ? 0xe2a359 : cream, 0.566, 0.52, 0.204, 4)
      piping(pillow, 0xeaac6f, 0.566, 0.52, 4, 0.008)
    }
    for (let i = 0; i < 5; i++) {
      const x = -0.068 + i * 0.247
      for (let j = 0; j < 4; j++) {
        const z = -0.341 + 0.241 * j
        board(p, 0xf2d384, x, 0.568, z, 0.043, 0.008, 0.043, 0.003).rotation.y = 0.763
      }
    }
  })
  finish(parent, frame, true)
  contactShadows(root, [[0, 0.012, 0, 1.78, 0.929]])
}

function shelves(parent) {
  const root = station(parent, 'diary', -2.719, 0.676, 1.482, (p) => {
    for (const x of sides) board(p, wood, x * 0.881, 0.929, 0, 0.112, 1.863, 0.576, 0.018)
    for (let i = 0; i < 4; i++) {
      const y = 0.14 + 0.551 * i
      board(p, i === 3 ? honey : walnut, 0, y, 0, 1.922, 0.102, 0.608, 0.028)
      if (i === 3) break
      for (let j = 0; j < 9; j++) {
        if ((i === 2 && j > 4) || (i === 1 && j < 3)) continue
        const h = 0.279 + 0.123 * (0.5 + 0.5 * Math.sin(j * 43 + i * 11))
        const book = group(p, -0.726 + j * 0.168, 0.056 + y, 0)
        board(
          book,
          [pine, 0xeb9849, cider, 0x366490, 0x68a499][(j + i) % 5],
          0,
          h * 0.5,
          0,
          0.148,
          h,
          0.416,
          0.016
        )
        for (const band of [0.06, h - 0.068]) board(book, honey, 0, band, 0.209, 0.144, 0.026, 0.012, 0.004)
      }
    }
    plant(p, 0.536, 1.298, 0, 0.761)
    plant(p, -0.582, 1.842, 0, 1.02, 0xecc078)
    const globe = group(p, 0.258, 2.186, 0)
    oval(globe, 0x397f90, 0, 0, 0, 0.227)
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4
      const island = group(globe, 0, 0, 0, a)
      bead(island, 0x8db882, 0, Math.sin(5 * i) * 0.098, 0.193, 0.096, 0.079, 0.028)
    }
    ring(globe, gilt, 0, 0, 0, 0.253, 0.016).rotation.x = 0.427
    cylinder(globe, wood, 0, -0.233, 0, 0.03, 0.045, 0.167)
    cylinder(globe, gilt, 0, -0.315, 0, 0.11, 0.163, 0.051)
    star(p, gilt, -0.546, 0.884, 0.069, 0.116)
  })
  contactShadows(root, [[0, 0.013, 0, 1.248, 0.676]])
}

function balcony(root) {
  return model(root, null, 0, 0, 0, (p) => {
    for (let i = 0; i < 13; i++) {
      const z = -2.213 + i * 0.293
      const h = i % 4 === 0 ? 0.878 : 0.691
      board(p, wood, 3.126, h / 2, z, 0.077, h, 0.091, 0.019)
      if (i % 4 === 0) oval(p, gilt, 3.126, h, z, 0.064)
    }
    board(p, honey, 3.126, 0.706, -0.449, 0.147, 0.088, 3.716, 0.026)
    board(p, honey, 3.126, 0.124, -0.449, 0.117, 0.088, 3.726, 0.024)
    for (const z of [-1.619, 0.548]) {
      const planter = group(p, 3.019, 0.39, z, Math.PI * 0.5)
      board(planter, 0x984d31, 0, 0, 0, 0.88, 0.173, 0.332, 0.037)
      for (const s of [-1, 0, 1]) plant(planter, s * 0.245, 0.06, 0, 0.647)
    }
  })
}

export function loft(root) {
  finish(root, model(root, null, 0, 0, 0, gable))
  const port = observatoryWindow(root)
  bed(root)
  shelves(root)
  const scope = observatory(root)
  scope.root.position.set(2.024, 0, -0.351)
  let radio, balustrade, stairs
  return {
    sync(state, dark) {
      const level = state.life.houseLevel
      if (level >= 4) {
        radio ??= phonograph(root)
        balustrade ??= balcony(root)
      }
      if (level >= 5) stairs ??= stairway(root, true)
      if (stairs) stairs.visible = level >= 5
      if (radio) radio.root.visible = level >= 4
      if (balustrade) balustrade.visible = level >= 4
      port.sync(dark)
    },
    tick(time, progress) {
      scope.tick(time, progress)
      if (radio?.root.visible) radio.tick(time, progress)
      port.tick(progress('window', 2.217))
    },
    dispose: port.dispose,
  }
}
