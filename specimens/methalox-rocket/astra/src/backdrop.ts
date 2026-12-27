import * as T from 'three'
import type {Weather} from './effects'

export function makeBackdrop(scene:T.Scene){
  const mat=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{cold:{value:0},hot:{value:0},cad:{value:0},size:{value:new T.Vector2(1440,632)}},
    vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,.9999,1.);}',
    fragmentShader:`varying vec2 at;uniform float cold,hot,cad;uniform vec2 size;
    float ell(vec2 p, vec2 c, vec2 r){vec2 q=(p-c)/r;return exp(-dot(q,q));}
    void main(){
      float studio=ell(at,vec2(.53,.61),vec2(.30,.67));
      vec3 deep=mix(vec3(.047,.064,.068),vec3(.050,.084,.100),cold);
      vec3 halo=mix(vec3(.090,.128,.146),vec3(.154,.245,.288),cold);
      deep=mix(deep,vec3(.064,.064,.057),hot);halo=mix(halo,vec3(.143,.104,.070),hot);
      vec3 color=deep+halo*studio;
      float shaft=ell(at,vec2(.50+.14*(at.y-.40),.82),vec2(.185,.54));
      color+=vec3(.016,.020,.021)*shaft;
      float under=ell(at,vec2(.53,.115),vec2(.15,.09));
      color+=mix(vec3(.016,.012,.033),vec3(.024,.014,.006),hot)*under*(1.-cold)*(1.-cad);
      vec2 pix=at*size;
      vec2 gp=mod(pix+9.,18.)-9.;float dots=(1.-smoothstep(.35,1.,length(gp)));
      float mask=smoothstep(.12,.34,at.x)*(1.-smoothstep(.78,.97,at.x));
      color+=vec3(.043,.050,.044)*dots*mask;
      float grain=fract(sin(dot(mod(floor(pix),vec2(199.,223.)),vec2(12.9898,78.233)))*43758.5453)-.5;
      color+=grain*.0060;gl_FragColor=vec4(color,1.);
    }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  mesh.frustumCulled=false;mesh.renderOrder=-9999;scene.add(mesh)
  return (weather:Weather,isCAD:boolean,w:number,h:number)=>{
    mat.uniforms.cold.value=weather==='chilldown'&&!isCAD?1:0;mat.uniforms.hot.value=weather==='thermal'&&!isCAD?1:0
    mat.uniforms.cad.value=isCAD?1:0;mat.uniforms.size.value.set(w,h)
  }
}
