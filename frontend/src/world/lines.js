// 重复碰同一个物件时轮换对白。只显示待办数量，不在岛上展示私人内容。
const lines = {
  letter0: ['瓶中信「今天的海风刚好，替我去码头坐一会儿吧。」'],
  letter1: ['瓶中信「捡到一根鱼竿的话，请替我谢谢那只海鸥。」'],
  letter2: ['瓶中信「我这边也有一座灯塔。今晚一起点灯吧。」'],
  letter3: ['瓶中信「小猫说，晒过太阳的毛巾是全岛最好的床。」'],
  letter4: ['瓶中信「我把今天的好运分了一半，装在这个瓶子里。」'],
  fish: ['刚才那一下，跳得比浪花还高！', '嗨，水下也看得见你。'],
  butterfly: ['这朵花有一点蜂蜜的味道。', '等风小一点，我再飞去下一朵。'],
  firefly: ['嘘，我在给草丛里的小路点灯。', '一闪一闪，认得我吗？'],
  cat: ['喵～ 今天也要记得来看看我。', '我一直在看那颗苹果，它快熟啦。', '嘘，海鸥在偷看我的午饭。'],
  house: ['门口那串小脚印，是谁踩的呀？', '窗台上晒着刚摘的花。'],
  lighthouse: ['我在这里，出海就不会迷路。', '船长说，今晚会有星星。'],
  soil: ['草坪下面，树根在悄悄喝水。'],
  flag: ['往这边看，今天吹的是海风！'],
  beacon: ['一闪一闪，是我在和船长打招呼。'],
  smoke: ['面包要出炉啦！', '闻到了吗？是苹果派。'],
  cloud: ['我借了海风，去隔壁岛转转。', '猜猜我像一只猫，还是一团棉花？'],
  gull: ['借过，我正在送今天的信！', '我去海的另一边看看。'],
  pine: ['听，风在松针间沙沙响。', '等我长高一点，就看得到灯塔顶了。'],
  bush: ['小猫又把铃铛藏进来了。', '叶子底下很凉快，要来坐坐吗？'],
  grass: ['躺下来看看云吧。', '昨晚下过一阵小雨，草尖还有点湿。'],
  wildflower: ['我不住花盆，风把种子送来了。', '早上的露水刚好够我喝。'],
  fence: ['刚刷好白漆，别让猫爪碰到。', '那边的苹果熟了，点一颗试试。'],
  path: ['跟着脚印走，一直走到海边。', '雨停了，小路也被洗干净了。'],
  sand: ['沙子还存着白天的温度。', '浪花退下去，说不定有贝壳。'],
  umbrella: ['太阳很晒，来我这儿乘凉。', '海风再大一点，我就要起飞了！'],
  towel: ['这里有个位子，留给你看海。', '今天的午睡地点就选这里吧。'],
  ball: ['把我扔给小猫，它一定追不上。', '我身上还粘着沙子呢！'],
  starfish: ['我不是天上掉下来的星星。', '退潮了，正好晒晒背。'],
  jetty: ['坐一会儿，让脚尖碰到海水。', '我数过了，今天有五只海鸥路过。'],
  lifebuoy: ['我在码头值班，一圈又一圈。', '水里那个红点是我的浮标朋友。'],
  rock: ['潮起潮落，我就在这里等你。', '有只小螃蟹躲在我后面。'],
  buoy: ['叮咚，今天的浪有点调皮。', '我在这里给小船指路。'],
  sea: ['听见了吗？是浪花在打招呼。', '海面亮晶晶的，像撒了一把金币。'],
  boat: ['柠檬号准备出发，船长请上船！', '帆里装满了风，下一站去哪儿？'],
  tent: ['今晚带条毯子来看星星吧。', '帐篷里有一只打盹的小猫吗？'],
  balloons: ['抓紧绳子，一起去看云。', '最上面那颗红气球想去找太阳。'],
  windmill: ['有风的日子，磨点面粉做苹果派。', '再转一圈，风就吹到你那边啦。'],
}
const taps = new Map()

export function lineFor(part, state, now, dark, climate) {
  if (climate.weather === 'snow') {
    if (part === 'house') return '雪落到屋顶上，屋里刚煮好热可可。'
    if (part === 'pine') return '轻一点，别抖落我帽尖上的雪。'
    if (part === 'cloud') return '飘了大半天，给你带来一场雪。'
  }
  if (['drizzle', 'rain', 'storm'].includes(climate.weather)) {
    if (part === 'umbrella') return '往里靠靠，我帮你挡雨。'
    if (part === 'sea') return '看，雨点在我身上画了好多小圆圈。'
    if (part === 'lighthouse') return '雨再大一点也别怕，我的灯一直在。'
  }
  if (part === 'bush' && climate.season === 'autumn') return '落叶里好像藏着一只小刺猬。'
  if (part === 'mailbox') {
    const count = state?.todos.filter((todo) => !todo.done).length
    return count ? '岛主，还有 ' + count + ' 件待办等着你。' : '给明天的自己留件小事吧，点底栏「待办」。'
  }
  if (part === 'tree0' || part === 'tree1') {
    const start = part === 'tree0' ? 0 : 6
    const times = state?.appleReadyAt.slice(start, start + 6).filter((_, i) => {
      const id = 'apple' + (start + i)
      return !state.life?.layout[id] && !state.life?.hidden?.includes(id)
    }) ?? []
    if (!times.length) return '枝头空了，正好给海鸥留个歇脚的地方。'
    const ready = times.filter((t) => t <= now).length
    if (!ready)
      return '再过 ' + Math.ceil((Math.min(...times) - now) / 1000) + ' 秒，就有红苹果了。'
    return '树上有 ' + ready + ' 颗熟苹果，点红果子摘一颗吧！'
  }
  if (part === 'lighthouse' && dark) return '灯亮了，晚归的船也找得到家。'
  if (part === 'house' && dark) return '给你留了一盏灯，欢迎回家。'
  const choices = lines[part] || ['海风把你的问候带到了。']
  const index = taps.get(part) || 0
  taps.set(part, (index + 1) % choices.length)
  return choices[index]
}
