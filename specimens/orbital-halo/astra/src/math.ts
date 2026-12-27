export const TAU = Math.PI * 2
export const clamp = (x:number, a=0, b=1) => Math.max(a, Math.min(b,x))
export const mix = (a:number,b:number,t:number) => a+(b-a)*t
export function smooth(a:number,b:number,x:number){ const t=clamp((x-a)/(b-a)); return t*t*(3-2*t) }
export function random(seed:number) {
  return () => { seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296 }
}
const rand=random(731)
const lut=Float32Array.from({length:65536},rand)
export function noise(x:number,y:number) {
  const ix=Math.floor(x), iy=Math.floor(y)
  let u=x-ix,v=y-iy; u*=u*(3-2*u); v*=v*(3-2*v)
  const i=ix&255,j=iy&255,k=(i+1)&255,l=(j+1)&255
  return mix(mix(lut[i+(j<<8)],lut[k+(j<<8)],u),mix(lut[i+(l<<8)],lut[k+(l<<8)],u),v)
}
export function fb(x:number,y:number) {
  return noise(x,y)*.5+noise(1.9*x-.7*y,1.9*y+.7*x)*.27+noise(4.1*x+4,4.1*y-11)*.15+noise(8.2*x-7,8.2*y+21)*.08
}
export const glNoise = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
const mat2 twist=mat2(.83,-.557,.557,.83);
float fbm(vec2 p){float a=.52,v=0.;for(int i=0;i<5;i++){v+=a*vn(p);p=twist*p*2.03+vec2(7.8,13.5);a*=.49;}return v;}
`
