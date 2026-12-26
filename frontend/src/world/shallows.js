import * as T from 'three'
import { group, oval, randomSequence, tau } from './shapes.js'
import { ivory, model, rod } from './lifeShapes.js'
import { bead, fabric } from './tailoring.js'

// 单簇海草从同一处生根，叶缘弯曲，叶尖比海床附近明亮。
export function meadow(parent, x, y, z, scale, seed, compact = false) {
  const random = randomSequence(seed)
  const leaves = model(parent, null, x, y, z, (root) => {
    for (let i = 0; i < (compact ? 8 : 11); i++) {
      const h = 0.107 + random() * 0.216
      const width = (compact ? 0.018 : 0.009) + random() * 0.014
      const bend = (random() - 0.5) * 0.217
      const offset = (random() - 0.5) * 0.08
      const leaf = group(root, offset, 0, 0.023 * Math.sin(i * 2.4), 1.16 * Math.cos(i * 2.71))
      fabric(
        leaf,
        [0x159983, 0x40c889, 0x88d668][i % 3],
        compact ? 1 : 2,
        compact ? 5 : 8,
        (u, v) => {
          const spread = width * Math.sin((0.173 + v * 0.827) * Math.PI) ** 0.6
          return [
            bend * v + 0.016 * Math.sin(5.3 * v) + (u * 2 - 1) * spread,
            h * v,
            0.039 * v * v - spread * Math.abs(u - 0.5),
          ]
        },
        (c, u, v) => c.setScalar(0.51 + 0.69 * v + 0.13 * Math.sin(u * Math.PI))
      )
    }
  })
  leaves.castShadow = false
  leaves.scale.setScalar(scale)
  return leaves
}

export function fanCoral(parent, x, y, z, scale, color = 0xff7465) {
  const p = group(parent, x, y, z)
  p.scale.setScalar(scale)
  const wood = (a, b, size) => {
    rod(p, color, a, b, size, size * 0.67)
    bead(p, color, ...b, size * 0.72)
  }
  wood([0, 0, 0], [0, 0.108, 0], 0.022)
  for (let i = -2; i <= 2; ++i) {
    const branch = group(p, 0, 0.072 - Math.abs(i) * 0.02, 0, i * 0.237)
    const color2 = i % 2 ? 0xffb683 : ivory
    const h = 0.116 + 0.012 * Math.sin(i)
    const x = i * 0.055
    rod(branch, color, [0, 0, 0], [x, h * 0.43, 0], 0.015, 0.012)
    bead(branch, color, x, h * 0.43, 0, 0.013)
    rod(branch, color, [x, h * 0.43, 0], [x, h, 0], 0.012, 0.009)
    bead(branch, color2, x, h, 0, 0.01)
    rod(branch, color, [x, h * 0.522, 0], [x + 0.032, h * 0.786, 0.014], 0.011, 0.007)
    bead(branch, color, x + 0.032, h * 0.786, 0.014, 0.008)
  }
}

export function sandStar(root, x, y, z, scale) {
  const star = group(root, x, y, z)
  star.scale.setScalar(scale)
  for (let j = 0; j < 5; j++) {
    const arm = group(star, 0, 0, 0, (j * tau) / 5)
    oval(arm, 0xfa6741, 0.03, 0, 0, 0.048, 0.014, 0.019)
    for (let k = 0; k < 3; k++) bead(arm, 0xffd287, 0.019 + 0.015 * k, 0.013, 0, 0.0036)
  }
  return star
}

// 同一批实例兼顾带反光的气泡和极细的悬浮颗粒。
export function bubbles(parent, width, bottom, height, depth, count) {
  const clouds = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec3 n;
      void main() {
        n = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
      fragmentShader: `
      varying vec3 n;
      void main() {
        vec3 v = normalize(n);
        float glint = smoothstep(.92, 1., dot(v, vec3(-.45,.58,.682)));
        float edge = .86 * pow(1. - abs(v.z), 1.33);
        gl_FragColor = vec4(.8, .985, 1., .13 + edge + .83 * glint);
      }`,
    }),
    count
  )
  clouds.frustumCulled = false
  clouds.raycast = () => {}
  parent.add(clouds)
  const point = new T.Object3D()
  return (time) => {
    for (let i = 0; i < count; i++) {
      const mote = i % 3 === 0
      const u = (i * 0.419 + time * (mote ? 0.058 : 0.19 + 0.079 * Math.cos(i))) % 1
      const x = mote ? 0.86 * Math.cos(1.512 * i) : (i % 2 ? 0.71 : -0.692) + 0.085 * Math.sin(i)
      point.position.set(
        width * (x + 0.061 * Math.sin(9 * u + i)),
        bottom + u * height,
        depth * Math.cos(i * 5.333)
      )
      point.scale.setScalar(
        height * (mote ? 0.0045 : 0.019 + 0.009 * Math.sin(i * 8.612)) * Math.sin(u * Math.PI) ** 0.4
      )
      point.updateMatrix()
      clouds.setMatrixAt(i, point.matrix)
    }
    clouds.instanceMatrix.needsUpdate = true
  }
}
