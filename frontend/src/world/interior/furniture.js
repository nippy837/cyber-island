import * as T from 'three'
import { box, contactShadows, cylinder, group, mesh, oval, place, ring, tau } from '../shapes.js'
import { model, rod, sides } from '../lifeShapes.js'
import { sofa } from './textiles.js'
import { smudge } from './finish.js'
import { makeKitten, applyCatLook } from '../companion.js'
import { dressKitten } from '../wardrobe.js'
import { catShadow } from '../catShadow.js'
import { createRoomCat } from '../catMotionRoom.js'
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
    // 短绒在同心圈上交替改变方向，斜视仍可见细密的编织层。
    for (let r = 2; r < 384; r += 2) {
      ctx.strokeStyle = r % 4 ? '#9c513d21' : '#ffffff3e'
      ctx.lineWidth = 0.82
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, tau)
      ctx.stroke()
    }
    for (let i = 0; i < 240; i++) {
      ctx.rotate(tau / 240)
      ctx.fillStyle = '#fff3e5b0'
      ctx.fillRect(-1.6, 359, 3.2, 6)
    }
    smudge(ctx, -238, -9, 201, 168, '#48251777')
    smudge(ctx, -71, 374, 130, 120, '#481c126f')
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
  map.anisotropy = 4
  const geo = new T.CircleGeometry(1, 88)
  const cover = new T.Mesh(geo, new T.MeshLambertMaterial({ map }))
  place(mat, cover, 0, 0.014, 0).rotation.x = -Math.PI / 2
  cover.receiveShadow = true
  contactShadows(scene, [[-1.16, 0.041, 0.34, 0.72, 0.66]])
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
  rod(p, walnut, [0, 1.764, 0.443], [0, 1.764, 0.604], 0.041, 0.029)
  oval(p, gilt, 0, 1.764, 0.612, 0.045, 0.045, 0.019)
  cord(p, cream, 0.021, [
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
  const trunk = group(p, 0.107, 2.18, 0, -0.085)
  box(trunk, cider, 0, 0.126, 0, 0.973, 0.245, 0.594, 0.058)
  for (const s of sides) box(trunk, honey, s * 0.293, 0.126, 0, 0.069, 0.256, 0.61, 0.028)
  box(trunk, gilt, 0, 0.114, 0.297, 0.162, 0.091, 0.046, 0.019)
  box(trunk, 0x792f25, 0, 0.117, 0.32, 0.061, 0.049, 0.01, 0.005)
  bead(trunk, honey, 0, 0.123, 0.328, 0.013)
  for (const s of sides) {
    for (const y of [0.043, 0.207]) box(trunk, 0xc38248, s * 0.433, y, 0.283, 0.075, 0.067, 0.043, 0.016)
    box(trunk, 0xa96b39, s * 0.295, 0.119, 0.304, 0.083, 0.069, 0.018, 0.007)
    box(trunk, gilt, s * 0.295, 0.122, 0.316, 0.062, 0.046, 0.012, 0.005)
    bead(trunk, walnut, s * 0.295, 0.122, 0.322, 0.012, 0.012, 0.006)
  }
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
    // 内页纸张与书脊压痕。右页夹着一小朵晒干的雏菊。
    for (const y of [0.041, 0.063]) box(page, 0xe4c495, s * 0.168, y, 0.231, 0.303, 0.002, 0.002)
    box(page, 0xe5c597, s * 0.021, 0.091, 0, 0.008, 0.002, 0.42)
    if (s > 0) {
      rod(page, pine, [0.129, 0.097, 0.168], [0.188, 0.097, 0.07], 0.004)
      for (const j of sides)
        bead(page, mint, 0.149 + j * 0.021, 0.098, 0.13, 0.028, 0.004, 0.012).rotation.y = -j * 0.397
      for (let i = 0; i < 7; i++) {
        const a = (tau * i) / 7
        bead(
          page,
          0xf29b46,
          0.192 + 0.029 * Math.cos(a),
          0.098,
          0.072 + 0.029 * Math.sin(a),
          0.018,
          0.003,
          0.011
        ).rotation.y = -a
      }
      bead(page, 0xbd5839, 0.192, 0.102, 0.072, 0.018, 0.005, 0.018)
    }
    for (let i = 0; i < (s < 0 ? 7 : 4); i++) {
      box(page, 0x99664d, s * 0.168, 0.093, -0.142 + 0.044 * i, i % 3 ? 0.225 : 0.173, 0.002, 0.009)
    }
  }
  box(book, red, -0.053, 0.095, 0.208, 0.039, 0.008, 0.216)
  const pencil = group(p, 0.416, 0.587, 0.113, -0.182)
  rod(pencil, gilt, [0, 0, -0.202], [0, 0, 0.128], 0.019)
  rod(pencil, walnut, [0, 0, 0.181], [0, 0, 0.204], 0.006, 0)
  rod(pencil, red, [0, 0, -0.222], [0, 0, -0.171], 0.021)
  rod(pencil, cream, [0, 0, -0.182], [0, 0, -0.158], 0.023)
  rod(pencil, honey, [0, 0, 0.128], [0, 0, 0.181], 0.02, 0.006)
  const cup = group(p, 0.395, 0.574, -0.218, 0.17)
  cylinder(cup, pine, 0, 0.092, 0, 0.108, 0.091, 0.19)
  cylinder(cup, walnut, 0, 0.183, 0, 0.093, 0.093, 0.017)
  ring(cup, cream, 0, 0.189, 0, 0.102, 0.009)
  ring(cup, pine, 0.097, 0.111, 0, 0.059, 0.018).rotation.x = 0
  ring(cup, honey, 0, 0.034, 0, 0.093, 0.006)
  for (const x of [-0.028, 0, 0.028]) bead(cup, cream, x, 0.104 + (x ? 0 : 0.021), 0.1, 0.011, 0.015, 0.006)
  oval(cup, cream, 0, 0.072, 0.101, 0.026, 0.018, 0.006)
  for (let i = 0; i < 3; i++) oval(cup, cream, i * 0.032 - 0.04, 0.198, i % 2 ? 0.035 : -0.013, 0.022)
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
  ring(p, 0xc07838, 0, 1.501, 0, 0.319, 0.016)
  ring(p, honey, 0, 1.894, 0, 0.179, 0.014)
  ring(p, gilt, 0, 1.515, 0, 0.309, 0.009)
  for (const s of sides) rod(p, honey, [0, 1.631, 0], [0.298 * s, 1.527, 0], 0.008)
  cylinder(p, walnut, 0.184, 1.34, 0.089, 0.006, 0.006, 0.351, 6)
  bead(p, gilt, 0.184, 1.146, 0.089, 0.032, 0.056, 0.032)
}

export function furniture(scene) {
  rug(scene)
  sofa(scene)
  const closet = station(scene, 'wardrobe', -2.73, 1.303, 1.38, wardrobe)
  const desk = station(scene, 'diary', -1.158, 0.333, 0.44, diary)
  const footstool = station(scene, 'album', 0, 0, 0.34, album)
  contactShadows(closet, [
    [-0.125, 2.176, 0.039, 0.78, 0.432],
    ...sides.flatMap((s) => sides.map((z) => [0.639 * s, 0.012, 0.303 * z, 0.182, 0.166])),
  ])
  contactShadows(desk, [
    [-0.08, 0.567, 0.076, 0.58, 0.387],
    [-0.26, 0.567, 0.035, 0.294, 0.337],
    [0.113, 0.567, 0.121, 0.282, 0.341],
    [0.394, 0.567, -0.218, 0.184, 0.181],
    [0.394, 0.567, -0.218, 0.12, 0.12],
    [0.416, 0.567, 0.109, 0.048, 0.261],
    ...sides.flatMap((s) => sides.map((z) => [0.467 * s, 0.04, 0.367 * z, 0.141, 0.134])),
  ])
  contactShadows(footstool, [
    [0, 0.033, 0, 0.649, 0.574],
    [0, 0.031, 0, 0.543, 0.48],
    [-0.078, 0.4, 0.01, 0.398, 0.411],
    [0.161, 0.514, 0.053, 0.233, 0.176],
  ])
  const floorLamp = station(scene, 'lamp', 1.594, -0.557, 0, lamp)
  const shade = emissive(
    model(floorLamp, null, 0, 1.696, 0, (p) => {
      // 打褶的灯罩留出上下开口，让灯丝和支撑杆在俯视时可见。
      const pleats = new T.CylinderGeometry(0.176, 0.315, 0.389, 48, 4, true)
      const pos = pleats.attributes.position
      const tint = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
      for (let i = 0; i < pos.count; i++) {
        const rim = (i % 49) % 2 === 0
        const k = rim ? 1.037 : 0.957
        pos.setXYZ(i, pos.getX(i) * k, pos.getY(i), pos.getZ(i) * k)
        const light = (rim ? 1 : 0.61) * (1.12 - 1.3 * Math.abs(pos.getY(i)))
        tint.setXYZ(i, light, light, light)
      }
      pleats.setAttribute('color', tint)
      pleats.computeVertexNormals()
      mesh(p, pleats, 0xffd589, 0, 0, 0)
      oval(p, cream, 0, -0.066, 0, 0.077, 0.104, 0.077)
    }),
    0xffb73d
  )
  const aura = halo(floorLamp, 0xffae3a, 0, 1.638, 0.164, 1.72)
  const bulb = place(floorLamp, new T.PointLight(0xffb44c, 2.8, 3.56, 1.7), 0, 1.432, 0)
  return {
    arrange(spot) {
      footstool.position.fromArray(spot.album)
    },
    light(glow) {
      bulb.intensity = glow * 2.78
      shade.material.emissiveIntensity = 0.61 * glow
      aura.material.opacity = 0.45 * glow
    },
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
  const scale = 1.45
  const shadow = catShadow(scene, scale)
  const anchor = station(scene, 'cat', 0.275, 0.29, 0.44)
  const bowl = group(scene, 0.513, 0.045, 0.795, 0.44)
  model(bowl, null, 0, 0, 0, soup)
  bowl.userData.part = 'room:cat'
  bowl.visible = false
  bowl.children[0].castShadow = false
  contactShadows(bowl, [[0, 0, 0, 0.27]])
  const cat = place(anchor, makeKitten(), 0, 0, 0)
  cat.scale.setScalar(scale)
  anchor.userData.head = cat.userData.rig.head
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
  const actor = createRoomCat(scene, cat, anchor, shadow, bowl, hearts)
  return {
    ...actor,
    sync(state) {
      applyCatLook(cat, state.life?.catLook)
      dressKitten(cat, state.placed)
    },
  }
}
