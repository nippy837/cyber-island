import * as T from 'three'

const fruitCycle = 600000
const lawn = 0.62
const green = new T.Color(0xadd836)
const yellow = new T.Color(0xffae23)
const red = new T.Color(0xff4925)

// 缓存顶点原高，每次都从原值计算，切换账号后不会叠加上一座岛的生长量。
function vegetation(scene) {
  const terrain = scene.getObjectByName('islandTerrain')
  const vertices = []
  if (terrain) {
    const { position, part } = terrain.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const tag = terrain.userData.parts[part.getX(i)]
      if (['pine', 'bush', 'wildflower', 'tree0', 'tree1'].includes(tag)) {
        vertices.push([i, position.getY(i) - lawn])
      }
    }
  }
  let last = 0
  return (size) => {
    if (size === last || !terrain) return false
    last = size
    const position = terrain.geometry.attributes.position
    for (const [index, y] of vertices) position.setY(index, lawn + y * size)
    position.needsUpdate = true
    return true
  }
}

function makeFruit(mesh, index) {
  const home = mesh.position.clone()
  const origin = home.clone()
  const scale = mesh.scale.x
  const color = mesh.geometry.attributes.color
  const skin = []
  for (let i = 0; i < color.count; i++) {
    if (color.getX(i) > color.getY(i)) skin.push([i, color.getX(i)])
  }
  const tint = new T.Color()
  let last = -1
  function grow(progress) {
    if (last === progress) return
    last = progress
    mesh.position.copy(origin)
    mesh.rotation.set(0, 0, 0)
    mesh.visible = progress > 0
    mesh.scale.setScalar(scale * (0.12 + 0.88 * Math.sqrt(progress)))
    // 果实由青转黄，成熟时才变红。顶点明暗和叶片颜色保持不变。
    if (progress === 1) tint.copy(red)
    else tint.copy(green).lerp(yellow, T.MathUtils.smoothstep(progress, 0.2, 0.96))
    for (const [i, shade] of skin) color.setXYZ(i, shade * tint.r, shade * tint.g, shade * tint.b)
    color.needsUpdate = true
  }

  // 以树枝为起点自由下落，在草坪上弹起一次，然后收进余额。
  function fall(elapsed) {
    const floor = lawn + 0.13 * scale
    const dropTime = Math.sqrt((2 * (origin.y - floor)) / 14)
    const bounce = T.MathUtils.clamp((elapsed - dropTime) / 0.26, 0, 1)
    const shrink = 1 - T.MathUtils.smoothstep(elapsed, dropTime + 0.23, dropTime + 0.43)
    mesh.position.x = origin.x + (index % 2 === 0 ? -0.22 : 0.22) * elapsed
    mesh.position.y = Math.max(floor, origin.y - 7 * elapsed * elapsed) + 0.6 * bounce * (1 - bounce)
    mesh.position.z = origin.z + 0.69 * elapsed
    mesh.rotation.z = elapsed * (index % 2 === 0 ? 3 : -3)
    mesh.scale.setScalar(scale * shrink)
    return shrink > 0
  }
  return { mesh, home, origin, grow, fall, fallingSince: null, shadowStage: -1 }
}

export function createGrowth(scene, apples, renderer, project) {
  const foliage = vegetation(scene)
  const fruit = apples.map(makeFruit)
  const ages = []
  function sync(state, now) {
    if (state.expedition) return false
    const fraction = ((now + 28800000) % 86400000) / 86400000
    const days = Math.min(7, state.day - 1 + fraction)
    const size = 0.86 + (0.14 * Math.floor(days * 1440)) / (7 * 1440)
    const taller = foliage(size)
    if (taller) renderer.shadowMap.needsUpdate = true
    let changed = taller
    fruit.forEach((f, i) => {
      f.origin.y = lawn + (f.home.y - lawn) * size
      const progress = T.MathUtils.clamp(1 - (state.appleReadyAt[i] - now) / (fruitCycle - 3000), 0, 1)
      // 切换存档时，以新岛上的成熟状态为准。
      if (f.fallingSince !== null && progress === 0) return
      if (f.fallingSince !== null) {
        f.fallingSince = null
        f.grow(0)
        ages[i] = 0
      }
      if (taller || progress !== ages[i]) {
        ages[i] = progress
        f.grow(progress)
        f.mesh.position.y = f.origin.y
        changed = true
      }
      const stage = Math.floor(progress * 5)
      if (stage !== f.shadowStage) {
        f.shadowStage = stage
        renderer.shadowMap.needsUpdate = true
      }
    })
    return changed
  }
  return {
    sync,
    drop(i, time, still) {
      const f = fruit[i]
      if (still) return
      f.fallingSince = time
      f.grow(1)
      return project(f.origin.x, lawn + 0.15, f.origin.z + 0.35)
    },
    tick(time, still) {
      let changed = false
      for (const f of fruit) {
        if (f.fallingSince === null) continue
        changed = true
        if (still || !f.fall(time - f.fallingSince)) {
          f.fallingSince = null
          f.grow(0)
          renderer.shadowMap.needsUpdate = true
        }
      }
      return changed
    },
    // 手机上苹果比指尖小。只在点中同一棵树时，选择指尖附近最近的果实。
    nearest(tree, point, radius) {
      const start = tree === 'tree0' ? 0 : 6
      let candidate = tree
      for (let i = start; i < start + 6; i++) {
        const p = fruit[i].origin
        const pos = project(p.x, p.y, p.z)
        const distance = Math.hypot(point.x - pos.x, point.y - pos.y)
        if (distance < radius) {
          candidate = 'apple' + i
          radius = distance
        }
      }
      return candidate
    },
  }
}
