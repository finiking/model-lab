import * as THREE from 'three';

export interface MeshedGearSpec {
  x: number;
  z: number;
  teeth: number;
  module: number;
  pitchRadius: number;
  initialPhase: number;
  omegaRatio: number; // relative angular velocity (with exact opposite sign!)
}

/**
 * Exact kinematic & geometric gear mesh solver in the XZ horizontal plane
 * (matching ExtrudeGeometry rotated by -PI/2 around X and driven by mesh.rotation.y).
 */
export function computeMeshedGear(
  parent: MeshedGearSpec,
  childTeeth: number,
  angleInShapeXY: number,
  radialClearance = 0.004
): MeshedGearSpec {
  const m = parent.module;
  const r1 = parent.pitchRadius;
  const r2 = (m * childTeeth) / 2;
  const dist = r1 + r2 + radialClearance;

  // Shape XY angle alpha corresponds to XZ direction (cos(alpha), -sin(alpha))
  const x = parent.x + Math.cos(angleInShapeXY) * dist;
  const z = parent.z - Math.sin(angleInShapeXY) * dist;

  // Exact phase alignment so parent tooth tips drop cleanly into child tooth valleys
  const initialPhase =
    angleInShapeXY + Math.PI + ((angleInShapeXY - parent.initialPhase) * parent.teeth - Math.PI) / childTeeth;

  const omegaRatio = -parent.omegaRatio * (parent.teeth / childTeeth);

  return {
    x,
    z,
    teeth: childTeeth,
    module: m,
    pitchRadius: r2,
    initialPhase,
    omegaRatio,
  };
}

/**
 * Creates a precision horological involute-profiled gear wheel lying flat in the XZ plane
 * (normal pointing +Y) with optional pierced watchmaker spokes/crossings.
 */
export function createInvoluteGearGeometry(options: {
  teeth: number;
  module: number;
  thickness: number;
  spokes?: number;
  hubRadius?: number;
  rimWidth?: number;
  bevel?: number;
}): THREE.BufferGeometry {
  const {
    teeth,
    module: m,
    thickness,
    spokes = 5,
    hubRadius,
    rimWidth,
    bevel = 0.012,
  } = options;

  const rPitch = (m * teeth) / 2;
  const rRoot = Math.max(0.05, rPitch - 1.08 * m);
  const rBase = Math.max(rRoot + 0.002, rPitch * 0.94);
  const rOuter = rPitch + 0.88 * m;

  const step = (Math.PI * 2) / teeth;
  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const baseAngle = i * step;
    // Tooth centered at baseAngle, valley centered at baseAngle + step/2
    const aRootL = baseAngle - step * 0.32;
    const aPitchL = baseAngle - step * 0.22;
    const aTipL = baseAngle - step * 0.115;
    const aTipR = baseAngle + step * 0.115;
    const aPitchR = baseAngle + step * 0.22;
    const aRootR = baseAngle + step * 0.32;
    const aValley = baseAngle + step * 0.5;

    const pts: Array<[number, number]> = [
      [Math.cos(aRootL) * rRoot, Math.sin(aRootL) * rRoot],
      [Math.cos(aPitchL) * rBase, Math.sin(aPitchL) * rBase],
      [Math.cos(aTipL) * rOuter, Math.sin(aTipL) * rOuter],
      [Math.cos(aTipR) * rOuter, Math.sin(aTipR) * rOuter],
      [Math.cos(aPitchR) * rBase, Math.sin(aPitchR) * rBase],
      [Math.cos(aRootR) * rRoot, Math.sin(aRootR) * rRoot],
      [Math.cos(aValley) * rRoot, Math.sin(aValley) * rRoot],
    ];

    if (i === 0) {
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let p = 1; p < pts.length; p++) shape.lineTo(pts[p][0], pts[p][1]);
    } else {
      for (let p = 0; p < pts.length; p++) shape.lineTo(pts[p][0], pts[p][1]);
    }
  }
  shape.closePath();

  // Central arbor bore
  const rHub = hubRadius ?? Math.max(0.08, rRoot * 0.27);
  const rBore = Math.max(0.035, rHub * 0.42);
  const bore = new THREE.Path();
  bore.absarc(0, 0, rBore, 0, Math.PI * 2, true);
  shape.holes.push(bore);

  // Pierced horological wheel crossings (cutout windows between spokes)
  const rRimInner = rRoot - (rimWidth ?? Math.max(0.07, rRoot * 0.17));
  if (spokes > 0 && rRimInner > rHub + 0.08) {
    const spokeSpan = (Math.PI * 2) / spokes;
    const spokeHalfAngle = Math.min(0.18, 0.06 / Math.max(0.2, rHub) + 0.09);
    const segments = 10;

    for (let s = 0; s < spokes; s++) {
      const aStart = s * spokeSpan + spokeHalfAngle;
      const aEnd = (s + 1) * spokeSpan - spokeHalfAngle;
      if (aEnd <= aStart + 0.08) continue;

      const cutout = new THREE.Path();
      cutout.moveTo(Math.cos(aStart) * rHub, Math.sin(aStart) * rHub);
      for (let k = 0; k <= segments; k++) {
        const a = aStart + ((aEnd - aStart) * k) / segments;
        cutout.lineTo(Math.cos(a) * rRimInner, Math.sin(a) * rRimInner);
      }
      for (let k = segments; k >= 0; k--) {
        const a = aStart + ((aEnd - aStart) * k) / segments;
        cutout.lineTo(Math.cos(a) * rHub, Math.sin(a) * rHub);
      }
      cutout.closePath();
      shape.holes.push(cutout);
    }
  }

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments: 8,
  });

  extrude.translate(0, 0, -thickness / 2);
  extrude.rotateX(-Math.PI / 2);
  extrude.computeVertexNormals();
  return extrude;
}

/**
 * Creates a Swiss Club-Tooth Escape Wheel (15 angled impulse teeth + 3-spoke skeleton web).
 */
export function createEscapeWheelGeometry(
  outerRadius = 0.34,
  thickness = 0.04
): THREE.BufferGeometry {
  const teeth = 15;
  const rInner = outerRadius * 0.72;
  const step = (Math.PI * 2) / teeth;
  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const aBack = a0 + step * 0.14;
    const aTipLead = a0 + step * 0.44;
    const aTipTrail = a0 + step * 0.56;
    const aUndercut = a0 + step * 0.36;
    const aValley = a0 + step * 0.72;

    const p0: [number, number] = [Math.cos(a0) * rInner, Math.sin(a0) * rInner];
    const p1: [number, number] = [Math.cos(aBack) * (rInner * 1.08), Math.sin(aBack) * (rInner * 1.08)];
    const p2: [number, number] = [Math.cos(aTipLead) * outerRadius, Math.sin(aTipLead) * outerRadius];
    const p3: [number, number] = [
      Math.cos(aTipTrail) * (outerRadius * 0.96),
      Math.sin(aTipTrail) * (outerRadius * 0.96),
    ];
    const p4: [number, number] = [Math.cos(aUndercut) * (rInner * 1.03), Math.sin(aUndercut) * (rInner * 1.03)];
    const p5: [number, number] = [Math.cos(aValley) * rInner, Math.sin(aValley) * rInner];

    if (i === 0) shape.moveTo(p0[0], p0[1]);
    else shape.lineTo(p0[0], p0[1]);
    shape.lineTo(p1[0], p1[1]);
    shape.lineTo(p2[0], p2[1]);
    shape.lineTo(p3[0], p3[1]);
    shape.lineTo(p4[0], p4[1]);
    shape.lineTo(p5[0], p5[1]);
  }
  shape.closePath();

  // 3 ultra-light skeleton cutouts
  const rHub = outerRadius * 0.24;
  const rRim = rInner * 0.84;
  for (let s = 0; s < 3; s++) {
    const aS = (s * Math.PI * 2) / 3 + 0.16;
    const aE = ((s + 1) * Math.PI * 2) / 3 - 0.16;
    const hole = new THREE.Path();
    hole.moveTo(Math.cos(aS) * rHub, Math.sin(aS) * rHub);
    for (let k = 0; k <= 12; k++) {
      const a = aS + ((aE - aS) * k) / 12;
      hole.lineTo(Math.cos(a) * rRim, Math.sin(a) * rRim);
    }
    for (let k = 12; k >= 0; k--) {
      const a = aS + ((aE - aS) * k) / 12;
      hole.lineTo(Math.cos(a) * rHub, Math.sin(a) * rHub);
    }
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Swiss Lever Anchor Pallet Fork (pivoted at origin, arms curving toward escape wheel).
 */
export function createPalletForkGeometry(scale = 1): THREE.BufferGeometry {
  const s = scale;
  const shape = new THREE.Shape();
  // Anchor body + forked lever extending to +X, curved pallet arms at -X
  shape.moveTo(-0.22 * s, 0.18 * s);
  shape.lineTo(-0.14 * s, 0.22 * s);
  shape.lineTo(-0.04 * s, 0.08 * s);
  shape.lineTo(0.05 * s, 0.035 * s);
  shape.lineTo(0.24 * s, 0.03 * s);
  // Fork horns
  shape.lineTo(0.3 * s, 0.07 * s);
  shape.lineTo(0.32 * s, 0.05 * s);
  shape.lineTo(0.26 * s, 0.015 * s);
  shape.lineTo(0.26 * s, -0.015 * s);
  shape.lineTo(0.32 * s, -0.05 * s);
  shape.lineTo(0.3 * s, -0.07 * s);
  shape.lineTo(0.24 * s, -0.03 * s);
  shape.lineTo(0.05 * s, -0.035 * s);
  shape.lineTo(-0.04 * s, -0.08 * s);
  shape.lineTo(-0.14 * s, -0.22 * s);
  shape.lineTo(-0.22 * s, -0.18 * s);
  shape.lineTo(-0.12 * s, -0.13 * s);
  shape.lineTo(-0.07 * s, 0);
  shape.lineTo(-0.12 * s, 0.13 * s);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.034 * s,
    bevelEnabled: true,
    bevelThickness: 0.004 * s,
    bevelSize: 0.003 * s,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.017 * s);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Archimedean Spiral Ribbon (used for Coiled Mainspring & Breguet Overcoil Hairspring).
 */
export function createSpiralRibbonGeometry(options: {
  innerRadius: number;
  outerRadius: number;
  turns: number;
  ribbonHeight: number;
  ribbonThickness: number;
  segments?: number;
  overcoilLift?: number;
}): THREE.BufferGeometry {
  const {
    innerRadius,
    outerRadius,
    turns,
    ribbonHeight,
    ribbonThickness,
    segments = 220,
    overcoilLift = 0,
  } = options;

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * turns * Math.PI * 2;
    const r = innerRadius + (outerRadius - innerRadius) * t;
    // Breguet overcoil subtle upward lift on final 15% of spiral
    const y =
      overcoilLift > 0 && t > 0.85 ? overcoilLift * Math.sin(((t - 0.85) / 0.15) * (Math.PI / 2)) : 0;
    pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }

  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(curve, segments, Math.max(ribbonThickness, ribbonHeight * 0.45), 6, false);
  // Flatten into horological spring blade cross-section if ribbonHeight > ribbonThickness
  const scaleY = ribbonHeight / Math.max(0.001, ribbonThickness * 2);
  if (scaleY > 1.05) {
    tube.scale(1, Math.min(3.5, scaleY), 1);
  }
  tube.computeVertexNormals();
  return tube;
}

/**
 * Double-Domed Curved Sapphire Crystal Meniscus (convex top, matched concave underside).
 */
export function createSapphireDomeGeometry(
  outerRadius = 3.22,
  domeHeight = 0.56,
  wallThickness = 0.11
): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [];
  const steps = 28;

  // Outer convex dome curve from center apex to rim
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = Math.max(0.001, t * outerRadius);
    // Smooth watch crystal profile: gentle spherical crown + crisp edge drop
    const y = domeHeight * Math.pow(Math.cos(t * Math.PI * 0.5), 0.78);
    profile.push(new THREE.Vector2(r, y));
  }
  // Outer bevel lip
  profile.push(new THREE.Vector2(outerRadius, -0.06));
  profile.push(new THREE.Vector2(outerRadius - wallThickness * 0.9, -0.06));

  // Inner concave curve back to center
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const r = Math.max(0.001, t * (outerRadius - wallThickness * 0.95));
    const y = Math.max(0, domeHeight * Math.pow(Math.cos(t * Math.PI * 0.5), 0.78) - wallThickness);
    profile.push(new THREE.Vector2(r, y));
  }

  const geo = new THREE.LatheGeometry(profile, 96);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted Horological Stepped Bezel Profile via LatheGeometry.
 */
export function createSteppedBezelGeometry(
  innerR = 3.16,
  outerR = 3.74,
  height = 0.46
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, 0),
    new THREE.Vector2(innerR, height * 0.82),
    new THREE.Vector2(innerR + 0.08, height),
    new THREE.Vector2(innerR + 0.14, height),
    new THREE.Vector2(outerR - 0.14, height * 0.62),
    new THREE.Vector2(outerR, height * 0.42),
    new THREE.Vector2(outerR, 0.05),
    new THREE.Vector2(outerR - 0.06, 0),
    new THREE.Vector2(innerR, 0),
  ];
  const geo = new THREE.LatheGeometry(pts, 96);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ergonomic Curved Luxury Watch Lug (tapered faceted profile with brushed top).
 */
export function createWatchLugGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Side profile in XY, extruded along Z (width)
  shape.moveTo(0, 0.32);
  shape.quadraticCurveTo(0.55, 0.28, 1.15, -0.06);
  shape.lineTo(1.24, -0.34);
  shape.lineTo(0.95, -0.42);
  shape.quadraticCurveTo(0.45, -0.18, 0, -0.26);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.46,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.23);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Skeletonized Openworked Dauphine Watch Hand with recessed interior cutout.
 */
export function createSkeletonDauphineHandGeometry(
  length: number,
  tailLength: number,
  baseWidth: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -tailLength);
  shape.lineTo(baseWidth * 0.52, -tailLength * 0.35);
  shape.lineTo(baseWidth, 0);
  shape.lineTo(0, length);
  shape.lineTo(-baseWidth, 0);
  shape.lineTo(-baseWidth * 0.52, -tailLength * 0.35);
  shape.closePath();

  // Openworked triangular skeleton cutout in the lower-mid blade
  const hole = new THREE.Path();
  hole.moveTo(0, length * 0.62);
  hole.lineTo(baseWidth * 0.46, length * 0.1);
  hole.lineTo(-baseWidth * 0.46, length * 0.1);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.018);
  // Rotate so hand points toward -Z (12 o'clock) when rotation.y === 0
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Openworked Skeleton Mainplate with grand Tourbillon aperture at 6 o'clock (0, +1.48)
 * and strategic mechanical cutouts showing the gear train from front & exhibition caseback.
 */
export function createSkeletonMainplateGeometry(radius = 3.06, thickness = 0.14): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI * 2, false);

  // Grand Tourbillon aperture at 6 o'clock -> in shape XY, y = -1.48 maps to z = +1.48!
  const tourbHole = new THREE.Path();
  tourbHole.absarc(0, -1.42, 1.06, 0, Math.PI * 2, true);
  shape.holes.push(tourbHole);

  // Openworked skeleton cutout around 2-3 o'clock going train
  const trainHole = new THREE.Path();
  trainHole.absarc(1.52, 0.32, 0.72, 0, Math.PI * 2, true);
  shape.holes.push(trainHole);

  // Openworked skeleton cutout around 8-9 o'clock power reserve / barrel window
  const barrelHole = new THREE.Path();
  barrelHole.absarc(-1.58, 0.2, 0.64, 0, Math.PI * 2, true);
  shape.holes.push(barrelHole);

  // Upper 12 o'clock moonphase inspection aperture
  const upperHole = new THREE.Path();
  upperHole.absarc(0, 1.62, 0.66, 0, Math.PI * 2, true);
  shape.holes.push(upperHole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 48,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted curved horological bridge from a 2D closed polygon + optional cutouts.
 */
export function createBridgeGeometry(
  points: Array<[number, number]>,
  thickness = 0.095,
  cutouts: Array<{ x: number; y: number; r: number }> = []
): THREE.BufferGeometry {
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const sampled = curve.getPoints(64);
  const shape = new THREE.Shape(sampled);

  for (const c of cutouts) {
    const hole = new THREE.Path();
    hole.absarc(c.x, c.y, c.r, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved Flying/Double Arch Tourbillon Cock Bridge spanning across the 6 o'clock aperture.
 */
export function createTourbillonArchBridgeGeometry(
  spanRadius = 1.24,
  archHeight = 0.24
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-spanRadius, 0, 0),
    new THREE.Vector3(-spanRadius * 0.56, archHeight * 0.72, 0),
    new THREE.Vector3(0, archHeight, 0),
    new THREE.Vector3(spanRadius * 0.56, archHeight * 0.72, 0),
    new THREE.Vector3(spanRadius, 0, 0),
  ]);
  const geo = new THREE.TubeGeometry(curve, 48, 0.062, 12, false);
  // Subtle rectangular watchmaker anglage profile
  geo.scale(1, 0.72, 1.35);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a flat ring / washer in the XZ plane with exact planar UVs for circular canvas textures
 * (Tachymeter bezel insert, Caseback engraved ring, Chapter ring).
 */
export function createPlanarUVRingGeometry(
  innerRadius: number,
  outerRadius: number,
  segments = 96
): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, segments, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, x / (outerRadius * 2) + 0.5, y / (outerRadius * 2) + 0.5);
  }
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a flat disc in the XZ plane with exact planar UVs (for Aventurine Moonphase disc).
 */
export function createPlanarUVDiscGeometry(radius: number, segments = 64): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(radius, segments);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}
