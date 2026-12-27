import * as T from 'three'
import placements from '../decor/placements.json' with { type: 'json' }
import { createDistricts } from './districtScene.js'
import { extent, nearestIsland, bridges, islands } from './archipelago.js'
import { createVoyage } from './sail.js'
import { batch, oval, place, randomSequence, partOfHit } from './shapes.js'
import { makeIsland, plotX } from './island.js'
import { createNursery, flower } from './botany.js'
import { makeThrone } from './royal.js'
import { makeDecoration } from './decorations.js'
import { displayMode } from '../shell/display.js'
import { createQuality } from './quality.js'
import { createLens } from './lens.js'
import { setFurFrame } from './fur.js'
import { surfaceAtlas } from './surface.js'
import { makeSea } from './sea.js'
import { createGrowth } from './growth.js'
import { createClimate } from './climate.js'
import { createDelivery, createFlock } from './gull.js'
import { createLifeScene } from './lifeScene.js'
import { createHarbor } from './harbor.js'
import { createEditor } from './layout.js'
import { createCamera } from './camera.js'
import { createTableService } from './restaurant/service.js'
import { regionOf } from './pet.js'
import { cameraInput } from './cameraInput.js'
import { createFocus } from './cameraFocus.js'
import { createWaterTouch } from './cameraWater.js'
import { isWorking } from '../kitchen/pantry.js'
import { createInterior } from './interior.js'
import { createHomeCamera } from './interior/framing.js'

function buildDecorations(scene) {
  return ['throne', 'tent', 'balloons', 'windmill', 'boat'].map((id) => {
    const { x, z, angle } = placements[id]
    const parts = id === 'throne' ? makeThrone() : makeDecoration(id)
    const rotor = parts.getObjectByName('rotor')
    if (rotor) rotor.removeFromParent()
    const hull = id === 'boat'
    const obj = place(scene, hull ? new T.Group() : batch(parts), x, hull ? 0.055 : 0.62, z, angle)
    if (hull) {
      const boat = batch(parts)
      boat.name = 'boatHull'
      obj.add(boat)
    }
    if (rotor) {
      const origin = rotor.position.clone()
      rotor.position.setScalar(0)
      obj.add(batch(rotor))
      obj.children[0].position.copy(origin)
    }
    obj.visible = false
    obj.userData.part = id
    return { id, obj, amount: 0, defaultPose: [x, z, T.MathUtils.radToDeg(angle)] }
  })
}

function nightLights(tower, house, positions) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [step, color] of [
    [0, '#ffeda1'],
    [0.14, '#ffab42cf'],
    [0.4, '#ff992151'],
    [1, '#ff840000'],
  ])
    gradient.addColorStop(step, color)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const material = new T.SpriteMaterial({
    map: new T.CanvasTexture(canvas),
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  positions.forEach((pos, i) => {
    const lamp = new T.Sprite(material)
    lamp.position.copy(pos)
    if (i === positions.length - 1) lamp.name = 'atticLamp'
    lamp.scale.setScalar(i === 0 ? 2.6 : 1.23)
    const parent = i === 0 ? tower : house
    parent.add(lamp)
  })
  material.opacity = 0
  return material
}

function atmosphere(scene, house, chimney, birds) {
  const rng = randomSequence(72)
  const clouds = [
    [extent.left - 0.4, extent.back - 1.1, 1.34],
    [extent.right + 0.1, extent.back + 0.5, 1.42],
    [extent.left + 0.4, extent.front + 2.8, 1.48],
    [extent.right - 0.6, extent.front + 2.8, 1.49],
    [extent.left - 5, -1, 1.7],
    [extent.right + 5, 1, 1.3],
    [-1, -23, 1.8],
    [3, 24, 2.2],
  ].map(([x, z, s]) => {
    const root = new T.Group()
    for (let j = 0; j < 9; j++) {
      const r = 0.44 + rng() * 0.4
      oval(root, 0xffffff, (rng() - 0.5) * 2.7, rng() * 0.35, rng() - 0.5, r * 1.22, r * 0.77, r)
    }
    const cloud = place(scene, batch(root), x, 1.62, z)
    cloud.userData.part = 'cloud'
    cloud.castShadow = cloud.receiveShadow = false
    cloud.material.transparent = true
    cloud.material.side = T.FrontSide
    cloud.material.depthWrite = false
    cloud.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `diffuseColor.a*=smoothstep(.02,.36,abs(normal.z));\n#include <opaque_fragment>`,
      )
    }
    cloud.scale.setScalar(s)
    return { cloud, x }
  })
  const smoke = Array.from({ length: 5 }, () => {
    const obj = new T.Mesh(
      new T.SphereGeometry(1, 10, 7),
      new T.MeshBasicMaterial({ color: 0xfff9ee, transparent: true, depthWrite: false }),
    )
    obj.userData.part = 'smoke'
    house.add(obj)
    return obj
  })
  const fly = createFlock(scene, birds)
  return (time, wind, breeze, homeVisible, zoom) => {
    const close = T.MathUtils.smoothstep(zoom, 1.45, 3.15)
    clouds.forEach(({ cloud, x }, i) => {
      cloud.material.opacity = 1 - close
      cloud.visible = close < 0.991
      cloud.position.x = x + Math.sin(breeze * 0.075 + i) * 0.85
    })
    smoke.forEach((obj, i) => {
      obj.visible = homeVisible
      const step = (time * 0.285 + i / 5) % 1
      obj.position.copy(chimney)
      obj.position.y += step * 1.26
      obj.position.x += step * step * (0.91 + wind * 0.94) + 0.067 * Math.sin(time * 2 + step * 6)
      obj.scale.setScalar(0.062 + step * 0.19)
      obj.material.opacity = (1 - step) * 0.63
    })
    fly(time, close)
  }
}

// 只在按钮锚点移动时通知 Vue，避免静止状态反复更新页面。
function marker(callback) {
  let previous
  return (point) => {
    if (point === previous) return
    if (point && previous && Math.hypot(point.x - previous.x, point.y - previous.y) < 0.8) return
    previous = point
    callback?.(point)
  }
}

export function createScene(
  canvas,
  { reduced, onMove, onGarden, onTalk, onPick, onWork, onInstruction, onDrag, onLootMove, onEdit, onFishMove }
) {
  const quality = createQuality(
    displayMode.value,
    navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4,
  )
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'low-power',
  })
  const lens = createLens(renderer)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new T.Scene()
  const outside = createCamera()
  const inside = createHomeCamera()
  const camera = outside.camera
  const hemi = new T.HemisphereLight(0xfffcff, 0xffddb7, 1.6)
  const sun = new T.DirectionalLight(0xfff2d6, 2.25)
  sun.position.set(-6, 10, 5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -8, right: 8, bottom: -8, top: 8, near: 0.5, far: 27 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.012
  sun.shadow.bias = -0.00028
  sun.shadow.radius = 2.1
  const rim = new T.DirectionalLight(0xd8faff, 0.73)
  rim.position.set(4, 3, -5)
  scene.add(hemi, sun, sun.target, rim)
  const texture = surfaceAtlas()
  const updateSea = makeSea(scene, texture)
  const home = new T.Group()
  scene.add(home)
  const { chimney, kitten, lamps, apples, fixtures, meadow } = makeIsland(home)
  const decorations = buildDecorations(home)
  const districts = createDistricts(home, renderer, sun, apples)
  const entries = [...fixtures, ...decorations, ...districts.fixtures]
  const anchors = Object.fromEntries(entries.map(({ id, obj }) => [id, obj]))
  const { house, plots, jetty, lighthouse } = anchors
  const porch = new T.PointLight(0xffaf53, 0, 3.5, 1.7)
  scene.add(porch)
  const growth = createGrowth(scene, apples, renderer, project)
  const ray = new T.Raycaster()
  const glow = nightLights(lighthouse, house, lamps)
  const bounce = new T.Color(0xfff1da)
  const birds = []
  const updateAir = atmosphere(scene, house, chimney, birds)
  const voyage = createVoyage(home, anchors)
  const delivery = createDelivery(home, birds)
  const climate = createClimate(scene, hemi, sun, rim, glow, texture)
  const lifeScene = createLifeScene(scene, kitten, invalidate, anchors)
  const focus = createFocus(scene, anchors, kitten, lifeScene.patio)
  const tables = createTableService(scene, outside, anchors, kitten, lifeScene.patio, {
    onWork,
    onInstruction,
    focus,
  })
  const harbor = createHarbor(home, anchors)
  const editor = createEditor(home, entries, camera, canvas, onEdit, () => {
    invalidate()
    renderer.shadowMap.needsUpdate = true
  })
  const moveFish = marker(onFishMove)
  const moveLoot = marker(onLootMove)
  const plantAt = createNursery(flower)
  const flowers = plotX.map((x, i) => plantAt(plots, [x, 0.186, 0], 'flower' + i))
  const clock = { window: 0, last: performance.now(), elapsed: 0, gust: 0, room: 0 }
  let room, previousView, island, transition, waterTouch
  let changed = false,
    indoors = false,
    width = 1,
    height = 1,
    frame = null,
    contextLost = false
  let night = 0,
    harvestAt = null,
    returnToGarden = false,
    covered = false,
    harvestTimeout,
    canEdit = false,
    editingOverview = false,
    dirty = true,
    isDark = false
  // 相册和陪伴总是显示外景，退出时仍回到原来的室内机位。
  const inRoom = () => indoors && !previousView
  let kitchen,
    inCart = false,
    retire,
    generation = 0
  const activeView = () => (inCart ? kitchen.view : inRoom() ? inside : outside)
  const activeScene = () => (inCart ? kitchen.scene : inRoom() ? room.scene : scene)
  const zone = new T.Vector3()
  function project(x, y, z) {
    zone.set(x, y, z).project(camera)
    return { x: ((1 + zone.x) * width) / 2, y: ((1 - zone.y) * height) / 2 }
  }

  function resize() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    outside.resize(width, height)
    inside.resize(width, height)
    kitchen?.resize(width, height)
    renderer.setPixelRatio(quality.ratio(devicePixelRatio || 1, width * height))
    renderer.setSize(width, height, false)
    invalidate()
  }

  // 同一帧内合并多个编辑、缩放或同步请求。静态模式不空转。
  function schedule() {
    if (!document.hidden && !contextLost && frame === null) frame = requestAnimationFrame(draw)
  }

  function invalidate() {
    dirty = true
    schedule()
  }

  function draw(now) {
    frame = null
    if (contextLost) return
    const delta = now - clock.last
    const dt = T.MathUtils.clamp(delta / 1000, 0, 0.05)
    const still = reduced()
    if (!still) schedule()
    if (still && harvestAt != null && !harvestTimeout) harvestTimeout = setTimeout(endHarvest, 3400)
    // 衣橱、旅伴和鱼缸拥有独立画布。主场景让出 GPU，自动画质忽略主动降频。
    if (!still && !dirty && (covered ? delta < 82 : quality.economy && delta < 31)) return
    if (!covered && !still && quality.observe(delta))
      renderer.setPixelRatio(quality.ratio(devicePixelRatio || 1, width * height))
    const ease = still ? 1 : 1 - Math.exp(-dt * 11)
    clock.last = now
    if (still && !dirty) return
    if (still) transition?.cancel()
    if (inCart) {
      const moved = kitchen.tick(now, dt, still, quality.quality, isDark, climate)
      if (moved || dirty) onMove(null, kitchen.changed)
      if (kitchen.sea.due(now, quality.quality, dirty || still)) {
        animateOutside(now, Math.min(0.22, (now - clock.window) / 1000), still, ease)
        clock.window = now
        kitchen.sea.render(now, quality.quality, scene, anchors, kitten)
      }
      dirty = false
      setFurFrame(renderer, still ? 0 : now / 1000, quality.quality)
      lens.render(kitchen.scene, kitchen.view, quality.quality, 0.38)
      return
    }
    if (inRoom()) {
      if (!still) clock.room += dt
      room.tick(clock.room, dt, still, inside.subject())
      focus.follow(inside)
      const moved = inside.tick(dt, still) || dirty
      if ((moved || inside.guardCat()) && room.visibility(inside)) renderer.shadowMap.needsUpdate = true
      if (moved) onMove(null, inside.changed())
      if (!covered && room.coast.due(inside, room.floor, now, quality.quality, still)) {
        animateOutside(now, Math.min(0.22, (now - clock.window) / 1000), still, ease)
        clock.window = now
        room.coast.render(renderer, inside, quality.quality, scene, anchors, kitten)
      }
      dirty = false
      setFurFrame(renderer, still ? 0 : clock.room, quality.quality)
      lens.render(room.scene, inside, quality.quality, 0.5)
      return
    }
    animateOutside(now, dt, still, ease)
    lens.render(scene, outside, quality.quality)
  }

  function animateOutside(now, dt, still, ease) {
    if (!still) clock.elapsed += dt
    const time = clock.elapsed
    const deltaNight = Number(isDark) - night
    if (Math.abs(deltaNight) > 0.001) {
      night += deltaNight * ease
      dirty = true
    }
    climate.tick(time, dt, night, still)
    const { x: cloud, y: wind, w: snow } = climate.sky
    if (!still) clock.gust += dt * wind
    const breeze = time + clock.gust * 1.35
    if (island) {
      for (const deco of decorations) {
        const { id, obj } = deco
        const target = Number(island.placed.includes(id) || editor.current()?.id === id)
        if (Math.abs(target - deco.amount) > 0.001) {
          deco.amount += (target - deco.amount) * ease
          if (Math.abs(target - deco.amount) < 0.015) {
            deco.amount = target
            renderer.shadowMap.needsUpdate = true
          }
          obj.scale.setScalar(deco.amount)
          obj.visible = deco.amount > 0
          dirty = true
        }
        if (obj.visible && id === 'windmill') obj.children[0].rotation.z = -breeze * 0.68
        if (id === 'boat') voyage.tick(now, breeze, still, deco.amount)
        if (obj.visible && id === 'balloons') obj.rotation.z = Math.sin(breeze * 1.3) * (0.08 + wind * 0.045)
      }
    }
    growth.tick(time, still)
    if (home.visible) {
      for (const plant of flowers) plant.tick(breeze, dt, still)
      meadow(T.MathUtils.smoothstep(1 / outside.pixelSize, 23, 110) * quality.quality)
    }
    lifeScene.tick(time, dt, still, outside.yaw, harvestAt != null, editor.active(),quality.quality,camera)
    if (harvestAt != null && !still && time - harvestAt > 4.48) endHarvest()
    harbor.tick(time, still)
    if (!inCart && !inRoom()) {
      tables.tick(now, dt, still)
      focus.follow(outside, still ? 0 : dt)
    }
    if (!inCart && !inRoom() && (outside.tick(dt, still) || dirty)) {
      changed = outside.changed()
      const marker =
        !home.visible || changed || editor.active()
          ? null
          : project(
              plots.position.x,
              plots.position.y + (island?.plots.some(Boolean) ? 1.35 : 0.83),
              plots.position.z,
            )
      onMove(marker, changed)
    }
    dirty = false
    // 静止模式要在当帧使用变焦后的倍率，避免近景仍被远处的云挡住。
    updateAir(time, wind, breeze, home.visible, outside.magnification)
    if (home.visible) {
      districts.tick(outside, quality.quality, { time, dt, night, still, wind, snow, service:lifeScene.patio.open })
      if (still && !editor.active() && harvestAt == null && lifeScene.motion().moving) invalidate()
    }
    delivery.tick(time, still)
    focus.tick(time, still, outside.pixelSize)
    waterTouch?.tick(time, still)
    // 夜里靠近时模拟相机适应暗部，收窄灯晕，保留脸部和服饰的颜色。
    const close = T.MathUtils.smoothstep(outside.magnification, 1.55, 4.2)
    hemi.intensity += (0.61 * night + 0.38 * cloud) * close
    hemi.color.lerp(bounce, 0.56 * night * close)
    glow.opacity *= 1 - 0.78 * close
    porch.intensity = home.visible && house.visible ? night * 1.15 + 0.24 * cloud + 0.67 * climate.solar.y : 0
    if (porch.intensity > 0) house.localToWorld(porch.position.set(-0.05, 0.95, 1.46))
    if (island?.expedition === 'tide' || island?.expedition === 'reef') {
      hemi.color.set(0xd1f7ff)
      hemi.intensity = 1.86 - 0.16 * night
      sun.color.set(0xfff4d8)
      sun.intensity = 2.09 - 0.36 * night
      rim.intensity = 0.81
    }
    updateSea(breeze, night, cloud, wind, snow, home.visible, climate.solar, anchors)
    if (inCart || inRoom()) return
    const pins = home.visible && !changed && !editor.active()
    moveLoot(pins ? delivery.marker(project) : null)
    if (pins && island?.life?.biteAt) {
      jetty.localToWorld(zone.set(0.126, 1.22, 1.34))
      moveFish(project(zone.x, zone.y, zone.z))
    } else moveFish(null)
    setFurFrame(renderer, still ? 0 : clock.elapsed, quality.quality)
  }

  const events = new AbortController()
  // 手机切回前台时 WebGL 资源可能已回收，静态模式也要重新绘制阴影和第一帧。
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault()
      contextLost = true
      cancelAnimationFrame(frame)
      frame = null
      cancelWarmup()
      cancelInput()
    },
    { signal: events.signal },
  )
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      contextLost = false
      renderer.shadowMap.needsUpdate = true
      clock.last = performance.now()
      resize()
      warmup()
      invalidate()
    },
    { signal: events.signal },
  )
  // 面板只接管输入。整个页面不可见时才暂停，回来时不快进角色动作。
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        cancelWarmup()
        cancelInput()
        cancelAnimationFrame(frame)
        frame = null
      } else {
        clock.last = performance.now()
        warmup()
        invalidate()
      }
    },
    { signal: events.signal },
  )
  // 拾取仅遍历当前画面。家具、隐藏的树木、编辑辅助线和雨雪不会穿透另一场景。
  function hit(point, tapping = false) {
    const visible = []
    activeScene().traverseVisible((obj) => {
      if (obj.isMesh && (!obj.isInstancedMesh || obj.userData.part === 'area:garden')) visible.push(obj)
    })
    ray.setFromCamera({ x: (2 * point.x) / width - 1, y: 1 - (2 * point.y) / height }, activeView().camera)
    let scenery
    for (const intersection of ray.intersectObjects(visible, false)) {
      const part = partOfHit(intersection)
      if (!part) continue
      const result = { part, point: intersection.point, object: intersection.object }
      // 草丛、栅栏等只在轻点时让出后方目标。长按、捏合和布置仍使用最前面的真实表面。
      if (tapping && home.visible && !inRoom() && !inCart && (
        /^(pine\d|fence\d|cloud|smoke|bush|wildflower|rock|balloons)$/.test(part)
      )) {
        scenery ??= result
        continue
      }
      if (scenery && ['grass', 'path', 'soil', 'sand', 'sea', 'food'].includes(part)) return scenery
      return result
    }
    return scenery
  }

  const isArea = (id) =>
    id === 'world' || Object.hasOwn(islands, id) || bridges.some((bridge) => bridge.id === id)
  function focusArea(id) {
    tables.close()
    if (!isArea(id) || inRoom() || previousView || !home.visible) return false
    interrupt()
    endHarvest()
    outside.focusArea(id, editor.active())
    invalidate()
    return true
  }

  function travel(id) {
    if (!Object.hasOwn(islands, id) || !home.visible || inRoom() || previousView || editor.active())
      return false
    if (!island?.rules || isWorking(island)||lifeScene.patio.working||lifeScene.patio.locked()) return focusArea(id)
    interrupt()
    endHarvest()
    if (!lifeScene.travel(id)) return false
    const dx = islands[id].x - lifeScene.motion().x
    focus.aim(dx < 0 ? 'walkBack' : 'walk', outside)
    invalidate()
    return true
  }

  function tap(point, pointerType) {
    const contact = hit(point, true)
    let part = contact?.part || 'sea'
    if (inCart) {
      if (contact) onTalk('cart:' + part, point)
      return
    }
    if (island?.expedition && part === 'skipper') {
      lifeScene.greetSkipper()
      invalidate()
      return
    }
    if (inRoom()) {
      if (part.startsWith('room:')) onTalk(part, point)
      return
    }
    if (home.visible && !previousView) {
      const bridge = bridges.find((link) => link.id === part)
      if (bridge || part.startsWith('sign:')) {
        const motion = lifeScene.motion()
        const start = motion?.destination || motion?.region
        const to = bridge ? (start === bridge.to ? bridge.from : bridge.to) : part.slice(5)
        if (!travel(to)) onTalk('blocked', point)
        return
      }
      if (part.startsWith('guest:') && island?.rules) {
        if (!focus.following(part) && focus.aim(part, outside)) invalidate()
        return onTalk(part, point)
      }
      if(part.startsWith('stool:') && island?.rules){
        const id=part.split(':')[1]
        focus.aim(id,outside)
        invalidate()
        return onTalk(part,point)
      }
      if (part === 'foodCart' && island?.rules) {
        onTalk('cart', point)
        return
      }
      if (part === 'foodTree') {
        const nearest = growth.nearest(part,point,pointerType === 'touch' ? 24 : 13)
        if(nearest !== part) return onPick(Number(nearest.slice(5)),point)
        focus.aim(part,outside)
        invalidate()
        return onTalk(part,point)
      }
      if (part.startsWith('food') && anchors[part]) {
        focus.aim(part, outside)
        invalidate()
        if (island?.rules) onTalk(part,point)
        return
      }
      if (contact && island?.rules && ['food', 'grass', 'path'].includes(part)) {
        if (lifeScene.walkTo(contact.point.x, contact.point.z)) invalidate()
        return
      }
      if (part === 'food') return focusArea('food')
    }
    const radius = pointerType === 'touch' ? 23 : 12
    if (home.visible && ['sand', 'sea', 'starfish', 'grass', 'soil', 'cloud', 'rock'].includes(part)) {
      if (delivery.near(point, project, radius)) return onTalk('loot', point)
      if (
        birds.some(({ position }) => {
          const p = project(position.x, position.y, position.z)
          return Math.hypot(point.x - p.x, point.y - p.y) < radius
        })
      )
        return onTalk('gull', point)
    }
    if (part === 'sea') {
      if (contact && home.visible && !previousView) {
        waterTouch ??= createWaterTouch(scene, invalidate)
        waterTouch.touch(contact.point, outside, clock.elapsed, reduced())
        invalidate()
      }
      return
    }
    if (part === 'tree0' || part === 'tree1') {
      part = growth.nearest(part, point, pointerType === 'touch' ? 17 : 11)
    }
    if (/^plot[0-2]$/.test(part)) return onGarden(Number(part.slice(4)), point)
    if (/^fence\d$/.test(part)) part = 'fence'
    if (part.startsWith('flower')) return onGarden(Number(part.slice(6)), point)
    if (part.startsWith('apple')) return onPick(Number(part.slice(5)), point)
    onTalk(part, point)
  }
  // 玩家移动了相机就取消自动拉回。减少动态时没有逐帧时钟，给抱萝卜留一个静止瞬间。
  function endHarvest() {
    clearTimeout(harvestTimeout)
    harvestTimeout = undefined
    if (harvestAt == null) return
    harvestAt = null
    lifeScene.catReact('harvestEnd')
    if (returnToGarden && !indoors && home.visible && !previousView) focus.aim('garden', outside)
    returnToGarden = false
    invalidate()
  }
  function interrupt() {
    tables.manual()
    if (inCart) kitchen.manual()
    if (inRoom()) inside.manual()
    returnToGarden = false
    focus.release()
    onDrag()
  }
  const cancelInput = cameraInput(canvas, events.signal, {
    view: activeView,
    invalidate,
    hit,
    tap,
    project,
    editor,
    reduced,
    onDrag: interrupt,
    beginTool(point, pointerType) {
      if (previousView || !island?.rules || island.expedition) return
      if (inCart) return kitchen.beginTool(point, pointerType, hit)
      if (!indoors && canEdit && !editor.active()) return tables.begin(point, pointerType)
    },
    beginStroke(point) {
      if (inCart || isWorking(island) || previousView || !island?.rules || island.expedition) return
      const inside = inRoom()
      const part = inside ? 'room:cat' : 'cat'
      const contact = hit(point)
      if (contact?.part !== part) return
      const area = regionOf(contact)
      onTalk(part, point)
      return (x, y) => {
        const direction = { ...area, direction: x, down: y }
        if (inside !== inRoom() || previousView || reduced() || !island?.rules) return
        if (inside) room.react('stroke', direction)
        else lifeScene.catReact('stroke', direction)
        invalidate()
      }
    },
    beginEdit(point) {
      if (inCart || indoors || previousView || !canEdit || !home.visible) return false
      const part = hit(point)?.part
      if(lifeScene.patio.working||lifeScene.patio.locked())return false
      if (!editor.has(part)) return false
      if(lifeScene.patio.active)lifeScene.patio.clear()
      interrupt()
      endHarvest()
      outside.grab()
      editingOverview = false
      editor.begin(part, island)
      return editor.active()
    },
  })

  function changeStage() {
    tables.close()
    returnToGarden = false
    endHarvest()
    waterTouch?.clear()
    cancelInput()
    interrupt()
    moveFish(null)
    moveLoot(null)
    renderer.shadowMap.needsUpdate = true
    transition?.cancel()
    if (!reduced())
      transition = canvas.animate([{ opacity: 0.62 }, { opacity: 1 }], {
        duration: 240,
        easing: 'cubic-bezier(.2,.75,.3,1)',
      })
    invalidate()
  }

  // 房间中的通用陈设只在前台分帧构建，岛主的穿搭和升级设施等进门时再读取。
  let warmId
  function cancelWarmup() {
    if (warmId == null) return
    if (window.cancelIdleCallback) window.cancelIdleCallback(warmId)
    else clearTimeout(warmId)
    warmId = null
  }
  function warmup() {
    if (contextLost || indoors || inCart || document.hidden || warmId != null || navigator.deviceMemory <= 2)
      return
    const step = () => {
      warmId = null
      if (document.hidden || indoors || inCart) return
      room ??= createInterior()
      if (room.prepare()) warmup()
    }
    warmId = window.requestIdleCallback ? window.requestIdleCallback(step) : setTimeout(step, 110)
  }

  function releaseKitchen() {
    clearTimeout(retire)
    kitchen?.dispose()
    kitchen = null
  }

  // 一个画布只渲染一个场景。快速返回复用台面和猫咪，长时间离开释放纹理和几何体。
  function leaveCart() {
    generation++
    if (!inCart) return
    cancelInput()
    kitchen.release()
    inCart = false
    if (!isWorking(island) && !lifeScene.patio.working) lifeScene.kitchenTrip('food', true)
    changeStage()
    outside.focusArea('food')
    retire = setTimeout(releaseKitchen, navigator.deviceMemory <= 2 ? 3000 : 30000)
    warmup()
  }

  async function enterCart(serverNow) {
    if (inCart || indoors || !island?.rules || island.expedition || previousView || editor.active())
      return false
    const token = ++generation
    interrupt()
    endHarvest()
    focus.aim('foodCart', outside)
    invalidate()
    const [component] = await Promise.all([
      import('./kitchen/stage.js'),
      reduced() ? null : new Promise((resolve) => setTimeout(resolve, 730)),
    ])
    if (token !== generation || indoors || island.expedition || editor.active()) return false
    cancelWarmup()
    clearTimeout(retire)
    kitchen ??= component.createStage(renderer, {
      serverNow,
      onWork,
      onInstruction,
      onChef: (p) => onTalk('cart:chef', p),
    })
    kitchen.resize(width, height)
    kitchen.sync(island, true)
    inCart = true
    changeStage()
    kitchen.reset(reduced())
    return true
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  warmup()

  function changeFloor(level) {
    if (!inRoom()) return false
    if (room.floor === level) return true
    if (!room.setFloor(level)) return false
    inside.frame(level)
    changeStage()
    return true
  }

  return {
    invalidate,
    enterCart,
    leaveCart,
    kitchenFollow: () => inCart && kitchen.following,
    tableTool(kind, id, automatic = false) {
      if (inCart || indoors || previousView || !canEdit || editor.active() || island?.expedition) return false
      cancelInput()
      tables.sync(island)
      if (!tables.engage(kind, id, automatic)) return false
      invalidate()
      return true
    },
    kitchenTool(kind) {
      if (!inCart) return
      kitchen.engage(kind)
      invalidate()
    },
    kitchenShot(place) {
      if (!inCart) return
      kitchen.focus(place)
      invalidate()
    },
    serveMeal(meal) {
      if (inCart) kitchen.eat(meal)
      else if (inRoom()) {
        changeFloor(1)
        room.react('dinner', meal)
        focus.aim('table', inside, room)
      }
      invalidate()
    },
    deliver(id, instant = false) {
      if (indoors || inCart || previousView || editor.active() || !island?.rules || island.expedition)
        return false
      interrupt()
      endHarvest()
      if (!lifeScene.kitchenTrip(id, instant)) return false
      if (!instant) focus.aim(id === 'food' ? 'walk' : 'walkBack', outside)
      invalidate()
      return true
    },
    backdrop(open) {
      covered = open
      invalidate()
    },
    catReact(id) {
      if (previousView || island?.expedition) return
      let result
      if (inRoom()) room.react(id)
      else {
        if (id === 'harvest' && (lifeScene.patio.working||lifeScene.patio.locked()))return
        if (id === 'harvest') {
          clearTimeout(harvestTimeout)
          harvestAt = clock.elapsed
          returnToGarden = focus.aim('harvest', outside)
          // 仅在静止模式使用实时时钟，动态模式跟随游戏帧。
          harvestTimeout = undefined
        }
        result = lifeScene.catReact(id)
      }
      invalidate()
      return result
    },
    graphics(mode) {
      quality.choose(mode)
      resize()
    },
    changeFloor,
    get floor() {
      return room?.floor ?? 1
    },
    feedFish(id) {
      if (island?.expedition && !reduced()) {
        lifeScene.feedFish(id)
        invalidate()
      }
    },
    enterRoom() {
      if (indoors) return true
      if (!island || island.expedition || previousView || editor.active()) return false
      cancelWarmup()
      room ??= createInterior()
      room.sync(island, isDark)
      room.setFloor(1)
      inside.frame(1)
      indoors = true
      if (!reduced()) {
        const pose = inside.snapshot()
        inside.move({ scale: pose.scale * 1.08 }, true)
        inside.move(pose)
      }
      changeStage()
      return true
    },
    restoreRoom() {
      if (!inRoom() || !inside.restore(reduced())) return false
      interrupt()
      invalidate()
      return true
    },
    leaveRoom() {
      if (!indoors) return
      indoors = false
      changeStage()
    },
    react(id) {
      if (!inRoom()) return
      if (!changeFloor(room.floorOf(id))) return
      room.react(id)
      invalidate()
    },
    playBeach(id) {
      if (indoors || previousView || island?.expedition) return
      lifeScene.playBeach(id, reduced())
      invalidate()
    },
    focusArea,
    motion: lifeScene.motion,
    patio(id,index,kind,recipe){
      if(inCart||inRoom()||previousView||editor.active()||!island?.rules)return false
      const ok=lifeScene.visitPatio(id,index,kind,recipe)
      if(ok){
        focus.aim(id,outside)
        invalidate()
      }
      return ok
    },
    patioBusy:()=>lifeScene.patio.locked(),
    travel,
    lookAtPart(id) {
      tables.close()
      if (!inRoom() && !editor.active() && isArea(id)) return focusArea(id)
      returnToGarden = false
      if (previousView || editor.active() || island?.expedition) return false
      if (inRoom() && !changeFloor(room.floorOf(id))) return false
      const found = focus.aim(id, activeView(), inRoom() ? room : null)
      if (found) invalidate()
      return found
    },
    waterCrops() {
      if (reduced() || indoors || previousView || island?.expedition) return
      const plot = island?.plots?.findIndex(Boolean) ?? -1
      focus.burst(plot < 0 ? 'garden' : 'plots', clock.elapsed, 'water')
      invalidate()
    },
    burst(id, type) {
      if (reduced() || indoors || previousView || island?.expedition) return
      focus.burst(id, clock.elapsed, type)
      invalidate()
    },
    focus(mode, subject) {
      if (mode) {
        previousView ??= outside.snapshot()
        if (mode === 'rest' && subject === 'tent') {
          const tent = anchors.tent
          outside.focus(tent.localToWorld(zone.set(0, 0.62, 0)), 6.4, tent.rotation.y - 0.42, 0.49)
        } else {
          outside.reset(indoors || mode === 'album')
          outside.move(
            {
              yaw: mode === 'rest' ? -0.12 : 0,
              scale: 1 / (mode === 'rest' ? (width < height ? 0.96 : 1.045) : 0.94),
            },
            indoors || mode === 'album',
          )
        }
      } else if (previousView) {
        outside.move(previousView, indoors)
        previousView = null
        if (indoors) room.sync(island, isDark)
      }
      changeStage()
    },
    sync(state, serverTime, dark, conditions, own, seeds) {
      // 减少动态效果时按需绘制。装饰、切岛等存档变化也需要重绘一帧。
      canEdit = own
      if (inCart && island !== state) {
        kitchen.sync(state)
        dirty = true
      }
      if (inCart && reduced()) invalidate()
      if (inRoom() && (island !== state || isDark !== dark)) room.sync(state, dark)
      if (island?.expedition !== state.expedition) waterTouch?.clear()
      if (island !== state) {
        const diving = state.expedition === 'tide' || state.expedition === 'reef'
        outside.frame(diving, state.life?.house ?? 1, !!state.expedition)
        if (editor.active() && !own) {
          editingOverview = false
          editor.end(state)
        } else editor.sync(state)
        home.visible = !state.expedition
        dirty = true
        renderer.shadowMap.needsUpdate = true
      }
      if (island !== state) {
        if (!own || inCart || inRoom() || previousView) tables.close()
        else tables.sync(state)
      }
      if (lifeScene.sync(state, serverTime, dark, conditions, own, seeds)) {
        renderer.shadowMap.needsUpdate = true
        dirty = true
      }
      if (climate.sync(conditions, serverTime, dark)) dirty = true
      island = state
      if (isDark !== dark) dirty = true
      isDark = dark
      if (delivery.sync(state, serverTime, clock.elapsed, own)) dirty = true
      if (home.visible && growth.sync(state, serverTime)) dirty = true
      flowers.forEach((plant, i) => {
        const mark = !!state.username && !state.stolen?.[i]
        if (plant.sync(state.plots[i], serverTime, seeds, mark)) {
          renderer.shadowMap.needsUpdate = true
          dirty = true
        }
      })
      if (dirty) schedule()
    },
    occupants(people, host) {
      harbor.sync(people, host, clock.elapsed)
      invalidate()
    },
    edit(id) {
      if (!id) {
        if (editingOverview) {
          const { x, z } = outside.center
          outside.focusArea(nearestIsland(x, z))
        }
        editingOverview = false
        editor.end(island)
      } else if (canEdit && !indoors && !previousView) {
        interrupt()
        endHarvest()
        editor.begin(id, island)
        editingOverview = editor.active()
        // 菜单进入时从高处看到整圈泊位。长按直接拖动时保留按下瞬间的相机。
        if (editingOverview) {
          const { x, z } = editor.current()
          outside.focusArea(nearestIsland(x, z), true)
        }
      }
    },
    summon() {
      invalidate()
      return lifeScene.summon()
    },
    rotateItem: editor.rotate,
    makeRoom: editor.makeRoom,
    dropApple(index) {
      if(!inCart&&!inRoom()&&!previousView&&!editor.active()&&index>=12)lifeScene.visitPatio('foodTree',0,'pick')
      return growth.drop(index, clock.elapsed, reduced())
    },
    zoom(ratio) {
      interrupt()
      activeView().zoom(ratio)
      invalidate()
    },
    rotate(value, pitch = 0) {
      interrupt()
      activeView().rotate(value, pitch)
      invalidate()
    },
    pan(x, y) {
      interrupt()
      activeView().gesture({ x: 0, y: 0 }, { x: -x * width, y: -y * height }, 1, 0, false)
      invalidate()
    },
    sail() {
      interrupt()
      const { x, z } = anchors.boat.position
      outside.focusArea(nearestIsland(x, z))
      voyage.start()
      invalidate()
    },
    reset(newIsland = false) {
      tables.close()
      interrupt()
      endHarvest()
      if (inCart && !newIsland) {
        kitchen.reset(reduced())
        invalidate()
        return
      }
      if (newIsland) {
        generation++
        inCart = false
        releaseKitchen()
        // 换岛时不沿用上一位岛主屋内的取景、灯光和临时互动。
        indoors = false
        previousView = null
        waterTouch?.clear()
        inside.frame(1)
        room?.dispose()
        room = null
        warmup()
        clock.room = 0
        renderer.shadowMap.needsUpdate = true
      }
      if (!inRoom()) voyage.reset()
      activeView().reset()
      invalidate()
    },
    photo() {
      setFurFrame(renderer, reduced() ? 0 : inRoom() ? clock.room : clock.elapsed, quality.quality)
      lens.render(activeScene(), activeView(), quality.quality, inCart ? 0.38 : 1)
      return canvas.toDataURL('image/png')
    },
    dispose() {
      generation++
      releaseKitchen()
      clearTimeout(harvestTimeout)
      cancelWarmup()
      waterTouch?.clear()
      cancelInput()
      transition?.cancel()
      room?.dispose()
      cancelAnimationFrame(frame)
      observer.disconnect()
      events.abort()
      scene.traverse((obj) => {
        obj.geometry?.dispose()
        obj.material?.map?.dispose()
        obj.material?.dispose()
        if (obj.isInstancedMesh) obj.dispose()
      })
      texture.dispose()
      sun.shadow.dispose()
      lens.dispose()
      lifeScene.dispose()
      renderer.dispose()
    },
  }
}
