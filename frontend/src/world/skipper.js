import { isWorking } from '../kitchen/pantry.js'
import * as T from 'three'
import { group, cylinder, oval, ring } from './shapes.js'
import { model } from './lifeShapes.js'
import { createTraveler } from './traveler.js'
import { bead } from './tailoring.js'

// 陪玩家出海的猫共用衣橱骨架。潜水罩与小木船只在第一次出海时构建，
// 不占主岛的泊位，也不改变其他玩家在码头看到的出行角色。
function makeCraft(root) {
  const deck = group(root, 0, 0, 0)
  model(deck, null, 0, 0, 0, (p) => {
    cylinder(p, 0x235b68, 0, -0.106, 0, 0.544, 0.38, 0.204, 32)
    cylinder(p, 0x138b87, 0, -0.061, 0, 0.551, 0.52, 0.092, 32)
    cylinder(p, 0xfaad4c, 0, -0.014, 0, 0.543, 0.564, 0.051, 32)
    cylinder(p, 0xffd383, 0, 0.005, 0, 0.51, 0.534, 0.011, 32)
    ring(p, 0xffecbc, 0, 0.016, 0, 0.485, 0.021)
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12
      bead(p, 0xffc457, 0.544 * Math.cos(a), -0.086, 0.544 * Math.sin(a), 0.013)
    }
    for (const side of [-1, 1]) {
      oval(p, 0xff9e33, side * 0.501, -0.114, 0, 0.206, 0.028, 0.118).rotation.z = side * 0.19
      oval(p, 0xffce66, side * 0.552, -0.084, -0.063, 0.124, 0.025, 0.061).rotation.z = side * 0.17
    }
    const medallion = group(p, 0, -0.064, 0.549)
    medallion.rotation.x = Math.PI * 0.5
    cylinder(medallion, 0xe68e28, 0, 0, 0, 0.082, 0.101, 0.027, 20)
    cylinder(medallion, 0xffffb3, 0, 0.014, 0, 0.073, 0.073, 0.019, 20)
    bead(medallion, 0xbc572b, 0, 0.026, 0.015, 0.034, 0.009, 0.021)
    for (let i = -1; i <= 1; i++)
      bead(medallion, 0xbc572b, i * 0.034, 0.026, -0.021 + 0.014 * Math.abs(i), 0.012, 0.008, 0.016)
  })
  const dome = new T.Mesh(
    new T.SphereGeometry(0.601, 40, 24, 0, Math.PI * 2, 0, 2.186),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      vertexShader: `
      varying vec3 viewNormal;
      void main(){
        viewNormal=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 viewNormal;
      void main(){
        vec3 n=normalize(viewNormal);
        float halo=pow(1.-max(0.,n.z),2.);
        float light=pow(max(0.,dot(n,normalize(vec3(-.56,.74,.45)))),42.);
        float glint=pow(max(0.,dot(n,normalize(vec3(.57,.55,.67)))),188.);
        gl_FragColor=vec4(mix(vec3(.13,.78,1.),vec3(.94,1.,1.),.26+max(light,glint)),.029+.5*halo+.61*light+.37*glint);
        #include <colorspace_fragment>
      }`,
    })
  )
  dome.position.y = 0.35
  dome.renderOrder = 5
  root.add(dome)
  return dome
}

export function createSkipper(scene, invalidate) {
  const root = group(scene, 0, 0, 0)
  const dome = makeCraft(root)
  const cat = createTraveler(root)
  const { sin, cos } = Math
  root.userData.part = 'skipper'
  root.visible = false
  cat.figure.position.y = 0.018
  let wave = false,
    greeting,
    diving = false,
    route
  return {
    sync(state) {
      const id = state.expedition
      root.visible = !!id && !isWorking(state)
      if (route !== id) {
        clearTimeout(greeting)
        wave = false
        route = id
      }
      if (!id) return
      diving = id === 'reef' || id === 'tide'
      dome.visible = diving
      cat.sync({ type: 'cat', catLook: state.life?.catLook }, state.placed)
      root.traverse((obj) => {
        obj.castShadow = false
        obj.receiveShadow = false
        if (obj !== root) obj.userData.part = null
      })
    },
    greet() {
      clearTimeout(greeting)
      wave = true
      // 减少动态时游戏时钟暂停，用一次重绘收回小爪。
      greeting = setTimeout(() => {
        wave = false
        invalidate()
      }, 1430)
    },
    tick(time, still, yaw) {
      if (!root.visible) return
      const t = still ? 0 : time
      const lift = still ? 0 : 0.074 * sin(t * 1.81)
      if (diving) root.position.set(2.292 + 0.18 * cos(t * 0.69), 1.556 + lift, -0.84 + 0.115 * sin(t * 0.74))
      else
        root.position.set(-2.42 + 0.26 * sin(t * 0.76), 0.141 + lift * 0.45, route === 'wild' ? 3.22 : 2.94)
      root.scale.setScalar(diving ? 1.28 : 1.46)
      root.rotation.z = lift * 0.38
      root.rotation.x = lift * 0.38
      root.rotation.y = wave ? yaw : (diving ? -0.44 : 0.47) + 0.167 * sin(t * 0.86)
      cat.pose(0, wave, t, 0, {
        smile: wave ? 1 : 0,
        blink: Math.max(0, 1 - Math.abs((t % 4.83) - 2.33) * 9.4),
      })
    },
    dispose() {
      clearTimeout(greeting)
      cat.dispose()
    },
  }
}
