import * as T from 'three'
import { cylinder, mesh, tau } from './shapes.js'
import { bead } from './miniature.js'
import { rod } from './lifeShapes.js'

// 薄铜片包边的六角灯罩，中间给暖色灯芯保留一圈空隙。
export function lantern(p, x, y, z, size = 1) {
  const iron = 0x5c3828
  const brass = 0xf7b048
  const lamp = new T.Group()
  p.add(lamp)
  lamp.position.set(x, y, z)
  lamp.scale.setScalar(size)
  cylinder(lamp, iron, 0, -0.15, 0, 0.147, 0.117, 0.053, 6)
  cylinder(lamp, brass, 0, -0.121, 0, 0.127, 0.134, 0.017, 6)
  cylinder(lamp, 0xffce63, 0, 0, 0, 0.115, 0.105, 0.233, 12)
  cylinder(lamp, iron, 0, 0.136, 0, 0.148, 0.15, 0.037, 6)
  cylinder(lamp, 0x925031, 0, 0.199, 0, 0.031, 0.173, 0.101, 6)
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6
    const dx = Math.sin(a),
      dz = Math.cos(a)
    rod(lamp, iron, [0.118 * dx, -0.135, 0.118 * dz], [0.138 * dx, 0.13, 0.138 * dz], 0.011)
  }
  bead(lamp, brass, 0, 0.26, 0, 0.038)
  mesh(lamp, new T.TorusGeometry(0.045, 0.011, 5, 13), iron, 0, 0.314, 0)
}

// 灯芯光晕与地面反照共用一批实例，不为每颗灯泡添加需要全场计算的点光源。
// 每个光源为 [x,y,z,光晕半径,地面高度?]，灯与摆件共享局部坐标。
export function warmLights(parent, lamps) {
  const planes = new T.PlaneGeometry(2, 2)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.AdditiveBlending,
    uniforms: { evening: { value: 0 }, clock: { value: 0 } },
    vertexShader: `
      attribute float pool;
      varying vec2 vUv;
      varying float bounce;
      varying float shimmer;
      uniform float clock;
      void main(){
        bounce = pool;
        vUv = position.xy;
        shimmer = .972 + .028 * sin(2.3*clock + instanceMatrix[3].x*4.1);
        vec4 p = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        if(pool > .5) {
          p += modelViewMatrix * vec4(position.x,0.,position.y,0.) * instanceMatrix[0].x;
        } else {
          p.z += .18 * instanceMatrix[0].x;
          p.xy += position.xy * instanceMatrix[0].x;
        }
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float bounce;
      varying float shimmer;
      uniform float evening;
      void main(){
        float d = dot(vUv,vUv);
        float fall = max(0.,1.-d);
        vec3 gold = vec3(1.,.43,.084);
        vec3 radiance = gold * fall*fall*fall;
        if (bounce > .5) {
          radiance *= .32 * evening;
        } else {
          radiance *= .04 + .31 * evening;
          radiance += vec3(1.,.8,.38) * max(0.,1.-9.*d) * (.43 + evening*.49);
        }
        gl_FragColor = vec4(radiance * shimmer,1.);
      }`,
  })
  const instances = new T.InstancedMesh(planes, material, lamps.length * 2)
  const pool = new Float32Array(lamps.length * 2)
  let count = 0
  const matrix = new T.Matrix4()
  for (const [x, y, z, radius, ground] of lamps) {
    instances.setMatrixAt(count++, matrix.makeScale(radius, radius, radius).setPosition(x, y, z))
    if (ground != null) {
      const r = radius * 1.72
      pool[count] = 1
      instances.setMatrixAt(count++, matrix.makeScale(r, r, r).setPosition(x, ground + 0.017, z))
    }
  }
  instances.count = count
  planes.setAttribute('pool', new T.InstancedBufferAttribute(pool, 1))
  instances.raycast = () => {}
  parent.add(instances)
  return (time, night) => {
    material.uniforms.evening.value = night
    material.uniforms.clock.value = time
  }
}
