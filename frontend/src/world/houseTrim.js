import * as T from 'three'
import { tileColors } from '../home/perks.js'
import { box, oval, ring, tau } from './shapes.js'
import { gold, model, rod, sides } from './lifeShapes.js'

// 合并后的网格保留所有原色。只缓存瓦片对应的顶点，切换外观不必重建房子、碰撞面和积雪。
function paintTiles(roof) {
  const { color } = roof.geometry.attributes
  const indices = tileColors[1].map(() => [])
  const sample = new T.Color()
  for (let i = 0; i < color.count; i++) {
    const row = tileColors[1].indexOf(sample.fromBufferAttribute(color, i).getHex())
    if (row !== -1) indices[row].push(i)
  }
  let last = 1
  return (level) => {
    if (last === level) return
    tileColors[level].forEach((shade, index) => {
      sample.setHex(shade)
      for (const i of indices[index]) color.setXYZ(i, sample.r, sample.g, sample.b)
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
    oval(p, i % 2 ? 0x26915f : 0x137556, x, y, 0.023, 0.045, 0.069, 0.044, true).rotation.z = angle - 0.63
    if (i % 3 === 1) oval(p, i % 2 ? 0xec2d42 : gold, x, y, 0.066, 0.023)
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
    for (let i = 1; i <= 15; i++) {
      const x = i * 0.093
      oval(
        p,
        i % 2 ? 0x197e50 : 0x126454,
        x * side,
        2.421 - x * 0.84,
        1.211,
        0.091,
        0.068,
        0.061,
        true
      ).rotation.z = -side * 0.49
    }
  }
}

function bulbs(p) {
  const colors = [0xffd060, 0xff503d, 0xffe6a4, 0x53ebc3]
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.174
    const y = 2.39 - 0.84 * Math.abs(x)
    oval(p, colors[(i + 8) % 4], x, y, 1.257, 0.045, 0.055, 0.045)
    oval(p, 0xfff6cf, x - 0.016, y + 0.013, 1.296, 0.014)
  }
}

export function decorateHouse(house, roof) {
  const paint = paintTiles(roof)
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
