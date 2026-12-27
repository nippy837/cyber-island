import * as T from 'three'

// 面片和立体纤维沿同一条切向生长。w 是相对长度，眼口、耳窝、爪垫的短绒由造型师指定。
const { smoothstep } = T.MathUtils
const hairScale = {
  head: 1,
  body: 0.92,
  ear: 0.91,
  innerEar: 0.56,
  paw: 0.59,
  arm: 0.57,
  leg: 0.57,
  foot: 0.52,
  tail: 0.92,
  trim: 0.7,
}
// 边沿的毛根也要逐渐变短，长毛散开时才不会盖住眼睛和嘴。按照网格相邻关系扩散遮罩。
function soften(index, source) {
  let mask = source.array
  for (let n = 0; n < 3; n++) {
    const result = mask.slice()
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        c = index.getX(i + 2)
      const height = Math.min(mask[a], mask[b], mask[c]) + 0.136
      result[a] = Math.min(result[a], height)
      result[b] = Math.min(result[b], height)
      result[c] = Math.min(result[c], height)
    }
    mask = result
  }
  return mask
}

export function groom(mesh) {
  const shape = mesh.geometry
  const { position, normal, furMask, furDir } = shape.attributes
  const region = mesh.userData.furRegion
  if (shape.hasAttribute('furFlow')) return
  const mask = furMask && region === 'head' && shape.index ? soften(shape.index, furMask) : furMask?.array
  const flow = new T.BufferAttribute(new Float32Array(position.count * 4), 4)
  const join = new Uint8Array(position.count)
  const n = new T.Vector3(),
    d = new T.Vector3(),
    side = new T.Vector3()
  const ear = region === 'ear' || region === 'innerEar'
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    n.fromBufferAttribute(normal, i)
    let length = (hairScale[region] ?? 0.8) * (mask?.[i] ?? 1)
    if (furDir) d.fromBufferAttribute(furDir, i)
    else if (region === 'head') {
      // 以鼻梁为中心散开，向两颊、头顶和下巴梳理。后脑逐渐垂向颈部。
      const front = smoothstep(n.z, -0.68, 0.33)
      const cheek = smoothstep(Math.abs(x), 0.11, 0.25)
      const earBase =
        smoothstep(y, 0.062, 0.125) * (1 - smoothstep(Math.abs(Math.abs(x) - 0.147), 0.025, 0.092))
      join[i] = 255 * earBase * (1 - smoothstep(Math.abs(z), 0.018, 0.115))
      d.set(
        0.47 * x - Math.sign(x) * 0.27 * earBase,
        (1.52 * y - 0.094 - 0.24 * cheek + 0.14 * earBase) * front - 0.94 * (1 - front),
        -front
      )
      length *=
        (0.563 + 0.517 * smoothstep(Math.hypot(x, y), 0.051, 0.218)) * (1 + 0.108 * n.y + 0.21 * earBase)
    } else if (ear) {
      // 耳缘的绒毛向上生长，耳窝内的细丝从两侧交错探入浅粉色的底绒。
      const inner = 1 - smoothstep(mask?.[i] ?? 1, 0.43, 0.82)
      d.set(
        x * (5 - 23 * inner) + 0.23 * Math.cos(68 * y),
        1 - inner * (0.64 - 0.23 * Math.cos(x * 52)),
        -0.19 + 0.65 * inner
      )
      length *= (0.89 + 0.22 * smoothstep(y, 0.023, 0.156)) * (1 + 0.72 * inner)
    } else if (region === 'paw' || region === 'foot') {
      d.set(n.x * 0.22, -0.5 + n.y * 0.35, -0.71)
    } else if (region === 'trim') {
      d.set(x * 4, -0.93, 0.37)
    } else {
      d.set(x * 2.23, -1, 0.18 + 0.3 * z)
    }
    d.addScaledVector(n, -d.dot(n))
    if (d.lengthSq() < 0.00001) d.set(1, 0, 0)
    // 按局部曲面连续扭转梳向，发梢有成簇的涡旋，摆动时与底绒一起跟随身体。
    const turn =
      0.16 * Math.sin(25 * x + 21 * y + 11 * z) +
      0.12 * Math.sin(59 * x - 38 * y + 24 * z) +
      0.079 * Math.cos(109 * y - 42 * x + 27 * z)
    d.addScaledVector(side.crossVectors(n, d), turn * (ear ? 1.94 : 1)).normalize()
    flow.setXYZW(i, d.x, d.y, d.z, length)
  }
  shape.setAttribute('furFlow', flow)
  shape.setAttribute('furJoin', new T.BufferAttribute(join, 1, true))
}

// 一个周期连续、带多级渐远过滤的单通道体纹理。毛色来自皮肤模型，体纹理只记录纤维疏密。
let bytes
const volumes = new WeakMap()
function fiberVolume(renderer, material) {
  const n = 64
  if (!bytes) {
    bytes = new Uint8Array(n ** 3)
    let seed = 0x73e5f05
    for (let i = 0; i < bytes.length; i++) {
      seed ^= seed << 13
      seed ^= seed >>> 17
      seed ^= seed << 5
      bytes[i] = seed & 255
    }
  }
  // 画廊和主场景的 WebGL 上下文独立。只共享原始字节，最后一份材质释放时归还显存。
  if (!volumes.has(renderer)) {
    const fibers = new T.Data3DTexture(bytes, n, n, n)
    fibers.format = T.RedFormat
    fibers.wrapS = fibers.wrapT = fibers.wrapR = T.RepeatWrapping
    fibers.minFilter = T.LinearMipmapLinearFilter
    fibers.magFilter = T.LinearFilter
    fibers.generateMipmaps = fibers.needsUpdate = true
    volumes.set(renderer, { fibers, users: new Set() })
  }
  const { fibers, users } = volumes.get(renderer)
  if (!users.has(material)) {
    users.add(material)
    function release() {
      material.removeEventListener('dispose', release)
      users.delete(material)
      if (users.size > 0) return
      volumes.delete(renderer)
      fibers.dispose()
    }
    material.addEventListener('dispose', release)
  }
  return fibers
}

const vertex = `
  attribute vec4 furFlow;
  attribute float furJoin;
  varying vec4 vFiberRoot;
  varying vec4 vFiberFlow;
  varying vec3 vFiberTangent;
`
const fragment = `
  uniform highp sampler3D fiberMap;
  uniform vec4 coat;
  varying vec4 vFiberRoot;
  varying vec4 vFiberFlow;
  varying vec3 vFiberTangent;

  // 在物体表面顺着毛向积累密度，不借用屏幕空间的随机数。转头或推近时绒毛不会游动。
  float velvet(vec3 point, vec3 direction, float lod) {
    float density = textureLod(fiberMap, point,lod).r;
    for(int i = 1; i <= 3; ++i) {
      vec3 stepAlongCoat = float(i) * direction;
      density += textureLod(fiberMap, point + stepAlongCoat,lod).r;
      density += textureLod(fiberMap, point - stepAlongCoat,lod).r;
    }
    return density / 7. - 0.5;
  }
`
const finish = `
  float lengthMask = smoothstep(0.02, 0.64, vFiberFlow.w);
  vec3 fiberPoint = vFiberRoot.xyz * 9.85;
  // 只积累投影中能分辨出的频段。近景再浮现细软底绒，极近时眼周也留有短绒纹理。
  float footprint = 64. * max(length(dFdx(fiberPoint)), length(dFdy(fiberPoint)));
  float waves = texture(fiberMap, fiberPoint * .09).r - .5;
  float grain = 0.;
  if(footprint < 3.5) {
    float lod = log2(max(.001,footprint));
    vec3 axis = vFiberFlow.xyz;
    vec3 bent = axis + vec3(axis.y,-axis.x,axis.z) * waves * (.32 + coat.y * .41);
    vec3 stroke = bent * (0.013 + coat.x * .076);
    vec3 point = fiberPoint + vec3(waves * .016);
    grain = velvet(point, stroke,lod) * (1.-smoothstep(1.45,3.5,footprint));
    if(footprint < .89) {
      float frizz = textureLod(fiberMap, point * .37, 0.).r - .5;
      vec3 wisps = stroke + vec3(axis.z,axis.x,-axis.y) * frizz * .007;
      vec3 tip = 3.25 * point + vec3(.013*frizz);
      grain = mix(grain, .72*grain + .82*velvet(tip,wisps,lod+1.7),1.-smoothstep(.33,.89,footprint));
      if(footprint < .245) {
        grain += .69*velvet(2.19*tip,wisps,lod+2.83) * (1.-smoothstep(.106,.245,footprint));
      }
    }
  }
  float sheen = pow(max(0., 1. - abs(normal.z)), 2.75) * (1. - vFiberRoot.w);
  float luminance = dot(diffuseColor.rgb, vec3(.266,.668,.066));
  float light = clamp(dot(outgoingLight, vec3(.266,.668,.066)) / max(.05,luminance), .25, 1.45);
  // 背光沿弧面和梳向产生绒光，正面仍保留毛根的深浅。
  float soft = .425 + .178 * normal.y;
  #if NUM_DIR_LIGHTS > 0
    vec3 rimLight = directionalLights[0].direction;
    float backlight = smoothstep(-.3,.87,-rimLight.z);
    float silk = 1. - abs(dot(normalize(vFiberTangent + vec3(.00001)), rimLight));
    soft += (.098 + .193 * backlight) * silk * silk;
  #endif
  vec3 fuzz = vec3(1.,.841,.73) * soft * light * sheen * (.74 + coat.y * .24) *
    (.35 + .65*smoothstep(.05,.48,luminance));
  #if NUM_HEMI_LIGHTS > 0
    vec3 fill = (hemisphereLights[0].skyColor + hemisphereLights[0].groundColor) * .238;
    outgoingLight = mix(outgoingLight, diffuseColor.rgb * fill, .16);
  #endif
  outgoingLight *= 1. - vec3(.134,.286,.344)*vFiberRoot.w + (.46 + .54 * lengthMask) * (.78 * grain + .042 * waves);
  outgoingLight += lengthMask * (fuzz + .046 * max(0.,grain) * light);
  #include <opaque_fragment>
`

export function velvetSurface(original, coat) {
  const material = original.clone()
  material.onBeforeCompile = (shader, renderer) => {
    original.onBeforeCompile(shader, renderer)
    shader.uniforms.fiberMap = { value: fiberVolume(renderer, material) }
    shader.uniforms.coat = coat
    shader.vertexShader =
      vertex +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vFiberRoot = vec4(position, furJoin);
      vFiberFlow = furFlow;
      vFiberTangent = mat3(modelViewMatrix) * furFlow.xyz;`
      )
    shader.fragmentShader = fragment + shader.fragmentShader.replace('#include <opaque_fragment>', finish)
  }
  material.customProgramCacheKey = () => 'strandUndercoat:' + original.customProgramCacheKey()
  return material
}
