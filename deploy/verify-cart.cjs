// 从空试玩岛开始，不写正式账号。必须启动本地隔离包，等真实采收与出锅时间。
const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const flags = process.argv.slice(2)
assert(flags.includes('--isolated') && flags.every((x) => ['--isolated', '--webkit'].includes(x)))
const safari = flags.includes('--webkit')
const base = 'http://127.0.0.1:8080/'
async function scenario(browser) {
  const c = await browser.newContext({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'zh-CN',
  })
  const page = await c.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error' || e.text().includes('厨房加载失败')) errors.push(e.text())
  })
  const button = (name, root = page) => root.getByRole('button', { name, exact: typeof name === 'string' })
  const go = (name, root) => button(name, root).tap()
  const dialog = page.locator('dialog[open]')
  const state = async () => {
    const res = await page.request.get(base + 'api/island', { maxRedirects: 0 })
    assert(res.ok())
    return res.json()
  }
  const enter = async () => {
    await go('拉近看看')
    await go('餐车厨房', dialog)
    await button('离开餐车').waitFor()
  }
  const load = async () => {
    await page.goto(base)
    await page.locator('main > canvas.loaded').waitFor()
  }
  page.setDefaultTimeout(15500)
  await load()
  await enter()
  await go('去菜园')
  await go('种下胡萝卜', dialog)
  await page.waitForTimeout(9200)
  await go('种植')
  await go('收获', dialog)
  await page.waitForTimeout(480)
  const before = await state()
  assert.equal(before.farm.kitchen.ingredients.carrot, 1)
  await enter()
  await go('食材仓库')
  await button(/胡萝卜.*1/, dialog).waitFor()
  await go('关闭', dialog)
  await go('开始制作')
  await button(/取食材|洗胡萝卜|切片/).waitFor()
  const cooking = (await state()).farm.kitchen
  assert.equal(cooking.ingredients.carrot, 0)
  assert(cooking.job.id)
  await go('离开餐车')
  await load()
  await enter()
  assert.equal((await state()).farm.kitchen.job.id, cooking.job.id)
  if (!safari) {
    const dev = await c.newCDPSession(page)
    const touch = (type, ...points) =>
      dev.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], i) => ({ id: i + 1, x, y })),
      })
    await touch('touchStart', [155, 380], [235, 380])
    for (let i = 1; i <= 9; i++)
      await touch('touchMove', [155 - 8 * i, 380 - 4 * i], [235 + 8 * i, 380 + 4 * i])
    await touch('touchEnd')
    assert.equal(await dialog.count(), 0)
    await go('恢复视角')
  }
  await page.setViewportSize({ width: 844, height: 390 })
  await button('享用或带回家').waitFor({ timeout: 40000 })
  await go('享用或带回家')
  await go('带回小屋', dialog)
  await button('出门').waitFor({ timeout: 25000 })
  const table = (await state()).farm.kitchen
  assert.equal(table.table, true)
  assert.equal(table.dishes.carrotSoup, 0)
  await load()
  await go('小屋')
  await go('拉近看看')
  await go('窗边餐桌', dialog)
  await page.waitForTimeout(1150)
  await page.touchscreen.tap(430, 235)
  await go(/在窗边享用/, dialog)
  await page.waitForTimeout(1100)
  const last = await state()
  assert.equal(last.life.bond, before.life.bond + 3)
  assert.equal(last.farm.kitchen.table, false)
  assert.equal(last.farm.kitchen.made, 1)
  assert.deepEqual(errors, [])
  console.log(safari ? 'WebKit' : 'Chrome', '试玩种植、餐车、刷新、横竖屏、回家摆桌与喝汤通过')
}
;(async () => {
  const browser = await (safari
    ? webkit.launch()
    : chromium.launch({ channel: 'chrome', args: ['--no-proxy-server', '--mute-audio'] }))
  try {
    await scenario(browser)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
