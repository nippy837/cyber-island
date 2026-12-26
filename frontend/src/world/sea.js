import * as T from 'three'
import { bridgeWakes } from './bridge.js'
import { lagoon, wakes } from './lagoon.js'
import { districts, bridges, centerX, centerZ, extent, worldSize } from './archipelago.js'
import { makeTidepool } from './tidepool.js'
import { batch, group, oval, cylinder, place, tau, randomSequence } from './shapes.js'

// 海水、场景网格和布置边界共用同一条曲线。
export { coast } from '../decor/placement.js'

export function makeSea(scene, texture) {
  const material = new T.ShaderMaterial({
    defines: { ISLAND_COUNT: districts.length, BRIDGE_COUNT: Math.max(1, bridges.length) },
    uniforms: {
      shores: { value: districts.map(({ x, z, rx, rz }) => new T.Vector4(x, z, rx, rz)) },
      crossings: {
        value: bridges.length
          ? bridges.map(({ a, b }) => new T.Vector4(...a, ...b))
          : [new T.Vector4(400, 400, 400, 400)],
      },
      surfaceMap: { value: texture },
      home: { value: 1 },
      solar: { value: new T.Vector2() },
      gardenPose: { value: new T.Vector4() },
      beacon: { value: new T.Vector2() },
      time: { value: 0 },
      night: { value: 0 },
      cloud: { value: 0 },
      wind: { value: 0 },
      snow: { value: 0 },
      mist: { value: 0 },
    },
    vertexShader: `
      varying vec2 world;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.);
        world = p.xz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: lagoon,
  })
  const reach = Math.max(460, worldSize * 18)
  const sea = new T.Mesh(new T.PlaneGeometry(reach, reach), material)
  sea.position.set(centerX, 0, centerZ)
  sea.userData.part = 'sea'
  sea.rotation.x = -Math.PI / 2
  scene.add(sea)
  const tidepool = makeTidepool(scene, material.uniforms)
  const rng = randomSequence(17)
  const glints = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ color: 0xf5ffff }),
    360
  )
  const point = new T.Object3D()
  glints.raycast = () => {}
  scene.add(glints)
  const stars = Array.from({ length: 180 }, () => [
    extent.left - 4 + rng() * (extent.right - extent.left + 8),
    extent.back - 6 + rng() * (extent.front - extent.back + 12),
    rng() * tau,
    rng() * 0.07 + 0.03,
  ])
  const islets = new T.Group()
  const outlines = []
  for (const [x, z, s] of [
    [-8.5, 2, 0.59],
    [8.6, -4.1, 0.74],
    [6.52, 6.31, 0.46],
    [-6.6, -6.2, 0.4],
    [-9, -3, 0.29],
    [15.32, -5.18, 0.58],
    [19.47, -2.37, 0.42],
    [21.22, 1.54, 0.61],
    [17.31, 8.77, 0.48],
    [11.7, 7.41, 0.29],
  ]) {
    const rocks = group(islets, x, 0, z)
    rocks.scale.setScalar(s)
    oval(rocks, 0x7897a4, 0, 0, 0, 0.86, 0.8, 0.62, true).rotation.z = 0.36
    oval(rocks, 0x9eafaf, 0.68, 0, 0.14, 0.52, 0.46, 0.45, true)
    oval(rocks, 0x657d93, -0.74, 0, 0.45, 0.35, 0.25, 0.3, true)
    outlines.push([x, z, s * 1.37, s])
    oval(rocks, 0x56946d, 0, 0.56, 0, 0.48, 0.13, 0.35, true)
  }
  const reef = batch(islets)
  reef.userData.part = 'rock'
  scene.add(reef)
  const buoys = [
    [-7.98, -1.79],
    [8.24, 6.65],
    [19.54, 6.04],
    [-4.14, 6.67],
  ].map(([x, z]) => {
    const root = new T.Group()
    cylinder(root, 0xf35135, 0, 0.16, 0, 0.095, 0.17, 0.29)
    cylinder(root, 0xfff4dc, 0, 0.18, 0, 0.105, 0.14, 0.09)
    cylinder(root, 0x365568, 0, 0.36, 0, 0.018, 0.022, 0.15)
    oval(root, 0xffd741, 0, 0.45, 0, 0.047)
    outlines.push([x, z, 0.32, 0.32])
    const buoy = place(scene, batch(root), x, 0, z)
    buoy.userData.part = 'buoy'
    return buoy
  })
  const rocksOnly = outlines.length
  for (const link of bridges) outlines.push(...bridgeWakes(link))
  const wash = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: material.uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vPlane;
        varying vec2 vWorld;
        void main(){
          vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.);
          vPlane = position.xz;
          vWorld = p.xz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: wakes,
    }),
    outlines.length
  )
  wash.raycast = () => {}
  outlines.forEach(([x, z, a, b], i) => {
    point.position.set(x, 0.009, z)
    point.scale.set(1.8 * a, 1, 1.8 * b)
    point.updateMatrix()
    wash.setMatrixAt(i, point.matrix)
  })
  scene.add(wash)
  let glimmerAt
  return (time, night, cloud, wind, snow, home, solar, { garden, lighthouse }) => {
    const angle = garden.rotation.y
    material.uniforms.gardenPose.value.set(
      garden.visible ? garden.position.x : 100,
      garden.position.z,
      Math.cos(angle),
      Math.sin(angle)
    )
    material.uniforms.beacon.value.set(lighthouse.position.x, lighthouse.position.z)
    material.uniforms.solar.value.copy(solar)
    material.uniforms.home.value = Number(home)
    wash.count = home ? outlines.length : rocksOnly
    tidepool.visible = !!home
    material.uniforms.mist.value = (scene.fog?.density ?? 0) / 0.028
    material.uniforms.cloud.value = cloud
    material.uniforms.wind.value = wind
    material.uniforms.snow.value = snow
    material.uniforms.time.value = time
    material.uniforms.night.value = night
    buoys.forEach((b, i) => {
      b.rotation.z = (0.11 + wind * 0.13) * Math.sin(2 * time + i)
      b.position.y = (0.018 + wind * 0.04) * Math.sin(2 * time + i)
    })
    glints.visible = cloud < 0.66
    if (!glints.visible || glimmerAt === time) return
    glimmerAt = time
    stars.forEach(([x, z, seed, r], i) => {
      const wave = time * 1.45 + seed
      const size = r * (1 - 1.48 * cloud) * Math.max(0, Math.cos(wave)) ** 6
      point.position.set(x + Math.sin(wave) * 0.1, 0.02, z)
      point.scale.set(size * 1.8, 0.004, size * 0.31)
      point.updateMatrix()
      glints.setMatrixAt(i * 2, point.matrix)
      point.scale.set(size * 0.22, size * 0.45, size * 1.1)
      point.updateMatrix()
      glints.setMatrixAt(i * 2 + 1, point.matrix)
    })
    glints.instanceMatrix.needsUpdate = true
  }
}
