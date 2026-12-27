import * as T from 'three';

export const uniforms = {
  uWhale: { value: new T.Vector3() },
  uSpine: { value: new T.Vector3(1, 0, 0) },
  uTime: { value: 0 },
  uNight: { value: 0 },
  uDusk: { value: 0 },
  uLamp: { value: new T.Vector3() },
  uBeam: { value: new T.Vector3(-1, -0.12, 0) },
  uRadius: { value: -100 },
  uReach: { value: 12 },
  uOrigin: { value: new T.Vector3() },
};
export const common = `
uniform float uTime,uNight,uDusk,uRadius,uReach;
uniform vec3 uOrigin,uLamp,uBeam,uWhale,uSpine;
float whaleShadow(vec3 p){float dy=uWhale.y-p.y;vec2 d=p.xz-uWhale.xz-vec2(.22,-.13)*dy;
 vec2 axis=normalize(uSpine.xz);float a=dot(d,axis);float b=dot(d,vec2(-axis.y,axis.x));
 return exp(-a*a*.19-b*b*.82)*smoothstep(.5,2.,dy)*(1.-uNight);}
float hash(vec3 p){p=fract(p*.3183099+vec3(.12,.37,.53));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);}
float caustic(vec3 p){vec2 q=p.xz*1.67+p.y*vec2(.22,.12);float t=uTime*.29;
 q+=.28*vec2(sin(q.y*1.68+t)+sin(q.x*.9-t*.6),cos(q.x*1.46-t*.74));
 float a=sin(q.x*3.2+q.y*1.76+t)+.79*sin(q.y*3.5-q.x*.94+t*.7)+.29*cos(q.x*4.2+q.y*1.8-t*.8);
 float b=sin(q.x*2.2-q.y*2.64-t*.4)+.66*cos(q.y*4.1+q.x*.71+t);
 return min(1.,exp(-abs(a)*12.)*(.49+.41*cos(q.y*.82+t*.4))+exp(-abs(b)*15.)*.29);}
float pulse(vec3 p){float d=(distance(p,uOrigin)-uRadius)*2.4;return exp(-d*d);}
`;
export const wave = `
vec3 gerstner(vec2 p){
vec3 v=vec3(p.x,0.,p.y);
for(int i=0;i<5;i++){float f=float(i);vec2 d=normalize(vec2(cos(f*2.21+.65),sin(f*2.21+.65)));float k=1.6+f*1.45;float a=.095/(1.+f*.91);float ph=dot(p,d)*k-uTime*(1.12+f*.39);float fade=smoothstep(0.,.65,5.-max(abs(p.x),abs(p.y)));v.xz+=d*a*.54*cos(ph)*fade;v.y+=a*sin(ph);}
return v;
}`;
export function shader(
  vertexShader: string,
  fragmentShader: string,
  options: T.ShaderMaterialParameters = {},
) {
  return new T.ShaderMaterial({
    uniforms: { ...uniforms },
    vertexShader,
    fragmentShader,
    ...options,
  });
}
export function rng(seed = 2718) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export function geometry(pos: number[], idx: number[], cols?: number[], uv?: number[]) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  if (cols) g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
export function join(gs: T.BufferGeometry[]) {
  const p: number[] = [],
    n: number[] = [],
    ix: number[] = [],
    c: number[] = [];
  for (const g of gs) {
    const a = g.getAttribute('position'),
      b = g.getAttribute('normal'),
      col = g.getAttribute('color'),
      base = p.length / 3;
    for (let i = 0; i < a.count; i++) {
      p.push(a.getX(i), a.getY(i), a.getZ(i));
      if (b) n.push(b.getX(i), b.getY(i), b.getZ(i));
      if (col) c.push(col.getX(i), col.getY(i), col.getZ(i));
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) ix.push(base + g.index.getX(i));
    else for (let i = 0; i < a.count; i++) ix.push(base + i);
    g.dispose();
  }
  const g = geometry(p, ix, c.length === p.length ? c : undefined);
  if (n.length === p.length) g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  return g;
}
export function tint(g: T.BufferGeometry, col: T.ColorRepresentation, k = 1) {
  const color = new T.Color(col).multiplyScalar(k),
    a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) {
    a[i] = color.r;
    a[i + 1] = color.g;
    a[i + 2] = color.b;
  }
  g.setAttribute('color', new T.BufferAttribute(a, 3));
  return g;
}
export function tube(points: T.Vector3[], radius: number, segments = 16, radial = 6) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(points), segments, radius, radial, false);
}
export function blob(x: number, y: number, z: number, rx: number, ry: number, rz: number) {
  return new T.SphereGeometry(1, 16, 10).scale(rx, ry, rz).translate(x, y, z);
}
export function litMaterial(vertexBody = '', fragmentBody = '') {
  return shader(
    common +
      `varying vec3 P,N,C,L;void main(){vec3 p=position;L=p;` +
      vertexBody +
      `
 vec4 w=modelMatrix*vec4(p,1.);P=w.xyz;N=normalize(mat3(modelMatrix)*normal);C=color;gl_Position=projectionMatrix*viewMatrix*w;}`,
    common +
      `varying vec3 P,N,C,L;void main(){vec3 n=normalize(N);float light=max(0.,dot(n,normalize(vec3(-.47,.81,.44))));float rim=pow(1.-abs(dot(n,normalize(cameraPosition-P))),3.);
 vec3 c=C*(.41+light*1.05)*mix(vec3(.82,1.04,1.12),vec3(1.3,.7,.54),uDusk)*mix(1.,.095,uNight);
 c+=vec3(.20,.70,.64)*caustic(P)*(.035+.2*light)*(1.-uNight);
 c+=vec3(.05,.21,.25)*rim*.36*(1.-.65*uNight);
 vec3 lampDelta=P-uLamp;float range=length(lampDelta);
 float pool=smoothstep(.973,.999,dot(normalize(lampDelta),uBeam))*exp(-range*.74)*uNight;
 c+=(C+vec3(.10,.09,.06))*vec3(1.65,1.43,.86)*pool;
 c+=vec3(.08,.87,.78)*pulse(P)*(.25+.6*rim);` +
      fragmentBody +
      `
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    { vertexColors: true, side: T.DoubleSide },
  );
}
export const swim = `float tail=smoothstep(-1.5,3.85,p.x);p.y+=tail*(.57*sin(2.26*uTime-.97*p.x)+.13*sin(uTime*1.1-p.x*.52));p.z+=tail*.17*sin(uTime*1.55-p.x*.86);p.y+=.055*abs(p.z)*sin(uTime*1.4+p.z*.3);`;

export function halo(color: T.ColorRepresentation, size: number, power: number) {
  const m = shader(
    common +
      `varying vec2 U;varying vec3 P;void main(){U=uv;vec4 w=modelMatrix*vec4(0.,0.,0.,1.);P=w.xyz;vec4 mv=viewMatrix*w;mv.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*mv;}`,
    common +
      `uniform vec3 hue;uniform float gain;varying vec2 U;varying vec3 P;void main(){float d=length(U-.5)*2.;float a=exp(-d*d*6.7)*(1.-smoothstep(.65,1.,d));gl_FragColor=vec4(hue,a*gain*(.44+uNight*1.5+.8*pulse(P)));}`,
    { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
  );
  m.uniforms.hue = { value: new T.Color(color) };
  m.uniforms.gain = { value: power };
  const h = new T.Mesh(new T.PlaneGeometry(size, size), m);
  h.frustumCulled = false;
  return h;
}
