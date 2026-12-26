import * as T from 'three'
import { randomSequence } from './shapes.js'

// 岸边、草坪和水面共用无缝的数据纹理。细胞边缘只计算一次，缩小时由 mipmap 消除闪烁。
export function surfaceAtlas() {
  const n = 256
  const data = new Uint8Array(n * n * 4)
  const rand = randomSequence(4307)
  const points = Float32Array.from({ length: 16 * 16 * 2 }, () => rand() * 0.84 + 0.08)
  const field = Float32Array.from({ length: 64 * 64 }, rand)
  function value(x, y, period) {
    const ix = Math.floor(x),
      iy = Math.floor(y)
    const u = x - ix,
      v = y - iy
    const t = u * u * (3 - 2 * u),
      s = v * v * (3 - 2 * v)
    const dx = ix % period,
      dy = iy % period
    const x2 = (ix + 1) % period,
      y2 = (iy + 1) % period
    const a = field[dy * 64 + dx] * (1 - t) + field[dy * 64 + x2] * t
    const b = field[y2 * 64 + dx] * (1 - t) + field[y2 * 64 + x2] * t
    return a * (1 - s) + b * s
  }
  for (let i = 0; i < n * n; ++i) {
    const x = (i % n) / n,
      y = Math.floor(i / n) / n
    let d1 = 10,
      d2 = 10
    const px = x * 16,
      py = y * 16
    const ix = Math.floor(px),
      iy = Math.floor(py)
    for (let j = iy - 1; j <= iy + 1; j++) {
      for (let k = ix - 1; k <= ix + 1; k++) {
        const index = ((k & 15) + (j & 15) * 16) * 2
        const d = (k - px + points[index]) ** 2 + (j - py + points[index + 1]) ** 2
        if (d < d1) {
          d2 = d1
          d1 = d
        } else if (d < d2) d2 = d
      }
    }
    data[i * 4] = 255 * (0.64 * value(x * 4, y * 4, 4) + 0.36 * value(x * 8, y * 8, 8))
    data[i * 4 + 1] = 255 * Math.min(1, Math.sqrt(d2) - Math.sqrt(d1))
    data[i * 4 + 2] = 255 * (0.64 * value(x * 16, y * 16, 16) + 0.36 * value(x * 64, y * 64, 64))
    data[i * 4 + 3] = 255 * rand()
  }
  const texture = new T.DataTexture(data, n, n)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

const finishes = { grass: 1, sand: 2, soil: 3, path: 4, rock: 4, fence: 5, jetty: 5 }

// 顶点带着原有的拾取部件编号，按不同表面选择纹理。采样使用物体坐标，让纹理随摆件一起移动。
export function finishSurface(mesh, texture, climate) {
  const { part, position, color } = mesh.geometry.attributes
  const labels = mesh.userData.parts
  const ids = new Uint8Array(position.count)
  for (let i = 0; i < ids.length; i++) {
    const name = mesh.userData.climate ?? labels[part.getX(i)]
    let id = finishes[name] || 0
    const r = color.getX(i),
      g = color.getY(i),
      b = color.getZ(i)
    if (!id && (name === 'house' || name === 'lighthouse' || name === 'mailbox' || name === 'tree')) {
      if (r > g * 1.35 && g > b * 1.5 && g < 0.5) id = 5
    }
    if (/^plot\d/.test(name) || name === 'planter' || name === 'garden') {
      if (r > g * 1.48 && g > b * 1.42) id = r < 0.32 ? 3 : 5
      if (g > r * 1.25 && g > b * 1.5) id = 1
    }
    ids[i] = id
  }
  if (!ids.some(Boolean)) return
  mesh.geometry.setAttribute('finish', new T.Uint8BufferAttribute(ids, 1))
  const season = mesh.material.onBeforeCompile
  mesh.material.onBeforeCompile = (shader) => {
    season(shader)
    shader.uniforms.surfaceMap = { value: texture }
    shader.uniforms.weatherMix = { value: climate }
    shader.vertexShader =
      'attribute float finish; varying vec4 grainPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ngrainPos = vec4(position,finish);'
      )
    shader.fragmentShader =
      'uniform sampler2D surfaceMap; uniform vec4 weatherMix; varying vec4 grainPos;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float id = grainPos.w;
        if (id > .5) {
          vec3 p = grainPos.xyz;
          vec2 uv = vec2(p.x + .48*p.z, p.z - .91*p.y);
          vec4 patchTint = texture2D(surfaceMap, uv*.31);
          vec4 micro = texture2D(surfaceMap, uv*1.09);
          float grain = micro.a - .5;
          float mottling = (patchTint.r-.5)*.5 + (micro.b-.5)*.25;
          if (id < 1.5) {
            // 草坪深浅有变化，边缘较湿。雪盖厚时只透出少量草色。
            float base = smoothstep(.41,.623,p.y);
            float mixGrass = smoothstep(.16,.87,patchTint.r + .19*(micro.r-.5));
            vec3 stain = mix(vec3(.55,.82,1.22),vec3(1.25,1.05,.84),mixGrass);
            diffuseColor.rgb *= mix(vec3(1.),stain,(1.-weatherMix.w)*.83);
            diffuseColor.rgb *= (.64+.36*base) * (1.+.34*mottling+.15*grain+.12*(micro.r-.5));
          } else if (id < 2.5) {
            float dry = smoothstep(.018,.17,p.y + .04*(patchTint.b-.5));
            diffuseColor.rgb *= mix(vec3(.62,.69,.78),vec3(1.,.99,1.06),dry);
            diffuseColor.rgb *= 1. + .29*mottling+.17*grain+.08*(micro.r-.5);
          } else if (id < 3.5) {
            diffuseColor.rgb *= .92 + .45*mottling+.28*grain;
            diffuseColor.rgb *= 1.-.22*smoothstep(.33,.41,p.y);
          } else if (id < 4.5) {
            diffuseColor.rgb *= .95 + .67*mottling+.14*grain;
          } else {
            vec2 axis = vec2(p.x+.41*p.z, p.y+.13*p.z+.018*(micro.r-.5));
            float lines = texture2D(surfaceMap, axis*vec2(.7,3.7)).b;
            diffuseColor.rgb *= 1. + .22*(lines-.5)+.07*grain+.31*mottling;
          }
        }
      `
      )
  }
}
