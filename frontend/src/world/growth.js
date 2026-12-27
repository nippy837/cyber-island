import * as T from 'three'

const fruitCycle = 600000
const lawn = 0.62
const green = new T.Color(0xadd836)
const yellow = new T.Color(0xffae23)
const red = new T.Color(0xff4925)

// 草丛和野花仍在地形网格中，松树和苹果树只缩放各自的树身。
function vegetation(scene) {
  const terrain = scene.getObjectByName('islandTerrain')
  const { position, part } = terrain.geometry.attributes
  const vertices = []
  for (let i = 0; i < position.count; i++) {
    const tag = terrain.userData.parts[part.getX(i)]
    if (tag === 'bush' || tag === 'wildflower') vertices.push([i, position.getY(i) - lawn])
  }
  const trees = []
  scene.traverse((obj) => {
    const kind = obj.userData.climate
    if (kind === 'pine' || kind === 'tree') trees.push(obj)
  })
  let last = 0
  return (size) => {
    if (size === last) return false
    last = size
    for (const trunk of trees) trunk.scale.y = trunk.scale.x * size
    for (const [index, y] of vertices) position.setY(index, lawn + y * size)
    position.needsUpdate = true
    return true
  }
}

function makeFruit(mesh, index) {
  const anchor = mesh.parent
  const branch = anchor.parent
  const branchHeight = mesh.position.y
  const scale = mesh.scale.x
  const color = mesh.geometry.attributes.color
  const skin = []
  for (let i = 0; i < color.count; i++) {
    if (color.getX(i) > color.getY(i)) skin.push([i, color.getX(i)])
  }
  const tint = new T.Color()
  const point = new T.Vector3()
  let progress = 1
  let size = 1
  let last = -1
  let fallingSince = null
  let shadowStage = -1

  function visible() {
    return anchor.visible && anchor.parent.visible
  }

  // 穿过树冠与地面的两个坐标系时重新计算局部高度。编辑中的预览不影响服务器成熟时间。
  function pose(amount = anchor.userData.editing ? 1 : progress) {
    const attached = anchor.parent === branch
    const radius = (attached ? scale : 1) * (0.12 + 0.88 * Math.sqrt(amount))
    const height = attached ? branchHeight * size : 0.136 * radius
    if (last === amount && mesh.position.y === height) return false
    mesh.position.set(0, height, 0)
    mesh.rotation.set(0, 0, 0)
    mesh.visible = amount > 0
    mesh.scale.setScalar(radius)
    if (last !== amount) {
      last = amount
      // 果实由青转黄，成熟时才变红。顶点明暗和叶片颜色保持不变。
      if (amount === 1) tint.copy(red)
      else tint.copy(green).lerp(yellow, T.MathUtils.smoothstep(amount, 0.2, 0.96))
      for (const [i, shade] of skin) color.setXYZ(i, shade * tint.r, shade * tint.g, shade * tint.b)
      color.needsUpdate = true
    }
    return true
  }

  // 树上的果子自由落体，在草坪上弹起一次。地上的果子只播放拾取回弹。
  function fall(elapsed) {
    const attached = anchor.parent === branch
    const radius = attached ? scale : 1
    const floor = 0.136 * radius
    const height = attached ? branchHeight * size : floor
    const dropTime = Math.sqrt((2 * (height - floor)) / 14)
    const bounce = T.MathUtils.clamp((elapsed - dropTime) / 0.26, 0, 1)
    const shrink = 1 - T.MathUtils.smoothstep(elapsed, dropTime + 0.23, dropTime + 0.43)
    mesh.position.x = (index % 2 === 0 ? -0.22 : 0.22) * elapsed
    mesh.position.y = Math.max(floor, height - 7 * elapsed * elapsed) + 0.6 * bounce * (1 - bounce)
    mesh.position.z = attached ? 0.69 * elapsed : 0
    mesh.rotation.z = elapsed * (index % 2 === 0 ? 3 : -3)
    mesh.scale.setScalar(radius * shrink)
    return shrink > 0
  }

  return {
    sync(age, treeSize, renderer) {
      progress = age
      size = treeSize
      if (fallingSince !== null && age === 0) return false
      fallingSince = null
      const stage = Math.floor(age * 5)
      if (stage !== shadowStage) {
        shadowStage = stage
        renderer.shadowMap.needsUpdate = true
      }
      return pose()
    },
    drop(time) {
      if (!visible()) return
      // 保存结果有时先于采摘动画到达，落下的仍是刚才那颗熟果。
      pose(1)
      progress = 0
      fallingSince = time
      return anchor.localToWorld(point.set(0, 0.15, anchor.parent === branch ? 0.35 : 0))
    },
    tick(time, still) {
      // 拖动无需等待下一次存档同步，刚摘过的果子也能立即预览和还原。
      if (fallingSince === null) return pose()
      if (!still && visible() && !anchor.userData.editing && fall(time - fallingSince)) return false
      fallingSince = null
      return pose()
    },
    get ripe() { return progress === 1 },
    onBranch() {
      if (anchor.parent !== branch || !visible() || !mesh.visible || fallingSince !== null) return
      return mesh.getWorldPosition(point)
    },
  }
}

export function createGrowth(scene, apples, renderer, project) {
  const foliage = vegetation(scene)
  const fruit = apples.map(makeFruit)
  return {
    sync(state, now) {
      if (state.expedition) return false
      const fraction = ((now + 28800000) % 86400000) / 86400000
      const days = Math.min(7, state.day - 1 + fraction)
      const size = 0.86 + (0.14 * Math.floor(days * 1440)) / (7 * 1440)
      let changed = foliage(size)
      if (changed) renderer.shadowMap.needsUpdate = true
      fruit.forEach((item, i) => {
        const age = T.MathUtils.clamp(1 - ((state.appleReadyAt?.[i] ?? 0) - now) / ((state.rules?.appleSeconds * 1000 || fruitCycle) - 3000), 0, 1)
        if (item.sync(age, size, renderer)) changed = true
      })
      return changed
    },
    drop(i, time, still) {
      if (still) return
      const point = fruit[i].drop(time)
      if (point) return project(point.x, point.y, point.z)
    },
    tick(time, still) {
      for (const item of fruit) {
        if (item.tick(time, still)) renderer.shadowMap.needsUpdate = true
      }
    },
    // 触屏补偿只作用于仍挂在这棵树上并实际可见的苹果。相机和树木都可以转动。
    nearest(tree, point, radius) {
      const start = tree === 'foodTree' ? 12 : tree === 'tree0' ? 0 : 6
      let candidate = tree
      let ripe = tree
      let closest = Infinity
      for (let i = start; i < start + 6; i++) {
        const p = fruit[i].onBranch()
        if (!p) continue
        const pos = project(p.x, p.y, p.z)
        const distance = Math.hypot(point.x - pos.x, point.y - pos.y)
        if (fruit[i].ripe && distance < closest) {
          closest = distance
          ripe = 'apple' + i
        }
        if (distance < radius) {
          candidate = 'apple' + i
          radius = distance
        }
      }
      // 点树冠时也能直接采摘。点中尚未成熟的果子则保留其倒计时。
      return ripe !== tree ? ripe : candidate
    },
  }
}
