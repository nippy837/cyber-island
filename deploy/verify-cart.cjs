// 从空试玩岛开始，不写正式账号。必须启动本地隔离包，等真实采收与出锅时间。
const { chromium, webkit } = require('playwright')
const assert = require('node:assert/strict')
const flags = process.argv.slice(2)
assert(flags.includes('--isolated') && flags.every((x) => ['--isolated', '--webkit', '--hands'].includes(x)))
const safari = flags.includes('--webkit')
const hands = flags.includes('--hands')
const base = 'http://127.0.0.1:8080/'

// 只读取真实相机做投影。实际输入走浏览器鼠标或触屏，结果重读试玩存档。
function observe() {
  const probe = (window.__THREE_DEVTOOLS__ = new EventTarget())
  probe.addEventListener('observe', ({ detail: renderer }) => {
    if (!renderer.isWebGLRenderer) return
    const draw = renderer.render
    renderer.render = function (scene, camera) {
      const result = draw.apply(this, arguments)
      if (scene.isScene && camera.isPerspectiveCamera && this.domElement.parentElement?.tagName === 'MAIN') {
        window.projectPoint = ([x, y, z]) => {
          const p = camera.position.clone().set(x, y, z).project(camera)
          return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
        }
      }
      return result
    }
  })
}

async function cooperate(page, go, state) {
  const input = safari ? null : await page.context().newCDPSession(page)
  const screen = (x, y, z) => page.evaluate((pt) => window.projectPoint(pt), [x, y, z])
  const wait = (ms) => page.waitForTimeout(ms)
  const line = async (points, ms) => {
    if (safari) {
      await page.mouse.move(...points[0])
      await page.mouse.down()
    }
    for (const [i, [x, y]] of points.entries()) {
      if (i) await wait(ms / (points.length - 1))
      if (input)
        await input.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [{ id: 1, x, y }],
        })
      else await page.mouse.move(x, y)
    }
    if (input) await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    else await page.mouse.up()
  }
  const enter = async (name) => {
    await go(name)
    await wait(910)
  }
  const work = async () => (await state()).farm.kitchen.job?.work
  await enter('切菜')
  const [cx, cy] = await screen(-0.4, 0.79, 0.638)
  for (let i = 0; i < 3; i++) await page.touchscreen.tap(cx, cy)
  await wait(200)
  const noMove = await work()
  assert(!noMove?.helped?.length && !noMove?.cuts?.length, '点按不能代替切菜')
  for (const u of [0.78, 0.52, 0.34]) {
    const [x, y] = await screen(-0.4 + (u - 0.5) * 0.446, 0.79, 0.638)
    await line(
      Array.from({ length: 9 }, (_, i) => [x, y - 44 + 13 * i]),
      224
    )
    await wait(130)
  }
  const cuts = await work()
  assert(cuts.helped.includes('cut'))
  assert.equal(cuts.cuts.length, 3)
  assert(cuts.cuts[0] - cuts.cuts[1] > 0.21 && cuts.cuts[1] - cuts.cuts[2] < 0.23)
  await enter('搅拌')
  const path = []
  for (let i = 0; i <= 36; i++) {
    const a = (i * Math.PI) / 18
    path.push(await screen(0.72 + 0.135 * Math.cos(a), 0.935, 0.51 + 0.135 * Math.sin(a)))
  }
  await line(path, 930)
  await wait(350)
  const result = await work()
  assert(result.helped.includes('stir'))
  assert.deepEqual(result.cuts, cuts.cuts)
  assert.deepEqual(result.helped.sort(), ['cut', 'stir'])
  await enter('摆盘')
  const [sx, sy] = await screen(1.279, 0.721, 0.474)
  const [ex, ey] = await screen(1.49, 0.823, 0.631)
  await line(
    Array.from({ length: 13 }, (_, i) => [sx + ((ex - sx) * i) / 12, sy + ((ey - sy) * i) / 12]),
    400
  )
  await wait(400)
  assert.equal((await work()).garnish[0].item, 'herb')
}
async function scenario(browser) {
  const c = await browser.newContext({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'zh-CN',
  })
  const page = await c.newPage()
  if (hands) await page.addInitScript(observe)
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
  if (hands) await cooperate(page, go, state)
  await page.setViewportSize({ width: 844, height: 390 })
  await button('享用或带回家').waitFor({ timeout: 40000 })
  await go('享用或带回家')
  await go('带回小屋', dialog)
  await button('出门').waitFor({ timeout: 25000 })
  const table = (await state()).farm.kitchen
  assert.equal(table.table, true)
  assert.equal(table.dishes.carrotSoup, 0)
  if (hands) {
    assert.equal(table.tableGarnish[0].item, 'herb')
    assert.equal(table.bestQuality, 'careful')
  }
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
  console.log(
    safari ? 'WebKit' : 'Chrome',
    hands ? '点按、切片、搅拌、配料转移通过' : '自主做饭通过',
    '试玩种植、餐车、刷新、横竖屏、回家摆桌与喝汤通过'
  )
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
