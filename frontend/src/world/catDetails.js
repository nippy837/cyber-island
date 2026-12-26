import * as T from 'three'
import { cylinder, group, mesh, oval, ring, tau } from './shapes.js'
import { model, sides } from './lifeShapes.js'
import { fabric, plush, sample, trim } from './tailoring.js'
import { finish } from './interior/finish.js'
import { eyeColors } from '../life/catLooks.js'

// 用同一套柔光箱方向作眼睛、金属与糖衣的反射，不给移动端额外开环境贴图。
const finishes = {
  eye: `
    outgoingLight *= .74 + .24 * (1. - n.y);
    outgoingLight += vec3(.12,.084,.06) * (.14 + .63 * pow(1. - facing, 2.4));
    outgoingLight += vec3(.91,.808,.69) * (pow(key, 119.) * .84 + pow(key, 19.) * .173);
  `,
  oval: `
    outgoingLight *= .77 + .19 * (1. - n.y);
    outgoingLight += vec3(.095,.066,.046) * (pow(key, 11.) * .49 + .13 * (1.-facing));
  `,
  gold: `
    float band = .5 + .5 * sin(8.2*n.y + n.x - .19);
    float edge = pow(1. - facing, 1.8);
    float flash = pow(key,67.) + .83 * pow(fill, 113.) + edge * .28;
    vec3 brass = mix(vec3(.38,.124,.012),vec3(1.,.652,.133),band);
    float metal = smoothstep(.249,.567,diffuseColor.r - diffuseColor.b) * smoothstep(.088,.267,diffuseColor.g);
    vec3 gilt = outgoingLight * (.55 + .27*band) + brass * .38 + flash * vec3(1.15,.945,.614);
    outgoingLight = mix(outgoingLight * (.712 + .22 * facing) + .14 * flash, gilt, metal);
  `,
  baked: `
    // 烤痕跟着饼干转动。微孔细于像素时渐隐，避免远景闪烁。
    vec2 uv = (crumbPos.xy + crumbPos.z * vec2(.57,-.38))*119.;
    vec2 cell = floor(uv);
    vec3 rnd = fract(cell.xyx*vec3(.1031,.103,.0973));
    rnd += dot(rnd, rnd.yzx+33.33);
    vec2 seed = fract((rnd.xx+rnd.yz)*rnd.zy);
    float grain = 1.-smoothstep(.15,.96,max(fwidth(uv.x),fwidth(uv.y)));
    float dip = length(fract(uv)-.25-.5*seed);
    float crumb = (seed.x-.5)*.19 - (1.-smoothstep(.08,.34,dip))*seed.y*.38;
    float t = .04*sin(uv.y*1.03+uv.x*.87) + .037*sin(uv.x*3.12-uv.y*2.71);
    float baked = smoothstep(.23,.49,diffuseColor.r-diffuseColor.b)
      * (1.-smoothstep(.25,.45,diffuseColor.g));
    vec3 crust = vec3(1.,.87,.75)*(1. -.34*(1.-facing) + grain*(t+crumb));
    vec3 icing = vec3(1.) + .4*pow(key,24.);
    outgoingLight *= mix(icing,crust,baked);
  `,
  glazed: `
    float red = smoothstep(.31, .5, diffuseColor.r - diffuseColor.b);
    float side = pow(max(0.,dot(n,normalize(vec3(.687,.397,.589)))),67.);
    float streak = smoothstep(.968,.987,dot(n,normalize(vec3(-.792,.251,.547))));
    float rim = smoothstep(.77,.81,n.y - .162*n.x) * (1. - smoothstep(.754,.965,length(n.xy)));
    float glow = smoothstep(.79,.94,abs(n.y)) * .32;
    outgoingLight *= .831 + .233 * n.y + .167 * facing;
    outgoingLight += vec3(.389,.039,.003) * (glow + clamp(-n.y,0.,1.) * facing) * red;
    float highlights = .73*smoothstep(.983,.996,key) + .284*pow(key,39.) + .16*side;
    highlights += .45*streak + .15*rim + .142*pow(1.-facing,2.);
    outgoingLight += vec3(1.,.862,.744) * highlights;
  `,
}

// 直接扩展合批材质，保留场景光照、阴影与色彩管理。
export function gloss(part, kind) {
  part.material.customProgramCacheKey = () => 'kitten-' + kind
  part.material.onBeforeCompile = (shader) => {
    if (kind === 'baked') {
      shader.vertexShader =
        'varying vec3 crumbPos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ncrumbPos = position;'
        )
      shader.fragmentShader = 'varying vec3 crumbPos;\n' + shader.fragmentShader
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      {
        vec3 n = normalize(normal);
        float facing = clamp(n.z, 0., 1.);
        float key = max(0.,dot(n,normalize(vec3(-.316,.492,.812))));
        float fill = max(0.,dot(n,normalize(vec3(.757,.305,.569))));
        ${finishes[kind]}
      }
      #include <opaque_fragment>
    `
    )
  }
  return part
}

export function makeEyes(p, c) {
  const oval = c.eyeShape === 'oval'
  const bright = c.eyeShape === 'bright'
  const width = oval ? 0.0153 : bright ? 0.0233 : 0.0189
  const color = new T.Color(eyeColors[c.eyes])
  for (const side of sides) {
    const eye = group(p, side * c.eyeX, 0, 0, side * 0.306)
    fabric(
      eye,
      0xffffff,
      22,
      16,
      (u, v) => {
        const r = Math.sin(v * 2.51)
        return [
          width * Math.sin(u * tau) * r,
          (oval ? 0.0235 : width * 1.069) * Math.cos(u * tau) * r,
          (oval ? 0.0098 : 0.0139) * Math.cos(v * 2.51),
        ]
      },
      (ink, u, v, [, y]) => {
        const edge = T.MathUtils.smoothstep(v, 0.504, 0.653)
        const pupil =
          c.eyes === 'brown' ? 0.717 : 0.25 + 0.781 * T.MathUtils.smoothstep(v - 7 * y, 0.069, 0.434)
        return ink.copy(color).multiplyScalar(pupil * (1 - edge * 0.683))
      }
    )
    if (bright) ovalGlint(eye)
    else if (!oval) plush(eye, 0xffefd6, 0.0011, 0.0057, 0.0135, 0.0039, 0.0038, 0.0011)
  }
}
function ovalGlint(eye) {
  oval(eye, 0xfffce8, -0.006, 0.008, 0.013, 0.0051, 0.0051, 0.002)
  oval(eye, 0xffead6, 0.008, -0.006, 0.013, 0.0024)
}

const espresso = 0x5a3220
export function makeLids(p, c) {
  for (const side of sides) {
    trim(
      p,
      espresso,
      0.0056,
      sample(10, (u) => {
        const d = 2 * u - 1
        return [side * (c.eyeX + d * 0.034), 0.015 * (1 - d * d), -d * 0.012 - d * d * 0.002]
      })
    )
  }
}

export function makeMouth(p) {
  for (const side of sides) {
    trim(
      p,
      espresso,
      0.00324,
      sample(11, (u) => {
        const theta = Math.PI * u * 0.953
        return [side * (1 - Math.cos(theta)) * 0.0157, -0.0097 * Math.sin(theta) - 0.0011 * u, -0.0024 * u]
      })
    )
  }
}

function scarf(p) {
  // 围巾前缘折成浅 V，外层布料压着内层，缝线绕过一侧的绳结。
  function seam(u, v) {
    const a = (u - 0.5) * tau
    const front = Math.max(0, Math.cos(a)) ** 5
    const fold = 0.0039 * Math.cos(v * 2.53 * Math.PI + 1.4 * Math.sin(a * 2))
    const lower = v * (0.028 + 0.025 * front)
    const r = 0.124 + fold + 0.012 * v
    return [Math.sin(a) * r, 0.026 - lower * 1.16, Math.cos(a) * (r + 0.006 * front)]
  }
  fabric(p, 0xfffcdf, 56, 14, seam, (color, u, v) =>
    color.setScalar(0.69 + 0.14 * v + 0.131 * Math.cos(v * 2.53 * Math.PI + 0.511 * Math.cos(9 * u)))
  )
  trim(
    p,
    0xf5deb7,
    0.0037,
    sample(39, (u) => seam(u, 1))
  )
  for (let i = 0; i < 19; i++) {
    const u = 0.319 + i * 0.02
    trim(p, 0xfffefb, 0.00135, [seam(u, 0.841), seam(u + 0.011, 0.841)])
  }
  const knot = group(p, -0.126, 0.006, 0.059, -0.221)
  for (const [slope, length] of [
    [1.224, 0.079],
    [0.498, 0.096],
  ]) {
    const leaf = group(knot, 0, 0, 0)
    leaf.rotation.z = -slope
    fabric(
      leaf,
      0xfffadd,
      14,
      16,
      (u, v) => {
        const width = 0.019 * Math.sin(Math.PI * v) ** 0.691
        return [width * Math.cos(tau * u), -length * v, 0.022 * v * v + width * 0.43 * Math.sin(tau * u)]
      },
      (shade, u, v) => shade.setScalar(0.42 + v * 0.613 + 0.091 * Math.sin(u * tau * 2))
    )
  }
  plush(knot, 0xd7cb9b, 0, 0, 0, 0.017, 0.014, 0.018)
}

function jingle(p) {
  const gold = 0xffb327
  const dark = 0x4f240e
  const bead = mesh(p, new T.SphereGeometry(0.029, 28, 20), gold, 0, 0, 0)
  bead.scale.y = 0.96
  ring(p, 0xfbb43f, 0, 0.002, 0, 0.029, 0.0022)
  ring(p, gold, 0, 0.03, 0, 0.0083, 0.0039).rotation.x = 0
  oval(p, dark, 0, -0.009, 0.0278, 0.0054, 0.0052, 0.0023)
  cylinder(p, dark, 0, -0.017, 0.023, 0.0018, 0.0018, 0.013, 8).rotation.x = 0.727
}

const sage = 0xb4aa66
const band = { sage, rose: 0xe47982, sky: 0x6cb9ca }
export function tintScarf(rig, neck) {
  rig.neck = neck
  rig.collar.material.color.setHex(band[neck] ?? sage)
  rig.collar.visible = neck !== 'none' && !rig.cape.visible && !rig.snowCape.visible
  rig.bell.visible = rig.collar.visible || rig.snowCape.visible
  rig.bell.position.set(0, rig.snowCape.visible ? 0.198 : 0.21, rig.snowCape.visible ? 0.184 : 0.163)
}
export function neckwear(cat, spine) {
  const collar = finish(cat, model(spine, null, 0, 0.251, 0, scarf), true)
  const bell = gloss(model(spine, null, 0, 0.206, 0.163, jingle), 'gold')
  return { collar, bell }
}
