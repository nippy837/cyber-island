import * as T from 'three'
import { box, contactShadows, cylinder, group, mesh, oval, randomSequence, ring, tau } from '../shapes.js'
import { model, sides } from '../lifeShapes.js'
import { bay } from './coast.js'
import { finish, smudge } from './finish.js'
import {
  bead,
  cider,
  cord,
  cream,
  gilt,
  honey,
  halo,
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
      for (let x = -rng() * 310; x < w; ) {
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
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.scale(w / 6.57, h / 4.86)
    smudge(ctx, 0.14, -1.57, 1.87, 0.91, '#452018be')
    for (const side of sides) {
      smudge(ctx, 0.15 + side * 0.782, -1.51, 0.829, 0.724, '#36130cb5')
      smudge(ctx, -2.73, 1.303 + side * 0.38, 0.674, 0.827, '#3f1e0fc0')
      smudge(ctx, -2.72, -1.11 + side * 0.516, 0.93, 0.799, '#452716bc')
    }
    smudge(ctx, 2.32, -1.43, 1.28, 1.24, '#352317cb')
    smudge(ctx, 1.594, -0.557, 0.426, 0.44, '#422318db')
    ctx.restore()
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
    // 侧梁、挂饰及家具离墙有不同距离，阴影宽度跟随物件调整。
    for (const x of [0, w]) smudge(ctx, x, h * 0.59, 101, h * 1.2, '#5423128b')
    for (let i = 0; i <= repeats; i++) {
      const y = 26 + 49 * Math.abs(Math.sin((i * Math.PI * (width > 5 ? 3 : 2)) / repeats))
      smudge(ctx, (i * w) / repeats, y, 78, 46, '#73321542')
    }
    if (width > 5) {
      smudge(ctx, w * 0.516, h * 0.57, 375, 278, '#6a3013a8')
      smudge(ctx, w * 0.87, h * 0.98, 173, 216, '#4f301872')
      smudge(ctx, w * 0.1, h * 0.98, 119, 188, '#ff8f3359')
    } else {
      smudge(ctx, w * 0.761, h * 0.467, 129, 112, '#77381969')
      smudge(ctx, w * 0.763, h * 0.88, 253, 112, '#ffb650b3')
      smudge(ctx, w * 0.2, h * 0.95, 276, 251, '#421b16a8')
    }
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

export function room(scene, ground) {
  const day = backdrop(false)
  const night = backdrop(true)
  // 正交画面旋转时裁切同一片星空，横竖屏都保留星点的圆形。
  scene.onBeforeRender = (_, __, camera) => {
    const map = scene.background
    if (!map || !camera.isOrthographicCamera) return
    const aspect = (camera.right - camera.left) / (camera.top - camera.bottom)
    map.center.set(0.5, 0.5)
    map.repeat.set(Math.min(aspect, 1), Math.min(1 / aspect, 1))
  }
  const frame = model(scene, null, 0, 0, 0, (p) => {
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
  })
  finish(scene, frame)
  const walls = model(ground, null, 0, 0, 0, (p) => {
    wall(group(p, 0, 0, -2.42), 6.62)
    wall(group(p, -3.27, 0, 0, Math.PI / 2), 4.91)
  })
  finish(ground, walls)
  surface(ground, floorboards(), 0, 0.009, 0, 6.57, 4.86).rotation.x = -Math.PI / 2
  surface(ground, paper(6.54), 0, 1.99, -2.413, 6.54, 2.13)
  surface(ground, paper(4.84), -3.263, 1.99, 0, 4.84, 2.13).rotation.y = Math.PI / 2
  contactShadows(scene, [
    [0.28, -0.565, -0.17, 5.6, 4.35],
    [0.11, -0.553, 0.04, 4.62, 3.6],
  ])
  contactShadows(ground, [
    [-2.7, 0.013, 1.3, 0.94, 1.02],
    [-2.72, 0.013, -1.014, 1.07, 1.2],
    [0.17, 0.013, -1.61, 1.76, 0.85],
    [2.34, 0.013, -1.37, 1.14, 1.22],
    [0.12, 0.013, 0.51, 2.26, 1.8],
    [1.594, 0.011, -0.557, 0.337, 0.312],
    [2.33, 0.011, -1.47, 0.724, 0.631],
    ...sides.flatMap((s) => sides.map((z) => [0.148 + s * 1.003, 0.01, -1.57 + 0.332 * z, 0.174, 0.168])),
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

function drape(p, side) {
  // 打褶的连续布面在束带处收紧，底部顺着重力散开。包边与垂褶共享采样点。
  const cloth = new T.PlaneGeometry(1, 1, 32, 20)
  const { position, uv } = cloth.attributes
  const tint = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  const edge = []
  for (let i = 0; i < position.count; i++) {
    const u = side > 0 ? uv.getX(i) : 1 - uv.getX(i),
      v = uv.getY(i)
    const pleat = Math.cos(tau * 4.5 * u)
    const tie = Math.exp(-((v - 0.285) ** 2) * 18)
    const x = side * (1.117 + 0.149 * tie + (u - 0.5) * (0.582 - 0.402 * tie))
    const y = 1.179 + v * 1.679 + 0.027 * (1 - v) * pleat
    const z = 0.334 + (0.051 - 0.034 * tie) * pleat + 0.022 * Math.sin(v * Math.PI)
    position.setXYZ(i, x, y, z)
    const value = 0.861 + 0.182 * pleat - 0.203 * tie
    tint.setXYZ(i, value, value, value)
    if (v === 0) edge.push([x, y, z])
  }
  cloth.setAttribute('color', tint)
  cloth.computeVertexNormals()
  mesh(p, cloth, cider, 0, 0, 0)
  cord(p, 0xe8a848, 0.012, edge)
  for (let i = 0; i < 5; i++) {
    const ringlet = ring(p, gilt, side * (0.868 + i * 0.123), 2.861, 0.288, 0.049, 0.009)
    ringlet.rotation.z = Math.PI / 2
  }
  box(p, gilt, 1.265 * side, 1.657, 0.361, 0.236, 0.064, 0.128, 0.029)
  cord(p, honey, 0.014, [
    [1.263 * side, 1.654, 0.409],
    [1.205 * side, 1.628, 0.467],
    [1.164 * side, 1.526, 0.455],
  ])
  oval(p, honey, 1.164 * side, 1.507, 0.455, 0.032, 0.036, 0.032)
  cylinder(p, gilt, 1.164 * side, 1.436, 0.455, 0.018, 0.054, 0.089)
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
    drape(p, s)
  }
}

export function windowBay(scene) {
  const root = station(scene, 'window', 0.12, -2.39, 0, frame)
  const day = bay(false)
  const night = bay(true)
  const glass = surface(root, day, 0, 1.963, 0.185, 2.34, 1.519, false)
  const beacon = halo(root, 0xffc565, -0.452, 2.096, 0.194, 0.45, 0.6)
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
      beacon.visible = dark
    },
    tick(time, progress) {
      beacon.material.opacity = 0.35 + 0.31 * Math.sin(time * 0.55) ** 6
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
