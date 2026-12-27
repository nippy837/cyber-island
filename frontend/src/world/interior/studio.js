import { contactShadows, cylinder, group, oval, ring, tau } from '../shapes.js'
import { model, rod, sides } from '../lifeShapes.js'
import { board } from '../miniature.js'
import { bead, cord, cream, gilt, honey, mint, plant, star, walnut, wood } from './craft.js'
import { finish } from './finish.js'

// 展台与缸底、脚底共享零高度。侧柜和工作台放在主角之后，转动或贴近时保留前方视线。
// 使用实体木板、挂杆和架上小物，在窄屏延伸到上下两层；整个静态背景合批成一次绘制。
export function buildStudio(scene, tank = false) {
  const side = tank ? 0.843 : 0.559
  const back = tank ? -0.797 : -0.528
  const molding = tank ? 0x427e83 : 0xe4a477
  const inset = tank ? 0x77b2b1 : 0xf5cfac
  const paint = tank ? [0xbedfd8, 0xc7e6dc] : [0xffe3c3, 0xffe8cd]
  const scale = tank ? 1.36 : 1
  const room = model(scene, null, 0, 0, 0, (p) => {
    for (const wall of [0, -1, 1]) {
      const wallGroup = group(p, wall * 1.88, 0, wall ? 0.872 : back, -wall * Math.PI / 2)
      const w = wall ? 3.85 : 4.17
      board(wallGroup, inset, 0, 0, -0.051, w, 5, 0.07)
      for (let i = -10; i <= 10; i++) {
        board(wallGroup, paint[Math.abs(i) % 2], i * 0.2, 0, -0.004, 0.196, 5.01, 0.027)
      }
      for (const y of [-0.92, 0.056, 1.03, 1.87]) {
        board(wallGroup, molding, 0, y, 0.018, w, 0.047, 0.046)
        board(wallGroup, honey, 0, y + 0.025, 0.026, w, 0.012, 0.067)
      }
    }
    board(p, honey, 0, -0.045, back * 0.59 + 0.24, 3.68, 0.061, 1.53, 0.014)
    for (let i = -2; i <= 2; i++) {
      const rack = group(p, i * 0.681, -0.083, 0.4)
      board(rack, molding, 0, -0.639, -0.012, 0.68, 1.29, 0.101)
      for (let j = 0; j < 4; j++) {
        const y = -0.157 - j * 0.32
        board(rack, inset, 0, y, 0.053, 0.649, 0.295, 0.063, 0.026)
        board(rack, molding, 0, y, 0.079, 0.577, 0.231, 0.031, 0.013)
        board(rack, inset, 0, y, 0.097, 0.553, 0.207, 0.027, 0.01)
        for (const s of sides) oval(rack, gilt, s * 0.179, y, 0.126, 0.037, 0.029, 0.036)
      }
    }
    // 绕开角色的轮廓，两侧留给衣架或鱼粮罐。
    for (const s of sides) {
      const shelf = group(p, s * side, 0, back + 0.16)
      shelf.scale.setScalar(scale)
      for (const y of [0.275, 0.536, 0.888]) {
        board(shelf, wood, 0, y, -0.041, 0.334, 0.031, 0.187, 0.008)
        board(shelf, honey, 0, y, 0.051, 0.347, 0.027, 0.027, 0.006)
        for (const i of sides) {
          rod(shelf, molding, [0.123 * i, y - 0.072, -0.111], [0.123 * i, y, 0.009], 0.012)
        }
      }
      if (s === 1) {
        plant(shelf, 0.028, 0.553, -0.047, 0.404, cream)
        for (let i = 0; i < 2; ++i) {
          const pot = group(shelf, -0.07 + i * 0.131, 0.293, -0.022)
          cylinder(pot, i ? mint : 0xdb7b69, 0, 0.071, 0, 0.055, 0.058, 0.14)
          cylinder(pot, honey, 0, 0.15, 0, 0.06, 0.06, 0.025)
          ring(pot, cream, 0, 0.107, 0, 0.053, 0.006)
          bead(pot, cream, 0, 0.064, 0.054, 0.029, 0.021, 0.006)
        }
        // 收纳盒和陶瓷扣。
        for (let i = 0; i < 2; ++i) {
          const box = group(shelf, 0, i * 0.114, 0.142, i ? 0.126 : -0.099)
          board(box, i ? 0xe18b78 : 0x7cafa9, 0, 0.04, 0, 0.278, 0.092, 0.173, 0.013)
          board(box, i ? 0xf9b095 : 0x97c6bb, 0, 0.093, 0, 0.289, 0.031, 0.179, 0.011)
          bead(box, gilt, 0, 0.049, 0.089, 0.019, 0.019, 0.009)
        }
      } else {
        for (let i = 0; i < 5; i++) {
          const h = 0.159 + 0.034 * Math.cos(i * 4.3)
          const volume = group(shelf, 0.051 * (i - 2), 0.291, -0.034)
          board(volume, [0x66a9a4, 0xf37761, 0xfab976][i % 3], 0, h / 2, 0, 0.049, h, 0.122, 0.008)
          board(volume, cream, 0, h - 0.04, 0.061, 0.044, 0.008, 0.005)
        }
        for (let i = 0; i < 3; i++) {
          const cloth = group(shelf, 0, i * 0.049, 0.092, -0.073 + i * 0.066)
          board(cloth, [0xe89773, cream, 0x7abab4][i], 0, 0.014, 0, 0.292, 0.052, 0.204, 0.022)
          board(cloth, cream, 0, 0.014, 0.1, 0.252, 0.006, 0.003)
        }
        const clock = group(shelf, 0, 0.668, -0.062)
        ring(clock, honey, 0, 0, 0, 0.111, 0.014).rotation.x = 0
        oval(clock, cream, 0, 0, 0, 0.109, 0.109, 0.009)
        for (let i = 0; i < 12; ++i) {
          const a = (i * tau) / 12
          bead(clock, wood, Math.sin(a) * 0.085, Math.cos(a) * 0.085, 0.012, 0.004)
        }
        rod(clock, walnut, [0, 0, 0.014], [0.052, 0.035, 0.014], 0.006)
        rod(clock, walnut, [0, 0, 0.014], [-0.036, 0.032, 0.014], 0.006)
        bead(clock, gilt, 0, 0, 0.015, 0.012)
      }
      plant(p, s * (side + 0.393), -0.014, back + 0.312, 0.92, s > 0 ? 0xd2775b : 0x5f9796)
    }
    // 金属挂饰随取景角度偏移，中央留出帽子和耳朵的轮廓。
    const string = group(p, 0, 0.986, back + 0.038)
    cord(string, honey, 0.005, [[-0.94, 0.11, 0], [0, -0.035, 0.007], [0.94, 0.11, 0]])
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.213
      const drop = 0.056 + (i % 2 ? 0.038 : 0.008)
      const y = -0.035 + x * x * 0.166
      rod(string, honey, [x, y, 0.009], [x, y - drop, 0.009], 0.003)
      star(string, i % 2 ? 0xe89065 : gilt, x, y - drop, 0.009, 0.029)
    }
  })
  finish(scene, room)
  contactShadows(scene, [
    ...sides.map(s => [s * side, -0.011, back + 0.29, 0.31, 0.262]),
    ...(tank ? [[0, -0.01, 0, 0.892, 0.479], [0, -0.008, 0, 0.675, 0.34]] : []),
  ])
  if (tank) return
  const holiday = model(scene, null, 0, 0, 0, (p) => {
    for (const s of sides) {
      for (let i = 0; i < 11; ++i) {
        const x = s * (0.062 + i * 0.062)
        const y = 0.953 - 0.072 * Math.sin(i * 0.35)
        oval(p, i % 2 ? 0x328875 : 0x1b725d, x, y, back + 0.214, 0.056, 0.024, 0.045).rotation.z = 0.39 * s
        if (i % 3 !== 1) bead(p, i % 2 ? gilt : 0xec434b, x, y, back + 0.258, 0.021)
      }
      const gift = group(p, s * 0.744, 0.084, -0.008, -s * 0.24)
      board(gift, s < 0 ? 0xba283c : 0x387c71, 0, 0, 0, 0.173, 0.182, 0.178, 0.01)
      board(gift, gilt, 0, 0, 0, 0.04, 0.188, 0.184, 0.004)
      board(gift, gilt, 0, 0.022, 0, 0.182, 0.026, 0.184, 0.004)
      for (const k of sides) oval(gift, 0xe34948, k * 0.035, 0.109, 0, 0.036, 0.022, 0.03).rotation.z = k * 0.42
    }
  })
  holiday.visible = false
  return holiday
}
