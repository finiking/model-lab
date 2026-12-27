import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import { glNoise, TAU, smooth } from './math'
import type { AtmosUniforms } from './sky'
const R=225, W=59
const fwd=new T.Vector3(-.39,0,-.921).normalize(),rise=new T.Vector3(.60,.76,-.254).normalize()
const axis=new T.Vector3().crossVectors(fwd,rise).normalize(),horizontal=new T.Vector3(.921,0,-.39).normalize()
const origin=new T.Vector3(27,-28,-8).addScaledVector(rise,R)
function point(a:number,w:number,depth:number){
  const radial=fwd.clone().multiplyScalar(Math.sin(a)).addScaledVector(rise,-Math.cos(a))
  const side=horizontal.clone().lerp(axis,smooth(.02,.8,1-Math.cos(a))).normalize()
  return radial.multiplyScalar(R+depth).addScaledVector(side,w)
}
function strip(a:number,b:number,profile:number[][],steps:number){
  const pos:number[]=[],uv:number[]=[],ix:number[]=[]
  for(let i=0;i<=steps;i++){
    const t=a+(b-a)*i/steps
    for(let j=0;j<profile.length;j++){
      const [w,d]=profile[j],p=point(t,w,d);pos.push(p.x,p.y,p.z);uv.push(t/TAU,(w+W*.5)/W)
      if(i&&j){const v=i*profile.length+j;ix.push(v-profile.length-1,v-1,v,v-profile.length-1,v,v-profile.length)}
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g
}
export function makeRing(u:AtmosUniforms){
  const group=new T.Group();group.position.copy(origin)
  const vertex=`varying vec2 uvv;varying vec3 wp;void main(){uvv=uv;vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`
  const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader:vertex,fragmentShader:`
    varying vec2 uvv;varying vec3 wp;uniform float uTime,uNight,uEclipse,uOrbit,uSweep;
    ${glNoise}
    void main(){
      float a=uvv.x*6.2831853;
      vec2 p=vec2(uvv.x*34.,uvv.y*1.32);
      vec2 warp=vec2(fbm(p*1.68+2.),fbm(p*1.63-8.));
      float land=fbm(p*2.85+warp*1.73);
      float coast=smoothstep(.495,.51,land);
      float shelf=smoothstep(.365,.51,land);
      vec3 sea=mix(vec3(.014,.10,.185),vec3(.067,.36,.38),shelf);
      float ridge=1.-abs(2.*fbm(p*16.+warp*6.)-1.);
      float alpine=smoothstep(.625,.712,land+.024*ridge);
      float grain=fbm(p*35.+warp*7.);
      vec3 ground=mix(vec3(.093,.18,.128),vec3(.31,.30,.19),grain*.8+ridge*.12);
      float ridged=1.-abs(2.*fbm(p*27.+warp*5.)-1.);
      float terrace=sin((land*1.6+grain*.08)*86.)*.5+.5;
      ground*=(.55+.76*grain)*(.81+.26*terrace)*(1.+.22*ridged);
      ground+=vec3(.11,.096,.065)*smoothstep(.63,.84,grain);
      ground=mix(ground,vec3(.74,.79,.79),alpine);
      vec3 biome=mix(sea,ground,coast)+vec3(.15,.28,.24)*exp(-abs(land-.5)*200.);
      vec2 cp=p*3.;cp+=vec2(.025*uTime,.0);
      float sw=fbm(cp*.67);
      cp=twist*cp+vec2(sin(cp.y*1.8+sw*6.),cos(cp.x*1.1+sw*6.))*.48;
      float cloud=smoothstep(.56,.79,fbm(cp*vec2(.72,3.5)+sw*1.75));
      biome=mix(biome,vec3(.83,.91,.94),cloud*.68);
      float lit=smoothstep(-.22,.32,cos(a-.24+sin(uTime*.035)*.08+uSweep*2.9)-.30-uEclipse*.40);
      float night=1.-lit*(1.-uNight*.87);
      vec3 col=biome*mix(vec3(1.00,1.06,1.08),vec3(.065,.15,.29),night);
      vec2 town=p*410.;float pixel=h21(floor(town));
      float density=smoothstep(.29,.74,vn(p*29.+11.))*smoothstep(.12,.75,coast)*(1.-alpine);
      float lamps=smoothstep(.92,.997,pixel)*density*(1.-cloud);
      col+=night*lamps*vec3(1.47,.57,.095)*(.60+.40*vn(p*27.));
      float ribbon=exp(-abs(uvv.y-.26-.115*sin(uvv.x*97.+uTime*.12)-warp.x*.25)*84.);
      col+=night*ribbon*vec3(.014,.21,.18);
      float dist=length(cameraPosition-wp);float low=exp(-max(0.,wp.y-9.)*.022)*(1.-uOrbit);
      col=mix(col,mix(mix(vec3(.26,.43,.56),vec3(.095,.11,.16),uEclipse),vec3(.025,.067,.12),uNight),low*.83*(1.-exp(-dist*.019)));
      gl_FragColor=vec4(col,1.);
    }`})
  group.add(new T.Mesh(strip(0,TAU,[[-W/2,0],[W/2,0]],720),mat))
  const hull=new T.ShaderMaterial({side:T.DoubleSide,uniforms:u,vertexShader:vertex,fragmentShader:`
    varying vec2 uvv;varying vec3 wp;uniform float uTime,uNight,uEclipse,uOrbit;
    ${glNoise}
    void main(){
      vec2 q=vec2(uvv.x*138.,uvv.y*9.);vec2 cell=fract(q);float plate=h21(floor(q));
      vec2 aa=max(fwidth(q)*.65,vec2(.016));
      float joint=smoothstep(.023-aa.x,.023+aa.x,min(cell.x,1.-cell.x))*smoothstep(.023-aa.y,.023+aa.y,min(cell.y,1.-cell.y));
      float girder=1.-smoothstep(.023,.085,abs(cell.y-.5+(cell.x-.5)*.72));
      float radiators=smoothstep(.30,.36,cell.y)*(1.-smoothstep(.69,.73,cell.y))*step(.52,plate);
      vec3 c=mix(vec3(.063,.085,.108),vec3(.25,.28,.30)*(.75+.36*plate),joint);
      c*=1.-radiators*(.29+.18*cos(cell.x*38.));c+=girder*.037;
      float gold=(1.-smoothstep(.008,.025,abs(uvv.y-.165)))+(1.-smoothstep(.006,.018,abs(uvv.y-.842)));
      c=mix(c,vec3(.50,.33,.14),min(gold,1.));
      float lit=.19+.98*pow(.5+.5*cos(uvv.x*6.283-2.1),2.);
      c*=lit*(1.-.60*uNight-.30*uEclipse);
      float beacon=step(.87,plate)*smoothstep(.70,.77,cell.x)*(1.-smoothstep(.91,.96,cell.x))*smoothstep(.16,.21,cell.y)*(1.-smoothstep(.27,.33,cell.y));
      c+=beacon*vec3(.89,.55,.19);
      gl_FragColor=vec4(c,1.);
    }`})
  group.add(new T.Mesh(strip(0,TAU,[[-W*.5-1.0,1.2],[-W*.5-.55,2.25],[W*.5+.55,2.25],[W*.5+1,1.2]],660),hull))
  const edge=new T.MeshStandardMaterial({color:0xafbcc4,metalness:.52,roughness:.38,side:T.DoubleSide})
  const light=new T.MeshBasicMaterial({color:new T.Color(1.32,1.03,.57),side:T.DoubleSide})
  const dark=new T.MeshStandardMaterial({color:0x405362,metalness:.44,roughness:.48,side:T.DoubleSide})
  for(const sign of [-1,1]){
    const w=W*.5
    group.add(new T.Mesh(strip(0,TAU,[[sign*(w-.12),0],[sign*(w+.18),-.29],[sign*(w+.62),-.32],[sign*(w+1.05),.38],[sign*(w+1.05),1.35]],720),edge))
    group.add(new T.Mesh(strip(0,TAU,[[sign*(w+.18),-.32],[sign*(w+.35),-.34]],720),light))
    const geom=strip(0,TAU,[[sign*(w+1.06),.56],[sign*(w+1.06),1.0]],720)
    group.add(new T.Mesh(geom,dark))
  }
  const frames:T.BufferGeometry[]=[],latches:T.BufferGeometry[]=[]
  for(let k=0;k<112;k++){
    const a=k/112*TAU,b=a+.005
    frames.push(strip(a,b,[[-W*.51,1.52],[-W*.485,3.24],[-W*.37,3.26],[-W*.35,2.74],[W*.35,2.74],[W*.37,3.26],[W*.485,3.24],[W*.51,1.52]],2))
    if(k%4===0)latches.push(strip(a+.002,a+.0041,[[-W*.44,3.28],[-W*.395,3.28]],1))
  }
  group.add(new T.Mesh(mergeGeometries(frames),edge),new T.Mesh(mergeGeometries(latches),light))
  return {group,update:(time:number,orbital:number)=>group.quaternion.setFromAxisAngle(axis,orbital*.035*Math.sin(time*.06)+orbital*time*.003)}
}
