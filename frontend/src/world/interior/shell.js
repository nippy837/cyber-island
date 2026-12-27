import * as T from 'three'
import { group } from '../shapes.js'
import { model } from '../lifeShapes.js'
import { board } from '../miniature.js'
import { honey, pine, surface, walnut, wood } from './craft.js'
import { finish } from './finish.js'

// 由两堵实墙和连续的地面围合可视区域。主地板保留家具的接触阴影，
// 延伸到镜头脚下的走廊复用同一铺法的净地板，不会重复家具投影。
export function shell(parent, floor, material) {
  const tiles = 7
  material.wrapS = material.wrapT = T.RepeatWrapping
  material.repeat.set(tiles, tiles)
  const floorMesh = surface(parent, material, 0, 0.005, 0, 6.57 * tiles, 4.86 * tiles)
  floorMesh.rotation.x = -Math.PI / 2
  const iron = floor === 3 ? 0x266258 : floor === 2 ? 0x253d57 : pine
  const frame = floor === 3 ? 0x459079 : wood
  const boards = floor === 2 ? [0x314b60, 0x2d425a, 0x375364]
    : floor === 3 ? [0xa0ccae, 0x9dc4ab, 0x99bfa7]
      : [0xe6b176, 0xe3ab74, 0xe8ac6f]
  const surround = finish(parent, model(parent, null, 0, 0, 0, (p) => {
    for (const back of [true, false]) {
      const wall = back ? group(p, 0, 0, -2.572) : group(p, -3.431, 0, 0, Math.PI / 2)
      const end = back ? 3.266 : 2.4
      const start = back ? -3.58 : -2.73
      const sign = back ? 1 : -1
      const width = 16
      const x = (start + width / 2) * sign
      const h = floor === 1 ? 3.15 : floor === 2 ? 2.24 : 2.58
      // 门柱外的相邻墙面，窗顶和山墙上的斜屋顶木条。
      board(wall, walnut, x, 4.45, -0.16, width + 0.03, 9, 0.18)
      for (let i = 0; i < 36; i++) {
        const xx = (start + (i + 0.5) * width / 36) * sign
        board(wall, boards[i % 3], xx, 4.46, -0.044, width / 36 - 0.009, 9, 0.085)
      }
      const length = width + start - end
      const mid = (end + length / 2) * sign
      board(wall, iron, mid, 0.419, 0.038, length, 0.849, 0.065)
      board(wall, walnut, mid, 0.064, 0.084, length, 0.128, 0.071)
      board(wall, honey, mid, 0.859, 0.069, length, 0.074, 0.137)
      board(wall, frame, mid, h, 0.065, length, 0.176, 0.177)
      for (const y of [3.96, 5.72, 7.49]) {
        board(wall, walnut, x, y - 0.061, 0.061, width, 0.193, 0.139)
        board(wall, frame, x, y, 0.104, width, 0.179, 0.158)
      }
      for (let i = 0; i < 5; i++) {
        board(wall, frame, (end + 1.747 * i) * sign, 2.086, 0.089, 0.122, 4.174, 0.145)
      }
    }
  }))
  surround.castShadow = false
}
