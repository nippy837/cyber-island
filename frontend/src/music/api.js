// 曲目版本只标识文件，权限始终取自本次登录。音频也必须带身份头，不能直接公开地址。
export function createMusicApi(getContext, refresh) {
  return async function musicApi(signal, { method = 'GET', path = '', body } = {}) {
    const context = getContext()
    if (!context || context === 'guest') throw new Error('请先登录小岛')
    const headers = { 'X-Island-Context': context }
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(body)
    }
    const response = await fetch('/api/island/music' + path, {
      method,
      body,
      headers,
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(path ? 120000 : 12000)]),
    })
    const audio = response.ok && path.startsWith('/content?')
    const data = audio ? await response.blob() : await response.json().catch(() => null)
    signal.throwIfAborted()
    if (context !== getContext()) throw new DOMException('账号已切换', 'AbortError')
    if (response.status === 401 || response.status === 409) refresh()
    if (!response.ok || !data || response.headers.get('X-Island-Context') !== context) {
      const message = response.status === 413 ? '音乐不能超过 12 MB' : data?.message
      throw Object.assign(new Error(message || '暂时无法读取音乐'), { status: response.status })
    }
    return data
  }
}
