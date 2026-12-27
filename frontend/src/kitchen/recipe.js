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
  ['tomato', '小番茄', '蔬菜', '菜园采收 · 阳光番茄汤、蔬菜汤'],
  ['pumpkin', '南瓜', '蔬菜', '菜园采收 · 奶香南瓜浓汤、蔬菜汤'],
  ['vegetable', '时蔬', '蔬菜', '以前收获的蔬菜 · 小屋蔬菜汤'],
  ['apple', '苹果', '水果', '果树采摘 · 在海景长椅或餐桌享用'],
]
export const groups = [...new Set(items.map((item) => item[2]))]

export const vegetable = (recipe = 'carrotSoup') => recipe.replace(/Soup$/, '')
export const ingredientName = (recipe) => items.find(([id]) => id === vegetable(recipe))?.[1]
export function recipeOf(island, key) {
  const rule = island?.rules?.recipes?.[key]
  if (rule) return rule
  // 老存档离线时仅显示已有名称，售价和奖励均以在线规则为准。
  if (key === 'tomatoSoup' || key === 'pumpkinSoup')
    return {
      name: key === 'tomatoSoup' ? '阳光番茄汤' : '奶香南瓜浓汤',
      method: '炖煮',
      seconds: '—',
      bond: '—',
    }
  return { name: '暖心胡萝卜汤', seconds: 32, bond: 3, method: '炖煮' }
}

// 接手和计时奖励只改变剩余时间，已走过的演出不会倒放。
export function jobProgress(job, now) {
  const at = job.work?.at ?? job.startedAt
  const start = job.work?.progress ?? 0
  const elapsed = Math.max(0, now - at)
  return Math.min(1, start + ((1 - start) * elapsed) / Math.max(1, job.readyAt - at))
}

const tasks = [
  [3, 7, 'wash', '搓洗'],
  [7, 12, 'cut', '切菜'],
  [12, 15, 'pour', '下锅'],
  [15, 23, 'stir', '搅拌'],
  [26, 28.5, 'ladle', '盛汤'],
  [28.5, 30.5, 'garnish', '摆盘'],
]
export const actionAt = (t) => tasks.find(([start, end]) => start <= t && t < end)

export function cooking(job, shift, now) {
  if (!job) return {}
  const at = shift?.pausedAt || now
  const progress = jobProgress(job, at)
  const [start, label] = stepAt(progress * duration)
  const step =
    start === 3
      ? '洗' + ingredientName(job.recipe)
      : start === 7 && job.recipe !== 'carrotSoup'
        ? '切小块'
        : label
  const left = Math.max(0, Math.ceil((job.readyAt - at) / 1000))
  const task = !shift?.pausedAt && actionAt(progress * duration)
  if (!task) return { left, step, progress }
  const [, , help, prompt] = task
  return {
    left,
    step: help === 'ladle' ? '舀起热汤' : step,
    progress,
    help,
    prompt,
    helped: job.work?.helped?.includes(help),
    heated: job.work?.helped?.includes('heat'),
  }
}
