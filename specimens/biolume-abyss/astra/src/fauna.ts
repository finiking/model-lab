import * as T from 'three';
import { common, shader, v3, geometry, join, tint, blob, tube, rng, halo } from './shared';

export function jellyColony() {
  const group = new T.Group(),
    r = rng(33);
  const locations = [
    [-3.54, -0.98, 2.88, 0.54],
    [-2.83, -1.75, 2.07, 0.34],
    [-3.59, -1.44, 0.44, 0.42],
    [-2.18, -0.96, -1.75, 0.36],
    [2.55, -0.8, 2.85, 0.48],
    [3.63, -1.36, 2.23, 0.36],
    [3.09, -1.9, 0.73, 0.29],
    [1.83, -1.37, -2.5, 0.45],
    [0.58, -2.06, 3.12, 0.28],
    [-0.34, -1.71, -3.16, 0.34],
  ];
  const animals: T.Group[] = [];
  const jellyVertex =
    common +
    `uniform float phase;varying vec3 P,N,L;varying vec2 U;void main(){L=position;U=uv;float t=uTime*1.76+phase;float bell=sin(t);vec3 p=position;float s=smoothstep(-.05,.15,p.y);
 p.xz*=1.+.105*bell*(1.-.68*s);p.y+=.092*bell*s;
 float lag=max(0.,-p.y);p.x+=lag*.135*sin(lag*2.1+t*.68)+lag*lag*.063;p.z+=lag*.1*cos(lag*2.9+t*.57);
 vec4 w=modelMatrix*vec4(p,1.);P=w.xyz;N=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
  const bellMat = shader(
    jellyVertex,
    common +
      `uniform vec3 ink;uniform float phase;varying vec3 P,N,L;varying vec2 U;
 void main(){float rim=pow(1.-abs(dot(normalize(N),normalize(cameraPosition-P))),1.7);float a=atan(L.z,L.x);float rib=pow(.5+.5*cos(a*24.+.45*sin(U.y*6.)),16.)*smoothstep(0.,.16,length(L.xz));float edge=pow(U.y,9.);float core=pow(max(0.,1.-length(L.xz)*1.5),2.);
 vec3 c=mix(ink,vec3(.98,.92,1.),.23)*(.73+rim*.53+rib*.40)+vec3(.64,.56,.76)*(rib*.55+edge*.56)+core*vec3(.94,.48,.37);
 float f=pulse(P);c+=f*.62;c+=uNight*ink*.35;
 gl_FragColor=vec4(c,.35+rim*.44+rib*.18+edge*.20+f*.22);}`,
    { transparent: true, side: T.DoubleSide, depthWrite: false },
  );
  const tissueMat = shader(
    jellyVertex,
    common +
      `uniform vec3 ink;varying vec3 P,N,L;varying vec2 U;void main(){float depth=clamp(1.+L.y*.29,.1,1.);float gonad=smoothstep(-.05,.24,L.y);vec3 c=mix(ink,vec3(1.,.69,.59),gonad*.75);
 gl_FragColor=vec4(c*(.70+.24*abs(normalize(N).y)+.30*uNight)+pulse(P)*.6,.28+.46*depth);}`,
    { transparent: true, depthWrite: false, side: T.DoubleSide },
  );
  const geos: T.BufferGeometry[] = [];
  const points: number[] = [],
    ix: number[] = [],
    uv: number[] = [];
  for (let i = 0; i <= 20; i++)
    for (let j = 0; j <= 72; j++) {
      const f = i / 20,
        a = (j / 72) * Math.PI * 2,
        b = f * 1.78,
        rad = Math.sin(b) * (0.95 + 0.024 * Math.cos(a * 24) * f * f);
      points.push(
        rad * Math.cos(a),
        0.68 * Math.cos(b) + 0.038 * Math.cos(a * 24) * f ** 6,
        rad * Math.sin(a),
      );
      uv.push(j / 72, f);
      const k = i * 73 + j;
      if (j < 72 && i < 20) ix.push(k, k + 1, k + 73, k + 1, k + 74, k + 73);
    }
  const bell = geometry(points, ix, undefined, uv);
  for (let j = 0; j < 30; j++) {
    const a = (j / 30) * 2 * Math.PI,
      len = 0.83 + r() * 1.35,
      pts: T.Vector3[] = [];
    for (let k = 0; k < 12; k++) {
      let t = k / 11;
      const rr = 0.924 * (1 - 0.2 * t);
      pts.push(
        v3(
          Math.cos(a) * rr + 0.075 * t * Math.sin(t * 7 + a),
          -0.12 - t * len,
          Math.sin(a) * rr + 0.07 * t * Math.cos(t * 8 + a),
        ),
      );
    }
    geos.push(tube(pts, 0.009 + r() * 0.008, 18, 4));
  }
  for (let j = 0; j < 4; j++) {
    let a = (j / 4) * 2 * Math.PI;
    geos.push(blob(Math.cos(a) * 0.25, 0.19, Math.sin(a) * 0.25, 0.22, 0.18, 0.18));
    const p: number[] = [],
      id: number[] = [];
    for (let k = 0; k <= 38; k++) {
      let t = k / 38,
        b = a + t * 3.2;
      let width = (0.13 + 0.07 * Math.sin(t * 29)) * (1 - t * 0.84);
      for (const s of [-1, 1])
        p.push(
          Math.cos(b) * (0.21 + width * s) + 0.12 * Math.sin(t * 7),
          0.15 - t * 1.7,
          Math.sin(b) * (0.21 + width * s) + 0.07 * Math.cos(t * 7),
        );
      if (k < 38) {
        let u = k * 2;
        id.push(u, u + 1, u + 2, u + 2, u + 1, u + 3);
      }
    }
    geos.push(geometry(p, id));
  }
  const tissue = join(geos);
  locations.forEach(([x, y, z, size], i) => {
    const root = new T.Group();
    root.position.set(x, y, z);
    root.scale.setScalar(size);
    root.rotation.z = (r() - 0.5) * 0.35;
    const ink = new T.Color(i % 3 === 0 ? '#ff9fea' : i % 3 === 1 ? '#c7a3ff' : '#99d9ff');
    for (const [geo, template] of [
      [bell, bellMat],
      [tissue, tissueMat],
    ] as const) {
      const m = shader(template.vertexShader, template.fragmentShader, {
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
      });
      m.uniforms.phase = { value: i * 2.41 };
      m.uniforms.ink = { value: ink };
      root.add(new T.Mesh(geo, m));
    }
    const glow = halo(ink, 3.3, 0.25);
    glow.position.y = 0.14;
    root.add(glow);
    group.add(root);
    animals.push(root);
  });
  bellMat.dispose();
  tissueMat.dispose();
  return {
    group,
    update: (t: number) =>
      animals.forEach((a, i) => {
        a.position.y =
          locations[i][1] +
          0.14 * Math.sin(t * 0.63 + i * 2.41) +
          0.057 * Math.sin(t * 1.76 + i * 2.41);
        a.position.x = locations[i][0] + 0.15 * Math.sin(t * 0.29 + i);
        a.rotation.y = 0.2 * Math.sin(t * 0.34 + i);
      }),
  };
}

export function sardines() {
  const count = 360,
    r = rng(901);
  const fishP: number[] = [],
    fishI: number[] = [],
    fishC: number[] = [];
  const sections = [
    [-0.122, 0.007, 0.006],
    [-0.093, 0.014, 0.011],
    [-0.056, 0.027, 0.018],
    [0.015, 0.031, 0.023],
    [0.073, 0.025, 0.02],
    [0.112, 0.014, 0.014],
    [0.134, 0.003, 0.004],
  ];
  for (let i = 0; i < sections.length; i++) {
    const [x, h, w] = sections[i];
    for (let j = 0; j <= 16; j++) {
      const a = (j / 16) * Math.PI * 2,
        y = Math.sin(a);
      fishP.push(x, h * y, w * Math.cos(a));
      const c = new T.Color('#a8c6c7')
        .lerp(new T.Color('#486f83'), T.MathUtils.smoothstep(y, 0.06, 0.54))
        .lerp(new T.Color('#d0d8c8'), T.MathUtils.smoothstep(-y, 0.14, 0.8));
      const stripe = 1 - 0.2 * Math.exp(-((y - 0.04) ** 2) / 0.012);
      fishC.push(c.r * stripe, c.g * stripe, c.b * stripe);
      if (i < sections.length - 1 && j < 16) {
        const k = i * 17 + j;
        fishI.push(k, k + 17, k + 1, k + 1, k + 17, k + 18);
      }
    }
  }
  const body = geometry(fishP, fishI, fishC),
    tail = tint(
      geometry(
        [-0.106, 0, 0, -0.174, 0.049, 0, -0.149, 0, 0, -0.174, -0.046, 0],
        [0, 1, 2, 0, 2, 3],
      ),
      '#799ba8',
    );
  const dorsal = tint(
    geometry([-0.038, 0.025, 0, -0.061, 0.048, 0, 0.012, 0.031, 0], [0, 1, 2]),
    '#5c7886',
  );
  const parts = [body, tail, dorsal];
  for (const side of [-1, 1]) {
    parts.push(
      tint(
        new T.SphereGeometry(1, 6, 4)
          .scale(0.006, 0.006, 0.003)
          .translate(0.087, 0.005, side * 0.016),
        '#0b2933',
      ),
      tint(
        geometry(
          [0.043, -0.006, side * 0.021, 0.009, -0.023, side * 0.034, 0.001, -0.01, side * 0.021],
          [0, 1, 2],
        ),
        '#819ba0',
      ),
    );
  }
  const g = join(parts);
  const m = shader(
    common +
      `varying vec3 P,N,C;varying float seed;void main(){vec3 p=position;seed=fract(float(gl_InstanceID)*.618034);p.z+=smoothstep(.02,.18,-p.x)*.042*sin(uTime*13.+seed*37.+p.x*27.);
 vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);P=w.xyz;N=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);C=color;gl_Position=projectionMatrix*viewMatrix*w;}`,
    common +
      `varying vec3 P,N,C;varying float seed;void main(){vec3 n=normalize(N),v=normalize(cameraPosition-P);
 float glint=pow(max(0.,dot(n,normalize(v+normalize(vec3(-.4,1.,.65))))),8.);float silver=.40+.4*abs(n.z)+.32*max(0.,n.y);vec3 c=C*(silver+glint*.8)*(.80+seed*.4);c*=mix(vec3(.8,1.,1.03),vec3(.06,.14,.22),uNight);c+=vec3(.12,.75,.83)*pulse(P);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    { vertexColors: true, side: T.DoubleSide },
  );
  const mesh = new T.InstancedMesh(g, m, count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const pos: T.Vector3[] = [],
    vel: T.Vector3[] = [],
    next: T.Vector3[] = [],
    sizes: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2,
      d = Math.sqrt(r());
    pos.push(
      v3(1.43 + 2.3 * d * Math.cos(a), 1.69 + (r() - 0.5) * 1.77, -0.82 + 1.51 * d * Math.sin(a)),
    );
    vel.push(v3(-Math.sin(a), 0.08 * (r() - 0.5), Math.cos(a)).multiplyScalar(0.7));
    next.push(v3());
    sizes.push(0.59 + r() * 0.46);
  }
  const obj = new T.Object3D(),
    dir = v3(),
    rep = v3(),
    ali = v3(),
    coh = v3(),
    f = v3(),
    delta = v3();
  let accumulated = 0;
  function step(
    t: number,
    dt: number,
    whale: T.Vector3,
    heading: T.Vector3,
    radius: number,
    origin: T.Vector3,
    offset: number,
  ) {
    const buckets = new Map<number, number[]>(),
      key = (x: number, y: number, z: number) => (x + 32) * 4096 + (y + 32) * 64 + z + 32;
    const cell = 0.76,
      cx = 1.3 + 0.7 * Math.sin(t * 0.13),
      cy = 1.53 + 0.38 * Math.sin(t * 0.19),
      cz = -0.86 + 0.6 * Math.sin(t * 0.12);
    for (let i = 0; i < count; i++) {
      const p = pos[i],
        k = key(Math.floor(p.x / cell), Math.floor(p.y / cell), Math.floor(p.z / cell));
      let b = buckets.get(k);
      if (!b) buckets.set(k, (b = []));
      b.push(i);
    }
    for (let i = 0; i < count; i++) {
      const p = pos[i],
        v = vel[i];
      let total = 0;
      rep.set(0, 0, 0);
      ali.set(0, 0, 0);
      coh.set(0, 0, 0);
      const qx = Math.floor(p.x / cell),
        qy = Math.floor(p.y / cell),
        qz = Math.floor(p.z / cell);
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++)
          for (let z = -1; z <= 1; z++) {
            const b = buckets.get(key(qx + x, qy + y, qz + z));
            if (!b) continue;
            for (const j of b) {
              if (j === i) continue;
              let d = p.distanceToSquared(pos[j]);
              if (d > 0.57) continue;
              total++;
              ali.add(vel[j]);
              coh.add(pos[j]);
              if (d < 0.098) rep.addScaledVector(delta.subVectors(p, pos[j]), 1 / (d + 0.005));
            }
          }
      f.copy(rep).multiplyScalar(0.17);
      if (total) {
        f.addScaledVector(ali.multiplyScalar(1 / total).sub(v), 0.8);
        f.addScaledVector(coh.multiplyScalar(1 / total).sub(p), 0.72);
      }
      const dx = p.x - cx,
        dz = p.z - cz;
      f.x += -dx * 0.38 - dz * 0.59;
      f.z += -dz * 0.66 + dx * 0.37;
      f.y += (cy - p.y) * 0.66 + Math.sin(t * 0.9 + i * 0.13) * 0.19;
      delta.copy(p).sub(whale);
      const longitudinal = T.MathUtils.clamp(delta.dot(heading), -2.75, 2.85);
      delta.addScaledVector(heading, -longitudinal);
      const wd = delta.length(),
        clearance = 1.12 - 0.07 * longitudinal;
      if (wd < clearance) f.addScaledVector(delta, ((clearance - wd) * 6.8) / (wd + 0.01));
      delta.copy(p);
      delta.y += offset;
      delta.sub(origin);
      if (radius > 0 && Math.abs(delta.length() - radius) < 0.84)
        f.addScaledVector(delta.normalize(), 9);
      for (const k of ['x', 'y', 'z'] as const) {
        const limit = k === 'y' ? 3.4 : 4.42;
        if (Math.abs(p[k]) > limit) f[k] -= Math.sign(p[k]) * (Math.abs(p[k]) - limit) * 8;
      }
      next[i]
        .copy(v)
        .addScaledVector(f, dt)
        .clampLength(0.48, radius > 0 ? 2.32 : 1.36);
    }
    for (let i = 0; i < count; i++) {
      vel[i].copy(next[i]);
      pos[i].addScaledVector(vel[i], dt);
      // The soft field normally turns the school well before the boundary. A point-blank
      // pulse against a pane can still push an individual into contact with the glass.
      for (const axis of ['x', 'z'] as const) {
        if (Math.abs(pos[i][axis]) > 4.79) {
          const inward = -Math.sign(pos[i][axis]);
          pos[i][axis] = -inward * 4.79;
          vel[i][axis] = inward * Math.abs(vel[i][axis]) * 0.34;
        }
      }
    }
  }
  return {
    mesh,
    update: (
      t: number,
      dt: number,
      w: T.Vector3,
      heading: T.Vector3,
      rad: number,
      o: T.Vector3,
      offset: number,
    ) => {
      accumulated += dt;
      if (accumulated >= 1 / 30) {
        step(t, Math.min(0.085, accumulated), w, heading, rad, o, offset);
        accumulated = 0;
      }
      for (let i = 0; i < count; i++) {
        obj.position.copy(pos[i]);
        dir.copy(vel[i]).normalize();
        obj.rotation.set(
          0.13 * Math.sin(t * 0.75 + i * 1.5),
          Math.atan2(-dir.z, dir.x),
          Math.asin(dir.y),
          'YXZ',
        );
        obj.scale.setScalar(sizes[i]);
        obj.updateMatrix();
        mesh.setMatrixAt(i, obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
