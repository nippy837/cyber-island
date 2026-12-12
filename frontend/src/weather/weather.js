// 小岛共享同一片海域。以校准过的北京时间生成天气，同一时段刷新、拜访或换设备都一致。
const minute = 60_000
const day = 1440 * minute
export const seasons = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' }
export const skies = {
  clear: { name: '晴朗', cloud: 0, wind: 0.05, rain: 0, snow: 0, hint: '海面闪着碎光，留意跃出水面的小鱼。' },
  cloudy: { name: '多云', cloud: 0.36, wind: 0.24, rain: 0, snow: 0, hint: '云影掠过海湾，海风正好吹动风车。' },
  drizzle: {
    name: '小雨',
    cloud: 0.48,
    wind: 0.19,
    rain: 0.2,
    snow: 0,
    hint: '细雨在海面画出小圈，打开声音听听雨。',
  },
  rain: { name: '大雨', cloud: 0.74, wind: 0.58, rain: 0.62, snow: 0, hint: '雨点落得密了，小屋里亮起一盏灯。' },
  storm: { name: '暴雨', cloud: 1, wind: 1, rain: 1, snow: 0, hint: '风卷着雨斜斜地落下，灯塔正在为帆船引路。' },
  snow: {
    name: '雪天',
    cloud: 0.38,
    wind: 0.16,
    rain: 0,
    snow: 1,
    hint: '雪轻轻落在树梢和屋顶上，海湾安静了下来。',
  },
  fog: {
    name: '大雾',
    cloud: 0.86,
    wind: 0.06,
    rain: 0,
    snow: 0,
    hint: '灯塔在雾中闪着光。留意海面上慢慢靠近的船影。',
  },
}

export const wonders = {
  aurora: '极光',
  meteor: '流星雨',
  rainbow: '雨后彩虹',
  doubleRainbow: '双彩虹',
  whale: '鲸鱼过境',
  blue: '荧光海',
  moon: '超级月亮',
}

// 依次为晴、多云、小雨、大雨、暴雨、雪、雾的相对权重。
const weights = {
  spring: [35, 22, 25, 10, 3, 0, 5],
  summer: [41, 15, 10, 19, 12, 0, 3],
  autumn: [44, 24, 15, 7, 2, 0, 8],
  winter: [26, 20, 8, 3, 1, 37, 5],
}

function forecast(date) {
  // 以周一为一季的第一天。独立的日种子让跨天和离线重连无需重放历史。
  const season = Object.keys(seasons)[Math.floor((date + 3) / 7) % 4]
  let seed = Math.imul(date, 0x9e3779b1) >>> 0
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const periods = []
  let previous
  let end = date * day - 480 * minute
  const midnight = end + day
  while (end < midnight) {
    let weather
    do {
      let roll = random() * 100
      weather = Object.keys(skies).find((_, i) => (roll -= weights[season][i]) < 0)
    } while (weather === previous)
    // 给最后一段留满 6 分钟，避免午夜前天气一闪而过。
    end =
      midnight - end <= 12 * minute
        ? midnight
        : Math.min(end + (6 + random() * 12) * minute, midnight - 6 * minute)
    periods.push({ season, weather, end })
    previous = weather
  }
  return periods
}

let lastDate, periods
export function climateAt(timestamp) {
  const date = Math.floor((timestamp + 480 * minute) / day)
  if (date !== lastDate) {
    lastDate = date
    periods = forecast(date)
  }
  return periods.find((period) => timestamp < period.end)
}
