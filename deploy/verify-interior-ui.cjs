// 仅连接隔离的本机测试实例。需 Playwright 与 deploy/verify-coast.py 的测试环境。
// node deploy/verify-interior-ui.cjs --isolated [--vite] [--phone] [--webkit] [--still]
// 可选 ISLAND_PREVIEW 和 ISLAND_RECORDING 分别保存真实截图与操作录像。
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { chromium, webkit } = require('playwright')

const flags = new Set(process.argv.slice(2))
assert(flags.has('--isolated') && [...flags].every(flag =>
  ['--isolated', '--vite', '--phone', '--webkit', '--still'].includes(flag)
))
const port = flags.has('--vite') ? Number(process.env.ISLAND_VITE_PORT || 5177) : 8080
assert(Number.isInteger(port) && port > 0 && port <= 65535)
const base = 'http://127.0.0.1:' + port
const preview = process.env.ISLAND_PREVIEW
const movie = process.env.ISLAND_RECORDING
for (const dir of [preview, movie]) if (dir) fs.mkdirSync(dir, { recursive: true })
const measure = process.env.ISLAND_MEASURE === '1'
const still = flags.has('--still')
const safari = flags.has('--webkit')
const sizes = { desktop: [1440, 900], phone: [390, 844], side: [844, 390], tablet: [1024, 768] }

// 通过 Three 的观察事件读取渲染器、真实相机和锚点。不改动场景、应用状态或 UI。
// 仅计主画布室内提交，不把窗景与景深的额外 pass 当作游戏帧。
function observe() {
  const inspect = window.homeReport = { frames: [], sea: 0 }
  const devtools = window.__THREE_DEVTOOLS__ = new EventTarget()
  devtools.addEventListener('observe', ({ detail: renderer }) => {
    if (!renderer.isWebGLRenderer || renderer.domElement.parentElement?.tagName !== 'MAIN') return
    const draw = renderer.render
    const rooms = new WeakMap()
    renderer.render = function (scene, camera) {
      if (scene.isScene && camera.isOrthographicCamera) {
        if (!rooms.has(scene)) rooms.set(scene, scene.getObjectByName('room:cat'))
        const cat = rooms.get(scene)
        if (cat) {
          inspect.frames.push(performance.now())
          Object.assign(inspect, { camera, cat, scene, renderer })
        } else if (camera.far >= 150) inspect.outside = camera
        else if (renderer.getRenderTarget() && camera.far > 100) inspect.sea++
      }
      return draw.apply(this, arguments)
    }
  })
}
async function check(browser, name, [width, height], account) {
  const touch = name !== 'desktop'
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: touch ? 2 : 1.5,
    locale: 'zh-CN',
    hasTouch: touch,
    isMobile: touch,
    timezoneId: 'UTC',
    reducedMotion: still ? 'reduce' : 'no-preference',
    recordVideo: movie ? { dir: movie, size: { width, height } } : undefined,
  })
  const errors = []
  page.setDefaultTimeout(12000)
  page.on('pageerror', error => errors.push(error.message.slice(0, 140)))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 140))
  })
  await page.addInitScript(observe)
  const panel = page.locator('dialog[open]')
  const canvas = page.locator('main > canvas.loaded')
  const button = (label, root = page) => root.getByRole('button', { name: label, exact: true })
  const go = (label, root) => touch ? button(label, root).tap() : button(label, root).click()
  const wait = (ms = 1100) => page.waitForTimeout(still ? 132 : ms)
  async function snap(label, ms) {
    await wait(ms)
    if (preview) await page.screenshot({ path: path.join(preview, name + '-' + label + '.png') })
  }
  async function inspect(label) {
    await go('拉近看看')
    await go(label, panel)
    await panel.waitFor({ state: 'hidden' })
  }
  const pose = (id = 'camera') => page.evaluate(id => {
    const view = window.homeReport[id]
    return [...view.position, ...view.quaternion, view.right, view.top]
  }, id)
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.018, name + ' 恢复原构图'))
  async function sample(label) {
    if (!measure || still) return
    await page.evaluate(() => { homeReport.frames.length = 0 })
    await page.waitForTimeout(3200)
    const metrics = await page.evaluate(() => {
      const { frames, renderer } = homeReport
      const delta = frames.slice(1).map((v, i) => v - frames[i]).sort((a, b) => a - b)
      return {
        fps: Math.round(1000 * delta.length / (frames.at(-1) - frames[0])),
        p95ms: Math.round(delta[Math.floor(delta.length * 0.95)]),
        ...renderer.info.memory,
        pixels: [renderer.domElement.width, renderer.domElement.height],
      }
    })
    console.log(name, label, JSON.stringify(metrics))
  }
  async function manualCamera() {
    const before = await pose()
    if (touch && !safari) {
      const cdp = await page.context().newCDPSession(page)
      const send = (type, t = 0) => cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [-1, 1].map((s, i) => ({
          id: i + 1, x: width * (0.5 + s * (0.125 + 0.083 * t)), y: height * 0.5 + s * width * 0.059 * t,
        })),
      })
      await send('touchStart')
      for (let i = 1; i <= 12; i++) await send('touchMove', i / 12)
      await send('touchEnd')
      await cdp.detach()
    } else if (safari) {
      await canvas.press('ArrowRight')
      await canvas.press('+')
    } else {
      await page.mouse.move(width * 0.56, height * 0.47)
      await page.mouse.down({ button: 'right' })
      await page.mouse.move(width * 0.457, height * 0.54, { steps: 13 })
      await page.mouse.up({ button: 'right' })
      for (let i = 0; i < 5; ++i) await page.mouse.wheel(0, -41)
    }
    await snap('manual', 1250)
    const after = await pose()
    assert.ok(after[7] < before[7] * 0.94, '缩放应使画框变窄')
    assert.ok(Math.abs(after[4] - before[4]) > 0.027, '右键或双指应能改变朝向')
    await wait(720)
    near(after, await pose())
    assert.equal(await panel.count(), 0)
  }
  async function full(selector) {
    await page.waitForFunction(selector => {
      const el = document.querySelector(selector)
      return el && el.clientWidth === innerWidth && Math.abs(el.clientHeight - innerHeight) < 2
    }, selector)
  }
  try {
    const response = await page.request.post(base + '/api/island/login', {
      data: account, maxRedirects: 0, headers: { 'X-Island-Context': 'guest' },
    })
    assert.equal(response.status(), 200)
    await page.goto(base)
    await canvas.waitFor()
    await page.locator('.launch').waitFor({ state: 'hidden' })
    await wait(500)
    const weather = page.locator('button.weather')
    if (await weather.isVisible()) {
      await weather.click()
      await go('午后', panel)
    }
    await go('放大')
    await wait()
    const island = await pose('outside')
    await go('小屋')
    await button('出门').waitFor()
    await page.waitForFunction(() => !!homeReport.cat)
    for (const floor of [1, 2, 3]) {
      if (floor > 1) await go(floor + ' 楼')
      await snap('floor' + floor)
      await sample('floor' + floor)
      await button('恢复视角').waitFor({ state: 'hidden' })
      const center = await page.evaluate(() => {
        const { cat, camera } = homeReport
        const v = cat.userData.head.getWorldPosition(cat.position.clone()).project(camera)
        return [v.x, v.y]
      })
      assert.ok(center.every(v => Math.abs(v) < 0.59), '楼层 ' + floor + ' 没有拍到猫脸')
    }
    assert.ok(await page.evaluate(() => homeReport.sea >= 3), '各楼层应有实时窗景')
    await go('1 楼')
    await wait()
    // 直接点三维场景里的沙发，验证模型拾取、自动取景、起跳和落座。
    const [x, y] = await page.evaluate(() => {
      const { scene, camera } = homeReport
      const seat = scene.getObjectByName('room:sofa')
      const v = seat.localToWorld(seat.position.clone().set(0.216, 0.786, 0.019)).project(camera)
      return [(1 + v.x) * innerWidth / 2, (1 - v.y) * innerHeight / 2]
    })
    if (touch) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
    await page.waitForFunction(() => homeReport.cat.position.z < -1.47)
    await snap('rest', 2150)
    await go('恢复视角')
    await button('恢复视角').waitFor({ state: 'hidden' })
    await go('2 楼')
    await inspect('床铺')
    await snap('bed', 2100)
    await inspect('毛发微距')
    await snap('fur')
    const head = await page.evaluate(() => {
      const { cat, camera } = homeReport
      const v = cat.userData.head.getWorldPosition(cat.position.clone()).project(camera)
      return [v.x, v.y]
    })
    assert.ok(head.every(v => Math.abs(v) < 0.18), '睡姿微距没有跟随头部')
    await go('1 楼')
    await inspect('壁炉')
    await page.waitForFunction(() => homeReport.cat.position.x < -1.49)
    await snap('hearth', 1460)
    await inspect('厨房')
    await snap('cook')
    await inspect('汤锅特写')
    await snap('pot')
    await go('厨房')
    await snap('soup', 540)
    await go('关闭', panel)
    await inspect('窗外海岛')
    await snap('coast')
    await go('沉浸观察')
    await snap('sea', 700)
    await page.keyboard.press('Escape')
    await button('出门').waitFor()
    await inspect('陪小猫看鱼')
    await page.waitForFunction(() => homeReport.cat.position.x > 0.87)
    await snap('watch', 1320)
    await inspect('鱼缸')
    await snap('tank')
    await sample('tank')
    await go('恢复视角')
    await button('恢复视角').waitFor({ state: 'hidden' })
    // 手动取景、局部近看、返回上个手动角度，最后返回本层默认构图。
    await canvas.press('ArrowRight')
    await canvas.press('+')
    await wait()
    const manual = await pose()
    await inspect('小猫')
    await snap('cat')
    await manualCamera()
    await canvas.press('Escape')
    await wait()
    near(manual, await pose())
    await go('恢复视角')
    await button('恢复视角').waitFor({ state: 'hidden' })
    await go('屋内')
    await go('我的鱼缸', panel)
    await page.locator('.aquarium canvas.loaded').waitFor()
    await snap('fish', 400)
    await go('全屏看鱼')
    await full('.aquarium canvas')
    await snap('reef', 430)
    await go('退出全屏看鱼')
    await go('关闭', panel)
    await go('换装')
    await page.locator('.studio canvas.loaded').waitFor()
    await snap('diy', 650)
    await go('放大预览')
    await full('.studio canvas')
    await snap('enlarged', 650)
    await go('收起预览')
    await go('关闭', panel)
    await go('出门')
    await wait()
    near(island, await pose('outside'))
    assert.deepEqual(errors, [])
    console.log(name, width, height, '三层、沙发、床铺、微距、窗景、厨房、观鱼、衣橱、恢复构图通过')
  } catch (error) {
    if (preview) await page.screenshot({ path: path.join(preview, name + '-failure.png') })
    console.error(name, errors.slice(0, 3))
    throw error
  } finally {
    const recording = page.video()
    await page.close()
    if (movie) fs.renameSync(await recording.path(), path.join(movie, name + '-interior.webm'))
  }
}
async function run() {
  const account = JSON.parse(execFileSync('python3', ['-B', path.join(__dirname, 'verify-coast.py'), '--isolated']))
  const browser = safari ? await webkit.launch() : await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server', '--mute-audio'] })
  try {
    for (const [name, size] of Object.entries(sizes)) {
      if (!flags.has('--phone') || name === 'phone') await check(browser, name, size, account)
    }
  } finally {
    await browser.close()
  }
}
run().catch(error => {
  console.error(error.message.slice(0, 440))
  process.exitCode = 1
})
