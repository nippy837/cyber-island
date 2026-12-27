import * as T from 'three'
import { contactShadows, cylinder, group, oval, place, randomSequence, ring, tau } from '../shapes.js'
import { model, rod, sides } from '../lifeShapes.js'
import { board } from '../miniature.js'
import { bead, cream, emissive, gilt, halo, honey, paint, station, surface, walnut } from './craft.js'
import { finish, smudge } from './finish.js'
import { stairway } from './stairs.js'
import { shell } from './shell.js'
import { loft } from './loft.js'
import { sunroom } from './sunroom.js'

// 两层共享同一木平台尺寸和猫落脚高度。阁楼是染色木板，玻璃房用奶油色陶砖。
function flooring(attic, shadows = true) {
  return paint(832, 608, (c, w, h) => {
    const rnd = randomSequence(489)
    const cols = attic ? 4 : 13,
      rows = attic ? 16 : 10
    const colors = attic
      ? ['#985036', '#ac6945', '#ae6542', '#b47146']
      : ['#e4c598', '#fae0b8', '#f5d8ac', '#eed0a3']
    c.fillStyle = attic ? '#633729' : '#ab8659'
    c.fillRect(0, 0, w, h)
    const dx = w / cols,
      dy = h / rows
    for (let y = 0; y < rows; y++) {
      const offset = attic ? rnd() * dx : 0
      for (let x = 0; x <= cols; x++) {
        const u = dx * x - offset,
          v = dy * y
        c.fillStyle = colors[Math.floor(rnd() * 4)]
        c.fillRect(u, v, dx - 1.5, dy - 1.5)
        c.fillStyle = '#fff0b449'
        c.fillRect(u, v, dx - 2, 1.5)
        if (attic) {
          for (let j = 0; j < 11; j++) {
            c.fillStyle = j % 2 ? '#ffecbb26' : '#7039292f'
            c.fillRect(u + rnd() * 0.68 * dx, v + 2 + rnd() * (dy - 4), rnd() * 60, 0.9)
          }
        } else {
          c.fillStyle = '#8baf9a'
          c.beginPath()
          c.moveTo(u - 7, v)
          c.lineTo(u, v - 7)
          c.lineTo(u + 7, v)
          c.lineTo(u, v + 7)
          c.fill()
        }
      }
    }
    if (!shadows) return
    smudge(c, 0.5 * w, 102, 255, 114, '#321523a6')
    smudge(c, 0.06 * w, h * 0.5, 141, 337, '#341c1cab')
    smudge(c, 0.92 * w, h * 0.19, 187, 121, '#38181277')
    smudge(c, w * 0.31, h * 0.88, 128, 83, '#31181886')
    for (const limits of [
      [0, 0, 0, 95],
      [0, 0, 84, 0],
    ]) {
      const shade = c.createLinearGradient(...limits)
      shade.addColorStop(0, '#371b22a3')
      shade.addColorStop(1, '#3a212000')
      c.fillStyle = shade
      c.fillRect(0, 0, w, h)
    }
  })
}

function rug(parent, attic) {
  const mat = group(parent, 0.19, 0.03, 0.297)
  const w = attic ? 1.721 : 1.31
  mat.scale.set(w, 1, attic ? 1.316 : 1.072)
  model(mat, null, 0, 0, 0, (p) => {
    cylinder(p, attic ? 0x354962 : 0xac773b, 0, -0.002, 0, 1, 1, 0.027, 72)
    for (let i = 0; i < 124; i++) {
      const g = group(p, 0, 0, 0, (i * tau) / 124)
      board(g, attic ? 0xb09b89 : cream, 1.024, -0.013, 0, 0.058, 0.008, 0.03, 0.002)
    }
  })
  const cover = paint(512, 512, (c) => {
    c.translate(256, 256)
    const fill = (r, color) => {
      c.beginPath()
      c.arc(0, 0, r, 0, tau)
      c.fillStyle = color
      c.fill()
    }
    const edge = attic ? '#284b62' : '#a9733d',
      rim = attic ? '#e9c389' : '#f9d89b',
      field = attic ? '#43738b' : '#e0b36a'
    fill(256, edge)
    fill(249, rim)
    fill(245, field)
    fill(236, edge)
    fill(215, rim)
    fill(211, field)
    if (attic) {
      for (let i = 0; i < 48; i++) {
        c.rotate(tau / 48)
        c.fillStyle = rim
        c.beginPath()
        c.moveTo(0, 217)
        c.lineTo(-5, 226)
        c.lineTo(0, 234)
        c.lineTo(5, 226)
        c.fill()
      }
      for (let i = 0; i < 16; i++) {
        c.rotate(tau / 16)
        c.fillStyle = i % 2 ? '#aac1b282' : '#ccdfca77'
        c.beginPath()
        c.moveTo(0, i % 2 ? 145 : 189)
        c.lineTo(-21, 38)
        c.lineTo(0, 48)
        c.lineTo(21, 38)
        c.fill()
      }
      fill(56, edge)
      fill(51, field)
    } else {
      for (let i = 0; i < 24; i++) {
        c.rotate(tau / 24)
        c.fillStyle = '#ffeaba96'
        c.beginPath()
        c.ellipse(0, 222, 3, 10, -0.497, 0, tau)
        c.fill()
        c.fillStyle = '#8d54263b'
        c.beginPath()
        c.ellipse(0, 177, 8, 24, 0.546, 0, tau)
        c.fill()
        c.beginPath()
        c.ellipse(19, 177, 8, 24, -0.546, 0, tau)
        c.fill()
      }
      fill(148, rim)
      fill(145, field)
    }
    for (let r = 4; r < 255; r += 3) {
      c.beginPath()
      c.arc(0, 0, r, 0, tau)
      c.strokeStyle = attic ? '#fffbe512' : '#a5604147'
      c.stroke()
    }
  })
  cover.anisotropy = 4
  const top = place(
    mat,
    new T.Mesh(new T.CircleGeometry(1, 88), new T.MeshLambertMaterial({ map: cover })),
    0,
    0.014,
    0
  )
  top.rotation.x = -Math.PI / 2
  top.receiveShadow = true
  contactShadows(parent, [[0.19, 0.01, 0.297, w + 0.326, 1.55]])
}

// 吊灯沿用楼下的开关。换层不改变玩家选择的明暗。
function lantern(parent, attic) {
  const root = station(parent, 'lamp', attic ? -1.601 : 1.368, attic ? -1.766 : -1.697, 0.21)
  const y = attic ? 2.161 : 2.291
  const brass = model(root, null, 0, y, 0, (p) => {
    const top = attic ? 0.646 : 0.634
    const bracket = group(p, 0, top, 0, -0.21)
    board(bracket, walnut, 0, 0, -0.321, 0.068, 0.068, 0.766, 0.016)
    rod(bracket, honey, [0, -0.249, -0.593], [0, 0.015, -0.258], 0.021)
    rod(p, walnut, [0, 0.242, 0], [0, top, 0], 0.016)
    bead(p, gilt, 0, top - 0.067, 0, 0.027, 0.039, 0.027)
    for (const s of sides) {
      cylinder(p, 0x81532c, 0, 0.208 * s, 0, 0.202, 0.211, 0.043, 14)
      ring(p, gilt, 0, 0.206 * s, 0, 0.21, 0.012)
      for (const r of sides)
        rod(p, honey, [s * 0.143, -0.19, r * 0.143], [s * 0.143, 0.193, r * 0.143], 0.013)
    }
    cylinder(p, 0x226762, 0, 0.271, 0, 0.065, 0.233, 0.114, 8)
    oval(p, gilt, 0, -0.274, 0, 0.044, 0.058, 0.044)
  })
  const lamp = emissive(
    model(root, null, 0, y, 0, (p) => cylinder(p, cream, 0, 0, 0, 0.198, 0.198, 0.397, 12)),
    0xffc662
  )
  const aura = halo(root, 0xffb759, 0, y, 0.184, 1.78)
  const light = place(root, new T.PointLight(0xffa949, 3.2, 4.7, 1.67), 0, y - 0.221, 0.035)
  brass.castShadow = false
  return (t, glow) => {
    lamp.material.emissiveIntensity = glow * (1 + 0.06 * Math.cos(t * 1.3))
    light.intensity = glow * 3.41
    aura.material.opacity = glow * 0.61
  }
}

export function upperFloor(root, floor, coast) {
  const attic = floor === 2
  shell(root, floor, flooring(attic, false))
  surface(root, flooring(attic), 0, 0.009, 0, 6.57, 4.86).rotation.x = -Math.PI / 2
  stairway(root, false)
  rug(root, attic)
  const lamp = lantern(root, attic)
  const space = attic ? loft(root, coast) : sunroom(root, coast)
  return {
    ...space,
    tick(time, progress, glow) {
      lamp(time, glow)
      space.tick(time, progress)
    },
  }
}
