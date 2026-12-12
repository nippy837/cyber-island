import * as T from 'three'
import { box, cylinder, group, oval, randomSequence, tau } from './shapes.js'
import {
  evergreen,
  flame,
  gold,
  grassTuft,
  ink,
  islet,
  ivory,
  model,
  oak,
  pool,
  rod,
  sides,
  teal,
} from './lifeShapes.js'
import { chest, fishModel } from './habitat.js'

function palm(root, x, z, size, slant) {
  const tree = group(root, x, 0.321, z)
  tree.scale.setScalar(size)
  tree.rotation.z = slant
  for (let i = 0; i < 8; i++) {
    const r = 0.164 - 0.008 * i
    cylinder(tree, i % 2 ? oak : 0xd89757, 0, 0.146 + i * 0.278, 0, r, r * 1.15, 0.287, 9)
  }
  for (let i = 0; i < 12; i++) {
    const leaf = group(tree, 0, 2.204, 0, i * 2.398)
    leaf.rotation.z = i % 2 ? 0.737 : 0.384
    const shade = [0x159950, 0x51c032, 0x208d67][i % 3]
    oval(leaf, shade, 0.384, 0, 0, 0.548, 0.087, 0.23, true)
    oval(leaf, shade, 0.946, -0.287, 0, 0.568, 0.067, 0.199, true).rotation.z = -0.79
    if (i < 4) oval(leaf, 0xa66836, 0.036, -0.27, 0.068, 0.154)
  }
}

function wild(root) {
  const rng = randomSequence(129)
  model(root, null, 0, 0, 0, (p) => {
    islet(p, 5, 3.621, 0xfce2a8)
    oval(p, 0x8dcf55, -0.629, 0.281, -0.41, 3.549, 0.309, 2.374)
    for (let i = 0; i < 50; i++) {
      const a = rng() * tau
      grassTuft(p, -0.74 + Math.cos(a) * 3.021, -0.42 + Math.sin(a) * 1.993, 0.491 + rng())
    }
    for (const [x, z, s, slant] of [
      [-2.694, -0.681, 1.162, 0.289],
      [-2.6, 0.348, 1.061, -0.341],
      [2.401, -1.561, 1.146, -0.316],
      [3.117, -0.425, 0.829, 0.385],
      [1.29, -2.237, 0.889, 0.162],
    ])
      palm(p, x, z, s, slant)
    for (let i = 0; i < 11; i++) {
      const x = Math.cos(1.77 * i) * 1.557,
        z = -1.356 + Math.sin(2.398 * i) * 0.66
      const s = 0.51 + rng() * 0.838
      oval(p, i % 2 ? 0x789aa1 : 0x648186, x, s * 0.924, z, 0.962, s * 1.11, 0.817, true)
      oval(p, 0x66b942, x, s * 1.956, z, 0.656, 0.217, 0.514, true)
    }
    oval(p, 0x43d9d2, 0, 0.483, 0.32, 1.381, 0.154, 1.213)
    oval(p, 0x40bad6, 0, 0.516, 0.278, 1.132, 0.142, 0.911)
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.133
      rod(p, i % 2 ? 0x7ce7f0 : pool, [x, 2.044, -0.397], [x, 0.6, 0.052], 0.181, 0.114)
      oval(p, 0xcaffff, x, 0.681, 0.132, 0.153, 0.084, 0.164)
    }
    for (let i = 0; i < 10; i++) {
      const a = 0.68 + i * 0.206
      oval(p, 0x7a9394, 1.362 * Math.cos(a), 0.574, 0.3 + 1.136 * Math.sin(a), 0.219, 0.108, 0.178, true)
    }
    const treasure = group(p, 1.682, 0.442, 1.474, -0.391)
    treasure.scale.setScalar(1.627)
    treasure.userData.part = 'souvenir:wild'
    chest(treasure)
    for (let i = 0; i < 7; i++) {
      const x = 0.67 - rng() * 3.769,
        z = 1.569 + rng() * 1.314
      for (let j = 0; j < 5; j++) {
        const star = group(p, x, 0.354, z, (j * tau) / 5 + i)
        oval(star, 0xff6c3d, 0.091, 0, 0, 0.147, 0.043, 0.061)
      }
    }
  })
  const spray = Array.from({ length: 10 }, () => oval(root, 0xebffff, 0, 0, 0, 0.043, 0.064, 0.043))
  return (t) =>
    spray.forEach((d, i) => {
      const u = (i / 10 + t * 1.36) % 1
      d.position.set(Math.cos(i * 2.51) * 0.39, 0.659 + 1.47 * (1 - u * u), -0.099 + u * 0.372)
    })
}

// 深海背景固定在相机远端。折射光束由海面向下扩散，靠近海床逐渐消失。
function sunbeams(root) {
  const clock = { value: 0 }
  const ocean = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { time: clock },
      vertexShader: `
      varying vec2 p;
      void main(){ p=uv; gl_Position=vec4(position.xy,.999,1.); }
    `,
      fragmentShader: `
      varying vec2 p;
      uniform float time;
      void main(){
        float t = time * .34;
        float a = (p.x - .58) / (1.39 - .68 * p.y);
        float ripple = a * 31. + sin(a * 8. - t) + .26 * sin(33. * a + t);
        float edge = sin(ripple) + .36 * sin(2.67 * ripple - t);
        float beam = .52 * smoothstep(-.4,1.29,edge)
                   + .23 * smoothstep(.18,1.,sin(3.6*ripple + t))
                   + .25 * smoothstep(.44,.99,cos(9.*ripple - t));
        float light = pow(p.y,1.4) * (1. - .72 * abs(p.x - .58));
        vec3 sea = mix(vec3(.021,.123,.281),vec3(.036,.664,.794),light);
        gl_FragColor = vec4(sea + vec3(.26,.39,.33) * beam * light,1.);
      }
    `,
    }),
  )
  ocean.raycast = () => {}
  ocean.frustumCulled = false
  root.add(ocean)
  return clock
}

function reef(root) {
  const rng = randomSequence(3812)
  const clock = sunbeams(root)
  model(root, null, 0, 0, 0, (p) => {
    const ridge = group(p, 0, 0, 0)
    ridge.scale.set(4.525, 1, 3.602)
    cylinder(ridge, 0x244665, 0, -0.541, 0, 1.02, 0.75, 1.275, 21)
    cylinder(ridge, 0x387994, 0, 0.122, 0, 0.88, 1.037, 0.292, 21)
    cylinder(ridge, 0xa3dbc0, 0, 0.281, 0, 0.813, 0.89, 0.102, 21)
    for (let i = 0; i < 23; i++) {
      const a = (tau * i) / 23
      oval(
        p,
        i % 2 ? 0x337690 : 0x499eb0,
        Math.cos(a) * 4.051,
        0.032,
        Math.sin(a) * 3.286,
        0.417,
        0.206 + 0.221 * Math.cos(i) ** 2,
        0.36,
        true,
      )
    }
    const palette = [0xf56984, 0x7b5adc, 0xfc8b26, 0x40bc88, 0xb083f0]
    for (let i = 0; i < 34; i++) {
      const a = (i * tau) / 34,
        r = 0.531 + rng() * 0.249
      const x = 4.51 * r * Math.cos(a),
        z = 3.46 * r * Math.sin(a)
      const coral = group(p, x, 0.33, z, rng() * tau)
      const color = palette[i % 5]
      const s = (0.539 + rng() * 0.921) * (z > 0 ? 0.596 : 1.377)
      coral.scale.setScalar(s)
      oval(coral, 0x377fa7, 0, 0.098, 0, 0.43, 0.267, 0.347, true)
      if (i % 2) {
        for (let n = -1; n <= 1; n++) {
          const h = 0.358 + rng() * 0.399
          cylinder(coral, color, n * 0.218, 0.214 + h / 2, 0, 0.109, 0.082, h, 8)
          cylinder(coral, ink, n * 0.218, 0.213 + h, 0, 0.076, 0.058, 0.009, 8)
        }
      } else {
        cylinder(coral, color, 0, 0.599, 0, 0.055, 0.105, 0.887, 7)
        for (let k = 0; k < 5; k++) {
          const arm = group(coral, 0, 0.264 + 0.13 * k, 0, 2.39 * k)
          rod(arm, color, [0, 0, 0], [0.216, 0.151, 0], 0.057, 0.046)
          rod(arm, color, [0.216, 0.151, 0], [0.22, 0.313, 0], 0.046, 0.041)
        }
      }
    }
    const oyster = group(p, -0.196, 0.535, 0.186, 0.193)
    oyster.userData.part = 'souvenir:reef'
    for (let i = -5; i <= 5; i++) {
      const rib = group(oyster, 0, 0, -0.672, i * 0.199)
      oval(rib, 0xf6a4b4, 0, 0, 0.786, 0.187, 0.121, 0.823)
      oval(rib, 0xfcbece, 0, 0.609, 0.461, 0.191, 0.812, 0.116).rotation.x = 0.55
    }
    oval(oyster, 0xfff4c8, 0, 0.511, 0.51, 0.457)
    oval(oyster, 0xffffff, -0.127, 0.788, 0.842, 0.087)
  })
  const school = ['clown', 'rainfish', 'bluefish', 'jelly', 'koi', 'lantern', 'clown', 'puffer', 'jelly'].map(
    (id, i) => {
      const fish = model(root, 'reefFish:' + id, 0, 0, 0, (p) => fishModel(p, id))
      fish.scale.setScalar(i % 3 ? 1.578 : 1.947)
      fish.castShadow = false
      return fish
    },
  )
  const bubble = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshPhongMaterial({ color: 0xc2ffff, opacity: 0.461, transparent: true, depthWrite: false }),
    55,
  )
  root.add(bubble)
  const dummy = new T.Object3D()
  return (t) => {
    clock.value = t
    for (let i = 0; i < 55; i++) {
      const u = (i * 0.413 + t * 0.129) % 1
      dummy.position.set(
        Math.sin(11.76 * i) * 3.66 + 0.228 * Math.cos(t + i),
        0.339 + u * 3.993,
        Math.cos(9.223 * i) * 2.38,
      )
      dummy.scale.setScalar((0.052 + 0.033 * Math.cos(i)) * Math.sin(u * Math.PI))
      dummy.updateMatrix()
      bubble.setMatrixAt(i, dummy.matrix)
    }
    bubble.instanceMatrix.needsUpdate = true
    school.forEach((fish, i) => {
      const a = t * 0.361 + i * 2.397
      fish.position.set(
        3.23 * Math.sin(a),
        1.79 + 0.504 * Math.sin(i * 15) + 0.173 * Math.cos(i + t),
        2.134 * Math.cos(a),
      )
      fish.rotation.y = Math.atan2(0.91 * Math.sin(a), Math.cos(a))
    })
  }
}

function bridge(p, x, z, length, yaw) {
  const span = group(p, x, 0.295, z, yaw)
  for (let i = 0; i < 16; i++) {
    const u = i / 15
    box(span, 0xbf7241, (i * length) / 15, 0.1 * Math.sin(Math.PI * u), 0, length / 16, 0.078, 0.549)
    for (const s of sides) {
      if (i % 3 === 0) cylinder(span, oak, (i * length) / 15, 0, 0.254 * s, 0.037, 0.048, 0.756, 7)
    }
  }
  for (const s of sides) box(span, ivory, length / 2, 0.385, 0.254 * s, length, 0.041, 0.054)
}

function archipelago(root) {
  model(root, null, 0, 0, 0, (p) => {
    const main = group(p, 0, 0, -0.824)
    islet(main, 2.31, 2.031)
    for (const s of sides) {
      const wing = group(p, 3.673 * s, 0, 1.113)
      islet(wing, 1.457, 1.243, s > 0 ? 0xffd671 : 0x74cf64)
      bridge(p, 1.431 * s, -0.078, 1.68, s > 0 ? -0.495 : Math.PI + 0.495)
      if (s > 0) {
        palm(wing, 0.315, -0.118, 0.827, -0.161)
        box(wing, ivory, -0.319, 0.369, 0.303, 0.641, 0.041, 0.382)
      } else {
        for (let i = 0; i < 5; i++) {
          evergreen(wing, Math.cos(i * 2.48) * 0.529, 0.33, Math.sin(i * 2.48) * 0.49, 0.608 + 0.561 * (i % 3))
        }
        const chestOnShore = group(wing, 0.117, 0.322, 0.727)
        chestOnShore.userData.part = 'souvenir:archipelago'
        chestOnShore.scale.setScalar(1.37)
        chest(chestOnShore)
      }
    }
    for (let i = 0; i < 12; i++) grassTuft(main, Math.sin(i * 2.377) * 1.508, Math.cos(i * 2.377) * 1.332, 0.918)
    const tower = group(main, 0, 0.33, -0.126)
    tower.userData.part = 'castle'
    cylinder(tower, 0xffebbb, 0, 0.581, 0, 0.922, 1.012, 1.163, 16)
    box(tower, oak, 0, 0.388, 0.952, 0.473, 0.781, 0.126, 0.042)
    for (let i = 0; i < 8; i++) {
      const frame = group(tower, 0, 0, 0, ((i + 0.5) * tau) / 8)
      box(frame, teal, 0, 0.781, 0.968, 0.245, 0.414, 0.073)
    }
    cylinder(tower, flame, 0, 1.403, 0, 0.521, 1.198, 0.559, 16)
    cylinder(tower, ivory, 0, 1.976, 0, 0.441, 0.512, 0.868, 16)
    cylinder(tower, teal, 0, 2.779, 0, 0.012, 0.717, 1.011, 16)
    cylinder(tower, oak, 0, 3.519, 0, 0.023, 0.028, 0.688)
    box(tower, gold, 0.238, 3.719, 0, 0.473, 0.272, 0.033)
    for (const side of sides) {
      const turret = group(main, side * 0.976, 0.33, 0.229)
      cylinder(turret, ivory, 0, 0.772, 0, 0.332, 0.431, 1.544)
      cylinder(turret, flame, 0, 1.836, 0, 0.031, 0.483, 0.817)
      oval(turret, gold, 0, 2.276, 0, 0.083)
      box(turret, teal, 0, 1.098, 0.366, 0.148, 0.317, 0.084)
    }
  })
}

const build = { wild, reef, archipelago }

export function createExpeditions(scene) {
  const visited = new Map()
  let active
  return {
    sync(id) {
      if (active?.id === id) return
      if (active) active.root.visible = false
      if (id && !visited.has(id) && Object.hasOwn(build, id)) {
        const root = group(scene, 0, 0, 0)
        root.userData.part = 'explore:' + id
        visited.set(id, { root, id, animate: build[id](root) })
      }
      active = visited.get(id)
      if (active) active.root.visible = true
    },
    tick(time) {
      active?.animate?.(time)
    },
  }
}
