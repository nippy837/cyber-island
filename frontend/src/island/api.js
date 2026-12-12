const base = '/api/island'

// 游客标识仅用于展示和认领本机已有进度。账号身份仍以服务端会话为准。
export async function exchange(method, body, context, username) {
  const headers = {}
  if (!username || method === 'logout') {
    const guest = localStorage.getItem('island-id')
    if (guest) headers['X-Island-Id'] = guest
  }
  const options = { headers, cache: 'no-store', signal: AbortSignal.timeout(12000) }
  if (method) {
    headers['Content-Type'] = 'application/json'
    headers['X-Island-Context'] = context
    options.method = 'POST'
    options.body = JSON.stringify(body)
  }
  const response = await fetch(base + (method ? '/' + method : ''), options)
  return { response, payload: await response.json() }
}

// 私人列表不占用主岛写入锁。请求中换号、关闭页面或服务端会话失效，都不能展示旧数据。
export function createReader(getContext, refresh) {
  return async function readPage(path, params = {}, signal) {
    const context = getContext()
    if (!context || context === 'guest') throw new Error('登录后查看')
    const query = new URLSearchParams(params).toString()
    const timeout = AbortSignal.timeout(10000)
    const response = await fetch(base + '/' + path + (query ? '?' + query : ''), {
      cache: 'no-store',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: { 'X-Island-Context': context },
    })
    const data = await response.json()
    signal?.throwIfAborted()
    if (context !== getContext()) throw new DOMException('账号已切换', 'AbortError')
    const received = response.headers.get('X-Island-Context')
    if (response.status === 401 || response.status === 409 || (received && received !== context)) {
      refresh()
      throw new Error('账号状态已变化')
    }
    if (!response.ok) throw new Error(data.message || '暂时无法读取')
    return data
  }
}
