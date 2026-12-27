import * as THREE from 'three';

/**
 * Converts any BufferGeometry to non-indexed triangles and attaches
 * `aBarycentric` (vec3) for crisp anti-aliased 3D wireframe proof mode,
 * plus optional `aMatZone` (float) per vertex.
 */
export function prepareWireframeGeometry(
  sourceGeom: THREE.BufferGeometry,
  zoneFn?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number
): THREE.BufferGeometry {
  const geom = sourceGeom.index ? sourceGeom.toNonIndexed() : sourceGeom.clone();
  if (!geom.getAttribute('normal')) {
    geom.computeVertexNormals();
  }
  const pos = geom.getAttribute('position') as THREE.BufferAttribute;
  const norm = geom.getAttribute('normal') as THREE.BufferAttribute;
  const count = pos.count;

  const bary = new Float32Array(count * 3);
  const zones = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const corner = i % 3;
    bary[i * 3 + corner] = 1.0;
    if (zoneFn) {
      zones[i] = zoneFn(
        pos.getX(i),
        pos.getY(i),
        pos.getZ(i),
        norm.getX(i),
        norm.getY(i),
        norm.getZ(i)
      );
    }
  }

  geom.setAttribute('aBarycentric', new THREE.BufferAttribute(bary, 3));
  geom.setAttribute('aMatZone', new THREE.BufferAttribute(zones, 1));
  return geom;
}

/**
 * Bowed 2x1 brushstroke ribbon card in XZ plane (x in -0.5..0.5, z in -0.5..0.5),
 * with subtle arch camber along X so oil paint strokes catch grazing light cleanly.
 */
export function createBowedStrokeGeometry(): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const bary: number[] = [];

  const pushTri = (
    a: [number, number, number, number, number],
    b: [number, number, number, number, number],
    c: [number, number, number, number, number]
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    uvs.push(a[3], a[4], b[3], b[4], c[3], c[4]);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    bary.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
  };

  // Left half quad: x in [-0.5, 0.0], z in [-0.5, 0.5]
  const p00: [number, number, number, number, number] = [-0.5, 0.0, -0.5, 0.0, 0.0];
  const p10: [number, number, number, number, number] = [0.0, 0.055, -0.5, 0.5, 0.0];
  const p20: [number, number, number, number, number] = [0.5, 0.0, -0.5, 1.0, 0.0];
  const p01: [number, number, number, number, number] = [-0.5, 0.0, 0.5, 0.0, 1.0];
  const p11: [number, number, number, number, number] = [0.0, 0.055, 0.5, 0.5, 1.0];
  const p21: [number, number, number, number, number] = [0.5, 0.0, 0.5, 1.0, 1.0];

  pushTri(p00, p01, p11);
  pushTri(p00, p11, p10);
  pushTri(p10, p11, p21);
  pushTri(p10, p21, p20);

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('aBarycentric', new THREE.Float32BufferAttribute(bary, 3));
  return geom;
}

/**
 * 3-segment tapered upright wheat/wildflower blade card (root y=0 to tip y=1).
 */
export function createWheatStalkGeometry(): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const bary: number[] = [];

  const rows: { y: number; w: number; z: number; v: number }[] = [
    { y: 0.0, w: 0.5, z: 0.0, v: 0.0 },
    { y: 0.34, w: 0.45, z: 0.03, v: 0.34 },
    { y: 0.68, w: 0.34, z: 0.10, v: 0.68 },
    { y: 1.0, w: 0.16, z: 0.22, v: 1.0 },
  ];

  const pushTri = (
    ax: number, ay: number, az: number, au: number, av: number,
    bx: number, by: number, bz: number, bu: number, bv: number,
    cx: number, cy: number, cz: number, cu: number, cv: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uvs.push(au, av, bu, bv, cu, cv);
    normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1);
    bary.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
  };

  for (let i = 0; i < rows.length - 1; i++) {
    const r0 = rows[i];
    const r1 = rows[i + 1];
    pushTri(-r0.w, r0.y, r0.z, 0, r0.v, r0.w, r0.y, r0.z, 1, r0.v, r1.w, r1.y, r1.z, 1, r1.v);
    pushTri(-r0.w, r0.y, r0.z, 0, r0.v, r1.w, r1.y, r1.z, 1, r1.v, -r1.w, r1.y, r1.z, 0, r1.v);
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('aBarycentric', new THREE.Float32BufferAttribute(bary, 3));
  return geom;
}

/**
 * Volumetric beam frustum extending along +Z from z=0 (uv.y=1) to z=length (uv.y=0).
 */
export function createBeamConeGeometry(nearR: number, farR: number, length: number, segs = 28): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const n0x = c0;
    const n0y = s0;
    const n1x = c1;
    const n1y = s1;

    // Quad made of 2 triangles
    const x0n = c0 * nearR;
    const y0n = s0 * nearR;
    const x1n = c1 * nearR;
    const y1n = s1 * nearR;

    const x0f = c0 * farR;
    const y0f = s0 * farR;
    const x1f = c1 * farR;
    const y1f = s1 * farR;

    const u0 = i / segs;
    const u1 = (i + 1) / segs;

    positions.push(
      x0n, y0n, 0,
      x0f, y0f, length,
      x1f, y1f, length,
      x0n, y0n, 0,
      x1f, y1f, length,
      x1n, y1n, 0
    );
    normals.push(
      n0x, n0y, 0.12,
      n0x, n0y, 0.12,
      n1x, n1y, 0.12,
      n0x, n0y, 0.12,
      n1x, n1y, 0.12,
      n1x, n1y, 0.12
    );
    uvs.push(u0, 1, u0, 0, u1, 0, u0, 1, u1, 0, u1, 1);
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geom;
}
