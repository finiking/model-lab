import * as THREE from 'three';

export interface JellyfishGeometrySet {
  bellGeometry: THREE.BufferGeometry;
  gonadGeometry: THREE.BufferGeometry;
  oralArmsGeometry: THREE.BufferGeometry;
  tentaclesGeometry: THREE.BufferGeometry;
}

/**
 * Builds high-detail translucent Bioluminescent Jellyfish anatomy:
 *  - bellGeometry: sculpted umbrella dome with scalloped marginal lappets & radial ribs
 *    vertex attributes: aBellProfile (0=apex -> 1=rim), aRadialRib ([0..1] canal rib)
 *  - gonadGeometry: 4 glowing cloverleaf horseshoe gonads + central manubrium stalk inside bell
 *  - oralArmsGeometry: 4 wide ruffled translucent ribbon oral arms trailing down
 *    vertex attribute: aTrailT (0=root -> 1=tip), aStrandId
 *  - tentaclesGeometry: 20 ultra-delicate trailing marginal filaments driven by current waves
 */
export function createJellyfishGeometries(): JellyfishGeometrySet {
  // 1. UMBRELLA BELL
  const bellPositions: number[] = [];
  const bellUvs: number[] = [];
  const bellProfile: number[] = [];
  const bellRibs: number[] = [];
  const bellIndices: number[] = [];

  const radialSegs = 56;
  const profileSegs = 26;

  for (let i = 0; i <= profileSegs; i++) {
    const t = i / profileSegs; // 0 = apex, 1 = curled inner velarium rim
    const theta = t * Math.PI * 0.66;
    // Slightly flared classic moon/sea-nettle dome profile with graceful inward curl at margin
    let baseR = Math.sin(theta) * (1.0 + 0.12 * Math.sin(t * Math.PI));
    let baseY = Math.cos(theta) * 0.72;
    if (t > 0.82) {
      const k = (t - 0.82) / 0.18;
      baseR -= k * k * 0.14;
      baseY -= k * 0.12;
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const phi = u * Math.PI * 2;
      // 16 scalloped marginal lappets + radial canal flutes
      const rib = 0.5 + 0.5 * Math.cos(phi * 16.0);
      const lappet = Math.sin(phi * 16.0) * 0.042 * Math.pow(t, 2.2);
      const r = Math.max(0.0008, baseR + rib * 0.022 * Math.sin(t * Math.PI));
      const y = baseY - lappet;

      bellPositions.push(Math.cos(phi) * r, y, Math.sin(phi) * r);
      bellUvs.push(u, t);
      bellProfile.push(t);
      bellRibs.push(rib);
    }
  }

  for (let i = 0; i < profileSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      bellIndices.push(a, d, b);
      bellIndices.push(b, d, c);
    }
  }

  const bellGeometry = new THREE.BufferGeometry();
  bellGeometry.setAttribute('position', new THREE.Float32BufferAttribute(bellPositions, 3));
  bellGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(bellUvs, 2));
  bellGeometry.setAttribute('aBellProfile', new THREE.Float32BufferAttribute(bellProfile, 1));
  bellGeometry.setAttribute('aRadialRib', new THREE.Float32BufferAttribute(bellRibs, 1));
  bellGeometry.setIndex(bellIndices);
  bellGeometry.computeVertexNormals();

  // 2. INNER LUMINOUS GONADS (4 clover-arranged horseshoe torus lobes + manubrium core)
  const gPos: number[] = [];
  const gUvs: number[] = [];
  const gIndices: number[] = [];

  const addLobe = (cx: number, cy: number, cz: number, rotY: number, majorR: number, minorR: number) => {
    const start = gPos.length / 3;
    const uSegs = 20;
    const vSegs = 12;
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    for (let i = 0; i <= uSegs; i++) {
      const u = i / uSegs;
      const a = (u - 0.5) * Math.PI * 1.55; // open horseshoe arc
      const taper = Math.sin(u * Math.PI);
      const rTube = minorR * (0.35 + 0.65 * Math.pow(taper, 0.55));
      for (let j = 0; j <= vSegs; j++) {
        const v = j / vSegs;
        const b = v * Math.PI * 2;
        const lx = (majorR + rTube * Math.cos(b)) * Math.cos(a);
        const lz = (majorR + rTube * Math.cos(b)) * Math.sin(a);
        const ly = rTube * Math.sin(b) * 1.25;

        const wx = cx + lx * cosY - lz * sinY;
        const wz = cz + lx * sinY + lz * cosY;
        const wy = cy + ly;
        gPos.push(wx, wy, wz);
        gUvs.push(u, v);
      }
    }
    for (let i = 0; i < uSegs; i++) {
      for (let j = 0; j < vSegs; j++) {
        const a = start + i * (vSegs + 1) + j;
        const b = start + (i + 1) * (vSegs + 1) + j;
        const c = start + (i + 1) * (vSegs + 1) + (j + 1);
        const d = start + i * (vSegs + 1) + (j + 1);
        gIndices.push(a, b, d);
        gIndices.push(b, c, d);
      }
    }
  };

  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
    addLobe(Math.cos(ang) * 0.27, 0.28, Math.sin(ang) * 0.27, -ang, 0.14, 0.058);
  }
  // Central glowing manubrium bell core
  const coreStart = gPos.length / 3;
  const cSegsU = 16;
  const cSegsV = 12;
  for (let i = 0; i <= cSegsV; i++) {
    const t = i / cSegsV;
    const y = 0.42 - t * 0.62;
    const r = Math.sin(t * Math.PI) * 0.16 + 0.025 * (1 - t);
    for (let j = 0; j <= cSegsU; j++) {
      const u = j / cSegsU;
      const phi = u * Math.PI * 2;
      const flute = 1.0 + 0.18 * Math.cos(phi * 4.0);
      gPos.push(Math.cos(phi) * r * flute, y, Math.sin(phi) * r * flute);
      gUvs.push(u, t);
    }
  }
  for (let i = 0; i < cSegsV; i++) {
    for (let j = 0; j < cSegsU; j++) {
      const a = coreStart + i * (cSegsU + 1) + j;
      const b = coreStart + (i + 1) * (cSegsU + 1) + j;
      const c = coreStart + (i + 1) * (cSegsU + 1) + (j + 1);
      const d = coreStart + i * (cSegsU + 1) + (j + 1);
      gIndices.push(a, d, b);
      gIndices.push(b, d, c);
    }
  }

  const gonadGeometry = new THREE.BufferGeometry();
  gonadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  gonadGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(gUvs, 2));
  gonadGeometry.setIndex(gIndices);
  gonadGeometry.computeVertexNormals();

  // 3. FOUR RUFFLED RIBBON ORAL ARMS
  const oaPos: number[] = [];
  const oaUvs: number[] = [];
  const oaTrailT: number[] = [];
  const oaStrand: number[] = [];
  const oaIdx: number[] = [];

  const armCount = 4;
  const armLenSegs = 40;
  const armWidthSegs = 4;

  for (let a = 0; a < armCount; a++) {
    const start = oaPos.length / 3;
    const baseAngle = (a / armCount) * Math.PI * 2 + 0.35;
    const armLength = 2.05 + (a % 2) * 0.32;

    for (let i = 0; i <= armLenSegs; i++) {
      const t = i / armLenSegs; // 0 = manubrium root, 1 = delicate flowing tip
      const y = 0.08 - t * armLength;
      const spiralAng = baseAngle + t * 2.4;
      const radialDrift = 0.14 + 0.10 * Math.sin(t * Math.PI * 1.4);
      const cx = Math.cos(spiralAng) * radialDrift;
      const cz = Math.sin(spiralAng) * radialDrift;

      // Wide ruffled frill near upper-mid, tapering smoothly to whisper tip
      const halfWidth = (0.16 * Math.pow(1.0 - t, 0.72) + 0.012) * Math.sin(Math.min(1, t * 6.0) * Math.PI * 0.5);
      const tx = -Math.sin(spiralAng);
      const tz = Math.cos(spiralAng);

      for (let j = 0; j <= armWidthSegs; j++) {
        const w = j / armWidthSegs; // 0..1 across ribbon
        const s = (w - 0.5) * 2.0; // -1..+1
        // Frilled ruffled edges
        const ruffle = Math.sin(t * 28.0 + a * 1.7 + s * 2.2) * 0.048 * Math.abs(s) * (1.0 - t * 0.5);
        const rx = cx + tx * s * halfWidth + Math.cos(spiralAng) * ruffle;
        const rz = cz + tz * s * halfWidth + Math.sin(spiralAng) * ruffle;
        const ry = y + Math.cos(t * 28.0 + a) * 0.015 * Math.abs(s);

        oaPos.push(rx, ry, rz);
        oaUvs.push(w, t);
        oaTrailT.push(t);
        oaStrand.push(a * 1.37);
      }
    }

    for (let i = 0; i < armLenSegs; i++) {
      for (let j = 0; j < armWidthSegs; j++) {
        const p0 = start + i * (armWidthSegs + 1) + j;
        const p1 = start + (i + 1) * (armWidthSegs + 1) + j;
        const p2 = start + (i + 1) * (armWidthSegs + 1) + (j + 1);
        const p3 = start + i * (armWidthSegs + 1) + (j + 1);
        oaIdx.push(p0, p1, p3);
        oaIdx.push(p1, p2, p3);
      }
    }
  }

  const oralArmsGeometry = new THREE.BufferGeometry();
  oralArmsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(oaPos, 3));
  oralArmsGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(oaUvs, 2));
  oralArmsGeometry.setAttribute('aTrailT', new THREE.Float32BufferAttribute(oaTrailT, 1));
  oralArmsGeometry.setAttribute('aStrandId', new THREE.Float32BufferAttribute(oaStrand, 1));
  oralArmsGeometry.setIndex(oaIdx);
  oralArmsGeometry.computeVertexNormals();

  // 4. TWENTY DELICATE MARGINAL FILAMENT TENTACLES
  const tPos: number[] = [];
  const tUvs: number[] = [];
  const tTrailT: number[] = [];
  const tStrand: number[] = [];
  const tIdx: number[] = [];

  const tentCount = 20;
  const tSegs = 28;

  for (let k = 0; k < tentCount; k++) {
    const start = tPos.length / 3;
    const phi = (k / tentCount) * Math.PI * 2;
    const len = 1.65 + ((k * 37) % 10) * 0.14;
    const anchorR = 0.78 + (k % 2) * 0.08;
    const anchorY = -0.34;
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);
    const tx = -sinP;
    const tz = cosP;

    for (let i = 0; i <= tSegs; i++) {
      const t = i / tSegs;
      const y = anchorY - t * len;
      const driftR = anchorR * (1.0 - t * 0.22) + Math.sin(t * 5.0 + k) * 0.06 * t;
      const cx = cosP * driftR;
      const cz = sinP * driftR;
      const halfW = 0.015 * (1.0 - t * 0.72);

      // Ribbon pair facing outward
      tPos.push(cx - tx * halfW, y, cz - tz * halfW);
      tUvs.push(0, t);
      tTrailT.push(t);
      tStrand.push(k * 0.73 + 5.0);

      tPos.push(cx + tx * halfW, y, cz + tz * halfW);
      tUvs.push(1, t);
      tTrailT.push(t);
      tStrand.push(k * 0.73 + 5.0);
    }

    for (let i = 0; i < tSegs; i++) {
      const p0 = start + i * 2;
      const p1 = p0 + 1;
      const p2 = p0 + 2;
      const p3 = p0 + 3;
      tIdx.push(p0, p2, p1);
      tIdx.push(p1, p2, p3);
    }
  }

  const tentaclesGeometry = new THREE.BufferGeometry();
  tentaclesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  tentaclesGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(tUvs, 2));
  tentaclesGeometry.setAttribute('aTrailT', new THREE.Float32BufferAttribute(tTrailT, 1));
  tentaclesGeometry.setAttribute('aStrandId', new THREE.Float32BufferAttribute(tStrand, 1));
  tentaclesGeometry.setIndex(tIdx);
  tentaclesGeometry.computeVertexNormals();

  return {
    bellGeometry,
    gonadGeometry,
    oralArmsGeometry,
    tentaclesGeometry,
  };
}
