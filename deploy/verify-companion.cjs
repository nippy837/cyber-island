// 仅连接本机隔离实例。使用真实试玩会话，不需要注册用户或改动测试库里的岛。
const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const flags = process.argv.slice(2)
assert(flags.includes('--isolated') && flags.every((f) => ['--isolated', '--webkit', '--vite'].includes(f)))
const url = flags.includes('--vite') ? 'http://127.0.0.1:5185/' : 'http://127.0.0.1:8080/'
const safari = flags.includes('--webkit')

async function check(browser) {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    timezoneId: 'Asia/Shanghai',
  })
  page.setDefaultTimeout(13000)
  const errors = [],
    actions = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 160))
  })
  page.on('response', (r) => {
    if (r.request().method() !== 'POST') return
    assert.equal(r.url(), url + 'api/island/trial')
    actions.push(r.request().postDataJSON().type)
    if (!r.ok()) errors.push(r.status() + ' ' + actions.at(-1))
  })
  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
  const tap = async (...steps) => {
    for (const step of steps) await button(step).tap()
  }
  const preview = async (id) => {
    if (process.env.ISLAND_PREVIEW)
      await page.screenshot({
        path: path.join(process.env.ISLAND_PREVIEW, (safari ? 'webkit' : 'touch') + '-' + id + '.png'),
      })
  }
  const studio = page.locator('.studio canvas.loaded')
  const label = () => studio.getAttribute('aria-label')
  const checkLayout = async () => {
    await page.waitForFunction(() => {
      const el = document.querySelector('dialog[open] .body:not(.page-leave-active)')
      const last = el?.querySelector('.controls')
      return (
        el &&
        last &&
        el.scrollWidth <= el.clientWidth + 1 &&
        last.getBoundingClientRect().bottom <= window.innerHeight
      )
    })
  }
  // 在无自动动画的同一视角比较缩放前后画面，避免光凭收到事件就判为通过。
  const zoom = async (canvas) => {
    const shot = () => canvas.screenshot({ scale: 'css' })
    const start = await shot()
    if (safari) await canvas.press('+')
    else {
      const cdp = await page.context().newCDPSession(page)
      const { x, y, width: w, height: h } = await canvas.boundingBox()
      const send = (type, r) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: r
            ? [-1, 1].map((s, i) => ({ id: i + 1, x: x + w * (0.5 + r * s), y: y + h * 0.47 }))
            : [],
        })
      await send('touchStart', 0.11)
      for (let i = 1; i <= 8; i++) await send('touchMove', 0.11 + 0.031 * i)
      await send('touchEnd')
      await cdp.detach()
    }
    await page.waitForTimeout(150)
    assert(!start.equals(await shot()), '应能放大正在查看的 3D 画布')
    assert.equal(await page.evaluate(() => visualViewport.scale), 1, '不可缩放整个网页')
  }
  try {
    await page.goto(url)
    await page.locator('main>canvas.loaded').waitFor()
    await tap('小屋', '换装')
    await studio.waitFor()
    await tap('圣诞礼物', '一键穿上圣诞套装', '小猫外观', '造型', '蓬松团子')
    await page.locator('.studio canvas[aria-label*="苹果糖"]').waitFor()
    await tap('放大预览')
    await preview('holiday')
    await zoom(studio)
    await preview('fur')
    await tap('收起预览', '糯米团子', '毛发', '蓬松长毛', '毛色', '丁香')
    await checkLayout()
    await page.setViewportSize({ width: 568, height: 320 })
    await checkLayout()
    await preview('landscape')
    await page.setViewportSize({ width: 320, height: 568 })
    await tap(
      '花纹',
      '三花',
      '五官',
      '眼型',
      '豆豆眼',
      '瞳色',
      '翡翠',
      '身体',
      '耳朵',
      '折耳',
      '尾巴',
      '卷尾'
    )
    const fields = ['糯米团子', '蓬松长毛', '丁香', '三花', '豆豆眼', '翡翠', '折耳', '卷尾', '苹果糖']
    for (const token of fields) assert((await label()).includes(token), token)
    await tap('圣诞礼物')
    for (const token of fields) assert((await label()).includes(token), '试穿不应丢失草稿 ' + token)
    assert(await button('应用外观').isEnabled())
    await tap('小猫外观', '微调')
    const length = page.locator('input[aria-label=毛长]')
    const old = await length.inputValue()
    await length.fill('93')
    await tap('撤销修改')
    assert.equal(await length.inputValue(), old)
    await tap('隐藏穿搭')
    assert(!(await label()).includes('苹果糖'))
    await tap('显示穿搭', '收藏', '收藏当前搭配')
    await button(/换上收藏 1/).waitFor()
    await tap('随机搭配', '恢复默认', '收藏', /换上收藏 1/)
    await button('当前外观').waitFor()
    await preview('saved')
    await page.reload()
    await page.locator('main>canvas.loaded').waitFor()
    await tap('小屋', '换装')
    await studio.waitFor()
    for (const token of fields) assert((await label()).includes(token), '重新进入后应保留' + token)
    await tap('关闭', '出门', '出海')
    assert.equal(await button('返回').count(), 0, '试玩没有生活页，不应返回登录弹窗')
    await tap(/去找小鱼/)
    await page.locator('button.card').first().tap()
    await tap(/浅滩鱼群/)
    await button(/喂食/).first().waitFor()
    await preview('fish')
    await tap(/喂食/, /喂食/, '邀请回家', '返航', '带回收获', /看鱼缸/)
    const glass = page.locator('.aquarium canvas.loaded')
    await glass.waitFor()
    const bond = page.getByRole('progressbar', { name: '亲密度' })
    assert.equal(await bond.getAttribute('value'), '5')
    await zoom(glass)
    await tap('鱼缸全景', '投喂')
    await button('今天吃饱了').waitFor()
    assert(await button('今天吃饱了').isDisabled())
    assert.equal(await bond.getAttribute('value'), '15')
    await tap('靠墙矮柜')
    await page.locator('.aquarium .place button[aria-pressed=true]').filter({ hasText: '靠墙矮柜' }).waitFor()
    await preview('tank')
    await tap('关闭')
    if (await button('小屋').isVisible()) await tap('小屋')
    await tap('拉近看看', '陪小猫看鱼')
    await preview('watch')
    if (!safari) {
      const main = page.locator('main>canvas.loaded')
      await main.evaluate(
        async (canvas) => {
          const gl = canvas.getContext('webgl2')
          const ext = gl.getExtension('WEBGL_lose_context')
          if (!ext) throw new Error('无法测试 WebGL 上下文恢复')
          const event = (type) =>
            new Promise((resolve) => canvas.addEventListener(type, () => resolve(), { once: true }))
          const lost = event('webglcontextlost')
          ext.loseContext()
          await lost
          await new Promise((resolve) => setTimeout(resolve, 160))
          const restored = event('webglcontextrestored')
          ext.restoreContext()
          await restored
        },
        null,
        { timeout: 8000 }
      )
      await page.waitForTimeout(550)
      assert((await main.screenshot()).length > 15000, '静态模式恢复 WebGL 后必须自动重绘')
      await preview('restored')
    }
    assert.equal(actions.filter((t) => t === 'LAND').length, 1)
    assert.equal(actions.filter((t) => t === 'FISH_FEED').length, 1)
    assert.deepEqual(errors, [])
    console.log(
      safari ? 'WebKit 键盘缩放' : 'Chromium 双指触控',
      '通过，衣橱横竖屏、混搭、撤销、收藏、重载、出海、邀请、投喂与摆放'
    )
  } catch (e) {
    await preview('failed')
    console.error(actions, errors.slice(0, 2))
    throw e
  } finally {
    await page.close()
  }
}
;(async () => {
  const b = safari
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server', '--mute-audio'] })
  try {
    await check(b)
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
