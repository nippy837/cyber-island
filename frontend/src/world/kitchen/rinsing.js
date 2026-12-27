import * as T from 'three'
import { produceSize, skinPoint } from './produceShape.js'

const { sin, cos } = Math
const { smoothstep: step, lerp, clamp } = T.MathUtils
const one = new T.Object3D()

// 直接反查手势击中的果皮 UV，胡萝卜的锥尖与翻转后的泥点也仍在原来的格子里。
export function washPicker(mesh) {
  const ray = new T.Raycaster()
  const ndc = new T.Vector2()
  const hits = []
  return (view, p) => {
    if (!view?.camera || !view.span || !view.centerY) return null
    ndc.set((2 * p.x * view.pixelSize) / view.span - 1, 1 - p.y / view.centerY)
    ray.setFromCamera(ndc, view.camera)
    mesh.updateWorldMatrix(true, false)
    hits.length = 0
    ray.intersectObject(mesh, false, hits)
    const uv = hits[0]?.uv
    if (!uv || uv.y > 0.5) return null
    return [clamp(uv.x, 0, 1), 0.5 + 0.5 * sin((uv.y - 0.005) * ((2 * Math.PI) / 0.49))]
  }
}

function droplets(root, geometry, material, count) {
  const m = new T.InstancedMesh(geometry, material, count)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.frustumCulled = false
  m.raycast = () => {}
  m.userData.part = 'sink'
  root.add(m)
  return m
}
function draw(m, i) {
  one.updateMatrix()
  m.setMatrixAt(i, one.matrix)
}
function show(m, n) {
  m.visible = n > 0
  m.count = n
  if (n > 0) m.instanceMatrix.needsUpdate = true
}

// 食材的 24 个可触区域各自沾泥。土粒与水珠用果皮的同一参数化曲面，
// 旋转果实时跟着果皮移动，已擦去的点不因松手重新出现。
export function createWash(root, food) {
  const soil = droplets(food, new T.DodecahedronGeometry(1), new T.MeshLambertMaterial(), 72)
  soil.name = 'cook:soil'
  for (let i = 0; i < 72; i++) soil.setColorAt(i, new T.Color([0x71411e, 0xb96c30, 0x9f5624][i % 3]))
  const wet = new T.MeshPhongMaterial({
    color: 0xd7faff,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    specular: 0xffffff,
    shininess: 40,
  })
  const beads = droplets(food, new T.SphereGeometry(1, 8, 6), wet, 21)
  const spray = droplets(root, beads.geometry, wet, 24)
  beads.name = 'cook:beads'
  spray.name = 'cook:spray'
  const jet = new T.Mesh(
    new T.CylinderGeometry(0.014, 0.018, 1, 12, 12, true),
    new T.MeshPhongMaterial({
      color: 0xb9efff,
      specular: 0xffffff,
      shininess: 29,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    })
  )
  root.add(jet)
  jet.name = 'cook:jet'
  jet.userData.part = 'sink'
  const pos = jet.geometry.attributes.position
  const rest = pos.array.slice()
  const stain = new Float32Array(24)
  let previous, wetness
  const reset = () => {
    stain.fill(1)
    previous = undefined
    wetness = 0
  }
  reset()
  return {
    reset,
    tick(recipe, t, clock, env) {
      const hand = env.work?.wash
      const weight = hand?.weight ?? 0
      const speed = hand?.speed ?? 0
      const time = env.still ? 0 : clock
      const auto = step(t, 3.07, 3.37) * (1 - step(t, 5.79, 6.24))
      const running = lerp(auto, hand?.tap ?? auto, weight) * (1 - step(t, 6.11, 6.38))
      const { height } = produceSize(recipe)
      wetness = clamp(
        Math.max(
          wetness,
          hand?.wet ?? 0,
          (1 - weight) * step(t, 3.26, 5.84),
          recipe === 'tomatoSoup' ? 0.29 : 0
        ),
        0,
        1
      )
      if (t < 0 || t > 7.5) {
        soil.visible = jet.visible = beads.visible = spray.visible = false
        previous = t
        return t < 0 ? 0 : 0.2
      }
      const visible = 1 - step(t, 5.92, 6.27)
      const fade =
        env.still || previous == null || Math.abs(t - previous) > 0.5
          ? 1
          : clamp((env.dt ?? 1 / 60) * 7, 0, 1)
      let n = 0
      for (let i = 0; i < 24; i++) {
        const autoFade = step(t, 3.66 + ((i * 17) % 24) * 0.076, 4.05 + ((i * 17) % 24) * 0.076)
        if ((hand?.mask ?? 0) & (1 << i)) stain[i] = Math.max(0, stain[i] - fade)
        else if (weight <= 0) stain[i] = Math.min(stain[i], 1 - autoFade)
        const amount = stain[i] * visible
        if (amount < 0.01) continue
        const u = ((i % 6) + 0.5) / 6
        const a = Math.asin((Math.floor(i / 6) - 1.5) * 0.5) + 0.114 * cos(i * 1.74)
        for (let j = 0; j < 3; j++) {
          const angle = a + 0.091 * sin(i * 2.4 + j * 3.1)
          skinPoint(one.position, recipe, u + 0.034 * cos(i * 1.21 + j * 1.8), angle)
          const k =
            amount *
            (j ? 0.0037 : 0.0078) *
            (1 + 0.46 * sin(i * 4.17 + j)) *
            (recipe === 'carrotSoup' ? 1 : 0.7)
          one.scale.set(k * 1.43, k * 0.52, k)
          one.rotation.set(angle, j * 0.72, 0)
          draw(soil, n++)
        }
      }
      show(soil, n)
      const drops = wetness * (1 - step(t, 5.84, 7.31))
      n = 0
      if (drops > 0.01)
        for (let i = 0; i < 21; i++) {
          const f = (i * 0.377 + time * (0.29 + 0.045 * (i % 5))) % 1
          const a = (i % 4 === 0 ? -1 : 1) * (0.22 + 2.42 * f * f)
          skinPoint(one.position, recipe, 0.08 + 0.87 * ((i * 0.619) % 1), a)
          const r = (0.0043 + 0.002 * cos(i * 4)) * sin(f * Math.PI) * drops
          one.scale.set(r, 0.97 * r, 1.46 * r)
          one.rotation.set(a, 0, 0)
          draw(beads, n++)
        }
      show(beads, n)
      jet.visible = running > 0.005
      let count = 0
      if (jet.visible) {
        const hitY = food.position.y + height * (recipe === 'carrotSoup' ? 0.292 : 0.44)
        const length = clamp(1.074 - hitY, 0.068, 0.46)
        jet.position.set(-1.32, 1.074 - length * 0.5, 0.63)
        jet.scale.set(running, length, running)
        for (let i = 0; i < pos.count; i++) {
          const y = rest[i * 3 + 1]
          const wave = 1 + 0.079 * sin(24 * y - time * 38) + 0.042 * cos(7 * y + time * 17)
          pos.setX(i, rest[i * 3] * wave + 0.002 * sin(y * 13 + time * 17))
          pos.setZ(i, rest[i * 3 + 2] * wave + 0.001 * sin(y * 14 + time * 23))
        }
        pos.needsUpdate = true
        jet.geometry.computeVertexNormals()
        const strength = running * (0.68 + 0.58 * speed)
        for (let i = 0; i < (env.quality < 0.42 ? 12 : 24); i++) {
          const a = i * 2.399 + 0.46 * time
          const age = (time * (2.4 + 0.15 * (i % 6)) + i * 0.239) % 1
          const r = (0.056 + 0.082 * strength) * age + 0.012
          const lift = age * (1 - age) * (0.19 + 0.096 * strength) - 0.103 * age * age
          one.position.set(-1.32 + cos(a) * r, hitY + lift, 0.63 + sin(a) * r)
          const k = (0.003 + 0.003 * strength) * (1 - age * 0.7) * running
          one.scale.set(k, k * (1 + 1.22 * age), k)
          one.rotation.set(0, 0, 0)
          draw(spray, count++)
        }
      }
      show(spray, count)
      previous = t
      return lerp(wetness, 0.2, step(t, 6.15, 7.41))
    },
  }
}
