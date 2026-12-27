import * as THREE from 'three';

/**
 * Builds an anatomically sculpted, strictly C1-continuous Humpback Whale (Megaptera novaeangliae)
 * facing +Z (rostrum at +2.20, tail flukes at -2.42) with custom vertex attributes:
 *  - aSwimPhase: 0 (rostrum) -> 1 (fluke tips) for traveling-wave spine swimming
 *  - aVentral:   0 (dark slate-indigo dorsal) -> 1 (pale pleated ventral belly & flipper underside)
 *  - aBioMask:   bioluminescent constellation vein & barnacle-ring pattern mask [0..1]
 *  - aFinSide:   -1 (left pectoral), 0 (body/flukes), +1 (right pectoral) for fin banking
 */
export function createHumpbackWhaleGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const swimPhases: number[] = [];
  const ventrals: number[] = [];
  const bioMasks: number[] = [];
  const finSides: number[] = [];
  const indices: number[] = [];

  const pushVertex = (
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    swimPhase: number,
    ventral: number,
    bioMask: number,
    finSide: number
  ) => {
    positions.push(x, y, z);
    normals.push(0, 1, 0);
    uvs.push(u, v);
    swimPhases.push(swimPhase);
    ventrals.push(ventral);
    bioMasks.push(bioMask);
    finSides.push(finSide);
  };

  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  // Strictly C1-continuous bell-taper helper: peak at tPeak, smooth zero-slope crest, zero discontinuities!
  const smoothProfile = (
    t: number,
    tPeak: number,
    peakVal: number,
    tailVal: number,
    noseExp: number,
    tailExp: number
  ): number => {
    if (t <= tPeak) {
      const k = Math.max(0, t / tPeak);
      return 0.001 + (peakVal - 0.001) * Math.sin(Math.pow(k, noseExp) * Math.PI * 0.5);
    }
    const k = Math.min(1, (t - tPeak) / (1.0 - tPeak));
    const cosDrop = 0.5 + 0.5 * Math.cos(k * Math.PI);
    return tailVal + (peakVal - tailVal) * Math.pow(cosDrop, tailExp);
  };

  // =========================================================================
  // 1. MAIN TORSO + ROSTRUM + VENTRAL THROAT PLEATS + FALCATE DORSAL FIN + PEDUNCLE
  // =========================================================================
  const L = 4.35; // nose at +2.20, peduncle end at -2.15
  const segsZ = 92;
  const segsR = 48;
  const baseIdx = 0;

  for (let i = 0; i <= segsZ; i++) {
    const t = i / segsZ; // 0 = nose tip (+Z), 1 = tail fluke junction (-Z)
    const zBase = 2.20 - t * L;

    // Graceful hydrodynamic S-curve along whale spine
    const spineY =
      Math.sin(t * Math.PI) * 0.11 -
      smoothstep(0.0, 0.24, t) * 0.03 +
      Math.sin((t - 0.66) * Math.PI * 1.35) * 0.035 * smoothstep(0.55, 0.95, t);

    // Strictly C1-continuous anatomical hull cross-section profiles (ZERO ledges/steps!)
    const halfW = smoothProfile(t, 0.31, 0.625, 0.056, 0.64, 1.12);
    const dorsalH = smoothProfile(t, 0.35, 0.515, 0.095, 0.68, 1.18);
    const ventralH = smoothProfile(t, 0.33, 0.575, 0.082, 0.62, 1.32);

    // Authentic swept-back humpback dorsal hump + curved falcate fin (asymmetric leading ramp, concave rear hook!)
    const humpEnv = Math.exp(-Math.pow((t - 0.645) / 0.058, 2)) * 0.082;
    let finPeak = 0;
    let finSweepBack = 0;
    if (t > 0.60 && t < 0.728) {
      if (t <= 0.688) {
        const u = (t - 0.60) / 0.088;
        finPeak = Math.pow(Math.sin(u * Math.PI * 0.5), 1.65) * 0.165;
        finSweepBack = Math.pow(u, 2.2) * 0.115;
      } else {
        const u = (t - 0.688) / 0.040;
        // Steep concave trailing edge of falcate dorsal fin
        finPeak = Math.pow(1.0 - u, 1.85) * 0.165;
        finSweepBack = (1.0 - u) * 0.115;
      }
    }

    const peduncleKeel = smoothstep(0.68, 0.98, t);

    for (let j = 0; j <= segsR; j++) {
      const v = j / segsR;
      const theta = v * Math.PI * 2; // 0 = dorsal crest, PI/2 = right, PI = ventral belly
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const isDorsal = cosT >= 0;
      const rY = isDorsal ? dorsalH : ventralH;

      // Hydrofoil peduncle vertical keeling near tail stock
      const shapeExpX = 1.0 + peduncleKeel * 0.28;
      const shapeExpY = 1.0 - peduncleKeel * 0.14;
      let x = Math.sign(sinT) * Math.pow(Math.abs(sinT), shapeExpX) * halfW;
      let y = spineY + Math.sign(cosT) * Math.pow(Math.abs(cosT), shapeExpY) * rY;
      let z = zBase;

      // Sculpted dorsal hump + swept-back falcate dorsal fin along dorsal crest
      if (cosT > 0.72) {
        const crestMask = Math.pow((cosT - 0.72) / 0.28, 2.4);
        y += humpEnv * crestMask;
        const sharpCrest = Math.pow(Math.max(0, (cosT - 0.89) / 0.11), 1.7);
        y += finPeak * sharpCrest;
        z -= finSweepBack * sharpCrest;
        x *= 1.0 - sharpCrest * Math.min(0.74, finPeak * 4.2);
      }

      // Iconic Humpback rostrum tubercles (knobby sensory bumps along upper jaw & snout, t in 0.02..0.24)
      const headMask = smoothstep(0.015, 0.05, t) * (1.0 - smoothstep(0.19, 0.25, t));
      if (headMask > 0.01 && cosT > 0.15) {
        const tubercleWave =
          Math.pow(Math.max(0, Math.sin(t * 95.0) * Math.cos(theta * 5.0)), 2.0) * 0.024;
        y += tubercleWave * headMask;
        x += Math.sign(sinT) * tubercleWave * 0.45 * headMask;
      }

      // Subtle curved mouthline crease tucked neatly along lower jaw edge (t in 0.02..0.22)
      const mouthMask = smoothstep(0.02, 0.06, t) * (1.0 - smoothstep(0.17, 0.23, t));
      const mouthLine = Math.exp(-Math.pow((cosT + 0.16) / 0.042, 2));
      x *= 1.0 - 0.028 * mouthMask * mouthLine;

      // Pleated ventral throat grooves (18 longitudinal rorqual pleats along throat/chest)
      const throatMask =
        smoothstep(0.05, 0.13, t) *
        (1.0 - smoothstep(0.47, 0.57, t)) *
        smoothstep(-0.18, -0.58, cosT);
      if (throatMask > 0.005) {
        const groove = Math.sin(theta * 18.0) * 0.022 * throatMask;
        y -= groove;
        x *= 1.0 + groove * 0.42;
      }

      // Ventral pigmentation mask (pale pleated throat/belly, rich dark slate dorsal back)
      const ventral = Math.min(
        1,
        Math.max(
          0,
          smoothstep(-0.12, -0.72, cosT) * (1.0 - 0.42 * smoothstep(0.58, 0.90, t))
        )
      );

      // Bioluminescent constellation lines running gracefully along flanks & dorsal crest
      const flankLine1 = Math.exp(-Math.pow((Math.abs(cosT) - 0.24 - 0.14 * Math.sin(t * 7.5)) / 0.085, 2));
      const flankLine2 = Math.exp(-Math.pow((cosT - 0.66 + 0.1 * Math.cos(t * 9.0)) / 0.065, 2));
      const nodePulse = 0.5 + 0.5 * Math.sin(t * 36.0 + Math.abs(sinT) * 8.0);
      const bioMask = Math.min(
        1.0,
        (flankLine1 * (0.45 + 0.55 * nodePulse) + flankLine2 * 0.85) *
          smoothstep(0.03, 0.12, t) *
          (1.0 - smoothstep(0.92, 1.0, t)) +
          throatMask * 0.30
      );

      pushVertex(x, y, z, t, v, t, ventral, bioMask, 0);
    }
  }

  for (let i = 0; i < segsZ; i++) {
    for (let j = 0; j < segsR; j++) {
      const a = baseIdx + i * (segsR + 1) + j;
      const b = baseIdx + (i + 1) * (segsR + 1) + j;
      const c = baseIdx + (i + 1) * (segsR + 1) + (j + 1);
      const d = baseIdx + i * (segsR + 1) + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // =========================================================================
  // 2. LONG SCALLOPED PECTORAL FLIPPERS (LEFT & RIGHT WING-LIKE HYDROFOILS)
  // =========================================================================
  const addPectoralFlipper = (side: -1 | 1) => {
    const startIdx = positions.length / 3;
    const spanSegs = 30;
    const chordSegs = 20;
    const spanLen = 1.48;

    for (let i = 0; i <= spanSegs; i++) {
      const s = i / spanSegs; // 0 = nestled inside shoulder, 1 = graceful tapered wingtip
      const baseX = side * (0.42 + s * spanLen);
      const sweepZ = 0.68 - s * 0.88 - Math.sin(s * Math.PI) * 0.12;
      const archY = -0.15 - Math.sin(s * Math.PI * 0.85) * 0.19 + Math.pow(s, 2.2) * 0.09;

      const baseChord = (0.46 * Math.pow(1.0 - s * 0.76, 0.72) + 0.04) * (1.0 - smoothstep(0.92, 1.0, s) * 0.82);
      const tubercleBump = Math.pow(Math.max(0, Math.sin(s * Math.PI * 8.5)), 1.6) * 0.052 * (1.0 - s * 0.45);
      const thick = (0.092 * Math.pow(1.0 - s * 0.84, 0.85) + 0.007) * (1.0 - smoothstep(0.94, 1.0, s) * 0.74);

      const twist = -0.12 + s * 0.24;
      const cosTw = Math.cos(twist);
      const sinTw = Math.sin(twist);

      for (let j = 0; j <= chordSegs; j++) {
        const cv = j / chordSegs;
        const ang = cv * Math.PI * 2;
        const cCos = Math.cos(ang);
        const cSin = Math.sin(ang);

        const isLeading = cCos > 0;
        const localZ =
          (cCos * 0.52 + 0.04) * baseChord + (isLeading ? tubercleBump * Math.pow(cCos, 2.0) : 0);
        const foilThickScale = Math.pow(0.5 + 0.5 * cCos, 0.42);
        const localY = cSin * thick * foilThickScale;

        const rz = localZ * cosTw - localY * sinTw;
        const ry = localZ * sinTw + localY * cosTw;

        const wx = baseX;
        const wy = archY + ry;
        const wz = sweepZ + rz;

        // Sculpted contrast: dark slate dorsal wing surface with bright scalloped leading tubercles & pale underside!
        const leadingEdgeHighlight = isLeading ? Math.pow(cCos, 3.0) * 0.42 + tubercleBump * 5.0 : 0;
        const ventral = cSin < 0
          ? Math.min(0.92, 0.62 + s * 0.26)
          : Math.min(0.75, 0.08 + s * 0.16 + leadingEdgeHighlight);
        const edgeGlow = Math.pow(Math.abs(cCos), 3.0) * (0.50 + 0.45 * s) + tubercleBump * 5.5;
        const bioMask = Math.min(1.0, edgeGlow * 0.82);
        const swimPhase = 0.30 + s * 0.16;

        pushVertex(wx, wy, wz, s, cv, swimPhase, ventral, bioMask, side);
      }
    }

    for (let i = 0; i < spanSegs; i++) {
      for (let j = 0; j < chordSegs; j++) {
        const a = startIdx + i * (chordSegs + 1) + j;
        const b = startIdx + (i + 1) * (chordSegs + 1) + j;
        const c = startIdx + (i + 1) * (chordSegs + 1) + (j + 1);
        const d = startIdx + i * (chordSegs + 1) + (j + 1);
        if (side > 0) {
          indices.push(a, b, d);
          indices.push(b, c, d);
        } else {
          indices.push(a, d, b);
          indices.push(b, d, c);
        }
      }
    }
  };

  addPectoralFlipper(1);
  addPectoralFlipper(-1);

  // =========================================================================
  // 3. WIDE CRESCENT TAIL FLUKES (SCALLOPED TRAILING EDGE + CENTRAL NOTCH)
  // =========================================================================
  const addTailFlukeHalf = (side: -1 | 1) => {
    const startIdx = positions.length / 3;
    const spanSegs = 24;
    const chordSegs = 16;
    const halfSpan = 0.88;

    for (let i = 0; i <= spanSegs; i++) {
      const s = i / spanSegs;
      const wx = side * (s * halfSpan);

      const leadZ = -1.86 - Math.pow(s, 1.35) * 0.54;
      const notchCut = Math.exp(-Math.pow(s / 0.14, 2)) * 0.18;
      const scallop = Math.sin(s * Math.PI * 6.0) * 0.024 * smoothstep(0.15, 0.85, s);
      const trailZ = -2.38 - Math.pow(s, 1.85) * 0.12 + notchCut + scallop + Math.pow(s, 3.0) * 0.14;

      const centerZ = 0.5 * (leadZ + trailZ);
      const halfChord = Math.max(0.018, 0.5 * (leadZ - trailZ)) * (1.0 - smoothstep(0.93, 1.0, s) * 0.72);
      const thick = (0.066 * Math.pow(1.0 - s * 0.86, 0.9) + 0.006) * (1.0 - smoothstep(0.95, 1.0, s) * 0.7);
      const archY = 0.02 + Math.sin(s * Math.PI * 0.75) * 0.035;

      for (let j = 0; j <= chordSegs; j++) {
        const cv = j / chordSegs;
        const ang = cv * Math.PI * 2;
        const cCos = Math.cos(ang);
        const cSin = Math.sin(ang);

        const wz = centerZ + cCos * halfChord;
        const foilThick = Math.pow(0.5 + 0.5 * cCos, 0.45);
        const wy = archY + cSin * thick * foilThick;

        const ventral = cSin < 0 ? 0.76 : 0.06;
        const bioMask = Math.min(1.0, Math.pow(Math.abs(cCos), 2.5) * 0.72 + s * 0.34);
        const swimPhase = Math.min(1.08, 0.92 + s * 0.15);

        pushVertex(wx, wy, wz, s, cv, swimPhase, ventral, bioMask, 0);
      }
    }

    for (let i = 0; i < spanSegs; i++) {
      for (let j = 0; j < chordSegs; j++) {
        const a = startIdx + i * (chordSegs + 1) + j;
        const b = startIdx + (i + 1) * (chordSegs + 1) + j;
        const c = startIdx + (i + 1) * (chordSegs + 1) + (j + 1);
        const d = startIdx + i * (chordSegs + 1) + (j + 1);
        if (side > 0) {
          indices.push(a, b, d);
          indices.push(b, c, d);
        } else {
          indices.push(a, d, b);
          indices.push(b, d, c);
        }
      }
    }
  };

  addTailFlukeHalf(1);
  addTailFlukeHalf(-1);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aSwimPhase', new THREE.Float32BufferAttribute(swimPhases, 1));
  geom.setAttribute('aVentral', new THREE.Float32BufferAttribute(ventrals, 1));
  geom.setAttribute('aBioMask', new THREE.Float32BufferAttribute(bioMasks, 1));
  geom.setAttribute('aFinSide', new THREE.Float32BufferAttribute(finSides, 1));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}
