import * as T from 'three'
import { group, batch, place } from './shapes.js'
import { board } from './miniature.js'
import { rod } from './lifeShapes.js'

// 字样只印在木牌正反两面，牌架随餐车编辑并保持独立的点击目标。
function lettering(label, colour) {
  if (typeof document === 'undefined') return new T.MeshBasicMaterial({ color: colour })
  const paper = document.createElement('canvas')
  paper.width = 384
  paper.height = 216
  const c = paper.getContext('2d')
  c.fillStyle = colour
  c.fillRect(0, 0, 384, 216)
  c.strokeStyle = '#ffe4ac'
  c.lineWidth = 5
  c.strokeRect(10, 10, 364, 196)
  c.fillStyle = '#fff4dc'
  c.textAlign = 'center'
  c.font = 'bold 94px sans-serif'
  c.fillText(label, 192, 143)
  const map = new T.CanvasTexture(paper)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map })
}
export function createServiceSign(cart) {
  const stand = group(cart, 0.745, 0, 0.406, 0.22)
  stand.userData.part = 'serviceSign'
  const base = new T.Group(),
    trim = new T.Group()
  for (const s of [-1, 1]) {
    rod(base, 0xb26130, [s * 0.248, 0.01, 0], [s * 0.248, 0.57, 0], 0.031)
    board(base, 0x70351d, s * 0.248, 0.038, 0, 0.093, 0.057, 0.235, 0.02)
    board(trim, 0xffbe54, s * 0.219, 0, 0, 0.076, 0.043, 0.042)
  }
  stand.add(batch(base))
  board(trim, 0xefaa55, 0, 0, 0, 0.45, 0.288, 0.072, 0.02)
  const pivot = place(stand, batch(trim), 0, 0.365, 0)
  const decal = new T.PlaneGeometry(0.402, 0.238)
  place(pivot, new T.Mesh(decal, lettering('休息中', '#813f2a')), 0, 0, 0.037)
  place(pivot, new T.Mesh(decal, lettering('营业中', '#19604c')), 0, 0, -0.037).rotation.x = Math.PI
  let from = 0,
    goal = 0,
    start = 0,
    current = 0
  return (time, open, still) => {
    const next = Number(!!open)
    if (next !== goal) {
      from = current
      goal = next
      start = time
    }
    const t = still ? 1 : Math.min(1, Math.max(0, time - start) / 0.72)
    current = from + (goal - from) * (1 + (t - 1) ** 3 * 1.79 + (t - 1) ** 2 * 0.79)
    pivot.rotation.x = -0.16 + Math.PI * current
    return Math.max(0, Math.min(1, current))
  }
}
