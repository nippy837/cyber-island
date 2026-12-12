import * as T from 'three'
import { skies } from '../weather/weather.js'
import { createPrecipitation } from './precipitation.js'
import { createEncounters } from './encounters.js'

// 把季节和积雪影响范围烘焙进合并网格。切换时只改变着色器参数，保留原有明暗和拾取信息。
const foliage = new Set(['pine', 'tree', 'bush', 'grass', 'wildflower'])
const frosted = new Set(['house', 'lighthouse', 'fence', 'jetty', 'mailbox', 'rock'])
function seasonTint(terrain, weights) {
  const { part, color, normal, position, seasonMask } = terrain.geometry.attributes
  if (seasonMask) return
  const masks = new Uint8Array(position.count * 4)
  for (let i = 0; i < position.count; i++) {
    const name = terrain.userData.climate ?? terrain.userData.parts[part.getX(i)]
    const plant = foliage.has(name) && color.getY(i) > color.getX(i)
    if (plant) {
      const channel = name === 'grass' ? 0 : name === 'pine' ? 1 : 2
      masks[4 * i + channel] = 255
    }
    if (plant || frosted.has(name)) {
      const top = T.MathUtils.smoothstep(normal.getY(i), 0.12, 0.8)
      const coverage =
        name === 'grass' ? 0.78 : name === 'pine' ? 1 : name === 'house' && position.getY(i) < 1.31 ? 0.25 : 0.9
      masks[4 * i + 3] = Math.round(255 * top * coverage)
    }
  }
  terrain.geometry.setAttribute('seasonMask', new T.Uint8BufferAttribute(masks, 4, true))
  terrain.material.onBeforeCompile = (shader) => {
    shader.uniforms.climate = { value: weights }
    shader.vertexShader =
      'attribute vec4 seasonMask; uniform vec4 climate;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `
        #include <color_vertex>
        float lawn = seasonMask.x;
        float pine = seasonMask.y;
        float leaf = seasonMask.z;
        vec3 base = vColor.rgb;
        vec3 spring = base * vec3(1.08,1.06,.85) + vec3(.04,.045,.016);
        vec3 amber = vec3(1.,.30,.032) * (.45 + base.g * .84);
        vec3 ochre = vec3(.83,.53,.105) * (.43 + base.g * .83);
        vec3 ice = base * vec3(.68,.9,.94) + vec3(.08,.14,.17);
        vColor.rgb += (spring - base) * climate.x * (lawn + pine + leaf);
        vColor.rgb += ((amber - base) * leaf + (ochre - base) * lawn + (base.grb - base) * pine * .22) * climate.y;
        vColor.rgb += (ice - base) * (lawn + pine + leaf) * climate.z;
        vColor.rgb = mix(vColor.rgb,vec3(.83,.94,1.),seasonMask.w * climate.w);
      `,
      )
  }
  // 首帧可能早于存档返回，此时需要重新编译已显示过的基础材质。
  terrain.material.needsUpdate = true
}

export function createClimate(scene, hemi, sun, rim, glow) {
  const precipitation = createPrecipitation(scene)
  const encounters = createEncounters(scene)
  const tint = new T.Vector4(0, 0, 0, 0)
  const goal = new T.Vector4()
  const sky = new T.Vector4(0, 0, 0, 0)
  const target = new T.Vector4()
  const difference = new T.Vector4()
  const moon = new T.Color(0x91b9ff)
  const dusk = new T.Color(0x9daadf)
  const overcast = new T.Color(0xaccced)
  const clouds = scene.children.filter((obj) => obj.userData.part === 'cloud')
  scene.fog = new T.FogExp2(0xc4e4ee, 0)
  const mist = new T.Color(0xc4e4ee)
  const nightMist = new T.Color(0x658598)
  let season,
    weather,
    drifting = false
  function sync(next) {
    if (season === next.season && weather === next.weather) return false
    const first = !season
    season = next.season
    weather = next.weather
    const { cloud, wind, rain, snow } = skies[weather]
    target.set(cloud, wind, rain, snow)
    goal.set(Number(season === 'spring'), Number(season === 'autumn'), Number(season === 'winter'), snow)
    if (first) {
      // 初次同步时房屋和所有升级部件已就绪，同类树的几何与涂层只处理一次。
      scene.traverse((obj) => {
        if (obj.name === 'islandTerrain' || obj.userData.climate) seasonTint(obj, tint)
      })
      sky.copy(target)
      tint.copy(goal)
    }
    drifting = true
    return true
  }
  function tick(time, dt, night, still) {
    if (drifting) {
      const ease = still ? 1 : 1 - Math.exp(-dt * 2.8)
      sky.lerp(target, ease)
      tint.lerp(goal, ease)
      if (
        Math.max(difference.subVectors(sky, target).lengthSq(), difference.subVectors(tint, goal).lengthSq()) <
        0.0001
      ) {
        sky.copy(target)
        tint.copy(goal)
        drifting = false
      }
    }
    const density = weather === 'fog' ? 0.028 : 0
    scene.fog.density = T.MathUtils.lerp(scene.fog.density, density, still ? 1 : 1 - Math.exp(-dt * 2.2))
    scene.fog.color.copy(mist).lerp(nightMist, night)
    const { x: cloud, y: wind, z: rain, w: snow } = sky
    hemi.color.set(0xfffcff).lerp(dusk, night)
    hemi.intensity = (1.93 - night * 0.63) * (1 - cloud * 0.23)
    sun.color.set(0xfff2d6).lerp(overcast, cloud).lerp(moon, night)
    sun.intensity = 2.25 - 1.78 * cloud
    rim.intensity = 0.73 - night * 0.33 + 0.12 * snow
    glow.opacity = 0.98 * Math.max(night, T.MathUtils.smoothstep(cloud, 0.55, 0.95) * 0.8)
    for (const obj of clouds) obj.material.color.setRGB(1 - cloud * 0.48, 1 - cloud * 0.37, 1 - cloud * 0.25)
    precipitation(time, rain, snow, wind, night, still)
    if (weather) encounters(time, weather, season, night > 0.5, still)
  }
  return { sync, tick, sky }
}
