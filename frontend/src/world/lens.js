import * as T from 'three'

// 微缩摄影只在近景启用。读取同一帧真实深度，保留焦平面内的眼睛、毛发和文字细节。
// 普通视角或降档时直接渲染，长时间不用会释放离屏颜色和深度缓冲。
export function createLens(renderer) {
  const size = new T.Vector2()
  const uniforms = {
    picture: { value: null },
    depths: { value: null },
    aperture: { value: 0 },
    focus: { value: 0 },
    cameraRange: { value: 1 },
    perspectiveNear: { value: 0 },
    stepSize: { value: new T.Vector2() },
    maxRadius: { value: 0 },
    plane: { value: 0 },
  }
  const scene = new T.Scene()
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
      fragmentShader: `
      varying vec2 coord;
      uniform sampler2D picture, depths;
      uniform float aperture, focus, cameraRange, maxRadius, plane, perspectiveNear;
      uniform vec2 stepSize;

      float depthAt(vec2 uv){
        float z=texture2D(depths,uv).r;
        if(perspectiveNear<=0.)return z*cameraRange;
        return (perspectiveNear*z*cameraRange)/(perspectiveNear+(1.-z)*cameraRange);
      }

      void main(){
        float d=depthAt(coord);
        float center=depthAt(vec2(.5,.5));
        float target=mix(focus, center, .72*(1.-smoothstep(.45, 2.4, abs(center-focus))));
        float defocus=abs(d-target);
        float blur=aperture*smoothstep(plane, plane+.97,defocus);
        // 半透明毛丝不写深度，颜色目标的 alpha 记录未被毛丝覆盖的比例。
        vec4 surface=texture2D(picture,coord);
        vec3 sharp=surface.rgb;
        vec3 color=sharp;
        float shade=0.;
        if(blur > .017){
          vec2 radius=stepSize*max(1.,maxRadius*blur);
          vec3 sum=sharp;
          float total=1.;
          // 黄金角采样。背景像素不跨越清晰的前景边缘取色，避免耳朵和毛发出现光晕。
          vec2 v=vec2(.28,0.);
          const mat2 spin=mat2(-.737368,.675490,-.675490,-.737368);
          for(int i=0;i<14;i++){
            vec2 uv=coord+radius*v*sqrt(float(i)+1.);
            float sampleDepth=depthAt(uv);
            float accept=1.-smoothstep(.35,1.31,d-sampleDepth);
            vec4 sampleColor=texture2D(picture,uv);
            vec3 p=sampleColor.rgb;
            float weight=accept*sampleColor.a*(1.+2.25*smoothstep(.79,.98,dot(p,vec3(.27,.61,.12))));
            sum+=p*weight;
            total+=weight;
            v=spin*v;
          }
          color=mix(sharp,sum/total,min(1.,blur*3.4)*smoothstep(.57,1.,surface.a));
        }else{
          // 嵌角接触暗部只在焦点附近需要。配对采样抵消倾斜地面上的深度梯度。
          vec2 delta=vec2(.924,.383)*stepSize*maxRadius*1.64;
          for(int i=0;i<4;++i){
            float a=d-depthAt(coord+delta);
            float b=d-depthAt(coord-delta);
            shade+=smoothstep(.015,.109,a+b)*(1.-smoothstep(.26,.66,abs(a)+abs(b)));
            vec2 rot=delta/stepSize;
            delta=vec2(rot.x-rot.y,rot.y+rot.x)*.633*stepSize;
          }
        }
        color*=1.-shade*.036*aperture;
        vec2 p=coord-.5;
        color*=1.-.23*dot(p,p)*aperture;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
    })
  )
  quad.frustumCulled = false
  scene.add(quad)
  let target = null,
    release
  function discard() {
    target?.dispose()
    target = null
    uniforms.picture.value = uniforms.depths.value = null
    release = null
  }
  function render(world, view, quality, blurScale = 1) {
    const camera = view.camera
    const span = Math.min(view.span, view.span / view.aspect)
    const amount =
      (1 - T.MathUtils.smoothstep(span, 1.89, 3.68)) * T.MathUtils.smoothstep(quality, 0.39, 0.88)
    if (amount < 0.014) {
      if (target && !release) release = setTimeout(discard, 7500)
      renderer.render(world, camera)
      return
    }
    clearTimeout(release)
    release = null
    renderer.getDrawingBufferSize(size)
    if (!target) {
      target = new T.WebGLRenderTarget(size.x, size.y, {
        colorSpace: T.SRGBColorSpace,
        samples: 2,
        depthTexture: new T.DepthTexture(size.x, size.y, T.UnsignedIntType),
      })
      uniforms.picture.value = target.texture
      uniforms.depths.value = target.depthTexture
    }
    target.setSize(size.x, size.y)
    uniforms.aperture.value = amount
    uniforms.perspectiveNear.value = camera.isPerspectiveCamera ? camera.near : 0
    uniforms.focus.value = view.distance - camera.near
    uniforms.cameraRange.value = camera.far - camera.near
    uniforms.stepSize.value.set(1 / size.x, 1 / size.y)
    uniforms.maxRadius.value = blurScale * Math.min(9, 0.009 * Math.min(size.x, size.y))
    uniforms.plane.value = T.MathUtils.clamp(span * 0.232, 0.343, 0.685)
    renderer.setRenderTarget(target)
    renderer.render(world, camera)
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
  }
  return {
    render,
    dispose() {
      clearTimeout(release)
      discard()
      quad.geometry.dispose()
      quad.material.dispose()
    },
  }
}
