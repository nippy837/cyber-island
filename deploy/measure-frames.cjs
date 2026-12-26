// 浏览器真实 WebGL 2 画布采样。只访问本机，使用游客只读视图，不注册账号。
// 每个 render pass 都可能清屏，因此只统计默认帧缓冲的颜色清除，排除阴影和离屏景深。
// 这是浏览器提交场景的间隔，不代表 GPU 耗时或屏幕物理刷新率。
const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const args = process.argv.slice(2)
const allowed = ['--isolated', '--webkit', '--phone', '--fine', '--soft', '--cpu4']
assert(args.includes('--isolated') && args.every((k) => allowed.includes(k)), '只可在本地测试实例运行')
const phone = args.includes('--phone')
const useWebKit = args.includes('--webkit')
const cpu = args.includes('--cpu4') ? 4 : 1
const mode = args.includes('--soft') ? 'soft' : args.includes('--fine') ? 'fine' : 'auto'
assert(!(args.includes('--fine') && args.includes('--soft')))
assert(cpu === 1 || !useWebKit, 'CPU 降速仅限 Chromium')
const viewport = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }
function instrument(mode) {
  localStorage.setItem('island-graphics', mode)
  const C = WebGL2RenderingContext.prototype
  const offscreen = new WeakMap()
  const frames = new Map()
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
    for (const samples of frames.values()) samples.length = 0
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
    return { gpu, dpr: devicePixelRatio, ms: Math.round(ms), canvases }
  }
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
    if (cpu !== 1) {
      const dev = await page.context().newCDPSession(page)
      await dev.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    }
    await page.addInitScript(instrument, mode)
    await page.goto('http://127.0.0.1:8080/')
    await page.locator('main > canvas.loaded').waitFor({ timeout: 25000 })
    const go = (name, root = page) => root.getByRole('button', { name, exact: true }).click()
    const focus = async (label) => {
      await go('拉近看看')
      await go(label, page.locator('dialog[open]'))
    }
    const sample = async (key, ms = 8000, settle = 2090) => {
      await page.waitForTimeout(settle)
      await page.evaluate(() => window.beginSceneSample())
      await page.waitForTimeout(ms)
      const { gpu, dpr, ...stage } = await page.evaluate(() => window.finishSceneSample())
      result.gpu = gpu
      result.dpr = dpr
      result.stages[key] = stage
      const main = stage.canvases.find((c) => c.canvas === (key.startsWith('studio') ? 'wardrobe' : 'scene'))
      assert(main && (key === 'studioIdle' || main.count > 2), '缺少画布或渲染已停止 ' + key)
      console.error(key, main.resolution.join('×'), main.fps, 'fps', main.p95, 'ms p95')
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
