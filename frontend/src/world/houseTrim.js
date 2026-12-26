import * as T from 'three'
import { tileColors } from '../home/perks.js'
import { box, mesh, oval, ring, tau } from './shapes.js'
import { bead, leaf, turned } from './miniature.js'
import { gold, model, rod, sides } from './lifeShapes.js'

// 静态合并时用分组标记瓦色，分组转存后仍由整栋房子负责拾取。
function paintTiles(roof) {
  const { color, part } = roof.geometry.attributes
  const indices = tileColors[1].map(() => [])
  const sample = new T.Color()
  for (let i = 0; i < color.count; i++) {
    const tone = roof.userData.parts[part.getX(i)]
    if (Number.isInteger(tone)) indices[tone - 1].push(i, color.getX(i))
  }
  roof.geometry.deleteAttribute('part')
  delete roof.userData.parts
  let last = 0
  return (level) => {
    if (last === level) return
    tileColors[level].forEach((shade, index) => {
      sample.setHex(shade)
      const vertices = indices[index]
      for (let j = 0; j < vertices.length; j += 2) {
        const light = vertices[j + 1]
        color.setXYZ(vertices[j], sample.r * light, sample.g * light, sample.b * light)
      }
    })
    color.needsUpdate = true
    last = level
  }
}

function wreath(p) {
  ring(p, 0x11614d, 0, 0, 0, 0.155, 0.032).rotation.x = 0
  for (let i = 0; i < 18; ++i) {
    const angle = (i * tau) / 18
    const x = 0.157 * Math.cos(angle)
    const y = 0.157 * Math.sin(angle)
    leaf(p, i % 2 ? 0x26915f : 0x137556, x, y, 0.022, 0.103, 0.039, angle - 0.364, 0.312)
    leaf(p, i % 2 ? 0x328b55 : 0x156149, x, y, 0.034, 0.101, 0.033, angle + 0.469, 0.189)
    if (i % 3 === 1) {
      bead(p, i % 2 ? 0xec2d42 : gold, x, y, 0.068, 0.026)
      bead(p, 0xfff0ad, x - 0.006, y + 0.009, 0.087, 0.006)
    }
  }
  for (const side of sides) {
    oval(p, 0xd51c32, 0.056 * side, -0.15, 0.083, 0.072, 0.048, 0.028).rotation.z = side * 0.36
    box(p, 0xba1127, 0.034 * side, -0.214, 0.052, 0.044, 0.124, 0.019).rotation.z = side * 0.42
  }
  oval(p, gold, 0, -0.161, 0.107, 0.035)
}

function eaves(p) {
  for (const side of sides) {
    rod(p, 0x17604f, [0, 2.416, 1.203], [side * 1.448, 1.2, 1.203], 0.026)
    for (let i = 0; i < 22; i++) {
      const x = i * 0.065
      const y = 2.414 - x * 0.84
      for (const twig of sides) {
        const tone = twig === 1 ? 0x299455 : 0x17694b
        leaf(p, tone, x * side, y, 1.206, 0.148, 0.044, side * (twig * 0.39 - 2.272), 0.24)
      }
    }
  }
}

const lamp = turned(
  [
    [0, -0.055],
    [0.039, -0.034],
    [0.046, 0.009],
    [0.026, 0.043],
    [0, 0.056],
  ],
  8
)
function bulbs(p) {
  const colors = [0xffd060, 0xff503d, 0xffe6a4, 0x53ebc3]
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.174
    const y = 2.39 - 0.84 * Math.abs(x)
    mesh(p, lamp, colors[(i + 8) % 4], x, y, 1.261)
    bead(p, 0xfff6cf, x - 0.014, y + 0.011, 1.302, 0.011)
  }
}

export function decorateHouse(house, roof) {
  const paint = paintTiles(roof)
  paint(1)
  const lights = model(roof, 'house', 0, 0, 0, bulbs)
  const garland = model(roof, 'house', 0, 0, 0, eaves)
  const wreathOnDoor = model(house, 'house', 0, 0.908, 1.072, wreath)
  lights.castShadow = false
  lights.material.emissive.setHex(0xffa342)
  return {
    sync(level, now) {
      paint(level)
      const date = new Date(now + 8 * 3600_000)
      const festive = date.getUTCMonth() === 11 || (date.getUTCMonth() === 0 && date.getUTCDate() <= 6)
      garland.visible = lights.visible = wreathOnDoor.visible = festive
    },
    tick(t) {
      if (lights.visible) lights.material.emissiveIntensity = 0.48 + 0.15 * Math.cos(t * 2.4)
    },
  }
}
