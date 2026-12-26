import * as T from 'three'
import { box, contactShadows, cylinder, group, mesh, oval, ring, tau } from '../shapes.js'
import { model, rod, sides } from '../lifeShapes.js'
import {
  bead,
  cider,
  cord,
  cream,
  emissive,
  gilt,
  honey,
  ink,
  mint,
  pine,
  plant,
  red,
  star,
  station,
  walnut,
  wood,
} from './craft.js'

function crock(p) {
  cylinder(p, cider, 0, 0.129, 0, 0.298, 0.264, 0.254, 22)
  ring(p, red, 0, 0.276, 0, 0.295, 0.031)
  ring(p, cream, 0, 0.239, 0, 0.293, 0.012)
  cylinder(p, 0xf89426, 0, 0.265, 0, 0.274, 0.272, 0.012, 22)
  for (const s of sides) {
    box(p, red, s * 0.323, 0.208, 0, 0.176, 0.067, 0.094, 0.027)
    box(p, walnut, s * 0.417, 0.208, 0, 0.091, 0.081, 0.194, 0.04)
  }
  for (let i = 0; i < 13; i++) {
    const r = 0.084 + 0.056 * (i % 3)
    const food = group(p, r * Math.cos(i * 2.38), 0.267, r * Math.sin(i * 2.38), i)
    if (i % 2) bead(food, i % 3 ? mint : cream, 0, 0, 0, 0.033, 0.018, 0.056)
    else box(food, i % 3 ? 0xff5719 : 0xffd865, 0, 0, 0, 0.061, 0.047, 0.065, 0.018)
  }
  rod(p, honey, [0.106, 0.217, -0.115], [0.348, 0.548, -0.169], 0.018, 0.027)
}

function kitchen(scene) {
  const root = station(scene, 'stove', -1.718, -1.836, 0.13, (p) => {
    for (const s of sides) {
      for (const z of sides) cylinder(p, walnut, s * 0.424, 0.129, 0.242 * z, 0.048, 0.064, 0.231, 8)
    }
    box(p, 0x31505a, 0, 0.473, 0, 1.07, 0.733, 0.69, 0.065)
    box(p, ink, 0, 0.826, 0, 1.105, 0.104, 0.726, 0.044)
    box(p, ink, 0, 0.411, 0.338, 0.869, 0.438, 0.077, 0.031)
    box(p, walnut, 0, 0.418, 0.38, 0.709, 0.242, 0.02)
    for (const x of [-0.319, -0.194, -0.066, 0.066, 0.194, 0.319]) {
      rod(p, 0xff9d35, [x, 0.321, 0.388], [x + 0.021, 0.498, 0.388], 0.021, 0.012)
    }
    box(p, gilt, 0, 0.609, 0.411, 0.699, 0.046, 0.048, 0.019)
    for (const s of sides) oval(p, honey, s * 0.302, 0.73, 0.357, 0.057, 0.057, 0.042)
    ring(p, 0xfc7829, 0, 0.881, 0, 0.272, 0.021)
    crock(group(p, 0, 0.886, 0))
    const rail = group(p, -0.083, 1.879, -0.361, -0.13)
    rod(rail, wood, [-0.512, 0, 0], [0.43, 0, 0], 0.033)
    for (let i = 0; i < 3; i++) {
      const utensil = group(rail, -0.346 + 0.296 * i, 0, 0.038)
      ring(utensil, gilt, 0, -0.041, 0, 0.064, 0.007).rotation.z = Math.PI / 2
      rod(utensil, wood, [0, -0.082, 0], [0, -0.298, 0], 0.019)
      if (i === 0) {
        oval(utensil, honey, 0, -0.322, 0, 0.054, 0.093, 0.022)
      } else {
        oval(utensil, i === 1 ? 0xc66535 : pine, 0, -0.322, 0, 0.136, 0.136, 0.039)
        ring(utensil, gilt, 0, -0.322, 0.027, 0.119, 0.008).rotation.x = 0
      }
    }
  })
  contactShadows(root, [[0, 0.013, 0, 0.711, 0.438]])
  const steam = Array.from({ length: 5 }, () => {
    const puff = model(root, null, 0, 0, 0, (p) => bead(p, cream, 0, 0, 0, 0.071, 0.113, 0.09))
    puff.castShadow = false
    puff.material.side = T.FrontSide
    puff.material.transparent = true
    puff.material.depthWrite = false
    puff.raycast = () => {}
    return puff
  })
  return {
    root,
    tick(t, progress) {
      const cook = Math.sin(progress('stove', 2.43) * Math.PI)
      for (const [i, puff] of steam.entries()) {
        const f = (t * 0.57 + i / steam.length) % 1
        puff.position.set(Math.sin(i * 1.35) * 0.104 + 0.173 * f, 1.169 + f * 0.612, 0.12 * Math.cos(i * 1.7))
        puff.scale.setScalar((0.368 + 0.906 * f) * (1 + 0.742 * cook))
        puff.material.opacity = (0.29 + 0.41 * cook) * Math.sin(Math.PI * f)
      }
    },
  }
}

function observatory(scene) {
  const root = station(scene, 'scope', 2.448, 0.461, 0.17, (p) => {
    for (let i = 0; i < 3; i++) {
      const leg = group(p, 0, 0, 0, 0.726 + (i * tau) / 3)
      rod(leg, walnut, [0, 0.082, 0.507], [0, 1.117, 0.048], 0.035, 0.053)
      rod(leg, gilt, [0, 0.462, 0.338], [0, 0.677, 0.241], 0.047, 0.048)
      rod(leg, ink, [0, 0.023, 0.531], [0, 0.124, 0.485], 0.043)
      rod(leg, honey, [0, 0.405, 0.371], [0, 0.456, 0], 0.019)
    }
    cylinder(p, gilt, 0, 1.097, 0, 0.138, 0.127, 0.105)
    cylinder(p, ink, 0, 1.191, 0, 0.055, 0.071, 0.125)
    oval(p, wood, 0, 1.263, 0, 0.128)
  })
  contactShadows(
    root,
    [0, 1, 2].map((i) => {
      const a = 0.726 + (i * tau) / 3
      return [0.531 * Math.sin(a), 0.012, 0.531 * Math.cos(a), 0.14]
    })
  )
  const tube = model(root, null, 0, 1.361, 0, (p) => {
    const barrel = group(p, 0, 0, 0)
    barrel.rotation.z = -Math.PI / 2
    cylinder(barrel, 0x21566b, 0, -0.013, 0, 0.147, 0.089, 0.934, 22)
    cylinder(barrel, honey, 0, 0.49, 0, 0.183, 0.167, 0.226, 22)
    cylinder(barrel, 0x153449, 0, 0.609, 0, 0.161, 0.169, 0.018)
    oval(barrel, 0x3faacc, 0, 0.621, 0, 0.149, 0.031, 0.149)
    bead(barrel, cream, 0.056, 0.651, 0.058, 0.037, 0.011, 0.029)
    for (const [y, r] of [
      [0.59, 0.184],
      [0.37, 0.162],
      [-0.034, 0.119],
      [-0.361, 0.102],
    ]) {
      ring(barrel, gilt, 0, y, 0, r, 0.018)
    }
    cylinder(barrel, wood, 0, -0.486, 0, 0.074, 0.054, 0.226)
    cylinder(barrel, ink, 0, -0.595, 0, 0.085, 0.085, 0.075)
    star(p, cream, 0.164, 0.001, 0.128, 0.047)
  })
  const gleam = emissive(
    model(root, null, 0, 1.934, 0, (p) => {
      for (let i = 0; i < 6; i++)
        star(p, cream, Math.sin(i * 13) * 0.44, Math.cos(i * 7) * 0.18, 0, i % 2 ? 0.071 : 0.044)
    }),
    0xffd875,
    1.5
  )
  gleam.visible = false
  return {
    root,
    tick(t, progress) {
      const n = progress('scope', 2.02)
      const wish = Math.sin(Math.PI * n)
      tube.rotation.z = 0.46 + wish * 0.39
      tube.rotation.y = -0.11 + wish * 0.35
      gleam.visible = n > 0
      if (gleam.visible) {
        gleam.scale.setScalar(wish)
        gleam.position.y = 1.812 + n * 0.742
      }
    },
  }
}

function phonograph(scene) {
  const root = station(scene, 'radio', -1.497, 1.831, 0.55, (p) => {
    for (const s of sides) {
      for (const z of sides) cylinder(p, walnut, s * 0.331, 0.128, z * 0.211, 0.064, 0.04, 0.235)
    }
    box(p, wood, 0, 0.388, 0, 0.835, 0.446, 0.578, 0.035)
    box(p, walnut, 0, 0.585, 0, 0.918, 0.096, 0.619, 0.024)
    box(p, honey, 0, 0.387, 0.284, 0.708, 0.211, 0.071, 0.028)
    for (let i = -4; i < 5; i++) box(p, walnut, 0.041 * i - 0.105, 0.391, 0.321, 0.021, 0.145, 0.014)
    oval(p, ink, 0.221, 0.39, 0.339, 0.074, 0.074, 0.039)
    bead(p, gilt, 0.225, 0.397, 0.374, 0.058, 0.059, 0.011)
    cord(p, gilt, 0.029, [
      [0.144, 0.693, 0.021],
      [0.286, 0.767, -0.121],
      [0.299, 0.971, -0.19],
      [0.16, 1.133, -0.151],
    ])
    const horn = group(p, 0.13, 1.149, -0.158, -0.47)
    horn.rotation.x = 0.972
    const profile = [
      new T.Vector2(0.034, -0.03),
      new T.Vector2(0.059, 0.141),
      new T.Vector2(0.131, 0.226),
      new T.Vector2(0.258, 0.281),
    ]
    mesh(horn, new T.LatheGeometry(profile, 12), gilt, 0, 0, 0)
    ring(horn, 0xffdc86, 0, 0.28, 0, 0.257, 0.021)
    cylinder(horn, walnut, 0, 0.08, 0, 0.051, 0.04, 0.078)
  })
  contactShadows(root, [[0, 0.013, 0, 0.613, 0.433]])
  const record = model(root, null, -0.127, 0.658, 0.011, (p) => {
    cylinder(p, ink, 0, 0, 0, 0.258, 0.258, 0.041, 34)
    cylinder(p, red, 0, 0.023, 0, 0.102, 0.102, 0.009)
    cylinder(p, honey, 0, 0.039, 0, 0.018, 0.018, 0.036)
    box(p, cream, 0.061, 0.03, 0, 0.03, 0.004, 0.061)
  })
  return {
    root,
    tick(t, progress) {
      const play = progress('radio', 2.353)
      record.rotation.y = -play * tau * 3
    },
  }
}

function greenhouse(scene) {
  const root = station(scene, 'greenhouse', 2.165, 1.873, 0.037, (p) => {
    box(p, wood, 0, 0.153, 0, 1.252, 0.24, 0.627, 0.048)
    box(p, walnut, 0, 0.276, 0, 1.318, 0.091, 0.684, 0.035)
    for (const s of sides) {
      for (const z of sides) {
        rod(p, honey, [s * 0.613, 0.287, 0.298 * z], [s * 0.613, 0.9, 0.298 * z], 0.023)
        rod(p, honey, [s * 0.613, 0.9, 0.298 * z], [s * 0.613, 1.123, 0], 0.022)
        rod(p, gilt, [s * 0.638, 0.894, 0.298 * z], [0, 0.894, 0.298 * z], 0.019)
      }
    }
    rod(p, honey, [-0.644, 1.122, 0], [0.644, 1.122, 0], 0.024)
    for (let i = -1; i < 2; i++) {
      const h = i ? 0.862 : 1.07
      plant(p, i * 0.382, 0.309, 0, h, i ? 0xeba86c : 0xfff4d1)
      for (let j = 0; j < 6; j++) {
        const a = (j * tau) / 6
        bead(
          p,
          i ? cream : red,
          i * 0.382 + 0.069 * Math.cos(a),
          0.32 + h * 0.516 + 0.051 * Math.sin(a),
          0.081,
          0.039,
          0.037,
          0.043
        )
      }
      bead(p, gilt, i * 0.382, 0.32 + h * 0.516, 0.107, 0.04)
    }
  })
  contactShadows(root, [[0, 0.013, 0, 0.872, 0.496]])
  const glass = model(root, null, 0, 0, 0, (p) => {
    for (const z of sides) box(p, 0xa2e9ea, 0, 1.004, 0.149 * z, 1.241, 0.019, 0.361).rotation.x = z * 0.641
    box(p, 0x94dfdb, 0, 0.606, -0.306, 1.217, 0.571, 0.019)
  })
  glass.material.transparent = true
  glass.material.opacity = 0.29
  glass.material.depthWrite = false
  glass.castShadow = false
  const drops = emissive(
    model(root, null, 0, 1.076, 0.094, (p) => {
      for (let i = -4; i <= 4; i++)
        bead(p, 0x7ee8fb, i * 0.123, 0.08 * Math.sin(i * 13), 0, 0.019, 0.043, 0.017)
    }),
    0x5adffe
  )
  drops.visible = false
  return {
    root,
    tick(t, progress) {
      const fall = (progress('greenhouse', 1.804) * 3) % 1
      drops.visible = fall > 0
      if (drops.visible) {
        drops.position.y = 0.925 - 0.447 * fall
        drops.scale.y = Math.sin(fall * Math.PI)
      }
    },
  }
}

// 新家具按最高等级懒加载。切换房屋外观不撤走室内的能力。
export function upgrades(scene) {
  const plans = [kitchen, observatory, phonograph, greenhouse]
  const built = []
  return {
    sync(level) {
      while (built.length < Math.min(plans.length, level - 1)) built.push(plans[built.length](scene))
      built.forEach(({ root }, index) => {
        root.visible = index + 2 <= level
      })
    },
    tick(t, progress) {
      for (const item of built) if (item.root.visible) item.tick(t, progress)
    },
  }
}
