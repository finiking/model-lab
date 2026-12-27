import * as THREE from 'three';

/**
 * Builds a sleek fusiform Silver Sardine mesh facing +Z (nose at +0.16, forked tail at -0.17)
 * designed for 360-instance GPU Boids rendering with vertex-shader tail-beat swimming.
 * Custom attribute:
 *  - aSwimT: 0 (head) -> 1 (forked tail tips)
 *  - aFlank: 0 (dark steel-blue dorsal) -> 1 (mirror-silver flank & belly)
 */
export function createSardineGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const swimT: number[] = [];
  const flanks: number[] = [];
  const indices: number[] = [];

  const segsZ = 14;
  const segsR = 10;
  const bodyLen = 0.27; // +0.16 to -0.11

  for (let i = 0; i <= segsZ; i++) {
    const t = i / segsZ; // 0 = snout, 1 = tail peduncle
    const z = 0.16 - t * bodyLen;
    // Sleek hydrodynamic sardine teardrop profile
    const profile = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const halfW = 0.002 + profile * 0.024;
    const halfH = 0.002 + profile * 0.044;

    for (let j = 0; j <= segsR; j++) {
      const v = j / segsR;
      const ang = v * Math.PI * 2;
      const x = Math.sin(ang) * halfW;
      const y = Math.cos(ang) * halfH;

      positions.push(x, y, z);
      uvs.push(t, v);
      swimT.push(t * 0.78);
      // Top dorsal ridge dark, flanks & belly mirror silver
      const flankVal = Math.max(0, Math.min(1, (0.65 - Math.cos(ang)) * 0.95));
      flanks.push(flankVal);
    }
  }

  for (let i = 0; i < segsZ; i++) {
    for (let j = 0; j < segsR; j++) {
      const a = i * (segsR + 1) + j;
      const b = (i + 1) * (segsR + 1) + j;
      const c = (i + 1) * (segsR + 1) + (j + 1);
      const d = i * (segsR + 1) + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Forked Caudal Tail Fin (two crisp sleek fin blades extending from -0.10 to -0.185)
  const tailStart = positions.length / 3;
  const tailVerts: [number, number, number, number, number][] = [
    [0, 0.008, -0.100, 0.75, 0.75],   // 0 top peduncle
    [0, -0.008, -0.100, 0.75, 0.75],  // 1 bottom peduncle
    [0, 0.048, -0.185, 1.0, 0.95],    // 2 upper fork tip
    [0, 0.000, -0.140, 0.88, 0.85],   // 3 central fork notch
    [0, -0.048, -0.185, 1.0, 0.95],   // 4 lower fork tip
  ];
  for (const [x, y, z, st, fl] of tailVerts) {
    positions.push(x, y, z);
    uvs.push(st, 0.5);
    swimT.push(st);
    flanks.push(fl);
  }
  // Both sides so tail catches light cleanly from every angle
  indices.push(tailStart + 0, tailStart + 2, tailStart + 3);
  indices.push(tailStart + 0, tailStart + 3, tailStart + 1);
  indices.push(tailStart + 1, tailStart + 3, tailStart + 4);
  indices.push(tailStart + 0, tailStart + 3, tailStart + 2);
  indices.push(tailStart + 0, tailStart + 1, tailStart + 3);
  indices.push(tailStart + 1, tailStart + 4, tailStart + 3);

  // Small Dorsal Fin
  const dorsalStart = positions.length / 3;
  const dorsalVerts: [number, number, number, number, number][] = [
    [0, 0.041, 0.035, 0.35, 0.25],
    [0, 0.070, -0.015, 0.50, 0.45],
    [0, 0.032, -0.038, 0.56, 0.30],
  ];
  for (const [x, y, z, st, fl] of dorsalVerts) {
    positions.push(x, y, z);
    uvs.push(st, 0.0);
    swimT.push(st);
    flanks.push(fl);
  }
  indices.push(dorsalStart, dorsalStart + 1, dorsalStart + 2);
  indices.push(dorsalStart, dorsalStart + 2, dorsalStart + 1);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aSwimT', new THREE.Float32BufferAttribute(swimT, 1));
  geom.setAttribute('aFlank', new THREE.Float32BufferAttribute(flanks, 1));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}
