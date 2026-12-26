import * as T from 'three'
import { randomSequence } from './shapes.js'

// 只上传一次粒子种子。雨滴触及海面时，同一张四边形转为水平涟漪。
const vertexShader = `
  attribute vec4 seed;
  uniform bool flake;
  uniform float time, cycles, strength, wind;
  varying vec2 q;
  varying float opacity, ripple;

  void main() {
    q = position.xy;
    float phase = cycles * (.76 + .48 * seed.w) + seed.z;
    vec2 impact = 42. * (fract(seed.xy + floor(phase) * vec2(.31, .57) * (.5 + seed.w)) - .5);
    // 在镜头附近平铺粒子。移动时仅视野外的粒子换边，雨雪不会跟着玩家移动。
    vec3 gaze = vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
    vec2 focus = cameraPosition.xz - gaze.xz * (cameraPosition.y / max(.18,gaze.y));
    impact += 42. * floor((focus - impact) / 42. + .5);
    float life = fract(phase);
    float depth = 1. - life / (flake ? 1. : .72);
    float gust = wind * (.26 + .04 * sin(time * 1.3 + impact.y * .31));
    vec3 up = vec3(-gust, 1., -.07 * wind);
    vec3 center = vec3(impact.x, .012, impact.y) + up * (9. * max(0., depth));
    opacity = (.64 + .36 * seed.w) * smoothstep(0., .16, strength);
    opacity *= .73 + .27 * smoothstep(2., 6., length(center.xz));
    ripple = 0.;
    vec4 eye;

    if (flake) {
      float sway = time * (.8 + seed.w) + seed.x * 47.;
      center.xz += vec2(.24 * sin(sway), .13 * cos(1.3 * sway));
      eye = modelViewMatrix * vec4(center, 1.);
      eye.xy += q * (.022 + .039 * seed.w * seed.w);
      opacity *= smoothstep(0., .08, life) * smoothstep(0., .05, depth);
    } else if (depth > 0.) {
      // 沿降落方向拉出短拖尾，宽度始终面向相机。
      vec3 axis = mat3(modelViewMatrix) * up;
      eye = modelViewMatrix * vec4(center, 1.);
      eye.xy += normalize(vec2(axis.y, -axis.x)) * q.x * (.013 + .006 * seed.w);
      eye.xyz += axis * (.5 + .5 * q.y) * (.10 + .21 * strength) * (.8 + .4 * seed.w);
      opacity *= smoothstep(0., .06, life) * (.46 + .12 * strength);
    } else {
      float t = (life - .72) / .28;
      center.xz += vec2(q.x, -q.y) * (.032 + (.19 + .07 * seed.w) * t);
      eye = modelViewMatrix * vec4(center, 1.);
      ripple = 1.;
      opacity *= .62 * (1. - t * t);
    }
    gl_Position = projectionMatrix * eye;
  }
`

const fragmentShader = `
  uniform bool flake;
  uniform float night;
  varying vec2 q;
  varying float opacity, ripple;

  void main() {
    float alpha = opacity;
    if (flake) {
      alpha *= 1. - smoothstep(.28, 1., length(q));
    } else if (ripple > .5) {
      float r = length(q);
      float edge = clamp(fwidth(r), .05, .18);
      alpha *= 1. - smoothstep(.025, .07 + edge, abs(r - .78));
    } else {
      alpha *= (1. - smoothstep(.1, 1., abs(q.x))) * (.54 - .46 * q.y);
    }
    vec3 tint = flake ? vec3(.99, 1., 1.) : vec3(.84, .95, 1.);
    gl_FragColor = vec4(mix(tint, vec3(.7, .84, 1.), night), alpha * (1. - .22 * night));
  }
`

function layer(scene, flake, count) {
  const rng = randomSequence(flake ? 347 : 195)
  const geometry = new T.InstancedBufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const seeds = Float32Array.from({ length: count * 4 }, rng)
  geometry.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4))
  const uniforms = {
    flake: { value: flake },
    time: { value: 0 },
    cycles: { value: 0 },
    strength: { value: 0 },
    wind: { value: 0 },
    night: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  mesh.visible = false
  scene.add(mesh)

  return (dt, strength, wind, night, still) => {
    geometry.instanceCount = Math.round(count * strength * (still ? 0.26 : 1))
    mesh.visible = geometry.instanceCount > 0
    if (!mesh.visible) return
    // 积分速度，雨势变化时粒子沿当前轨迹加速，不会突然跳到另一处。
    uniforms.time.value += dt
    uniforms.cycles.value += dt * (flake ? 0.105 : 0.52 + 0.88 * strength)
    uniforms.strength.value = strength
    uniforms.wind.value = wind
    uniforms.night.value = night
  }
}

export function createPrecipitation(scene) {
  const drops = layer(scene, false, 2100)
  const flakes = layer(scene, true, 1250)
  let last = 0
  return (time, rain, snow, wind, night, still) => {
    const dt = still ? 0 : T.MathUtils.clamp(time - last, 0, 0.1)
    last = time
    drops(dt, rain, wind, night, still)
    flakes(dt, snow, wind, night, still)
  }
}
