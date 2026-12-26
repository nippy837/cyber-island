import * as T from 'three'
import { finishSurface } from './surface.js'
import { skies } from '../weather/weather.js'
import { createPrecipitation } from './precipitation.js'
import { createEncounters } from './encounters.js'

// 把季节和积雪影响范围烘焙进合并网格。切换时只改变着色器参数，保留原有明暗和拾取信息。
const foliage = new Set(['pine', 'tree', 'bush', 'grass', 'wildflower', 'meadow', 'garden'])
const frosted = new Set(['house', 'lighthouse', 'fence', 'jetty', 'mailbox', 'rock'])
function seasonTint(terrain, weights, texture, breeze) {
  const { part, color, normal, position, seasonMask } = terrain.geometry.attributes
  if (seasonMask) return
  const masks = new Uint8Array(position.count * 4)
  for (let i = 0; i < position.count; i++) {
    const name = terrain.userData.climate ?? terrain.userData.parts[part.getX(i)]
    const plant = foliage.has(name) && color.getY(i) > color.getX(i)
    if (plant) {
      const channel = ['grass', 'meadow', 'garden'].includes(name) ? 0 : name === 'pine' ? 1 : 2
      masks[4 * i + channel] = 255
    }
    if (plant || frosted.has(name)) {
      const top = T.MathUtils.smoothstep(normal.getY(i), 0.12, 0.8)
      const coverage =
        name === 'grass'
          ? 0.78
          : name === 'pine'
            ? 1
            : name === 'house' && position.getY(i) < 1.31
              ? 0.25
              : 0.9
      masks[4 * i + 3] = Math.round(255 * top * coverage)
    }
  }
  terrain.geometry.setAttribute('seasonMask', new T.Uint8BufferAttribute(masks, 4, true))
  terrain.material.onBeforeCompile = (shader) => {
    shader.uniforms.climate = { value: weights }
    shader.uniforms.breeze = { value: breeze }
    shader.vertexShader =
      'attribute vec4 seasonMask; attribute float sway; uniform vec4 climate; uniform vec2 breeze;\n' +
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
      `
      )
  }
  const moving = terrain.geometry.attributes.sway
  if (!moving) {
    const bend = new Uint8Array(position.count)
    for (let i = 0; i < position.count; i++) {
      const h = position.getY(i)
      if (masks[4 * i + 1] || masks[4 * i + 2])
        bend[i] = Math.round(201 * T.MathUtils.smoothstep(h, 0.45, 2.12))
    }
    terrain.geometry.setAttribute('sway', new T.Uint8BufferAttribute(bend, 1, true))
  }
  const tint = terrain.material.onBeforeCompile
  terrain.material.onBeforeCompile = (shader) => {
    tint(shader)
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float pulse = breeze.x + position.z*1.4 - position.x*2.1;
      float sweep = sin(pulse) + .43*sin(pulse*1.45+position.x*.61);
      transformed.x += sway * breeze.y * (.3 + sweep);
      transformed.z += sway * breeze.y * .32 * cos(pulse+1.);
    `
    )
  }
  if (terrain.userData.climate === 'meadow') {
    // 草叶很薄，两面都接受来自天空的漫射光，避免远处出现发黑的背面。
    const lit = terrain.material.onBeforeCompile
    terrain.material.onBeforeCompile = (shader) => {
      lit(shader)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal *= faceDirection;'
      )
    }
  }
  finishSurface(terrain, texture, weights)
  // 首帧可能早于存档返回，此时需要重新编译已显示过的基础材质。
  terrain.material.needsUpdate = true
}

export function createClimate(scene, hemi, sun, rim, glow, texture) {
  const precipitation = createPrecipitation(scene)
  const encounters = createEncounters(scene)
  const tint = new T.Vector4(0, 0, 0, 0)
  const breeze = new T.Vector2()
  const goal = new T.Vector4()
  const sky = new T.Vector4(0, 0, 0, 0)
  const target = new T.Vector4()
  const difference = new T.Vector4()
  const moon = new T.Color(0x95b9ff)
  const dusk = new T.Color(0x91a8db)
  const overcast = new T.Color(0xaccced)
  const clouds = scene.children.filter((obj) => obj.userData.part === 'cloud')
  scene.fog = new T.FogExp2(0xc4e4ee, 0)
  const mist = new T.Color(0xc4e4ee)
  const nightMist = new T.Color(0x658598)
  const daybreak = new T.Color(0xffc88e)
  const sunset = new T.Color(0xff9859)
  const lowSky = new T.Color(0xffdeb8)
  const evening = new T.Color(0xe5adbf)
  const baseRim = new T.Color(0xd8faff)
  const solar = new T.Vector2(),
    phase = new T.Vector2()
  let season,
    weather,
    minute,
    dark,
    drifting = false
  function sync(next, serverTime, night) {
    // 北京时间与服务端天气、相册取景一致，预览仅替换光照时刻。
    const current = next.hour != null ? next.hour * 60 : Math.floor(serverTime / 60000 + 480) % 1440
    const changed = minute !== current || dark !== night
    if (changed) {
      minute = current
      dark = night
      const hour = current / 60
      const twilit = (at, extent) => 1 - T.MathUtils.smoothstep(Math.abs(hour - at), 0.07, extent)
      phase.set(night || next.wonder ? 0 : twilit(6.4, 2.9), night || next.wonder ? 0 : twilit(18.3, 2.73))
      if (!season) solar.copy(phase)
    }
    if (season === next.season && weather === next.weather) return changed
    const first = !season
    season = next.season
    weather = next.weather
    const { cloud, wind, rain, snow } = skies[weather]
    target.set(cloud, wind, rain, snow)
    goal.set(Number(season === 'spring'), Number(season === 'autumn'), Number(season === 'winter'), snow)
    if (first) {
      // 初次同步时房屋和所有升级部件已就绪，同类树的几何与涂层只处理一次。
      scene.traverse((obj) => {
        if (obj.name === 'islandTerrain' || obj.userData.climate) seasonTint(obj, tint, texture, breeze)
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
        Math.max(
          difference.subVectors(sky, target).lengthSq(),
          difference.subVectors(tint, goal).lengthSq()
        ) < 0.0001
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
    breeze.set(time * 1.61, still ? 0 : 0.011 + 0.027 * wind)
    solar.lerp(phase, still ? 1 : 1 - Math.exp(-dt * 4.4))
    const morning = solar.x * (1 - 0.83 * cloud),
      late = solar.y * (1 - 0.83 * cloud)
    hemi.color
      .set(0xe9f4ff)
      .lerp(lowSky, morning * 0.58)
      .lerp(evening, 0.56 * late)
      .lerp(dusk, night)
    hemi.intensity = (1.6 - night * 0.43 + morning * 0.14 - 0.085 * late) * (1 - cloud * 0.23)
    sun.color.set(0xffedcf).lerp(daybreak, morning).lerp(sunset, late).lerp(overcast, cloud).lerp(moon, night)
    sun.intensity = 2.49 - 2.05 * cloud + 0.26 * morning
    // 主阴影相机保持稳定。太阳落下时由对侧的暖光从屋檐和毛尖勾边。
    rim.position.set(4 + 2 * morning, 3 - morning - 0.92 * late, -5)
    rim.color.copy(baseRim).lerp(daybreak, morning).lerp(sunset, late)
    rim.intensity = 0.79 - night * 0.38 + 0.12 * snow + morning * 0.73 + late * 1.62
    glow.opacity =
      0.98 * Math.max(night, late * 0.77, morning * 0.21, T.MathUtils.smoothstep(cloud, 0.55, 0.95) * 0.8)
    for (const obj of clouds) obj.material.color.setRGB(1 - cloud * 0.48, 1 - cloud * 0.37, 1 - cloud * 0.25)
    precipitation(time, rain, snow, wind, night, still)
    if (weather) encounters(time, weather, season, night > 0.5, still)
  }
  return { sync, tick, sky, solar }
}
