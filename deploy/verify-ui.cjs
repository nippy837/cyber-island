// 仅连接独立测试库的本机实例。--isolated 运行打包版本，加 --vite 运行本机开发版。
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const path = require('node:path')
const vite = process.argv[3] === '--vite'
assert.deepEqual(
  process.argv.slice(2),
  vite ? ['--isolated', '--vite'] : ['--isolated'],
  '请使用独立测试实例及 --isolated 参数'
)
const base = vite ? 'http://127.0.0.1:5177' : 'http://127.0.0.1:8080'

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
  const dialog = p.locator('dialog[open]')
  const button = (name, root = p) => root.getByRole('button', { name, exact: typeof name === 'string' })
  const go = (name, root) => (mobile ? button(name, root).tap() : button(name, root).click())
  const heading = (name) => dialog.getByRole('heading', { name, level: 2, exact: true }).waitFor()
  const dock = p.getByRole('navigation', { name: '小岛活动' })
  const room = p.getByRole('navigation', { name: '屋内活动' })
  const quest = p.getByRole('group', { name: '新手任务' })
  const cdp = mobile && (await p.context().newCDPSession(p))
  const touch = (type, ...points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id: id + 1 })),
    })
  const checkDock = async (nav, expected) => {
    await nav.waitFor()
    const labels = await nav.getByRole('button').allInnerTexts()
    assert.deepEqual(
      labels.map((label) => label.trim()),
      expected
    )
    assert(await nav.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
  }
  const snap = async (name) => {
    if (process.env.ISLAND_PREVIEW)
      await p.screenshot({ path: path.join(process.env.ISLAND_PREVIEW, width + '-' + name + '.png') })
  }
  const download = async (name) => {
    const [photo] = await Promise.all([p.waitForEvent('download'), go(name)])
    assert(photo.suggestedFilename().endsWith('.png'))
    const bytes = await require('node:fs/promises').readFile(await photo.path())
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert(bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(20) > 0)
    await photo.delete()
  }
  const lens = async (subject) => {
    await go('拉近看看')
    await go(subject, dialog)
    await dialog.waitFor({ state: 'hidden' })
    await button('恢复视角').waitFor()
  }
  const aim = async (fraction) => {
    const x = width / 2,
      y = Math.round(height * fraction)
    if (mobile) await p.touchscreen.tap(x, y)
    else await p.mouse.click(x, y)
  }
  async function gestures() {
    const x = width / 2,
      y = Math.round(height * 0.43)
    if (mobile) {
      // 在可长按编辑的屋顶捏合，由系统取消，再单指平移。整个过程不能意外进屋或布置。
      await touch('touchStart', [x - 15, y], [x + 15, y])
      for (let r = 25; r < 125; r += 15) await touch('touchMove', [x - r, y], [x + r, y])
      await touch('touchCancel')
      await p.waitForTimeout(510)
      await touch('touchStart', [x, y])
      await touch('touchMove', [x - 45, y - 14])
      await touch('touchEnd')
    } else {
      await p.mouse.move(x, y)
      await p.mouse.wheel(0, -650)
      await button('恢复视角').waitFor()
      await p.mouse.down()
      await p.mouse.move(x - 120, y + 35, { steps: 6 })
      await p.mouse.up()
    }
    await dock.waitFor()
    assert.equal(await dialog.count(), 0)
    assert.equal(await p.getByRole('group', { name: '调整位置' }).count(), 0)
    await go('恢复视角')
    await button('恢复视角').waitFor({ state: 'hidden' })
  }
  async function starter(initial) {
    // 按玩家看到的任务推进，等待实际成熟和服务端结算，无需改时钟或预设金币。
    const harvest = initial.coins + initial.rules.apple.coins + initial.seeds.carrot.reward
    const balance = harvest - initial.rules.houses[2].coins
    await go(/种下第一份菜/, quest)
    const best = Object.values(initial.seeds)
      .filter((seed) => seed.vegetable)
      .sort((a, b) => b.reward - a.reward)[0]
    await button('种下' + best.name, dialog).waitFor()
    assert.equal(await dialog.locator('.seeds button.reap').getAttribute('aria-label'), '种下' + best.name)
    // 仍然选择最低收益的一档，验证它也能独立付清厨房费用。
    await go('种下胡萝卜', dialog)
    await go(/摘一颗苹果/, quest)
    await go(/进屋找小猫/, quest)
    await go(/摸摸小猫/, quest)
    await go(/收获胡萝卜/, quest)
    await button(new RegExp('^金币 ' + harvest + '，')).waitFor()
    await go(/给小屋添个厨房/, quest)
    await go('确认升级', dialog)
    await button('厨房', room).waitFor()
    await checkDock(room, ['换装', '摸摸', '厨房', '屋内'])
    await go(/给小猫煮一碗汤/, quest)
    await go('煮汤', dialog)
    await p.getByText(/新手任务完成/).waitFor()
    await button(new RegExp('^金币 ' + balance + '，')).waitFor()
    await quest.waitFor({ state: 'hidden' })
    if (process.env.ISLAND_PREVIEW) {
      await p.waitForTimeout(1300)
      await snap('first-soup')
    }
    const saved = await p.request.get(base + '/api/island', { maxRedirects: 0 })
    assert(saved.ok())
    const { coins, farm, life } = await saved.json()
    assert.equal(coins, balance)
    assert.equal(life.houseLevel, 2)
    assert.equal(farm.guide, false)
    assert.equal(farm.harvests, 1)
    assert.equal(farm.produce, 0)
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
      maxRedirects: 0,
      headers: { 'X-Island-Context': 'guest' },
      data: {
        username: 'mvp_' + crypto.randomBytes(7).toString('hex'),
        password: crypto.randomBytes(16).toString('hex'),
      },
    })
    assert(signup.ok(), '注册测试账号失败 ' + signup.status())
    await p.goto(base)
    await p.locator('main > canvas.loaded').waitFor()
    await checkDock(dock, ['种植', '小屋', '商店', '生活'])
    await quest.waitFor()
    await p.locator('.launch').waitFor({ state: 'hidden' })
    await snap('island')
    await go('商店')
    await p.waitForTimeout(420)
    const title = p.locator('dialog[open] .title')
    const start = await title.boundingBox()
    const x = start.x + 100,
      y = start.y + 40
    if (mobile) {
      await touch('touchStart', [x, y])
      for (let i = 1; i <= 8; i++) await touch('touchMove', [x, y + ((height - 34 - y) * i) / 8])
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
    await download('下载照片')
    await go('退出相册')
    await p.waitForTimeout(330)
    await go('设置')
    await go('陪伴模式', dialog)
    await p.locator('.focus-stage .sleeping').waitFor()
    await snap('rest')
    if (mobile) await p.touchscreen.tap(70, 170)
    else await p.mouse.move(70, 170)
    await go('退出陪伴模式')
    await p.waitForTimeout(350)
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await go('生活')
    const retired = /待办|打卡|目标树|完成记录/
    await button(/^纪念树/).waitFor()
    assert.doesNotMatch(await dialog.innerText(), retired)
    await go(/^纪念树/)
    await heading('纪念树')
    await p.waitForTimeout(250)
    assert.doesNotMatch(await dialog.innerText(), retired)
    await snap('tree')
    await go('关闭')
    await p.waitForTimeout(250)
    await go('生活', dock)
    await go('背包', dialog)
    await heading('我的背包')
    assert.doesNotMatch(await dialog.innerText(), retired)
    await p.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    await gestures()

    // 通过画布点开真实物件。若 touchend 后合成的点击关闭了刚打开的面板，后续操作会失败。
    await lens('菜园')
    await snap('garden')
    await aim(0.47)
    await heading('种植')
    await button('种下胡萝卜', dialog).waitFor()
    await go('关闭', dialog)
    await go('小屋', dock)
    await checkDock(room, ['换装', '摸摸', '升级', '屋内'])
    await button('恢复视角').waitFor({ state: 'hidden' })
    await snap('room')
    await lens('圣诞树')
    await aim(0.5)
    await heading('猫咪衣橱')
    const outfit = await dialog.innerText()
    for (const gift of ['圣诞蝴蝶结', '圣诞小斗篷', '苹果糖', '圣诞拐杖糖', '姜饼人'])
      assert(outfit.includes(gift), gift)
    await go('关闭', dialog)
    await go('恢复视角')
    await lens('小猫')
    await snap('cat')
    await download('拍张照片')
    await go('出门')
    await dock.waitFor()
    await aim(0.47)
    await button('种下胡萝卜', dialog).waitFor()
    await go('关闭', dialog)
    await go('恢复视角')
    await button('恢复视角').waitFor({ state: 'hidden' })
    await p.emulateMedia({ reducedMotion: 'no-preference' })
    await starter(await signup.json())
    assert.deepEqual(errors, [])
    console.log(
      '通过',
      width,
      height,
      '场景采样',
      frames,
      'FPS，四项导航、六步新手任务、收菜、升级、烹饪、衣橱、纪念树、手势、回放、下载、陪伴与减少动态'
    )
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
