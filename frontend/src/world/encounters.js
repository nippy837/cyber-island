import * as T from 'three'
import { batch, cylinder, oval, partGroup, place, ring, tau } from './shapes.js'

const random = T.MathUtils.randFloat
const flowers = [
  [-1.65, 1.69],
  [0.8, 2.16],
  [1.79, 2.32],
  [3.39, 1.56],
]
const choose = (places) => places[Math.floor(Math.random() * places.length)]

// 只在合适的天气下安排相遇，天气恢复时不会补播错过的事件。
function encounter(root, duration, pause, start, animate, first = [1, 4]) {
  root.visible = false
  let next
  return (time, enabled, still = false) => {
    if (!enabled) {
      root.visible = false
      next = undefined
      return
    }
    // 减少动态效果时，停在最容易辨认和点选的位置，保留昆虫图鉴入口。
    if (still) {
      if (!root.visible) start?.()
      root.visible = true
      next = time - duration * 0.4
      animate(duration * 0.4)
      return
    }
    if (next === undefined) next = time + random(...first)
    if (time < next) return
    if (!root.visible) {
      start?.()
      root.visible = true
    }
    const t = time - next
    if (t >= duration) {
      root.visible = false
      next = time + random(...pause)
    } else animate(t)
  }
}

function splash(parent, x) {
  const ripple = place(
    parent,
    new T.Mesh(
      new T.RingGeometry(0.91, 1, 32),
      new T.MeshBasicMaterial({ color: 0xe2ffff, transparent: true, depthWrite: false }),
    ),
    x,
    0.025,
    0,
  )
  ripple.rotation.x = -Math.PI / 2
  const spray = new T.Group()
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7
    oval(spray, 0xe2ffff, Math.cos(a) * 0.27, random(-0.08, 0.08), Math.sin(a) * 0.27, 0.032, 0.056, 0.032)
  }
  const drops = place(parent, batch(spray), x, 0, 0)
  drops.castShadow = false
  return (t) => {
    ripple.visible = t >= 0 && t < 0.76
    drops.visible = t >= 0 && t < 0.4
    if (!ripple.visible) return
    ripple.scale.setScalar(0.1 + t * 0.62)
    ripple.material.opacity = 1 - t / 0.76
    drops.position.y = t * (2.4 - 6 * t)
    drops.scale.set(0.42 + 2 * t, 1 - 2 * t, 0.42 + 2 * t)
  }
}

function leaper(parent, color, z, size) {
  const fish = new T.Group()
  oval(fish, color, 0, 0, 0, 0.247, 0.13, 0.115)
  oval(fish, 0xffecae, 0.018, -0.049, 0, 0.196, 0.093, 0.105)
  for (const side of [-1, 1]) {
    oval(fish, color, -0.255, 0.054 * side, 0, 0.106, 0.049, 0.03).rotation.z = -side * 0.63
    oval(fish, 0x233448, 0.135, 0.031, 0.097 * side, 0.025)
    oval(fish, 0xffbd48, -0.037, -0.02, 0.111 * side, 0.073, 0.045, 0.019).rotation.z = 0.39
  }
  const leap = place(parent, new T.Group(), 0, 0, z)
  const body = place(leap, batch(fish), 0, 0, 0)
  body.scale.setScalar(size)
  body.castShadow = false
  const takeoff = splash(leap, -0.84)
  const landing = splash(leap, 0.84)
  return (t) => {
    leap.visible = t > -0.1 && t < 1.76
    if (!leap.visible) return
    // 让鱼头朝着抛物线的切线，海平面自然遮住水下部分。
    body.position.set(1.68 * (t - 0.5), 3.65 * t * (1 - t) * size, 0)
    body.rotation.z = Math.atan2(3.65 * (1 - 2 * t) * size, 1.68)
    takeoff(t)
    landing(t - 1)
  }
}

function flyingFish(scene) {
  const shoal = partGroup(scene, 'fish')
  const first = leaper(shoal, 0xff7048, 0, 1)
  const second = leaper(shoal, 0xff9943, 0.33, 0.72)
  let paired
  return encounter(
    shoal,
    2.25,
    [14, 45],
    () => {
      const [x, z] = choose([
        [-3.73, 4.66],
        [-1.72, 5.19],
        [2.07, 5.34],
      ])
      shoal.position.set(x, 0, z)
      shoal.scale.x = Math.random() < 0.5 ? 1 : -1
      paired = Math.random() < 0.45
    },
    (t) => {
      first(t - 0.1)
      second(paired ? t - 0.48 : -1)
    },
  )
}

function butterfly(scene) {
  const insect = partGroup(scene, 'butterfly')
  oval(insect, 0x283153, 0, 0, 0, 0.026, 0.029, 0.123)
  const wings = [-1, 1].map((side) => {
    const wing = new T.Group()
    oval(wing, 0x254490, 0.13 * side, 0, -0.061, 0.14, 0.02, 0.097)
    oval(wing, 0x53edff, 0.112 * side, 0, -0.058, 0.101, 0.025, 0.076)
    oval(wing, 0x618dff, 0.101 * side, 0, 0.066, 0.094, 0.018, 0.075)
    oval(wing, 0xfffcc9, 0.131 * side, 0, 0.066, 0.031, 0.021, 0.031)
    return place(insect, batch(wing), 0, 0, 0)
  })
  let perch
  insect.traverse((obj) => {
    obj.castShadow = false
  })
  return encounter(
    insect,
    10,
    [12, 34],
    () => {
      perch = choose(flowers)
    },
    (t) => {
      const hover = 0.5 + 0.5 * Math.cos(t * 1.87)
      insect.scale.setScalar(T.MathUtils.smoothstep(Math.min(t, 10 - t), 0, 1))
      insect.position.set(
        perch[0] + 0.37 * hover * Math.cos(t),
        1 + hover * 0.39 + 0.041 * Math.sin(t * 6),
        perch[1] + 0.23 * hover * Math.sin(t),
      )
      insect.rotation.y = Math.PI - t
      wings[0].rotation.z = -0.48 - 0.64 * Math.sin(19 * t)
      wings[1].rotation.z = -wings[0].rotation.z
    },
  )
}

function fireflies(scene) {
  const swarm = partGroup(scene, 'firefly')
  const light = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying float facing;
      void main() {
        facing = normalize(normalMatrix * normal).z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying float facing;
      void main() {
        float d = max(0., facing);
        gl_FragColor = vec4(1., 1., .46, .38 * pow(d, 4.) + pow(d, 42.));
      }`,
  })
  const glow = new T.SphereGeometry(1, 12, 10)
  const bugs = Array.from({ length: 7 }, (_, i) => {
    const [x, z] = flowers[i % flowers.length]
    return { mesh: place(swarm, new T.Mesh(glow, light), x, 0, z), x, z, phase: random(0, tau) }
  })
  return encounter(swarm, 16, [9, 25], null, (t) => {
    const fade = T.MathUtils.smoothstep(Math.min(t, 16 - t), 0, 1.5)
    for (const { mesh, x, z, phase } of bugs) {
      const angle = phase + t
      mesh.position.set(
        x + 0.51 * Math.sin(angle),
        1.24 + 0.23 * Math.sin(1.4 * angle),
        z + 0.29 * Math.cos(angle),
      )
      mesh.scale.setScalar(0.153 * fade * (0.62 + 0.38 * Math.sin(angle * 2.4)))
    }
  })
}

// 潮水偶尔带来一封信，同一只瓶子在漂走前可以反复读。
function driftBottle(scene) {
  const tide = partGroup(scene, 'letter')
  const model = new T.Group()
  cylinder(model, 0x057c8c, 0, 0.2, 0, 0.18, 0.17, 0.42)
  oval(model, 0x3dcfc6, 0, 0.4, 0, 0.18, 0.13, 0.18)
  cylinder(model, 0x077d8f, 0, 0.52, 0, 0.085, 0.09, 0.19)
  cylinder(model, 0xd38638, 0, 0.65, 0, 0.079, 0.075, 0.12)
  ring(model, 0x85f9e3, 0, 0.58, 0, 0.091, 0.024)
  cylinder(model, 0xfff2bd, 0, 0.22, 0, 0.182, 0.181, 0.23)
  oval(model, 0xf35232, 0, 0.23, 0.18, 0.067, 0.07, 0.024)
  const bottle = place(tide, batch(model), 0, 0, 0)
  bottle.castShadow = false
  const foam = ring(tide, 0xccffff, 0, 0.019, 0, 0.38, 0.016)
  foam.raycast = () => {}
  foam.castShadow = false
  return encounter(
    tide,
    35,
    [80, 220],
    () => {
      tide.userData.part = 'letter' + Math.floor(random(0, 5))
    },
    (t) => {
      const sway = Math.sin(t * 1.85)
      const arrival = T.MathUtils.smoothstep(t, 0, 6)
      const retreat = T.MathUtils.smoothstep(t, 27, 35)
      tide.position.set(-5.8 + 2.45 * arrival + 1.4 * retreat, 0.003, 5.7 - 1.63 * arrival + 3.05 * retreat)
      tide.scale.setScalar(T.MathUtils.smoothstep(Math.min(t, 35 - t), 0, 2))
      bottle.rotation.z = -0.48 + sway * 0.18
      bottle.position.y = -0.038 + sway * 0.045
      foam.scale.setScalar(0.85 + 0.18 * sway)
    },
    [12, 40],
  )
}

export function createEncounters(scene) {
  const fish = flyingFish(scene)
  const flutter = butterfly(scene)
  const glow = fireflies(scene)
  const letter = driftBottle(scene)
  return (time, weather, season, dark, still) => {
    const quiet = weather === 'clear' || weather === 'cloudy'
    const warm = quiet && season !== 'winter'
    fish(time, quiet && !still)
    flutter(time, warm && !dark && weather === 'clear', still)
    glow(time, warm && dark, still)
    letter(time, !still)
  }
}
