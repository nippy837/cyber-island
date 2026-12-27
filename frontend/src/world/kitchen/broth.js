import * as T from 'three'
import { tau } from '../shapes.js'

const { abs, cos, sin, hypot, min, max, sqrt, exp } = Math
const { lerp, clamp, smoothstep } = T.MathUtils
const radius = 0.233,
  side = 35,
  middle = (side - 1) / 2,
  grid = middle / radius
const viscosity = { carrotSoup: 0.21, tomatoSoup: 0.51, pumpkinSoup: 0.92 }
const polar = (angle, dist) => ({ x: dist * cos(angle), z: dist * sin(angle) })

// 圆形液面只建一次。采样表把极坐标顶点映射回方形波场，不分配逐帧纹理。
function surfaceMesh(pot) {
  const rings = 19,
    segments = 64
  const vertices = [0, 0, 0],
    faces = [],
    samples = []
  const idx = (ring, i) => (ring === 0 ? 0 : (ring - 1) * segments + (i % segments) + 1)
  for (let ring = 1; ring <= rings; ring++)
    for (let s = 0; s < segments; s++) {
      const a = (s * tau) / segments,
        r = (radius * ring) / rings
      vertices.push(r * cos(a), 0, r * sin(a))
      faces.push(idx(ring - 1, s), idx(ring, s + 1), idx(ring, s))
      if (ring > 1) faces.push(idx(ring - 1, s), idx(ring - 1, s + 1), idx(ring, s + 1))
    }
  for (let i = 0; i < vertices.length; i += 3) {
    const gx = clamp(vertices[i] * grid + middle, 0, side - 1.01)
    const gz = clamp(vertices[i + 2] * grid + middle, 0, side - 1.01)
    const left = Math.floor(gx),
      top = Math.floor(gz)
    samples.push({
      cell: top * side + left,
      x: gx - left,
      z: gz - top,
      r: hypot(vertices[i], vertices[i + 2]) / radius,
    })
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(faces)
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3).setUsage(T.DynamicDrawUsage))
  geo.computeVertexNormals()
  const gloss = new T.MeshStandardMaterial({ roughness: 0.22 })
  const currents = new T.Vector3()
  gloss.onBeforeCompile = (shader) => {
    shader.uniforms.currents = { value: currents }
    shader.vertexShader =
      'varying vec3 soupPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsoupPoint = position;')
    shader.fragmentShader =
      'varying vec3 soupPoint; uniform vec3 currents;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec2 flow=soupPoint.xz;
        float dist=length(flow);
        float a=atan(flow.y,flow.x+0.00001)-currents.x*(1.03-0.65*dist);
        float swish=sin(dist*127.0+2.0*sin(3.0*a)+1.35*sin(2.0*a+dist*63.0));
        float fleck=smoothstep(.68,.99,swish)*smoothstep(.01,.11,dist);
        float foam=smoothstep(.215,.23,dist)*(.42+.27*sin(a*23.0));
        float glint=pow(max(dot(normal,normalize(vec3(-.28,.63,.79))),0.0),24.0);
        float crest=smoothstep(.001,.012,soupPoint.y);
        outgoingLight*=.83+.17*smoothstep(-.012,.001,soupPoint.y);
        outgoingLight+=vec3(.98,.72,.32)*((.045+.12*currents.y+.07*currents.z)*fleck+foam*.26+.32*glint+crest*.12);
        #include <opaque_fragment>
      `
      )
  }
  gloss.customProgramCacheKey = () => 'kitchen-broth-1'
  const surface = new T.Mesh(geo, gloss)
  surface.name = 'cook:surface'
  surface.userData.part = 'stove'
  surface.receiveShadow = true
  pot.add(surface)
  function update(field, angle, strength, thickness, time, boil) {
    const pos = geo.attributes.position
    for (let i = 0; i < samples.length; i++) {
      const { cell: k, x, z, r } = samples[i]
      const wave = lerp(lerp(field[k], field[k + 1], x), lerp(field[k + side], field[k + side + 1], x), z)
      const hollow = strength * (r * r - 0.53) * 0.026
      const meniscus = 0.004 * smoothstep(r, 0.87, 1)
      const heat = boil * 0.00162 * sin(pos.getX(i) * 56 + time * 6) * cos(pos.getZ(i) * 47 - time * 5)
      pos.setY(i, clamp(wave + hollow + meniscus + heat, -0.029, 0.021))
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
    currents.set(angle, strength, thickness)
  }
  return { surface, update }
}

// 固定步长积分浅水波。勺头经过的格点前方隆起、后方留下沟槽，
// 稠汤的波速和回填速度较低。角动量独立积分，反转时不翻转整锅贴图。
export function createBroth(pot) {
  const { surface, update } = surfaceMesh(pot)
  const height = new Float32Array(side * side),
    speed = height.slice(),
    rim = height.slice()
  for (let i = 0; i < rim.length; i++) {
    const d = hypot((i % side) - middle, Math.floor(i / side) - middle) / middle
    rim[i] = 1 - smoothstep(d, 0.83, 1)
  }
  const pieces = Array.from({ length: 9 }, (_, i) => ({
    ...polar(i * 2.399, 0.052 + 0.095 * sqrt(i / 9)),
    vx: 0,
    vz: 0,
    angle: i * 2.399,
  }))
  const floats = pieces.map((p) => ({ x: 0.72 + p.x, z: 0.51 + p.z, y: 0.937, angle: p.angle }))
  let angular = 0,
    angle = 0,
    tickBudget = 0,
    lastX,
    lastZ,
    previousJob,
    heat = 0,
    oldTime = null
  function disturb(x, z, power = 1) {
    const ix = Math.round((x - 0.72) * grid + middle),
      iz = Math.round((z - 0.51) * grid + middle)
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const cell = (iz + j) * side + ix + i
        if (rim[cell]) speed[cell] -= power * 0.28 * exp(-(i * i + j * j) * 0.31)
      }
  }
  function ripple(dt, thick, x, z, vx, vz, energy) {
    tickBudget = min(0.067, tickBudget + dt)
    const wave = 636 - 362 * thick
    const damping = exp(-(3.32 + 8.7 * thick) / 90)
    const px = x * grid + middle,
      pz = z * grid + middle
    while (tickBudget >= 1 / 90) {
      tickBudget -= 1 / 90
      for (let i = side + 1; i < height.length - side - 1; i++) {
        if (!rim[i]) continue
        const curvature = height[i - 1] + height[i + 1] + height[i - side] + height[i + side] - 4 * height[i]
        const dx = (i % side) - px,
          dz = Math.floor(i / side) - pz,
          r2 = dx * dx + dz * dz
        let push = 0
        if (energy > 0 && r2 < 39) {
          const drag = clamp((vx * dx + vz * dz) * 0.97, -1, 1)
          push = energy * (drag * 5.1 - 1.04) * exp(-r2 * 0.115)
        }
        speed[i] = (speed[i] + (wave * curvature - height[i] * 13 + push) / 90) * damping
      }
      for (let i = 0; i < height.length; i++)
        height[i] = clamp(height[i] + speed[i] / 90, -0.022, 0.021) * rim[i]
    }
  }
  function float(dt, count, x, z, vx, vz, inside, viscosity, base, time) {
    const drag = 1 - exp(-dt * (5.6 - 2.4 * viscosity))
    for (let i = 0; i < count; i++) {
      const p = pieces[i]
      const dx = p.x - x,
        dz = p.z - z,
        dist = hypot(dx, dz) || 0.00001
      const push = inside ? (max(0, 0.108 - dist) * 8.4) / dist : 0
      const suction = inside ? 0.68 * max(0, 1 - dist / 0.177) : 0
      const noise = 0.012 * cos(time * 1.7 + i * 2.1)
      p.vx = lerp(p.vx, -angular * p.z + dx * push + vx * suction + noise, drag)
      p.vz = lerp(p.vz, angular * p.x + dz * push + vz * suction - noise, drag)
      p.x += dt * p.vx
      p.z += dt * p.vz
      p.angle += dt * (angular + 0.46 * (p.vz - p.vx) + noise * 13)
    }
    for (let i = 0; i < count; i++) {
      const a = pieces[i]
      for (let j = i + 1; j < count; j++) {
        const b = pieces[j],
          dx = a.x - b.x,
          dz = a.z - b.z
        const length = hypot(dx, dz) || 0.00001
        if (length > 0.084) continue
        const k = ((0.084 - length) * 0.44) / length
        a.x += dx * k
        a.z += dz * k
        b.x -= dx * k
        b.z -= dz * k
      }
      const limit = max(1, hypot(a.x, a.z) / 0.148)
      a.x /= limit
      a.z /= limit
      const index = Math.round(middle + a.z * grid) * side + Math.round(middle + a.x * grid)
      const out = floats[i]
      out.x = 0.72 + a.x
      out.z = 0.51 + a.z
      out.angle = -a.angle
      out.y = base + height[index] * 0.86 + 0.0023 * sin(time * 4 + i * 1.89)
    }
  }
  function tick({ work, recipe, dt, time, still }, t, fire) {
    const thick = viscosity[recipe] ?? 0.21
    const x = work.tip.x - 0.72,
      z = work.tip.z - 0.51
    if (previousJob !== work.jobId || oldTime == null || Math.abs(t - oldTime) > 1.3) {
      lastX = x
      lastZ = z
      if (previousJob !== work.jobId) {
        height.fill(0)
        speed.fill(0)
        angular = angle = 0
        for (const p of pieces) p.vx = p.vz = 0
      }
      previousJob = work.jobId
      heat = fire
    }
    oldTime = t
    const moving = dt > 0.0001 && !still
    const inside = work.tip.y < 0.953 && hypot(x, z) < 0.205 && ((t >= 14.81 && t < 26.81) || t < 0)
    const vx = inside && moving ? clamp((x - lastX) / dt, -2.4, 2.4) : 0
    const vz = inside && moving ? clamp((z - lastZ) / dt, -2.4, 2.4) : 0
    lastX = x
    lastZ = z
    const energy = min(1, hypot(vx, vz) * 1.96)
    const moment = clamp((x * vz - z * vx) * 46, -5.4, 5.4)
    const force = moment * (1.41 - 0.74 * thick)
    angular = lerp(angular, force, 1 - exp(-dt * (energy > 0.09 ? 3.32 - thick * 1.51 : 1.19 + thick * 0.78)))
    angle = (angle + dt * angular) % tau
    heat = lerp(heat, fire, still ? 1 : 1 - exp(-dt * 2.75))
    const strength = min(1, abs(angular) * 0.247)
    if (!still) ripple(dt, thick, x, z, vx, vz, energy)
    update(height, angle, strength, thick, time, heat)
    float(
      dt,
      clamp((work.seams?.length ?? 8) + 1, 1, 9),
      x,
      z,
      vx,
      vz,
      inside,
      thick,
      0.74 + surface.position.y + 0.005,
      time
    )
    work.float = floats
    work.splash = disturb
    work.flow = angular
    return { angle, strength, heat }
  }
  return { surface, tick }
}
