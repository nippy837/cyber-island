import * as T from 'three'
import { partGroup, mesh, ring, tau } from '../shapes.js'
import { trim, plush, sample, bead } from '../tailoring.js'
import { model, sides } from '../lifeShapes.js'
import { garnishSet } from './garnish.js'
import { createBroth } from './broth.js'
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

// 锅、勺和碗使用相同的汤色。切换食谱时保留碗的挂点和拾取信息。
export const soups = {
  carrotSoup: { broth: 0xff9b1b, clay: 0xfff0d8, accent: 0x357676, mark: 0xbe591f },
  tomatoSoup: { broth: 0xd82c19, clay: 0xb7e6af, accent: 0x388458, mark: 0x387353 },
  pumpkinSoup: { broth: 0xffc644, clay: 0xf59b31, accent: 0x597838, mark: 0xffefd0 },
}

function ceramic(p, style) {
  const shell = turned(p, style.clay, [
    [0, 0.007],
    [0.068, 0.007],
    [0.081, 0.016],
    [0.119, 0.038],
    [0.14, 0.068],
    [0.148, 0.095],
    [0.149, 0.119],
    [0.148, 0.129],
    [0.136, 0.129],
    [0.124, 0.073],
    [0.106, 0.049],
    [0.073, 0.034],
    [0, 0.034],
  ])
  const pumpkin = style === soups.pumpkinSoup
  if (pumpkin) {
    // 只把陶碗外壁拉出八瓣弧线，内壁沿用圆截面以贴合汤面。
    const vertices = shell.geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i),
        y = vertices.getY(i),
        z = vertices.getZ(i)
      if (y <= 0.016 || y >= 0.119 || Math.hypot(x, z) <= 0.11 + 0.26 * y) continue
      const gain = 1 + 0.061 * (1 + cos(8 * Math.atan2(x, z))) * sin((PI * (y - 0.016)) / 0.103)
      vertices.setXYZ(i, x * gain, y, z * gain)
    }
    shell.geometry.computeVertexNormals()
  }
  ring(p, 0xfff7da, 0, 0.128, 0, 0.142, 0.007)
  ring(p, style.accent, 0, 0.014, 0, 0.076, 0.006)
  for (const s of sides)
    trim(p, pumpkin ? style.accent : style.clay, 0.014, [
      [s * 0.139, 0.098, 0],
      [s * 0.181, 0.095, 0],
      [s * 0.174, 0.061, 0],
      [s * 0.119, 0.048, 0],
    ])
  const paw = partGroup(p, 'serve', 0, 0.079, pumpkin ? 0.16 : 0.145)
  paw.rotation.x = 0.28
  stamp(paw, style.mark, 0, 0, 0, 0.048)
}

function tomatoBits(p) {
  for (let i = 0; i < 31; i++) {
    const a = i * 2.4,
      r = 0.119 * Math.sqrt((i + 1) / 31)
    const oil = i % 3 === 0
    const size = oil ? 0.008 : 0.01 + 0.007 * cos(i * 1.61)
    bead(
      p,
      oil ? 0xffb534 : i % 2 ? 0xf34a27 : 0xb82110,
      r * cos(a),
      0.008 - (0.004 * r) / 0.119,
      r * sin(a),
      size,
      oil ? 0.002 : 0.006,
      size * 0.73
    ).rotation.y = a
  }
}

function garnish(p, style) {
  if (style === soups.pumpkinSoup) {
    trim(
      p,
      0xfff2cd,
      0.005,
      sample(43, (u) => {
        const a = u * 3.4 * PI,
          r = 0.009 + 0.084 * u
        return [r * cos(a), 0.01 - 0.003 * u, r * sin(a)]
      })
    )
    for (const a of [0.08, 0.46, 2, 2.53, 4.68]) {
      const seed = plush(p, 0x5d7d26, 0.09 * cos(a), 0.011, 0.09 * sin(a), 0.015, 0.004, 0.007)
      seed.rotation.y = a * 0.72
    }
  } else if (style === soups.tomatoSoup) {
    parsley(p, -0.014, 0.015, 0.006, 0.044)
    parsley(p, 0.031, 0.014, -0.027, 0.025)
  } else {
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4
      plush(p, 0xf1630a, 0.078 * cos(a), 0.007, 0.078 * sin(a), 0.032, 0.011, 0.033)
      plush(p, 0xffb330, 0.078 * cos(a), 0.015, 0.078 * sin(a), 0.019, 0.004, 0.021)
    }
    parsley(p, 0, 0.013, 0.008, 0.038)
  }
}

export function makeCup(root) {
  const bowl = partGroup(root, 'serve')
  bowl.name = 'cook:bowl'
  const custom = garnishSet(bowl)
  const sets = new Map()
  for (const [key, style] of Object.entries(soups)) {
    const set = partGroup(bowl, 'serve')
    set.name = key
    set.visible = false
    glazed(
      model(set, 'serve', 0, 0, 0, (p) => ceramic(p, style)),
      0.29
    )
    const soup = model(set, 'serve', 0, 0.114, 0, (p) => {
      plush(p, style.broth, 0, 0, 0, 0.133, 0.009, 0.133)
      if (style === soups.tomatoSoup) tomatoBits(p)
    })
    glazed(soup, style === soups.tomatoSoup ? 0.12 : style === soups.pumpkinSoup ? 0.37 : 0.24)
    const topping = model(soup, 'serve', 0, 0, 0, (p) => garnish(p, style))
    sets.set(key, { set, soup, topping })
  }
  const steam = vapor(bowl, 0.126, 0.52)
  let current
  function recipe(key) {
    const next = sets.get(key) || sets.get('carrotSoup')
    if (current === next) return
    if (current) current.set.visible = false
    current = next
    current.set.visible = true
  }
  recipe('carrotSoup')
  return {
    bowl,
    recipe,
    fill(level, time, quality, garnishAmount = 1, decor) {
      const { soup, topping } = current
      soup.visible = level > 0.002
      soup.position.y = 0.044 + 0.073 * level
      soup.scale.setScalar(0.67 + 0.33 * level)
      custom(decor, soup)
      topping.visible = garnishAmount > 0 && !decor?.length
      topping.scale.setScalar(garnishAmount)
      topping.position.y = 0.029 * sin(garnishAmount * PI)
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
  const broth = createBroth(pot)
  const { surface } = broth
  pot.name = 'cook:stockpot'
  const vegetables = model(pot, 'stove', 0, 0.19, 0, (p) => {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.39,
        r = 0.084 + (0.071 * (i % 3)) / 2
      const piece = plush(p, i % 3 ? 0xe85c08 : 0xffb729, r * cos(a), 0, r * sin(a), 0.035, 0.016, 0.029)
      piece.rotation.x = 0.27 * sin(i * 4)
      plush(p, 0xffbc55, r * cos(a), 0.014, r * sin(a), 0.015, 0.004, 0.013)
    }
  })
  const herbs = model(pot, 'stove', 0, 0.199, 0, (p) => {
    for (let i = 0; i < 6; i++) parsley(p, 0.151 * cos(i * 2.8), 0.011, 0.151 * sin(i * 2.8), 0.024)
  })
  const pulp = model(pot, 'stove', 0, 0, 0, tomatoBits)
  const bubblesMaterial = new T.MeshPhongMaterial({ specular: 0xffefae, shininess: 33 })
  const bubbles = swarm(pot, 30, bubblesMaterial)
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
  return (env, t) => {
    const { time, quality, recipe, work } = env
    const style = soups[recipe] || soups.carrotSoup
    const thick = style === soups.pumpkinSoup
    const welcome = env.phase === 'idle' && !env.serving
    const flame = welcome ? 0.81 : smoothstep(t, 12.97, 13.92) * (1 - smoothstep(t, 26, 26.5))
    const heat = flame * (0.21 + work.heat.power * 1.15)
    const cooked = welcome ? 1 : smoothstep(t, 13, 19)
    const shimmer = sin(time * 33)
    surface.material.color.setHex(style.broth).lerp(water, 1 - cooked)
    surface.material.roughness = thick ? 0.325 : recipe === 'tomatoSoup' ? 0.162 : 0.201
    bubblesMaterial.color.copy(surface.material.color).lerp(water, 0.25)
    surface.position.y =
      (welcome ? 0.194 : lerp(0.166, 0.193, smoothstep(t, 12.83, 14.56))) -
      0.051 * Math.max(smoothstep(t, 27, 29), work.ladle.level)
    const flow = broth.tick(env, t, heat)
    const boil = Math.min(
      1.25,
      flow.heat * (welcome ? 0.84 : smoothstep(t, 13.68, 16.54)) + 0.19 * flow.strength
    )
    vegetables.visible = welcome
    vegetables.rotation.y = -flow.angle
    vegetables.position.y = surface.position.y + 0.0012 * sin(time * 2.31)
    pulp.visible = style === soups.tomatoSoup && cooked > 0
    if (pulp.visible) {
      pulp.position.y = surface.position.y + 0.004
      pulp.rotation.y = -flow.angle * 1.05
      pulp.scale.setScalar(1.68 * cooked)
    }
    herbs.visible = (welcome || t > 15) && !thick
    herbs.scale.setScalar(welcome ? 1 : smoothstep(t, 15, 16))
    herbs.position.y = surface.position.y + 0.003
    herbs.rotation.y = -flow.angle * 0.912
    fire.intensity = heat * (0.21 + 0.021 * shimmer)
    jets(heat > 0.01 ? 20 : 0, (m, i) => {
      const a = (i * tau) / 20
      m.position.set(0.185 * sin(a), -0.021, 0.185 * cos(a))
      m.scale.set(0.012 + 0.008 * heat, (0.035 + 0.009 * cos(i * 8 + time * 28)) * heat, 0.018)
      m.rotation.z = 0.18 * sin(i * 7 + time * 22)
    })
    bubbles(boil > 0.01 ? (quality > 0.45 ? 30 : 14) : 0, (m, i) => {
      const a = i * 3.87 + flow.angle * 0.89 + time * 0.11,
        r = 0.131 + 0.071 * sin(i * 2.1),
        age = (time * (thick ? 0.56 : 1) * (1.21 + 0.51 * sin(i)) + i * 0.41) % 1
      m.position.set(r * cos(a), surface.position.y + 0.008 + age * 0.01, r * sin(a))
      m.scale.setScalar(0.023 * boil * (0.74 + 0.26 * cos(i)) * (1 - age ** 8) * sin(age * 2))
    })
    steam(time, quality, Math.min(1, boil + 0.45 * cooked))
  }
}
