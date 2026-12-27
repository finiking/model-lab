import * as T from 'three'

// The first exposure records the movement and its depth. A second records the
// crystal's curved surface, allowing the final pass to refract only what is behind it.
export function createOptics(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera){
  const movement=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4})
  movement.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  const sapphire=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
  const bloom=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const vertexShader='varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const blur=new T.ShaderMaterial({
    uniforms:{source:{value:movement.texture},pixel:{value:new T.Vector2()}},vertexShader,
    fragmentShader:`uniform sampler2D source;uniform vec2 pixel;varying vec2 st;
    void main(){vec3 light=vec3(0.);for(int i=-5;i<=5;i++){float k=float(i);
    vec3 s=texture2D(source,st+vec2(pixel.x*k*1.7,0.)).rgb;
    float green=smoothstep(.15,.7,s.g-s.r);
    light+=s*green*exp(-.5*k*k/5.)*.182;}gl_FragColor=vec4(light,1.);}`
  })
  const composite=new T.ShaderMaterial({
    transparent:true,premultipliedAlpha:true,depthTest:false,depthWrite:false,
    uniforms:{source:{value:movement.texture},depthMap:{value:movement.depthTexture},glassMap:{value:sapphire.texture},bloomMap:{value:bloom.texture},pixel:{value:new T.Vector2()},night:{value:0}},
    vertexShader,fragmentShader:`
    uniform sampler2D source,glassMap,depthMap,bloomMap;uniform vec2 pixel;uniform float night;varying vec2 st;
    float distAt(vec2 p){float z=texture2D(depthMap,p).r;return 12.5/(125.-124.9*z);}
    float occlusion(vec2 uv){float d=distAt(uv),shade=0.;
      for(int i=0;i<12;i++){float k=float(i),a=2.39996*k;
        vec2 offset=vec2(cos(a),sin(a))*pixel*(3.+k*1.1);
        float diff=d-distAt(uv+offset);
        shade+=smoothstep(.025,.10,diff)*(1.-smoothstep(.38,.87,diff));}
      return 1.-shade*.055;}
    void main(){vec4 base=texture2D(source,st);vec4 crystal=texture2D(glassMap,st);
      if(crystal.a>.01&&crystal.b<=distAt(st)+.008){
        vec2 normal=crystal.rg*2.-1.;
        float f=pow(clamp(length(normal),0.,1.),4.);
        vec2 bent=normal*.003*(.55+f);
        vec4 refracted=texture2D(source,clamp(st+bent,vec2(0.),vec2(1.)));
        vec3 sheen=mix(vec3(.53,.69,.80),vec3(.17,.53,.49),night);
        float strip=smoothstep(.22,.50,normal.x)*smoothstep(-.15,.44,normal.y);
        float reflection=(.006+.135*f+.052*strip)*(1.-.58*night);
        base=mix(base,refracted,.76);
        base.rgb=mix(base.rgb,sheen,reflection);base.a=base.a+(1.-base.a)*reflection;
      }
      if(base.a>.5)base.rgb*=occlusion(st);
      vec3 halo=vec3(0.);
      if(night>.001){for(int i=-4;i<=4;i++){float k=float(i);halo+=texture2D(bloomMap,st+vec2(0.,pixel.y*k*2.3)).rgb*exp(-.5*k*k/3.)*.23;}
        base.rgb+=halo*.48*night;base.a=max(base.a,clamp(halo.g*night*.40,0.,.65));}
      if(base.a>.0001)base.rgb/=base.a;
      gl_FragColor=base;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <premultiplied_alpha_fragment>
    }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),composite);post.add(quad)
  return {
    resize(w:number,h:number){movement.setSize(w,h);sapphire.setSize(w,h);bloom.setSize(Math.max(1,Math.round(w/2)),Math.max(1,Math.round(h/2)))
      composite.uniforms.pixel.value.set(1/w,1/h);blur.uniforms.pixel.value.copy(composite.uniforms.pixel.value)},
    render(night:number){
      camera.layers.set(0);renderer.setRenderTarget(movement);renderer.render(scene,camera)
      camera.layers.set(1);renderer.setRenderTarget(sapphire);renderer.render(scene,camera);camera.layers.set(0)
      if(night>.001){quad.material=blur;renderer.setRenderTarget(bloom);renderer.render(post,ortho)}
      quad.material=composite;composite.uniforms.night.value=night
      renderer.setRenderTarget(null);renderer.render(post,ortho)
    },
    dispose(){movement.depthTexture?.dispose();movement.dispose();sapphire.dispose();bloom.dispose();quad.geometry.dispose();blur.dispose();composite.dispose()}
  }
}
