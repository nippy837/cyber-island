// 浏览器真实 WebGL 2 画布采样。只访问本机。仅 --unlocked 会注册全解锁的临时账号。
// 每个 render pass 都可能清屏，因此只统计默认帧缓冲的颜色清除，排除阴影和离屏景深。
// 这是浏览器提交场景的间隔，不代表 GPU 耗时或屏幕物理刷新率。
const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const args = process.argv.slice(2)
const allowed = [
  '--isolated',
  '--webkit',
  '--phone',
  '--fine',
  '--soft',
  '--cpu4',
  '--world',
  '--unlocked',
  '--kitchen',
  '--gpu',
  '--repeat',
  '--baseline',
]
assert(args.includes('--isolated') && args.every((k) => allowed.includes(k)), '只可在本地测试实例运行')
const world = args.includes('--world')
const unlocked = args.includes('--unlocked')
assert(!unlocked || (world && !args.includes('--kitchen')), '全解锁配合 --world 运行')
const repeat = args.includes('--repeat')
const rounds = Number(process.env.ISLAND_ROUNDS ?? 12)
if (repeat)
  assert(Number.isInteger(rounds) && rounds > 0 && rounds <= 120, 'ISLAND_ROUNDS 取 1 到 120 的整数')
const baseline = args.includes('--baseline')
const phone = args.includes('--phone')
const useWebKit = args.includes('--webkit')
const cpu = args.includes('--cpu4') ? 4 : 1
const mode = args.includes('--soft') ? 'soft' : args.includes('--fine') ? 'fine' : 'auto'
assert(!(args.includes('--fine') && args.includes('--soft')))
assert(cpu === 1 || !useWebKit, 'CPU 降速仅限 Chromium')
const viewport = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }
function instrument({ mode, gpuTime }) {
  localStorage.setItem('island-graphics', mode)
  const C = WebGL2RenderingContext.prototype
  // 可选的独立 GPU 计时。一个 RAF 内从主画布第一次清屏（含离屏目标）测到提交结束。
  // 只提取异步就绪的查询，不阻塞等结果。驱动复位或计时不连续时丢弃未读样本。
  let timer,
    clock,
    collecting = false
  const pending = [],
    samples = []
  if (gpuTime) {
    const raf = window.requestAnimationFrame.bind(window)
    const clear = C.clear
    let drawing = false,
      query
    const drain = () => {
      if (!timer || !pending.length) return
      const gl = clock
      const invalid = gl.getParameter(timer.GPU_DISJOINT_EXT)
      while (pending.length && (invalid || gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE))) {
        const token = pending.shift()
        if (!invalid) samples.push(gl.getQueryParameter(token, gl.QUERY_RESULT) / 1e6)
        gl.deleteQuery(token)
      }
    }
    C.clear = function () {
      if (collecting && drawing && !query && this.canvas.parentElement?.tagName === 'MAIN') {
        if (clock !== this) {
          clock = this
          timer = this.getExtension('EXT_disjoint_timer_query_webgl2')
        }
        if (timer) {
          drain()
          if (pending.length < 12) {
            query = this.createQuery()
            this.beginQuery(timer.TIME_ELAPSED_EXT, query)
          }
        }
      }
      return clear.apply(this, arguments)
    }
    window.requestAnimationFrame = (callback) =>
      raf((timestamp) => {
        drawing = true
        try {
          return callback(timestamp)
        } finally {
          if (query) {
            clock.endQuery(timer.TIME_ELAPSED_EXT)
            pending.push(query)
            query = null
          }
          drawing = false
        }
      })
    window.measuredTime = () => {
      collecting = false
      drain()
      for (const token of pending) clock.deleteQuery(token)
      pending.length = 0
      samples.sort((a, b) => a - b)
      const value = (p) => (samples.length ? +samples[Math.ceil(samples.length * p) - 1].toFixed(3) : null)
      return { samples: samples.length, p50ms: value(0.5), p95ms: value(0.95) }
    }
  }
  const offscreen = new WeakMap()
  const frames = new Map()
  const resources = new Map()
  let calls = 0,
    triangles = 0
  // 按实际 WebGL 调用计数，包括离屏 pass 和实例展开。不读取像素或同步 GPU。
  for (const method of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced']) {
    const draw = C[method]
    const indexed = method.startsWith('drawElements')
    const instanced = method.endsWith('Instanced')
    C[method] = function (mode, first, count) {
      calls++
      if (mode === this.TRIANGLES)
        triangles += ((indexed ? first : count) / 3) * (instanced ? arguments[arguments.length - 1] : 1)
      return draw.apply(this, arguments)
    }
  }
  for (const type of ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer', 'Program', 'VertexArray']) {
    const live = new WeakSet()
    resources.set(type, 0)
    const make = C['create' + type],
      free = C['delete' + type]
    C['create' + type] = function () {
      const obj = make.apply(this, arguments)
      if (obj) {
        live.add(obj)
        resources.set(type, resources.get(type) + 1)
      }
      return obj
    }
    C['delete' + type] = function (obj) {
      if (live.delete(obj)) resources.set(type, resources.get(type) - 1)
      return free.apply(this, arguments)
    }
  }
  window.liveObjects = () => Object.fromEntries(resources)
  let gpu = '',
    start = 0
  const originalBind = C.bindFramebuffer
  C.bindFramebuffer = function (target, frame) {
    if (target !== this.READ_FRAMEBUFFER) offscreen.set(this, !!frame)
    return originalBind.apply(this, arguments)
  }
  const clear = C.clear
  C.clear = function (mask) {
    if (!offscreen.get(this) && mask & this.COLOR_BUFFER_BIT) {
      if (!frames.has(this.canvas)) {
        const ext = this.getExtension('WEBGL_debug_renderer_info')
        gpu = ext ? this.getParameter(ext.UNMASKED_RENDERER_WEBGL) : this.getParameter(this.RENDERER)
        frames.set(this.canvas, [])
      }
      frames.get(this.canvas).push(performance.now())
    }
    return clear.apply(this, arguments)
  }
  window.beginSceneSample = () => {
    samples.length = 0
    collecting = true
    for (const samples of frames.values()) samples.length = 0
    calls = triangles = 0
    start = performance.now()
  }
  window.finishSceneSample = () => {
    const ms = performance.now() - start
    const canvases = []
    for (const [canvas, samples] of frames) {
      if (!canvas.isConnected) continue
      const gaps = samples
        .slice(1)
        .map((t, i) => t - samples[i])
        .sort((a, b) => a - b)
      const q = (p) => (gaps.length ? +gaps[Math.ceil(gaps.length * p) - 1].toFixed(1) : null)
      canvases.push({
        canvas: canvas.closest('.studio') ? 'wardrobe' : 'scene',
        resolution: [canvas.width, canvas.height],
        count: samples.length,
        fps: +((samples.length * 1000) / ms).toFixed(1),
        p50: q(0.5),
        p95: q(0.95),
        p99: q(0.99),
        over35: gaps.filter((v) => v > 35).length,
      })
    }
    const n = canvases.reduce((sum, c) => sum + c.count, 0)
    return {
      gpu,
      dpr: devicePixelRatio,
      ms: Math.round(ms),
      canvases,
      live: window.liveObjects(),
      gpuTime: window.measuredTime?.(),
      drawsPerFrame: n ? +(calls / n).toFixed(1) : null,
      trianglesPerFrame: n ? Math.round(triangles / n) : null,
    }
  }
}

// 仅在验收页面使用 Three 自带的观察事件，不给游戏添加调试接口。
function watchScene() {
  window.__THREE_DEVTOOLS__ = new EventTarget()
  window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: renderer }) => {
    if (!renderer.isWebGLRenderer) return
    const render = renderer.render
    let current
    window.sceneCounts = () => {
      let meshes = 0,
        visibleMeshes = 0
      current.traverse((o) => {
        if (o.isMesh) meshes++
      })
      current.traverseVisible((o) => {
        if (o.isMesh) visibleMeshes++
      })
      return { meshes, visibleMeshes, geometries: renderer.info.memory.geometries }
    }
    renderer.render = function (scene, camera) {
      if (scene.isScene && this.domElement.parentElement?.tagName === 'MAIN') current = scene
      return render.apply(this, arguments)
    }
  })
}

async function measure(browser) {
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: phone ? 3 : 2,
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: 'no-preference',
    timezoneId: 'Asia/Shanghai',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 200))
  })
  const result = {
    browser: browser.browserType().name(),
    version: browser.version(),
    mode,
    viewport,
    cpu,
    stages: {},
  }
  try {
    const dev = useWebKit ? null : await page.context().newCDPSession(page)
    if (cpu !== 1) {
      await dev.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    }
    await page.addInitScript(instrument, { mode, gpuTime: args.includes('--gpu') })
    const url = baseline ? 'http://127.0.0.1:18089/' : 'http://127.0.0.1:8080/'
    if (unlocked) {
      const { execFileSync } = require('node:child_process')
      const fixture = require('node:path').join(__dirname, 'verify-coast.py')
      const params = ['-B', fixture, '--isolated', ...(baseline ? ['--baseline'] : [])]
      const data = JSON.parse(execFileSync('python3', params, { encoding: 'utf8' }))
      const login = await page.request.post(url + 'api/island/login', {
        headers: { 'X-Island-Context': 'guest' },
        data,
        maxRedirects: 0,
      })
      assert(login.ok(), '全解锁账号登录失败')
      await page.addInitScript(watchScene)
    }
    await page.goto(url)
    await page.locator('main > canvas.loaded').waitFor({ timeout: 25000 })
    const go = (name, root = page) => root.getByRole('button', { name, exact: true }).click()
    const focus = async (label) => {
      await go('拉近看看')
      await go(label, page.locator('dialog[open]'))
    }
    const sample = async (key, ms = 8000, settle = 2090) => {
      await page.waitForTimeout(settle)
      if (unlocked && dev) {
        await dev.send('HeapProfiler.collectGarbage')
        await page.waitForTimeout(220)
      }
      await page.evaluate(() => window.beginSceneSample())
      await page.waitForTimeout(ms)
      const { gpu, dpr, ...stage } = await page.evaluate(() => window.finishSceneSample())
      result.gpu = gpu
      result.dpr = dpr
      if (unlocked) Object.assign(stage, await page.evaluate(() => window.sceneCounts()))
      if (dev) {
        if (unlocked) await dev.send('HeapProfiler.collectGarbage')
        const { usedSize, totalSize } = await dev.send('Runtime.getHeapUsage')
        stage.heapMiB = +(usedSize / 1048576).toFixed(1)
        stage.reservedMiB = +(totalSize / 1048576).toFixed(1)
      }
      result.stages[key] = stage
      const main = stage.canvases.find((c) => c.canvas === (key.startsWith('studio') ? 'wardrobe' : 'scene'))
      assert(main && (key === 'studioIdle' || main.count > 2), '缺少画布或渲染已停止 ' + key)
      console.error(key, main.resolution.join('×'), main.fps, 'fps', main.p95, 'ms p95')
    }
    if (args.includes('--kitchen')) {
      const panel = page.locator('dialog[open]')
      await go('种植')
      await go('种下胡萝卜', panel)
      await page.waitForTimeout(9300)
      await go('种植')
      await go('收获', panel)
      const enter = async () => {
        await focus('餐车厨房')
        await page.getByRole('button', { name: '离开餐车' }).waitFor()
      }
      await enter()
      await sample('kitchen', 3200, 1000)
      await go('开始制作')
      await sample('prep', 5200, 3000)
      await sample('stir', 5100, 8200)
      await page.getByRole('button', { name: '享用或带回家' }).waitFor({ timeout: 18000 })
      if (repeat) {
        const measureRoom = async (round) => {
          await page.waitForTimeout(720)
          if (dev) await dev.send('HeapProfiler.collectGarbage')
          await sample('entry' + round, 1700, 180)
        }
        await measureRoom(0)
        for (let i = 1; i <= rounds; i++) {
          await go('离开餐车')
          await page.waitForTimeout(560)
          await enter()
          if (i % 6 === 0 || i === rounds) await measureRoom(i)
        }
        await go('离开餐车')
        await page.waitForTimeout(31500)
        if (dev) await dev.send('HeapProfiler.collectGarbage')
        await sample('retired', 2200, 240)
      }
      assert.deepEqual(errors, [])
      console.log(JSON.stringify(result, null, 2))
      return
    }
    if (world || baseline || repeat) {
      await go('拉近看看')
      await page.getByRole('button', { name: '关闭', exact: true }).last().click()
      const weather = page.locator('button.weather')
      await weather.click()
      await go('午后', page.locator('dialog[open]'))
      if (unlocked && !repeat) {
        for (const [key, title] of [
          ['world', '群岛全景'],
          ['home', '家园主岛'],
          ['food', '美食岛'],
        ]) {
          await focus(title)
          await sample(key, 6000, 1850)
        }
        assert.deepEqual(errors, [])
        console.log(JSON.stringify(result, null, 2))
        return
      }
      if (!repeat) await sample('home', 5600)
      if (baseline && !unlocked) {
        assert.deepEqual(errors, [])
        console.log(JSON.stringify(result, null, 2))
        return
      }
      for (const [key, title] of [
        ['world', '群岛全景'],
        ['food', '美食岛'],
        ['bridge', '木桥'],
        ['cat', '跟着小猫'],
      ]) {
        await focus(title)
        if (!repeat) await sample(key, 5500, 1450)
        else await page.waitForTimeout(1060)
      }
      if (repeat) {
        const checkpoint = async (round) => {
          await focus('群岛全景')
          await page.waitForTimeout(8300)
          if (dev) await dev.send('HeapProfiler.collectGarbage')
          await sample('round' + round, 1800, 200)
        }
        await checkpoint(0)
        for (let i = 1; i <= rounds; i++) {
          for (const place of ['美食岛', '木桥', '家园主岛', '跟着小猫']) {
            await focus(place)
            await page.waitForTimeout(800)
          }
          if (i % 6 === 0 || i === rounds) await checkpoint(i)
        }
      }
      assert.deepEqual(errors, [])
      console.log(JSON.stringify(result, null, 2))
      return
    }
    await sample('island')
    await focus('跟着小猫')
    await sample('follow')
    await go('小屋')
    await sample('room')
    await focus('小猫')
    await sample('cat')
    await go('换装')
    await page.locator('.studio canvas.loaded').waitFor()
    await go('蓬松团子')
    await go('放大预览')
    await sample('studio', 4800, 1000)
    await sample('studioIdle', 2200, 3200)
    assert.deepEqual(errors, [])
    console.log(JSON.stringify(result, null, 2))
  } finally {
    await page.close()
  }
}
;(async () => {
  const browser = useWebKit
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server', '--mute-audio'] })
  try {
    await measure(browser)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
