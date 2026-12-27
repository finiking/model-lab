import * as T from 'three';
import { hash, noiseGL, sunDir } from './environment';

type P = { x: number; z: number };
type Piece = {
  x: number;
  z: number;
  start: number;
  end: number;
  dx: number;
  dz: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  ax: number;
  az: number;
  wx: number;
  wz: number;
  phase: number;
};
type Cell = {
  x: number;
  z: number;
  parts: Piece[];
  split: boolean;
  ridge: boolean;
  thickness: number;
};
type Tile = {
  mesh: T.Mesh;
  rest: Float32Array;
  arr: Float32Array;
  cells: Cell[];
  ix: number;
  iz: number;
};
const spacing = 4.8,
  size = 6,
  span = spacing * size;
function seed(i: number, j: number): P {
  return {
    x: (i + 0.13 + 0.74 * hash(i, j)) * spacing,
    z: (j + 0.13 + 0.74 * hash(j + 465, i + 34)) * spacing,
  };
}
function voronoi(i: number, j: number, p: P) {
  let poly: P[] = [
    { x: -7, z: -7 },
    { x: 7, z: -7 },
    { x: 7, z: 7 },
    { x: -7, z: 7 },
  ];
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) {
      if (!dx && !dz) continue;
      const n = seed(i + dx, j + dz),
        x = n.x - p.x,
        z = n.z - p.z,
        lim = (x * x + z * z) / 2;
      const out: P[] = [];
      let prev = poly[poly.length - 1],
        da = prev.x * x + prev.z * z - lim;
      for (const cur of poly) {
        const db = cur.x * x + cur.z * z - lim;
        if (da < 0 !== db < 0) {
          const f = da / (da - db);
          out.push({ x: prev.x + (cur.x - prev.x) * f, z: prev.z + (cur.z - prev.z) * f });
        }
        if (db <= 0) out.push(cur);
        prev = cur;
        da = db;
      }
      poly = out;
    }
  return poly;
}
export function createIce(scene: T.Scene) {
  const group = new T.Group();
  scene.add(group);
  const tiles = new Map<string, Tile>();
  let prevKey = '';
  let ridge: { x: number; z: number; h: number } | null = null;
  const u = {
    night: { value: 0 },
    tm: { value: 0 },
    heading: { value: 0 },
    sun: { value: sunDir },
    travel: { value: new T.Vector2() },
  };
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: u,
    vertexShader: `
 attribute vec3 iceInfo;attribute vec2 grainUV;varying vec3 info;varying vec2 grain;varying vec3 wp;
 void main(){info=iceInfo;grain=grainUV;vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `varying vec3 info,wp;varying vec2 grain;uniform float night,heading,tm;uniform vec3 sun;${noiseGL}
 void main(){
 float top=info.x;vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));if(N.y<0.&&top>.9)N=-N;
 float g=fbm(grain*.64+info.y*3.);float micro=noise2(grain*12.);float sunlit=max(dot(N,sun),0.);
 vec3 crust=mix(vec3(.62,.75,.83),vec3(.91,.92,.90),info.y*.48+g*.55+.24);
 crust+=(g-.5)*.078+(micro-.5)*.022;
 float veins=abs(noise2(grain*.50+info.y*21.)-.5);crust-=vec3(.032,.024,.018)*(1.-smoothstep(.001,.018,veins))*(1.-smoothstep(.4,.65,g));
 vec3 side=mix(vec3(.22,.46,.58),vec3(.53,.72,.78),info.y*.46+g*.43+sunlit*.30);
 side+=.013*sin(grain.y*1.9+wp.y*13.+g*9.)+(micro-.5)*.023;
 vec3 col=mix(side,crust,top);col*=.91+.14*max(N.y,0.);col+=vec3(.116,.065,.015)*sunlit;
 float c=cos(heading),s=sin(heading);vec2 k=vec2(wp.x*c-wp.z*s,wp.z*c+wp.x*s);
 float width=4.65*(1.-smoothstep(5.,20.,k.y)*.94);float shadow=1.-smoothstep(width,width+4.,abs(k.x-1.2));shadow*=smoothstep(-21.,-15.,k.y)*(1.-smoothstep(14.,20.,k.y));col*=1.-shadow*.23;
 vec3 dark=col*vec3(.26,.40,.52);float z=k.y-11.23;float beams=0.;
 for(int i=0;i<2;i++){float a=(i==1?1.:-1.)*(.28+.23*sin(tm*.38+float(i)));float l=abs(k.x-(i==1?2.53:-2.53)-tan(a)*z);beams+=exp(-l*l/max(.4,z*z*.012))*smoothstep(0.,12.,z)*(1.-smoothstep(22.,38.,z));}
 dark+=vec3(.45,.53,.56)*beams;
 float fog=smoothstep(48.,150.,length(wp.xz))*.47;gl_FragColor=vec4(mix(mix(col,dark,night),mix(vec3(.71,.76,.81),vec3(.12,.19,.28),night),fog),1.);
 }`,
  });
  function makeTile(ix: number, iz: number, shipX: number, shipZ: number, initial: boolean): Tile {
    const pos: number[] = [],
      info: number[] = [],
      grain: number[] = [],
      cells: Cell[] = [];
    for (let izz = 0; izz < size; izz++)
      for (let ixx = 0; ixx < size; ixx++) {
        const i = ix * size + ixx,
          j = iz * size + izz,
          p = seed(i, j),
          poly = voronoi(i, j, p),
          r = hash(i + 593, j + 14),
          inner = { x: (r - 0.5) * 0.76, z: (hash(j, i) - 0.5) * 0.71 };
        const ridgeDist = ridge
          ? Math.abs((p.x - ridge.x) * Math.sin(ridge.h) + (p.z - ridge.z) * Math.cos(ridge.h))
          : 100;
        const spur = Math.abs(i) % 11 === 3 && ((j % 17) + 17) % 17 === 8;
        const isRidge =
          ridgeDist < 3.85 && !!ridge && Math.hypot(p.x - ridge.x, p.z - ridge.z) < 25;
        const height = 0.15 + 0.39 * hash(i - 54, j + 67) + (isRidge ? 0.9 + r * 1.6 : 0),
          thick = 0.7 + 0.52 * r + (isRidge ? 1.2 : 0),
          scale = 0.947 + 0.039 * hash(i + 156, j);
        const slab: Cell = {
          x: p.x,
          z: p.z,
          parts: [],
          split: false,
          ridge: isRidge,
          thickness: thick,
        };
        cells.push(slab);
        const surface = (a: P) =>
          height + a.x * (r - 0.5) * 0.055 + a.z * (hash(i, j - 1) - 0.5) * 0.047;
        const vert = (a: P, y: number, cl: number) => {
          pos.push(p.x + a.x, y, p.z + a.z);
          info.push(cl, r, 0);
          grain.push(p.x + a.x, p.z + a.z);
        };
        const points = poly.map((a) => ({ x: a.x * scale, z: a.z * scale }));
        const steps = points.length >= 6 ? 3 : 2;
        for (let k = 0; k < steps; k++) {
          const start = pos.length / 3,
            from = Math.round((points.length * k) / steps),
            to = Math.round((points.length * (k + 1)) / steps);
          const pp = [inner];
          for (let m = from; m <= to; m++) pp.push(points[m % points.length]);
          const cx = pp.reduce((a, b) => a + b.x, 0) / pp.length,
            cz = pp.reduce((a, b) => a + b.z, 0) / pp.length;
          for (let m = 1; m < pp.length - 1; m++) {
            vert(pp[0], surface(pp[0]), 1);
            vert(pp[m + 1], surface(pp[m + 1]), 1);
            vert(pp[m], surface(pp[m]), 1);
          }
          for (let m = 0; m < pp.length; m++) {
            const a = pp[m],
              b = pp[(m + 1) % pp.length],
              ay = surface(a),
              by = surface(b);
            const aa = { x: cx + (a.x - cx) * 1.022, z: cz + (a.z - cz) * 1.022 },
              bb = { x: cx + (b.x - cx) * 1.022, z: cz + (b.z - cz) * 1.022 };
            vert(a, ay, 0.81);
            vert(b, by, 0.81);
            vert(bb, by - 0.105, 0.66);
            vert(a, ay, 0.81);
            vert(bb, by - 0.105, 0.66);
            vert(aa, ay - 0.105, 0.66);
            vert(aa, ay - 0.105, 0.23);
            vert(bb, by - 0.105, 0.23);
            vert(b, by - thick, 0);
            vert(aa, ay - 0.105, 0.23);
            vert(b, by - thick, 0);
            vert(a, ay - thick, 0);
          }
          // Compressive hummocks are frozen into a subset of plates.
          if (k === 0 && (r > 0.79 || isRidge || spur)) {
            const n = isRidge || spur ? 4 : 1;
            for (let d = 0; d < n; d++) {
              const qx = cx + (d - 1) * 0.43,
                qz = cz + hash(j + d, i) * 0.4,
                ss = spur ? 1.37 + hash(i + d, j) * 1.16 : isRidge ? 0.8 + r : 0.38 + r * 0.45;
              const peak = { x: qx + 0.42 * ss, z: qz + 0.14 },
                base = surface(peak) - 0.13;
              for (let f = 0; f < 5; f++) {
                const a = f * 1.25663,
                  b = (f + 1) * 1.25663;
                vert({ x: qx + Math.cos(a) * ss, z: qz + Math.sin(a) * ss * 0.64 }, base, 0.6);
                vert(peak, base + ss * (spur ? 1.3 : isRidge ? 1.2 : 0.58), 0.96);
                vert({ x: qx + Math.cos(b) * ss, z: qz + Math.sin(b) * ss * 0.64 }, base, 0.6);
              }
            }
          }
          const part: Piece = {
            x: p.x + cx,
            z: p.z + cz,
            start,
            end: pos.length / 3,
            dx: 0,
            dz: 0,
            y: 0,
            vx: 0,
            vz: 0,
            vy: 0,
            ax: 0,
            az: 0,
            wx: 0,
            wz: 0,
            phase: r * 8 + k,
          };
          slab.parts.push(part);
          if (initial && p.z < shipZ + 16 && Math.abs(p.x - shipX) < 5.5) {
            slab.split = true;
            const s = Math.sign(part.x - shipX) || 1;
            part.dx = s * (5.4 + r * 1.2 - Math.abs(part.x - shipX));
            part.az = s * (0.16 + r * 0.55);
            part.y = 0.1 + r * 0.24;
            part.dz = hash(i + k, j) - 0.5;
          }
        }
      }
    const geom = new T.BufferGeometry(),
      arr = new Float32Array(pos);
    geom.setAttribute('position', new T.BufferAttribute(arr, 3).setUsage(T.DynamicDrawUsage));
    geom.setAttribute('iceInfo', new T.Float32BufferAttribute(info, 3));
    geom.setAttribute('grainUV', new T.Float32BufferAttribute(grain, 2));
    geom.computeBoundingSphere();
    const mesh = new T.Mesh(geom, mat);
    group.add(mesh);
    return { mesh, rest: arr.slice(), arr, cells, ix, iz };
  }
  const stock = new Map<string, { t: number; parts: number[][] }>();
  function remember(tile: Tile, t: number) {
    for (const c of tile.cells)
      if (c.split) {
        stock.set(c.x + ',' + c.z, { t, parts: c.parts.map((p) => [p.dx, p.dz, p.ax, p.az]) });
      }
  }
  function stream(x: number, z: number, initial: boolean, t: number) {
    const a = Math.floor(x / span),
      b = Math.floor(z / span),
      key = a + ',' + b;
    if (key === prevKey) return;
    prevKey = key;
    for (const [k, tile] of tiles) {
      if (Math.abs(tile.ix - a) > 2 || Math.abs(tile.iz - b) > 2) {
        remember(tile, t);
        group.remove(tile.mesh);
        tile.mesh.geometry.dispose();
        tiles.delete(k);
      }
    }
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const ix = a + dx,
          iz = b + dz,
          key = ix + ',' + iz;
        if (tiles.has(key)) continue;
        const tile = makeTile(ix, iz, x, z, initial);
        tiles.set(key, tile);
        for (const c of tile.cells) {
          const saved = stock.get(c.x + ',' + c.z);
          if (saved) {
            c.split = true;
            c.parts.forEach((p, n) => {
              [p.dx, p.dz, p.ax, p.az] = saved.parts[n];
            });
          }
        }
      }
    if (stock.size > 10000)
      for (const [k, state] of stock) {
        if (t - state.t > 600) stock.delete(k);
      }
  }
  stream(0, 0, true, 0);
  return {
    ridge(x: number, z: number, h: number) {
      ridge = { x: x + Math.sin(h) * 24, z: z + Math.cos(h) * 24, h };
      for (const tile of tiles.values()) {
        let dirty = false;
        for (const c of tile.cells) {
          const rx = c.x - ridge.x,
            rz = c.z - ridge.z;
          if (
            c.split ||
            Math.abs(rx * Math.sin(h) + rz * Math.cos(h)) > 3.15 ||
            Math.abs(rx * Math.cos(h) - rz * Math.sin(h)) > 24
          )
            continue;
          if (!c.ridge) {
            c.ridge = true;
            c.thickness += 1.65;
            dirty = true;
            for (const p of c.parts) {
              const k = 1.1 + hash(Math.floor(c.x), Math.floor(c.z)) * 1.27;
              for (let v = p.start; v < p.end; v++) {
                const at = v * 3 + 1;
                const yy = tile.rest[at];
                tile.rest[at] =
                  yy > -0.08
                    ? yy * 1.42 +
                      k +
                      (tile.rest[v * 3] - c.x) * 0.33 +
                      (tile.rest[v * 3 + 2] - c.z) * 0.23
                    : yy - 0.6;
                tile.arr[at] = tile.rest[at];
              }
            }
          }
        }
        if (dirty) tile.mesh.geometry.attributes.position.needsUpdate = true;
      }
    },
    update(
      dt: number,
      t: number,
      x: number,
      z: number,
      h: number,
      speed: number,
      night: number,
      surge: boolean,
      hit: (x: number, z: number, energy: number, thickness: number) => void,
    ) {
      stream(x, z, false, t);
      group.position.set(-x, 0, -z);
      u.travel.value.set(x, z);
      u.night.value = night;
      u.heading.value = h;
      u.tm.value = t;
      const sn = Math.sin(h),
        cs = Math.cos(h);
      let load = 0;
      for (const tile of tiles.values()) {
        let dirty = false;
        for (const cell of tile.cells) {
          const xx = cell.x - x,
            zz = cell.z - z,
            fx = xx * cs - zz * sn,
            fz = xx * sn + zz * cs;
          const radius = 5.2 * (1 - Math.pow(Math.max(0, (fz - 5) / 15.5), 1.67));
          if (!cell.split && fz < 20.0 && fz > -17.2 && Math.abs(fx) < radius + 1.35) {
            cell.split = true;
            const energy = (cell.ridge ? 1.9 : 0.55) + speed * 0.108;
            load = Math.max(load, energy);
            hit(xx, zz, energy, cell.thickness);
            for (const p of cell.parts) {
              const side = Math.sign((p.x - x) * cs - (p.z - z) * sn) || 1;
              const kick = (0.9 + speed * 0.31) * (cell.ridge ? 1.47 : 1);
              p.vx = side * cs * kick + sn * speed * 0.26;
              p.vz = -side * sn * kick + cs * speed * 0.26;
              p.vy = 1.2 + energy * 1.1;
              p.wx = (hash(p.start, 67) - 0.5) * 1.8;
              p.wz = -side * (1.25 + energy * 0.62);
            }
          }
          if (!cell.split) continue;
          dirty = true;
          for (const p of cell.parts) {
            const px = p.x + p.dx - x,
              pz = p.z + p.dz - z,
              lx = px * cs - pz * sn,
              lz = px * sn + pz * cs;
            let wall = 4.8 * (1 - Math.pow(Math.max(0, (lz - 5) / 13.8), 1.55));
            wall = Math.max(0, wall) + (surge ? 1.3 : 0.55);
            if (lz > -16.8 && lz < 18.8 && Math.abs(lx) < wall + 0.75) {
              const side = Math.sign(lx) || 1,
                force = Math.min(23, (wall + 0.8 - Math.abs(lx)) * 8);
              p.vx += side * cs * force * dt;
              p.vz -= side * sn * force * dt;
            }
            p.dx += p.vx * dt;
            p.dz += p.vz * dt;
            p.vx *= Math.exp(-1.06 * dt);
            p.vz *= Math.exp(-1.06 * dt);
            p.vy += (-p.y * 6.2 - p.vy * 2.3) * dt;
            p.y += p.vy * dt;
            p.wx += (-p.ax * 3.0 - p.wx * 1.56) * dt;
            p.wz += (-p.az * 3.0 - p.wz * 1.56) * dt;
            p.ax += p.wx * dt;
            p.az += p.wz * dt;
            const ax = p.ax + 0.043 * Math.sin(t * 0.88 + p.phase),
              az = p.az + 0.057 * Math.sin(t * 0.71 + p.phase),
              ca = Math.cos(ax),
              sa = Math.sin(ax),
              cb = Math.cos(az),
              sb = Math.sin(az);
            const y = p.y + 0.08 * Math.sin(t * 1.22 + p.phase);
            for (let i = p.start; i < p.end; i++) {
              const at = i * 3,
                X = tile.rest[at] - p.x,
                Y = tile.rest[at + 1],
                Z = tile.rest[at + 2] - p.z;
              tile.arr[at] = p.x + p.dx + X * cb - Y * sb;
              tile.arr[at + 1] = y + (X * sb + Y * cb) * ca - Z * sa;
              tile.arr[at + 2] = p.z + p.dz + (X * sb + Y * cb) * sa + Z * ca;
            }
          }
        }
        if (dirty) tile.mesh.geometry.attributes.position.needsUpdate = true;
      }
      return load;
    },
  };
}
