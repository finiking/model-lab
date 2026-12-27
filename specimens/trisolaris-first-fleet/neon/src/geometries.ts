import * as THREE from 'three';

type Vec2 = [number, number];

interface LoftStation {
  z: number;
  ring: Vec2[]; // CCW in XY plane when viewed from +Z? Let's enforce outward winding explicitly!
}

/**
 * Helper to merge multiple BufferGeometries (positions, normals, uvs) cleanly without extra imports.
 */
export function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  const normalized: THREE.BufferGeometry[] = [];

  for (const raw of geos) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const pos = g.getAttribute('position');
    if (!g.getAttribute('uv')) {
      const uvs = new Float32Array(pos.count * 2);
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    totalVerts += pos.count;
    normalized.push(g);
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of normalized) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute;
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;

    positions.set(pos.array as Float32Array, offset * 3);
    normals.set(norm.array as Float32Array, offset * 3);
    uvs.set(uv.array as Float32Array, offset * 2);

    offset += pos.count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/**
 * Builds a razor-faceted alien monolith solid by lofting closed polygonal cross-sections
 * along the Z axis (ordered from smaller Z / prow toward larger Z / stern).
 * Each quad facet receives flat crisp planar normals and clean world-scaled UVs.
 * Rings must be ordered counter-clockwise in XY when viewed from +Z.
 */
function buildLoftedMonolith(
  stations: LoftStation[],
  uvScale = 0.045,
  capFront = true,
  capBack = true,
): THREE.BufferGeometry {
  const posArr: number[] = [];
  const normArr: number[] = [];
  const uvArr: number[] = [];

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ua: Vec2,
    ub: Vec2,
    uc: Vec2,
  ) => {
    vA.set(a[0], a[1], a[2]);
    vB.set(b[0], b[1], b[2]);
    vC.set(c[0], c[1], c[2]);
    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    fn.crossVectors(e1, e2);
    const len = fn.length();
    if (len < 1e-7) return;
    fn.divideScalar(len);

    posArr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    normArr.push(fn.x, fn.y, fn.z, fn.x, fn.y, fn.z, fn.x, fn.y, fn.z);
    uvArr.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  const n = stations[0].ring.length;

  // Compute cumulative perimeter U per station
  const ringUs: number[][] = stations.map((st) => {
    const us: number[] = [0];
    for (let i = 0; i < n; i++) {
      const p0 = st.ring[i];
      const p1 = st.ring[(i + 1) % n];
      const d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      us.push(us[i] + d * uvScale);
    }
    return us;
  });

  // Side walls: station s0 (smaller z) -> station s1 (larger z)
  // Ring is CCW when viewed from +Z: p0 -> p1 goes CCW around +Z.
  // For outward normal:
  // p00 (s0, i), p10 (s0, i+1), p11 (s1, i+1), p01 (s1, i)
  // Vector along ring (p10 - p00) cross vector along +Z (p01 - p00) points INWARD,
  // so (p01 - p00) cross (p10 - p00) points OUTWARD!
  // Wait: let's verify with concrete point on +X:
  // p00 = (1, 0, 0), p10 = (0, 1, 0) [CCW], p01 = (1, 0, 1) [+Z]
  // e1 = p01 - p00 = (0, 0, 1), e2 = p10 - p00 = (-1, 1, 0)
  // e1 x e2 = (0*0 - 1*1, 1*(-1) - 0*0, 0) = (-1, -1, 0) -> INWARD!
  // So e_ring x e_z = (-1, 1, 0) x (0, 0, 1) = (1, 1, 0) -> OUTWARD!
  // Therefore winding (p00, p10, p11) and (p00, p11, p01) gives (p10-p00) x (p11-p00) = OUTWARD!
  for (let s = 0; s < stations.length - 1; s++) {
    const st0 = stations[s];
    const st1 = stations[s + 1];
    const v0 = st0.z * uvScale;
    const v1 = st1.z * uvScale;
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      const a0 = st0.ring[i];
      const b0 = st0.ring[ni];
      const a1 = st1.ring[i];
      const b1 = st1.ring[ni];

      const p00: [number, number, number] = [a0[0], a0[1], st0.z];
      const p10: [number, number, number] = [b0[0], b0[1], st0.z];
      const p11: [number, number, number] = [b1[0], b1[1], st1.z];
      const p01: [number, number, number] = [a1[0], a1[1], st1.z];

      const u00 = ringUs[s][i];
      const u10 = ringUs[s][i + 1];
      const u01 = ringUs[s + 1][i];
      const u11 = ringUs[s + 1][i + 1];

      pushTri(p00, p10, p11, [u00, v0], [u10, v0], [u11, v1]);
      pushTri(p00, p11, p01, [u00, v0], [u11, v1], [u01, v1]);
    }
  }

  // Front cap (-Z outward normal): CW viewed from +Z = (center, p[ni], p[i])
  if (capFront) {
    const st = stations[0];
    let cx = 0;
    let cy = 0;
    for (const p of st.ring) {
      cx += p[0];
      cy += p[1];
    }
    cx /= n;
    cy /= n;
    const cPos: [number, number, number] = [cx, cy, st.z];
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      const p0 = st.ring[i];
      const p1 = st.ring[ni];
      pushTri(
        cPos,
        [p1[0], p1[1], st.z],
        [p0[0], p0[1], st.z],
        [cx * uvScale, cy * uvScale],
        [p1[0] * uvScale, p1[1] * uvScale],
        [p0[0] * uvScale, p0[1] * uvScale],
      );
    }
  }

  // Back cap (+Z outward normal): CCW viewed from +Z = (center, p[i], p[ni])
  if (capBack) {
    const st = stations[stations.length - 1];
    let cx = 0;
    let cy = 0;
    for (const p of st.ring) {
      cx += p[0];
      cy += p[1];
    }
    cx /= n;
    cy /= n;
    const cPos: [number, number, number] = [cx, cy, st.z];
    for (let i = 0; i < n; i++) {
      const ni = (i + 1) % n;
      const p0 = st.ring[i];
      const p1 = st.ring[ni];
      pushTri(
        cPos,
        [p0[0], p0[1], st.z],
        [p1[0], p1[1], st.z],
        [cx * uvScale, cy * uvScale],
        [p0[0] * uvScale, p0[1] * uvScale],
        [p1[0] * uvScale, p1[1] * uvScale],
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  geo.computeBoundingSphere();
  return geo;
}

/** Creates an 8-vertex symmetric chamfered diamond-octagon profile (CCW from +Z) */
function makeOctagonProfile(
  halfW: number,
  halfH: number,
  bevelX = 0.52,
  bevelY = 0.44,
  offsetX = 0,
  offsetY = 0,
): Vec2[] {
  const bx = halfW * bevelX;
  const by = halfH * bevelY;
  return [
    [offsetX + halfW, offsetY - by],
    [offsetX + halfW, offsetY + by],
    [offsetX + bx, offsetY + halfH],
    [offsetX - bx, offsetY + halfH],
    [offsetX - halfW, offsetY + by],
    [offsetX - halfW, offsetY - by],
    [offsetX - bx, offsetY - halfH],
    [offsetX + bx, offsetY - halfH],
  ];
}

/**
 * HERO FLAGSHIP LEVIATHAN (~154 units long, nose at -80, stern at +74)
 * Returns separate merged geometries for:
 *  - armorHull: dark obsidian-titanium monolithic carapace, prow twin-blades, aft stealth wings, stern shroud
 *  - innerCore: darker recessed graphite core superstructure inside shadow canyons
 *  - conduits: hairline Cherenkov ice-blue / silver-violet recessed energy seams + stern antimatter cavity ring
 *  - floatingRings: 3 magnetically suspended concentric rings (zero physical struts!)
 */
export interface FlagshipGeometrySet {
  armorHull: THREE.BufferGeometry;
  innerCore: THREE.BufferGeometry;
  conduits: THREE.BufferGeometry;
  outerRing: THREE.BufferGeometry;
  midRing: THREE.BufferGeometry;
  foreRing: THREE.BufferGeometry;
}

export function createFlagshipGeometrySet(): FlagshipGeometrySet {
  const armorParts: THREE.BufferGeometry[] = [];
  const coreParts: THREE.BufferGeometry[] = [];
  const conduitParts: THREE.BufferGeometry[] = [];

  // 1. Inner Recessed Graphite Monolith Spine (runs cleanly under outer carapace & through waist rings)
  coreParts.push(
    buildLoftedMonolith(
      [
        { z: -72, ring: makeOctagonProfile(0.65, 0.45, 0.45, 0.4) },
        { z: -48, ring: makeOctagonProfile(3.6, 2.3, 0.45, 0.42) },
        { z: -26, ring: makeOctagonProfile(5.4, 3.6, 0.5, 0.45) },
        { z: -10, ring: makeOctagonProfile(6.6, 4.4, 0.52, 0.46) },
        { z: 12, ring: makeOctagonProfile(7.4, 4.9, 0.52, 0.46) },
        { z: 42, ring: makeOctagonProfile(8.2, 5.2, 0.5, 0.46) },
        { z: 66, ring: makeOctagonProfile(6.1, 4.2, 0.54, 0.48) },
        { z: 71, ring: makeOctagonProfile(4.2, 3.0, 0.54, 0.48) },
      ],
      0.04,
    ),
  );

  // 2. Twin Razor-Sharp Split Prow Monolith Blades (left & right flanking a deep central vertical resonance cleft!)
  for (const side of [-1, 1]) {
    const prowBlade = buildLoftedMonolith(
      [
        { z: -82, ring: makeOctagonProfile(0.22, 0.16, 0.35, 0.35, side * 0.92, 0) },
        { z: -64, ring: makeOctagonProfile(1.15, 1.35, 0.42, 0.38, side * 2.15, 0.12) },
        { z: -38, ring: makeOctagonProfile(2.35, 2.55, 0.45, 0.4, side * 3.85, 0.16) },
        { z: -14, ring: makeOctagonProfile(2.95, 3.35, 0.46, 0.42, side * 5.05, 0.12) },
        { z: 12, ring: makeOctagonProfile(3.45, 3.75, 0.46, 0.42, side * 5.85, 0.08) },
        { z: 36, ring: makeOctagonProfile(4.1, 4.1, 0.48, 0.42, side * 6.95, 0.0) },
        { z: 58, ring: makeOctagonProfile(3.15, 3.3, 0.46, 0.44, side * 6.05, 0.0) },
        { z: 70, ring: makeOctagonProfile(1.3, 1.85, 0.45, 0.42, side * 4.75, 0.0) },
      ],
      0.036,
    );
    armorParts.push(prowBlade);

    // Swept Aft Stealth Monolith Knife-Wings (positioned strictly aft of z=+14 so floating waist rings clear cleanly!)
    const aftWing = buildLoftedMonolith(
      [
        { z: 16, ring: makeOctagonProfile(1.4, 0.9, 0.4, 0.35, side * 8.2, -0.3) },
        { z: 30, ring: makeOctagonProfile(5.2, 1.45, 0.36, 0.3, side * 12.6, -0.5) },
        { z: 48, ring: makeOctagonProfile(6.1, 1.35, 0.34, 0.28, side * 14.2, -0.55) },
        { z: 64, ring: makeOctagonProfile(3.2, 0.95, 0.36, 0.3, side * 11.4, -0.45) },
        { z: 74, ring: makeOctagonProfile(0.45, 0.42, 0.4, 0.35, side * 7.4, -0.25) },
      ],
      0.038,
    );
    armorParts.push(aftWing);

    // Secondary Razor Lateral Fin Cap along outer prow (catches grazing starlight)
    const foreRidge = buildLoftedMonolith(
      [
        { z: -56, ring: makeOctagonProfile(0.28, 0.32, 0.4, 0.4, side * 3.3, -0.1) },
        { z: -32, ring: makeOctagonProfile(0.95, 0.72, 0.4, 0.38, side * 6.1, -0.22) },
        { z: -12, ring: makeOctagonProfile(1.05, 0.82, 0.42, 0.38, side * 7.6, -0.28) },
        { z: 10, ring: makeOctagonProfile(0.85, 0.7, 0.42, 0.38, side * 8.3, -0.28) },
      ],
      0.045,
    );
    armorParts.push(foreRidge);
  }

  // 3. Elevated Dorsal Obsidian Ridge & Ventral Keel Monoliths (creating crisp stepped canyon silhouettes)
  const dorsalSpine = buildLoftedMonolith(
    [
      { z: -54, ring: makeOctagonProfile(0.6, 0.38, 0.42, 0.35, 0, 2.25) },
      { z: -26, ring: makeOctagonProfile(2.2, 1.15, 0.46, 0.38, 0, 4.35) },
      { z: -4, ring: makeOctagonProfile(2.8, 1.45, 0.48, 0.4, 0, 5.25) },
      { z: 24, ring: makeOctagonProfile(3.6, 1.85, 0.5, 0.4, 0, 5.95) },
      { z: 48, ring: makeOctagonProfile(3.9, 2.05, 0.48, 0.4, 0, 6.2) },
      { z: 66, ring: makeOctagonProfile(2.4, 1.35, 0.46, 0.4, 0, 4.8) },
      { z: 73, ring: makeOctagonProfile(0.8, 0.65, 0.44, 0.4, 0, 3.65) },
    ],
    0.04,
  );
  armorParts.push(dorsalSpine);

  // Subtle monumental angular dorsal blade-citadel (austere monolithic prism, NOT a human bridge tower!)
  const dorsalMonolith = buildLoftedMonolith(
    [
      { z: 22, ring: makeOctagonProfile(0.45, 0.45, 0.38, 0.35, 0, 7.2) },
      { z: 34, ring: makeOctagonProfile(1.85, 2.1, 0.42, 0.38, 0, 8.7) },
      { z: 50, ring: makeOctagonProfile(2.05, 2.35, 0.44, 0.38, 0, 9.0) },
      { z: 61, ring: makeOctagonProfile(1.1, 1.25, 0.42, 0.38, 0, 7.5) },
    ],
    0.045,
  );
  armorParts.push(dorsalMonolith);

  const ventralKeel = buildLoftedMonolith(
    [
      { z: -58, ring: makeOctagonProfile(0.55, 0.42, 0.4, 0.35, 0, -2.05) },
      { z: -24, ring: makeOctagonProfile(2.05, 1.25, 0.44, 0.38, 0, -4.3) },
      { z: 6, ring: makeOctagonProfile(2.75, 1.6, 0.46, 0.38, 0, -5.3) },
      { z: 36, ring: makeOctagonProfile(3.3, 2.15, 0.46, 0.38, 0, -6.1) },
      { z: 62, ring: makeOctagonProfile(2.1, 1.45, 0.44, 0.38, 0, -4.8) },
      { z: 72, ring: makeOctagonProfile(0.75, 0.6, 0.42, 0.38, 0, -3.4) },
    ],
    0.04,
  );
  armorParts.push(ventralKeel);

  // 4. Stern Antimatter Magnetic Shroud (chamfered octagonal hollow collar at z = 62..75)
  const shroudGeo = createSegmentedFloatingRingGeometry(
    5.4,
    6.9,
    11.0,
    8,
    0.0,
    0.05,
  );
  shroudGeo.translate(0, 0, 68.5);
  armorParts.push(shroudGeo);

  // 5. Recessed Hairline Cherenkov Energy Conduit Seams (deep inside central prow cleft & flank canyons)
  // Central vertical resonance vein deep inside prow cleft
  const centralSlit = new THREE.BoxGeometry(0.28, 1.35, 62.0);
  centralSlit.translate(0, 0.05, -42.0);
  conduitParts.push(centralSlit);

  // Twin recessed dorsal-flank hairline veins
  for (const side of [-1, 1]) {
    const dorsalLine = new THREE.BoxGeometry(0.18, 0.22, 92.0);
    dorsalLine.translate(side * 3.1, 3.65, 6.0);
    conduitParts.push(dorsalLine);

    const lateralLine = new THREE.BoxGeometry(0.22, 0.24, 78.0);
    lateralLine.translate(side * 6.2, -0.15, 18.0);
    conduitParts.push(lateralLine);

    const wingSlit = new THREE.BoxGeometry(0.16, 0.22, 34.0);
    wingSlit.translate(side * 10.6, -0.45, 44.0);
    conduitParts.push(wingSlit);
  }

  // Stern inner antimatter drive emitter ring (deep recessed core)
  const sternEmitter = new THREE.TorusGeometry(3.85, 0.42, 10, 32);
  sternEmitter.translate(0, 0, 71.5);
  conduitParts.push(sternEmitter);

  const sternCoreDisc = new THREE.CylinderGeometry(2.6, 2.1, 0.6, 24);
  sternCoreDisc.rotateX(Math.PI / 2);
  sternCoreDisc.translate(0, 0, 70.8);
  conduitParts.push(sternCoreDisc);

  // 6. Magnetically Suspended Floating Concentric Containment Rings (ZERO struts!)
  // Clearances verified: hull max radius in z ∈ [-34, 14] is ~9.8.
  // Outer segmented monolith ring: inner R = 16.8, outer R = 19.6 (6 floating curved monolith arcs!)
  const outerRing = createSegmentedFloatingRingGeometry(16.8, 19.6, 4.6, 6, 0.16, 0.045);
  // Mid counter-rotating precision ring: inner R = 13.0, outer R = 14.9 (12-sided crisp continuous bevel ring)
  const midRing = createSegmentedFloatingRingGeometry(13.0, 14.9, 2.7, 12, 0.04, 0.055);
  // Fore floating stabilizer ring at z = -28 (hull max R there is ~6.4): inner R = 9.6, outer R = 11.1 (4 crisp arcs)
  const foreRing = createSegmentedFloatingRingGeometry(9.6, 11.1, 2.1, 4, 0.22, 0.055);

  return {
    armorHull: mergeGeometries(armorParts),
    innerCore: mergeGeometries(coreParts),
    conduits: mergeGeometries(conduitParts),
    outerRing,
    midRing,
    foreRing,
  };
}

/**
 * Builds a precision chamfered hexagonal-cross-section floating alien containment ring
 * split into `segments` magnetically suspended curved arc monoliths with clean empty-space gaps.
 */
function createSegmentedFloatingRingGeometry(
  innerR: number,
  outerR: number,
  depth: number,
  segments: number,
  gapFraction: number,
  uvScale: number,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const fullArc = (Math.PI * 2) / segments;
  const usableArc = fullArc * (1.0 - gapFraction);
  const subSteps = Math.max(4, Math.round(28 / segments));

  const midR = (innerR + outerR) * 0.5;
  const halfT = (outerR - innerR) * 0.5;
  const halfD = depth * 0.5;
  const chR = halfT * 0.34;
  const chD = halfD * 0.32;

  // 6-vertex chamfered cross-section in (radial, z) coordinates (CCW around tangent)
  const profileRZ: Vec2[] = [
    [innerR, -halfD + chD],
    [innerR + chR, -halfD],
    [outerR - chR, -halfD],
    [outerR, -halfD + chD],
    [outerR, halfD - chD],
    [outerR - chR, halfD],
    [innerR + chR, halfD],
    [innerR, halfD - chD],
  ];

  const posArr: number[] = [];
  const normArr: number[] = [];
  const uvArr: number[] = [];

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ua: Vec2,
    ub: Vec2,
    uc: Vec2,
  ) => {
    vA.set(a[0], a[1], a[2]);
    vB.set(b[0], b[1], b[2]);
    vC.set(c[0], c[1], c[2]);
    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    fn.crossVectors(e1, e2);
    const l = fn.length();
    if (l < 1e-7) return;
    fn.divideScalar(l);
    posArr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    normArr.push(fn.x, fn.y, fn.z, fn.x, fn.y, fn.z, fn.x, fn.y, fn.z);
    uvArr.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  const pLen = profileRZ.length;
  const profV: number[] = [0];
  for (let i = 0; i < pLen; i++) {
    const a = profileRZ[i];
    const b = profileRZ[(i + 1) % pLen];
    profV.push(profV[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const profPerim = Math.max(profV[pLen], 1e-4);

  const ringPoint = (theta: number, r: number, z: number): [number, number, number] => [
    Math.cos(theta) * r,
    Math.sin(theta) * r,
    z,
  ];

  for (let seg = 0; seg < segments; seg++) {
    const startAngle = seg * fullArc + fullArc * gapFraction * 0.5;
    const endAngle = startAngle + usableArc;

    for (let st = 0; st < subSteps; st++) {
      const t0 = startAngle + (usableArc * st) / subSteps;
      const t1 = startAngle + (usableArc * (st + 1)) / subSteps;
      const u0 = t0 * midR * uvScale;
      const u1 = t1 * midR * uvScale;

      for (let i = 0; i < pLen; i++) {
        const ni = (i + 1) % pLen;
        const [r0, z0] = profileRZ[i];
        const [r1, z1] = profileRZ[ni];
        const v0 = profV[i] / profPerim;
        const v1 = profV[i + 1] / profPerim;

        const p00 = ringPoint(t0, r0, z0);
        const p01 = ringPoint(t0, r1, z1);
        const p11 = ringPoint(t1, r1, z1);
        const p10 = ringPoint(t1, r0, z0);

        // Verify outward winding at outerR (r0=outerR, z0=-d -> z1=+d; t0 -> t1 is +Y at t=0):
        // (p10 - p00) = (0, +dy, 0), (p01 - p00) = (0, 0, +dz)
        // (p10 - p00) x (p01 - p00) = (+dy*dz, 0, 0) -> OUTWARD (+X)!
        // So (p00, p10, p11) and (p00, p11, p01) have outward normals!
        pushTri(p00, p10, p11, [u0, v0], [u1, v0], [u1, v1]);
        pushTri(p00, p11, p01, [u0, v0], [u1, v1], [u0, v1]);
      }
    }

    // End caps when segments have gaps
    if (gapFraction > 0.001) {
      const capAngles: Array<{ ang: number; flip: boolean }> = [
        { ang: startAngle, flip: true },
        { ang: endAngle, flip: false },
      ];
      for (const { ang, flip } of capAngles) {
        const center = ringPoint(ang, midR, 0);
        for (let i = 0; i < pLen; i++) {
          const ni = (i + 1) % pLen;
          const p0 = ringPoint(ang, profileRZ[i][0], profileRZ[i][1]);
          const p1 = ringPoint(ang, profileRZ[ni][0], profileRZ[ni][1]);
          if (flip) {
            pushTri(center, p1, p0, [0.5, 0.5], [1, 0.5], [0, 0.5]);
          } else {
            pushTri(center, p0, p1, [0.5, 0.5], [0, 0.5], [1, 0.5]);
          }
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  geo.computeBoundingSphere();
  parts.push(geo);
  return parts[0];
}

/**
 * MAINLINE HEAVY CRUISER (~42 units long, GPU InstancedMesh × ~320)
 * Sleek angular dark-metallic blade monolith with recessed dorsal channel & crisp stern drive core.
 */
export interface CruiserGeometrySet {
  hull: THREE.BufferGeometry;
  core: THREE.BufferGeometry;
}

export function createCruiserGeometrySet(): CruiserGeometrySet {
  const hullParts: THREE.BufferGeometry[] = [];
  const coreParts: THREE.BufferGeometry[] = [];

  // Main faceted blade-monolith body
  hullParts.push(
    buildLoftedMonolith(
      [
        { z: -22.5, ring: makeOctagonProfile(0.24, 0.16, 0.38, 0.35) },
        { z: -13.0, ring: makeOctagonProfile(1.85, 1.05, 0.45, 0.38) },
        { z: -2.0, ring: makeOctagonProfile(3.05, 1.82, 0.48, 0.42) },
        { z: 10.5, ring: makeOctagonProfile(3.6, 2.15, 0.48, 0.42) },
        { z: 18.0, ring: makeOctagonProfile(2.75, 1.75, 0.52, 0.44) },
        { z: 20.5, ring: makeOctagonProfile(1.85, 1.25, 0.52, 0.44) },
      ],
      0.06,
    ),
  );

  // Twin swept monolithic lateral blade shoulders (give strong Trisolaran chevron silhouette)
  for (const side of [-1, 1]) {
    hullParts.push(
      buildLoftedMonolith(
        [
          { z: -6.0, ring: makeOctagonProfile(0.55, 0.35, 0.4, 0.35, side * 2.9, -0.05) },
          { z: 4.5, ring: makeOctagonProfile(1.75, 0.62, 0.36, 0.32, side * 4.55, -0.15) },
          { z: 15.0, ring: makeOctagonProfile(1.45, 0.54, 0.36, 0.32, side * 4.2, -0.12) },
          { z: 21.0, ring: makeOctagonProfile(0.25, 0.25, 0.4, 0.35, side * 2.55, -0.05) },
        ],
        0.065,
      ),
    );
  }

  // Stepped dorsal spine twin ridges leaving recessed glowing central channel
  for (const side of [-1, 1]) {
    hullParts.push(
      buildLoftedMonolith(
        [
          { z: -12.0, ring: makeOctagonProfile(0.32, 0.28, 0.4, 0.35, side * 0.65, 1.1) },
          { z: 2.0, ring: makeOctagonProfile(0.68, 0.58, 0.42, 0.38, side * 1.1, 2.05) },
          { z: 14.5, ring: makeOctagonProfile(0.72, 0.62, 0.42, 0.38, side * 1.15, 2.2) },
          { z: 19.5, ring: makeOctagonProfile(0.35, 0.35, 0.4, 0.35, side * 0.8, 1.65) },
        ],
        0.07,
      ),
    );
  }

  // Recessed dorsal Cherenkov spine seam + stern antimatter drive core
  const dorsalVein = new THREE.BoxGeometry(0.22, 0.22, 26.0);
  dorsalVein.translate(0, 1.92, 3.0);
  coreParts.push(dorsalVein);

  const sternCore = new THREE.CylinderGeometry(1.15, 0.85, 0.45, 12);
  sternCore.rotateX(Math.PI / 2);
  sternCore.translate(0, 0, 20.6);
  coreParts.push(sternCore);

  return {
    hull: mergeGeometries(hullParts),
    core: mergeGeometries(coreParts),
  };
}

/**
 * ESCORT & TRANSPORT FRIGATE (~22 units long, GPU InstancedMesh × ~720)
 * Minimalist elongated geometric needle & twin-fin dark hull.
 */
export interface FrigateGeometrySet {
  hull: THREE.BufferGeometry;
  core: THREE.BufferGeometry;
}

export function createFrigateGeometrySet(): FrigateGeometrySet {
  const hullParts: THREE.BufferGeometry[] = [];
  const coreParts: THREE.BufferGeometry[] = [];

  // Sharp elongated geometric needle body (4-sided chamfered blade)
  hullParts.push(
    buildLoftedMonolith(
      [
        { z: -12.0, ring: makeOctagonProfile(0.14, 0.12, 0.35, 0.35) },
        { z: -4.0, ring: makeOctagonProfile(1.05, 0.68, 0.42, 0.38) },
        { z: 5.5, ring: makeOctagonProfile(1.42, 0.92, 0.45, 0.4) },
        { z: 10.2, ring: makeOctagonProfile(0.95, 0.68, 0.48, 0.42) },
      ],
      0.09,
    ),
  );

  // Twin minimalist dorsal & ventral vertical blade fins (unmistakable Trisolaran needle silhouette)
  for (const vSign of [-1, 1]) {
    hullParts.push(
      buildLoftedMonolith(
        [
          { z: -2.0, ring: makeOctagonProfile(0.14, 0.22, 0.35, 0.35, 0, vSign * 0.72) },
          { z: 5.5, ring: makeOctagonProfile(0.24, 0.85, 0.35, 0.35, 0, vSign * 1.48) },
          { z: 10.0, ring: makeOctagonProfile(0.16, 0.58, 0.35, 0.35, 0, vSign * 1.18) },
        ],
        0.1,
      ),
    );
  }

  // Stern antimatter pinpoint drive core
  const coreDisc = new THREE.CylinderGeometry(0.58, 0.42, 0.35, 8);
  coreDisc.rotateX(Math.PI / 2);
  coreDisc.translate(0, 0, 10.3);
  coreParts.push(coreDisc);

  return {
    hull: mergeGeometries(hullParts),
    core: mergeGeometries(coreParts),
  };
}

/**
 * ADVANCE VANGUARD STRONG-INTERACTION DROPLET PROBE (`水滴`)
 * Mathematically C-infinity smooth mirror-chrome teardrop via high-resolution LatheGeometry.
 * Hemispherical flawless nose pointing forward (-Z), tapering cleanly to an impossibly sharp needle tail (+Z).
 */
export function createDropletGeometry(length = 11.5, maxRadius = 2.45): THREE.BufferGeometry {
  const steps = 92;
  const pts: THREE.Vector2[] = [];

  // u = 0 -> theta = PI (front hemispherical nose, y = -length * 0.36)
  // u = 1 -> theta = 0 (razor-fine needle tail, y = +length * 0.64)
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const theta = Math.PI * (1.0 - u);

    // Classic smooth piriform teardrop profile normalized cleanly
    const sinT = Math.sin(theta);
    const sinHalf = Math.sin(theta * 0.5);
    const rNorm = sinT * Math.pow(Math.max(sinHalf, 0.0), 1.48);
    // Max of sin(t)*sin(t/2)^1.48 occurs around t ≈ 2.18 rad, value ≈ 0.684
    const r = (rNorm / 0.684) * maxRadius;

    // Slight non-linear longitudinal stretch to accentuate graceful teardrop taper
    const zNorm = Math.cos(theta); // -1 at nose, +1 at tail
    const y = (zNorm * 0.5 + 0.14) * length;

    // Avoid exact duplicate zero-radius endpoint jitter at nose/tail
    pts.push(new THREE.Vector2(Math.max(r, i === 0 || i === steps ? 0.0 : 0.002), y));
  }

  const geo = new THREE.LatheGeometry(pts, 96);
  // Rotate +PI/2 around X so y = -nose maps to z = -nose (-Z forward!) and y = +tail maps to z = +tail (+Z aft!)
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Parabolic Bow-Shock Shell wrapping cleanly ahead of a ship's prow (-Z apex flaring toward +Z).
 * UV.y = 0 at apex (-Z), UV.y = 1 at open aft rim (+Z).
 */
export function createBowShockGeometry(
  length = 1.0,
  aftRadius = 1.0,
  radialSegments = 40,
  heightSegments = 22,
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= heightSegments; i++) {
    const t = i / heightSegments; // 0 = nose apex, 1 = aft flared rim
    const r = Math.sqrt(Math.max(t, 0.0)) * aftRadius;
    const y = t * length;
    pts.push(new THREE.Vector2(Math.max(r, i === 0 ? 0.001 : 0.004), y));
  }
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  // Map y ∈ [0, length] to z ∈ [0, length]
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Swept Hollow Dust-Tunnel Wake Ribbon Geometry (unit length 0 -> +1 along +Z, unit radius ~1.0).
 * Combines:
 *  - A sleek open 10-sided tapered cylinder sheath (creates authentic hollowed-tunnel glowing walls from ANY angle!)
 *  - Two subtle crossed internal axial fins (guarantees clear visibility even from pure overhead telescopic View 4!)
 * UV.x = lateral/circumferential coordinate, UV.y = axial distance along wake (0 at ship -> 1 at far tail).
 */
export function createWakeRibbonGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    na: [number, number, number],
    nb: [number, number, number],
    nc: [number, number, number],
    ua: Vec2,
    ub: Vec2,
    uc: Vec2,
  ) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    norm.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
    uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  // Part 1: Tapered hollow 10-sided wake sheath (gently expands behind prow, then holds razor-straight parallel corridor!)
  const radSegs = 10;
  const zSegs = 8;
  for (let iz = 0; iz < zSegs; iz++) {
    const t0 = iz / zSegs;
    const t1 = (iz + 1) / zSegs;
    // Rapid flare behind bow shock then nearly parallel interstellar wake scar
    const r0 = 0.55 + 0.65 * Math.pow(t0, 0.36) + 0.18 * t0;
    const r1 = 0.55 + 0.65 * Math.pow(t1, 0.36) + 0.18 * t1;

    for (let ir = 0; ir < radSegs; ir++) {
      const a0 = (ir / radSegs) * Math.PI * 2;
      const a1 = ((ir + 1) / radSegs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);

      const p00: [number, number, number] = [c0 * r0, s0 * r0, t0];
      const p10: [number, number, number] = [c1 * r0, s1 * r0, t0];
      const p11: [number, number, number] = [c1 * r1, s1 * r1, t1];
      const p01: [number, number, number] = [c0 * r1, s0 * r1, t1];

      const n0: [number, number, number] = [c0, s0, 0];
      const n1: [number, number, number] = [c1, s1, 0];

      // Encode sheath flag in uv.x ∈ [0, 1] (values 0..1 map to cylinder sheath)
      const u0 = ir / radSegs;
      const u1 = (ir + 1) / radSegs;
      pushTri(p00, p10, p11, n0, n1, n1, [u0, t0], [u1, t0], [u1, t1]);
      pushTri(p00, p11, p01, n0, n1, n0, [u0, t0], [u1, t1], [u0, t1]);
    }
  }

  // Part 2: Crossed horizontal & vertical luminous wake cards (tagged with uv.x ∈ [2.0, 3.0] so shader
  // renders crisp hollowed double-edge dust walls visible cleanly from overhead telescopic view!)
  const addCrossCard = (horizontal: boolean) => {
    for (let iz = 0; iz < zSegs; iz++) {
      const t0 = iz / zSegs;
      const t1 = (iz + 1) / zSegs;
      const w0 = 0.72 + 0.72 * Math.pow(t0, 0.38) + 0.22 * t0;
      const w1 = 0.72 + 0.72 * Math.pow(t1, 0.38) + 0.22 * t1;

      const p00: [number, number, number] = horizontal ? [-w0, 0, t0] : [0, -w0, t0];
      const p10: [number, number, number] = horizontal ? [w0, 0, t0] : [0, w0, t0];
      const p11: [number, number, number] = horizontal ? [w1, 0, t1] : [0, w1, t1];
      const p01: [number, number, number] = horizontal ? [-w1, 0, t1] : [0, -w1, t1];
      const n: [number, number, number] = horizontal ? [0, 1, 0] : [1, 0, 0];

      pushTri(p00, p10, p11, n, n, n, [2.0, t0], [3.0, t0], [3.0, t1]);
      pushTri(p00, p11, p01, n, n, n, [2.0, t0], [3.0, t1], [2.0, t1]);
    }
  };
  addCrossCard(true);
  addCrossCard(false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Collimated Cherenkov Antimatter Propulsion Needle Geometry (z = 0 at nozzle -> z = +1 at needle tip).
 * Crossed axial blades + slim collimated cone so it gleams razor-crisp from all viewing angles.
 */
export function createPlumeNeedleGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    ua: Vec2,
    ub: Vec2,
    uc: Vec2,
  ) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  // 3 crossed axial planes at 0°, 60°, 120° around Z axis -> perfectly volumetric needle from every angle
  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  for (const ang of angles) {
    const cx = Math.cos(ang);
    const cy = Math.sin(ang);
    const w0 = 1.0;
    const w1 = 0.08;
    const p00: [number, number, number] = [-cx * w0, -cy * w0, 0];
    const p10: [number, number, number] = [cx * w0, cy * w0, 0];
    const p11: [number, number, number] = [cx * w1, cy * w1, 1];
    const p01: [number, number, number] = [-cx * w1, -cy * w1, 1];

    pushTri(p00, p10, p11, [0, 0], [1, 0], [1, 1]);
    pushTri(p00, p11, p01, [0, 0], [1, 1], [0, 1]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
