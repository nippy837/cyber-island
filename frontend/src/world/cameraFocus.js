import * as T from 'three'
import { plotX } from './island.js'

// 小屋与果树都能移动，取景和收获粒子使用场景中的实际位置。
export function createFocus(scene, fixtures, kitten) {
  const anchors = new Map(fixtures.map(({ id, obj }) => [id, obj]))
  const point = new T.Vector3()
  const bounds = new T.Box3()
  const size = new T.Vector3()
  let tracking
  const center = new T.Vector3()

  function outdoor(id) {
    if (id.startsWith('bed:')) {
      const bed = scene.getObjectByName(id)
      if (bed?.visible)
        return { point: bed.localToWorld(point.set(0, 0.32, 0)), size: 2.7, yaw: -0.37, pitch: 0.75 }
    }
    if (id === 'garden') return { point: point.set(-4.72, 0.65, -3.12), size: 3.45, yaw: -0.37, pitch: 0.87 }
    if (id === 'cat')
      return { point: kitten.localToWorld(point.set(0, 0.38, 0.02)), size: 1.68, yaw: -0.09, pitch: 0.32 }
    if (id === 'plots' || /^plot[0-2]$/.test(id))
      return {
        point: point.set(plotX[Number(id.at(-1))] ?? plotX[1], 1.02, 1.36),
        size: 3.5,
        yaw: 0,
        pitch: 0.8,
      }
    const anchor = anchors.get(id)
    if (!anchor?.visible) return
    const house = id === 'house'
    const height = house ? anchor.userData.chimney.y / 2 : 1.05
    return {
      point: anchor.localToWorld(point.set(0, height, 0)),
      size: house ? 5.25 : 3.35,
      yaw: anchor.rotation.y + (house ? 0.32 : 0.16),
      pitch: 0.41,
    }
  }

  function indoor(id, room, view) {
    const object = room.scene.getObjectByName('room:' + id)
    if (!object?.visible) return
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
  let birth = 0

  return {
    aim(id, view, room) {
      const key = id.replace(/^room:/, '')
      const shot = room ? indoor(key, room, view) : outdoor(key)
      if (!shot) return false
      tracking = key === 'cat' ? (room ? room.scene.getObjectByName('room:cat') : kitten) : null
      if (tracking) tracking.worldToLocal(center.copy(shot.point))
      view.focus(shot.point, shot.size, shot.yaw, shot.pitch)
      return true
    },
    release() {
      tracking = null
    },
    follow(view) {
      if (tracking) view.move(tracking.localToWorld(point.copy(center)))
    },
    burst(id, time) {
      const shot = outdoor(id)
      if (!shot) return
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
        const radius = (0.4 + 0.18 * Math.cos(i * 3)) * (0.1 + t * (2 - t))
        const height = t * (2.35 + 0.42 * Math.sin(i * 5) - 2.1 * t)
        dummy.position.set(Math.cos(a) * radius, height, Math.sin(a) * radius)
        const r = (0.043 + 0.015 * Math.sin(i)) * Math.sin(Math.PI * Math.sqrt(t))
        dummy.scale.set(r, r * 1.8, r)
        dummy.rotation.set(t * 3, a + t * 5, a + t * 4)
        dummy.updateMatrix()
        stars.setMatrixAt(i, dummy.matrix)
      }
      stars.instanceMatrix.needsUpdate = true
    },
  }
}
