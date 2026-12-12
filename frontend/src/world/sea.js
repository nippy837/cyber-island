import * as T from 'three'
import { batch, group, oval, cylinder, place, ring, tau, randomSequence } from './shapes.js'

// 海水与沙滩共用同一条极坐标曲线，浪花始终沿岸边推进。
export function coast(t) {
  return 1 + 0.053 * Math.sin(t * 3 + 0.4) + 0.038 * Math.sin(t * 5 - 1) + 0.019 * Math.cos(t * 9)
}

export function makeSea(scene) {
  const material = new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      night: { value: 0 },
      cloud: { value: 0 },
      wind: { value: 0 },
      snow: { value: 0 },
      mist: { value: 0 },
    },
    vertexShader: `
      varying vec2 world;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.);
        world = p.xz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform float time, night, cloud, wind, snow, mist;
      varying vec2 world;
      float hash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * .1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec2 p = world / vec2(5.32,4.24);
        float a = atan(p.y,p.x);
        float shore = 1. + .053*sin(3.*a+.4) + .038*sin(5.*a-1.) + .019*cos(a*9.);
        float d = (length(p) - shore)*4.5;
        float t = time*.36;
        float ripples = noise(world*vec2(1.7,6.) + vec2(t,.5*t));
        float glow = noise(world*.38 + .1*t);
        float depth = smoothstep(0., 4.6, d + (glow-.5)*1.8);
        float azimuth = smoothstep(-11., 13., world.y + 2.*glow);
        vec3 outer = mix(vec3(.54,.868,.963), vec3(.125,.615,.871), azimuth);
        vec3 col = mix(vec3(.43,.935,.857), outer, depth);
        col = mix(vec3(.78,.995,.86), col, smoothstep(-.4,.86,d + ripples*.16));
        col = mix(col, vec3(.20,.44,.61) + (col-.6)*.45, cloud*.94);
        col = mix(col, vec3(.55,.76,.85) + (col-.59)*.67, snow*.81);
        col += (ripples-.55)*(.043+.095*wind) + (glow-.48)*.072;
        float strip = noise(world*vec2(.9,3.) + vec2(-t*.3,t*.6));
        col += (strip-.5)*.048 + .06*smoothstep(.82,.965,strip);
        col += .105*smoothstep(.82,.97,ripples);
        float waterline = d + (ripples-.5)*.13 + sin(23.*a+time)*(.035+.05*wind);
        float wave = .5 + .5*sin(7.*a + 2.9*t);
        float foam = 1. - smoothstep(.035,.11,abs(waterline-.07-wave*.07));
        foam += (1.-smoothstep(.015,.045,abs(waterline-.35-wave*.2)))*smoothstep(.4,.64,strip);
        foam += (1.-smoothstep(.016,.042,abs(waterline-.74-wave*.26)))*smoothstep(.62,.79,strip);
        col = mix(col,vec3(.98,1.,.985),min(1.,foam*(.82-.3*cloud)));
        vec3 moon = col*vec3(.24,.42,.59) + vec3(.012,.018,.108);
        vec3 fog = mix(vec3(.77,.89,.94),vec3(.31,.45,.55),night);
        float veil = .34 + smoothstep(3.,10.,length(world))*.43 + noise(world*.49+t*.17)*.19;
        gl_FragColor = vec4(mix(mix(col, moon, night), fog, mist*veil), 1.);
      }`,
  })
  const sea = new T.Mesh(new T.PlaneGeometry(120, 120), material)
  sea.userData.part = 'sea'
  sea.rotation.x = -Math.PI / 2
  scene.add(sea)
  const rng = randomSequence(17)
  const glints = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ color: 0xf5ffff }),
    360,
  )
  const point = new T.Object3D()
  glints.raycast = () => {}
  scene.add(glints)
  const stars = Array.from({ length: 180 }, () => [
    rng() * 32 - 16,
    rng() * 32 - 16,
    rng() * tau,
    rng() * 0.07 + 0.03,
  ])
  const islets = new T.Group()
  for (const [x, z, s] of [
    [-7, 2, 0.67],
    [6.5, -2.7, 0.8],
    [4.7, 5.6, 0.39],
    [-5.6, -5.9, 0.4],
    [-9, -3, 0.29],
    [8.3, 3.6, 0.22],
  ]) {
    const rocks = group(islets, x, 0, z)
    rocks.scale.setScalar(s)
    oval(rocks, 0x7897a4, 0, 0, 0, 0.86, 0.8, 0.62, true).rotation.z = 0.36
    oval(rocks, 0x9eafaf, 0.68, 0, 0.14, 0.52, 0.46, 0.45, true)
    oval(rocks, 0x657d93, -0.74, 0, 0.45, 0.35, 0.25, 0.3, true)
    ring(rocks, 0xcafff5, 0.06, 0.012, 0.04, 1.07, 0.027).scale.x = 1.29
    oval(rocks, 0x56946d, 0, 0.56, 0, 0.48, 0.13, 0.35, true)
  }
  const reef = batch(islets)
  reef.userData.part = 'rock'
  scene.add(reef)
  const buoys = [
    [-6.4, -2.2],
    [6.4, 2.9],
    [-4, 6],
  ].map(([x, z]) => {
    const root = new T.Group()
    cylinder(root, 0xf35135, 0, 0.16, 0, 0.095, 0.17, 0.29)
    cylinder(root, 0xfff4dc, 0, 0.18, 0, 0.105, 0.14, 0.09)
    cylinder(root, 0x365568, 0, 0.36, 0, 0.018, 0.022, 0.15)
    oval(root, 0xffd741, 0, 0.45, 0, 0.047)
    ring(root, 0xb7f6f0, 0, 0.018, 0, 0.32, 0.012)
    const buoy = place(scene, batch(root), x, 0, z)
    buoy.userData.part = 'buoy'
    return buoy
  })
  return (time, night, cloud, wind, snow) => {
    material.uniforms.mist.value = (scene.fog?.density ?? 0) / 0.028
    material.uniforms.cloud.value = cloud
    material.uniforms.wind.value = wind
    material.uniforms.snow.value = snow
    material.uniforms.time.value = time
    material.uniforms.night.value = night
    buoys.forEach((b, i) => {
      b.rotation.z = (0.11 + wind * 0.13) * Math.sin(2 * time + i)
      b.position.y = (0.018 + wind * 0.04) * Math.sin(2 * time + i)
    })
    glints.visible = cloud < 0.66
    if (!glints.visible) return
    stars.forEach(([x, z, seed, r], i) => {
      const wave = time * 1.45 + seed
      const size = r * (1 - 1.48 * cloud) * Math.max(0, Math.cos(wave)) ** 6
      point.position.set(x + Math.sin(wave) * 0.1, 0.02, z)
      point.scale.set(size * 1.8, 0.004, size * 0.31)
      point.updateMatrix()
      glints.setMatrixAt(i * 2, point.matrix)
      point.scale.set(size * 0.22, size * 0.45, size * 1.1)
      point.updateMatrix()
      glints.setMatrixAt(i * 2 + 1, point.matrix)
    })
    glints.instanceMatrix.needsUpdate = true
  }
}
