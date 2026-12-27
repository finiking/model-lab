import * as THREE from 'three';

export interface SpurGearParams {
  teeth: number;
  module: number;
  thickness: number;
  boreRadius?: number;
  spokes?: number;
  bevel?: boolean;
}

/**
 * Generates a precision horological spur gear with involute-approximated trapezoidal teeth
 * and optional watchmaker spoked cutouts.
 * Pitch radius = (teeth * module) / 2.
 */
export function createSpurGearGeometry(params: SpurGearParams): THREE.ExtrudeGeometry {
  const { teeth, module: m, thickness, boreRadius = m * 1.15, spokes = 0, bevel = true } = params;
  const pitchR = (teeth * m) / 2;
  const outerR = pitchR + 0.85 * m;
  const rootR = Math.max(boreRadius + m * 0.6, pitchR - 1.08 * m);

  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    // Center tooth i symmetrically around angle i * step (tip centered at 0, valley centered at 0.5 * step)
    const aCenter = i * step;
    const aRootL = aCenter - step * 0.34;
    const aTipL = aCenter - step * 0.14;
    const aTipR = aCenter + step * 0.14;
    const aRootR = aCenter + step * 0.34;

    const p0x = Math.cos(aRootL) * rootR;
    const p0y = Math.sin(aRootL) * rootR;
    if (i === 0) {
      shape.moveTo(p0x, p0y);
    } else {
      shape.lineTo(p0x, p0y);
    }

    shape.lineTo(Math.cos(aTipL) * outerR, Math.sin(aTipL) * outerR);
    shape.lineTo(Math.cos(aTipR) * outerR, Math.sin(aTipR) * outerR);
    shape.lineTo(Math.cos(aRootR) * rootR, Math.sin(aRootR) * rootR);
  }
  shape.closePath();

  // Center shaft bore hole
  if (boreRadius > 0.01) {
    const bore = new THREE.Path();
    bore.absarc(0, 0, boreRadius, 0, Math.PI * 2, true);
    shape.holes.push(bore);
  }

  // Horological spoked window cutouts
  if (spokes >= 3 && rootR - boreRadius > m * 2.5) {
    const innerWindowR = boreRadius + (rootR - boreRadius) * 0.28;
    const outerWindowR = rootR - (rootR - boreRadius) * 0.22;
    const sector = (Math.PI * 2) / spokes;
    const pad = Math.min(0.24, sector * 0.2);

    for (let s = 0; s < spokes; s++) {
      const startA = s * sector + pad;
      const endA = (s + 1) * sector - pad;
      if (endA <= startA + 0.06) continue;

      const cutout = new THREE.Path();
      const segs = 10;
      for (let k = 0; k <= segs; k++) {
        const a = startA + ((endA - startA) * k) / segs;
        const x = Math.cos(a) * outerWindowR;
        const y = Math.sin(a) * outerWindowR;
        if (k === 0) cutout.moveTo(x, y);
        else cutout.lineTo(x, y);
      }
      for (let k = segs; k >= 0; k--) {
        const a = startA + ((endA - startA) * k) / segs;
        cutout.lineTo(Math.cos(a) * innerWindowR, Math.sin(a) * innerWindowR);
      }
      cutout.closePath();
      shape.holes.push(cutout);
    }
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel ? Math.min(0.012, m * 0.16) : 0,
    bevelThickness: bevel ? Math.min(0.014, thickness * 0.15) : 0,
    curveSegments: 16,
  });

  // Center thickness along Z, then rotate so gear lies flat in XZ plane (axis = Y)
  geom.translate(0, 0, -thickness / 2);
  geom.rotateX(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Generates an asymmetric sawtooth ratchet wheel (棘轮) for the top wind lever hub.
 */
export function createRatchetWheelGeometry(
  teeth: number,
  outerRadius: number,
  thickness: number
): THREE.ExtrudeGeometry {
  const innerR = outerRadius * 0.80;
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const aTip = a0 + step * 0.78;
    const aDrop = a0 + step * 0.86;

    const x0 = Math.cos(a0) * innerR;
    const y0 = Math.sin(a0) * innerR;
    if (i === 0) shape.moveTo(x0, y0);
    else shape.lineTo(x0, y0);

    shape.lineTo(Math.cos(aTip) * outerRadius, Math.sin(aTip) * outerRadius);
    shape.lineTo(Math.cos(aDrop) * innerR, Math.sin(aDrop) * innerR);
  }
  shape.closePath();

  const bore = new THREE.Path();
  bore.absarc(0, 0, outerRadius * 0.34, 0, Math.PI * 2, true);
  shape.holes.push(bore);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 1,
  });
  geom.translate(0, 0, -thickness / 2);
  geom.rotateX(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Generates a curved sickle-shaped iris diaphragm blade pivoted at local origin (0, 0, 0).
 * When 9 blades are arranged evenly on a circle of radius `pivotRadius` and rotated in unison,
 * they smoothly open to f/1.4 and close down to a crisp nonagonal f/16 pinhole.
 */
export function createIrisBladeGeometry(outerRadius: number, thickness = 0.012): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Pivot sits at (0,0); blade arcs inward along +X / +Y toward optical axis
  shape.moveTo(-0.07, -0.05);
  shape.quadraticCurveTo(outerRadius * 0.42, -0.14, outerRadius * 0.92, outerRadius * 0.24);
  shape.quadraticCurveTo(outerRadius * 1.04, outerRadius * 0.42, outerRadius * 0.82, outerRadius * 0.56);
  shape.quadraticCurveTo(outerRadius * 0.38, outerRadius * 0.30, -0.06, 0.08);
  shape.quadraticCurveTo(-0.11, 0.02, -0.07, -0.05);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 14,
  });
  geom.translate(0, 0, -thickness / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Rounded stadium (capsule) 2D footprint matching the unmistakable Leica M rangefinder body profile.
 */
export function createRangefinderBodyShape(width: number, depth: number): THREE.Shape {
  const r = depth / 2;
  const halfStraight = Math.max(0.01, width / 2 - r);
  const s = new THREE.Shape();
  s.absarc(-halfStraight, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  s.lineTo(halfStraight, -r);
  s.absarc(halfStraight, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-halfStraight, r);
  s.closePath();
  return s;
}

/**
 * Hollow stadium ring shape for sleek translucent shell walls and CNC-machined bezel rims.
 */
export function createRangefinderShellWallShape(
  width: number,
  depth: number,
  wallThickness: number
): THREE.Shape {
  const outer = createRangefinderBodyShape(width, depth);
  const innerW = width - wallThickness * 2;
  const innerD = depth - wallThickness * 2;
  const r = innerD / 2;
  const halfStraight = Math.max(0.01, innerW / 2 - r);

  const hole = new THREE.Path();
  hole.absarc(-halfStraight, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  hole.lineTo(halfStraight, -r);
  hole.absarc(halfStraight, 0, r, -Math.PI / 2, Math.PI / 2, false);
  hole.lineTo(-halfStraight, r);
  hole.closePath();
  outer.holes.push(hole);
  return outer;
}
