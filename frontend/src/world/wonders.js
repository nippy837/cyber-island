import * as T from 'three'
import { group, oval, place, randomSequence, ring, tau } from './shapes.js'
import { ivory, ink, model, sides } from './lifeShapes.js'
import { islands } from './archipelago.js'
import { coast } from './sea.js'

function rainbow(root, double) {
  const palette = [0xd775ff, 0x627afa, 0x30cdff, 0x5cd459, 0xffe848, 0xff9c31, 0xff4f65]
  // 一条连续的光带，外沿和靠近海面的两端淡出。贴近菜园时也不会露出硬切边。
  const segments = 96
  const tint = palette.map((hex) => new T.Color(hex))
  const material = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  })
  for (let band = 0; band < (double ? 2 : 1); band++) {
    const inner = 4.372 + band * 0.836
    const geometry = new T.RingGeometry(inner, inner + 0.61, segments, 8, 0, Math.PI)
    const rgba = new T.BufferAttribute(new Float32Array(geometry.attributes.position.count * 4), 4)
    for (let i = 0; i < rgba.count; i++) {
      const row = Math.floor(i / (segments + 1))
      const angle = (i % (segments + 1)) * Math.PI / segments
      const index = T.MathUtils.clamp(row - 1, 0, 6)
      const { r, g, b } = tint[band ? 6 - index : index]
      const fade = row === 0 || row === 8 ? 0 : T.MathUtils.smoothstep(Math.sin(angle), 0, 0.38)
      rgba.setXYZW(i, r, g, b, fade * (band ? 0.43 : 0.77))
    }
    geometry.setAttribute('color', rgba)
    const arc = new T.Mesh(geometry, material)
    arc.scale.y = 0.595
    root.add(arc)
  }
  root.position.set(0, 0.04, -4.61)
}

function aurora(root) {
  const curtain = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 p;
      void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader: `
      varying vec2 p;
      uniform float time;
      void main(){
        float t=time*.29;
        float x=p.x;
        float y=p.y-.27-.138*sin(x*10.+t)-.048*sin(x*22.-t);
        float r=.55+.3*cos(x*73.+1.3*t)+.15*sin(x*142.+t);
        float glow=exp(-abs(y)*4.1)*smoothstep(-.069,.027,y);
        vec3 base=mix(vec3(.02,1.,.65),vec3(.52,.21,1.),smoothstep(.02,.42,y));
        float edge=smoothstep(.0,.12,x)*smoothstep(.0,.12,1.-x)*smoothstep(.0,.21,1.-p.y);
        gl_FragColor=vec4(base,edge*glow*(.68+.36*r));
      }`,
  })
  place(root, new T.Mesh(new T.PlaneGeometry(19, 4.7), curtain), 0, 1.99, -5.68)
  return (t) => {
    curtain.uniforms.time.value = t
  }
}

function meteor(root) {
  const ray = new T.MeshBasicMaterial({ color: 0xfffdee })
  const shine = new T.MeshBasicMaterial({ color: 0xaedcff, transparent: true, opacity: 0.69, depthWrite: false })
  const stars = Array.from({ length: 7 }, (_, i) => {
    const comet = group(root, 0, 0, 0)
    const tail = place(comet, new T.Mesh(new T.ConeGeometry(0.043, 1.688, 6), shine), 0.717, 0.439, 0)
    tail.rotation.z = -1.019
    place(comet, new T.Mesh(new T.SphereGeometry(0.052, 8, 6), ray), 0, 0, 0)
    return comet
  })
  return (time) =>
    stars.forEach((m, i) => {
      const t = (0.431 * time + i * 0.618) % 1
      m.position.set(8.4 - 3.4 * (i % 5) - 6 * t, 4.047 - 3.69 * t, -4.87 + i * 0.541)
      m.scale.setScalar(Math.sin(t * Math.PI) * (1 - 0.078 * i))
    })
}

function moon(root) {
  const moon = model(root, null, 3.53, 2.618, -4.063, (p) => {
    oval(p, 0xfffbc6, 0, 0, 0, 0.816)
    for (const [x, y, r] of [
      [-0.213, 0.369, 0.155],
      [0.191, -0.119, 0.091],
      [0.264, 0.425, 0.196],
      [-0.488, 0.184, 0.101],
    ])
      oval(p, 0xffdf94, x, y, Math.sqrt(0.816 ** 2 - x * x - y * y) - r * 0.891, r)
  })
  moon.material = new T.MeshBasicMaterial({ vertexColors: true })
  moon.castShadow = false
  for (let i = 0; i < 3; i++) {
    const glow = new T.Mesh(
      new T.SphereGeometry(0.927 + i * 0.112, 24, 12),
      new T.MeshBasicMaterial({
        color: 0xfff4ae,
        transparent: true,
        depthWrite: false,
        opacity: 0.107,
        blending: T.AdditiveBlending,
      }),
    )
    moon.add(glow)
  }
}

function whale(root) {
  const body = model(root, null, 0, 0, 0, (p) => {
    oval(p, 0x386ca0, 0.184, 0, 0, 1.017, 0.541, 0.576)
    oval(p, 0xa9dfec, 0.287, -0.212, 0, 0.889, 0.351, 0.544)
    oval(p, 0x397dac, -0.65, 0.031, 0, 0.682, 0.251, 0.307).rotation.z = -0.239
    for (const s of sides) {
      oval(p, 0x34789d, -1.249, 0.22, 0.24 * s, 0.226, 0.112, 0.417).rotation.y = s * 0.419
      oval(p, ink, 0.701, 0.01, 0.474 * s, 0.062)
      oval(p, ivory, 0.719, 0.034, 0.515 * s, 0.019)
      oval(p, 0x32628b, -0.072, -0.047, 0.563 * s, 0.327, 0.105, 0.233).rotation.z = 0.28
    }
    for (let i = 0; i < 4; i++) oval(p, 0x96d7dc, 0.15 - i * 0.156, 0.462, 0.21, 0.05)
  })
  body.castShadow = false
  const wake = ring(root, 0xd7ffff, 0, 0.034, 0, 0.796, 0.021)
  wake.scale.x = 1.577
  const spray = Array.from({ length: 12 }, () => oval(body, 0xd9ffff, 0, 0, 0, 0.041, 0.066, 0.041))
  return (t) => {
    root.position.set(-3.588 + 1.63 * Math.sin(t * 0.263), 0, 4.633 + 0.196 * Math.cos(t * 0.263))
    root.rotation.y = 0.367 * Math.cos(0.477 * t)
    body.position.y = 0.03 + 0.124 * Math.cos(t * 1.397)
    body.rotation.z = -0.146 * Math.sin(t * 1.397)
    spray.forEach((drop, i) => {
      const phase = (t * 0.39 + i * 0.023 + 0.16) % 1
      drop.visible = phase < 0.397
      if (!drop.visible) return
      const u = phase / 0.397
      drop.position.set(
        0.114 + Math.cos(i * 2.4) * u * 0.649,
        0.495 + u * (2.129 - u * 2.27),
        Math.sin(i * 2.4) * u * 0.649,
      )
    })
  }
}

function blue(root) {
  const rng = randomSequence(335)
  const swarm = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 5),
    new T.MeshBasicMaterial({
      color: 0x4ffeff,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
      blending: T.AdditiveBlending,
    }),
    340,
  )
  swarm.raycast = () => {}
  root.add(swarm)
  const spark = new T.Object3D()
  const positions = Array.from({ length: 340 }, () => {
    const angle = rng() * tau
    const d = coast(angle) + 0.008 + rng() ** 2 * 0.391
    return [Math.cos(angle) * d * islands.home.rx, Math.sin(angle) * d * islands.home.rz, rng() * tau]
  })
  // 窄带贴住真实岸线，避免整块透明平面挡住海里的点击。
  const shore = new T.PlaneGeometry(1, 1, 128)
  const { position, uv } = shore.attributes
  for (let i = 0; i < position.count; i++) {
    const a = uv.getX(i) * tau
    const d = coast(a) - 0.025 + uv.getY(i) * 0.295
    position.setXYZ(i, Math.cos(a) * d * islands.home.rx, 0.023, Math.sin(a) * d * islands.home.rz)
  }
  const clock = { value: 0 }
  const glow = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: clock },
    vertexShader: `
      varying vec2 p;
      void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader: `
      varying vec2 p;
      uniform float time;
      void main(){
        float a = p.x * 6.283185;
        float t = time * .75;
        float y = p.y - .214 - .064 * sin(6.*a + t) - .054 * cos(12.*a - t);
        float wave = pow(max(.0,cos(y*21. + 2.*t)),3.);
        float fade = (1.-smoothstep(.53,1.,p.y))*smoothstep(.0,.119,p.y);
        float glow = exp(-abs(y)*3.8)*(.55 + .32*wave + .13*sin(31.*a-t));
        gl_FragColor = vec4(.016,.72,1.,fade*glow);
      }
    `,
  })
  root.add(new T.Mesh(shore, glow))
  return (time) => {
    clock.value = time
    positions.forEach(([x, z, phase], i) => {
      const a = 0.68 + 0.47 * Math.cos(1.723 * time + phase)
      const r = (0.059 + 0.015 * Math.sin(phase)) * a
      spark.position.set(x + 0.112 * Math.cos(time + phase), 0.034, z)
      spark.scale.set(r * 1.42, r * 0.42, r * 0.93)
      spark.updateMatrix()
      swarm.setMatrixAt(i, spark.matrix)
    })
    swarm.instanceMatrix.needsUpdate = true
  }
}

const builders = { aurora, meteor, moon, rainbow, doubleRainbow: (root) => rainbow(root, true), whale, blue }

// 同一片海同时只显示一种自然奇观。预览切换复用模型，不影响实际天气。
export function createWonders(scene) {
  const cache = new Map()
  let effect
  return {
    sync(id) {
      if (effect?.id === id) return
      if (effect) effect.root.visible = false
      if (id && !cache.has(id) && Object.hasOwn(builders, id)) {
        const root = group(scene, 0, 0, 0)
        root.userData.part = 'wonder:' + id
        cache.set(id, { id, root, animate: builders[id](root) })
      }
      effect = cache.get(id)
      if (effect) effect.root.visible = true
    },
    tick(t) {
      effect?.animate?.(t)
    },
  }
}
