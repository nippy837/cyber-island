import { cylinder, group, oval, randomSequence, tau } from './shapes.js'
import { ivory, model } from './lifeShapes.js'
import { bead, fabric } from './tailoring.js'
import { fanCoral, sandStar } from './shallows.js'

const rock = [0x5c9492, 0x71a099, 0x497a82, 0x7eaea7]

// 一座被海水冲出孔洞的砂岩拱门，边缘夹着小贝壳和附着在石头上的海绵。
function arch(parent, random) {
  const arch = group(parent, -1.73, 0.31, -1.66, 0.088)
  for (let i = 0; i <= 10; i++) {
    const a = (Math.PI * i) / 10
    const x = 1.51 * Math.cos(a)
    const y = 1.56 * Math.sin(a)
    const s = 0.39 + 0.159 * random()
    const stone = group(arch, x, y, 0, (random() - 0.5) * 0.47)
    stone.rotation.z = a - Math.PI / 2
    oval(stone, rock[i % 4], 0, 0, 0, 0.356 + random() * 0.168, s, 0.493 + random() * 0.267, true)
    oval(stone, rock[(i + 3) % 4], 0.084, 0.089, 0.359, 0.271, s * 0.713, 0.315, true)
    if (i > 1 && i < 9) {
      oval(stone, 0x68bf88, -0.021, s * 0.795, 0, 0.385, 0.11, 0.428, true)
      for (let j = 0; j < 5; ++j) {
        const sponge = group(stone, 0.11 * (j - 2), s * 0.828, random() * 0.316 - 0.172)
        sponge.rotation.z = (2 - j) * 0.277
        const h = random() * 0.296 + 0.139
        bead(sponge, i % 3 ? 0x8ed572 : 0xffac50, 0, h * 0.5, 0, 0.066, h * 0.587, 0.078)
        bead(sponge, i % 3 ? 0xcce878 : 0xffdc69, 0, h, 0, 0.043)
      }
    }
    if (i % 2) {
      for (let j = 0; j < 5; j++) {
        const s = random() * 0.046 + 0.039
        bead(stone, ivory, 0.117 * (j - 2), 0.025 * Math.sin(2 * j), 0.596, s, s, 1.43 * s)
      }
    }
  }
}

// 同一块浅滩上烘焙近岸的暖沙色、远处蓝绿色的水光与石块脚下的阴影。
function bank(p, stones) {
  const edge = group(p, 0, 0, 0)
  edge.scale.set(4.81, 1, 3.768)
  cylinder(edge, 0x2d8586, 0, -0.376, 0, 1.025, 0.888, 0.869, 42)
  cylinder(edge, 0x68bdb2, 0, 0.123, 0, 1.004, 1.034, 0.228, 42)
  cylinder(edge, 0xf3c58c, 0, 0.224, 0, 1, 1.004, 0.094, 42)
  fabric(
    p,
    0xffffff,
    100,
    38,
    (u, v) => {
      const x = 4.81 * Math.cos(tau * u) * v
      const z = 3.768 * Math.sin(tau * u) * v
      const rise = 0.024 * Math.sin(5.8 * x + 1.4 * z) + 0.035 * Math.cos(3.34 * z - 0.35 * x)
      return [x, v === 1 ? 0.227 : 0.327 + rise, z]
    },
    (c, u, v, [x, , z]) => {
      c.setHex(0xffdf9c)
      const d = Math.max(0, (v - 0.67) * 2.703)
      const light = 0.965 + 0.077 * Math.sin(5.31 * x + 1.6 * z) + 0.062 * Math.cos(z * 5.57)
      c.r *= 1 - 0.82 * d
      c.g *= 1 - 0.249 * d
      c.b += 0.186 * d
      let shadow = 0
      for (const [sx, sz, r] of stones) {
        const q = ((sx - x) ** 2 + (sz - z) ** 2) / (r * r)
        shadow = Math.max(shadow, 1 / (1 + q * q))
      }
      return c.multiplyScalar(light * (1 - 0.64 * shadow))
    }
  )
}

export function buildBay(root, clock) {
  const rand = randomSequence(173)
  const rocks = [
    [-3.08, -1.56, 1.059],
    [-0.32, -1.696, 0.676],
    [2.344, -1.624, 1.367],
    [3.579, -0.221, 0.883],
    [2.906, 1.298, 0.568],
    [-2.963, 1.68, 0.689],
  ]
  const floor = model(root, null, 0, 0, 0, (p) => {
    bank(p, rocks)
    arch(p, rand)
    // 露出沙滩的碎礁打破规则的圆形边缘。使用独立的随机序列，不改变贝壳、海星的位置。
    const edge = randomSequence(839)
    for (let i = 0; i < 47; ++i) {
      const a = (i * tau) / 47
      const w = 0.144 + 0.214 * edge()
      const rim = group(p, 4.717 * Math.cos(a), 0.096, 3.66 * Math.sin(a), -a)
      oval(rim, rock[i % rock.length], 0, 0, 0, w, w * 1.27, 0.278 + 0.38 * w, true)
      if (i % 3) oval(rim, 0x8bc9aa, 0, w * 0.918, 0, w * 0.912, 0.071, w, true)
    }
    for (const [x, z, s] of rocks) {
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8
        const r = s * (i ? 0.32 + rand() * 0.179 : 0.848)
        const dx = i ? x + 0.732 * s * Math.cos(a) : x
        const dz = i ? z + 0.52 * s * Math.sin(a) : z
        oval(p, rock[i % 4], dx, 0.343, dz, r, r * (0.688 + 0.776 * rand()), 0.794 * r, true)
      }
    }
    for (let i = 0; i < 120; i++) {
      const a = 2.39 * i
      const r = 0.656 + 0.316 * rand()
      const size = 0.04 + rand() ** 2 * 0.149
      oval(
        p,
        [0xd0ceb5, ivory, 0xe4a775, 0x70a89d][i % 4],
        4.8 * r * Math.cos(a),
        0.32,
        3.71 * r * Math.sin(a),
        size,
        0.589 * size,
        1.31 * size,
        true
      )
    }
    fanCoral(p, 1.535, 0.434, -1.085, 5.378)
    fanCoral(p, 2.705, 0.298, 1.263, 3.063, 0xff993c)
    fanCoral(p, -3.581, 0.291, -0.482, 4.736, 0xfc8793)
    sandStar(p, -0.91, 0.395, 2.056, 4.75).rotation.y = -0.48
    sandStar(p, 1.604, 0.361, 1.756, 3.128)
    sandStar(p, -2.268, 0.355, 0.931, 2.58)
    for (let i = 0; i < 13; i++) {
      const shell = group(p, 3.62 * Math.cos(i * 2.5), 0.348, 2.722 * Math.sin(i * 2.5), i)
      for (let j = -3; j <= 3; j++) {
        const rib = group(shell, 0, 0, 0, j * 0.305)
        bead(rib, j % 2 ? 0xff9788 : 0xffdbb9, 0, 0.033, 0.111, 0.038, 0.047, 0.128)
      }
    }
  })
  caustics(floor, clock)
  return [
    [-3.61, -0.796, 4.773],
    [-2.6, 1.377, 2.711],
    [-0.771, -1.535, 4.89],
    [2.658, -2.217, 6.556],
    [3.474, 0.201, 4.129],
    [2.27, 1.334, 2.24],
  ]
}

export function caustics(floor, clock) {
  // 让交叠的浅水光纹贴着沙床与石头流动，保留场景中原有的光照与阴影。
  floor.material.onBeforeCompile = (shader) => {
    shader.uniforms.bayTime = clock
    shader.vertexShader =
      'varying vec3 bay;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n bay = position;')
    shader.fragmentShader =
      'varying vec3 bay; uniform float bayTime;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 q = bay.xz * 6.8 + bay.y * 1.37;
      float t = bayTime * .49;
      q += .59 * sin(q.yx + vec2(.41, .74) * t) + .352 * cos(q * .861 - t);
      float v = sin(q.x + .74 * t) + cos(q.y - .92 * t) + .67 * cos(.72 * q.x + q.y + t);
      float rim = (1. - smoothstep(.02,.326,abs(v))) * smoothstep(-.127,.334,bay.y);
      diffuseColor.rgb += vec3(.17,.185,.114) * rim * (.76 + .24 * sin(q.y + t));
    `
      )
  }
}
