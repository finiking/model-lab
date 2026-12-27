export interface Vec2 {
  x: number;
  z: number;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Fast deterministic 2D integer spatial hash returning [0, 1).
 */
export function hash2i(ix: number, iz: number, salt = 0): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smooth 2D value noise for natural ice thickness & pressure ridge fields.
 */
export function valueNoise2D(x: number, z: number, seed = 17): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2i(ix, iz, seed);
  const b = hash2i(ix + 1, iz, seed);
  const c = hash2i(ix, iz + 1, seed);
  const d = hash2i(ix + 1, iz + 1, seed);

  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

/**
 * Ridged multifractal 2D signal [0..1] for natural Arctic ice pressure ridges.
 */
export function ridgeNoise2D(x: number, z: number): number {
  const n1 = 1 - Math.abs(valueNoise2D(x * 0.022, z * 0.022, 101) * 2 - 1);
  const n2 = 1 - Math.abs(valueNoise2D(x * 0.055 + 11.3, z * 0.055 - 7.1, 203) * 2 - 1);
  const combined = n1 * 0.7 + n2 * 0.3;
  return Math.pow(clamp(combined, 0, 1), 3.2);
}

/**
 * Sutherland-Hodgman half-plane clip for a 2D convex polygon (CCW or CW).
 * Keeps points P satisfying (P - planeOrigin) · inwardNormal >= 0.
 */
export function clipPolygonHalfPlane(
  poly: Vec2[],
  ox: number,
  oz: number,
  nx: number,
  nz: number
): Vec2[] {
  const len = poly.length;
  if (len < 3) return [];
  const out: Vec2[] = [];

  let prev = poly[len - 1];
  let prevDist = (prev.x - ox) * nx + (prev.z - oz) * nz;

  for (let i = 0; i < len; i++) {
    const curr = poly[i];
    const currDist = (curr.x - ox) * nx + (curr.z - oz) * nz;

    if (currDist >= 0) {
      if (prevDist < 0) {
        const t = prevDist / (prevDist - currDist);
        out.push({
          x: prev.x + (curr.x - prev.x) * t,
          z: prev.z + (curr.z - prev.z) * t,
        });
      }
      out.push(curr);
    } else if (prevDist >= 0) {
      const t = prevDist / (prevDist - currDist);
      out.push({
        x: prev.x + (curr.x - prev.x) * t,
        z: prev.z + (curr.z - prev.z) * t,
      });
    }

    prev = curr;
    prevDist = currDist;
  }

  return out;
}

export function polygonCentroidAndRadius(poly: Vec2[]): { cx: number; cz: number; radius: number; area: number } {
  const n = poly.length;
  if (n < 3) return { cx: 0, cz: 0, radius: 0.5, area: 0 };

  let area2 = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < n; i++) {
    const p0 = poly[i];
    const p1 = poly[(i + 1) % n];
    const cross = p0.x * p1.z - p1.x * p0.z;
    area2 += cross;
    cx += (p0.x + p1.x) * cross;
    cz += (p0.z + p1.z) * cross;
  }

  if (Math.abs(area2) < 1e-5) {
    let sx = 0;
    let sz = 0;
    for (let i = 0; i < n; i++) {
      sx += poly[i].x;
      sz += poly[i].z;
    }
    return { cx: sx / n, cz: sz / n, radius: 0.5, area: 0 };
  }

  const inv3A = 1 / (3 * area2);
  cx *= inv3A;
  cz *= inv3A;

  let maxR2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = poly[i].x - cx;
    const dz = poly[i].z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 > maxR2) maxR2 = d2;
  }

  return {
    cx,
    cz,
    radius: Math.sqrt(maxR2),
    area: Math.abs(area2) * 0.5,
  };
}

/**
 * Splits a convex 2D polygon into 3 exact convex child shards around a slightly jittered interior hub,
 * preserving 100% of the parent Voronoi jigsaw outline with a crisp micro-seam!
 */
export function splitConvexPolygonIntoShards(poly: Vec2[], seedA: number, seedB: number): Vec2[][] {
  if (poly.length < 3) return [];
  const { cx, cz } = polygonCentroidAndRadius(poly);

  // Jitter hub slightly toward random vertex (staying strictly convex-interior: 82% centroid + 18% vertex)
  const pickIdx = Math.floor(hash2i(seedA, seedB, 77) * poly.length) % poly.length;
  const hx = lerp(cx, poly[pickIdx].x, 0.18);
  const hz = lerp(cz, poly[pickIdx].z, 0.18);

  const baseAngle = hash2i(seedA, seedB, 91) * Math.PI * 2;
  const angles = [
    baseAngle,
    baseAngle + (Math.PI * 2) / 3 + (hash2i(seedA, seedB, 92) - 0.5) * 0.45,
    baseAngle + (Math.PI * 4) / 3 + (hash2i(seedA, seedB, 93) - 0.5) * 0.45,
  ];

  // Use 3 half-plane sector intersections (each sector < 180 deg, so intersection of 2 half-planes with convex poly!)
  const shards: Vec2[][] = [];
  for (let k = 0; k < 3; k++) {
    const a0 = angles[k];
    const a1 = angles[(k + 1) % 3];
    // Ray 0 direction (cos a0, sin a0); inward normal pointing into [a0, a1] (assuming positive angle sweep)
    const n0x = -Math.sin(a0);
    const n0z = Math.cos(a0);
    // Ray 1 direction (cos a1, sin a1); inward normal pointing back toward a0
    const n1x = Math.sin(a1);
    const n1z = -Math.cos(a1);

    // Slight 1.5cm internal fracture seam offset
    const seam = 0.015;
    let sub = clipPolygonHalfPlane(poly, hx + n0x * seam, hz + n0z * seam, n0x, n0z);
    if (sub.length >= 3) {
      sub = clipPolygonHalfPlane(sub, hx + n1x * seam, hz + n1z * seam, n1x, n1z);
    }
    if (sub.length >= 3) {
      shards.push(sub);
    }
  }

  return shards.length > 0 ? shards : [poly];
}

/**
 * Analytic cold ocean swell height for synchronized water & floating ice buoyancy.
 */
export function sampleOceanHeight(wx: number, wz: number, time: number): number {
  const w1 = Math.sin(wx * 0.09 + wz * 0.06 + time * 1.35) * 0.11;
  const w2 = Math.cos(wx * -0.05 + wz * 0.12 + time * 1.05) * 0.08;
  const w3 = Math.sin((wx + wz) * 0.19 - time * 1.9) * 0.04;
  return w1 + w2 + w3;
}
