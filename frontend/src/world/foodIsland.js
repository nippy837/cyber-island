import * as T from 'three'
import regions from '../decor/regions.json' with { type: 'json' }
import { definition } from '../decor/placement.js'
import { batch, group, partGroup, place, tau } from './shapes.js'
import { fruitTree, addFruit } from './orchard.js'
import { leaf } from './miniature.js'
import { createBoardwalk } from './bridge.js'
import { foodGround } from './foodGround.js'
import { createServiceSign } from "./serviceSign.js"
import { streetCart, stallLights, kettle, cartMotion } from './foodCart.js'
import { seasideBench, teaTable, tableVase, tablecloth, festoon } from './foodPatio.js'
import { warmLights } from './foodLights.js'

// 用顶点透明度画出柔和的接触阴影，避免太阳换向或低画质关闭动态阴影时物件悬空。
function groundShade() {
  const geometry = new T.CircleGeometry(1, 24)
  const colors = []
  for (let i = 0; i < geometry.attributes.position.count; i++) colors.push(0.015, 0.013, 0.009, i ? 0 : 0.42)
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  const material = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true })
  return (p, w, d) => {
    const shade = place(p, new T.Mesh(geometry, material), 0, 0.006, 0)
    shade.scale.set(w, d, 1)
    shade.rotation.x = -Math.PI / 2
    shade.raycast = () => {}
  }
}

// 叶团和主岛共用同一套造型。果实独立挂到锚点上，移动果树时不改变编号。
function orchard(model) {
  model.add(fruitTree())
  // 顶部叶片顺着冠层弯下，朝阳的中央叶脉比背光边缘亮。
  const tones = [0x9aca34, 0xbddd3a, 0x80ba26, 0x80af21, 0xacd336]
  for (const [x, y, z, radius, n] of [
    [0.013, 2.575, -0.142, 0.72, 21],
    [-0.48, 2.059, 0, 0.58, 13],
    [0.47, 2.15, 0.013, 0.59, 17],
  ]) {
    for (let i = 0; i < n; i++) {
      const arc = (i / n) * tau
      const scale = 0.29 + 0.42 * (i % 2)
      const side = group(model, x, y - radius * (1 - Math.sqrt(1 - scale * scale)), z, arc)
      const l = radius * (0.48 + 0.081 * Math.sin(i * 14))
      leaf(
        side,
        tones[i % tones.length],
        0,
        0,
        radius * scale,
        l,
        l * 0.32,
        Math.sin(arc * 5) * 0.143,
        1.61 + 0.58 * scale
      )
    }
  }
}

// 热气保持在锅口和棚子之间，挂在餐车锚点下，拖动、旋转时同步更新。
function steam(cart) {
  const mist = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 5),
    new T.MeshBasicMaterial({ color: 0xfffbee, transparent: true, depthWrite: false, opacity: 0.27 }),
    5
  )
  const matrix = new T.Matrix4()
  mist.position.set(...kettle)
  mist.raycast = () => {}
  mist.boundingSphere = new T.Sphere(new T.Vector3(0, 0.2, 0), 0.36)
  cart.add(mist)
  return (time, wind) => {
    for (let i = 0; i < mist.count; i++) {
      const t = (time * 0.58 + i / mist.count) % 1
      const r = (0.045 + 0.017 * t) * Math.sin(Math.PI * t)
      mist.setMatrixAt(
        i,
        matrix
          .makeScale(r, r * 1.75, r)
          .setPosition(
            0.042 * Math.sin(tau * t + 1.9 * time) + (0.066 + 0.06 * wind) * t,
            t * 0.37,
            0.053 * Math.sin(i + time * 1.8)
          )
      )
    }
    mist.instanceMatrix.needsUpdate = true
  }
}

export function createFoodIsland(home, apples = Array(12)) {
  const {
    islands: { food },
    obstacles,
    bridges,
  } = regions
  const bridge = bridges.find((b) => b.to === 'food')
  const terrain = partGroup(home, 'food')
  const grass = foodGround(terrain, food, bridge)
  const garland=group(terrain,0,0,0)
  garland.name='patio:festoon'
  const festival = festoon(
    garland,
    obstacles.filter((mark) => mark.tag === 'festoon:food'),
    food.y
  )
  const lanterns = createBoardwalk(terrain, bridge, obstacles)

  // 让布置系统拥有所有可搬动的锚点。固定景观随区域剔除，移动物件按各自的包围体剔除。
  const fixtures = []
  const shade = groundShade()
  function fixture(id, build, width, depth, climate = 'fence', offset = 0) {
    const { x, z, angle } = definition(id)
    const obj = partGroup(home, id, x, food.y, z, angle)
    const model = new T.Group()
    model.name = id
    build(model)
    const solid = batch(model)
    solid.userData.climate = climate
    const body = offset ? group(obj, offset, 0, 0) : obj
    body.add(solid)
    shade(obj, width, depth)
    fixtures.push({ id, obj, defaultPose: [x, z, T.MathUtils.radToDeg(angle)] })
    return body
  }
  const cart = fixture('foodCart', streetCart, 1.29, 0.75, 'fence', 0.14)
  cart.scale.set(1.115, 1.114, 1.074)
  const sign = createServiceSign(cart)
  const motion = cartMotion(cart)
  const cooking = steam(cart)
  const light = warmLights(cart, stallLights)
  const tree = fixture('foodTree', orchard, 1.25, 1.25, 'tree')
  tree.scale.y = 1.107
  addFruit(tree, 1, apples, [])
  fixture('foodBench', seasideBench, 0.98, 0.54)
  const linen = tablecloth()
  for (const [i, accent] of [0xff675f, 0xffb230].entries()) {
    const table = fixture('foodTable' + i, teaTable, 0.93, 0.93)
    const flowers=new T.Group()
    tableVase(flowers,accent)
    const vase=batch(flowers)
    vase.name='patio:vase'
    table.add(vase)
    table.add(i ? linen.clone() : linen)
  }

  return {
    fixtures,
    tick({ time = 0, night = 0, still, visible = true, detail = 1, wind = 0, service }) {
      terrain.visible = visible
      if (!visible) return
      const clock = still ? 0 : time
      grass(detail)
      festival(clock, night)
      lanterns(clock, night, detail)
      // 桌布反照沿用原有格纹。两张圆桌只需调节一份材质。
      linen.material.emissiveIntensity = 0.15 * night
      light(clock, night)
      const open = sign(time, service, still)
      motion(clock, still ? 0 : wind, night, open)
      cooking(clock, still ? 0 : wind)
    },
  }
}
