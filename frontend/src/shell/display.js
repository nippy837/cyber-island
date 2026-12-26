import { ref } from 'vue'

// 设备偏好不随账号同步，同一岛屿在手机与电脑上可以用不同的分辨率。
export const qualities = { auto: '自动', soft: '省电', fine: '精细' }
const key = 'island-graphics'
export const displayMode = ref('auto')
try {
  const mode = localStorage.getItem(key)
  if (Object.hasOwn(qualities, mode)) displayMode.value = mode
} catch {
  // 受限存储下保留本次页面选择。
}
export function setDisplayMode(mode) {
  if (!Object.hasOwn(qualities, mode)) return
  displayMode.value = mode
  try {
    localStorage.setItem(key, mode)
  } catch {
    // 仍在本页生效。
  }
}
