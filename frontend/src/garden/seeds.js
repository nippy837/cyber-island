export function remaining(seconds) {
  if (seconds < 60) return seconds + ' 秒'
  return Math.ceil(seconds / 60) + ' 分钟'
}
