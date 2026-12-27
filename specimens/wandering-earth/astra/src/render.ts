import * as T from 'three';
import { canvasTex } from './model';
import type { Weather } from './effects';
const fullVert = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.99999,1.0);}';
export function atmosphere(scene: T.Scene) {
  const uniform = { mood: { value: 0 }, ratio: { value: 1 }, clock: { value: 0 } };
  const bg = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: uniform,
      vertexShader: fullVert,
      fragmentShader: `
 varying vec2 vUv;uniform float mood;uniform float ratio;uniform float clock;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
 void main(){vec2 uv=vUv;float spot=exp(-2.15*length((uv-vec2(.53,.77))*vec2(1.82,.91)));
 vec3 low=vec3(.0015,.0035,.0067),hi=vec3(.016,.042,.081);
 if(mood>.5&&mood<1.5){low=vec3(.004,.011,.023);hi=vec3(.30,.49,.64);}
 if(mood>1.5){low=vec3(.009,.012,.020);hi=vec3(.092,.063,.094);}
 vec3 c=mix(low,hi,spot*spot);
 float veil=sin(uv.x*13.0+uv.y*7.0+sin(uv.y*8.1))*.5+.5;
 c+=vec3(.001,.004,.008)*veil*spot;
 if(mood>.5&&mood<1.5){
   float sun=length((uv-vec2(.656,.875))*vec2(ratio,1.));
   c+=vec3(.66,.75,.83)*(1.-smoothstep(.016,.019,sun))*.68+vec3(.07,.105,.14)*exp(-sun*13.);
 }vec2 px=uv*vec2(ratio,1.)*600.;vec2 cell=floor(px/6.);
 float star=step(.969,hash(cell))*max(0.,1.-length(fract(px/6.)-.5)*7.5);c+=vec3(.07,.105,.13)*star*(.4+.6*uv.y);
 c+=(hash(floor(gl_FragCoord.xy))-.5)*.0012;gl_FragColor=vec4(c,1.);}`,
    })
  );
  bg.renderOrder = -1000;
  bg.frustumCulled = false;
  scene.add(bg);
  const plane = new T.Mesh(
    new T.PlaneGeometry(170, 170),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 wp;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `
 varying vec3 wp;void main(){vec2 p=wp.xz;float fall=exp(-dot(p*vec2(.046,.068),p*vec2(.046,.068)));
 vec2 line=abs(fract(p/2.+.5)-.5)/max(fwidth(p/2.),vec2(.0001));float grid=1.-clamp(min(line.x,line.y),0.,1.);
 vec2 q=abs(fract(p/6.+.5)-.5);float tick=(1.-smoothstep(.003,.009,min(q.x,q.y)))*(1.-smoothstep(.016,.035,max(q.x,q.y)));
 gl_FragColor=vec4(mix(vec3(.016,.038,.054),vec3(.052,.10,.13),max(grid*.66,tick)),fall*(.23+.22*grid));}`,
    })
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = -0.19;
  scene.add(plane);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(52, 35),
    new T.ShadowMaterial({ color: '#02090f', opacity: 0.39, depthWrite: false })
  );
  shadow.receiveShadow = true;
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.18;
  scene.add(shadow);
  const tex = canvasTex(512, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#6d899e');
    g.addColorStop(0.35, '#aebdcb');
    g.addColorStop(0.49, '#e6e9dd');
    g.addColorStop(0.6, '#5c6871');
    g.addColorStop(1, '#38434b');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#e3d5bd';
    c.fillRect(92, 62, 57, 58);
    c.fillStyle = '#e3f2ff';
    c.fillRect(385, 23, 77, 67);
  });
  tex.mapping = T.EquirectangularReflectionMapping;
  scene.environment = tex;
  scene.environmentIntensity = 0.37;
  return (weather: Weather, aspect: number) => {
    uniform.mood.value = { thrust: 0, day: 1, festival: 2 }[weather];
    uniform.ratio.value = aspect;
  };
}
export class OpticalPass {
  private target: T.WebGLRenderTarget;
  private blurA: T.WebGLRenderTarget;
  private blurB: T.WebGLRenderTarget;
  private screen = new T.Scene();
  private camera = new T.Camera();
  private quad: T.Mesh;
  private bright: T.ShaderMaterial;
  private blur: T.ShaderMaterial;
  private combine: T.ShaderMaterial;
  constructor(private renderer: T.WebGLRenderer) {
    this.target = new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      depthBuffer: true,
      samples: 0,
    });
    this.target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
    this.blurA = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false });
    this.blurB = this.blurA.clone();
    this.bright = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: fullVert,
      uniforms: { src: { value: this.target.texture }, texel: { value: new T.Vector2() } },
      fragmentShader: `
   varying vec2 vUv;uniform sampler2D src;uniform vec2 texel;
   vec3 highlight(vec2 p){vec3 c=texture2D(src,p).rgb;float l=dot(c,vec3(.2126,.7152,.0722));float spread=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));return c*smoothstep(.98,1.45,l)*smoothstep(.13,.45,spread);}
   void main(){vec3 c=highlight(vUv-texel)+highlight(vUv+texel)+highlight(vUv+vec2(-texel.x,texel.y))+highlight(vUv+vec2(texel.x,-texel.y));gl_FragColor=vec4(c*.25,1.);}`,
    });
    this.blur = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: fullVert,
      uniforms: { src: { value: null }, stepUV: { value: new T.Vector2() } },
      fragmentShader: `
   varying vec2 vUv;uniform sampler2D src;uniform vec2 stepUV;void main(){vec3 c=texture2D(src,vUv).rgb*.227027;c+=(texture2D(src,vUv+stepUV*1.384615).rgb+texture2D(src,vUv-stepUV*1.384615).rgb)*.316216;c+=(texture2D(src,vUv+stepUV*3.230769).rgb+texture2D(src,vUv-stepUV*3.230769).rgb)*.070270;gl_FragColor=vec4(c,1.);}`,
    });
    this.combine = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: fullVert,
      uniforms: {
        src: { value: this.target.texture },
        bloom: { value: this.blurA.texture },
        amount: { value: 0.31 },
        depthMap: { value: this.target.depthTexture },
        viewSize: { value: new T.Vector2() },
        depthSpan: { value: 220 },
        pixel: { value: new T.Vector2() },
      },
      fragmentShader: `
   varying vec2 vUv;uniform sampler2D src;uniform sampler2D bloom;uniform float amount; uniform sampler2D depthMap;uniform vec2 viewSize;uniform float depthSpan;uniform vec2 pixel;
   vec3 viewPoint(vec2 uv){return vec3(uv*viewSize,-texture2D(depthMap,uv).x*depthSpan);}
   float contact(){
      vec3 p=viewPoint(vUv);if(p.z< -depthSpan*.995)return 1.;
      vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
      vec3 left=p-viewPoint(vUv-dx),right=viewPoint(vUv+dx)-p;
      vec3 below=p-viewPoint(vUv-dy),above=viewPoint(vUv+dy)-p;
      vec3 n=cross(abs(left.z)<abs(right.z)?left:right,abs(below.z)<abs(above.z)?below:above);
      n=n/max(length(n),1e-5);
      float occ=0.;float theta=6.2831853*fract(dot(mod(floor(gl_FragCoord.xy),4.),vec2(.75488,.56984)));
      for(int i=0;i<16;i++){
         float k=(float(i)+.65)/16.;float a=theta+float(i)*2.399963;
         vec2 delta=vec2(cos(a),sin(a))*(.045+.94*k*k)/max(viewSize,vec2(.0001));
         vec3 d=viewPoint(clamp(vUv+delta,pixel,1.-pixel))-p;
         float len=max(length(d),.0001);
         occ+=max(dot(n,d)/len-.07,0.)*(1.-smoothstep(.09,1.25,len));
      }
      return clamp(1.-occ*.192,.32,1.);
   }
   void main(){vec3 c=max(texture2D(src,vUv).rgb*contact()+texture2D(bloom,vUv).rgb*amount,vec3(0.));
   c=c*(1.+c*.13)/max(vec3(1.)+c*.75,vec3(.0001));gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
   }`,
    });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.combine);
    this.quad.frustumCulled = false;
    this.screen.add(this.quad);
  }
  resize(w: number, h: number) {
    this.target.setSize(w, h);
    this.blurA.setSize(Math.max(1, Math.ceil(w / 4)), Math.max(1, Math.ceil(h / 4)));
    this.blurB.setSize(this.blurA.width, this.blurA.height);
    this.bright.uniforms.texel.value.set(1 / w, 1 / h);
    this.combine.uniforms.pixel.value.set(1 / w, 1 / h);
  }
  render(scene: T.Scene, cam: T.OrthographicCamera, weather: Weather) {
    const r = this.renderer;
    r.setRenderTarget(this.target);
    r.render(scene, cam);
    this.quad.material = this.bright;
    r.setRenderTarget(this.blurA);
    r.render(this.screen, this.camera);
    this.quad.material = this.blur;
    this.blur.uniforms.src.value = this.blurA.texture;
    this.blur.uniforms.stepUV.value.set(1.4 / this.blurA.width, 0);
    r.setRenderTarget(this.blurB);
    r.render(this.screen, this.camera);
    this.blur.uniforms.src.value = this.blurB.texture;
    this.blur.uniforms.stepUV.value.set(0, 1.4 / this.blurA.height);
    r.setRenderTarget(this.blurA);
    r.render(this.screen, this.camera);
    this.combine.uniforms.viewSize.value.set(
      (cam.right - cam.left) / cam.zoom,
      (cam.top - cam.bottom) / cam.zoom
    );
    this.combine.uniforms.depthSpan.value = cam.far - cam.near;
    this.quad.material = this.combine;
    this.combine.uniforms.amount.value = weather === 'day' ? 0.14 : 0.36;
    r.setRenderTarget(null);
    r.render(this.screen, this.camera);
  }
}
