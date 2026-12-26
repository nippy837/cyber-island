export function remaining(seconds) {
  if (seconds < 60) return seconds + ' 秒'
  return Math.ceil(seconds / 60) + ' 分钟'
}

export const seedArt = (kind) =>
  '/art/' + kind + (['carrot', 'tomato', 'pumpkin'].includes(kind) ? '.svg' : '.webp')

export const visibleBeds = (state) => state?.farm?.beds ?? state?.beds ?? []

// 主岛、好友和照片只共享画面。照片没有菜地字段时仍可按旧版本重绘。
export function fieldAt(state, index) {
  return index < state.plots.length ? state.plots[index] : visibleBeds(state)[index - state.plots.length]
}

export function isStarter(island) {
  return !island.farm.harvests && !island.farm.beds.some(Boolean)
}
