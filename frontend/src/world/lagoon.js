// 颜色按屏幕 sRGB 调色。海水、岸边和零散礁石共享同一张循环的纹理与时钟。
export const lagoon = `
uniform sampler2D surfaceMap;
uniform float time, night, cloud, wind, snow, mist, home;
uniform vec2 solar;
varying vec2 world;

float coastline(vec2 xz) {
  vec2 p = xz / vec2(5.32,4.24);
  float a = atan(p.y,p.x);
  float r = 1. + .053*sin(3.*a+.4) + .038*sin(5.*a-1.) + .019*cos(a*9.);
  return (length(p)-r)*4.5;
}

void main() {
  float t = time*.24;
  vec2 uv = world*.14;
  vec4 large = texture2D(surfaceMap,uv*.51+vec2(t*.027,0.));
  vec2 flow = (large.rb-.5)*.12;
  vec4 wave = texture2D(surfaceMap,uv*vec2(.54,1.76)+flow+vec2(t*.064,-t*.047));
  vec4 satin = texture2D(surfaceMap,uv*vec2(.95,3.35)+vec2(-t*.071,t*.09)+flow*.56);
  vec2 garden = world - vec2(-4.72,-3.12);
  garden = mat2(.9838,-.179,.179,.9838)*garden;
  float d = min(coastline(world), (length(garden/vec2(1.43,1.17))-1.06)*1.29);
  d = mix(9.,d,home);
  float swell = wave.r*.65 + satin.r*.35;
  float pattern = .5*(wave.b + satin.b);
  float depth = smoothstep(-.1,3.8,d+.61*(large.r-.5)+.38*(wave.r-.5));
  float sky = smoothstep(-12.,13.,world.y + large.r*1.8);
  vec3 deep = mix(vec3(.43,.843,.927),vec3(.037,.478,.8),sky);
  deep += (large.r-.5)*vec3(.13,.16,.13);
  vec3 near = mix(vec3(.70,.971,.829), vec3(.153,.858,.798), smoothstep(-.28,1.16,d));
  vec3 color = mix(near, deep, depth);
  // 水底折射网有两层不同速度的细胞边界。水越深，投在海床上的纹路越淡。
  vec2 causticUV = uv * .71 + (.065*wave.rr + .031*satin.rb) + flow*.59;
  vec4 ice = texture2D(surfaceMap,causticUV+vec2(.016*t,.018*t));
  vec4 lace = texture2D(surfaceMap,causticUV*1.28+vec2(.037*t,-.011*t));
  float lines = 1. - smoothstep(.012,.115, min(ice.g,lace.g));
  color += (lines-.24) * (.014 + .093*(1.-depth)) * (.48+.73*wave.r) * (1.-.65*cloud);
  color += (swell-.5)*.081 + (pattern-.5)*(.069+.094*wind);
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
  color = mix(color,vec3(.98,1.,.973),clamp(foam,0.,1.)*(.79-.27*cloud));
  float lowSun=(solar.x+solar.y)*(1.-.9*cloud);
  vec3 horizon=mix(vec3(1.,.84,.62),vec3(.99,.512,.367),solar.y);
  vec3 skyLight=mix(horizon,mix(vec3(.31,.66,.84),vec3(.34,.34,.68),solar.y),sky);
  color=mix(color,skyLight+vec3(.09,.09,.045)*swell,lowSun*(.28+.64*depth));
  vec3 dusk = color*vec3(.14,.32,.54) + vec3(.025,.038,.121);
  dusk += (1.-depth)*vec3(.005,.046,.062);
  color = mix(color,dusk,night);

  // 独立的水平短高光随波峰移动。月光和灯塔的碎金倒影在夜晚才显现。
  float ripple = satin.b*.47 + wave.b*.23 + satin.r*.30;
  float gleam = smoothstep(.694,.823,ripple);
  float ray = world.x + 1.57 - .26*world.y + (large.r-.5)*2.4;
  float light = exp(-.23*ray*ray)*(.21+.79*depth);
  float moon = smoothstep(.48,.77,ripple)*light;
  color += (1.-cloud) * (gleam * vec3(.32,.29,.23) * (1.-night*.62) +
    moon * mix(vec3(.4,.32,.23),vec3(.37,.45,.53),night));
  float reflection=world.x+4.7-9.1*solar.x+1.6*(satin.r-.5)+.16*world.y;
  color+=lowSun*exp(-.37*reflection*reflection)*(.09+.82*smoothstep(.41,.66,ripple))*vec3(1.,.65,.24);
  float amber = exp(-1.87*pow(abs(world.x+3.23+wave.r*.4),2.)-.18*pow(abs(world.y+4.1),2.));
  color += night*home*vec3(.89,.58,.24)*amber*smoothstep(.41,.79,ripple);
  vec3 fog = mix(vec3(.77,.89,.94),vec3(.31,.45,.55),night);
  float veil = .34+smoothstep(3.,10.,length(world))*.43+large.b*.19;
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
