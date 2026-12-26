import * as T from 'three'
import { batch, cylinder, group, oval, place, randomSequence, partOfHit } from './shapes.js'
import { makeIsland, plotX, flower } from './island.js'
import { makeThrone } from './royal.js'
import { makeDecoration } from './decorations.js'
import { makeSea } from './sea.js'
import { createGrowth } from './growth.js'
import { createClimate } from './climate.js'
import { createDelivery } from './gull.js'
import { createLifeScene } from './lifeScene.js'
import { createHarbor } from './harbor.js'
import { createEditor } from './layout.js'
import { createCamera } from './camera.js'
import { cameraInput } from './cameraInput.js'
import { createFocus } from './cameraFocus.js'
import { createWaterTouch } from './cameraWater.js'
import { createInterior } from './interior.js'

const locations = {
  throne: [-1.78, 0.62, 2.2, 0],
  tent: [-2.27, 0.622, 1.12, 0.24],
  balloons: [-1.13, 0.62, 0.71, 0.2],
  windmill: [3.72, 0.62, 0.69, -0.34],
  boat: [3.78, 0.055, 4.32, -0.38],
}

function buildDecorations(scene) {
  return Object.entries(locations).map(([id, position]) => {
    const parts = id === 'throne' ? makeThrone() : makeDecoration(id)
    const rotor = parts.getObjectByName('rotor')
    if (rotor) rotor.removeFromParent()
    const obj = place(scene, batch(parts), ...position)
    if (rotor) {
      const origin = rotor.position.clone()
      rotor.position.setScalar(0)
      obj.add(batch(rotor))
      obj.children[0].position.copy(origin)
    }
    obj.visible = false
    obj.userData.part = id
    return { id, obj, amount: 0, defaultPose: [position[0], position[2], T.MathUtils.radToDeg(position[3])] }
  })
}

function nightLights(scene, house, positions) {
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
    if (i === 0) lamp.position.z += 0.36
    lamp.scale.setScalar(i === 0 ? 2.6 : 1.23)
    const parent = i === 0 ? scene : house
    parent.add(lamp)
  })
  material.opacity = 0
  return material
}

function atmosphere(scene, house, chimney, birds) {
  const rng = randomSequence(72)
  const clouds = [
    [-8.6, -7, 1.34],
    [8.2, -8, 1.42],
    [-9.6, 7, 1.48],
    [9, 8, 1.1],
    [-14, -1, 1.7],
    [14, 1, 1.3],
    [0, -15, 1.8],
    [3, 17, 2.2],
  ].map(([x, z, s]) => {
    const root = new T.Group()
    for (let j = 0; j < 9; j++) {
      const r = 0.44 + rng() * 0.4
      oval(root, 0xffffff, (rng() - 0.5) * 2.7, rng() * 0.35, rng() - 0.5, r * 1.22, r * 0.77, r)
    }
    const cloud = place(scene, batch(root), x, 1.62, z)
    cloud.userData.part = 'cloud'
    cloud.castShadow = cloud.receiveShadow = false
    cloud.scale.setScalar(s)
    return { cloud, x }
  })
  const smoke = Array.from({ length: 5 }, () => {
    const obj = new T.Mesh(
      new T.SphereGeometry(1, 10, 7),
      new T.MeshBasicMaterial({ color: 0xfff9ee, transparent: true, depthWrite: false })
    )
    obj.userData.part = 'smoke'
    house.add(obj)
    return obj
  })
  for (let i = 0; i < 5; i++) {
    const body = group(scene, 0, 0, 0)
    oval(body, 0xfffafa, 0, 0, 0, 0.15, 0.065, 0.072)
    oval(body, 0xffffff, 0.12, 0.055, 0, 0.071)
    cylinder(body, 0xff9b20, 0.21, 0.05, 0, 0.006, 0.037, 0.105, 6).rotation.z = -Math.PI / 2
    for (const side of [-1, 1]) {
      const wing = group(body, 0, 0.015, 0)
      oval(wing, 0xfffff1, 0, 0, side * 0.148, 0.099, 0.034, 0.229)
      oval(wing, 0x47627a, -0.03, -0.04, side * 0.347, 0.055, 0.022, 0.136).rotation.x = side * 0.38
    }
    body.userData.part = 'gull'
    birds.push(body)
  }
  return (time, wind, breeze, homeVisible) => {
    clouds.forEach(({ cloud, x }, i) => {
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
    birds.forEach((bird, i) => {
      const angle = time * 0.115 + i * 0.24 + (i > 2 ? 2.99 : 0.1)
      bird.position.set(
        Math.sin(angle) * (6.7 + i * 0.29),
        1.4 + Math.sin(angle * 3 + i * 0.7) * 0.32,
        -Math.cos(angle) * 5.15
      )
      bird.rotation.y = -angle
      bird.rotation.z = Math.cos(3 * angle) * 0.13
      const lift = Math.max(0, Math.sin(time * 0.8 + i * 0.74)) * 0.58 * Math.sin(time * 6.7 + i)
      bird.children[3].rotation.x = 0.24 + lift
      bird.children[4].rotation.x = -0.24 - lift
    })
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

function createVoyage(scene, boat) {
  const origin = boat.position.clone()
  const heading = boat.rotation.y
  const wake = group(scene, origin.x, 0.028, origin.z, heading)
  wake.visible = false
  const foam = new T.MeshBasicMaterial({ color: 0xe3ffff, transparent: true, depthWrite: false })
  const trail = new T.SphereGeometry(1, 10, 6)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const bubble = place(wake, new T.Mesh(trail, foam), 0, 0, side * (0.19 + 0.105 * i), side * 0.25)
      bubble.scale.set(0.39 - i * 0.035, 0.014, 0.071 - i * 0.01)
      bubble.raycast = () => {}
    }
  }
  let departure = null
  return {
    start() {
      if (departure === null && boat.visible) departure = performance.now()
    },
    reset() {
      departure = null
      boat.position.copy(origin)
      boat.rotation.set(0, heading, 0)
      wake.visible = false
    },
    tick(now, time, still, amount) {
      const progress = departure === null ? 0 : still ? 1 : T.MathUtils.clamp((now - departure) / 800, 0, 1)
      boat.visible = amount > 0 && progress < 1
      wake.visible = boat.visible && progress > 0
      if (!boat.visible) return
      const distance = progress * (1.4 + 8.6 * progress)
      boat.position.x = origin.x + distance * Math.cos(heading)
      boat.position.z = origin.z - distance * Math.sin(heading)
      boat.position.y = origin.y + Math.cos(time * 1.72) * 0.049 + 0.079 * Math.sin(progress * Math.PI)
      boat.rotation.z = Math.sin(time * 1.72) * 0.06 + 0.115 * Math.sin(progress * Math.PI)
      if (wake.visible) {
        const stretch = Math.min(1, distance / 2.8)
        wake.position.set(boat.position.x, 0.025, boat.position.z)
        wake.scale.setScalar(stretch)
        foam.opacity = 0.79 * (1 - T.MathUtils.smoothstep(progress, 0.68, 1))
        wake.children.forEach((bubble, i) => {
          bubble.position.x = -0.54 - (i % 5) * 0.56 + 0.09 * Math.sin(i + progress * 22)
        })
      }
    },
    marker(project) {
      if (!boat.visible || departure !== null || boat.scale.x < 0.99) return null
      return project(origin.x + 0.08, origin.y + 2.02, origin.z + 0.03)
    },
  }
}

export function createScene(
  canvas,
  { reduced, onMove, onGarden, onTalk, onPick, onDrag, onLootMove, onBoatMove, onEdit, onFishMove }
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'low-power',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new T.Scene()
  const outside = createCamera()
  const inside = createCamera(true)
  const camera = outside.camera
  const hemi = new T.HemisphereLight(0xfffcff, 0xffdfdf, 1.93)
  const sun = new T.DirectionalLight(0xfff2d6, 2.25)
  sun.position.set(-6, 10, 5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -8, right: 8, bottom: -8, top: 8, near: 0.5, far: 27 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.022
  sun.shadow.bias = -0.00028
  sun.shadow.radius = 3
  const rim = new T.DirectionalLight(0xd8faff, 0.73)
  rim.position.set(4, 3, -5)
  scene.add(hemi, sun, rim)
  const updateSea = makeSea(scene)
  const home = new T.Group()
  scene.add(home)
  const { chimney, kitten, lamps, apples, fixtures } = makeIsland(home)
  const house = home.getObjectByName('houseAnchor')
  const focus = createFocus(scene, fixtures, kitten)
  const growth = createGrowth(scene, apples, renderer, project)
  const ray = new T.Raycaster()
  const glow = nightLights(home, house, lamps)
  const bounce = new T.Color(0xfff1da)
  const birds = []
  const updateAir = atmosphere(scene, house, chimney, birds)
  const decorations = buildDecorations(home)
  const voyage = createVoyage(home, decorations.find((d) => d.id === 'boat').obj)
  const delivery = createDelivery(home, birds)
  const climate = createClimate(scene, hemi, sun, rim, glow)
  const lifeScene = createLifeScene(scene, kitten)
  const harbor = createHarbor(home)
  const editor = createEditor(home, [...fixtures, ...decorations], camera, canvas, onEdit, () => {
    invalidate()
    renderer.shadowMap.needsUpdate = true
  })
  const moveFish = marker(onFishMove)
  const moveLoot = marker(onLootMove)
  const moveBoat = marker(onBoatMove)
  const flowers = plotX.map((x, index) => {
    const kinds = {}
    for (const kind of ['daisy', 'tulip', 'sunflower']) {
      const plant = place(home, flower(kind), x, 0.806, 1.36)
      plant.userData.part = 'flower' + index
      plant.visible = false
      kinds[kind] = plant
    }
    return kinds
  })
  const clock = { last: performance.now(), elapsed: 0, gust: 0, room: 0 }
  let room, previousView, island, transition, waterTouch
  let changed = false,
    indoors = false,
    width = 1,
    height = 1,
    frame = null
  let night = 0,
    catTime = -2,
    canEdit = false,
    dirty = true,
    isDark = false
  // 相册和陪伴总是显示外景，退出时仍回到原来的室内机位。
  const inRoom = () => indoors && !previousView
  const activeView = () => (inRoom() ? inside : outside)
  const activeScene = () => (inRoom() ? room.scene : scene)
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
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(4200000 / (width * height))))
    renderer.setSize(width, height, false)
    invalidate()
  }

  // 同一帧内合并多个编辑、缩放或同步请求。静态模式不空转。
  function schedule() {
    if (!document.hidden && frame === null) frame = requestAnimationFrame(draw)
  }

  function invalidate() {
    dirty = true
    schedule()
  }

  function draw(now) {
    frame = null
    const dt = T.MathUtils.clamp((now - clock.last) / 1000, 0, 0.05)
    const still = reduced()
    if (!still) schedule()
    const ease = still ? 1 : 1 - Math.exp(-dt * 11)
    clock.last = now
    if (still && !dirty) return
    if (still) transition?.cancel()
    if (inRoom()) {
      if (!still) clock.room += dt
      room.tick(clock.room, dt, still)
      focus.follow(inside)
      if (inside.tick(dt, still) || dirty) onMove(null, inside.changed())
      dirty = false
      renderer.render(room.scene, inside.camera)
      return
    }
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
    updateAir(time, wind, breeze, home.visible)
    delivery.tick(time, still)
    lifeScene.tick(time, dt, still, catTime)
    harbor.tick(time, still)
    focus.follow(outside)
    if (outside.tick(dt, still) || dirty) {
      changed = outside.changed()
      onMove(changed ? null : project(2, island?.plots.some(Boolean) ? 1.97 : 1.45, 1.36), changed)
    }
    dirty = false
    focus.tick(time, still, outside.pixelSize)
    waterTouch?.tick(time, still)
    // 夜里靠近时模拟相机适应暗部，收窄灯晕，保留脸部和服饰的颜色。
    const close = T.MathUtils.smoothstep(outside.magnification, 1.55, 4.2)
    hemi.intensity += (0.61 * night + 0.38 * cloud) * close
    hemi.color.lerp(bounce, 0.56 * night * close)
    glow.opacity *= 1 - 0.78 * close
    updateSea(breeze, night, cloud, wind, snow)
    const pins = home.visible && !changed
    moveLoot(pins ? delivery.marker(project) : null)
    moveFish(pins && island?.life?.biteAt ? project(0.71, 1.22, 4.87) : null)
    moveBoat(pins ? voyage.marker(project) : null)
    renderer.render(scene, camera)
  }

  const events = new AbortController()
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
    { signal: events.signal }
  )
  // 拾取仅遍历当前画面。家具、隐藏的树木、编辑辅助线和雨雪不会穿透另一场景。
  function hit(point) {
    const visible = []
    activeScene().traverseVisible((obj) => {
      if (obj.isMesh && !obj.isInstancedMesh) visible.push(obj)
    })
    ray.setFromCamera({ x: (2 * point.x) / width - 1, y: 1 - (2 * point.y) / height }, activeView().camera)
    for (const intersection of ray.intersectObjects(visible, false)) {
      const part = partOfHit(intersection)
      if (part) return { part, point: intersection.point }
    }
  }

  function tap(point, pointerType) {
    const contact = hit(point)
    let part = contact?.part || 'sea'
    if (inRoom()) {
      if (part.startsWith('room:')) onTalk(part, point)
      return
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
    if (part.startsWith('plot')) return onGarden(Number(part.slice(4)), point)
    if (part.startsWith('flower')) return onGarden(Number(part.slice(6)), point)
    if (part.startsWith('apple')) return onPick(Number(part.slice(5)), point)
    if (part === 'cat') catTime = clock.elapsed
    onTalk(part, point)
  }
  function interrupt() {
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
    beginEdit(point) {
      if (indoors || previousView || !canEdit) return false
      const part = hit(point)?.part
      if (!editor.has(part)) return false
      interrupt()
      outside.grab()
      editor.begin(part, island)
      return editor.active()
    },
  })

  function changeStage() {
    waterTouch?.clear()
    cancelInput()
    interrupt()
    moveBoat(null)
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
    if (indoors || document.hidden || warmId != null || navigator.deviceMemory <= 2) return
    const step = () => {
      warmId = null
      if (document.hidden || indoors) return
      room ??= createInterior()
      if (room.prepare()) warmup()
    }
    warmId = window.requestIdleCallback ? window.requestIdleCallback(step) : setTimeout(step, 110)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  warmup()

  return {
    invalidate,
    enterRoom() {
      if (indoors) return true
      if (!island || island.expedition || previousView || editor.active()) return false
      cancelWarmup()
      room ??= createInterior()
      room.sync(island, isDark)
      indoors = true
      if (!reduced()) {
        const pose = inside.snapshot()
        inside.move({ scale: pose.scale * 1.08 }, true)
        inside.move(pose)
      }
      changeStage()
      return true
    },
    leaveRoom() {
      if (!indoors) return
      indoors = false
      changeStage()
    },
    react(id) {
      if (!inRoom()) return
      room.react(id)
      invalidate()
    },
    playBeach(id) {
      if (indoors || previousView || island?.expedition) return
      lifeScene.playBeach(id, reduced())
      invalidate()
    },
    lookAtPart(id) {
      if (previousView || editor.active() || island?.expedition) return false
      const found = focus.aim(id, activeView(), inRoom() ? room : null)
      if (found) invalidate()
      return found
    },
    burst(id) {
      if (reduced() || indoors || previousView || island?.expedition) return
      focus.burst(id, clock.elapsed)
      invalidate()
    },
    focus(mode) {
      if (mode) {
        previousView ??= outside.snapshot()
        outside.reset(indoors || mode === 'album')
        outside.move(
          {
            yaw: mode === 'rest' ? -0.12 : 0,
            scale: 1 / (mode === 'rest' ? (width < height ? 0.96 : 1.045) : 0.94),
          },
          indoors || mode === 'album'
        )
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
      if (inRoom() && (island !== state || isDark !== dark)) room.sync(state, dark)
      if (island?.expedition !== state.expedition) waterTouch?.clear()
      if (island !== state) {
        if (editor.active() && !own) editor.end(state)
        else editor.sync(state)
        home.visible = !state.expedition
        dirty = true
        renderer.shadowMap.needsUpdate = true
      }
      if (lifeScene.sync(state, serverTime, dark, conditions, own, seeds)) {
        renderer.shadowMap.needsUpdate = true
        dirty = true
      }
      if (climate.sync(conditions)) dirty = true
      island = state
      if (isDark !== dark) dirty = true
      isDark = dark
      if (delivery.sync(state, serverTime, clock.elapsed, own)) dirty = true
      if (home.visible && growth.sync(state, serverTime)) dirty = true
      state.plots.forEach((plot, i) => {
        for (const [kind, obj] of Object.entries(flowers[i])) {
          const visible = kind === plot?.kind
          if (obj.visible !== visible) {
            obj.visible = visible
            renderer.shadowMap.needsUpdate = true
            dirty = true
          }
          if (!visible) continue
          const duration = seeds[kind].seconds * 1000
          const scale = 1 - 0.77 * T.MathUtils.clamp((plot.readyAt - serverTime) / duration, 0, 1)
          if (obj.scale.x !== scale) {
            obj.scale.setScalar(scale)
            dirty = true
          }
        }
      })
      if (dirty) schedule()
    },
    occupants(people, host) {
      harbor.sync(people, host, clock.elapsed)
      invalidate()
    },
    edit(id) {
      if (!id) editor.end(island)
      else if (canEdit && !indoors && !previousView) {
        interrupt()
        editor.begin(id, island)
      }
    },
    summon() {
      invalidate()
      return lifeScene.summon()
    },
    rotateItem: editor.rotate,
    dropApple(index) {
      return growth.drop(index, clock.elapsed, reduced())
    },
    zoom(ratio) {
      onDrag()
      activeView().zoom(ratio)
      invalidate()
    },
    rotate(value, pitch = 0) {
      onDrag()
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
      outside.reset()
      voyage.start()
      invalidate()
    },
    reset(newIsland = false) {
      interrupt()
      if (newIsland) {
        // 换岛时不沿用上一位岛主屋内的取景、灯光和临时互动。
        indoors = false
        previousView = null
        waterTouch?.clear()
        inside.reset(true)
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
      renderer.render(activeScene(), activeView().camera)
      return canvas.toDataURL('image/png')
    },
    dispose() {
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
      sun.shadow.dispose()
      renderer.dispose()
    },
  }
}
