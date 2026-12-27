import * as T from 'three'
import regions from '../decor/regions.json' with { type: 'json' }
import { bridgePoint } from './gardenBridge.js'
import { plotX } from './island.js'

const posts = regions.obstacles.filter((mark) => mark.tag === 'festoon:food').map(({ x, z, radius }) => {
  const r = radius + 0.1
  return new T.Box3(new T.Vector3(x - r, 0, z - r), new T.Vector3(x + r, regions.islands.food.y + 1.64, z + r))
})

function guestPhase(guest) {
  const { phase, aboard, seated } = guest.userData
  if (aboard) return 'boat'
  if (phase === 'leave' && seated) return 'dining'
  if (phase === 'arrive' || phase === 'seat' || phase === 'leave') return 'walk'
  return phase === 'menu' ? 'menu' : 'dining'
}

// 小屋与果树都能移动，取景和收获粒子使用场景中的实际位置。
export function createFocus(scene, anchors, kitten, patio) {
  const { plots, garden } = anchors
  const point = new T.Vector3()
  const bounds = new T.Box3()
  const size = new T.Vector3()
  let tracking, phase, serving, transition = 0
  const center = new T.Vector3()

  function outdoor(id, aspect = 1) {
    if (id.startsWith('guest:')) {
      const guest = scene.getObjectByName(id)
      if (!guest?.visible) return
      const rabbit = id === 'guest:rabbit'
      const small = id === 'guest:penguin'
      const moving = guestPhase(guest) === 'walk'
      return {
        point: guest.localToWorld(point.set(0, rabbit ? 0.46 : small ? 0.36 : 0.4, 0)),
        size: moving ? 2.45 : rabbit ? 1.8 : small ? 1.55 : 1.69,
        yaw: guest.rotation.y - 0.28,
        pitch: moving ? 0.64 : 0.27,
      }
    }
    if (id.startsWith('bed:')) {
      const bed = scene.getObjectByName(id)
      if (bed?.visible && garden.visible)
        return {
          point: bed.localToWorld(point.set(0, 0.32, 0)),
          size: 2.7,
          yaw: garden.rotation.y - 0.19,
          pitch: 0.75,
        }
    }
    if (id === 'harvest') {
      const bridge = garden.userData.bridge
      if (!bridge || !garden.visible) return
      bridgePoint(bridge, point, 0.158)
      point.y += 0.418
      return { point, size: 1.68, yaw: bridge.face, pitch: 0.296 }
    }
    if (id === 'garden' && garden.visible)
      return {
        point: garden.localToWorld(point.set(0, 0.65, 0)),
        size: 3.45,
        yaw: garden.rotation.y - 0.19,
        pitch: 0.87,
      }
    if (id === 'walk' || id === 'walkBack')
      return {
        point: kitten.localToWorld(point.set(0, 0.42, 0)),
        size: 3.43,
        yaw: id === 'walk' ? 0.81 : -0.73,
        pitch: 0.39,
      }
    if (id === 'cat' && patio?.serving) {
      // 端汤时同时留出托盘和后排顾客的高度，避免竖耳被画面上沿裁掉。
      return { point: kitten.localToWorld(point.set(0, 0.62, 0)), size: 2.12, yaw: -0.09, pitch: 0.285 }
    }
    if (id === 'cat')
      return { point: kitten.localToWorld(point.set(0, 0.38, 0.02)), size: 1.68, yaw: -0.09, pitch: 0.32 }
    if (id === 'plots' || /^plot[0-2]$/.test(id))
      return {
        point: plots.localToWorld(point.set(plotX[Number(id.at(-1))] ?? 0, 0.4, 0)),
        size: 3.5,
        yaw: plots.rotation.y,
        pitch: 0.8,
      }
    const anchor = anchors[id]
    if (!anchor?.visible) return
    if (id.startsWith('food')) {
      const tree = id === 'foodTree'
      const cart = id === 'foodCart'
      return {
        point: anchor.localToWorld(point.set(0, tree ? 1.18 : cart ? 1.01 : id.startsWith("foodTable") ? 0.63 : 0.45, 0)),
        size: tree ? 4.1 : cart ? 3.4 : 2.35,
        yaw: anchor.rotation.y + 0.29,
        pitch: tree ? 0.38 : 0.52,
      }
    }
    const house = id === 'house'
    // 横屏在屋脊上方给天气栏留白，长竖屏则用更多宽度展示立面。
    const height = house ? anchor.userData.chimney.y * 0.53 : 1.05
    const fit = 0.75 + 0.25 * T.MathUtils.smoothstep(aspect, 0.48, 0.61)
    return {
      point: anchor.localToWorld(point.set(0, height, 0)),
      size: house ? Math.max(5.25, (anchor.userData.chimney.y + 2.55) * fit) : 3.35,
      yaw: anchor.rotation.y + (house ? 0.32 : 0.16),
      pitch: 0.41,
    }
  }

  // 用户布置后，拉近的地块前可能有树冠、阳伞或另一栋楼。只在主动取景时试几条视线。
  // 使用模型的包围盒，不对数十万个三角形做逐帧拾取。
  const sightline = new T.Ray()
  const box = new T.Box3()
  function avoidObstacles(key, shot) {
    const harvest = key === 'harvest'
    const plot = key === 'plots' || /^plot[0-2]$/.test(key)
    const subject = plot ? plots : garden
    const guest = key.startsWith('guest:')
    if (!plot && !harvest && !guest && key !== 'garden' && !key.startsWith('bed:')) return
    const blockers = guest ? [...posts] : []
    for (const obj of Object.values(anchors)) {
      if (!obj.visible || (!guest && obj === subject) || obj.parent !== subject.parent) continue
      obj.updateWorldMatrix(true, true)
      obj.traverseVisible((part) => {
        if (!part.isMesh || part.material.transparent || part.isInstancedMesh) return
        const geometry = part.geometry
        if (!geometry.boundingBox) geometry.computeBoundingBox()
        box.copy(geometry.boundingBox).applyMatrix4(part.matrixWorld)
        if (box.max.y > shot.point.y - 0.22 && !box.containsPoint(shot.point)) blockers.push(box.clone())
      })
    }
    const points =
      key === 'plots'
        ? plotX.map((x) => plots.localToWorld(new T.Vector3(x * 1.19, 0.39, 0)))
        : harvest || guest
          ? [shot.point, shot.point.clone().setY(shot.point.y - 0.22)]
          : [shot.point]
    let best = Infinity,
      yaw = shot.yaw,
      pitch = shot.pitch
    // 跟拍顾客只在正面选择视线，避开玩家移到桌旁的树冠与建筑。
    const angles = guest ? [0, 0.56, -0.45, 1.01, -0.78, 1.34] : [0, 0.46, -0.46, Math.PI, 1.57, -1.57]
    for (const raise of [0, 0.22, 0.4]) {
      for (const offset of angles) {
        const angle = shot.yaw + offset
        const tilt = Math.min(1.26, shot.pitch + raise)
        sightline.direction.set(
          Math.sin(angle) * Math.cos(tilt),
          Math.sin(tilt),
          Math.cos(angle) * Math.cos(tilt),
        )
        let cost = Math.abs(offset) + raise * 7
        if (cost >= best) continue
        for (const p of points) {
          sightline.origin.copy(p)
          if (blockers.some((bounds) => sightline.intersectsBox(bounds))) cost += 8
        }
        if (cost >= best) continue
        best = cost
        yaw = angle
        pitch = tilt
        if (!best) return
      }
    }
    shot.yaw = yaw
    shot.pitch = pitch
    if (harvest) garden.userData.bridge.face = yaw
  }

  function indoor(id, room, view) {
    if (id === 'table') return { point: point.set(0.2, 1.06, -1.22), size: 2.11, yaw: 0.32, pitch: 0.31 }
    if (id === 'watch') {
      const tank = room.scene.getObjectByName('room:aquarium')
      if (!tank?.visible) return
      tank.getWorldPosition(point)
      const { cat, yaw, pitch } = tank.userData.spot
      point.x = (point.x + cat[0]) / 2
      point.y += 0.039
      point.z = (point.z + cat[2]) / 2
      return { point, size: 2.83, yaw, pitch }
    }
    const object = room.scene.getObjectByName('room:' + id)
    if (!object?.visible) return
    if (id === 'grow' || id === 'greenhouse')
      return { point: object.localToWorld(point.set(0, 0.56, 0)), size: 2.35, yaw: 0.45, pitch: 0.44 }
    if (id === 'aquarium')
      return { point: object.localToWorld(point.set(0, 0.38, 0)), size: 1.5, yaw: 0.34, pitch: 0.2 }
    if (id === 'cat') {
      // 宽屏底部的任务提示会盖住猫爪和汤碗，让它们在提示上方完整入镜。
      const wide = T.MathUtils.smoothstep(view.aspect, 0.58, 0.95)
      return {
        point: object.localToWorld(point.set(0, 0.56 - 0.27 * wide, 0.02)),
        size: 1.88 + 0.41 * wide,
        yaw: 0.22,
        pitch: 0.45,
      }
    }
    bounds.setFromObject(object).getSize(size)
    const frame = T.MathUtils.clamp(Math.max(size.x, size.y, size.z) * 1.8, 1.65, 5)
    return { point: bounds.getCenter(point), size: frame, yaw: id === 'stove' ? 0.82 : 0.5, pitch: 0.53 }
  }

  // 一次绘制完成的小金星。跳跃和收束都只由场景时间驱动，不增加定时器。
  const stars = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 18)
  const dummy = new T.Object3D()
  const color = new T.Color()
  for (let i = 0; i < stars.count; ++i) stars.setColorAt(i, color.set([0xffcf4a, 0xfff7c9, 0x86ffe9][i % 3]))
  stars.raycast = () => {}
  stars.frustumCulled = false
  stars.visible = false
  scene.add(stars)
  let birth = 0,
    effect = 'reward'

  return {
    aim(id, view, room) {
      const key = id.replace(/^room:/, '')
      const shot = room ? indoor(key, room, view) : outdoor(key, view.aspect)
      if (!shot) return false
      if (!room) avoidObstacles(key, shot)
      const guest = key.startsWith('guest:') && scene.getObjectByName(key)
      tracking = guest || (['cat', 'walk', 'walkBack'].includes(key)
        ? room ? room.scene.getObjectByName('room:cat') : kitten
        : null)
      phase = guest ? guestPhase(guest) : null
      serving = !room && key === 'cat' ? patio?.serving : undefined
      transition = 0
      if (tracking) tracking.worldToLocal(center.copy(shot.point))
      view.focus(shot.point, shot.size, shot.yaw, shot.pitch, !!guest)
      return true
    },
    release() {
      tracking = null
      phase = null
    },
    following: (id) => tracking?.name === id,
    follow(view, dt = 0) {
      if (!tracking) return
      if (!tracking.visible) {
        if (phase) view.focusArea('food')
        this.release()
        return
      }
      if (serving !== undefined && serving !== patio.serving) return this.aim('cat', view)
      // 过桥、转身时镜头仅平移。靠岸、看餐牌、落座后等朝向稳定再选一次视线。
      if (phase) {
        transition = phase === guestPhase(tracking) ? 0 : transition + dt
        if (transition >= 0.26) return this.aim(tracking.name, view)
      }
      view.move(tracking.localToWorld(point.copy(center)), false, !!phase)
    },
    burst(id, time, type) {
      const shot = outdoor(id)
      if (!shot) return
      const mode = type || 'reward'
      if (mode !== effect) {
        effect = mode
        const palette =
          mode === 'reward'
            ? [0xffcf4a, 0xfff7c9, 0x86ffe9]
            : mode === 'water'
              ? [0x4dbdff, 0xc3faff, 0x83dfff]
              : [0x9eef5e, 0xffdf81, 0xb2e942]
        for (let i = 0; i < stars.count; i++) stars.setColorAt(i, color.set(palette[i % 3]))
        stars.instanceColor.needsUpdate = true
      }
      stars.position.copy(shot.point)
      if (id === 'house') stars.position.y += 1
      stars.visible = true
      birth = time
    },
    tick(time, still, pixelSize) {
      if (!stars.visible) return
      const t = (time - birth) / 0.77
      if (still || t >= 1) {
        stars.visible = false
        return
      }
      stars.scale.setScalar(T.MathUtils.clamp(pixelSize * 95, 0.32, 1.8))
      for (let i = 0; i < stars.count; ++i) {
        const a = i * 2.4
        const radius = (effect === 'water' ? 0.89 : effect === 'seed' ? 0.205 : 0.4) + 0.12 * Math.cos(i * 3)
        const travel = effect === 'water' ? 0.22 + t * 0.85 : 0.1 + t * (2 - t)
        const height =
          effect === 'water'
            ? 0.94 * (1 - t * t) + 0.19 * Math.cos(i * 3) - 0.2
            : t * (2.35 + 0.42 * Math.sin(i * 5) - 2.1 * t) * (effect === 'seed' ? 0.65 : 1)
        dummy.position.set(Math.cos(a) * radius * travel, height, Math.sin(a) * radius * travel)
        const r = (0.043 + 0.015 * Math.sin(i)) * Math.sin(Math.PI * Math.sqrt(t))
        dummy.scale.set(r, r * 1.8, r)
        dummy.rotation.set(t * 3, a + t * 5, a + t * 4)
        if (effect === 'water') dummy.rotation.set(0.15 * t, a, 0.23 * t)
        dummy.updateMatrix()
        stars.setMatrixAt(i, dummy.matrix)
      }
      stars.instanceMatrix.needsUpdate = true
    },
  }
}
