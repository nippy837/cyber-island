import { computed, ref } from 'vue'

// 草稿只在当前标签页内保存。本人和收信人共同确定唯一的草稿，换号时不会带出另一账号的文字。
const pending = new Map()

export function useLetter(sender, recipient) {
  const key = 'island-letter:' + JSON.stringify([sender, recipient])
  const text = ref(pending.get(key) || '')
  try {
    text.value = sessionStorage.getItem(key) ?? text.value
  } catch {
    // 浏览器禁用存储时，关掉面板再打开仍可从内存恢复。
  }
  return computed({
    get: () => text.value,
    set(value) {
      text.value = value
      if (value) pending.set(key, value)
      else pending.delete(key)
      try {
        if (value) sessionStorage.setItem(key, value)
        else sessionStorage.removeItem(key)
      } catch {
        // 保留当前页面内的文字，不因存储空间不足而打断输入。
      }
    },
  })
}
