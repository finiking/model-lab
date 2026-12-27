import * as T from 'three';
import {
  v3,
  geometry,
  tube,
  blob,
  join,
  tint,
  litMaterial,
  rng,
  common,
  shader,
  halo,
  uniforms,
} from './shared';

export function floorY(x: number, z: number) {
  return (
    -3.85 +
    0.055 * Math.sin(x * 1.3 + z * 0.45) +
    0.063 * Math.cos(z * 1.8 + x * 0.3) +
    0.19 * Math.exp(-((x + 3.1) ** 2 + (z + 2) ** 2) * 0.18) +
    0.043 * Math.sin(z * 6 + x * 1.8)
  );
}
function branch(a: T.Vector3, b: T.Vector3, ra: number, rb: number) {
  const d = b.clone().sub(a),
    g = new T.CylinderGeometry(rb, ra, d.length() * 1.05, 6, 1);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize()));
  const q = a.clone().lerp(b, 0.5);
  return g.translate(q.x, q.y, q.z);
}
export function reef() {
  const group = new T.Group(),
    r = rng(333);
  const islands = [
    [-3.34, -2.45, 1.2],
    [-3.71, -0.2, 0.85],
    [-2.16, -3.4, 1.0],
    [0.16, -3.67, 0.75],
    [2.42, -2.64, 1.2],
    [3.74, -0.87, 0.95],
    [3.73, 1.56, 0.68],
    [-3.62, 2.45, 0.54],
    [-1.83, 3.58, 0.33],
    [2.09, 3.53, 0.4],
  ];
  const p: number[] = [],
    idx: number[] = [],
    c: number[] = [];
  let sand = new T.Color('#b8b89c');
  const n = 88;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) {
      let x = (i / n) * 10 - 5,
        z = (j / n) * 10 - 5,
        y = floorY(x, z);
      p.push(x, y, z);
      const shade = islands.reduce(
        (dark, [xx, zz, radius]) =>
          Math.min(
            dark,
            1 -
              0.65 *
                Math.exp(-((x - xx - 0.12) ** 2 + (z - zz - 0.1) ** 2) / (radius * radius * 1.45)),
          ),
        1,
      );
      let v =
        (0.78 +
          0.11 * r() +
          0.09 * Math.sin(x * 2 + z * 0.9) +
          0.09 * Math.cos(x * 0.67 - z * 1.4)) *
        shade;
      c.push(sand.r * v, sand.g * v, sand.b * v);
      let k = i * (n + 1) + j;
      if (i < n && j < n) idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
    }
  const sandMaterial = litMaterial(
    '',
    `float h=noise3(L*72.);float ripple=sin(L.x*9.+L.z*12.+2.*sin(L.x*1.9+L.z*.6));c*=(.76+.25*h+.08*ripple)*(1.-.44*whaleShadow(P));c+=vec3(.33,.48,.36)*caustic(P)*(.35-.33*uNight);`,
  );
  const gs = [geometry(p, idx, c)];
  for (let side = 0; side < 4; side++) {
    const pts: number[] = [],
      id: number[] = [],
      cs: number[] = [];
    for (let i = 0; i <= n; i++) {
      let t = (i / n) * 10 - 5;
      let x = side === 0 ? -5 : side === 1 ? 5 : t,
        z = side === 2 ? -5 : side === 3 ? 5 : t;
      for (let k = 0; k < 2; k++) {
        pts.push(x, k ? floorY(x, z) : -4.16, z);
        const color = new T.Color(k ? '#b0bba5' : '#546968');
        cs.push(color.r, color.g, color.b);
      }
      if (i < n) {
        const k = i * 2;
        id.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    }
    gs.push(geometry(pts, id, cs));
  }
  group.add(new T.Mesh(join(gs), sandMaterial));
  const rocks: T.BufferGeometry[] = [],
    stems: T.BufferGeometry[] = [],
    lights: T.BufferGeometry[] = [];
  function crag(x: number, y: number, z: number, rx: number, h: number, rz: number, color: string) {
    let p: number[] = [],
      ids: number[] = [],
      cl: number[] = [],
      sides = 13,
      levels = 7;
    let shape = Array.from({ length: sides }, () => 0.66 + r() * 0.41),
      ph = r() * 6;
    let col = new T.Color(color);
    for (let j = 0; j <= levels; j++) {
      let f = j / levels,
        sc = [0.78, 1.04, 1.0, 0.89, 1.09, 1.04, 0.91, 0.36][j];
      for (let i = 0; i < sides; i++) {
        let a = (i / sides) * Math.PI * 2 + ph,
          rad = shape[i] * sc * (0.95 + 0.07 * Math.sin(i * 3 + j));
        let xx = Math.cos(a) * rx * rad,
          zz = Math.sin(a) * rz * rad;
        p.push(x + xx, y + h * f + 0.09 * Math.sin(i * 7.37 + ph) * h + xx * 0.05, z + zz);
        let k = 0.5 + f * 0.43 + 0.12 * r();
        cl.push(col.r * k, col.g * k, col.b * k);
        if (j < levels) {
          let l = j * sides + i,
            next = j * sides + ((i + 1) % sides);
          ids.push(l, l + sides, next, next, l + sides, next + sides);
        }
        if (j === levels && i > 1) ids.push(j * sides, j * sides + i, j * sides + i - 1);
      }
    }
    rocks.push(geometry(p, ids, cl));
  }
  // Rear canyon shelves are continuous cross sections, eroded at their exposed lip.
  for (const side of [-1, 1]) {
    const pp: number[] = [],
      idx: number[] = [],
      cc: number[] = [],
      steps = 37;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        x = side * (0.52 + 4.3 * t),
        y = floorY(x, -3.9) - 0.08;
      const h =
        (0.4 + 0.71 * Math.sin(t * 2.83) + 0.16 * Math.sin(x * 5.1)) *
        (0.78 + 0.22 * Math.sin(t * 7.2));
      const front = -3.15 + 0.38 * Math.sin(x * 1.56) + 0.34 * Math.sin(x * 2.7);
      const cross = [
        [front - 0.12, 0],
        [front + 0.13, h * 0.24],
        [front + 0.09, h * 0.34],
        [front - 0.15, h * 0.47],
        [front + 0.04, h * 0.52],
        [front - 0.01, h * 0.66],
        [front - 0.23, h * 0.74],
        [front - 0.14, h * 0.84],
        [front - 0.32, h],
        [-4.88, h * 0.95],
        [-4.88, 0],
      ];
      for (let j = 0; j < cross.length; j++) {
        const [z, dy] = cross[j];
        pp.push(x, y + dy + 0.024 * Math.sin(x * 6 + j * 0.65), z);
        const color = new T.Color(j >= 8 ? '#606e63' : j % 3 === 0 ? '#435654' : '#394b49');
        cc.push(color.r, color.g, color.b);
        if (i < steps && j + 1 < cross.length) {
          const k = i * cross.length + j,
            off = cross.length;
          if (side < 0) idx.push(k, k + off, k + 1, k + 1, k + off, k + off + 1);
          else idx.push(k, k + 1, k + off, k + 1, k + off + 1, k + off);
        }
      }
    }
    rocks.push(geometry(pp, idx, cc));
  }
  for (const [x, z, s] of islands) {
    for (let j = 0; j < 7; j++) {
      const a = r() * 6.28,
        d = j === 0 ? 0 : r() * s * 1.12,
        xx = T.MathUtils.clamp(x + d * Math.cos(a), -4.29, 4.29),
        zz = T.MathUtils.clamp(z + d * Math.sin(a), -4.22, 4.22),
        k = (j === 0 ? 1.18 : 0.4 + r() * 0.6) * s;
      const y = floorY(xx, zz);
      crag(xx, y - 0.1, zz, 0.42 + 0.74 * k, 0.26 + 0.62 * k, 0.34 + 0.59 * k, '#384d4e');
      if (k > 0.66) crag(xx + 0.05, y + 0.43 * k, zz, 0.77 * k, 0.33 * k, 0.68 * k, '#51635f');
    }
  }
  for (let i = 0; i < 260; i++) {
    const x = (r() - 0.5) * 9.7,
      z = (r() - 0.5) * 9.7,
      s = 0.014 + 0.1 * r() ** 2;
    rocks.push(
      tint(
        new T.DodecahedronGeometry(s).scale(1.3, 0.61, 1).translate(x, floorY(x, z) + s * 0.25, z),
        r() > 0.5 ? '#84958b' : '#616f6a',
      ),
    );
  }
  const stone = litMaterial(
    '',
    `float strata=sin((L.y+.07*noise3(L*4.)+.035*sin(L.x*3.4))*65.);float grit=noise3(L*55.);c*=1.-.32*whaleShadow(P);c*=.70+.12*strata+.31*grit+.18*noise3(L*8.);c+=vec3(.04,.20,.15)*smoothstep(.30,.85,n.y)*noise3(L*5.)*(1.-uNight);`,
  );
  group.add(new T.Mesh(join(rocks), stone));
  // Planar gorgonian fans, forked staghorns and tube sponges share the benthic current.
  function fan(
    x: number,
    y: number,
    z: number,
    height: number,
    angle: number,
    col: string,
    round: boolean,
  ) {
    const base = new T.Color(col);
    const cv = (px: number, py: number, pz: number) =>
      v3(
        x + Math.cos(angle) * px + Math.sin(angle) * pz,
        y + py,
        z - Math.sin(angle) * px + Math.cos(angle) * pz,
      );
    function grow(
      px: number,
      py: number,
      pz: number,
      a: number,
      len: number,
      depth: number,
      w: number,
    ) {
      const ex = px + Math.sin(a) * len,
        ey = py + Math.cos(a) * len,
        ez = pz + (r() - 0.42) * len * (round ? 1.05 : 0.28);
      const A = cv(px, py, pz),
        B = cv(ex, ey, ez);
      const color = base.clone().multiplyScalar(0.67 + (5 - depth) * 0.105 + r() * 0.17);
      stems.push(tint(branch(A, B, w, w * 0.64), color));
      if (depth === 0) {
        lights.push(tint(blob(B.x, B.y, B.z, w * 0.99, w * 2.4, w * 0.97), color));
        return;
      }
      grow(
        ex,
        ey,
        ez,
        a * 0.79 + (0.24 + r() * 0.52),
        len * (0.66 + r() * 0.15),
        depth - 1,
        w * 0.68,
      );
      grow(
        ex,
        ey,
        ez,
        a * 0.79 - (0.24 + r() * 0.52),
        len * (0.66 + r() * 0.15),
        depth - 1,
        w * 0.68,
      );
      if (round && depth === 3) grow(ex, ey, ez + 0.03, a * 0.28, len * 0.77, depth - 1, w * 0.68);
    }
    grow(0, 0, 0, (r() - 0.5) * 0.24, height * 0.34, 4, height * (round ? 0.042 : 0.025));
  }
  const garden = [
    [-3.64, 1.65, 1.48, '#ec8b64'],
    [-3.06, 2.9, 0.96, '#f2b17e'],
    [-3.94, -1.37, 1.49, '#6ba99d'],
    [-2.15, -2.63, 1.64, '#f0a685'],
    [-0.59, -3.63, 1.42, '#a98da7'],
    [1.16, -2.81, 1.29, '#e0b080'],
    [3.65, 1.18, 1.14, '#ec9b82'],
    [3.41, -0.44, 1.47, '#938fbd'],
    [2.96, 3.12, 0.9, '#b185b9'],
    [-1.44, 3.95, 0.56, '#e9b18b'],
  ];
  for (const [xx, zz, hh, col] of garden) {
    let x = Number(xx),
      z = Number(zz),
      h = Number(hh);
    for (let j = 0; j < 3; j++) {
      let a = r() * 6.28,
        d = j ? r() * 0.53 : 0,
        ax = x + Math.cos(a) * d,
        az = z + Math.sin(a) * d;
      fan(
        ax,
        floorY(ax, az) + 0.07,
        az,
        h * (j ? 0.5 + r() * 0.37 : 1),
        j ? r() * 3.14 : -0.34 + r() * 0.8,
        String(col),
        j !== 0,
      );
    }
  }
  for (let j = 0; j < 22; j++) {
    let island = islands[j % islands.length],
      x = island[0] + (r() - 0.5),
      z = island[1] + (r() - 0.5);
    for (let k = 0; k < 7; k++) {
      let xx = x + (r() - 0.5) * 0.35,
        zz = z + (r() - 0.5) * 0.35,
        y = floorY(xx, zz) + 0.05,
        h = 0.22 + r() * 0.37,
        w = 0.032 + r() * 0.055;
      let top = v3(xx + 0.05 * (r() - 0.5), y + h, zz + 0.06 * (r() - 0.5));
      stems.push(tint(branch(v3(xx, y, zz), top, w * 0.65, w), j % 2 ? '#d2a27d' : '#61968b'));
      const ring = new T.TorusGeometry(w * 0.86, w * 0.16, 5, 12)
        .rotateX(Math.PI / 2)
        .translate(top.x, top.y + 0.002, top.z);
      lights.push(tint(ring, j % 2 ? '#e6c09b' : '#79c4b7'));
    }
  }
  // A pair of reticulate gorgonians grows in branching sheets on the canyon rim.
  function seaFan(x: number, y: number, z: number, size: number, angle: number, col: string) {
    const vec = (a: number, t: number) => {
      const xx = Math.sin(a) * size * t * (0.76 + 0.3 * t),
        yy = Math.cos(a * 0.68) * size * t,
        zz = 0.12 * Math.sin(a * 2.1 + t * 4.4) * t + 0.12 * t * t;
      return v3(
        x + xx * Math.cos(angle) + zz * Math.sin(angle),
        y + yy,
        z - xx * Math.sin(angle) + zz * Math.cos(angle),
      );
    };
    const pigment = new T.Color(col);
    const n = 22;
    for (let j = 0; j <= n; j++) {
      let a = (j / n - 0.5) * 2.58;
      const pts: T.Vector3[] = [];
      for (let i = 0; i <= 12; i++)
        pts.push(
          vec(
            a + 0.018 * Math.sin(i * 2.1 + j),
            (i / 12) * (0.88 + 0.1 * Math.cos(a * 2) + 0.05 * Math.sin(j * 1.8)),
          ),
        );
      for (let i = 1; i < pts.length; i++)
        stems.push(
          tint(
            branch(
              pts[i - 1],
              pts[i],
              (0.025 - (0.016 * i) / 12) * size,
              (0.023 - (0.016 * i) / 12) * size,
            ),
            pigment,
          ),
        );
      for (let i = 3; i < 12; i++) {
        if (j === n || r() < 0.23) continue;
        const f = (i + r() * 0.65) / 12;
        const A = vec(a, f * 0.91),
          B = vec(a + 2.58 / n, (f + 0.048) * 0.91);
        stems.push(
          tint(
            branch(A, B, size * 0.007, size * 0.006),
            pigment.clone().multiplyScalar(0.8 + r() * 0.4),
          ),
        );
      }
    }
  }
  seaFan(-3.56, -3.65, 1.96, 1.38, -0.21, '#db876c');
  seaFan(3.49, -3.53, 0.41, 1.16, -0.6, '#ba7a95');
  seaFan(-1.79, -3.41, -3.2, 1.34, 0.78, '#d2a17f');
  const kelpP: number[] = [],
    kelpI: number[] = [],
    kelpC: number[] = [];
  for (let clump = 0; clump < 55; clump++) {
    const island = islands[clump % islands.length],
      cx = island[0] + (r() - 0.5) * 1.5,
      cz = island[1] + (r() - 0.5) * 1.5;
    for (let k = 0; k < 11; k++) {
      let a = r() * 6.28,
        d = r() * 0.25,
        x = T.MathUtils.clamp(cx + Math.cos(a) * d, -4.81, 4.81),
        z = T.MathUtils.clamp(cz + Math.sin(a) * d, -4.82, 4.82),
        y = floorY(x, z) - 0.02,
        h = 0.15 + r() * 0.48,
        w = 0.015 + r() * 0.042,
        bend = 0.13 + r() * 0.31,
        base = kelpP.length / 3,
        color = new T.Color(k % 3 ? '#518a77' : '#82a386');
      for (let j = 0; j <= 7; j++) {
        let t = j / 7,
          b = t * t * bend,
          fw = w * (0.34 + 0.82 * Math.sin(t * 2.9)) * (1 - t * 0.96);
        for (const s of [-1, 1]) {
          kelpP.push(
            x + Math.cos(a) * b + Math.sin(a) * fw * s + 0.038 * Math.sin(t * 4.7) * t,
            y + h * t,
            z + Math.sin(a) * b - Math.cos(a) * fw * s,
          );
          let l = 0.55 + t * 0.62;
          kelpC.push(color.r * l, color.g * l, color.b * l);
        }
        if (j < 7) {
          const id = base + j * 2;
          kelpI.push(id, id + 1, id + 2, id + 1, id + 3, id + 2);
        }
      }
    }
  }
  stems.push(geometry(kelpP, kelpI, kelpC));
  const sway = 'p.x+=.023*sin(uTime*1.16+p.z*2.+p.y*2.)*smoothstep(-3.9,-2.3,p.y);';
  group.add(
    new T.Mesh(join(stems), litMaterial(sway, 'c+=C*(.19+.52*uNight)+C*pulse(P);')),
    new T.Mesh(join(lights), litMaterial(sway, 'c+=C*(.52+1.65*uNight+1.6*pulse(P));')),
  );
  const vent = v3(2.6, -3.63, -1.8);
  const chim: T.BufferGeometry[] = [],
    fiss: T.BufferGeometry[] = [];
  for (let j = 0; j < 5; j++) {
    let x = vent.x + (j ? 0.5 * Math.cos(j * 1.8) : 0),
      z = vent.z + (j ? 0.43 * Math.sin(j * 1.8) : 0),
      h = j ? 0.69 + r() * 0.6 : 1.72,
      w = j ? 0.19 : 0.31;
    let pts: T.Vector2[] = [];
    for (let q = 0; q < 16; q++) {
      let t = q / 15;
      pts.push(
        new T.Vector2(
          w * (1.38 - 0.67 * t + 0.2 * Math.sin(t * 16) + 0.12 * Math.cos(q * 2.7)),
          t * h,
        ),
      );
    }
    pts.push(new T.Vector2(w * 0.5, h - 0.03), new T.Vector2(w * 0.43, h - 0.25));
    chim.push(tint(new T.LatheGeometry(pts, 13).translate(x, vent.y, z), '#404c4e'));
    for (let k = 0; k < 3; k++) {
      let a = k * 2.1 + 0.4,
        points: T.Vector3[] = [];
      for (let q = 0; q < 8; q++) {
        let t = 0.23 + q * 0.1,
          b = a + 0.11 * Math.sin(q * 2.3),
          rr = w * (1.38 - 0.67 * t + 0.21 * Math.sin(t * 16) + 0.12);
        points.push(v3(x + rr * Math.cos(b), vent.y + t * h, z + rr * Math.sin(b)));
      }
      fiss.push(tube(points, 0.012, 15, 4));
    }
    fiss.push(
      new T.TorusGeometry(w * 0.56, 0.021, 6, 16)
        .rotateX(Math.PI / 2)
        .translate(x, vent.y + h - 0.029, z),
    );
  }
  group.add(
    new T.Mesh(join(chim), stone),
    new T.Mesh(join(fiss), new T.MeshBasicMaterial({ color: 0xff974c })),
  );
  const ember = halo(0xff793b, 1.17, 0.38);
  ember.position.copy(vent).y += 1.66;
  group.add(ember);
  return { group, vent: vent.add(v3(0, 1.73, 0)) };
}

export function submersible() {
  const group = new T.Group(),
    solid: T.BufferGeometry[] = [],
    glow: T.BufferGeometry[] = [];
  solid.push(
    tint(blob(0.23, 0, 0, 0.54, 0.285, 0.29), '#d9a42c'),
    tint(blob(0.53, 0, 0, 0.27, 0.22, 0.22), '#3f5556'),
  );
  const center = v3(-0.27, 0.06, 0);
  const dome = new T.Mesh(
    new T.SphereGeometry(0.345, 32, 22),
    new T.MeshPhongMaterial({
      color: 0x9adfd6,
      specular: 0xe5ffff,
      shininess: 110,
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
    }),
  );
  dome.position.copy(center);
  group.add(dome);
  for (let j = 0; j < 3; j++) {
    let g = new T.TorusGeometry(0.342, 0.016, 7, 46);
    if (j === 0) g.rotateX(Math.PI / 2);
    if (j === 1) g.rotateY(Math.PI / 2);
    solid.push(tint(g.translate(center.x, center.y, 0), '#e1b944'));
  }
  solid.push(tint(blob(-0.19, -0.02, 0, 0.15, 0.14, 0.2), '#414746'));
  glow.push(blob(-0.33, 0.02, 0.13, 0.12, 0.044, 0.034));
  for (let s of [-1, 1]) {
    solid.push(
      tint(
        tube(
          [
            v3(-0.54, -0.29, s * 0.3),
            v3(-0.57, -0.36, s * 0.3),
            v3(0.33, -0.36, s * 0.3),
            v3(0.51, -0.29, s * 0.3),
          ],
          0.028,
        ),
        '#c7ac54',
      ),
      tint(branch(v3(0.24, -0.19, s * 0.17), v3(0.3, -0.36, s * 0.31), 0.022, 0.022), '#647476'),
      tint(branch(v3(-0.3, -0.16, s * 0.18), v3(-0.37, -0.35, s * 0.29), 0.022, 0.022), '#647476'),
    );
    solid.push(tint(blob(-0.45, -0.1, s * 0.235, 0.091, 0.075, 0.075), '#556965'));
    glow.push(blob(-0.517, -0.102, s * 0.235, 0.028, 0.057, 0.055));
  }
  for (const side of [-1, 1]) {
    solid.push(tint(blob(0.22, -0.17, side * 0.27, 0.39, 0.075, 0.085), '#c6a747'));
    solid.push(
      tint(
        tube(
          [
            v3(-0.47, -0.16, side * 0.23),
            v3(-0.16, -0.23, side * 0.33),
            v3(0.48, -0.19, side * 0.27),
          ],
          0.019,
        ),
        '#8e9c98',
      ),
    );
    for (let j = 0; j < 6; j++) {
      const x = -0.05 + j * 0.082;
      solid.push(tint(blob(x, 0.035, side * 0.279, 0.011, 0.013, 0.009), '#5e6254'));
    }
  }
  solid.push(
    tint(blob(-0.23, -0.09, 0.01, 0.12, 0.09, 0.18), '#2a3838'),
    tint(blob(-0.17, 0.05, -0.04, 0.046, 0.14, 0.14), '#5b5d4b'),
  );
  const band = new T.TorusGeometry(0.272, 0.016, 7, 38)
    .rotateY(Math.PI / 2)
    .scale(1, 0.98, 1.06)
    .translate(0.34, 0, 0);
  solid.push(tint(band, '#767d6c'));
  solid.push(tint(branch(v3(0.18, 0.21, 0), v3(0.18, 0.49, 0), 0.033, 0.024), '#d4b147'));
  glow.push(blob(0.18, 0.49, 0, 0.045, 0.026, 0.045));
  group.add(
    new T.Mesh(
      join(solid),
      litMaterial(
        '',
        'c+=C*(.07+.21*uNight);c+=vec3(.25,.29,.22)*pow(max(0.,dot(normalize(n),normalize(normalize(cameraPosition-P)+vec3(-.32,.87,.37)))),30.);',
      ),
    ),
    new T.Mesh(join(glow), new T.MeshBasicMaterial({ color: 0xffe2a1 })),
  );
  const cabin = halo(0xffd17b, 0.73, 0.34);
  cabin.position.set(-0.28, 0, 0.02);
  group.add(cabin);
  const prop = new T.Group();
  prop.position.x = 0.78;
  for (let j = 0; j < 3; j++) {
    const g = blob(0, 0.12, 0, 0.032, 0.14, 0.056).rotateX((j * 2 * Math.PI) / 3);
    prop.add(new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x849794 })));
  }
  group.add(prop);
  const cage = new T.Mesh(
    new T.TorusGeometry(0.23, 0.025, 8, 30).rotateY(Math.PI / 2),
    new T.MeshStandardMaterial({ color: 0x586b6b }),
  );
  cage.position.x = 0.78;
  group.add(cage);
  const beams = new T.Group();
  for (let s of [-1, 1]) {
    const cone = shader(
      common +
        `varying vec2 U;void main(){U=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      common +
        `varying vec2 U;void main(){float a=pow(U.y,1.9)*(.026+uNight*.22);gl_FragColor=vec4(.85,.88,.61,a);}`,
      { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending },
    );
    const beam = new T.Mesh(
      new T.ConeGeometry(0.43, 2.5, 32, 1, true).translate(0, -1.25, 0),
      cone,
    );
    beam.rotation.z = -1.42;
    beam.rotation.order = 'YXZ';
    beam.rotation.y = s * 0.14;
    beam.rotation.x = s * 0.06;
    beam.position.set(-0.51, -0.105, s * 0.235);
    beams.add(beam);
  }
  group.add(beams);
  group.position.set(1.08, -2.51, 2.53);
  group.rotation.y = 0.17;
  return {
    group,
    update: (t: number) => {
      prop.rotation.x = t * 12;
      group.position.y = -2.53 + Math.sin(t * 0.59) * 0.085;
      group.rotation.y = 0.16 + 0.31 * Math.sin(t * 0.31);
      group.rotation.z = 0.044 * Math.sin(t * 0.72);
      group.updateWorldMatrix(true, false);
      uniforms.uLamp.value.set(-0.51, -0.1, 0).applyMatrix4(group.matrixWorld);
      uniforms.uBeam.value.set(-1, -0.19, 0.015).transformDirection(group.matrixWorld);
    },
  };
}
