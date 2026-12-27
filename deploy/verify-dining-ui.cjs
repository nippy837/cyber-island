// 从空白试玩岛开始。只允许本机独立环境，验证一根胡萝卜到一笔真实成交，无预设库存。
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')
assert.deepEqual(process.argv.slice(2), ['--isolated'])
const base = 'http://127.0.0.1:8080/'
const target = process.env.ISLAND_PREVIEW
async function play(browser) {
  if (target) fs.mkdirSync(target, { recursive: true })
  const width = 1440,
    height = 810
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    ...(target ? { recordVideo: { dir: target, size: { width, height } } } : {}),
  })
  const p = await context.newPage(),
    errors = []
  p.setDefaultTimeout(18000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (!r.ok() && r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname)
  })
  const btn = (name, root = p) => root.getByRole('button', { name, exact: typeof name === 'string' })
  const go = (name, root) => btn(name, root).click()
  const panel = p.locator('dialog[open]')
  const wait = (ms) => p.waitForTimeout(ms)
  const state = async () => {
    const res = await p.request.get(base + 'api/island', { maxRedirects: 0 })
    assert(res.ok() && !res.headers()['x-island-account'])
    return res.json()
  }
  const shot = async (name, delay = 550) => {
    await wait(delay)
    if (target) await p.screenshot({ path: path.join(target, name + '.png'), scale: 'css' })
  }
  const focus = async (name) => {
    await go('拉近看看')
    await go(name, panel)
  }
  const sky = async (name) => {
    if (await btn('结束天气预览').isVisible()) await go('结束天气预览')
    await go(/^岛上天气/)
    await go(name, panel)
    await wait(470)
  }
  await p.goto(base)
  await p.locator('main > canvas.loaded').waitFor()
  const first = await state()
  assert.equal(first.revision, 0)
  assert.deepEqual(
    ['carrot', 'tomato', 'pumpkin'].map((v) => first.rules.recipes[v + 'Soup'].price),
    [8, 15, 40]
  )
  assert.equal(first.appleReadyAt.length, 18)
  await sky('午后')
  await go('种植')
  await go('种下胡萝卜', panel)
  await focus('美食岛')
  await shot('island', 1050)
  await wait(8050)
  await go('种植')
  await go('收获', panel)
  await wait(600)
  const harvested = await state()
  assert.equal(harvested.farm.kitchen.ingredients.carrot, 1)
  await focus('海边餐厅')
  await shot('menu')
  await go('开始营业')
  await btn('营业中').waitFor()
  const phases = new Set()
  const started = Date.now()
  while (Date.now() - started < 147000) {
    const kitchen = (await state()).farm.kitchen
    const shift = kitchen.restaurant.shift
    if (!shift) break
    const g = shift.guests[0]
    assert(shift.guests.length <= 1)
    if (!g || phases.has(g.phase)) {
      await wait(650)
      continue
    }
    phases.add(g.phase)
    console.log(g.id, g.phase)
    assert.equal(g.id, 'rabbit')
    assert.equal(shift.hearts, 0)
    if (g.phase === 'cook') {
      assert.equal(kitchen.ingredients.carrot, 0)
      assert.equal(kitchen.job.recipe, 'carrotSoup')
      await go(/小猫正在做汤/)
      await btn('离开餐车').waitFor()
      await shot('wash', 4800)
      await shot('cut', 4230)
      await shot('stir', 9020)
      await shot('taste', 5300)
      await shot('plate', 4800)
      await go('离开餐车')
    } else if (g.phase === 'deliver') {
      await focus('跟着小猫')
      await shot('tray', 1460)
      await shot('serve', 2300)
    } else if (g.phase === 'eat') {
      await go('营业中')
      await go(/奶糖/, panel)
      await shot('rabbit', 6400)
      await focus('美食岛')
    } else await shot(g.phase, 1480)
  }
  const result = await state()
  const k = result.farm.kitchen,
    r = k.restaurant.report
  assert(!k.restaurant.shift && !k.job && !k.dishes.carrotSoup)
  for (const phase of ['arrive', 'menu', 'seat', 'cook', 'deliver', 'eat', 'pay', 'clean', 'leave'])
    assert(phases.has(phase), phase)
  assert.equal(r.guests, 1)
  assert.equal(r.sold.carrotSoup, 1)
  assert.equal(r.income, 8)
  assert.equal(result.coins, harvested.coins + r.income + r.tips)
  await focus('海边餐厅')
  await go('上次营业', panel)
  await shot('receipt', 850)
  console.log('verified', JSON.stringify(r), harvested.coins, result.coins)
  assert.deepEqual(errors, [])
  const video = p.video()
  await context.close()
  if (video) await video.saveAs(path.join(target, 'service.webm'))
}
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--no-proxy-server'] })
  try {
    await play(browser)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
