// 心跳独立于存档写操作，不会阻塞拾取、抚摸或移动装饰。
export function createHarbor(getContext, refresh) {
  return async function harbor(host, wave = false, leave = false) {
    const identity = getContext()
    if (!identity || identity === 'guest') return
    try {
      const response = await fetch('/api/island/harbor', {
        method: 'POST',
        cache: 'no-store',
        keepalive: leave,
        headers: { 'Content-Type': 'application/json', 'X-Island-Context': identity },
        body: JSON.stringify({ host, wave, leave }),
        signal: AbortSignal.timeout(7000),
      })
      const result = await response.json()
      if (identity !== getContext()) return
      if (response.status === 401 || response.status === 409) return refresh()
      if (response.status === 400 || response.ok) return result
    } catch {
      // 瞬时网络问题由下一次心跳恢复，避免打断正在编辑的内容。
    }
  }
}
