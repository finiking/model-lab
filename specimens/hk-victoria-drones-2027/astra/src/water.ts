import * as T from 'three'
import {fog,shared} from './geometry'
export function harbour(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
  const target=new T.WebGLRenderTarget(1280,720,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const mirror=new T.PerspectiveCamera(),matrix=new T.Matrix4()
  const sea=new T.Mesh(new T.PlaneGeometry(16000,10000,320,210),new T.ShaderMaterial({
    uniforms:{...shared,reflection:{value:target.texture},matrix:{value:matrix}},
    vertexShader:`varying vec3 world;uniform float t;void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      world.y+=.14*sin(t+world.x*.15+world.z*.22)+.084*cos(t*.93+world.z*.42+world.x*.067);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,fragmentShader:fog+`
    varying vec3 world;
    uniform mat4 matrix;
    uniform sampler2D reflection;
    vec3 sampleR(vec2 uv,float lod){
      float fade=smoothstep(0.,.025,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
      return textureLod(reflection,uv,lod).rgb*fade;
    }
    void main(){
      vec2 p=world.xz;
      vec3 ray=world-cameraPosition;
      float dist=length(ray),k=clamp(dist/1300.,0.,1.);
      vec2 swell=p*vec2(.047,.132)+vec2(.37,.68)*t;
      float a=noise(swell),b=noise(p*vec2(.167,.58)+a*1.4+vec2(.59,-.75)*t);
      float c=noise(p*vec2(.238,1.31)-vec2(.8,1.65)*t+a*3.);
      float d=noise(p*vec2(.38,2.07)+vec2(-.37,1.81)*t+1.3*b);
      float w=(a-.5)*.63+(b-.5)*.93+(c-.5)*.56+(d-.5)*.37;
      float slant=(noise(swell*.69+1.31*b)-.5);
      vec4 projected=matrix*vec4(world,1.);
      vec2 uv=projected.xy/max(.01,projected.w)*.5+.5;
      vec2 delta=vec2(.016*slant+.007*(c-.5),w*(.23-.165*k));
      vec2 st=uv+delta;
      vec3 ref=sampleR(st,.27+k*.47);
      ref+=sampleR(st+vec2(.002,.017*(b-.5)),1.52)*.46;
      ref+=sampleR(uv+delta*.55,2.77)*.37;
      ref+=sampleR(uv+vec2(delta.x,.073+w*.31),2.65)*.41;
      ref+=sampleR(uv+vec2(delta.x,.147+w*.37),2.43)*.48;
      vec3 body=vec3(.002,.009,.031)*(.69+a*.46);
      float sun=1.-step(.5,abs(mood-1.));
      body+=vec3(.034,.002,.075)*sun;
      float sparkle=smoothstep(.46,.68,w);
      float strength=(.036+.38*smoothstep(-.08,.44,w)+.163*k+sparkle*.32);
      vec3 col=ref*strength*vec3(.98,.82,1.08)+body;
      vec3 view=normalize(ray+1e-6);
      float md=abs(view.x+.46);
      col+=vec3(.18,.34,.65)*exp(-md*8.)*(sparkle*2.+smoothstep(.22,.53,w)*.47);
      col+=vec3(.054,.121,.22)*sparkle*(.8+.9*step(1.5,mood));
      // At grazing angles the rough surface gathers light from a vertical strip
      // of the mirror. Filter the high-altitude band separately from the quay.
      float front=smoothstep(-.05,.6,-view.z);
      float r=uv.y+.082+(.5-k)*.05;
      float u=uv.x+delta.x*.93;
      vec3 high=sampleR(vec2(u,r+.172+w*.277),1.76)
               +sampleR(vec2(u+.003,r+.236+w*.222),2.39)
               +.81*sampleR(vec2(u-.002,r+.201+w*.227),3.81);
      high=max(high-vec3(.014,.025,.044)-sun*vec3(.19,.051,.12),vec3(0.));
      col+=high*front*(.03+.58*smoothstep(-.14,.39,-w))*(.75+.25*smoothstep(10.,65.,cameraPosition.y))*(1.-smoothstep(.75,1.,k)*.85);
      // Pick up the elevated, much sparser pyrotechnics on steep wave facets.
      // Both taps follow the live mirror, including the shell decay and drift.
      if(burn>.001){
        vec3 sparks=sampleR(vec2(u,r+.244+w*.172),2.15)
                   +sampleR(vec2(u+.006*slant,r+.298+w*.124),3.13);
        float warm=max(0.,min(sparks.r-sparks.b,2.*(sparks.g-sparks.b)));
        col+=vec3(1.,.51,.125)*warm*burn*front*smoothstep(.08,.56,w)*1.86;
      }
      vec3 line=sampleR(uv+vec2(delta.x*.68,.03+.052*w),3.22);
      col+=line*(.24*smoothstep(-.31,.26,w));
      col=mix(col,vec3(.053,.107,.23),smoothstep(2600.,6700.,dist));
      gl_FragColor=vec4(col,1.);
    }`
  }))
  sea.rotation.x=-Math.PI/2;sea.position.y=.03
  scene.add(sea)
  return (exclude:T.Object3D)=>{
    const dir=camera.getWorldDirection(new T.Vector3())
    mirror.position.copy(camera.position);mirror.position.y*=-1
    const up=Math.atan2(-dir.y,Math.hypot(dir.x,dir.z))
    const pitch=Math.max(.23,up+.095)
    mirror.rotation.set(pitch,Math.atan2(-dir.x,-dir.z),0,'YXZ')
    mirror.fov=Math.max(64,camera.fov*1.15)
    mirror.aspect=camera.aspect
    mirror.far=10500;mirror.near=.4
    mirror.updateProjectionMatrix();mirror.updateMatrixWorld()
    matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const show=exclude.visible
    sea.visible=false;exclude.visible=false
    renderer.setRenderTarget(target);renderer.render(scene,mirror);renderer.setRenderTarget(null)
    sea.visible=true;exclude.visible=show
  }
}
