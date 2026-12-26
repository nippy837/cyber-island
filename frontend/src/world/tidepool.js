import * as T from 'three'
import { batch, group, mesh, randomSequence, tau } from './shapes.js'
import { fabric } from './tailoring.js'
import { meadow } from './shallows.js'

// 礁石和海草避开了船道、海獭、附岛及浮标。所有位置都在水面以下。
const reefs = [
  [-4.05, 5.35, 1.09, 0.72, 0xff7656],
  [2.46, 5.81, 0.88, -0.59, 0xffb355],
  [7.42, 0.26, 0.97, -0.85, 0xf77493],
  [2.19, -5.77, 1.08, 2.68, 0xff9051],
  [-7.58, -0.94, 0.91, 1.9, 0xf18ba8],
  [7.19, 3.89, 0.94, 0.72, 0xffbd69],
  [14.61, 7.23, 1.09, -0.34, 0xff7f8e],
  [19.63, 3.11, 0.76, 2.02, 0xe08dbe],
  [11.65, -2.97, 0.93, 0.62, 0xff8958],
]

// 浅水主要从上方观看，枝梢沿多个方位舒展，分叉处向奶白色渐变。
function coral(root, tint) {
  const tip = new T.Color(0xffe8bb)
  const base = new T.Color(tint)
  for (let i = 0; i < 6; ++i) {
    const sprig = group(root, -0.107, 0.111, 0.093, 2.39 * i)
    const spread = 0.142 + (i % 3) * 0.053
    const h = 0.287 - 0.031 * (i % 4)
    const direction = i % 2 ? 1 : -1
    for (const twig of [false, true]) {
      fabric(
        sprig,
        0xffffff,
        5,
        6,
        (u, v) => {
          const r = Math.sin(1.57 * v)
          const t = twig ? 0.49 + r * 0.418 : r
          const w = (twig ? 0.023 : 0.035) * (1 - 0.32 * r) * (v === 1 ? 0 : 1)
          const x = spread * Math.sin(t * 1.66) + w * Math.sin(tau * u)
          const z = w * Math.cos(tau * u) + direction * 0.049 * Math.sin(t * 3)
          return [x - (twig ? r * 0.078 : 0), t * h, z + (twig ? direction * 0.158 * Math.sin(1.93 * r) : 0)]
        },
        (c, u, v) =>
          c
            .copy(base)
            .lerp(tip, v ** 5)
            .multiplyScalar(0.718 + v * 0.58)
      )
    }
  }
}

const pebble = new T.SphereGeometry(1, 8, 3, 0, tau, 0, 1.88)
const bed = new T.CircleGeometry(1, 13).rotateX(-Math.PI / 2)
const pupil = new T.SphereGeometry(0.011, 6, 4)

function outcrop(parent, random, [x, z, scale, angle, tint]) {
  const root = group(parent, x, -0.67, z, angle)
  root.scale.setScalar(scale)
  const stone = [0x336a76, 0x497977, 0x79988c, 0x9faca0, 0x45798a]
  const shadow = mesh(root, bed, 0x02454d, 0, -0.115, 0)
  shadow.userData.part = [x, z, scale, -2]
  shadow.scale.set(1.09, 1, 0.67)
  for (let i = 0; i < 11; ++i) {
    const a = i * 2.4
    const r = 0.79 * Math.sqrt(i / 10)
    const size = (0.25 - 0.21 * r) * (0.54 + random() * 0.76)
    const rock = mesh(root, pebble, stone[i % 5], r * Math.cos(a), size * 0.13, r * 0.52 * Math.sin(a))
    rock.scale.set(size * 1.28, i ? size * 0.56 : 0.054, size)
    rock.rotation.set(random() * 0.34, a, random() * 0.48)
  }
  coral(root, tint)
  for (const side of [-1, 1]) {
    const leaves = meadow(
      root,
      side * 0.38,
      0.029,
      -0.09 * side,
      side < 0 ? 1.28 : 1.48,
      87 + random() * 330,
      true
    )
    leaves.userData.part = [0, 0, 0, -1]
    leaves.rotation.z = -side * 0.66
    leaves.rotation.x = 0.34
  }
}

// 比鱼缸里的观赏鱼小很多，尾鳍、背鳍和银色侧线保留清晰轮廓。
function minnow(root, gold) {
  const back = new T.Color(gold ? 0xf27616 : 0x135795)
  const flank = new T.Color(gold ? 0xffbd34 : 0x39b9bf)
  const ivory = new T.Color(0xffefc6)
  fabric(
    root,
    0xffffff,
    8,
    10,
    (u, v) => {
      const r = Math.sin(v * Math.PI) ** 0.63 * (0.78 + 0.41 * v)
      return [0.289 * v - 0.141, 0.071 * Math.cos(tau * u) * r, 0.051 * Math.sin(tau * u) * r]
    },
    (c, u, v) => {
      const top = Math.cos(tau * u)
      return c
        .copy(flank)
        .lerp(back, T.MathUtils.smoothstep(top, 0, 0.64))
        .lerp(ivory, top < 0 ? 0.62 : 0.14 * Math.cos(v * 23) + 0.14)
    }
  )
  const fin = gold ? 0xce5115 : 0xf6a737
  fabric(root, fin, 4, 2, (u, v) => {
    const y = 2 * u - 1
    return [-0.095 - v * (0.084 + 0.041 * y * y), y * (0.015 + v * 0.062), y * y * 0.018]
  })
  fabric(root, fin, 4, 1, (u, v) => [
    0.052 - 0.13 * u - v * 0.048,
    (0.053 + 0.05 * v) * Math.sin(u * Math.PI),
    0,
  ])
  for (const side of [-1, 1]) mesh(root, pupil, 0x162442, 0.089, 0.016, side * 0.043)
}

function poolGeometry() {
  const root = new T.Group(),
    random = randomSequence(81)
  for (const reef of reefs) outcrop(root, random, reef)
  // 同一群沿椭圆前进，错开起始相位和深度，不为每条鱼创建计时器。
  for (const [x, z, angle, phase, count] of [
    [-2.75, 5.79, 0.18, 0.36, 3],
    [2.24, 5.95, -0.21, 1.65, 2],
    [7.14, 1.02, 1.41, 4.45, 3],
    [-0.08, -6.11, 0.03, 4.94, 2],
    [-7.56, -0.35, 1.54, 2.47, 2],
    [7.1, 3.43, 1.68, 2.88, 3],
    [15.11, 7.39, 0.02, 0.54, 3],
    [19.77, 2.67, 1.24, 3.32, 3],
    [11.4, -3.39, 0.28, 1.24, 2],
  ]) {
    for (let i = 0; i < count; ++i) {
      const fish = group(root, x, -0.133 - 0.012 * i, z)
      fish.userData.part = [x, z, angle, phase + 0.729 * i]
      fish.scale.setScalar(i ? 0.72 + random() * 0.23 : 1)
      minnow(fish, i !== 1)
    }
  }
  const mesh = batch(root)
  const g = mesh.geometry
  const ids = g.attributes.part
  const course = new Float32Array(ids.count * 4)
  for (let i = 0; i < ids.count; ++i) {
    const route = mesh.userData.parts[ids.getX(i)]
    if (route) course.set(route, i * 4)
  }
  g.deleteAttribute('part')
  g.setAttribute('course', new T.BufferAttribute(course, 4))
  mesh.material.dispose()
  return g
}

const vertexShader = `
  uniform float time, wind;
  attribute vec4 course;
  varying vec3 tint, point;
  varying float through;
  mat2 rot(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c,s,-s,c);
  }
  void main() {
    vec3 p = position;
    vec3 N = normal;
    float fish = step(.01,course.w);
    if (fish > 0.) {
      vec2 v = p.xz - course.xy;
      float t = time * .415 + course.w;
      float drift = .454 + .045 * cos(course.w * 3.);
      vec2 aim = normalize(vec2(-.973*sin(t),drift*cos(t)));
      mat2 along = rot(course.z);
      mat2 heading = along * mat2(aim,vec2(-aim.y,aim.x));
      v.y += .056 * smoothstep(.01,.214,-v.x) * sin(time*6.13+course.w+v.x*7.);
      p.xz = course.xy + along * vec2(.973*cos(t),drift*sin(t)) + heading * v;
      p.y += .017*sin(t*3.);
      N.xz = heading * N.xz;
    } else if (course.w == -1.) {
      p.x += .064 * smoothstep(-.56,-.124,p.y) * sin(time*1.29+p.z*3.4);
    }
    // 正交相机下按水的折射率反求视线穿过海面的点。低视角时反射变强，
    // 近岸的景物变浅变淡，而不是跟着镜头平移的屏幕贴图。
    vec3 view = vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
    vec2 bend = view.xz * .75;
    vec2 crossing = p.xz - p.y * bend * inversesqrt(1. - dot(bend,bend));
    crossing += (.005 + .012*wind) * sin(crossing.yx*12.7 + time*1.69);
    point = p;
    through = smoothstep(.19,.77,view.y) * (.48+.52*smoothstep(-.77,-.03,p.y)) + .19;
    through *= .47+.085*fish+.196*step(.5,color.r) + .26*float(course.w == -1.);
    if (course.w == -2.) through *= .84 * max(0.,1.-length(p.xz-course.xy)/course.z);
    tint = color * (.47+.79*max(0.,dot(N,vec3(-.36,.85,.38)))) * vec3(.95,.93,.88);
    gl_Position = projectionMatrix * viewMatrix * vec4(crossing.x,0.,crossing.y,1.);
    // 只占水面上方不足六毫米的深度区，水下各层仍依海拔排序，不盖过栈桥和船。
    gl_Position.z -= .000013 + .000065 * clamp(1.+p.y,0.,1.);
  }`

const fragmentShader = `
  varying vec3 tint, point;
  varying float through;
  uniform sampler2D surfaceMap;
  uniform float time, cloud, night, mist;
  uniform vec2 solar;
  void main() {
    vec2 uv = point.xz * .16 + time * vec2(.0031,-.0042);
    vec4 ripple = texture2D(surfaceMap,uv);
    float light = 1.-smoothstep(.022,.113,ripple.g);
    vec3 color = tint * (.91+.47*light+.25*(ripple.b-.5)) + vec3(.003,.055,.081);
    color *= mix(vec3(1.),vec3(1.13,.74,.72),solar.y+.43*solar.x);
    color *= mix(vec3(1.),vec3(.14,.31,.59),night) * (1.-.32*cloud);
    float alpha = through*(1.-.29*cloud-.29*night-.21*mist);
    gl_FragColor = vec4(color,clamp(alpha,0.,.72));
    #include <colorspace_fragment>
  }`

export function makeTidepool(scene, uniforms) {
  const geometry = poolGeometry()
  const pool = group(scene, 0, 0, 0)
  pool.name = 'tidepool'
  // 深度和透色共享模型、折射、时钟及海面纹理。先留下最前面的一层，
  // 再让它与已有海色混合，避免叶片背面和岩石重叠处越来越黑。
  for (const depth of [true, false]) {
    const material = new T.ShaderMaterial({
      uniforms,
      vertexShader,
      vertexColors: true,
      side: T.DoubleSide,
      forceSinglePass: true,
      fragmentShader: depth ? 'void main(){gl_FragColor=vec4(0.);}' : fragmentShader,
      colorWrite: !depth,
      depthWrite: depth,
      transparent: !depth,
      depthFunc: depth ? T.LessEqualDepth : T.EqualDepth,
    })
    const layer = new T.Mesh(geometry, material)
    layer.renderOrder = depth ? 3 : -3
    layer.raycast = () => {}
    pool.add(layer)
  }
  return pool
}
