import { items } from '../decor/furnishings.js'

const visits = {
  VISIT: '乘船来看你，路上还有一串脚印。',
  LETTER: '留下了一封信，打开小岛日记就能读到。',
  WATER: '帮忙浇了花，花儿会早点开。',
  FEED: '喂了小猫一点面包屑，碗里还剩几粒。',
  FLOWER: '送了一朵花，已经插进门前的花瓶。',
  SHELL: '带来一枚贝壳，包裹留在码头。',
  FISH: '送来的小鱼已经在鱼篓里啦。',
}

const activities = {
  study: '读过的那几页，我用爪子替你压好了。',
  sport: '运动的时候，我也追着尾巴跑了好几圈。',
  work: '忙完工作后，别忘了跟我一起晒晒太阳。',
  sleep: '早早睡下的时候，我在旁边守着你。',
  water: '喝水的时候，我也舔了两口清凉的水。',
  code: '敲键盘的声音，听起来像小雨落在屋檐上。',
  goal: '完成的小事，我还记得。今天也慢慢来吧。',
}

export function traceLine(trace, today) {
  return trace.visitor + (trace.date === today ? ' 今天' : ' 昨天') + visits[trace.type]
}

// 只使用岛主本人的可核实事件，没有记录时不凭空编造来访或打卡。
export function catMemories(island) {
  const { life, today } = island
  const texts = []
  const activity = life.rememberedActivity
  if (activity && activities[activity.category]) {
    const date = new Date(activity.at + 8 * 3600000).toISOString().slice(0, 10)
    const days = (Date.parse(today) - Date.parse(date)) / 86400000
    const when = days === 0 ? '今天' : days === 1 ? '昨天' : '上回'
    texts.push(when + '你' + activities[activity.category])
  }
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
