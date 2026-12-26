// 颜色按屏幕 sRGB 调色。海水、岸边和零散礁石共享同一张循环的纹理与时钟。
export const lagoon = `
uniform sampler2D surfaceMap;
uniform float time, night, cloud, wind, snow, mist, home;
uniform vec2 solar, beacon;
uniform vec4 gardenPose, crossings[BRIDGE_COUNT], shores[ISLAND_COUNT];
varying vec2 world;

float coastline(vec2 xz, vec4 island) {
  vec2 p = (xz - island.xy) / island.zw;
  if (abs(p.x) + abs(p.y) < .001) return -1.;
  float a = atan(p.y,p.x);
  float r = 1. + .053*sin(3.*a+.4) + .038*sin(5.*a-1.) + .019*cos(a*9.);
  return (length(p)-r)*min(island.z,island.w);
}

void main() {
  float t = time*.24;
  vec2 uv = world*.14;
  vec4 large = texture2D(surfaceMap,uv*.51+vec2(t*.027,0.));
  vec2 flow = (large.rb-.5)*.12;
  vec4 wave = texture2D(surfaceMap,uv*vec2(.54,1.76)+flow+vec2(t*.064,-t*.047));
  vec4 satin = texture2D(surfaceMap,uv*vec2(.95,3.35)+vec2(-t*.071,t*.09)+flow*.56);
  vec2 garden = world - gardenPose.xy;
  garden = mat2(gardenPose.z, gardenPose.w, -gardenPose.w, gardenPose.z)*garden;
  float d = (length(garden/vec2(1.43,1.17))-1.06)*1.29;
  for (int i=0; i<ISLAND_COUNT; ++i) {
    // 海岸与游戏地形采用同一条轮廓，远处水面无需计算每一座岛的三角函数。
    if (length(world-shores[i].xy) < max(shores[i].z,shores[i].w)+5.)
      d = min(d,coastline(world,shores[i]));
  }
  d = mix(9.,d,home);
  float swell = wave.r*.65 + satin.r*.35;
  float pattern = .5*(wave.b + satin.b);
  float depth = smoothstep(-.1,3.8,d+.76*(large.r-.5)+.49*(wave.r-.5));
  float sky = smoothstep(-12.,13.,world.y + large.r*1.8);
  vec3 deep = mix(vec3(.21,.797,.874),vec3(.014,.534,.713),sky);
  deep += (large.r-.5)*vec3(.137,.181,.143);
  vec3 near = mix(vec3(.70,.971,.829), vec3(.153,.858,.798), smoothstep(-.28,1.16,d));
  vec3 color = mix(near, deep, depth);
  // 水底折射网有两层不同速度的细胞边界。水越深，投在海床上的纹路越淡。
  vec2 causticUV = uv * .71 + (.065*wave.rr + .031*satin.rb) + flow*.59;
  vec4 ice = texture2D(surfaceMap,causticUV+vec2(.016*t,.018*t));
  vec4 lace = texture2D(surfaceMap,causticUV*1.28+vec2(.037*t,-.011*t));
  float lines = 1. - smoothstep(.012,.115, min(ice.g,lace.g));
  color += (lines-.24) * (.021 + .109*(1.-depth)) * (.48+.73*wave.r) * (1.-.65*cloud);
  color += (swell-.5)*.081 + (pattern-.5)*(.099+.094*wind);
  color = mix(color, vec3(.20,.425,.623)+(color-.54)*.54, cloud*.95);
  color = mix(color, vec3(.52,.75,.86)+(color-.57)*.71, snow*.75);

  // 断续的潮头与退去的泡沫，随海风增宽，避免一圈固定的白边。
  float edge = d + (wave.r-.5)*.13 + (ice.b-.5)*.083;
  float pulse = sin(time*1.12+world.x*1.58+world.y*.93+wave.r*2.3);
  float rim = edge - .105 - (.065+.061*wind)*pulse;
  float aa = min(.075,fwidth(edge)*.5);
  float foam = (1.-smoothstep(.013,.06+aa,abs(rim))) * (.67+.28*satin.r);
  foam += (1.-smoothstep(-.02,.17+aa,rim)) * (.30+.62*lines);
  float laceWave = abs(fract((edge+.38*wave.r)*1.47+time*.184)-.5);
  foam += (1.-smoothstep(.018,.082+aa,laceWave)) * smoothstep(.43,.76,wave.b)
         * (1.-smoothstep(.44,1.23,edge));
  color = mix(color,vec3(.98,1.,.973),clamp(foam,0.,1.)*(.85-.27*cloud));
  float lowSun=(solar.x+solar.y)*(1.-.9*cloud);
  vec3 horizon=mix(vec3(1.,.84,.62),vec3(.99,.512,.367),solar.y);
  vec3 skyLight=mix(horizon,mix(vec3(.31,.66,.84),vec3(.34,.34,.68),solar.y),sky);
  color=mix(color,skyLight+vec3(.09,.09,.045)*swell,lowSun*(.28+.64*depth));
  vec3 dusk = color*vec3(.14,.32,.54) + vec3(.025,.038,.121);
  dusk += (1.-depth)*vec3(.005,.046,.062);
  color = mix(color,dusk,night);

  // 独立的水平短高光随波峰移动。月光和灯塔的碎金倒影在夜晚才显现。
  float ripple = satin.b*.47 + wave.b*.23 + satin.r*.30;
  float crest = (ice.b-.5)*.093 + (lace.b-.5)*.074;
  float gleam = smoothstep(.621,.807,ripple + crest) * (.62+.59*large.b);
  float ray = world.x + 1.57 - .26*world.y + (large.r-.5)*2.4;
  float light = exp(-.23*ray*ray)*(.21+.79*depth);
  float moon = smoothstep(.48,.77,ripple)*light;
  color += (1.-cloud) * (gleam * vec3(.54,.49,.42) * (1.-night*.62) +
    moon * mix(vec3(.4,.32,.23),vec3(.37,.45,.53),night));
  float reflection=world.x+4.7-9.1*solar.x+1.6*(satin.r-.5)+.16*world.y;
  color+=lowSun*exp(-.37*reflection*reflection)*(.09+.82*smoothstep(.41,.66,ripple))*vec3(1.,.65,.24);
  // 桥影与灯笼在浅水中的倒影。水底的真实几何另以深度层渲染。
  for (int i=0; i<BRIDGE_COUNT; ++i) {
    vec2 a = crossings[i].xy;
    vec2 diff = crossings[i].zw - a;
    vec2 drift = (wave.rb-.5)*vec2(.085,.185);
    vec2 rel = world - a + drift;
    float u = clamp(dot(rel,diff)/max(.01,dot(diff,diff)),0.,1.);
    float shade = length(rel-vec2(.11,-.16)-u*diff);
    color *= 1.-home*.20*(1.-smoothstep(.3,.95,shade));
    float glow = length(rel-vec2(0.,.78)-u*diff);
    float lightBand = abs(fract(u*3.+.5)-.5);
    color += home*night*vec3(.89,.51,.21)*exp(-glow*glow*1.12-lightBand*lightBand*17.)
      *smoothstep(.41,.79,ripple);
  }
  vec2 shore = beacon * (1. / max(.01,length(beacon/(shores[0].zw+vec2(.22)))));
  vec2 delta = world - shore + vec2((wave.r-.5)*.4,0.);
  float amber = exp(-1.87*delta.x*delta.x - .18*delta.y*delta.y);
  color += night*home*vec3(.89,.58,.24)*amber*smoothstep(.41,.79,ripple);
  vec3 fog = mix(vec3(.77,.89,.94),vec3(.31,.45,.55),night);
  float veil = .34+smoothstep(.92,8.,d)*.43+large.b*.19;
  gl_FragColor = sRGBTransferEOTF(vec4(mix(color,fog,mist*veil),1.));
  #include <colorspace_fragment>
}`

export const wakes = `
uniform float time, night, cloud;
uniform sampler2D surfaceMap;
varying vec2 vPlane;
varying vec2 vWorld;
void main() {
  vec4 ripples = texture2D(surfaceMap,vWorld*.55+vec2(.042,-.023)*time);
  float r = length(vPlane)*1.8 + .12*(ripples.b-.5);
  float ring = abs(r-.97-.07*sin(time*1.6+ripples.r*4.2));
  float signal = 1.-smoothstep(.018,.062+fwidth(r),ring);
  float inner = 1.-smoothstep(.35,1.33,r);
  float foam = signal * (.36+smoothstep(.33,.75,ripples.r)*.64);
  float opacity = .18*inner + .62*foam;
  vec3 tone = mix(vec3(.012,.21,.31),vec3(.9,1.,.94),smoothstep(.05,.47,foam));
  gl_FragColor = sRGBTransferEOTF(vec4(tone * mix(vec3(1.),vec3(.25,.52,.78),night),opacity*(1.-.32*cloud)));
  #include <colorspace_fragment>
}`
