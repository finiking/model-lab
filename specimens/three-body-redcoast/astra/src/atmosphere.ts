import {
  T,
  P,
  seeded,
  group,
  mesh,
  glow,
  ring,
  M,
  canvasTexture,
  clamp,
} from './model';
export type Weather = 'broadcast' | 'blizzard' | 'droplet';
function ridge(x: number, seed: number) {
  const n = (v: number) => {
    let i = Math.floor(v),
      f = v - i;
    f = f * f * (3 - 2 * f);
    const h = (j: number) => {
      let a = Math.sin(j * 147.73 + seed * 41.89) * 4375.238;
      return a - Math.floor(a);
    };
    return h(i) * (1 - f) + h(i + 1) * f;
  };
  return (
    n(x * 5) * 0.53 +
    n(x * 14) * 0.25 +
    n(x * 37) * 0.12 +
    n(x * 94) * 0.061 +
    n(x * 228) * 0.031 +
    n(x * 527) * 0.012
  );
}
export function paintSky(canvas: HTMLCanvasElement, mode: Weather) {
  const w = innerWidth,
    h = innerHeight,
    dpr = Math.min(devicePixelRatio, 1.5);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const c = canvas.getContext('2d')!;
  c.scale(dpr, dpr);
  const dawn = mode === 'droplet',
    snow = mode === 'blizzard';
  const r = seeded(913);
  const grad = c.createLinearGradient(w * 0.2, 0, w * 0.65, h);
  grad.addColorStop(0, dawn ? '#15212f' : '#070d16');
  grad.addColorStop(0.42, dawn ? '#314458' : snow ? '#192a38' : '#101e2c');
  grad.addColorStop(0.74, dawn ? '#698193' : snow ? '#435668' : '#304253');
  grad.addColorStop(1, '#111d29');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 29; i++) {
    const x = w * (0.12 + r()),
      y = h * (0.31 + r() * 0.35),
      sz = (0.088 + r() * 0.21) * w;
    const g = c.createRadialGradient(x, y, 0, x, y, sz);
    g.addColorStop(
      0,
      dawn ? 'rgba(145,169,189,.049)' : 'rgba(115,142,165,.041)',
    );
    g.addColorStop(1, 'rgba(88,121,151,0)');
    c.fillStyle = g;
    c.fillRect(x - sz, y - sz, sz * 2, sz * 2);
  }
  for (let i = 0; i < w * h * 0.00077; i++) {
    const x = r() * w,
      y = r() * h * 0.74;
    const a =
      (0.12 + 0.57 * r()) * (1 - y / h) * (snow ? 0.48 : dawn ? 0.58 : 1);
    c.fillStyle = 'rgba(204,224,243,' + a + ')';
    const rad = 0.3 + r() * 0.56;
    c.beginPath();
    c.arc(x, y, rad, 0, Math.PI * 2);
    c.fill();
    if (i % 113 === 0) {
      c.fillRect(x - 2.8, y - 0.32, 5.6, 0.6);
      c.fillRect(x - 0.32, y - 2.8, 0.6, 5.6);
    }
  }
  const colors = dawn
    ? ['#516878', '#425a6c', '#344d61', '#23384a']
    : snow
      ? ['#354756', '#2d4050', '#233646', '#1a2a37']
      : ['#2a3d4d', '#243747', '#1c3041', '#172735'];
  for (let s = 0; s < 4; s++) {
    const base = (0.67 + s * 0.06) * h,
      amp = (0.11 + s * 0.011) * h;
    let ys: number[] = [];
    for (let x = 0; x <= w + 2; x += 2)
      ys.push(base - ridge((x / w) * 1.6, s + 43) * amp);
    c.beginPath();
    c.moveTo(0, h);
    ys.forEach((y, i) => c.lineTo(i * 2, y));
    c.lineTo(w + 2, h);
    c.fillStyle = colors[s];
    c.fill();
    for (let i = 0; i < ys.length - 2; i += 2) {
      const f = r();
      if (f > 0.52) continue;
      let x = i * 2,
        y = ys[i],
        len = (4 + 21 * r()) * (1 - s * 0.12);
      c.beginPath();
      c.moveTo(x, y + 0.5);
      c.lineTo(x + 2, y + len * 0.1);
      c.lineTo(x - len * 0.9, y + len * 0.43);
      c.lineTo(x - 0.9, y + 1.7);
      c.fillStyle = 'rgba(170,192,208,' + (0.026 + f * 0.058) + ')';
      c.fill();
    }
  }
  const low = c.createLinearGradient(0, h * 0.68, 0, h);
  low.addColorStop(0, 'rgba(8,14,21,0)');
  low.addColorStop(1, '#091018');
  c.fillStyle = low;
  c.fillRect(0, 0, w, h);
  const left = c.createLinearGradient(0, 0, w * 0.41, 0);
  left.addColorStop(0, 'rgba(6,12,19,.92)');
  left.addColorStop(0.45, 'rgba(7,13,20,.79)');
  left.addColorStop(1, 'rgba(7,13,20,0)');
  c.fillStyle = left;
  c.fillRect(0, 0, w, h);
  // Fine registration crosses belong to the exhibit's drafting field.
  c.strokeStyle = 'rgba(151,179,196,.11)';
  c.lineWidth = 0.8;
  for (let x = 34; x < w; x += 106)
    for (let y = 146; y < h - 110; y += 98) {
      c.beginPath();
      c.moveTo(x - 2, y);
      c.lineTo(x + 2, y);
      c.moveTo(x, y - 2);
      c.lineTo(x, y + 2);
      c.stroke();
    }
}
export function environment(mode: Weather) {
  const t = canvasTexture(2048, 1024, (c) => {
    const w = 2048,
      h = 1024,
      r = seeded(402),
      day = mode === 'droplet';
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, day ? '#839fb7' : '#293c53');
    g.addColorStop(0.28, day ? '#7596b2' : '#526981');
    g.addColorStop(0.45, '#9dacbc');
    g.addColorStop(0.495, '#dfded2');
    g.addColorStop(0.53, '#697786');
    g.addColorStop(0.65, '#21303e');
    g.addColorStop(0.8, '#485461');
    g.addColorStop(1, '#929d9f');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2900; i++) {
      c.fillStyle = 'rgba(255,255,245,' + r() * 0.8 + ')';
      const sz = r() * 2 + 0.5;
      c.fillRect(r() * w, r() * 0.45 * h, sz, sz);
    }
    for (let j = 0; j < 4; j++) {
      c.beginPath();
      c.moveTo(0, 570);
      for (let x = 0; x <= w; x += 3) {
        c.lineTo(x, 496 + j * 15 - ridge((x / w) * 4, j + 16) * 70);
      }
      c.lineTo(w, 590);
      c.lineTo(0, 590);
      c.fillStyle = ['#8699aa', '#bfc9cf', '#485665', '#26323b'][j];
      c.fill();
    }
    for (let i = 0; i < 430; i++) {
      let x = r() * w,
        y = 550 + r() * 47,
        sz = 4 + r() * 16;
      c.fillStyle = '#273540';
      c.beginPath();
      c.moveTo(x, y - sz);
      c.lineTo(x + sz * 0.3, y);
      c.lineTo(x - sz * 0.3, y);
      c.fill();
    }
    // Elongated moonlit cloud bands and low snowfields define the mercury reflection.
    for (let j = 0; j < 7; j++) {
      let x = j * 340 + 20,
        y = 282 + 58 * Math.sin(j * 2.4);
      c.save();
      c.translate(x, y);
      c.rotate(-0.18 + j * 0.035);
      const gr = c.createLinearGradient(0, -19, 0, 20);
      gr.addColorStop(0, 'rgba(230,241,250,0)');
      gr.addColorStop(0.46, '#e1e9ee');
      gr.addColorStop(0.58, '#c0d1df');
      gr.addColorStop(1, 'rgba(184,204,220,0)');
      c.fillStyle = gr;
      c.beginPath();
      c.ellipse(0, 0, 165 + j * 8, 20, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  });
  t.mapping = T.EquirectangularReflectionMapping;
  return t;
}
export function makeDroplet() {
  const g = group(),
    shape = group(g);
  const profile: T.Vector2[] = [];
  const r = 1.75;
  for (let i = 0; i <= 44; i++) {
    let a = -Math.PI / 2 + (i * Math.PI) / 88;
    profile.push(new T.Vector2(Math.max(0, r * Math.cos(a)), r * Math.sin(a)));
  }
  for (let k = 1; k <= 104; k++) {
    let u = k / 104;
    profile.push(
      new T.Vector2(r * Math.pow(1 - u, 1.16) * (1 + 1.16 * u), 5.55 * u),
    );
  }
  const chrome = new T.MeshStandardMaterial({
    metalness: 1,
    roughness: 0.02,
    color: 0xe2e7ed,
    envMapIntensity: 1.52,
  });
  const ge = new T.LatheGeometry(profile, 192);
  shape.scale.setScalar(1.15);
  const probe = mesh(shape, ge, chrome);
  probe.castShadow = true;
  shape.rotation.set(-0.14, 0.16, -0.99);
  const halo = new T.MeshBasicMaterial({
    color: 0xa3dcff,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  ring(shape, [0, 5.4, 0], 0.36, 0.026, halo, 64);
  glow(shape, [0, 5.46, 0], 1.1, 0x8abfff, 0.5);
  const traces = group();
  const traceMaterial = new T.LineBasicMaterial({
    color: 0x9dddff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const trailGeom = new T.BufferGeometry().setFromPoints([
    new T.Vector3(),
    new T.Vector3(),
    new T.Vector3(),
    new T.Vector3(),
  ]);
  const trace = new T.Line(trailGeom, traceMaterial);
  trace.frustumCulled = false;
  traces.add(trace);
  const origin = new T.Vector3(-13.5, 30.65, -0.6);
  function update(time: number, p: number, age: number) {
    const home = origin.clone();
    home.y += Math.sin(time * 0.51) * 0.17 + p * 11.2;
    const b = home.clone().add(new T.Vector3(5.8, 0, 0)),
      c = b.clone().add(new T.Vector3(0, 2.9, 0));
    let a = 0;
    if (age >= 0 && age < 2.4) {
      let arr = [home, home, home, home];
      if (age < 0.19) {
        g.position.copy(home).lerp(b, age / 0.19);
        arr = [home, g.position, g.position, g.position];
      } else if (age < 0.36) {
        g.position.copy(b).lerp(c, (age - 0.19) / 0.17);
        arr = [home, b, g.position, g.position];
      } else {
        let f = clamp((age - 0.8) / 1.6);
        f = f * f * (3 - 2 * f);
        g.position.copy(c).lerp(home, f);
        arr = [home, b, c, c];
      }
      a = clamp(1 - age / 2);
      const attr = trailGeom.attributes.position;
      arr.forEach((v, i) => attr.setXYZ(i, v.x, v.y, v.z));
      attr.needsUpdate = true;
    } else g.position.copy(home);
    traceMaterial.opacity = a * 0.83;
    traces.visible = a > 0;
    shape.rotation.z = -0.99 + 0.025 * Math.sin(time * 0.23);
    halo.opacity = 0.45 + 0.12 * Math.sin(time * 2.2);
  }
  update(0, 0, -1);
  return { g, probe, chrome, traces, update };
}
export function makeSnow() {
  const r = seeded(1969),
    pos: number[] = [],
    size: number[] = [];
  for (let i = 0; i < 6900; i++) {
    pos.push((r() - 0.5) * 95, r() * 60 - 8, (r() - 0.5) * 80);
    size.push(0.4 + r() * 0.95);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new T.Float32BufferAttribute(size, 1));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      intensity: { value: 0 },
      pixels: { value: 1 },
    },
    vertexShader: `
 attribute float aSize;uniform float time;uniform float pixels;varying float vAlpha;
 void main(){
 vec3 p=position;
 p.x=mod(p.x+47.5+time*(5.3+1.7*aSize)+sin(time*.88+p.z*.45)*1.45,95.)-47.5;
 p.y=mod(p.y+8.-time*(2.9+aSize*1.6)+.38*cos(p.x*.19+time),60.)-8.;
 p.z+=sin(p.x*.15+time)*1.34;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
 float nearField=clamp((mv.z+100.)*.027,0.,1.);
 gl_PointSize=(1.6+aSize*3.6+nearField*3.3)*pixels;
 vAlpha=(.36+.54*nearField)*smoothstep(-.83,-.42,gl_Position.x/max(gl_Position.w,1e-5));
 }`,
    fragmentShader: `uniform float intensity;varying float vAlpha;void main(){
 vec2 uv=gl_PointCoord-.5;vec2 local=vec2(dot(uv,vec2(.82,.572)),dot(uv,vec2(-.572,.82))*2.65);
 float a=1.-smoothstep(.06,.50,length(local));gl_FragColor=vec4(.80,.89,.98,a*intensity*vAlpha);}`,
  });
  const s = new T.Points(geo, material);
  s.frustumCulled = false;
  return {
    s,
    update(t: number, w: Weather) {
      s.visible = w === 'blizzard';
      material.uniforms.time.value = t;
      material.uniforms.pixels.value = Math.min(
        1.7,
        Math.max(devicePixelRatio, 1.4),
      );
      material.uniforms.intensity.value = 0.88;
    },
  };
}
