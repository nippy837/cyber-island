// 每段动画的秒数取自同一条演出时间轴。镜头稍早跟上下一步，任务长度以服务端为准。
export const steps = [
  [0, '取食材', 'shelf'],
  [3, '洗胡萝卜', 'sink', 0.35],
  [7, '切片', 'board', 0.52],
  [12, '下锅', 'pour', 0.3],
  [15, '慢慢炖', 'stove', 0.2],
  [23, '尝一口', 'stove'],
  [26, '装盘', 'serve', 0.2],
  [30, '出锅啦', 'serve'],
]
export function stepAt(seconds, camera = false) {
  for (let i = steps.length - 1; i > 0; i--) {
    const [start, , , lead = 0] = steps[i]
    if (seconds >= start - (camera ? lead : 0)) return steps[i]
  }
  return steps[0]
}
export const duration = 32

// 食用库存的标识独立于鱼篓、鱼缸及收藏目录。没有来源的分类暂不展示。
export const items = [
  ['carrot', '胡萝卜', '蔬菜', '菜园采收 · 暖心胡萝卜汤、蔬菜汤'],
  ['tomato', '小番茄', '蔬菜', '菜园采收 · 小屋蔬菜汤'],
  ['pumpkin', '南瓜', '蔬菜', '菜园采收 · 小屋蔬菜汤'],
  ['vegetable', '时蔬', '蔬菜', '以前收获的蔬菜 · 小屋蔬菜汤'],
  ['apple', '苹果', '水果', '果树采摘 · 留给以后的甜点'],
]
export const groups = [...new Set(items.map((item) => item[2]))]
