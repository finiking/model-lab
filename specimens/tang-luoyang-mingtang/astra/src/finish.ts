import * as T from 'three'

// Linear HDR highlight pyramid. Downsample before filtering to retain thin glints.
export function opticalFinish(renderer:T.WebGLRenderer) {
  const view=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const vertexShader='varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }'
  const full=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4})
  const levels=Array.from({length:5},()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}))
  const down=new T.ShaderMaterial({
    uniforms:{source:{value:full.texture},stepSize:{value:new T.Vector2()},cut:{value:true}},
    vertexShader,fragmentShader:`
      varying vec2 v;
      uniform sampler2D source;
      uniform vec2 stepSize;
      uniform bool cut;
      vec3 sampleAt(vec2 s){return texture2D(source,v+s*stepSize).rgb;}
      void main(){
        vec3 c=sampleAt(vec2(0.))*.25;
        c+=(sampleAt(vec2(-1.,-1.))+sampleAt(vec2(1.,-1.))+sampleAt(vec2(-1.,1.))+sampleAt(vec2(1.,1.)))*.125;
        c+=(sampleAt(vec2(-2.,0.))+sampleAt(vec2(2.,0.))+sampleAt(vec2(0.,2.))+sampleAt(vec2(0.,-2.)))*.0625;
        if(cut){
          float s=max(c.r,max(c.g,c.b));
          c*=smoothstep(.46,1.76,s)*.88;
        }
        gl_FragColor=vec4(c,1.);
      }
    `,depthTest:false,depthWrite:false
  })
  const grade=new T.ShaderMaterial({
    uniforms:{frame:{value:full.texture},pyramid:{value:levels.map(l=>l.texture)},bloom:{value:.55}},
    vertexShader,fragmentShader:`
      uniform sampler2D frame,pyramid[5];
      uniform float bloom;
      varying vec2 v;
      vec3 blurAt(sampler2D source){
        vec2 stepSize=1./vec2(textureSize(source,0))*.73;
        vec2 k=stepSize*vec2(1.,-1.);
        return (texture2D(source,v-stepSize).rgb+texture2D(source,v+stepSize).rgb+texture2D(source,v-k).rgb+texture2D(source,v+k).rgb)*.25;
      }
      void main(){
        vec3 c=texture2D(frame,v).rgb;
        vec3 glow=blurAt(pyramid[0])*.22+blurAt(pyramid[1])*.22+blurAt(pyramid[2])*.23+blurAt(pyramid[3])*.23+blurAt(pyramid[4])*.28;
        c+=glow*bloom*vec3(1.09,.9,.74);
        c*=1.04-.38*dot(v-.5,v-.5);
        c=mix(vec3(dot(c,vec3(.24,.67,.09))),c,1.087);
        gl_FragColor=vec4(max(c,vec3(0.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb=.99*gl_FragColor.rgb+vec3(.006,.005,.014);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor.rgb+=(grain-.5)*.011;
      }
    `,depthTest:false,depthWrite:false
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),down)
  quad.frustumCulled=false
  return {
    resize(w:number,h:number){
      full.setSize(w,h)
      for(const l of levels){w=Math.ceil(w/2);h=Math.ceil(h/2);l.setSize(w,h)}
    },
    draw(scene:T.Scene,camera:T.Camera,mood:number){
      renderer.setRenderTarget(full)
      renderer.render(scene,camera)
      let src=full
      quad.material=down
      for(const l of levels){
        down.uniforms.source.value=src.texture
        down.uniforms.stepSize.value.set(.86/src.width,.86/src.height)
        down.uniforms.cut.value=src===full
        renderer.setRenderTarget(l)
        renderer.render(quad,view);src=l
      }
      quad.material=grade
      grade.uniforms.bloom.value=[.259,.235,.082][mood]
      renderer.setRenderTarget(null)
      renderer.render(quad,view)
    }
  }
}
