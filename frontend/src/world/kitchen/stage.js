import * as T from 'three'
import { duration, jobProgress } from '../../kitchen/recipe.js'
import { createKitchenRoom } from './room.js'
import { createChef } from './chef.js'
import { createCamera } from '../camera.js'
import { pantryOf } from '../../kitchen/pantry.js'
import placements from '../../decor/placements.json' with { type: 'json' }

import { kitchenWork } from './work.js'
import { kitchenCamera, composition, followShot } from './framing.js'

// 第二台相机从餐车朝主岛取景。仅重画小窗，不复制岛、天气或角色。
// 车身移动改变观察基点，转向和室内视线改变视野。低画质下缩小窗口采样预算。
function createWindow(scene, renderer, view) {
  const target = new T.WebGLRenderTarget(480, 336, { colorSpace: T.SRGBColorSpace })
  const pane = new T.Mesh(new T.PlaneGeometry(2.02, 1.42), new T.MeshBasicMaterial({ map: target.texture }))
  pane.userData.part = 'window'
  pane.position.set(0.85, 1.62, -1.25)
  scene.add(pane)
  const eye = new T.OrthographicCamera(-8.15, 8.15, 5.705, -5.705, 0.1, 100)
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
      // 竖屏斜看只露出半扇窗。沿窗外相机的横轴偏移，保留桥头和灯塔。
      const edge =
        (1 - T.MathUtils.smoothstep(view.aspect, 0.62, 1.24)) *
        T.MathUtils.smoothstep(Math.sin(view.yaw), 0.08, 0.34) *
        4.14
      const cx = x - placements.foodCart.x + 1.7 + 13 * (1 - Math.cos(angle)) + Math.cos(yaw) * edge
      const cz = z - placements.foodCart.z + 0.44 + 13 * Math.sin(angle) - Math.sin(yaw) * edge
      const cy = 4.57 + 0.7 * (view.center.pitch - 0.22)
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

export function createStage(renderer, handlers) {
  const scene = new T.Scene()
  const view = createCamera(true, kitchenCamera)
  const hands = kitchenWork(view, handlers)
  const room = createKitchenRoom(scene)
  const sea = createWindow(scene, renderer, view)
  let chef,
    signature,
    order,
    frozen = null,
    paused = null,
    serving = false,
    readyRecipe,
    dinnerRecipe,
    dinnerDecor,
    dinner = null,
    auto = true,
    shot,
    phase,
    elapsed = 0
  function sync(state, enter = false) {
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
      if (enter) auto = true
      shot = null
    }
    const pausedAt = shift?.pausedAt
    frozen = pausedAt || null
    paused = frozen ? (paused ?? performance.now()) : null
    order = job
    readyRecipe =
      pantry.dishes?.[pantry.lastRecipe] > 0
        ? pantry.lastRecipe
        : Object.keys(pantry.dishes || {}).find((id) => pantry.dishes[id] > 0)
    hands.sync(job, !!pausedAt, readyRecipe === pantry.lastGarnishRecipe ? pantry.lastGarnish : null)
  }
  function aim(name, instant = false) {
    shot = name
    if (name === 'dish' && !readyRecipe && !order) name = 'serve'
    if (name === 'dish' && phase === 'ready') name = 'heldDish'
    const resting = phase === 'idle' && !serving
    const frame = composition(name === 'board' && resting ? 'ingredients' : name, view.aspect)
    if (resting && name === 'sink') frame.x += 0.382
    if (name === 'chef') chef?.frameFace(frame)
    view.compose(frame, instant, auto ? 7.7 : 9.6)
  }
  function frame(now) {
    if (dinner != null && now - dinner >= 9000) dinner = null
    phase = order ? 'cooking' : dinner != null ? 'eating' : readyRecipe && !serving ? 'ready' : 'idle'
    elapsed = order
      ? jobProgress(order, frozen ?? handlers.serverNow()) * duration
      : dinner != null
        ? Math.max(0, (now - dinner) / 1000)
        : 0
    return serving ? 'wide' : followShot(phase, elapsed)
  }
  function engage(kind) {
    // 转屏、节能模式或刚重新入场时，按钮可能先于动画帧更新。
    const now = performance.now()
    frame(now)
    hands.tick(now, elapsed, 0, false)
    if (hands.select(kind)) {
      auto = true
      shot = null
    }
  }
  return {
    scene,
    engage,
    release: hands.release,
    get following() {
      return auto
    },
    get changed() {
      return !auto || !!hands.selected
    },
    beginTool(point, pointerType, hit) {
      if (paused != null || serving) return
      let contact
      const pick = () => (contact ??= hit(point))
      return (
        hands.begin(point, pointerType, pick, engage) ?? chef?.petTool(view, point, pick(), handlers.onChef)
      )
    },
    view,
    sea,
    sync,
    resize(w, h) {
      view.resize(w, h)
      if (shot && auto) aim(frame(performance.now()), true)
    },
    reset(instant) {
      hands.release()
      auto = true
      aim(frame(performance.now()), instant)
    },
    manual() {
      hands.quiet()
      auto = false
    },
    focus(place) {
      hands.release()
      if (place === 'chef') chef?.pet?.()
      auto = place === 'auto'
      aim(auto ? frame(performance.now()) : place)
    },
    eat(meal) {
      dinnerDecor = meal.garnish
      dinnerRecipe = meal.recipe
      dinner = performance.now()
      auto = true
      shot = null
    },
    tick(now, dt, still, quality, night, climate) {
      const follow = frame(now)
      const hand = hands.tick(now, elapsed, dt, still)
      const next = hand.shot || follow
      if (auto && !hand.dragging && shot !== next) aim(next)
      if (auto && shot === 'shelf') {
        const framing = composition('shelf', view.aspect)
        framing.x = T.MathUtils.lerp(0.18, framing.x, T.MathUtils.smoothstep(elapsed, 0, 1.42))
        view.compose(framing, false, 9.4)
      }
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
        work: hand.work,
        dinnerDecor,
        elapsed: hand.elapsed,
      }
      env.sunset = climate.solar.y * (1 - 0.83 * climate.sky.x)
      room.tick(env)
      chef.tick(env)
      return moved
    },
    dispose() {
      hands.release()
      sea.dispose()
      chef?.dispose()
      room.dispose()
      scene.clear()
    },
  }
}
