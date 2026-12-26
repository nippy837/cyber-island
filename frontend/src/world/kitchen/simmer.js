import * as T from 'three'
import { partGroup, mesh, ring, tau } from '../shapes.js'
import { trim, plush } from '../tailoring.js'
import { model, sides } from '../lifeShapes.js'
import { stamp } from './chefWear.js'
const { sin, cos, PI } = Math
const { smoothstep, lerp } = T.MathUtils

function turned(root, color, points) {
  return mesh(
    root,
    new T.LatheGeometry(
      points.map(([x, y]) => new T.Vector2(x, y)),
      56
    ),
    color,
    0,
    0,
    0
  )
}
function glazed(model, roughness) {
  model.material.dispose()
  model.material = new T.MeshStandardMaterial({ vertexColors: true, roughness, side: T.DoubleSide })
  // 灶台的暖色面光和窗框反光随观察方向变化，避免再渲染一遍反射场景。
  model.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 viewNormal=normalize(normal);
      float edge=pow(1.-max(viewNormal.z,0.),3.);
      float streak=pow(max(0.,dot(normalize(vec2(.61,.8)),normalize(viewNormal.xz+vec2(.00001)))),80.);
      float glint=pow(max(0.,dot(normalize(vec3(-.475,.17,.92)),viewNormal)),44.);
      outgoingLight+=vec3(.88,.65,.45)*(.19*edge+.075*streak+.264*glint);
      #include <opaque_fragment>
    `
    )
  }
  return model
}
export function parsley(p, x, y, z, size) {
  for (let i = 0; i < 3; i++) {
    const a = (i * tau) / 3
    plush(
      p,
      i === 0 ? 0x408721 : 0x8abd29,
      x + cos(a) * size * 0.46,
      y,
      z + sin(a) * size * 0.46,
      size * 0.67,
      0.004,
      size * 0.35
    ).rotation.y = -a
  }
}

export function makeCup(root) {
  const bowl = partGroup(root, 'serve')
  glazed(
    model(bowl, 'serve', 0, 0, 0, (p) => {
      turned(p, 0xfff0d8, [
        [0, 0.007],
        [0.068, 0.007],
        [0.081, 0.016],
        [0.119, 0.038],
        [0.14, 0.068],
        [0.149, 0.119],
        [0.148, 0.129],
        [0.136, 0.129],
        [0.124, 0.073],
        [0.106, 0.049],
        [0.073, 0.034],
        [0, 0.034],
      ])
      ring(p, 0xfff7da, 0, 0.128, 0, 0.142, 0.007)
      ring(p, 0x357676, 0, 0.014, 0, 0.076, 0.006)
      for (const s of sides)
        trim(p, 0xffefcc, 0.014, [
          [s * 0.139, 0.098, 0],
          [s * 0.181, 0.095, 0],
          [s * 0.174, 0.061, 0],
          [s * 0.119, 0.048, 0],
        ])
      const paw = partGroup(p, 'serve', 0, 0.079, 0.145)
      paw.rotation.x = 0.28
      stamp(paw, 0xbe591f, 0, 0, 0, 0.048)
    }),
    0.29
  )
  const soup = model(bowl, 'serve', 0, 0.114, 0, (p) => {
    plush(p, 0xffa126, 0, 0, 0, 0.133, 0.009, 0.133)
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4
      plush(p, 0xf1630a, 0.078 * cos(a), 0.007, 0.078 * sin(a), 0.032, 0.011, 0.033)
      plush(p, 0xffb330, 0.078 * cos(a), 0.015, 0.078 * sin(a), 0.019, 0.004, 0.021)
    }
    parsley(p, 0, 0.013, 0.008, 0.038)
  })
  glazed(soup, 0.24)
  const steam = vapor(bowl, 0.126, 0.52)
  return {
    bowl,
    fill(level, time, quality) {
      soup.visible = level > 0.002
      soup.position.y = 0.044 + 0.073 * level
      soup.scale.setScalar(0.67 + 0.33 * level)
      steam(time, quality, level)
    },
  }
}

function swarm(root, count, material, shape = new T.SphereGeometry(1, 10, 8)) {
  const p = new T.InstancedMesh(shape, material, count)
  p.frustumCulled = false
  p.castShadow = p.receiveShadow = false
  p.raycast = () => {}
  root.add(p)
  const marker = new T.Object3D()
  return (amount, pose) => {
    p.visible = !!amount
    p.count = amount
    for (let i = 0; i < amount; i++) {
      pose(marker, i)
      marker.updateMatrix()
      p.setMatrixAt(i, marker.matrix)
    }
    if (amount) p.instanceMatrix.needsUpdate = true
  }
}

// 每缕水汽由透明度向外衰减的椭球构成，俯视、侧视都能看出层次。
function vapor(root, height, scale) {
  const material = new T.MeshLambertMaterial({
    color: 0xfff8ef,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  })
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'diffuseColor.a*=pow(max(normal.z,0.),4.0);\n#include <opaque_fragment>'
    )
  }
  material.customProgramCacheKey = () => 'soup-steam'
  const cloud = swarm(root, 24, material)
  return (time, quality, heat) => {
    material.opacity = 0.24 * heat
    cloud(heat > 0.01 ? (quality > 0.45 ? 24 : 12) : 0, (m, i) => {
      const v = (time * 0.62 + i * 0.139) % 1,
        a = i * 2.4 + v
      const r = (0.07 + 0.083 * v) * scale * sin(PI * v)
      m.position.set(
        scale * (0.105 * cos(a) + 0.024 * sin(v * 12 + time)),
        height + scale * 0.48 * v,
        scale * 0.105 * sin(a)
      )
      m.scale.set(0.76 * r, 1.63 * r, r)
      m.rotation.z = 0.33 * sin(time * 3 + a)
    })
  }
}
export function spray(root, x, y, z) {
  const mist = swarm(
    root,
    16,
    new T.MeshPhongMaterial({ color: 0xd2f9ff, transparent: true, opacity: 0.62, depthWrite: false })
  )
  return (time, amount) =>
    mist(amount > 0 ? 16 : 0, (m, i) => {
      const age = (time * 2.8 + i * 0.239) % 1,
        a = i * 2.39
      m.position.set(x + cos(a) * age * 0.19, y + age * (1 - age) * 0.59, z + sin(a) * age * 0.18)
      m.scale.setScalar(amount * (1 - age) * (0.01 + 0.007 * cos(a)))
    })
}

const broth = new T.Color(0xff9b1b)
const water = new T.Color(0xffe0a2)
export function createPot(root) {
  const pot = partGroup(root, 'stove', 0.72, 0.74, 0.51)
  glazed(
    model(pot, 'stove', 0, 0, 0, (p) => {
      turned(p, 0xc82914, [
        [0, 0],
        [0.166, 0],
        [0.21, 0.009],
        [0.226, 0.022],
        [0.238, 0.046],
        [0.242, 0.183],
        [0.246, 0.21],
        [0.247, 0.219],
        [0.232, 0.219],
        [0.226, 0.028],
        [0, 0.028],
      ])
      ring(p, 0xd63a21, 0, 0.199, 0, 0.245, 0.006)
      ring(p, 0x462c2b, 0, 0.219, 0, 0.241, 0.009)
      ring(p, 0xffd5ac, 0, 0.222, 0, 0.241, 0.005)
      for (const side of sides)
        trim(
          p,
          0xba2316,
          0.022,
          [-0.104, -0.089, -0.055, 0, 0.055, 0.089, 0.104].map((z) => [
            side * (0.335 - 0.114 * (z / 0.104) ** 4),
            0.171,
            z,
          ])
        )
    }),
    0.245
  )
  const surface = new T.Mesh(
    new T.SphereGeometry(1, 48, 18),
    new T.MeshStandardMaterial({ roughness: 0.19 })
  )
  pot.add(surface)
  surface.scale.set(0.235, 0.013, 0.235)
  const herbs = model(pot, 'stove', 0, 0.199, 0, (p) => {
    for (let i = 0; i < 6; i++) parsley(p, 0.151 * cos(i * 2.8), 0.011, 0.151 * sin(i * 2.8), 0.024)
  })
  const bubbles = swarm(
    pot,
    30,
    new T.MeshPhongMaterial({ color: 0xffb630, specular: 0xffefae, shininess: 33 })
  )
  const steam = vapor(pot, 0.201, 1)
  const jets = swarm(
    pot,
    20,
    new T.MeshBasicMaterial({
      color: 0x51bfff,
      transparent: true,
      opacity: 0.91,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    new T.LatheGeometry(
      [
        [0, -1],
        [0.71, -0.95],
        [0.85, -0.43],
        [0.69, 0.13],
        [0.15, 0.82],
        [0, 1],
      ].map((a) => new T.Vector2(...a)),
      9
    )
  )
  const fire = new T.PointLight(0x73c6ff, 0, 0.58, 1.5)
  fire.position.y = -0.068
  pot.add(fire)
  const splash = spray(root, 0.72, 0.94, 0.51)
  return ({ time, quality }, t) => {
    const heat = smoothstep(t, 13, 14) * (1 - smoothstep(t, 26, 26.5))
    const cooked = smoothstep(t, 14, 21)
    const boil = heat * smoothstep(t, 14, 17)
    const shimmer = sin(time * 33)
    surface.material.color.copy(water).lerp(broth, cooked)
    surface.position.y =
      lerp(0.166, 0.19, smoothstep(t, 13, 14.56)) -
      0.051 * smoothstep(t, 27, 29) +
      0.002 * boil * shimmer
    herbs.visible = t > 15
    herbs.position.y = surface.position.y + 0.003
    herbs.rotation.y = -Math.min(t, 23) * 0.58
    fire.intensity = heat * (0.124 + 0.017 * shimmer)
    jets(heat > 0.01 ? 20 : 0, (m, i) => {
      const a = (i * tau) / 20
      m.position.set(0.159 * sin(a), -0.021, 0.159 * cos(a))
      m.scale.set(0.017, 0.029 + 0.009 * cos(i * 8 + time * 28), 0.018).multiplyScalar(heat)
      m.rotation.z = 0.18 * sin(i * 7 + time * 22)
    })
    bubbles(boil > 0.01 ? (quality > 0.45 ? 30 : 14) : 0, (m, i) => {
      const a = i * 3.87 - time * 0.48,
        r = 0.131 + 0.071 * sin(i * 2.1),
        age = (time * (1.21 + 0.51 * sin(i)) + i * 0.41) % 1
      m.position.set(r * cos(a), surface.position.y + 0.008 + age * 0.01, r * sin(a))
      m.scale.setScalar(0.031 * boil * (0.74 + 0.26 * cos(i)) * (1 - age ** 8) * sin(age * 2))
    })
    splash(t, smoothstep(t, 13.54, 13.87) * (1 - smoothstep(t, 14.6, 14.92)))
    steam(time, quality, Math.min(1, boil + 0.45 * cooked))
  }
}
