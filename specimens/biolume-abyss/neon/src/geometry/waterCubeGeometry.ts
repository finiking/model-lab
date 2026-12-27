import * as THREE from 'three';
import {
  CUBE_H,
  CUBE_HALF_D,
  CUBE_HALF_H,
  CUBE_HALF_W,
  WATER_INNER_HALF,
} from '../sim/constants';
import { evalSeabedHeight } from '../sim/waveMath';

/**
 * Top water surface mesh (128x128) lying at Y = 0 in local space (vertex shader lifts it to WATER_Y + Gerstner).
 */
export function createWaterSurfaceGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(WATER_INNER_HALF * 2, WATER_INNER_HALF * 2, 128, 128);
  geo.rotateX(-Math.PI * 0.5);
  return geo;
}

/**
 * Builds the 4 vertical side water volume curtains hugging the inner glass walls (X = ±4.95, Z = ±4.95).
 * Each vertex stores:
 *  - position: (x, 0, z) with exact wall coordinates
 *  - uv: (uAlongWall [0..1], vBottomToTop [0..1])
 *  - aBottomY: exact evalSeabedHeight(x, z) so the curtain seamlessly touches the seabed & rises to exact Gerstner wave height!
 *  - aWallNormal: outward wall normal for crisp Fresnel & meniscus refraction
 */
export function createSideWaterCurtainsGeometry(): THREE.BufferGeometry {
  const half = WATER_INNER_HALF;
  const hSegs = 112;
  const vSegs = 16;

  const positions: number[] = [];
  const uvs: number[] = [];
  const bottomYs: number[] = [];
  const wallNormals: number[] = [];
  const indices: number[] = [];

  const addWall = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    nx: number,
    nz: number
  ) => {
    const start = positions.length / 3;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs; // 0 = seabed, 1 = Gerstner wave surface meniscus
      for (let ih = 0; ih <= hSegs; ih++) {
        const u = ih / hSegs;
        const x = x0 + (x1 - x0) * u;
        const z = z0 + (z1 - z0) * u;
        const by = evalSeabedHeight(x, z) - 0.04;
        positions.push(x, 0, z);
        uvs.push(u, v);
        bottomYs.push(by);
        wallNormals.push(nx, 0, nz);
      }
    }
    for (let iv = 0; iv < vSegs; iv++) {
      for (let ih = 0; ih < hSegs; ih++) {
        const a = start + iv * (hSegs + 1) + ih;
        const b = a + 1;
        const c = a + (hSegs + 1);
        const d = c + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  };

  addWall(-half, half, half, half, 0, 1);   // Front (+Z)
  addWall(half, half, half, -half, 1, 0);   // Right (+X)
  addWall(half, -half, -half, -half, 0, -1); // Back (-Z)
  addWall(-half, -half, -half, half, -1, 0); // Left (-X)

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aBottomY', new THREE.Float32BufferAttribute(bottomYs, 1));
  geo.setAttribute('aWallNormal', new THREE.Float32BufferAttribute(wallNormals, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds razor-clean rimless optical glass cube walls (open top, 4 sides + subtle bottom rim).
 */
export function createOpticalGlassWallsGeometry(): THREE.BufferGeometry {
  const hw = CUBE_HALF_W;
  const hd = CUBE_HALF_D;
  const hh = CUBE_HALF_H;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addPanel = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number]
  ) => {
    const start = positions.length / 3;
    const pts = [p0, p1, p2, p3];
    const uvList: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    for (let i = 0; i < 4; i++) {
      positions.push(pts[i][0], pts[i][1], pts[i][2]);
      normals.push(n[0], n[1], n[2]);
      uvs.push(uvList[i][0], uvList[i][1]);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  };

  // Front (+Z)
  addPanel([-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd], [0, 0, 1]);
  // Right (+X)
  addPanel([hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd], [1, 0, 0]);
  // Back (-Z)
  addPanel([hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd], [0, 0, -1]);
  // Left (-X)
  addPanel([-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd], [-1, 0, 0]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds crisp architectural chamfered optical-glass edge seams (12 ultra-fine bevel edges)
 * that catch cyan-white rimless Starphire glass highlights without any bulky frame.
 */
export function createGlassChamferEdgesGroup(edgeMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const hw = CUBE_HALF_W;
  const hd = CUBE_HALF_D;
  const hh = CUBE_HALF_H;
  const r = 0.022;

  const vertGeo = new THREE.BoxGeometry(r, CUBE_H + r, r);
  const horizXGeo = new THREE.BoxGeometry(hw * 2 + r, r, r);
  const horizZGeo = new THREE.BoxGeometry(r, r, hd * 2 + r);

  // 4 vertical optical glass corner mitered joints
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const m = new THREE.Mesh(vertGeo, edgeMat);
      m.position.set(sx * hw, 0, sz * hd);
      group.add(m);
    }
  }
  // 4 top & 4 bottom rimless polished glass chamfers
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const mx = new THREE.Mesh(horizXGeo, edgeMat);
      mx.position.set(0, sy * hh, sz * hd);
      group.add(mx);
    }
    for (const sx of [-1, 1]) {
      const mz = new THREE.Mesh(horizZGeo, edgeMat);
      mz.position.set(sx * hw, sy * hh, 0);
      group.add(mz);
    }
  }
  return group;
}

/**
 * Creates a clean glowing optical-glass measurement tray frame used to visually cradle
 * each of the 4 floating ocean strata during Key 4 (4-Strata Axial Ecosystem Slice).
 */
export function createStratumTrayFrame(
  yLevel: number,
  accentColor: string
): { group: THREE.Group; lineMat: THREE.LineBasicMaterial; plateMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const hw = CUBE_HALF_W + 0.04;
  const hd = CUBE_HALF_D + 0.04;

  const pts: number[] = [
    // Perimeter square
    -hw, yLevel, -hd,  hw, yLevel, -hd,
     hw, yLevel, -hd,  hw, yLevel,  hd,
     hw, yLevel,  hd, -hw, yLevel,  hd,
    -hw, yLevel,  hd, -hw, yLevel, -hd,
  ];
  // Subtle oceanographic tick marks along the 4 edges
  for (let i = -4; i <= 4; i++) {
    const t = i * 1.0;
    const tick = i === 0 ? 0.34 : 0.16;
    pts.push(t, yLevel, hd, t, yLevel, hd - tick);
    pts.push(t, yLevel, -hd, t, yLevel, -hd + tick);
    pts.push(hw, yLevel, t, hw - tick, yLevel, t);
    pts.push(-hw, yLevel, t, -hw + tick, yLevel, t);
  }
  // Crisp corner vertical brackets
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pts.push(sx * hw, yLevel, sz * hd, sx * hw, yLevel + 0.42, sz * hd);
    }
  }

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(accentColor),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.renderOrder = 25;
  group.add(lines);

  const plateMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(accentColor),
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, hd * 2), plateMat);
  plate.rotation.x = -Math.PI * 0.5;
  plate.position.y = yLevel;
  plate.renderOrder = 24;
  group.add(plate);

  return { group, lineMat, plateMat };
}
