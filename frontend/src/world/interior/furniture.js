import * as T from 'three'
import { box, contactShadows, cylinder, group, mesh, oval, place, ring, tau } from '../shapes.js'
import { model, rod, sides } from '../lifeShapes.js'
import { makeKitten } from '../companion.js'
import { dressKitten, poseWardrobe } from '../wardrobe.js'
import {
  bead,
  bow,
  cider,
  cord,
  cream,
  emissive,
  gilt,
  halo,
  honey,
  ink,
  mint,
  paint,
  pine,
  red,
  star,
  station,
  walnut,
  wood,
} from './craft.js'

function rug(scene) {
  const mat = group(scene, 0.094, 0.03, 0.37)
  mat.scale.set(1.96, 1, 1.48)
  model(mat, null, 0, 0, 0, (p) => {
    cylinder(p, cider, 0, -0.002, 0, 1, 1, 0.027, 80)
    for (let i = 0; i < 138; i++) {
      const fringe = group(p, 0, 0, 0, (i * tau) / 138)
      box(fringe, cream, 1.019, -0.012, 0, 0.064, 0.009, 0.027)
    }
  })
  const map = paint(768, 768, (ctx, w) => {
    ctx.translate(w / 2, w / 2)
    const circle = (r, color) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, tau)
      ctx.fill()
    }
    circle(384, '#983345')
    circle(372, '#ee935f')
    circle(366, '#fff0d1')
    circle(357, '#b73840')
    circle(305, '#f5ce8f')
    circle(300, '#bf373d')
    circle(288, '#fff0ce')
    circle(280, '#f4d39f')
    circle(263, '#ffedc4')
    for (let i = 0; i < 48; i++) {
      ctx.rotate(tau / 48)
      ctx.fillStyle = i % 2 ? '#ffe3ac' : '#ffd67b'
      ctx.beginPath()
      ctx.moveTo(-12, 330)
      ctx.lineTo(0, 313)
      ctx.lineTo(12, 330)
      ctx.lineTo(0, 347)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(0, 249, 6, 14, 0, 0, tau)
      ctx.fillStyle = '#ebaf6f'
      ctx.fill()
    }
    for (let i = 0; i < 120; i++) {
      ctx.rotate(tau / 120)
      ctx.fillStyle = '#f6aca0'
      ctx.fillRect(-3, 289, 6, 9)
    }
  })
  const geo = new T.CircleGeometry(1, 88)
  const cover = new T.Mesh(geo, new T.MeshLambertMaterial({ map }))
  place(mat, cover, 0, 0.014, 0).rotation.x = -Math.PI / 2
  cover.receiveShadow = true
  contactShadows(scene, [
    [-1.16, 0.041, 0.34, 0.72, 0.66],
    [-0.256, 0.04, 1.887, 0.643, 0.512],
  ])
}

function sofa(p) {
  for (const s of sides) {
    for (const front of sides) {
      cylinder(p, walnut, s * 1.003, 0.11, 0.332 * front, 0.082, 0.048, 0.209, 10)
      ring(p, gilt, s * 1.003, 0.08, 0.332 * front, 0.053, 0.012)
    }
  }
  box(p, pine, 0, 0.268, 0, 2.467, 0.285, 1.033, 0.118)
  box(p, walnut, 0, 0.183, 0, 2.353, 0.108, 1.003, 0.043)
  box(p, 0x247668, 0, 0.644, -0.381, 2.37, 0.897, 0.318, 0.147).rotation.x = -0.13
  for (const s of sides) {
    box(p, mint, s * 0.491, 0.467, 0.123, 0.975, 0.185, 0.824, 0.078)
    box(p, 0x268873, s * 1.096, 0.524, 0.065, 0.293, 0.563, 0.986, 0.128)
    box(p, mint, s * 0.492, 0.814, -0.218, 0.979, 0.518, 0.177, 0.084).rotation.x = -0.18
    for (const offset of sides) bead(p, pine, s * 0.492 + offset * 0.22, 0.821, -0.128, 0.025, 0.024, 0.013)
    const cushion = group(p, s * 0.688, 0.784, 0.11, -s * 0.38)
    cushion.rotation.z = -s * 0.218
    cushion.rotation.x = -0.29
    box(cushion, s > 0 ? cider : cream, 0, 0, 0, 0.459, 0.441, 0.228, 0.11)
    for (const d of sides) box(cushion, s > 0 ? 0xff9185 : 0xffcb84, 0.134 * d, 0, 0.112, 0.021, 0.35, 0.01)
    if (s > 0) star(cushion, gilt, 0, 0, 0.115, 0.09)
    else {
      for (const [x, y] of [
        [-0.072, 0.05],
        [0, 0.087],
        [0.072, 0.05],
      ])
        bead(cushion, wood, x, y, 0.117, 0.029, 0.036, 0.012)
      bead(cushion, wood, 0, -0.042, 0.119, 0.069, 0.045, 0.012)
    }
  }
}

function wardrobe(p) {
  for (const s of sides) {
    for (const z of sides) {
      cylinder(p, walnut, s * 0.639, 0.103, z * 0.303, 0.073, 0.062, 0.198)
    }
  }
  box(p, wood, 0, 1.103, 0, 1.586, 1.922, 0.806, 0.061)
  for (const y of [0.192, 2.085]) {
    box(p, walnut, 0, y, 0, 1.73, 0.134, 0.902, 0.043)
    box(p, honey, 0, y + 0.07, 0, 1.749, 0.048, 0.917, 0.021)
  }
  box(p, 0x90472d, 0, 1.184, 0.4, 1.478, 1.566, 0.054, 0.026)
  box(p, honey, 0, 0.404, 0.447, 1.41, 0.214, 0.087, 0.022)
  box(p, honey, 0.792, 1.155, 0, 0.039, 1.401, 0.619, 0.026)
  box(p, wood, 0.821, 1.155, 0, 0.027, 1.28, 0.519, 0.014)
  for (const s of sides) {
    const door = group(p, 0.359 * s, 1.267, 0.434)
    box(door, honey, 0, 0, 0.021, 0.688, 1.447, 0.095, 0.029)
    box(door, 0xfed49b, 0, 0, 0.071, 0.54, 1.289, 0.028, 0.02)
    box(door, 0x9a5441, 0, 0, 0.088, 0.498, 1.228, 0.018)
    box(door, s > 0 ? 0x327769 : 0x3c8972, 0, 0, 0.096, 0.461, 1.198, 0.021, 0.009)
    for (const sign of sides) {
      cylinder(door, walnut, 0.309 * s, sign * 0.509, 0.073, 0.021, 0.021, 0.126, 8)
      bead(door, 0xfbd187, 0, sign * 0.544, 0.11, 0.026, 0.042, 0.011)
    }
    oval(door, walnut, -s * 0.224, -0.04, 0.123, 0.064, 0.064, 0.023)
    oval(door, gilt, -s * 0.224, -0.04, 0.162, 0.056)
    bead(p, walnut, s * 0.443, 0.404, 0.511, 0.067, 0.036, 0.03)
    box(p, gilt, s * 0.443, 0.399, 0.537, 0.134, 0.04, 0.037, 0.015)
  }
  // 门上的小衣架和红绸，缩小时也能认出是衣橱。
  cord(p, cream, 0.024, [
    [0, 1.62, 0.571],
    [0.001, 1.704, 0.571],
    [0.072, 1.748, 0.571],
    [0.046, 1.815, 0.571],
    [-0.063, 1.797, 0.571],
  ])
  cord(p, cream, 0.025, [
    [0, 1.633, 0.575],
    [-0.353, 1.472, 0.575],
    [0, 1.452, 0.575],
    [0.353, 1.472, 0.575],
    [0, 1.633, 0.575],
  ])
  bow(p, red, 0, 1.569, 0.62, 0.121)
  const trunk = group(p, 0.107, 2.164, 0, -0.085)
  box(trunk, cider, 0, 0.126, 0, 0.973, 0.245, 0.594, 0.058)
  for (const s of sides) box(trunk, honey, s * 0.293, 0.126, 0, 0.069, 0.256, 0.61, 0.028)
  box(trunk, gilt, 0, 0.114, 0.297, 0.162, 0.091, 0.046, 0.019)
  cord(trunk, walnut, 0.021, [
    [-0.125, 0.23, 0],
    [-0.106, 0.329, 0],
    [0.106, 0.329, 0],
    [0.125, 0.23, 0],
  ])
}

function diary(p) {
  for (const x of sides)
    for (const z of sides) {
      rod(p, wood, [0.467 * x, 0.04, 0.367 * z], [0.37 * x, 0.518, 0.291 * z], 0.047, 0.063)
    }
  box(p, walnut, 0, 0.45, 0, 1.123, 0.087, 0.824, 0.037)
  box(p, honey, 0, 0.52, 0, 1.261, 0.104, 0.905, 0.048)
  const book = group(p, -0.08, 0.587, 0.077, -0.23)
  for (const s of sides) {
    const page = group(book, 0, 0, 0)
    page.rotation.z = s * 0.052
    box(page, cider, s * 0.181, 0.012, 0, 0.366, 0.033, 0.513, 0.013)
    box(page, cream, s * 0.168, 0.053, 0, 0.325, 0.076, 0.462, 0.021)
    for (let i = 0; i < (s < 0 ? 7 : 4); i++) {
      box(page, 0x99664d, s * 0.168, 0.093, -0.142 + 0.044 * i, i % 3 ? 0.225 : 0.173, 0.002, 0.009)
    }
  }
  box(book, red, -0.053, 0.095, 0.208, 0.039, 0.008, 0.216)
  const pencil = group(p, 0.416, 0.587, 0.113, -0.182)
  rod(pencil, gilt, [0, 0, -0.202], [0, 0, 0.128], 0.019)
  rod(pencil, walnut, [0, 0, 0.128], [0, 0, 0.204], 0.02, 0)
  rod(pencil, red, [0, 0, -0.222], [0, 0, -0.171], 0.021)
  const cup = group(p, 0.395, 0.574, -0.218, 0.17)
  cylinder(cup, pine, 0, 0.092, 0, 0.108, 0.091, 0.19)
  cylinder(cup, walnut, 0, 0.183, 0, 0.093, 0.093, 0.017)
  ring(cup, cream, 0, 0.189, 0, 0.102, 0.009)
  ring(cup, pine, 0.097, 0.111, 0, 0.059, 0.018).rotation.x = 0
  for (let i = 0; i < 3; i++) bead(cup, cream, i * 0.032 - 0.04, 0.198, i % 2 ? 0.035 : -0.013, 0.022)
}

function album(p) {
  cylinder(p, pine, 0, 0.162, 0, 0.475, 0.416, 0.305, 26)
  ring(p, honey, 0, 0.275, 0, 0.466, 0.014)
  cylinder(p, mint, 0, 0.345, 0, 0.497, 0.479, 0.121, 26)
  ring(p, cream, 0, 0.39, 0, 0.496, 0.016)
  const album = group(p, -0.078, 0.419, 0, -0.19)
  box(album, 0x8d4129, 0, 0.035, 0, 0.489, 0.104, 0.624, 0.023)
  box(album, cream, 0.02, 0.041, 0, 0.467, 0.054, 0.606)
  box(album, gilt, -0.147, 0.091, 0, 0.031, 0.006, 0.624)
  box(album, cream, 0.039, 0.091, 0.059, 0.282, 0.01, 0.341)
  box(album, 0x54bbdf, 0.039, 0.099, 0.026, 0.249, 0.01, 0.247)
  bead(album, pine, 0.038, 0.103, 0.076, 0.113, 0.01, 0.051)
  const camera = group(p, 0.16, 0.523, 0.017, 0.22)
  camera.rotation.x = -0.23
  box(camera, ink, 0, 0.129, 0, 0.402, 0.264, 0.184, 0.035)
  box(camera, cream, 0, 0.224, 0, 0.411, 0.104, 0.187, 0.016)
  box(camera, ink, -0.102, 0.236, 0.099, 0.097, 0.054, 0.018, 0.008)
  box(camera, ink, 0.028, 0.286, 0, 0.182, 0.05, 0.142, 0.015)
  cylinder(camera, red, 0.145, 0.286, 0, 0.032, 0.031, 0.027)
  const lens = group(camera, 0.025, 0.129, 0.14)
  lens.rotation.x = Math.PI / 2
  cylinder(lens, ink, 0, 0, 0, 0.101, 0.09, 0.114)
  ring(lens, honey, 0, 0.054, 0, 0.091, 0.01)
  oval(lens, 0x305a82, 0, 0.049, 0, 0.081, 0.029, 0.081)
  bead(lens, cream, -0.023, 0.08, -0.008, 0.023, 0.011, 0.013)
}

function lamp(p) {
  cylinder(p, walnut, 0, 0.071, 0, 0.185, 0.252, 0.092)
  ring(p, gilt, 0, 0.119, 0, 0.165, 0.018)
  cylinder(p, honey, 0, 0.819, 0, 0.024, 0.039, 1.409)
  for (const y of [0.221, 1.279, 1.413]) oval(p, gilt, 0, y, 0, 0.056, 0.069, 0.056)
  ring(p, 0xb86834, 0, 1.501, 0, 0.316, 0.021)
  ring(p, honey, 0, 1.9, 0, 0.177, 0.026)
  cylinder(p, walnut, 0.184, 1.34, 0.089, 0.006, 0.006, 0.351, 6)
  bead(p, gilt, 0.184, 1.146, 0.089, 0.032, 0.056, 0.032)
}

export function furniture(scene) {
  rug(scene)
  station(scene, 'sofa', 0.148, -1.57, 0, sofa)
  station(scene, 'wardrobe', -2.73, 1.303, 1.38, wardrobe)
  station(scene, 'diary', -1.158, 0.333, 0.44, diary)
  station(scene, 'album', -0.256, 1.887, 0.34, album)
  const floorLamp = station(scene, 'lamp', -1.549, -0.57, 0, lamp)
  const shade = emissive(
    model(floorLamp, null, 0, 1.696, 0, (p) => {
      cylinder(p, 0xffd077, 0, 0, 0, 0.173, 0.313, 0.381, 20)
      for (let i = 0; i < 20; i++) {
        const panel = group(p, 0, 0, 0, (i * tau) / 20)
        rod(panel, 0xfda344, [0.311, -0.183, 0], [0.178, 0.189, 0], 0.008)
      }
      oval(p, cream, 0, -0.201, 0, 0.098)
    }),
    0xffc052
  )
  const aura = halo(floorLamp, 0xffae3a, 0, 1.638, 0.164, 1.72)
  const bulb = place(floorLamp, new T.PointLight(0xffb44c, 2.8, 3.56, 1.7), 0, 1.432, 0)
  return (glow) => {
    bulb.intensity = glow * 3.4
    shade.material.emissiveIntensity = 1.29 * glow
    aura.material.opacity = 0.53 * glow
  }
}

// 菜汤只在服务端结算成功后端上地毯。跳回沙发会收走小碗。
function soup(p) {
  cylinder(p, cider, 0, 0.074, 0, 0.207, 0.135, 0.131, 26)
  ring(p, cream, 0, 0.136, 0, 0.207, 0.014)
  cylinder(p, 0xffa629, 0, 0.14, 0, 0.189, 0.185, 0.008, 26)
  for (let i = 0; i < 11; i++) {
    const r = i % 2 ? 0.12 : 0.061
    bead(
      p,
      [mint, cream, 0xe86128][i % 3],
      r * Math.sin(i * 1.72),
      0.145,
      r * Math.cos(i * 1.72),
      0.021,
      0.012,
      0.023
    )
  }
}

export function friend(scene) {
  // 猫会从地毯跃上沙发。脚下的遮蔽单独跟随，空中只保留微弱的轮廓。
  const shadow = group(scene, 0, 0, 0, 0.44)
  contactShadows(shadow, [
    [0, 0, -0.058, 0.501, 0.424],
    [0.151, 0, -0.174, 0.149, 0.171],
    [-0.151, 0, -0.174, 0.149, 0.171],
    [0.151, 0, 0.174, 0.149, 0.171],
    [-0.151, 0, 0.174, 0.149, 0.171],
  ])
  const anchor = station(scene, 'cat', 0.275, 0.29, 0.44)
  const bowl = group(scene, 0.513, 0.045, 0.795, 0.44)
  model(bowl, null, 0, 0, 0, soup)
  bowl.userData.part = 'room:cat'
  bowl.visible = false
  bowl.children[0].castShadow = false
  contactShadows(bowl, [[0, 0, 0, 0.27]])
  const cat = place(anchor, makeKitten(), 0, 0, 0)
  cat.scale.setScalar(1.45)
  const rig = cat.userData.rig
  const { body, tail, head, eyes, paws } = rig
  let sofa = false
  let path = 0
  let turn = 0
  let gaze = 0
  const hearts = sides.map((s) => {
    const heart = new T.Shape()
    heart.moveTo(0, -0.073)
    heart.bezierCurveTo(0.197, 0.065, 0.045, 0.124, 0, 0.048)
    heart.bezierCurveTo(-0.045, 0.124, -0.197, 0.065, 0, -0.073)
    const gem = emissive(
      model(anchor, null, s * 0.39, 1.302, 0.128, (p) => {
        mesh(
          p,
          new T.ExtrudeGeometry(heart, {
            depth: 0.026,
            bevelThickness: 0.01,
            bevelSize: 0.009,
            bevelSegments: 2,
          }),
          red,
          0,
          0,
          0
        )
      }),
      0xfe3459,
      0.52
    )
    gem.rotation.x = -0.29
    gem.rotation.z = -0.24 * s
    gem.visible = false
    return gem
  })
  return {
    sync(state) {
      dressKitten(cat, state.placed)
      // 举起前爪时，不在空处留下爪印。
      shadow.children[0].count = rig.foreleg?.visible ? 4 : 5
    },
    invite() {
      sofa = !sofa
    },
    serve() {
      sofa = false
    },
    look(id) {
      const target = scene.getObjectByName('room:' + id)
      if (!target?.visible) return
      gaze = Math.sign(target.position.x - anchor.position.x)
    },
    tick(active, dt, still, progress) {
      // 先转向再起跳。中途再次点沙发，沿现有轨迹返回，不瞬移。
      const delta = Number(sofa) - path
      path += still ? delta : Math.sign(delta) * Math.min(Math.abs(delta), dt * 0.92)
      const t = T.MathUtils.smootherstep(path, 0.19, 0.85)
      const jump = 4 * t * (1 - t)
      const face = sofa
        ? 2.75 * T.MathUtils.smoothstep(path, 0, 0.22) * (1 - T.MathUtils.smoothstep(path, 0.77, 1))
        : -0.34 * jump
      turn += (face - turn) * (still ? 1 : 1 - Math.exp(-dt * 17))
      const stride = jump * Math.sin(path * tau * 2)
      const supper = progress('supper', 4.34)
      const served =
        T.MathUtils.smootherstep(supper, 0.092, 0.237) * (1 - T.MathUtils.smoothstep(supper, 0.699, 0.821))
      bowl.visible = served > 0.04
      if (bowl.visible) bowl.scale.setScalar(served)
      const lower =
        T.MathUtils.smootherstep(supper, 0.286, 0.389) * (1 - T.MathUtils.smootherstep(supper, 0.611, 0.73))
      const sip = lower * (0.943 + Math.sin(supper * tau * 9) * 0.057)
      const pet = Math.max(progress('cat', 1.58), T.MathUtils.smoothstep(supper, 0.673, 1))
      const joy = Math.sin(pet * Math.PI)
      const hop = Math.sin(Math.PI * Math.min(1, pet * 2.8))
      const look = gaze * Math.sin(Math.PI * progress('glance', 1.06))
      anchor.position.set(0.275 - 0.12 * t, 0.046 + 0.517 * t + 0.603 * jump + 0.14 * hop, 0.29 - 1.704 * t)
      shadow.position.set(anchor.position.x, t > 0.68 ? 0.559 : 0.044, anchor.position.z)
      shadow.children[0].material.opacity = (1 - jump) * (1 - hop * 0.67)
      cat.rotation.y = turn + look * 0.159
      shadow.rotation.y = anchor.rotation.y + cat.rotation.y
      cat.rotation.x = -0.18 * jump * (sofa ? 1 : -1) - 0.062 * hop
      head.rotation.y = (0.233 * Math.sin(active * 1.06) + 0.162 * joy + 0.43 * look) * (1 - sip)
      head.rotation.x = -0.159 + 0.035 * Math.cos(active * 1.872) - 0.116 * joy + 0.629 * sip
      head.rotation.z = 0.057 * Math.cos(active * 0.71) + 0.213 * joy
      head.position.y = 0.489 + 0.007 * Math.sin(active * 2.26) - 0.194 * sip
      head.position.z = 0.03 + 0.151 * sip
      eyes.scale.y = Math.max(
        0.1,
        1 - Math.max(0, Math.cos((active - 2.01) * 1.58)) ** 175 - 1.25 * joy - sip
      )
      body.scale.y = 1 + 0.022 * Math.sin(active * 2.26)
      tail.rotation.z = 0.36 + 0.48 * Math.sin(active * 1.817) + joy * 0.39
      tail.rotation.y = -0.34 * Math.sin(active * 1.541)
      for (const { paw, end, phase } of paws) {
        paw.position.y = 0.066 + Math.max(0, stride * phase) * 0.073
        paw.position.z = 0.118 * end + 0.062 * stride * phase
      }
      poseWardrobe(rig, stride, Math.max(hop, jump, sip * 0.5))
      hearts.forEach((heart, index) => {
        heart.visible = joy > 0
        heart.position.y = 1.067 + pet * 0.522 + 0.081 * index
        heart.scale.setScalar(joy * (1.24 - index * 0.46))
      })
    },
  }
}
