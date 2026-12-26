import * as T from 'three'
import { box, group, mesh } from './shapes.js'
import { board, bead, leaf, surface } from './miniature.js'
import { blossom, sash } from './cottage.js'
import { cocoa, ivory, model, oak, rod, sides } from './lifeShapes.js'

const teal = 0x20786e
const cream = 0xffe5b5
const deckY = 1.365
const storey = 0.99
export const floorRise = (level) => (level >= 5 ? storey * 2 : level >= 3 ? storey : 0)

function planter(p, x, y, z, width) {
  const pot = group(p, x, y, z)
  board(pot, 0xd97143, 0, 0.079, 0, width, 0.157, 0.201, 0.021)
  board(pot, 0xf6985a, 0, 0.161, 0, width + 0.037, 0.05, 0.223)
  box(pot, 0x694628, 0, 0.187, 0, width - 0.039, 0.017, 0.168)
  for (let i = -2; i <= 2; ++i) {
    const pos = i * width * 0.172
    for (const dir of sides) {
      leaf(pot, dir === 1 ? 0x4a9238 : 0x90be3a, pos, 0.177, 0, 0.155, 0.06, dir * 0.859, 0.26)
      leaf(pot, 0x397e44, pos, 0.175, -0.008, 0.194, 0.066, dir * 0.314, -0.18)
    }
    if (i % 2 === 0)
      blossom(pot, [0xfe7e73, 0xfffbdf, 0xffc443][i / 2 + 1], pos, i ? 0.284 : 0.326, 0.058, 0.081)
  }
}

function canopy(p, width, depth) {
  const roof = group(p, 0, 0, 0)
  roof.rotation.x = 0.3
  board(roof, 0x175e5b, 0, 0, 0, width, 0.063, depth)
  for (let i = -3; i <= 3; i++) {
    const color = i % 2 ? 0x238375 : 0x349589
    box(roof, color, (width * i) / 7, 0.035, 0, width / 7, 0.018, depth)
    box(roof, 0x176d68, (width * (i + 0.5)) / 7, 0.05, 0, 0.018, 0.02, depth)
  }
  board(roof, ivory, 0, -0.023, depth * 0.5, width + 0.016, 0.067, 0.045)
}

// 二阶在东边扩出实心凸窗厨房。台阶和正门位置不变，猫咪仍可沿原路进出。
function kitchen(p) {
  const wing = group(p, 1.196, 0, 0, Math.PI / 2)
  board(wing, 0xbe8a61, 0, 0.102, 0.176, 1.191, 0.202, 0.387, 0.024)
  board(wing, cream, 0, 0.642, 0.179, 1.161, 0.983, 0.348, 0.026)
  board(wing, 0xf5b274, 0, 0.207, 0.182, 1.204, 0.05, 0.389)
  for (const s of sides) {
    board(wing, cocoa, s * 0.548, 0.678, 0.332, 0.092, 0.965, 0.082)
    sash(wing, s * 0.218, 0.732, 0.349, 0.27, 0.405)
  }
  canopy(group(wing, 0, 1.161, 0.213), 1.288, 0.528)
  planter(wing, 0, 0.16, 0.415, 0.831)
  for (const side of sides) {
    planter(p, side * 0.78, 0, 1.233, 0.631)
    rod(p, cocoa, [side * 0.394, 1.01, 0.971], [side * 0.394, 1.208, 1.374], 0.025)
  }
  const shade = group(p, 0, 1.263, 1.157)
  shade.rotation.x = 0.243
  for (let i = -4; i <= 4; i++) {
    const color = i % 2 ? ivory : teal
    box(shade, color, 0.11 * i, 0, 0, 0.11, 0.044, 0.435)
    bead(shade, color, 0.11 * i, -0.026, 0.214, 0.063, 0.062, 0.036)
  }
}

// 三阶向后增设书房，楼上有独立的层板、墙体和观星窗。
function loft(p) {
  const annex = group(p, 0, 0, -0.988, Math.PI)
  board(annex, 0xc28f6a, 0, 0.097, 0.143, 1.947, 0.197, 0.34)
  board(annex, cream, 0, 0.712, 0.122, 1.894, 1.126, 0.313)
  for (const s of sides) {
    sash(annex, s * 0.401, 0.748, 0.267, 0.559, 0.5)
    board(annex, cocoa, s * 0.919, 0.737, 0.269, 0.085, 1.146, 0.09)
  }
  canopy(group(annex, 0, 1.287, 0.155), 2.07, 0.414)
  const room = group(p, 0, deckY, 0)
  board(room, cream, 0, storey / 2, 0, 2.42, storey, 1.908, 0.014)
  board(room, cocoa, 0, 0.024, 0, 2.552, 0.094, 2.034, 0.015)
  board(room, 0xd99b59, 0, 0.071, 0, 2.479, 0.052, 1.961)
  for (const s of sides) {
    const wall = group(room, 1.209 * s, 0, 0, (s * Math.PI) / 2)
    for (const side of sides) {
      board(wall, cocoa, side * 0.911, 0.498, 0, 0.099, 0.923, 0.127)
      sash(wall, side * 0.409, 0.501, 0, 0.424, 0.41)
    }
    const facade = group(room, 0, 0, s * 0.953, s > 0 ? 0 : Math.PI)
    for (const side of sides) {
      sash(facade, 0.716 * side, 0.486, 0, 0.428, 0.513)
      board(facade, oak, side * 0.383, 0.473, 0.011, 0.052, 0.822, 0.056)
    }
    sash(facade, 0, 0.455, 0.018, 0.49, 0.626)
  }
}

// 四阶扩大前廊。立柱对齐二楼围栏，挑台两端的斜撑回接梁下。
function balcony(p) {
  const deck = group(p, 0, deckY, 0)
  board(deck, 0x975531, 0, 0.015, 1.176, 2.775, 0.129, 0.615, 0.015)
  for (let i = 0; i < 4; i++) {
    board(deck, i % 2 ? 0xda9557 : 0xcc874e, 0, 0.088, 0.969 + i * 0.151, 2.768, 0.059, 0.147)
  }
  for (const s of sides) {
    const column = group(p, s * 1.283, 0, 1.371)
    board(column, 0xbf825b, 0, 0.105, 0, 0.191, 0.194, 0.2, 0.015)
    board(column, cocoa, 0, 0.706, 0, 0.105, 1.167, 0.119)
    for (const y of [0.232, 1.251]) board(column, 0xeaa663, 0, y, 0, 0.153, 0.102, 0.147)
    board(column, cocoa, -s * 0.134, 1.161, 0, 0.373, 0.065, 0.065).rotation.z = -s * 0.78
    board(deck, teal, 1.282 * s, 0.482, 1.215, 0.079, 0.064, 0.54)
    for (const z of [1.1, 1.26, 1.436]) board(deck, ivory, 1.282 * s, 0.284, z, 0.066, 0.369, 0.064)
    bead(deck, 0xf0ae44, 1.282 * s, 0.554, 1.436, 0.063)
  }
  for (let i = -6; i <= 6; i++) {
    box(deck, ivory, i * 0.181, 0.278, 1.436, 0.043, 0.371, 0.056)
    if (i % 2) box(deck, 0xffd18d, i * 0.181, 0.424, 1.436, 0.066, 0.042, 0.064)
  }
  board(deck, teal, 0, 0.483, 1.436, 2.649, 0.072, 0.091)
  board(deck, ivory, 0, 0.159, 1.436, 2.638, 0.036, 0.056)
  // 西侧的挑窗也从地面起建，形成侧翼。
  const wing = group(p, -1.193, 0, 0, -Math.PI / 2)
  board(wing, 0xbc8361, 0, 0.109, 0.195, 1.198, 0.213, 0.395)
  board(wing, cream, 0, 0.682, 0.182, 1.153, 1.034, 0.352)
  sash(wing, 0, 0.683, 0.352, 0.787, 0.586)
  canopy(group(wing, 0, 1.214, 0.23), 1.332, 0.56)
}

// 温室采用带倒影的有色玻璃，植物在窗棂后方，沿用整栋房屋的不透明批次。
const pane = surface(
  [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0],
  [0, 1, 2, 0, 2, 3],
  [0.029, 0.254, 0.291, 0.055, 0.371, 0.405, 0.341, 0.854, 0.873, 0.249, 0.732, 0.798]
)
function greenhouse(p) {
  const glass = group(p, 0, deckY + storey, 0)
  board(glass, teal, 0, 0, 0, 2.714, 0.133, 2.203)
  board(glass, ivory, 0, 0.072, 0, 2.639, 0.075, 2.133)
  for (let i = 0; i < 4; i++) {
    const front = i % 2 === 0
    const wall = group(glass, 0, 0, 0, (i * Math.PI) / 2)
    const length = front ? 2.522 : 2.013
    const count = front ? 5 : 4
    const z = front ? 1.01 : 1.258
    const width = length / count
    for (let j = 0; j <= count; j++) {
      const x = (j - count / 2) * width
      board(wall, ivory, x, 0.521, z, 0.051, 0.843, 0.054)
      if (j === count) break
      const center = x + width / 2
      mesh(wall, pane, 0xffffff, center, 0.103, z - 0.057).scale.set(width, 0.832, 1)
      box(wall, 0xa5e4de, center, 0.606, z - 0.049, 0.036, 0.29, 0.009).rotation.z = -0.575
      if (i > 1) continue
      const plant = group(wall, center, 0.107, z - 0.041)
      const height = 0.194 + 0.109 * Math.cos(j * 2.8)
      for (let k = -2; k <= 2; k++) {
        leaf(plant, k % 2 ? 0x4a9947 : 0x71b53d, 0, 0, 0, height + 0.068, 0.055, k * 0.418)
      }
      blossom(plant, [0xff7161, 0xffefb2, 0xffbe3b][j % 3], 0, height, 0.046, 0.093)
    }
    board(wall, ivory, 0, 0.748, z, length, 0.045, 0.053)
    board(wall, teal, 0, 0.922, z, length + 0.148, 0.091, 0.104)
  }
  // 玻璃花房沿东侧向下延伸，形成与厨房相连的落地花廊。
  const wing = group(p, 1.576, 0, 0, Math.PI / 2)
  board(wing, oak, 0, 0.089, 0.096, 1.428, 0.167, 0.294)
  for (const side of sides) {
    board(wing, ivory, side * 0.662, 0.961, 0.131, 0.069, 1.825, 0.072)
    board(wing, ivory, side * 0.662, 1.897, -0.093, 0.065, 0.068, 0.504)
  }
  for (const x of [-0.331, 0, 0.331]) board(wing, ivory, x, 0.998, 0.132, 0.039, 1.781, 0.046)
  for (const y of [0.288, 1.195, 1.892]) board(wing, teal, 0, y, 0.131, 1.416, 0.062, 0.075)
  board(wing, 0x85dcd6, 0, 1.94, -0.107, 1.419, 0.049, 0.601).rotation.x = 0.197
  for (let i = -2; i <= 2; i++) {
    board(wing, ivory, i * 0.33, 1.97, -0.107, 0.034, 0.041, 0.601).rotation.x = 0.197
  }
}

// 复用阁楼的暮色光晕。全部窗光共用一次绘制，白天和晴天关闭时不送入渲染器。
function windowLights(house, lamp) {
  if (!lamp?.material.map) return () => {}
  const windows = [
    // 最低等级、窗心、朝向、宽度、亮度
    [2, 1.681, 0.718, -0.208, Math.PI / 2, 0.71, 0.51],
    [2, 1.681, 0.718, 0.208, Math.PI / 2, 0.71, 0.48],
    [3, -0.716, 1.786, 1.061, 0, 0.836, 0.58],
    [3, 0, 1.781, 1.079, 0, 0.967, 0.75],
    [3, 0.716, 1.786, 1.061, 0, 0.836, 0.57],
    [3, 0, 1.777, -1.079, Math.PI, 0.993, 0.66],
    [3, -1.316, 1.848, 0.409, -Math.PI / 2, 0.751, 0.61],
    [3, 1.316, 1.848, -0.409, Math.PI / 2, 0.751, 0.61],
    [4, -1.66, 0.688, 0, -Math.PI / 2, 1.039, 0.66],
    [5, -0.74, 2.807, 0.976, 0, 1.136, 0.39],
    [5, 0.74, 2.807, 0.976, 0, 1.136, 0.39],
    [5, 1.225, 2.817, 0, Math.PI / 2, 1.141, 0.34],
    [5, -1.225, 2.817, 0, -Math.PI / 2, 1.141, 0.34],
  ]
  const material = new T.MeshBasicMaterial({
    map: lamp.material.map,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const glows = new T.InstancedMesh(new T.PlaneGeometry(), material, windows.length)
  const pose = new T.Object3D()
  windows.forEach(([, x, y, z, yaw, size, brightness], i) => {
    pose.position.set(x, y, z)
    pose.rotation.y = yaw
    pose.scale.set(size, size, 1)
    pose.updateMatrix()
    glows.setMatrixAt(i, pose.matrix)
    glows.setColorAt(i, new T.Color().setScalar(brightness))
  })
  glows.computeBoundingSphere()
  glows.visible = false
  glows.raycast = () => {}
  house.add(glows)
  let previous
  return (level) => {
    if (previous !== level) {
      glows.count = windows.filter(([minimum]) => minimum <= level).length
      previous = level
    }
    material.opacity = lamp.material.opacity
    glows.visible = glows.count > 0 && material.opacity > 0.001
  }
}

// 每次切换只变更四组网格的显隐，原室外锚点、烟囱、积雪和拾取面一起跟随。
export function createResidence(house) {
  const roof = house.getObjectByName('cottageRoof')
  const lamp = house.getObjectByName('atticLamp')
  const chimney = house.userData.chimney
  const base = chimney.y
  const lampY = lamp?.position.y
  const parts = [kitchen, loft, balcony, greenhouse].map((build) => {
    const part = model(house, 'house', 0, 0, 0, build)
    part.userData.climate = 'house'
    return part
  })
  const illuminate = windowLights(house, lamp)
  let last
  return {
    sync(level = 1) {
      if (level === last) return
      const rise = floorRise(level)
      parts.forEach((part, i) => {
        part.visible = level >= i + 2
      })
      roof.position.y = rise
      chimney.y = base + rise
      if (lamp) lamp.position.y = lampY + rise
      last = level
    },
    tick() {
      illuminate(last)
    },
  }
}
