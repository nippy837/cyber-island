import { ref, onUnmounted, watch } from 'vue'
export function useFeedback(island, username, own) {
  let timer, bubbleTimer
  const promotion = ref('')
  let promotionTimer
  const toast = ref('')
  const toastLink = ref('')
  const bubble = ref(null)
  function notify(message, link = '') {
    toast.value = message
    toastLink.value = link
    clearTimeout(timer)
    timer = setTimeout(
      () => {
        toast.value = ''
      },
      link ? 6000 : island.value?.farm?.guide && message?.length < 19 ? 1450 : 2300
    )
  }

  // 对白就近出现在被点到的物体旁，不打断连续操作。
  function say(text, point) {
    clearTimeout(bubbleTimer)
    const x = Math.max(124, Math.min(innerWidth - 124, point.x))
    bubble.value = {
      text,
      x,
      y: Math.max(90, Math.min(innerHeight - 96, point.y - 24)),
      offset: Math.max(-64, Math.min(64, point.x - x)),
    }
    bubbleTimer = setTimeout(() => {
      bubble.value = null
    }, 2600)
  }

  // 只为正在经营的同一座岛提示升级，切换账号不播放升级动效。
  watch([island, username], ([next, player], [previous, lastPlayer]) => {
    if (!own.value || !previous || player !== lastPlayer || next.level <= previous.level) return
    promotion.value =
      next.level === next.rules.sailingLevel
        ? '升到 ' + next.level + ' 级，有帆船就能出航啦！'
        : '升到 ' + next.level + ' 级啦！'
    clearTimeout(promotionTimer)
    promotionTimer = setTimeout(() => {
      promotion.value = ''
    }, 2800)
  })

  function clearFeedback() {
    clearTimeout(promotionTimer)
    clearTimeout(timer)
    clearTimeout(bubbleTimer)
    promotion.value = toast.value = ''
    bubble.value = null
  }
  onUnmounted(clearFeedback)
  return { notify, say, promotion, toast, toastLink, bubble, clearFeedback }
}
