import * as THREE from 'three';

// A small tile of independent random variates, filtered in hardware. All spatial
// structure (including the direction of the plasma filaments) is built in GLSL.
function randomField() {
  const n = 512;
  const data = new Uint8Array(n * n);
  let seed = 0x67a4df12;
  for (let i = 0; i < data.length; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    data[i] = seed >>> 24;
  }
  const texture = new THREE.DataTexture(data, n, n, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const fragmentShader = /* glsl */ `
uniform vec4 lens;
uniform vec4 clockMood;
uniform sampler2D field;
varying vec3 rayClip;
#define t clockMood.x
#define blue clockMood.y
#define night clockMood.z
#define surge clockMood.w
const float pi = 3.14159265;

float sq(float x) { return x*x; }

float noiseAt(vec2 p, float dx) {
  return textureLod(field, p / 512., max(0.,log2(max(dx,0.005)))).r - .5;
}

vec3 hash3(vec2 p) {
  vec3 v = fract(p.xyx * vec3(.1031,.1030,.0973));
  v += dot(v, v.yxz + 33.33);
  return fract((v.xxy + v.yzz) * v.zyx);
}

vec3 stars(vec2 p, float density, float size, float threshold, float speed) {
  float stretch = (blue + surge * 1.9) * speed;
  p = p * density + vec2((.006*t + blue*1.5 + surge*4.6) * speed, 23.4*speed);
  vec2 cell = floor(p);
  vec3 star = hash3(cell);
  vec2 delta = fract(p) - .5 - (star.xy-.5)*vec2(.87 - .23*stretch, .88);
  float bright = max(0., (star.z - threshold)/(1.-threshold));
  float spread = size * (.76+.35*bright);
  vec2 offset = delta/vec2(spread+stretch*.078,spread);
  float d = dot(offset, offset);
  float light = exp(-1.55*d) + .055*exp(-.113*d);
  vec3 tint = mix(vec3(.38,.63,1.), vec3(1.,.69,.39), star.y);
  return tint*(light*bright*bright);
}

float wavefront(float b) { return b-1.-surge*1.4; }

vec3 deepSky(float b, vec2 dir) {
  // Deflection combines the asymptotic 4M/b term and the logarithmic
  // divergence near the unstable circular photon orbit.
  float core = max(b-1., .012);
  float deflection = .77/max(b, .98) - .36*log(core/(core+1.));
  float wave = wavefront(b);
  deflection += surge*.16*sin(18.*wave)*exp(-sq(wave/.20));
  vec2 sky = dir*(b-deflection)*lens.z;
  sky += .2*lens.xy;
  float band = sky.y - .42*sky.x + .18;
  vec2 st = 4.*sky;
  float f = noiseAt(st,0.) + .61*noiseAt(2.3*st,0.) + .32*noiseAt(5.8*st,0.);
  st += f*.38;
  float dust = noiseAt(st*2.6,0.) + .58*noiseAt(6.*st,0.) + .36*noiseAt(14.7*st,0.)
               + .23*noiseAt(34.*st,0.) + .18*noiseAt(76.*st,0.);
  float cloud = exp(-sq((band+.084*f)*4.8)) * sq(max(.03, .58+dust+.24*f));
  vec3 atm = mix(vec3(.024,.012,.0075),vec3(.004,.010,.023),blue);
  vec3 bg = vec3(.0016,.0024,.0046) + vec3(.0015,.0025,.004)*(.6+f)
          + atm*cloud;
  vec3 grains = .59*stars(sky,328.,.185,.927, .14)
              + .66*stars(sky,178.,.125,.937,.29)
              + .98*stars(sky,94.,.086,.971,.61)
              + 4.8*stars(sky,32.,.042,.974,1.);
  if (blue+surge>.001) {
    vec2 stream = sky + vec2(t*.115,0.);
    grains += (blue+surge)*(2.1*stars(stream,52.,.054,.969,1.35)
                     + .83*stars(stream,135.,.123,.97,1.8));
  }
  float veil = exp(-sq((sky.y+.31*sky.x-.31+.24*dust)*4.)) * sq(.72+dust+.26*f);
  bg+=vec3(.0022,.0044,.0092)*veil;
  return bg + grains*(.53+cloud*.96);
}

// Null orbit in the plane through a screen ray and the hole.
// u = critical impact parameter / radius, v = du / d(phi).
// Integrate u'' = -u + u²/sqrt(3) directly to a disk crossing.
// This phase-space form remains regular as a ray rounds periapsis.
float acceleration(float u) { return u*(.577350269*u - 1.); }
vec2 advanceOrbit(vec2 ray, float phi) {
  float h = phi*.1;
  for (int i=0; i<10; i++) {
    float u=ray.x, v=ray.y;
    float a=acceleration(u);
    float v2=v+.5*h*a, a2=acceleration(u+.5*h*v);
    float v3=v+.5*h*a2, a3=acceleration(u+.5*h*v2);
    float v4=v+h*a3, a4=acceleration(u+h*v3);
    ray += (h/6.)*vec2(v+2.*v2+2.*v3+v4, a+2.*a2+2.*a3+a4);
    ray = clamp(ray,vec2(-2.,-3.),vec2(3.,3.));
  }
  return ray;
}

vec3 temperature(float h) {
  vec3 golden = vec3(1., .022+.379*h, .005+.109*sq(h));
  vec3 ice = vec3(.083+.25*h, .33+.25*h, 1.35);
  return mix(golden,ice,blue);
}

float plasma(float logR, float azimuth, float pixelWidth, float omega) {
  // Scale-separated eddies advect at different angular velocities. The
  // logarithmic radial coordinate wraps the longitudinal shear into spirals.
  vec2 p = vec2(azimuth+logR*.32 - omega,logR+.011*omega);
  float flow = noiseAt(p * vec2(3.3,6.7),pixelWidth*7.);
  p.y += .041*flow + .011*noiseAt(p*vec2(8.,20.)+71.,pixelWidth*20.);
  float f = .64*noiseAt(p*vec2(3.,22.)+13.,pixelWidth*22.);
  p.x += omega*.43 + .18*logR;
  f += .61*noiseAt(p*vec2(6.3,52.),pixelWidth*52.);
  f += .50*noiseAt(p*vec2(10.,111.)-16.,pixelWidth*111.);
  f += .38*noiseAt(p*vec2(19.,218.)+64.,pixelWidth*218.);
  f += .32*noiseAt(p*vec2(31.,458.)+41.,pixelWidth*458.);
  f += .23*noiseAt(p*vec2(118.,197.)-61.,pixelWidth*197.);
  float streak = sin(134.*p.y + 1.6*p.x + 4.*flow);
  return exp2(3.21*f + .48*flow + .51*streak*exp(-pixelWidth*34.));
}

vec3 emission(float u, float phi, vec2 dir, float b, float pixelWidth, bool secondary) {
  if (u<.115 || u>1.45 || b<.015) return vec3(0.);
  float r=1./u;
  // The branch cut falls in the dark center of the near image.
  float az = atan(-dir.x*sin(phi),-cos(phi)) + pi;
  az += .41*dir.x*abs(dir.y);
  float logR=log(r);
  float phase=.084*t + .24*sin(.19*t+2.7*logR) + surge*1.45;
  float f = plasma(logR,az,pixelWidth,phase);
  float beaming = 1./max(.43, 1.+.28*dir.x*inversesqrt(r));
  float heat = clamp(.53 + 1.1*(beaming-1.) + .54*(u-.56) + .12*f,.05,1.72);
  float emissivity = smoothstep(.70,.94,r)*(1.-smoothstep(5.2,8.6,r))
                 * (pow(u,3.42) + .05*pow(u,1.5));
  float edge = exp(-abs(11.*dir.y));
  float boost = (1.+.65*edge)*(secondary ? .71 : 1.);
  return temperature(heat) * emissivity * boost * pow(beaming,2.3) * (.71 * f * smoothstep(.15,.92,b));
}

void main() {
  vec2 frame=.5+.5*rayClip.xy/max(.0001,rayClip.z);
  vec2 p=(frame-lens.xy)*vec2(lens.w,1.)/max(lens.z,.001);
  p = mat2(.99156,-.12963,.12963,.99156)*p;
  float b=max(.0001,length(p));
  vec2 dir=p/b;
  float pixel=max(.0001,length(dFdx(p)));
  float inside = smoothstep(1.-pixel,1.+pixel,b);
  vec3 c = vec3(.000035,.000042,.000062);
  if (b>.99) c += inside*deepSky(b,dir);

  float alpha=atan(.048,-dir.y);
  vec2 ray=advanceOrbit(vec2(0.,1./max(b,.031)),alpha);
  float fw = min(.35, fwidth(ray.x)/max(.02,abs(ray.x)));
  vec3 disk = emission(ray.x,alpha,dir,b,fw,false);
  // Light from the disk underside winds around the hole, arriving on the
  // opposite side of the shadow. A flared back edge elevates the second image.
  float extra=pi+.56*smoothstep(.0,.66,-dir.y);
  if (b>.996 && b<2.95) ray=advanceOrbit(ray,extra);
  float fw2 = min(.35, fwidth(ray.x)/max(.02,abs(ray.x)));
  if (b>1. && b<2.95) disk += emission(ray.x,alpha+extra,dir,b,fw2,true);

  float doppler = .98 - .41*dir.x;
  vec3 tint = temperature(doppler);
  float rim = b-1.003;
  float line = exp(-sq(rim/max(.004,.83*pixel)));
  float mist = exp(-abs(rim)*32.)*.26 + inside*.048*exp(-abs(rim)*3.81);
  disk += tint*doppler*(1.93*line + .27*mist);

  // Optically thin front sheet, plus scattering along the equatorial plane.
  float x=abs(p.x);
  float axis = p.y+.045;
  if (abs(axis)<1.4) {
    float advect=t*.17 + surge*1.86;
    float flux = plasma(axis*1.17, p.x*.76+2.,pixel*1.08, advect);
    float density = noiseAt(vec2(advect*.14+p.x*.95,axis*17.),pixel*17.)+
               .48*noiseAt(vec2(advect*.56+p.x*4.,axis*33.),pixel*33.);
    axis-=.007*density;
    float scatter=exp(-abs(axis)*7.8);
    float belt = exp(-sq(axis/(.013+.005*x))) * (.7+.21*flux)
       + (.34*exp(-sq(axis/(.049+.029*x)))+.042*scatter*exp(-abs(axis)*3.7))*flux*exp(density);
    float d = 1./(1.+sq(x*.47));
    vec3 gas=temperature(1.-.63*clamp(p.x,-1.,1.));
    disk += gas*d*(1.-.28*clamp(p.x,-1.,1.))*(.027*scatter + 1.4*belt);
  }
  // Spectral shift across the two images, and optical scatter from
  // the bright approaching limb along the anamorphic lens axis.
  float redshift = (1.-blue)*smoothstep(.17,1.35,p.x);
  disk *= vec3(1.+.135*redshift,1.-.34*redshift,1.-.50*redshift);
  vec2 flare=(frame-lens.xy)*vec2(lens.w,1.)/lens.z+vec2(1.015,.175);
  float flash=exp(-abs(flare.x)*2.65-abs(flare.y)*127.)*.46;
  disk+=mix(vec3(1.,.73,.51),vec3(.41,.74,1.),blue)*flash;
  disk += temperature(.46)*.012*exp(-sq((b-1.39)*1.95))*inside;
  disk *= (1.+1.38*surge)*(1.-.38*night);
  float k=max(max(disk.r,disk.g),disk.b);
  disk*= (1.+.026*k)/(1.+.142*k);
  if (surge>.001) {
    float w=wavefront(b);
    float caustic=.68*exp(-sq(w/.009))+.18*exp(-sq(w/.057));
    caustic += .088*exp(-sq((w+.092)/.012)) + .047*exp(-sq((w+.127)/.008));
    float variation = .73 + noiseAt(dir*5.+w*7.,0.) + .47*noiseAt(dir*58.+w*19.,0.);
    disk += temperature(1.1)*surge*caustic*(.3+.64*doppler*variation);
  }
  gl_FragColor=vec4(max(c+disk,vec3(0.)),1.);
}
`;

export function createCosmos() {
  const lens = new THREE.Vector4(.325, .61, .213, 16/9);
  const clockMood = new THREE.Vector4();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      field: {value: randomField()},
      lens: {value: lens},
      clockMood: {value: clockMood},
    },
    vertexShader: /* glsl */ `
      varying vec3 rayClip;
      void main() {
        // The celestial sphere follows the camera. Interpolate homogeneous
        // coordinates before the ray's perspective divide at each fragment.
        gl_Position=projectionMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
        rayClip=gl_Position.xyw;
      }
    `,
    fragmentShader, side: THREE.BackSide, depthTest: false, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2,32,16),material);
  mesh.name = 'Schwarzschild lens / critical orbit';
  mesh.frustumCulled = false;
  mesh.renderOrder = -999;
  return {
    mesh,
    update(time:number, blue:number, night:number, surge:number, cx:number, cy:number, radius:number, aspect:number) {
      lens.set(cx,cy,radius,aspect);
      clockMood.set(time,blue,night,surge);
    }
  };
}
