// 纪念树的面板与 3D 场景共用生长阶段。
export function treeStage(days, target) {
  if (days >= target) return 'grown'
  if (days >= Math.min(30, Math.ceil(target * 0.3))) return 'bloom'
  if (days >= Math.min(7, Math.ceil(target * 0.15))) return 'leaf'
  return 'seed'
}

export const treeLabel = {
  grown: '这棵树长大啦',
  bloom: '小树开花了',
  leaf: '新叶长出来了',
  seed: '小树正在发芽',
}

export const isMemorial = (id) => /^memory[1-9][0-9]{0,17}$/.test(id)
