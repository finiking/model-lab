import { T } from './model'
// Contact shading is reconstructed from the resolved depth buffer. Far silhouettes
// and transparent paper retain their original colour and coverage.
export function contactShading(renderer: T.WebGLRenderer) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.UnsignedByteType,
    samples: 4,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: true,
  })
  target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  const stage = new T.Scene(),
    screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    picture: { value: target.texture },
    depthMap: { value: target.depthTexture },
    projectionInverse: { value: new T.Matrix4() },
    texel: { value: new T.Vector2(1, 1) },
    pixelRadius: { value: 18 },
    strength: { value: 0.86 },
    gain: { value: 1 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 uvp;void main(){uvp=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D picture,depthMap;uniform mat4 projectionInverse;uniform vec2 texel;uniform float pixelRadius,strength,gain;varying vec2 uvp;
 vec3 unproject(vec2 at,float d){vec4 p=projectionInverse*vec4(at*2.-1.,d*2.-1.,1.);return p.xyz/max(1e-5,p.w);}
 void main(){vec4 beauty=texture2D(picture,uvp);float d=texture2D(depthMap,uvp).x;vec3 pt=unproject(uvp,d);vec3 crossN=cross(dFdx(pt),dFdy(pt));vec3 n=crossN/max(1e-5,length(crossN));float ao=0.;
 if(d<.99998&&beauty.a>.9){for(int i=0;i<20;i++){float j=float(i)+.5;float rad=sqrt(j*.05);float a=j*2.399963;vec2 uv=clamp(uvp+vec2(cos(a),sin(a))*texel*pixelRadius*rad,vec2(0.),vec2(1.));float sd=texture2D(depthMap,uv).x;vec3 delta=unproject(uv,sd)-pt;float dist=max(.0001,length(delta));ao+=max(0.,dot(n,delta/dist)-.09)*(1.-smoothstep(.04,1.05,dist));}ao=clamp(ao*.17,0.,.65);}
 vec3 col=beauty.rgb/max(beauty.a,.0001);col*=1.-strength*ao;gl_FragColor=vec4(col*gain,beauty.a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb*=beauty.a;
 }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  quad.frustumCulled = false
  stage.add(quad)
  return {
    resize() {
      const size = renderer.getDrawingBufferSize(new T.Vector2())
      target.setSize(size.x, size.y)
      uniforms.texel.value.set(1 / size.x, 1 / size.y)
    },
    render(scene: T.Scene, cam: T.Camera, span: number) {
      uniforms.projectionInverse.value.copy(cam.projectionMatrixInverse)
      uniforms.pixelRadius.value = (0.79 * target.height) / Math.max(1, span)
      renderer.setRenderTarget(target)
      renderer.render(scene, cam)
      renderer.setRenderTarget(null)
      renderer.render(stage, screen)
    },
  }
}
