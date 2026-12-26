import { items } from '../decor/furnishings.js'

const visits = {
  VISIT: '乘船来看你，路上还有一串脚印。',
  LETTER: '留下了一封信，打开小岛日记就能读到。',
  WATER: '浇过水了，花和菜会早些成熟。',
  FEED: '喂了小猫一点面包屑，碗里还剩几粒。',
  FLOWER: '送了一朵花，已经插进门前的花瓶。',
  SHELL: '带来一枚贝壳，包裹留在码头。',
  FISH: '送来的小鱼已经在鱼篓里啦。',
}

export function traceLine(trace, today) {
  return trace.visitor + (trace.date === today ? ' 今天' : ' 昨天') + visits[trace.type]
}

// 只根据岛主实际经历的来访、穿搭和岛上变化生成对白。
export function catMemories(island) {
  const { life, today } = island
  const texts = []
  for (const trace of island.traces || []) {
    if (!visits[trace.type]) continue
    const line = traceLine(trace, today).replace('喂了小猫', '喂了我')
    texts.push(line)
  }
  const outfit = life.rememberedOutfit
  if (items[outfit]) {
    const name = items[outfit].name
    texts.push(
      island.placed.includes(outfit)
        ? '喜欢你给我挑的' + name + '。就这样一起去看海吧！'
        : '还记得你给我挑的' + name + '吗？下次出门再带上吧。',
    )
  }
  if (life.lastAwayDays)
    texts.push('还记得你出门 ' + life.lastAwayDays + ' 天的那次吗？听见你回来，我连午觉都不睡啦。')
  if (life.environment.includes('fox')) texts.push('松林里住进了一只小狐狸，刚才我和它碰了碰鼻尖。')
  else if (life.environment.includes('bunny')) texts.push('草地上的小兔子是我的新邻居，它的耳朵比我还长。')
  if (life.environment.includes('otter')) texts.push('鱼缸旁边有只抱着贝壳的小水獭，你也见过它吗？')
  return texts
}
