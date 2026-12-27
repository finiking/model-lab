import * as T from 'three';
import { group, rng, V, canvasTex, TAU } from './model';
export type Weather = 'thrust' | 'day' | 'festival';
export function makePlume(p: T.Group, origin: V) {
  const g = group(p, ...origin);
  const vs = `
 uniform float time;uniform float surge;uniform float layer;
 varying vec2 vuv; varying vec3 vNormal; varying vec3 vEye;
 void main(){
 vuv=uv;float h=position.y;float a=uv.x*6.2831853;float wave=sin(h*28.0-time*2.5+layer*.5);
 float diamond=1.0-4.0*abs(fract(h*5.8-time*.25)-.5);float rad=(1.12-.39*h)*(.91+.045*wave+layer*.081*diamond)*(.96+.045*sin(a*3.0+h*31.0-time*2.1))*(1.0+.49*surge);
 rad*=1.0-layer*.35;
 vec3 pos=vec3(position.x*rad+.12*h*sin(h*7.0+time*.44),h*(7.25+2.1*surge),position.z*rad+.13*h*sin(h*8.0-time*.27));
 vec4 mv=modelViewMatrix*vec4(pos,1.0);vEye=normalize(-mv.xyz);vNormal=normalize(normalMatrix*normal);
 gl_Position=projectionMatrix*mv;}`;
  const fs = `uniform float time;uniform float surge;uniform float layer;uniform float fest;varying vec2 vuv;varying vec3 vNormal;varying vec3 vEye;
 void main(){float h=vuv.y;float fres=pow(max(1.0-abs(dot(normalize(vNormal),normalize(vEye))),1e-5),1.55);
 float veins=.5+.5*sin(vuv.x*100.53+h*21.0+sin(h*27.0-time*2.0)*1.4-time*.7);
 float shocks=pow(max(.5+.5*cos(h*48.0-time*2.7),1e-5),5.0);
 float fall=(1.0-smoothstep(.36,.982,h))*(1.0-.28*h);
 vec3 blue=mix(vec3(.009,.21,1.24),vec3(.024,.46,1.2),fest);
 vec3 col=mix(blue,vec3(.96,1.32,1.60),clamp(.24*shocks+.15*veins+layer*.43,0.0,1.0));
 float dens=(.29+.27*fres+.23*veins+.24*shocks+.31*layer)*fall*(1.05+.62*surge);
 gl_FragColor=vec4(col,dens);}`;
  const layers: T.ShaderMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const geo = new T.CylinderGeometry(1, 1, 1, 48, 88, true);
    geo.translate(0, 0.5, 0);
    const mat = new T.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        surge: { value: 0 },
        layer: { value: i },
        fest: { value: 0 },
      },
      vertexShader: vs,
      fragmentShader: fs,
      side: T.FrontSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const m = new T.Mesh(geo, mat);
    m.renderOrder = 3 + i;
    g.add(m);
    layers.push(mat);
  }
  const haloTex = canvasTex(128, 256, (c) => {
    const gr = c.createRadialGradient(64, 128, 1, 64, 128, 63);
    gr.addColorStop(0, 'rgba(45,154,255,.65)');
    gr.addColorStop(0.35, 'rgba(34,106,243,.36)');
    gr.addColorStop(1, 'rgba(8,61,203,0)');
    c.scale(1, 2);
    c.fillStyle = gr;
    c.translate(0, -64);
    c.fillRect(0, 64, 128, 128);
  });
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: haloTex,
      color: '#6eb8ff',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  );
  halo.position.y = 2.2;
  halo.scale.set(5.6, 8.1, 1);
  g.add(halo);
  const r = rng(109),
    N = 130,
    positions = new Float32Array(N * 3),
    seeds = Array.from({ length: N }, () => [r(), r(), r(), r()]);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  const motes = new T.Points(
    geometry,
    new T.PointsMaterial({
      size: 0.039,
      color: '#83e5ff',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  );
  motes.frustumCulled = false;
  g.add(motes);
  return (time: number, surge: number, weather: Weather) => {
    for (const layer of layers) {
      layer.uniforms.time.value = time;
      layer.uniforms.surge.value = surge;
      layer.uniforms.fest.value = weather === 'festival' ? 1 : 0;
    }
    halo.scale.set(5.6 + surge, 8.1 + surge, 1);
    halo.material.opacity = weather === 'day' ? 0.31 : 0.55;
    seeds.forEach(([a, b, c, d], k) => {
      const h = (a + time * (0.093 + 0.06 * d) * (1 + 0.18 * surge)) % 1,
        ang = b * TAU + h * 3.5;
      const radius = (0.8 + c * 0.6) * (0.96 + h * 0.9);
      positions[k * 3] = Math.cos(ang) * radius;
      positions[k * 3 + 1] = h * (7.6 + surge * 1.6);
      positions[k * 3 + 2] = Math.sin(ang) * radius;
    });
    geometry.attributes.position.needsUpdate = true;
  };
}
export function weatherFX(scene: T.Scene) {
  const r = rng(93402),
    n = 980;
  const flakes = Array.from({ length: n }, () => [
    r() * 56 - 28,
    r() * 27,
    r() * 32 - 16,
    0.6 + r(),
    r(),
  ]);
  const pos = new Float32Array(n * 3),
    col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let l = 0.36 + flakes[i][4] * 0.64;
    col.set([l * 0.66, l * 0.82, l], i * 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  const mat = new T.PointsMaterial({
    size: 0.037,
    vertexColors: true,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const s = new T.Points(g, mat);
  s.frustumCulled = false;
  scene.add(s);
  const bursts = 5,
    per = 52,
    fp = new Float32Array(bursts * per * 6),
    fc = new Float32Array(bursts * per * 6);
  const dirs = Array.from({ length: bursts * per }, () => {
    const phi = r() * TAU,
      cy = r() * 2 - 1,
      si = Math.sqrt(1 - cy * cy);
    return [si * Math.cos(phi), cy, si * Math.sin(phi), 0.75 + r() * 0.4, r()];
  });
  const fg = new T.BufferGeometry();
  fg.setAttribute('position', new T.BufferAttribute(fp, 3));
  fg.setAttribute('color', new T.BufferAttribute(fc, 3));
  const lines = new T.LineSegments(
    fg,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.89,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  );
  lines.frustumCulled = false;
  scene.add(lines);
  const origins = [
    [-7.4, 15.2, -2.2],
    [5.6, 16.35, -1],
    [-10.2, 12.3, 1.8],
    [9.4, 14.5, -2.8],
    [2.7, 19.4, -2.7],
  ];
  return (t: number, w: Weather, y: number) => {
    flakes.forEach(([x, fy, z, v], i) => {
      pos[i * 3] = ((x + 28 + t * v * 0.4) % 56) - 28;
      pos[i * 3 + 1] = 9 + y + ((fy + 27 - ((t * v * 0.31) % 27)) % 27);
      pos[i * 3 + 2] = z + 0.27 * Math.sin(t * v * 0.3 + fy);
    });
    g.attributes.position.needsUpdate = true;
    mat.opacity = w === 'day' ? 0.48 : 0.64;
    lines.visible = w === 'festival';
    if (lines.visible) {
      for (let j = 0; j < bursts; j++) {
        const a = (t * 0.27 + j * 0.231) % 1,
          rad = (1 - Math.exp(-4 * a)) * 1.92;
        for (let k = 0; k < per; k++) {
          const idx = j * per + k;
          const [dx, dy, dz, v, c] = dirs[idx];
          const [ox, oy, oz] = origins[j];
          for (let end = 0; end < 2; end++) {
            const q = (idx * 2 + end) * 3,
              l = rad * v * (end ? 0.84 : 1);
            fp[q] = ox + dx * l;
            fp[q + 1] = oy + dy * l - 0.79 * a * a + y;
            fp[q + 2] = oz + dz * l;
            let f = (1 - a) * (0.7 + 0.3 * Math.sin(k * 24 + a * 13)) * (end ? 0.55 : 2.4);
            fc[q] = f * 1.6;
            fc[q + 1] = f * (c > 0.45 ? 0.3 : 0.77);
            fc[q + 2] = f * (c > 0.45 ? 0.12 : 0.33);
          }
        }
      }
      fg.attributes.position.needsUpdate = true;
      fg.attributes.color.needsUpdate = true;
    }
  };
}
