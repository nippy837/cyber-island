// 只在连接独立测试库的本机应用中运行，Playwright 可由外部验证环境提供。
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const path = require('node:path')
const base = 'http://127.0.0.1:8080'
assert(process.argv[2] === '--isolated', '请使用独立测试实例及 --isolated 参数')

async function check(browser, width, height, dark) {
  const mobile = width < 620
  const p = await browser.newPage({
    viewport: { width, height },
    timezoneId: 'Asia/Shanghai',
    colorScheme: dark ? 'dark' : 'light',
    isMobile: mobile,
    hasTouch: mobile,
  })
  const errors = []
  p.setDefaultTimeout(8500)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 140))
  })
  const button = (name) => p.getByRole('button', { name, exact: typeof name === 'string' })
  const go = (name) => button(name).click()
  const snap = async (name) => {
    if (process.env.ISLAND_PREVIEW)
      await p.screenshot({ path: path.join(process.env.ISLAND_PREVIEW, width + '-' + name + '.png') })
  }
  await p.addInitScript(() => {
    window.islandFrames = new Set()
    const gl = WebGL2RenderingContext.prototype
    const clear = gl.clear
    gl.clear = function (mask) {
      if (this.canvas.parentElement?.tagName === 'MAIN' && mask & 0x4000)
        window.islandFrames.add(document.timeline.currentTime)
      return clear.call(this, mask)
    }
  })
  try {
    const signup = await p.request.post(base + '/api/island/register', {
      headers: { 'X-Island-Context': 'guest' },
      data: {
        username: 'mvp_' + crypto.randomBytes(7).toString('hex'),
        password: crypto.randomBytes(16).toString('hex'),
      },
    })
    assert(signup.ok())
    await p.goto(base)
    await p.locator('main > canvas.loaded').waitFor()
    const dock = p.getByRole('navigation', { name: '小岛活动' })
    await dock.waitFor()
    const labels = await dock.getByRole('button').allInnerTexts()
    assert.deepEqual(labels.map((label) => label.trim()), ['生活', '种植', '商店', '背包', '好友'])
    assert(await dock.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    await snap('island')
    await go('商店')
    await p.waitForTimeout(420)
    const title = p.locator('dialog[open] .title')
    const start = await title.boundingBox()
    const x = start.x + 100,
      y = start.y + 40
    if (mobile) {
      const cdp = await p.context().newCDPSession(p)
      const touch = (type, top) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: top ? [{ x, y: top, id: 1 }] : [],
        })
      await touch('touchStart', y)
      for (let i = 1; i <= 8; i++) await touch('touchMove', y + ((height - 34 - y) * i) / 8)
      await touch('touchEnd')
    } else {
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(width - 40, y, { steps: 10 })
      await p.mouse.up()
    }
    const end = await title.boundingBox()
    assert(mobile ? end.y > start.y + 100 : end.x > start.x + 100, JSON.stringify({ start, end }))
    const frames = await p.evaluate(async () => {
      window.islandFrames.clear()
      const start = performance.now()
      await new Promise((resolve) => setTimeout(resolve, 600))
      return Math.round((1000 * window.islandFrames.size) / (performance.now() - start))
    })
    assert(frames > 0, '场景停止绘制')
    await go('关闭')
    await p.waitForTimeout(340)
    await go('生活')
    await go(/^时光相册/)
    await p.getByText(/当日初见/).waitFor()
    await go('拍下现在')
    await p.getByText('已收藏此刻的小岛').waitFor()
    await go('更早的照片')
    await go('播放时光')
    await button('暂停回放').waitFor()
    await button('播放时光').waitFor()
    await p.waitForTimeout(300)
    await snap('album')
    assert(await p.locator('.timeline').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    const [photo] = await Promise.all([p.waitForEvent('download'), go('下载照片')])
    assert(photo.suggestedFilename().endsWith('.png'))
    const bytes = await require('node:fs/promises').readFile(await photo.path())
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert(bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(20) > 0)
    await photo.delete()
    await go('退出相册')
    await p.waitForTimeout(330)
    await go('设置')
    await p.locator('dialog').getByRole('button', { name: '陪伴模式' }).click()
    await p.locator('.focus-stage .sleeping').waitFor()
    await snap('rest')
    if (mobile) await p.touchscreen.tap(70, 170)
    else await p.mouse.move(70, 170)
    await go('退出陪伴模式')
    await p.waitForTimeout(350)
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await go('生活')
    const dialog = p.locator('dialog[open]')
    const retired = /待办|打卡|目标树|完成记录/
    await button(/^纪念树/).waitFor()
    assert.doesNotMatch(await dialog.innerText(), retired)
    await go(/^纪念树/)
    await dialog.getByRole('heading', { name: '纪念树', level: 2, exact: true }).waitFor()
    await p.waitForTimeout(250)
    assert.doesNotMatch(await dialog.innerText(), retired)
    await snap('tree')
    await go('关闭')
    await p.waitForTimeout(250)
    await go('背包')
    await p.waitForTimeout(200)
    assert(await dialog.count())
    assert.doesNotMatch(await dialog.innerText(), retired)
    await p.keyboard.press('Escape')
    assert.deepEqual(errors, [])
    console.log('通过', width, height, '场景采样', frames, 'FPS，五项导航、纪念树、拖动、回放、下载、陪伴与减少动态')
  } catch (e) {
    await snap('failure')
    console.error(width, errors.slice(0, 4))
    throw e
  } finally {
    await p.close()
  }
}

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server', '--mute-audio'] })
  try {
    await Promise.all([check(browser, 1320, 820, false), check(browser, 320, 568, true)])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e.message.slice(0, 640))
  process.exitCode = 1
})
