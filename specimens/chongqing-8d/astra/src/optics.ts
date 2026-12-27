import * as T from 'three'
// One multisampled beauty pass and a half-float, quarter-size separable highlight blur.
export function optics(renderer: T.WebGLRenderer) {
  const target = (samples = 0) =>
    new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      samples,
      depthBuffer: samples > 0,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
    })
  const beauty = target(4),
    bright = target(),
    blur = target(),
    cam = new T.Camera(),
    scene = new T.Scene()
  beauty.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const vert = 'varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
  const extract = new T.ShaderMaterial({
    uniforms: { tex: { value: beauty.texture } },
    vertexShader: vert,
    fragmentShader:
      'varying vec2 uv0;uniform sampler2D tex;void main(){vec3 c=texture2D(tex,uv0).rgb;float l=dot(c,vec3(.2126,.7152,.0722));gl_FragColor=vec4(c*smoothstep(.94,1.48,l),1.);}',
    depthWrite: false,
    depthTest: false,
  })
  const blurM = new T.ShaderMaterial({
    uniforms: { tex: { value: bright.texture }, dir: { value: new T.Vector2() } },
    vertexShader: vert,
    fragmentShader:
      'varying vec2 uv0;uniform sampler2D tex;uniform vec2 dir;void main(){vec3 a=texture2D(tex,uv0).rgb*.227027; a+=(texture2D(tex,uv0+dir*1.384615).rgb+texture2D(tex,uv0-dir*1.384615).rgb)*.316216;a+=(texture2D(tex,uv0+dir*3.230769).rgb+texture2D(tex,uv0-dir*3.230769).rgb)*.070270;gl_FragColor=vec4(a,1.);}',
    depthWrite: false,
    depthTest: false,
  })
  const final = new T.ShaderMaterial({
    uniforms: {
      depthMap: { value: beauty.depthTexture },
      pixel: { value: new T.Vector2() },
      beauty: { value: beauty.texture },
      bloom: { value: bright.texture },
      gain: { value: 0.18 },
    },
    vertexShader: vert,
    fragmentShader: `varying vec2 uv0;uniform sampler2D beauty,bloom,depthMap;uniform vec2 pixel;uniform float gain;
 void main(){float dep=.65*230./max(230.-texture2D(depthMap,uv0).r*229.35,.65);
 vec2 slope=clamp(vec2(dFdx(dep),dFdy(dep)),vec2(-.14),vec2(.14));float oc=0.;
 for(int i=0;i<12;i++){float fi=float(i);float a=fi*2.39996;vec2 off=vec2(cos(a),sin(a))*(2.5+fi*.84);
 float za=texture2D(depthMap,clamp(uv0+off*pixel,vec2(.001),vec2(.999))).r;
 float delta=dep+dot(slope,off)-.65*230./max(230.-za*229.35,.65);oc+=smoothstep(.025,.24,delta)*(1.-smoothstep(.7,2.3,delta));}
 vec3 color=texture2D(beauty,uv0).rgb*(1.-oc*.069);gl_FragColor=vec4(color+texture2D(bloom,uv0).rgb*gain,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    depthWrite: false,
    depthTest: false,
  })
  const face = new T.Mesh(geom, extract)
  face.frustumCulled = false
  scene.add(face)
  let ww = 1,
    hh = 1
  return {
    resize(w: number, h: number) {
      beauty.setSize(w, h)
      final.uniforms.pixel.value.set(1 / Math.max(1, w), 1 / Math.max(1, h))
      ww = Math.max(1, Math.ceil(w / 4))
      hh = Math.max(1, Math.ceil(h / 4))
      bright.setSize(ww, hh)
      blur.setSize(ww, hh)
    },
    render(s: T.Scene, c: T.Camera, gain: number) {
      renderer.setRenderTarget(beauty)
      renderer.render(s, c)
      face.material = extract
      renderer.setRenderTarget(bright)
      renderer.render(scene, cam)
      face.material = blurM
      blurM.uniforms.tex.value = bright.texture
      blurM.uniforms.dir.value.set(1 / ww, 0)
      renderer.setRenderTarget(blur)
      renderer.render(scene, cam)
      blurM.uniforms.tex.value = blur.texture
      blurM.uniforms.dir.value.set(0, 1 / hh)
      renderer.setRenderTarget(bright)
      renderer.render(scene, cam)
      face.material = final
      final.uniforms.gain.value = gain
      renderer.setRenderTarget(null)
      renderer.render(scene, cam)
    },
  }
}
