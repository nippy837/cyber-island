import { onScopeDispose, ref, shallowRef, toValue, watch } from 'vue'

// 当前面板持有自己的分页数据。换分类、换日期或离开时取消旧请求，避免串页、串号。
export function useRecords(readPage, path, params = {}) {
  const entries = shallowRef([])
  const dates = shallowRef([])
  const pending = ref(false)
  const hasMore = ref(false)
  const error = ref('')
  let active

  function reset() {
    active?.abort()
    pending.value = false
    entries.value = []
    hasMore.value = true
    return more()
  }

  async function more() {
    if (pending.value || !hasMore.value) return
    const controller = new AbortController()
    active = controller
    pending.value = true
    error.value = ''
    const query = { ...toValue(params) }
    const last = entries.value.at(-1)
    if (last) {
      query.beforeId = last.id
      if (last.at != null) query.beforeAt = last.at
    }

    try {
      const data = await readPage(path, query, controller.signal)
      if (controller.signal.aborted) return
      if (!Array.isArray(data.entries)) throw new Error()
      entries.value = entries.value.concat(data.entries)
      hasMore.value = data.hasMore && data.entries.length > 0
      // 切换日期时保留上一次的打卡标记，避免日历闪烁。
      if (data.dates) dates.value = data.dates
    } catch {
      if (!controller.signal.aborted) error.value = '暂时没能读到记录'
    } finally {
      if (active === controller) pending.value = false
    }
  }

  watch(() => toValue(params), reset, { immediate: true })
  onScopeDispose(() => active?.abort())

  return { entries, dates, pending, hasMore, error, more, reset }
}
