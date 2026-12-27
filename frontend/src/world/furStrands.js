import * as T from 'three'

export const maxJoints = 32

const vertexShader = `
  #include <common>
  #include <lights_pars_begin>
  #include <fog_pars_vertex>

  attribute vec3 hairRoot;
  attribute vec4 hairN;
  attribute vec4 hairFlow;
  attribute vec4 hairDye;
  attribute vec4 hairSeed;
  uniform mat4 furJoints[ JOINTS ];
  uniform vec4 coat;
  uniform vec4 frame;
  varying vec4 vStrand;
  varying vec3 vStroke;

  vec3 lightAt(vec3 n, vec3 root) {
    vec3 irradiance = ambientLightColor;
    #if NUM_HEMI_LIGHTS > 0
      for (int i = 0; i < NUM_HEMI_LIGHTS; ++i)
        irradiance += getHemisphereLightIrradiance(hemisphereLights[i], n);
    #endif
    #if NUM_DIR_LIGHTS > 0
      for (int i = 0; i < NUM_DIR_LIGHTS; ++i) {
        float nl = dot(n, directionalLights[i].direction);
        irradiance += directionalLights[i].color * max(0., .835 * nl + .165);
      }
    #endif
    #if NUM_POINT_LIGHTS > 0
      // 小屋壁炉、落地灯和门廊的暖光与绒毛底色保持一致。
      IncidentLight lamp;
      for(int i = 0; i < NUM_POINT_LIGHTS; i++) {
        getPointLightInfo(pointLights[i], root, lamp);
        irradiance += lamp.color * max(0., .9 * dot(n,lamp.direction) + .1);
      }
    #endif
    return irradiance * RECIPROCAL_PI;
  }

  void main() {
    int joint = int(hairDye.a * 255. + .5);
    mat4 mv = furJoints[joint];
    float mask = hairFlow.w * 2.;
    // 隐身的衣物和无毛肉垫不产生片元。
    if (mv[3].w < .5 || mask < .055) {
      gl_Position = vec4(2., 2., 2., 1.);
      return;
    }

    mat3 basis = mat3(mv);
    vec3 scale2 = vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    vec3 n = normalize(basis * (hairN.xyz / max(vec3(.000001),scale2)));
    if (n.z < -.54) {
      gl_Position = vec4(2., 2., 2., 1.);
      return;
    }
    vec3 dir = basis * hairFlow.xyz;
    dir = normalize(dir - n * dot(dir, n) + vec3(.000001));
    vec3 side = cross(dir, n);

    float t = position.y;
    float trim = step(.8, hairN.w);
    float ear = step(.35, hairN.w) - trim;
    float inside = ear * (1.-smoothstep(.6,.84,mask));
    float earBase = max(-hairN.w,0.);
    float fluff = mix(coat.y, .69, trim);
    float loose = pow(hairSeed.x, 24.);
    float scale = sqrt(scale2.x);
    float lengthWorld = mix(coat.x, .016, trim) * scale * mask
      * (.70 + hairSeed.x * .43 + loose * (.21 + fluff * .25));

    // 毛根相邻的细丝有共同的旋向。只有外段响应风，光照与颜色始终取自同一根部。
    float cluster = dot(hairRoot, vec3(57., 74., -37.)) + 2.13 * sin(dot(hairRoot,vec3(37.,-69.,24.)));
    float breeze = sin(frame.x * 1.68 + cluster * .21) * (.035 + .054 * fluff);
    float tuft = sin(cluster * 2.73 + sin(cluster) + hairSeed.w * .93);
    float wave = sin(cluster) * .235 + (hairSeed.y - .5) * (.29 + .415 * fluff + .2 * ear);
    float curl = (.026 + .068 * fluff + .029*ear) * (.48 + .75 * hairSeed.z);
    float lift = .11 + fluff * .27 + hairSeed.z * .158 + loose * .165;
    float phase = 6.28318 * hairSeed.w;
    float angle = phase + 6.28318 * t;
    float wiggle = (sin(angle) - sin(phase)) * curl;
    float turn = 6.28318 * cos(angle) * curl;
    vec3 flow = dir * (1. - .24 * lift) + side * wave;
    // 一簇内的梢端弯向同侧，落脚和转弯的惯性只传至毛尖。
    breeze += .133 * tuft + coat.z * (.53 + .29 * hairSeed.y);
    float curve = .405 + coat.w + .067 * tuft;
    vec3 delta = t * flow + side * (wiggle + breeze*t*t) + n * ((lift + curve * (1. - t)) * t - .037);
    vec4 mvPosition = mv * vec4(hairRoot, 1.);
    vec3 light = lightAt(n,mvPosition.xyz);
    mvPosition.xyz += delta * lengthWorld;

    vec2 field = flow.xy + side.xy * (turn + 2. * breeze*t) + n.xy * (lift + curve * (1. - 2. * t));
    vec2 across = normalize(vec2(-field.y,field.x) + vec2(.000001));
    float edge = pow(max(0.,1. - abs(n.z)), 1.64);
    float diameter = clamp(scale * .00063 / frame.y, .59, 1.29);
    float radius = (diameter * (1.19 - .81 * t) + .28) * (1. + edge * 1.48);
    mvPosition.xy += across * position.x * radius * frame.y;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>

    float contour = edge * (1. - .77*earBase);
    vec3 base = hairDye.rgb * hairDye.rgb;
    base = mix(base, vec3(1.,.759,.524), inside * (.25 + .48 * hairSeed.z));
    float bright = smoothstep(.05,.51,dot(base,vec3(.266,.668,.066)));
    float shadow = .65 + .12 * t + .53 * hairSeed.z + .056 * tuft;
    float sheen = (.061 + hairSeed.w * .128 + contour * (.68 + n.y * .102)) * (.38 + .62 * t) * (.28 + .72*bright);
    sheen += inside*.185;
    vec3 color = (base * shadow + vec3(1.,.892,.756) * sheen) * light;

    // 按根部序号淡入，避免推拉镜头时整片绒毛闪烁或突变。
    float birth = clamp((frame.z - float(gl_InstanceID)) / (frame.z * .18 + 1.), 0., 1.);
    float alpha = birth * frame.w * (.47 + .27 * contour) * smoothstep(.11,.48,mask) * smoothstep(-.52,-.06,n.z);
    // 投影不足几像素时向柔和的底绒过渡，防止俯视的脸颊和下巴闪白点。
    float span = length(flow.xy + n.xy * lift) * lengthWorld / frame.y;
    alpha *= mix(.16 + .47 * edge,1.,smoothstep(1.3,6.,span));
    alpha *= (1. - .54 * t * t) * (.77 + .23 * hairSeed.w) * (1. - .22 * loose);
    vStrand = vec4(color, alpha);
    vStroke = vec3(position.xy,edge);
  }
`

const fragmentShader = `
  varying vec4 vStrand;
  varying vec3 vStroke;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    // 同一根逆光细丝留一个亮芯和柔和透光的边缘，不额外绘制透明外壳。
    float distanceToAxis = abs(vStroke.x);
    float coverage = 1. - smoothstep(.02, .98, distanceToAxis * (1. + 1.4*vStroke.z));
    coverage += (1. - coverage) * .35 * vStroke.z * (1. - smoothstep(.1,1.,distanceToAxis));
    coverage *= 1. - smoothstep(.68, 1., vStroke.y);
    gl_FragColor = vec4(vStrand.rgb, vStrand.a * coverage);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`

export function strandMaterial(coat, frame, joints) {
  return new T.ShaderMaterial({
    uniforms: {
      ...T.UniformsUtils.merge([T.UniformsLib.lights, T.UniformsLib.fog]),
      coat,
      frame: { value: frame },
      furJoints: { value: joints },
    },
    defines: { JOINTS: maxJoints },
    vertexShader,
    fragmentShader,
    lights: true,
    fog: true,
    side: T.DoubleSide,
    transparent: true,
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.OneFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor,
    forceSinglePass: true,
    depthWrite: false,
  })
}
