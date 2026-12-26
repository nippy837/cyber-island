// 由门口到海滩，每块踏石的 x、z、底座高度和半径。建模与落脚共用位置。
export const steppingStones = [
  [-0.24, 0.84, 0.622, 0.33],
  [-0.43, 1.33, 0.623, 0.37],
  [-0.44, 1.84, 0.622, 0.34],
  [-0.29, 2.26, 0.62, 0.33],
  [-0.07, 2.64, 0.608, 0.34],
  [0.04, 3.02, 0.523, 0.31],
  [0.12, 3.32, 0.31, 0.33],
]

// 与 pathAndFence 中椭球形的上层石面相同。短小的踏石不需要逐帧对全岛做射线检测。
export function pathHeight(x, z, base = 0.62) {
  if (x < -0.88 || x > 0.55 || z < 0.57 || z > 3.6) return base
  let y = base
  for (const [cx, cz, h, radius] of steppingStones) {
    const u = (x - cx) / (1.18 * radius)
    const v = (z - cz) / (0.8 * radius)
    const d = 1 - u * u - v * v
    if (d > 0) y = Math.max(y, h + 0.022 + 0.054 * Math.sqrt(d))
  }
  return y
}
