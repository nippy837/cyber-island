import * as T from 'three'
import { box, contactShadows, cylinder, group, oval, randomSequence, ring, tau } from '../shapes.js'
import { model, sides } from '../lifeShapes.js'
import {
  bead,
  cider,
  cord,
  cream,
  gilt,
  honey,
  paint,
  pine,
  station,
  surface,
  walnut,
  wood,
} from './craft.js'

function backdrop(night) {
  return paint(768, 768, (ctx, w, h) => {
    const random = randomSequence(832)
    const sky = ctx.createRadialGradient(w * 0.45, h * 0.5, 0, w * 0.5, h * 0.5, w * 0.72)
    sky.addColorStop(0, night ? '#446466' : '#d6e6df')
    sky.addColorStop(0.58, night ? '#213e4a' : '#97c5c5')
    sky.addColorStop(1, night ? '#102338' : '#5b9fae')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 85; i++) {
      ctx.fillStyle = i % 4 ? '#f0ffff40' : '#ffe6a88f'
      ctx.beginPath()
      ctx.arc(random() * w, random() * h, 0.4 + random() ** 4 * 1.4, 0, tau)
      ctx.fill()
    }
  })
}

function floorboards() {
  return paint(1024, 768, (ctx, w, h) => {
    const rng = randomSequence(46)
    const height = h / 14
    const boards = ['#d88a51', '#e9a868', '#dd965c', '#e69c5d', '#e6aa72', '#d99862']
    ctx.fillStyle = '#9b5537'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 14; i++) {
      const y = height * i
      for (let x = -rng() * 310; x < w;) {
        const length = 250 + rng() * 220
        ctx.fillStyle = boards[Math.floor(rng() * boards.length)]
        ctx.fillRect(x, y, length - 1.2, height - 1.8)
        ctx.fillStyle = '#ffce8b90'
        ctx.fillRect(x, y, length - 1.2, 1.4)
        for (let k = 0; k < 14; k++) {
          const v = y + 3 + rng() * (height - 9)
          const u = x + rng() * length * 0.68
          ctx.strokeStyle = k % 2 ? '#7b33231e' : '#ffe8b837'
          ctx.beginPath()
          ctx.moveTo(u, v)
          ctx.quadraticCurveTo(u + 40, v + rng() * 6 - 3, u + rng() * 74, v)
          ctx.stroke()
        }
        for (const ax of [x + 6, x + length - 6]) {
          for (const ay of [y + 7, y + height - 8]) {
            ctx.fillStyle = '#4824135e'
            ctx.fillRect(ax, ay, 2.1, 2.1)
          }
        }
        x += length
      }
    }
    // 墙脚柔和的环境遮蔽。
    for (const axis of [
      [0, 0, 0, 72],
      [0, 0, 78, 0],
    ]) {
      const shade = ctx.createLinearGradient(...axis)
      shade.addColorStop(0, '#41180f88')
      shade.addColorStop(0.3, '#41180f39')
      shade.addColorStop(1, '#41180f00')
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, w, h)
    }
  })
}

function paper(width) {
  const repeats = Math.round(width * 2.7)
  return paint(64 * repeats, 384, (ctx, w, h) => {
    const shade = ctx.createLinearGradient(0, 0, 0, h)
    shade.addColorStop(0, '#edc190')
    shade.addColorStop(0.14, '#fff2da')
    shade.addColorStop(0.87, '#ffe6bc')
    shade.addColorStop(1, '#d5a071')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 64) {
      ctx.fillStyle = '#ba794829'
      ctx.fillRect(x, 0, 2, h)
      ctx.fillRect(x + 6, 0, 1, h)
      for (let y = x % 128 ? 24 : 60; y < h; y += 72) {
        ctx.fillStyle = '#b5623c66'
        ctx.beginPath()
        ctx.arc(x + 35, y, 3.9, 0, tau)
        ctx.fill()
        for (const s of sides) {
          ctx.fillStyle = '#88995169'
          ctx.beginPath()
          ctx.ellipse(x + 35 + 5 * s, y + 9, 3.1, 6, s * 0.95, 0, tau)
          ctx.fill()
        }
      }
    }
  })
}

function wall(p, width) {
  box(p, honey, 0, 1.58, -0.09, width, 3.19, 0.17, 0.04)
  box(p, pine, 0, 0.46, 0.024, width, 0.92, 0.066)
  const n = Math.round(width * 3.5)
  for (let i = 1; i < n; i++) {
    box(p, 0x114c45, -width / 2 + (width * i) / n, 0.46, 0.058, 0.012, 0.88, 0.022)
  }
  box(p, walnut, 0, 0.087, 0.055, width, 0.17, 0.13, 0.016)
  box(p, wood, 0, 0.908, 0.06, width, 0.107, 0.14, 0.019)
  box(p, honey, 0, 0.972, 0.066, width, 0.041, 0.17, 0.013)
  box(p, wood, 0, 3.149, -0.032, width + 0.083, 0.218, 0.346, 0.055)
  box(p, honey, 0, 3.025, 0.046, width, 0.065, 0.134, 0.018)
  for (const s of sides) {
    box(p, wood, s * (width / 2 - 0.04), 1.55, -0.02, 0.193, 3.22, 0.308, 0.026)
    for (const y of [0.29, 2.8]) bead(p, gilt, s * (width / 2 - 0.04), y, 0.14, 0.032, 0.032, 0.014)
  }
}

export function room(scene) {
  const day = backdrop(false)
  const night = backdrop(true)
  model(scene, null, 0, 0, 0, (p) => {
    box(p, walnut, 0, -0.26, 0, 6.91, 0.257, 5.24, 0.097)
    box(p, honey, 0, -0.146, 0, 6.89, 0.041, 5.23, 0.018)
    box(p, wood, 0, -0.078, 0, 6.93, 0.164, 5.26, 0.045)
    box(p, honey, 0, 0.003, 2.502, 6.86, 0.044, 0.201, 0.02)
    box(p, honey, 3.338, 0.003, 0, 0.215, 0.044, 4.99, 0.02)
    for (const x of sides)
      for (const z of sides) {
        const foot = group(p, x * 3.074, -0.4, z * 2.202)
        cylinder(foot, walnut, 0, -0.03, 0, 0.168, 0.11, 0.217)
        ring(foot, honey, 0, -0.083, 0, 0.123, 0.012)
      }
    wall(group(p, 0, 0, -2.42), 6.62)
    wall(group(p, -3.27, 0, 0, Math.PI / 2), 4.91)
  })
  surface(scene, floorboards(), 0, 0.009, 0, 6.57, 4.86).rotation.x = -Math.PI / 2
  surface(scene, paper(6.54), 0, 1.99, -2.413, 6.54, 2.13)
  surface(scene, paper(4.84), -3.263, 1.99, 0, 4.84, 2.13).rotation.y = Math.PI / 2
  contactShadows(scene, [
    [0.28, -0.565, -0.17, 5.6, 4.35],
    [0.11, -0.553, 0.04, 4.62, 3.6],
    [-2.7, 0.013, 1.3, 0.94, 1.02],
    [-2.58, 0.013, -1.19, 1.07, 1.2],
    [0.17, 0.013, -1.61, 1.76, 0.85],
    [2.34, 0.013, -1.37, 1.14, 1.22],
    [0.12, 0.013, 0.51, 2.26, 1.8],
    [0.04, 0.013, 1.83, 0.77, 0.44],
  ])
  return {
    sync(dark) {
      scene.background = dark ? night : day
    },
    dispose() {
      day.dispose()
      night.dispose()
    },
  }
}

// 窗外远景单独照明，屋内熄灯不会把海面也变暗。
function bay(night) {
  return paint(512, 320, (ctx, w, h) => {
    const rng = randomSequence(129)
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, night ? '#142055' : '#3695d6')
    sky.addColorStop(0.58, night ? '#487aac' : '#9fe9ff')
    sky.addColorStop(0.62, night ? '#ffd0a0' : '#ffefb3')
    sky.addColorStop(0.625, night ? '#477e98' : '#54c4cb')
    sky.addColorStop(1, night ? '#23456b' : '#1595ad')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    const dot = (x, y, radius, color) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, tau)
      ctx.fill()
    }
    for (let i = 0; i < 120; i++) {
      const x = rng() * w
      const y = rng() * 185
      if (night) dot(x, y, rng() * 1.83, '#f6fcffdb')
      ctx.fillStyle = i % 2 ? '#cdecff7c' : '#effff57e'
      ctx.fillRect(x, 201 + rng() * 120, 5 + rng() * 34, rng() * 3)
    }
    dot(329, 126, 52, '#ffe9a734')
    dot(329, 126, 39, '#fff0bc60')
    dot(329, 126, 31, '#fff6d7')
    for (const [x, y] of [
      [206, 71],
      [72, 128],
      [382, 155],
    ]) {
      ctx.fillStyle = night ? '#c8d9f84d' : '#ffffffdf'
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.ellipse(x + i * 13, y, 17, 3 + (i % 3) * 5, 0, 0, tau)
        ctx.fill()
      }
    }
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = night ? '#ffe8b667' : '#ffffc0b3'
      ctx.fillRect(317 + (rng() - 0.5) * 24, 201 + i * 8, 16 + rng() * 26, 3)
    }
    for (const [x, y, r] of [
      [21, 204, 202],
      [512, 231, 138],
      [64, 245, 134],
    ]) {
      ctx.fillStyle = night ? '#215272' : '#248f87'
      ctx.beginPath()
      ctx.ellipse(x, y, r, r * 0.109, 0, 0, tau)
      ctx.fill()
      for (let i = 0; i < 16; i++) {
        const u = x + (rng() - 0.5) * r * 1.77
        const h = 17 + rng() * 53
        ctx.beginPath()
        ctx.moveTo(u, y - h)
        ctx.lineTo(u - 14, y)
        ctx.lineTo(u + 14, y)
        ctx.fill()
      }
    }
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#ed5551' : '#fff0ca'
      ctx.fillRect(145 + i * 1.3, 244 - (i + 1) * 20, 36 - i * 2.6, 21)
    }
    ctx.fillStyle = '#26354c'
    ctx.fillRect(141, 141, 44, 6)
    ctx.fillRect(148, 116, 30, 25)
    ctx.fillStyle = '#ffcf6b'
    ctx.fillRect(152, 119, 22, 20)
    ctx.beginPath()
    ctx.moveTo(153, 120)
    ctx.lineTo(18, 87)
    ctx.lineTo(18, 134)
    ctx.lineTo(153, 136)
    ctx.fillStyle = '#ffeba976'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(163, 97)
    ctx.lineTo(142, 117)
    ctx.lineTo(184, 117)
    ctx.fillStyle = '#f24242'
    ctx.fill()
  })
}

function frame(p) {
  box(p, walnut, 0, 1.963, 0.042, 2.61, 1.826, 0.157, 0.055)
  box(p, honey, 0, 1.975, 0.123, 2.511, 1.71, 0.082, 0.025)
  box(p, cream, 0, 1.97, 0.166, 2.439, 1.642, 0.023)
  box(p, cream, 0, 1.959, 0.211, 0.044, 1.7, 0.061)
  box(p, cream, 0, 2.362, 0.21, 2.471, 0.047, 0.057)
  box(p, honey, 0, 1.126, 0.195, 2.859, 0.096, 0.375, 0.032)
  box(p, wood, 0, 1.06, 0.129, 2.55, 0.078, 0.237)
  box(p, walnut, 0, 2.88, 0.238, 2.862, 0.048, 0.049)
  for (const s of sides) {
    bead(p, gilt, 1.427 * s, 2.878, 0.24, 0.068)
    for (let i = 0; i < 6; i++) {
      const x = s * (0.875 + 0.089 * i)
      const z = 0.29 + 0.038 * (i % 2)
      const drape = [
        [x, 2.87, z],
        [0.085 * s + x, 2.42, z],
        [(1.23 + i * 0.021) * s, 1.64, z],
        [x + s * 0.095, 1.12, z],
      ]
      cord(p, i % 2 ? cider : 0xd6373c, 0.061, drape)
      bead(p, cream, x + s * 0.095, 1.12, z, 0.059, 0.043, 0.052)
      ring(p, gilt, x, 2.863, 0.25, 0.042, 0.01).rotation.z = Math.PI / 2
    }
    box(p, gilt, 1.273 * s, 1.67, 0.345, 0.251, 0.075, 0.16, 0.03)
    oval(p, honey, 1.163 * s, 1.569, 0.383, 0.042, 0.085, 0.04)
  }
}

export function windowBay(scene) {
  const root = station(scene, 'window', 0.12, -2.39, 0, frame)
  const day = bay(false)
  const night = bay(true)
  const glass = surface(root, day, 0, 1.963, 0.185, 2.34, 1.519, false)
  const snow = model(root, null, 0, 0, 0.202, (p) => {
    const random = randomSequence(410)
    for (let i = 0; i < 44; i++) {
      const r = 0.004 + random() * 0.011
      bead(p, 0xffffff, random() * 1.89 - 0.95, 1.464 + random() * 1.2, 0, r)
    }
  })
  snow.material.emissive.set(0xf2ffff)
  snow.material.transparent = true
  snow.material.depthWrite = false
  snow.material.side = T.FrontSide
  snow.castShadow = false
  return {
    sync(dark) {
      glass.material.map = dark ? night : day
    },
    tick(time, progress) {
      snow.visible = progress > 0
      snow.material.opacity = Math.sin(Math.PI * progress)
      snow.position.y = -0.21 * progress
      snow.position.x = 0.043 * Math.sin(time * 2.1)
    },
    dispose() {
      // 正在显示的那张贴图已随玻璃材质一起释放。
      const other = glass.material.map === day ? night : day
      other.dispose()
    },
  }
}
