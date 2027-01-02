import * as T from 'three'
export const shared={t:{value:0},mood:{value:0},burn:{value:1},px:{value:1}}
export function random(seed:number){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
export type P=[number,number,number]
export type C=number|string
export const tau=Math.PI*2
export const fog=`
uniform float t,mood,burn;
float hash(vec2 p){
 vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 s=floor(p), a=fract(p);
 a=a*a*(3.-2.*a);
 return mix(mix(hash(s),hash(s+vec2(1,0)),a.x),mix(hash(s+vec2(0,1)),hash(s+1.),a.x),a.y);
}
vec3 fogged(vec3 c,vec3 p){
 float d=distance(p,cameraPosition);
 float wet=step(1.5,mood),sun=step(.5,mood)-wet;
 float drift=wet*noise(p.xz*.003+vec2(.05*t,0.));
 float bank=exp(-max(0.,p.y)/(75.+drift*61.))*(.055+wet*.25+drift*.74);
 float f=1.-exp(-max(0.,d-300.)*(.000064+wet*.000072)-bank*min(1.,d*.00078));
 vec3 sky=mix(vec3(.036,.087,.208),vec3(.31,.079,.15),sun)+wet*vec3(.039,.065,.086);
 return c*(1.-f)+sky*(f*.67+bank*.39);
}
`
const baseVert=`
attribute vec3 rgb;
varying vec3 tint,world;
void main(){
 tint=rgb;
 vec4 p=modelMatrix*vec4(position,1.);
 world=p.xyz;
 gl_Position=projectionMatrix*viewMatrix*p;
}`
const solid=new T.ShaderMaterial({side:T.DoubleSide,uniforms:shared,vertexShader:baseVert,fragmentShader:fog+`
varying vec3 tint,world;
void main(){gl_FragColor=vec4(fogged(tint,world),1.);}`})
export function rgb(c:C,k=1){return new T.Color(c).multiplyScalar(k)}
export class Forms{
  verts:number[]=[]; colors:number[]=[];indices:number[]=[]
  add(p:P,col:T.Color){this.verts.push(...p);this.colors.push(col.r,col.g,col.b)}
  tri(a:P,b:P,c:P,color:C,k=1){
    const n=this.verts.length/3,col=rgb(color,k)
    for(const v of [a,b,c])this.add(v,col)
    this.indices.push(n,n+1,n+2)
  }
  quad(a:P,b:P,c:P,d:P,color:C,k=1){
    const n=this.verts.length/3,col=rgb(color,k)
    for(const v of [a,b,c,d])this.add(v,col)
    this.indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:C,k=1){
    const p=(i:number,j:number,l:number):P=>[x+w*i*.5,y+h*j*.5,z+d*l*.5]
    for(const s of [-1,1]){
      this.quad(p(-1,-1,s),p(-1,1,s),p(1,1,s),p(1,-1,s),c,k)
      this.quad(p(s,-1,1),p(s,1,1),p(s,1,-1),p(s,-1,-1),c,k*.63)
      this.quad(p(-1,s,1),p(-1,s,-1),p(1,s,-1),p(1,s,1),c,k*(1+.28*s))
    }
  }
  rod(a:P,b:P,r:number,c:C,k=1,sides=5,r2=r){
    const an=new T.Vector3(...a),bn=new T.Vector3(...b),u=bn.clone().sub(an).normalize()
    const v=new T.Vector3().crossVectors(u,Math.abs(u.y)>.95?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
    const w=new T.Vector3().crossVectors(u,v)
    const p=(i:number,end:boolean):P=>(end?bn:an).clone().addScaledVector(v,Math.cos(tau*i/sides)*(end?r2:r)).addScaledVector(w,Math.sin(tau*i/sides)*(end?r2:r)).toArray()
    for(let i=0;i<sides;i++)this.quad(p(i,false),p(i+1,false),p(i+1,true),p(i,true),c,k*(.85+.15*Math.sin(tau*i/sides)))
  }
  build(parent:T.Object3D,material=solid){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.verts,3))
    g.setAttribute('rgb',new T.Float32BufferAttribute(this.colors,3))
    g.setIndex(this.indices)
    const m=new T.Mesh(g,material)
    parent.add(m);return m
  }
}
const sparkMat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:shared,
  vertexShader:`attribute vec3 rgb;attribute float radius;uniform float px,t;
  varying vec3 tint;void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    float s=clamp(radius*900./max(1.,-p.z),2.,115.);
    gl_PointSize=s*px;
    gl_Position=projectionMatrix*p;
    tint=rgb*(.86+.14*sin(t*2.+position.x*.4+position.y));
  }`,
  fragmentShader:`varying vec3 tint;void main(){
   vec2 q=(gl_PointCoord-.5)*2.;float d=length(q);
   gl_FragColor=vec4(tint*(exp(-d*6.)*.31+exp(-d*d*180.)+exp(-d*d*12.)*.12)*(1.-smoothstep(.76,1.,d)),1.);
  }`
})
export class Lights{
  verts:number[]=[];colors:number[]=[];radii:number[]=[]
  point(x:number,y:number,z:number,c:C,r=12,k=1){
    this.verts.push(x,y,z);this.colors.push(...rgb(c,k).toArray());this.radii.push(r)
  }
  build(parent:T.Object3D){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.verts,3));g.setAttribute('rgb',new T.Float32BufferAttribute(this.colors,3));g.setAttribute('radius',new T.Float32BufferAttribute(this.radii,1))
    const p=new T.Points(g,sparkMat);parent.add(p);return p
  }
}
