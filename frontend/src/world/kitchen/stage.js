import * as T from 'three'
import { stepAt, duration } from '../../kitchen/recipe.js'
import { createKitchenRoom } from './room.js'
import { createChef } from './chef.js'
import { createCamera } from '../camera.js'
import { pantryOf } from '../../kitchen/pantry.js'
import placements from '../../decor/placements.json' with { type: 'json' }

// 尺寸使用屏幕短边对应的世界长度，横竖屏共用操作台坐标。
const shots = {
  shelf: [-1.32, 1.07, 0.12, 2.2, 0.28, 0.29],
  welcome: [-1.39, 1.08, 0.18, 1.82, -0.14, 0.28],
  sink: [-1.23, 1.01, 0.31, 1.93, -0.41, 0.31],
  board: [-0.44, 1.06, 0.31, 1.93, 0.24, 0.43],
  slice: [-0.412, 0.93, 0.59, 1.17, 0.16, 0.54],
  pour: [0.29, 1.14, 0.34, 2.14, 0.17, 0.38],
  stove: [0.39, 1.04, 0.26, 1.78, 0.14, 0.21],
  pot: [0.68, 0.94, 0.54, 0.92, 0.35, 0.6],
  serve: [1.25, 1.15, 0.28, 1.91, -0.19, 0.29],
  dish: [1.42, 0.88, 0.6, 0.8, 0.14, 0.54],
  table: [-1.43, 0.83, 1.55, 1.79, 0.25, 0.26],
  window: [0.85, 1.56, -1.21, 1.65, 0.02, 0.2],
}
function subject(phase, t) {
  if (phase === 'cooking') {
    if (t >= 7.25 && t < 10.5) return 'slice'
    if (t >= 17.4 && t < 21.6) return 'pot'
    if (t >= 27.42 && t < 29.47) return 'dish'
    return stepAt(t, true)[2]
  }
  if (phase === 'ready') return 'serve'
  if (phase === 'eating') return t < 2.3 ? 'wide' : 'table'
  return 'welcome'
}

// 第二台相机从餐车朝主岛取景。仅重画小窗，不复制岛、天气或角色。
// 车身移动改变观察基点，转向和室内视线改变视野。低画质下缩小窗口采样预算。
function createWindow(scene, renderer, view) {
  const target = new T.WebGLRenderTarget(480, 336, { colorSpace: T.SRGBColorSpace })
  const pane = new T.Mesh(new T.PlaneGeometry(2.02, 1.42), new T.MeshBasicMaterial({ map: target.texture }))
  pane.userData.part = 'window'
  pane.position.set(0.85, 1.62, -1.25)
  scene.add(pane)
  const eye = new T.OrthographicCamera(-8.65, 8.65, 6.055, -6.055, 0.1, 100)
  let last = -Infinity
  return {
    due(now, quality, dirty) {
      return dirty || (Math.cos(view.yaw) > 0 && now - last >= (quality > 0.55 ? 78 : 175))
    },
    render(now, quality, world, anchors, cat) {
      last = now
      const cart = anchors.foodCart
      const { x, z } = cart.position
      const rotation = cart.rotation.y - placements.foodCart.angle
      const yaw = Math.atan2(x, z) + rotation + view.yaw * 0.5 - 0.58
      const angle = rotation + (view.yaw - 0.12) * 0.39
      const cx = x - placements.foodCart.x + 1.7 + 13 * (1 - Math.cos(angle))
      const cz = z - placements.foodCart.z + 0.44 + 13 * Math.sin(angle)
      const cy = 4.94 + 1.8 * (view.center.pitch - 0.22)
      const up = cy + 6.35
      eye.position.set(cx + 23 * Math.sin(yaw), up, cz + 23 * Math.cos(yaw))
      eye.lookAt(cx, cy, cz)
      const w = quality > 0.55 ? 540 : 320
      target.setSize(w, w * 0.7)
      const old = renderer.getRenderTarget()
      const visible = cat.visible,
        open = cart.visible
      try {
        cat.visible = cart.visible = false
        renderer.setRenderTarget(target)
        renderer.render(world, eye)
      } finally {
        renderer.setRenderTarget(old)
        cat.visible = visible
        cart.visible = open
      }
    },
    dispose() {
      target.dispose()
      pane.material.dispose()
      pane.geometry.dispose()
      pane.removeFromParent()
    },
  }
}

export function createStage(renderer) {
  const scene = new T.Scene()
  const view = createCamera(true, {
    pose: { x: 0, y: 1.06, z: 0.08, yaw: 0.13, pitch: 0.34 },
    span: (w, h) => Math.max(5.2, (3.34 * w) / h),
  })
  const room = createKitchenRoom(scene)
  const sea = createWindow(scene, renderer, view)
  let chef,
    signature,
    order,
    origin = 0,
    paused = null,
    serving = false,
    readyRecipe,
    tableRecipe,
    dinnerRecipe,
    dinner = null,
    auto = true,
    shot,
    phase,
    elapsed = 0
  function sync(state, enter = false, serverTime = state.serverTime) {
    const look = state.life.catLook
    const key = JSON.stringify(look)
    if (!chef || signature !== key) {
      chef?.dispose()
      chef = createChef(scene, look)
      signature = key
    }
    const pantry = pantryOf(state)
    const job = pantry.job
    const shift = pantry.restaurant?.shift
    serving = !!shift && !job
    if (enter || shift) dinner = null
    if (job && (enter || order?.id !== job.id)) {
      dinner = null
      auto = true
      shot = null
      origin = -Infinity
    }
    const pausedAt = shift?.pausedAt
    const clock = pausedAt && paused != null ? paused : performance.now()
    if (job) {
      // 系统休眠时有些浏览器暂停单调时钟，重新同步后校正时间轴。
      const expected = clock - Math.max(0, (pausedAt || serverTime) - job.startedAt)
      if (paused != null || pausedAt || Math.abs(expected - origin) > 650) origin = expected
    }
    paused = pausedAt ? clock : null
    order = job
    tableRecipe = pantry.tableRecipe
    readyRecipe =
      pantry.dishes?.[pantry.lastRecipe] > 0
        ? pantry.lastRecipe
        : Object.keys(pantry.dishes || {}).find((id) => pantry.dishes[id] > 0)
  }
  function aim(name, instant = false) {
    shot = name
    if (name === 'dish' && !readyRecipe && !order) name = 'serve'
    if (!shots[name]) return view.reset(instant)
    let [x, y, z, size, yaw, pitch] = shots[name]
    if (view.aspect < 0.85 && name === 'stove') {
      // 让锅把避开竖屏右侧的镜头按钮。
      x += 0.055
      size = 1.94
    }
    view.focus({ x, y, z }, size, yaw, pitch)
    if (instant) view.tick(0, true)
  }
  function frame(now) {
    if (dinner != null && now - dinner >= 9000) dinner = null
    phase = order ? 'cooking' : dinner != null ? 'eating' : readyRecipe && !serving ? 'ready' : 'idle'
    elapsed = order
      ? T.MathUtils.clamp(((paused ?? now) - origin) / (order.readyAt - order.startedAt), 0, 0.99999) *
        duration
      : dinner != null
        ? Math.max(0, (now - dinner) / 1000)
        : 0
    const next = serving ? 'wide' : subject(phase, elapsed)
    return next === 'welcome' && view.aspect > 0.85 ? 'wide' : next
  }
  return {
    scene,
    view,
    sea,
    sync,
    resize(w, h) {
      view.resize(w, h)
      if (shot && auto) aim(frame(performance.now()), true)
    },
    reset(instant) {
      auto = true
      aim(frame(performance.now()), instant)
    },
    manual() {
      auto = false
    },
    focus(place) {
      if (place === 'chef') {
        chef?.pet?.()
        place = 'auto'
      }
      auto = place === 'auto'
      aim(auto ? frame(performance.now()) : place)
    },
    eat(recipe) {
      dinnerRecipe = recipe === 'table' ? tableRecipe : recipe || readyRecipe
      dinner = performance.now()
      auto = true
      shot = null
    },
    tick(now, dt, still, quality, night, climate) {
      const next = frame(now)
      if (auto && shot !== next) aim(next)
      const moved = view.tick(dt, still)
      const env = {
        time: still ? 0 : (paused ?? now) / 1000,
        dt: paused != null ? 0 : dt,
        recipe: (order?.recipe ?? (dinner != null ? dinnerRecipe : readyRecipe)) || 'carrotSoup',
        serving,
        still,
        quality,
        night: Number(night),
        camera: view.camera,
        phase,
        elapsed,
      }
      env.sunset = climate.solar.y * (1 - 0.83 * climate.sky.x)
      room.tick(env)
      chef.tick(env)
      return moved
    },
    dispose() {
      sea.dispose()
      chef?.dispose()
      room.dispose()
      scene.clear()
    },
  }
}
