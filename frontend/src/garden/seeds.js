export const seeds = {
  daisy: { name: '小雏菊', seconds: 180, reward: 5, xp: 1 },
  tulip: { name: '郁金香', seconds: 600, reward: 10, xp: 2 },
  sunflower: { name: '向日葵', seconds: 1800, reward: 18, xp: 4 },
}

export function remaining(seconds) {
  if (seconds < 60) return seconds + ' 秒'
  return Math.ceil(seconds / 60) + ' 分钟'
}
