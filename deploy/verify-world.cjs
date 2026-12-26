// 游客视角的真实 WebGL 和触摸回归。只访问本机隔离实例，不注册账号。
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs/promises')
assert.deepEqual(process.argv.slice(2), ['--isolated'])
const errors = []
async function tour(browser) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
  })
  page.setDefaultTimeout(16000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error' || e.text().includes('静态小岛')) errors.push(e.text().slice(0, 220))
  })
  const dialog = page.locator('dialog[open]')
  const btn = (name, root = page) => root.getByRole('button', { name, exact: typeof name === 'string' })
  const go = (name, root) => btn(name, root).tap()
  const map = () => go('拉近看看')
  const shot = async (file) => {
    await page.waitForTimeout(220)
    const bytes = await page.screenshot({ scale: 'css' })
    if (process.env.ISLAND_PREVIEW)
      await fs.writeFile(path.join(process.env.ISLAND_PREVIEW, file + '.png'), bytes)
    return bytes
  }
  const focus = async (name) => {
    await map()
    await go(name, dialog)
    await dialog.waitFor({ state: 'hidden' })
  }
  const position = async () => {
    await map()
    return dialog.locator('.location').evaluate((el) => parseFloat(el.style.left))
  }
  const dev = await page.context().newCDPSession(page)
  const touch = (type, ...points) =>
    dev.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], i) => ({ id: i + 1, x, y })),
    })
  const move = async (x, y, sx, sy) => {
    await touch('touchStart', [x, y])
    for (let i = 1; i <= 8; i++) await touch('touchMove', [x + (sx * i) / 8, y + (sy * i) / 8])
    await touch('touchEnd')
  }
  const pinch = async (x, y, r0, r1, angle) => {
    await touch('touchStart', [x - r0, y], [x + r0, y])
    for (let i = 1; i <= 12; i++) {
      const r = r0 + ((r1 - r0) * i) / 12,
        a = (angle * i) / 12
      const dx = Math.cos(a) * r,
        dy = Math.sin(a) * r
      await touch('touchMove', [x - dx, y - dy], [x + dx, y + dy])
    }
    await touch('touchEnd')
  }
  try {
    await page.goto('http://127.0.0.1:8080/')
    await page.locator('main > canvas.loaded').waitFor()
    await go(/^岛上天气/)
    await go('雨后彩虹', dialog)
    await shot('portrait-home')
    await map()
    await shot('portrait-chart')
    await go('群岛全景', dialog)
    const world = await shot('portrait-world')
    await pinch(183, 402, 43, 133, 0.43)
    const zoom = await shot('portrait-twist')
    assert(!zoom.equals(world))
    await move(212, 394, -72, -86)
    assert(!(await shot('portrait-pan')).equals(zoom))
    await focus('跟着小猫')
    await shot('portrait-cat')
    await pinch(195, 341, 54, 130, 0)
    await shot('portrait-fur')
    assert.equal(await dialog.count(), 0)
    assert.equal(await page.getByRole('group', { name: '调整位置' }).count(), 0)
    await focus('群岛全景')
    await page.setViewportSize({ width: 844, height: 390 })
    await shot('landscape-world')
    await pinch(412, 186, 52, 184, -0.39)
    await move(390, 192, -140, 22)
    await shot('landscape-pan')
    await focus('美食岛')
    await shot('landscape-food')
    await focus('木桥')
    await shot('landscape-bridge')
    assert((await position()) < 40)
    await go('关闭', dialog)
    // 用实景拾取桥面启动，途中让玩家接管，检查仍能到达并沿同一条桥返回。
    await page.touchscreen.tap(422, 177)
    await page.waitForTimeout(3600)
    await shot('landscape-trek')
    await move(390, 190, -110, 32)
    await page.waitForTimeout(5550)
    assert((await position()) > 62, '小猫没有抵达美食岛')
    await go('带小猫回家', dialog)
    await page.waitForTimeout(3950)
    await shot('landscape-back')
    await page.waitForTimeout(5500)
    assert((await position()) < 40, '小猫没有回到家园')
    await go('关闭', dialog)
    await go('恢复视角')
    await btn('恢复视角').waitFor({ state: 'hidden' })
    assert.deepEqual(errors, [])
    console.log('竖横屏重取景、双指连续缩放旋转、拖动、点击木桥往返与跟随中断通过')
  } finally {
    await page.close()
  }
}
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server', '--mute-audio'] })
  try {
    await tour(browser)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
