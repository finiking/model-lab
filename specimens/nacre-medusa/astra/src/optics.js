import * as T from 'three';
// A single linear-depth gather drives a small, edge-aware circle of confusion
// and near-field screen-space occlusion. The transparent bell writes scene depth.
const frag = `uniform sampler2D image,depthMap;uniform vec2 pixel;uniform float nearZ,farZ,focus,ao,dof;varying vec2 uv0;
float depthAt(vec2 uv){float d=texture2D(depthMap,uv).x;return nearZ*farZ/(farZ-d*(farZ-nearZ));}
void main(){float z=depthAt(uv0);vec3 col=texture2D(image,uv0).rgb;float weight=1.,occ=0.;
 float coc=clamp((abs(z-focus)-.24)*1.45,0.,2.35)*dof;
 if(ao+dof>0.) for(int i=0;i<8;i++){float a=float(i)*2.39996;vec2 v=vec2(cos(a),sin(a));vec2 sampleUV=uv0+pixel*v*coc;float dz=depthAt(sampleUV);float w=.85/(1.+6.*max(0.,z-dz));col+=texture2D(image,sampleUV).rgb*w;weight+=w;
 float diff=z-depthAt(uv0+pixel*v*(2.5+float(i)*.65));occ+=smoothstep(.009,.055,diff)*(1.-smoothstep(.16,.46,diff));}
 gl_FragColor=vec4(col/weight*(1.-ao*occ*.055),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export class Optics {
  constructor(renderer, camera) {
    this.r = renderer;
    this.camera = camera;
    this.rt = new T.WebGLRenderTarget(1, 1, {
      type: renderer.extensions.has('EXT_color_buffer_float')
        ? T.HalfFloatType
        : T.UnsignedByteType,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      depthBuffer: true,
      samples: 2,
    });
    this.rt.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
    this.scene = new T.Scene();
    this.ortho = new T.Camera();
    this.mat = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        image: { value: this.rt.texture },
        depthMap: { value: this.rt.depthTexture },
        pixel: { value: new T.Vector2() },
        nearZ: { value: camera.near },
        farZ: { value: camera.far },
        focus: { value: 6 },
        ao: { value: 1 },
        dof: { value: 1 },
      },
      vertexShader: 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: frag,
    });
    const plane = new T.Mesh(new T.PlaneGeometry(2, 2), this.mat);
    plane.frustumCulled = false;
    this.scene.add(plane);
  }
  resize() {
    const v = this.r.getDrawingBufferSize(new T.Vector2());
    this.rt.setSize(v.x, v.y);
    this.mat.uniforms.pixel.value.set(1 / v.x, 1 / v.y);
  }
  render(scene, focus, state) {
    const r = this.r;
    this.mat.uniforms.focus.value = focus;
    this.mat.uniforms.ao.value = Number(state.ao);
    this.mat.uniforms.dof.value = Number(state.dof);
    r.setRenderTarget(this.rt);
    r.render(scene, this.camera);
    r.setRenderTarget(null);
    r.render(this.scene, this.ortho);
  }
}
