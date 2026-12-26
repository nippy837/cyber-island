import { coast, overlaps, reserved, turf } from '../decor/placement.js'
import { islands } from './archipelago.js'
import { pathHeight, steppingStones } from './footpath.js'
import { placedShapes } from './navigation.js'
import { box, cylinder, group, oval, ring, tau } from './shapes.js'
import { cocoa, flame, gold, ink, ivory, oak, pool, rod, sides, teal } from './lifeShapes.js'

// 花丛中的蜜蜂。翅膀与身体一起烘焙，整只在花圃上方盘旋。
function bee(p) {
  oval(p, gold, 0, 0, 0, 0.17, 0.116, 0.116)
  for (const s of sides) {
    oval(p, cocoa, 0.065 * s, 0, 0, 0.033, 0.113, 0.114)
    oval(p, ivory, -0.034, 0.108, s * 0.082, 0.108, 0.04, 0.118).rotation.x = -s * 0.54
    oval(p, ink, 0.148, 0.029, s * 0.061, 0.022)
  }
  rod(p, cocoa, [-0.135, 0, 0], [-0.226, 0, 0], 0.042, 0.002)
}

function mushroom(p) {
  for (const s of sides) {
    const cap = group(p, s * 0.136, 0, s * 0.075)
    if (s === 1) cap.scale.setScalar(0.67)
    cylinder(cap, ivory, 0, 0.1, 0, 0.067, 0.089, 0.2)
    oval(cap, flame, 0, 0.253, 0, 0.194, 0.138, 0.194)
    oval(cap, ivory, 0, 0.188, 0, 0.173, 0.042, 0.173)
    oval(cap, ivory, 0, 0.38, 0, 0.053, 0.02, 0.053)
    for (const a of sides) oval(cap, ivory, a * 0.089, 0.31, 0.14, 0.031)
  }
}

function otter(p) {
  ring(p, 0xb5ffff, 0, 0.005, 0, 0.39, 0.012).scale.y = 0.82
  oval(p, cocoa, 0, 0.099, 0.08, 0.226, 0.163, 0.318)
  oval(p, oak, 0, 0.224, 0.091, 0.153, 0.046, 0.194)
  oval(p, cocoa, 0, 0.252, -0.146, 0.237, 0.198, 0.198)
  oval(p, ivory, 0, 0.242, 0.016, 0.149, 0.075, 0.062)
  oval(p, ink, 0, 0.28, 0.079, 0.043, 0.028, 0.028)
  oval(p, 0xff987e, 0, 0.28, 0.189, 0.117, 0.071, 0.082)
  for (const s of sides) {
    oval(p, cocoa, s * 0.191, 0.363, -0.175, 0.066)
    oval(p, ink, s * 0.105, 0.322, 0.02, 0.023, 0.028, 0.023)
    oval(p, cocoa, s * 0.151, 0.258, 0.151, 0.105, 0.06, 0.07)
    oval(p, cocoa, s * 0.091, 0.115, 0.358, 0.061, 0.116, 0.061)
  }
}

// 当季纪念物站在码头旁，四种剪影共用同一座木托。
function keepsake(p, id) {
  cylinder(p, cocoa, 0, 0.055, 0, 0.199, 0.24, 0.11)
  ring(p, gold, 0, 0.082, 0, 0.206, 0.019)
  const face = group(p, 0, 0.331, 0)
  face.rotation.x = -0.48
  if (id === 'winterFlake') {
    for (let i = 0; i < 6; i++) {
      const arm = group(face, 0, 0, 0)
      arm.rotation.z = (tau * i) / 6
      cylinder(arm, 0x91eaff, 0, 0.123, 0, 0.024, 0.039, 0.245, 6)
      for (const s of sides) rod(arm, 0xd0fbff, [0, 0.118, 0], [s * 0.082, 0.18, 0], 0.018)
      oval(arm, ivory, 0, 0.24, 0, 0.032)
    }
    oval(face, pool, 0, 0, 0, 0.066)
  } else if (id === 'autumnLeaf') {
    for (let i = -2; i <= 2; i++) {
      const leaf = group(face, 0, -0.099, 0)
      leaf.rotation.z = i * 0.786
      const length = 0.374 - Math.abs(i) * 0.07
      cylinder(leaf, i % 2 ? flame : 0xff8b1a, 0, length / 2, 0, 0, 0.107, length, 5)
    }
    rod(face, gold, [0, -0.286, 0], [0, 0.136, 0.059], 0.023, 0.009)
  } else {
    const star = id === 'summerStar'
    for (let i = 0; i < 5; i++) {
      const petal = group(face, 0, 0, 0)
      petal.rotation.z = (tau * i) / 5
      if (star) cylinder(petal, gold, 0, 0.13, 0, 0.019, 0.102, 0.261, 7)
      else oval(petal, 0xff80a0, 0, 0.151, 0, 0.095, 0.127, 0.051)
    }
    oval(face, star ? 0xff8b23 : gold, 0, 0, 0.052, 0.091, 0.091, 0.041)
  }
}

export const shore = {
  bee: [0.03, 1.04, 0, bee],
  mushroom: [-2.07, 0.624, 1.23, mushroom],
  otter: [4.19, 0.023, 3.69, otter, -0.61],
  ...Object.fromEntries(
    ['springBlossom', 'summerStar', 'autumnLeaf', 'winterFlake'].map((id) => [
      id,
      [1.68, 0.23, 3.53, (p) => keepsake(p, id), -0.29],
    ])
  ),
}

// 同一只动物只创建一次。减弱动态时使用固定姿势。
export function drift(items, time, still) {
  const t = still ? 0 : time
  const bee = items.get('bee')
  if (bee?.visible) {
    bee.position.set(
      0.03 + Math.sin(t * 0.93) * 0.92,
      1.19 + Math.cos(t * 3.3) * 0.122,
      0.02 + Math.cos(t * 0.93) * 0.35
    )
    bee.rotation.y = Math.atan2(0.35 * Math.sin(t * 0.93), 0.92 * Math.cos(t * 0.93))
    bee.rotation.z = 0.096 * Math.cos(t * 4)
  }
  const friend = items.get('otter')
  if (friend?.visible) {
    friend.position.y = 0.034 + Math.sin(t * 1.87) * 0.025
    friend.rotation.z = 0.065 * Math.cos(t * 1.27)
  }
}

// 临时的贝壳、宝箱与动物不写入玩家布局。它们跟着岸线扩建移动，
// 玩家在原处摆了建筑时只挪这些小物件，不修改旧存档或占用编辑器的空位。
export function openSites(state) {
  const { rx, rz } = islands.home
  const occupied = placedShapes(state)
  const blocks = []
  function place(obj, radius, surface) {
    const [x, z] = (obj.userData.site ??= [obj.position.x, obj.position.z])
    const a = Math.atan2(z / rz, x / rx)
    function fit(tx, tz, kind) {
      const point = { ax: tx, az: tz, bx: tx, bz: tz, radius }
      if (reserved(point) || occupied.some((o) => overlaps(o, point))) return false
      if (kind === 'beach' && turf(tx, tz) < 1.05) return false
      if (kind === 'grass' && (turf(tx, tz, radius) > 0.925 || pathHeight(tx, tz) > 0.623)) return false
      obj.position.set(tx, kind === 'sea' ? 0.034 : pathHeight(tx, tz) + 0.003, tz)
      occupied.push(point)
      if (kind !== 'sea' && radius > 0.2) blocks.push(point)
      return true
    }
    if (surface !== 'grass') {
      for (let i = 0; i < 96; i++) {
        const angle = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.066
        const r = coast(angle) * (surface === 'sea' ? 1.056 + radius / rz : 0.889)
        if (fit(rx * r * Math.cos(angle), rz * r * Math.sin(angle), surface)) return
      }
      if (surface === 'sea') return
    }
    // 拥挤的沙滩保留可拾取物，在相邻草坪上找空位。
    for (let i = 0; i < 288; i++) {
      const r = Math.sqrt(i) * 0.245
      if (fit(x + Math.cos(i * 2.4) * r, z + Math.sin(i * 2.4) * r, 'grass')) return
    }
  }
  return { blocks, place }
}

function footprints(p) {
  // 左右脚交替，贴合三块逐渐靠海的踏脚石。
  for (const [i, [cx, z]] of steppingStones.slice(2, 5).entries()) {
    const x = cx + (i === 1 ? 0.07 : -0.07)
    const foot = group(p, x, pathHeight(x, z) + 0.003, z, 0.42)
    oval(foot, oak, 0, 0, -0.061, 0.082, 0.014, 0.09)
    oval(foot, oak, 0, 0, 0.088, 0.058, 0.014, 0.061)
  }
}

function bouquet(p) {
  cylinder(p, teal, 0, 0.176, 0, 0.164, 0.117, 0.352)
  ring(p, gold, 0, 0.321, 0, 0.159, 0.019)
  for (let i = -1; i <= 1; i++) {
    const stem = group(p, 0, 0.292, 0)
    stem.rotation.z = i * 0.468
    cylinder(stem, 0x49a54b, 0, 0.128, 0, 0.014, 0.014, 0.256)
    oval(stem, [0xfd738d, gold, 0xb589fd][i + 1], 0, 0.263, 0, 0.102, 0.127, 0.102)
  }
}

function envelope(p) {
  box(p, ivory, 0, 0, 0, 0.374, 0.254, 0.045, 0.02)
  for (const s of sides) rod(p, oak, [s * 0.174, 0.111, 0.024], [0, -0.022, 0.024], 0.009)
  oval(p, flame, 0, -0.022, 0.033, 0.047, 0.047, 0.021)
  p.rotation.x = -0.4
}

function gift(p) {
  box(p, pool, 0, 0.141, 0, 0.358, 0.282, 0.358, 0.027)
  box(p, teal, 0, 0.281, 0, 0.383, 0.067, 0.383, 0.017)
  box(p, gold, 0, 0.157, 0, 0.084, 0.32, 0.401)
  for (const s of sides) {
    const knot = ring(p, gold, 0.073 * s, 0.364, 0, 0.065, 0.021)
    knot.rotation.set(0, 0, s * 0.476)
    knot.scale.y = 0.67
  }
}

// 留在岸上的脚印、信件和礼物仅岛主能看到，访客画面不带此清单。
export const traces = {
  VISIT: [null, 0, 0, 0, footprints],
  LETTER: ['mailbox', 0.01, 0.78, 0.3, envelope],
  FLOWER: ['plots', -1.32, 0, 0.13, bouquet, -0.2],
  FISH: ['jetty', 0.128, 0.342, 1.338, gift],
  SHELL: ['jetty', -0.155, 0.342, 0.486, gift, -0.55],
  WATER: [
    'plots',
    1.37,
    0.001,
    -0.31,
    (p) => {
      cylinder(p, pool, 0, 0.142, 0, 0.132, 0.154, 0.284)
      rod(p, teal, [0, 0.053, 0], [-0.243, 0.22, 0.032], 0.052, 0.032)
      ring(p, teal, 0.113, 0.164, 0, 0.103, 0.025).rotation.x = 0
    },
  ],
  FEED: [
    null,
    -1.394,
    0.621,
    2.118,
    (p) => {
      cylinder(p, flame, 0, 0.062, 0, 0.144, 0.177, 0.124)
      ring(p, ivory, 0, 0.122, 0, 0.139, 0.016)
      for (let i = 0; i < 6; i++) oval(p, gold, 0.08 * Math.cos(i), 0.146, 0.08 * Math.sin(i), 0.044)
    },
  ],
}
