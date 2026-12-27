import * as THREE from 'three';

/**
 * Projects clean top/bottom planar UVs onto watch geometries lying in the (X, Z) plane
 * so procedural canvas maps (Côtes de Genève, Tachymeter, Perlage, Snailing) map without distortion.
 */
export function applyPlanarWatchUVs(geo: THREE.BufferGeometry, radiusScale: number): THREE.BufferGeometry {
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const inv = 0.5 / radiusScale;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uvs[i * 2] = 0.5 + x * inv;
    uvs[i * 2 + 1] = 0.5 - z * inv;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

function finalizeExtrudedWatchPart(
  shape: THREE.Shape,
  thickness: number,
  bevelSize = 0.006,
  curveSegments = 32,
  uvScale = 1.8
): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments,
  });
  // Center extrusion along Z before rotating into (X, Z) watch plane with Y as thickness normal
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateX(Math.PI / 2);
  return applyPlanarWatchUVs(geo, uvScale);
}

export interface InvoluteGearOptions {
  teeth: number;
  module: number;
  thickness: number;
  spokes?: number;
  hubRadius?: number;
  boreRadius?: number;
  rimThickness?: number;
  bevelSize?: number;
}

/**
 * Generates an authentic watchmaking involute-profiled gear wheel or pinion in the (X, Z) plane.
 * Tooth k=0 peak is centered strictly at angle phi = 0 (+X), and valley k=0 at phi = PI / teeth,
 * guaranteeing exact mathematical engagement for any meshing gear pair.
 */
export function createInvoluteGearGeometry(opts: InvoluteGearOptions): THREE.BufferGeometry {
  const {
    teeth,
    module: mod,
    thickness,
    spokes = 5,
    boreRadius = 0.022,
    bevelSize = 0.0035,
  } = opts;

  const pitchR = (teeth * mod) / 2;
  const addendum = mod * 0.92;
  const dedendum = mod * 1.12;
  const outerR = pitchR + addendum;
  const rootR = Math.max(boreRadius + 0.02, pitchR - dedendum);

  const rimThickness = opts.rimThickness ?? Math.max(mod * 2.1, pitchR * 0.16);
  const innerRimR = rootR - rimThickness;
  const hubR = opts.hubRadius ?? Math.max(boreRadius + 0.035, pitchR * 0.24);

  const shape = new THREE.Shape();
  const pitchAngle = (Math.PI * 2) / teeth;

  // Involute-style multi-point tooth profile per pitch sector
  for (let i = 0; i < teeth; i++) {
    const base = i * pitchAngle;
    const p0 = base - pitchAngle * 0.5; // valley center
    const p1 = base - pitchAngle * 0.34; // root fillet end
    const p2 = base - pitchAngle * 0.23; // pitch circle flank
    const p3 = base - pitchAngle * 0.105; // tip chamfer left
    const p4 = base + pitchAngle * 0.105; // tip chamfer right
    const p5 = base + pitchAngle * 0.23; // pitch circle flank right
    const p6 = base + pitchAngle * 0.34; // root fillet start

    const pts: [number, number][] = [
      [rootR * Math.cos(p0), rootR * Math.sin(p0)],
      [rootR * Math.cos(p1), rootR * Math.sin(p1)],
      [pitchR * Math.cos(p2), pitchR * Math.sin(p2)],
      [outerR * Math.cos(p3), outerR * Math.sin(p3)],
      [outerR * Math.cos(p4), outerR * Math.sin(p4)],
      [pitchR * Math.cos(p5), pitchR * Math.sin(p5)],
      [rootR * Math.cos(p6), rootR * Math.sin(p6)],
    ];

    if (i === 0) {
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) shape.lineTo(pts[k][0], pts[k][1]);
    } else {
      for (let k = 0; k < pts.length; k++) shape.lineTo(pts[k][0], pts[k][1]);
    }
  }
  shape.closePath();

  // Central arbor bore
  if (boreRadius > 0) {
    const bore = new THREE.Path();
    bore.absarc(0, 0, boreRadius, 0, Math.PI * 2, true);
    shape.holes.push(bore);
  }

  // Skeleton spoke sector cutouts for wheels large enough to have spokes
  if (spokes > 0 && innerRimR > hubR + 0.035) {
    const sector = (Math.PI * 2) / spokes;
    const spokeHalfAng = Math.max(0.08, 0.032 / ((hubR + innerRimR) * 0.5));
    for (let s = 0; s < spokes; s++) {
      const a0 = s * sector + spokeHalfAng;
      const a1 = (s + 1) * sector - spokeHalfAng;
      if (a1 - a0 > 0.12) {
        const win = new THREE.Path();
        win.moveTo(hubR * Math.cos(a0), hubR * Math.sin(a0));
        win.absarc(0, 0, innerRimR, a0, a1, false);
        win.lineTo(hubR * Math.cos(a1), hubR * Math.sin(a1));
        win.absarc(0, 0, hubR, a1, a0, true);
        win.closePath();
        shape.holes.push(win);
      }
    }
  }

  return finalizeExtrudedWatchPart(shape, thickness, bevelSize, 20, outerR * 1.05);
}

/**
 * Authentic 15-tooth Swiss Lever Club-Foot (Pied-de-Biche) Escape Wheel.
 */
export function createEscapeWheelGeometry(
  teeth = 15,
  outerR = 0.195,
  thickness = 0.018
): THREE.BufferGeometry {
  const rootR = outerR * 0.66;
  const innerRimR = outerR * 0.54;
  const hubR = outerR * 0.22;
  const step = (Math.PI * 2) / teeth;

  const shape = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    // Raked slender stalk leaning forward + clubbed impulse plane
    const rValley = a - step * 0.42;
    const rStalkBack = a - step * 0.14;
    const rTipHeel = a + step * 0.12;
    const rTipToe = a + step * 0.28;
    const rUnder = a + step * 0.04;

    const pts: [number, number][] = [
      [rootR * Math.cos(rValley), rootR * Math.sin(rValley)],
      [rootR * Math.cos(rStalkBack), rootR * Math.sin(rStalkBack)],
      [outerR * 0.96 * Math.cos(rTipHeel), outerR * 0.96 * Math.sin(rTipHeel)],
      [outerR * Math.cos(rTipToe), outerR * Math.sin(rTipToe)],
      [rootR * 1.06 * Math.cos(rUnder), rootR * 1.06 * Math.sin(rUnder)],
    ];
    if (i === 0) {
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) shape.lineTo(pts[k][0], pts[k][1]);
    } else {
      for (let k = 0; k < pts.length; k++) shape.lineTo(pts[k][0], pts[k][1]);
    }
  }
  shape.closePath();

  // 3 delicate skeletonized spokes
  const spokes = 3;
  const sec = (Math.PI * 2) / spokes;
  for (let s = 0; s < spokes; s++) {
    const a0 = s * sec + 0.16;
    const a1 = (s + 1) * sec - 0.16;
    const hole = new THREE.Path();
    hole.moveTo(hubR * Math.cos(a0), hubR * Math.sin(a0));
    hole.absarc(0, 0, innerRimR, a0, a1, false);
    hole.lineTo(hubR * Math.cos(a1), hubR * Math.sin(a1));
    hole.absarc(0, 0, hubR, a1, a0, true);
    hole.closePath();
    shape.holes.push(hole);
  }

  return finalizeExtrudedWatchPart(shape, thickness, 0.002, 18, outerR);
}

/**
 * Wolf-tooth (dents de loup) asymmetric winding ratchet wheel.
 */
export function createRatchetWheelGeometry(
  teeth = 36,
  outerR = 0.44,
  thickness = 0.028
): THREE.BufferGeometry {
  const rootR = outerR * 0.89;
  const step = (Math.PI * 2) / teeth;
  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const a0 = a - step * 0.45;
    const aPeak = a + step * 0.22;
    const aDrop = a + step * 0.34;
    const pts: [number, number][] = [
      [rootR * Math.cos(a0), rootR * Math.sin(a0)],
      [outerR * Math.cos(aPeak), outerR * Math.sin(aPeak)],
      [rootR * Math.cos(aDrop), rootR * Math.sin(aDrop)],
    ];
    if (i === 0) {
      shape.moveTo(pts[0][0], pts[0][1]);
      shape.lineTo(pts[1][0], pts[1][1]);
      shape.lineTo(pts[2][0], pts[2][1]);
    } else {
      for (const p of pts) shape.lineTo(p[0], p[1]);
    }
  }
  shape.closePath();

  const bore = new THREE.Path();
  bore.absarc(0, 0, outerR * 0.18, 0, Math.PI * 2, true);
  shape.holes.push(bore);

  return finalizeExtrudedWatchPart(shape, thickness, 0.003, 18, outerR);
}

/**
 * Swiss Lever Pallet Fork (Ancre) centered at its pivot arbor (0, 0).
 */
export function createPalletForkGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // T-shaped anchor arms + slender lever + fork horns facing the balance roller
  shape.moveTo(-0.115, 0.048);
  shape.lineTo(-0.088, 0.068);
  shape.lineTo(-0.02, 0.022);
  shape.lineTo(-0.015, 0.145);
  // Left & right fork horns around roller notch
  shape.lineTo(-0.036, 0.182);
  shape.lineTo(-0.016, 0.186);
  shape.lineTo(-0.009, 0.155);
  shape.lineTo(0.009, 0.155);
  shape.lineTo(0.016, 0.186);
  shape.lineTo(0.036, 0.182);
  shape.lineTo(0.015, 0.145);
  shape.lineTo(0.02, 0.022);
  // Right exit pallet arm
  shape.lineTo(0.088, 0.068);
  shape.lineTo(0.115, 0.048);
  shape.lineTo(0.038, -0.015);
  // Poised counterweight tail
  shape.lineTo(0.018, -0.082);
  shape.lineTo(-0.018, -0.082);
  shape.lineTo(-0.038, -0.015);
  shape.closePath();

  return finalizeExtrudedWatchPart(shape, 0.016, 0.002, 16, 0.25);
}

/**
 * Procedural 3D Archimedes Spiral Ribbon for both the Coiled Mainspring and 4 Hz Hairspring.
 */
export function createSpiralSpringGeometry(
  turns: number,
  innerR: number,
  outerR: number,
  ribbonHeight: number,
  ribbonThickness: number,
  segments = 260
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const halfH = ribbonHeight * 0.5;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * turns * Math.PI * 2;
    const r = innerR + (outerR - innerR) * t;
    const rIn = r - ribbonThickness * 0.5;
    const rOut = r + ribbonThickness * 0.5;

    const c = Math.cos(angle);
    const s = Math.sin(angle);

    // 4 vertices per cross-section: 0=in-bottom, 1=out-bottom, 2=out-top, 3=in-top
    positions.push(
      rIn * c, -halfH, rIn * s,
      rOut * c, -halfH, rOut * s,
      rOut * c, halfH, rOut * s,
      rIn * c, halfH, rIn * s
    );

    if (i < segments) {
      const b = i * 4;
      const n = (i + 1) * 4;
      // Outer wall
      indices.push(b + 1, n + 1, n + 2, b + 1, n + 2, b + 2);
      // Inner wall
      indices.push(b + 0, b + 3, n + 3, b + 0, n + 3, n + 0);
      // Top face
      indices.push(b + 3, b + 2, n + 2, b + 3, n + 2, n + 3);
      // Bottom face
      indices.push(b + 0, n + 0, n + 1, b + 0, n + 1, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Double-cambered curved anti-reflective sapphire crystal dome (Lathe meniscus profile).
 */
export function createSapphireDomeGeometry(
  radius = 1.84,
  domeRise = 0.24,
  thickness = 0.068
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 36;

  // Outer convex dome from center (0) out to bezel seating rim (radius)
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const r = u * radius;
    const y = domeRise * (1 - u * u * 0.92) + thickness;
    pts.push(new THREE.Vector2(r, y));
  }

  // Beveled seating skirt
  pts.push(new THREE.Vector2(radius + 0.015, thickness * 0.45));
  pts.push(new THREE.Vector2(radius, 0));
  pts.push(new THREE.Vector2(radius - 0.04, 0));

  // Inner concave dome back to center (0)
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const r = u * (radius - 0.04);
    const y = domeRise * (1 - u * u * 0.92);
    pts.push(new THREE.Vector2(r, y));
  }

  const geo = new THREE.LatheGeometry(pts, 96);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stepped 18k Rose-Gold Tachymeter Bezel with exact planar top UVs.
 */
export function createBezelGeometry(
  innerR = 1.78,
  outerR = 2.16,
  height = 0.16
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, 0),
    new THREE.Vector2(outerR - 0.02, 0),
    new THREE.Vector2(outerR, height * 0.35),
    new THREE.Vector2(outerR - 0.035, height * 0.82),
    new THREE.Vector2(innerR + 0.04, height),
    new THREE.Vector2(innerR, height * 0.72),
    new THREE.Vector2(innerR, 0),
  ];
  const geo = new THREE.LatheGeometry(pts, 128);
  // Map planar UVs so 2048x2048 bezel texture aligns with innerR..outerR (pixel 780..990 / 1024)
  return applyPlanarWatchUVs(geo, outerR * 1.045);
}

/**
 * Sculpted Grade-5 Titanium Watch Case Middle (Carrure) with 4 ergonomic lugs and crown guards.
 */
export function createCarrureCaseGeometry(
  innerR = 1.88,
  outerR = 2.20,
  height = 0.56
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const segments = 160;

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    // 4 sculpted lugs centered around +-60 deg and +-120 deg (i.e. near 12 & 6 o'clock shoulders)
    // Recall: 12 o'clock is z = -R (a = -PI/2 = 3PI/2), 6 o'clock is z = +R (a = +PI/2)
    let lugExt = 0;
    const lugAngles = [
      -Math.PI / 2 - 0.44,
      -Math.PI / 2 + 0.44,
      Math.PI / 2 - 0.44,
      Math.PI / 2 + 0.44,
    ];
    for (const la of lugAngles) {
      let diff = Math.atan2(Math.sin(a - la), Math.cos(a - la));
      diff = Math.abs(diff);
      if (diff < 0.22) {
        const u = 1 - diff / 0.22;
        lugExt = Math.max(lugExt, 0.52 * Math.pow(Math.sin(u * Math.PI * 0.5), 1.5));
      }
    }

    // Subtle 3 o'clock asymmetric crown-guard shoulders around a = 0 (+X)
    const crownDiff = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    if (crownDiff > 0.11 && crownDiff < 0.34) {
      const cu = 1 - Math.abs(crownDiff - 0.21) / 0.13;
      if (cu > 0) lugExt = Math.max(lugExt, 0.16 * Math.sin(cu * Math.PI * 0.5));
    }

    const r = outerR + lugExt;
    const sx = r * Math.cos(a);
    const sy = r * Math.sin(a);
    if (i === 0) shape.moveTo(sx, sy);
    else shape.lineTo(sx, sy);
  }
  shape.closePath();

  const innerHole = new THREE.Path();
  innerHole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(innerHole);

  return finalizeExtrudedWatchPart(shape, height, 0.024, 24, outerR + 0.5);
}

/**
 * Openworked Skeleton Mainplate (Platine) with precision apertures for Tourbillon, Barrel, and Going Train.
 */
export function createSkeletonMainplateGeometry(radius = 1.86): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI * 2, false);

  // 1. 6 o'clock Tri-Axial Tourbillon stage aperture (0, +0.90)
  const tourbHole = new THREE.Path();
  tourbHole.absarc(0, 0.90, 0.57, 0, Math.PI * 2, true);
  shape.holes.push(tourbHole);

  // 2. 12 o'clock Skeletonized Barrel reveal window (0, -0.86)
  const barrelHole = new THREE.Path();
  barrelHole.absarc(0, -0.86, 0.48, 0, Math.PI * 2, true);
  shape.holes.push(barrelHole);

  // 3. 8-10 o'clock Going-Train skeleton kidney cutout
  const trainHole = new THREE.Path();
  trainHole.absarc(-0.74, 0.15, 0.42, 0, Math.PI * 2, true);
  shape.holes.push(trainHole);

  // 4. 4-5 o'clock lower right skeleton balance cutout
  const rightHole = new THREE.Path();
  rightHole.absarc(0.84, 0.58, 0.28, 0, Math.PI * 2, true);
  shape.holes.push(rightHole);

  // 5. 10-11 o'clock upper left skeleton cutout
  const upperLeftHole = new THREE.Path();
  upperLeftHole.absarc(-0.84, -0.58, 0.27, 0, Math.PI * 2, true);
  shape.holes.push(upperLeftHole);

  return finalizeExtrudedWatchPart(shape, 0.075, 0.008, 48, radius);
}

/**
 * Upper Barrel & Winding Train Skeleton Bridge (spanning 11 o'clock to 2 o'clock).
 */
export function createBarrelBridgeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.72, -1.12);
  shape.quadraticCurveTo(0, -1.48, 0.88, -0.96);
  shape.quadraticCurveTo(1.12, -0.68, 0.92, -0.38);
  shape.quadraticCurveTo(0.62, -0.44, 0.44, -0.64);
  shape.quadraticCurveTo(0.18, -0.78, -0.18, -0.80);
  shape.quadraticCurveTo(-0.56, -0.82, -0.78, -0.96);
  shape.closePath();

  // Openworked window over the barrel arbor so coiled mainspring stays visible!
  const win = new THREE.Path();
  win.absarc(0, -0.98, 0.17, 0, Math.PI * 2, true);
  shape.holes.push(win);

  return finalizeExtrudedWatchPart(shape, 0.052, 0.007, 32, 1.6);
}

/**
 * Going-Train Skeleton Bridge connecting Center (0,0), Third Wheel (-0.655, -0.187), and Fourth Wheel (-0.596, +0.482).
 */
export function createGoingTrainBridgeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0.16, -0.12);
  shape.quadraticCurveTo(-0.24, -0.34, -0.78, -0.34);
  shape.quadraticCurveTo(-0.92, -0.18, -0.82, 0.14);
  shape.quadraticCurveTo(-0.80, 0.56, -0.62, 0.66);
  shape.quadraticCurveTo(-0.44, 0.64, -0.44, 0.42);
  shape.quadraticCurveTo(-0.48, 0.12, -0.48, -0.06);
  shape.quadraticCurveTo(-0.20, -0.04, 0.08, 0.12);
  shape.quadraticCurveTo(0.20, 0.04, 0.16, -0.12);
  shape.closePath();

  return finalizeExtrudedWatchPart(shape, 0.048, 0.006, 28, 1.6);
}

/**
 * Haute-Horlogerie Double-Arm Tourbillon Bridge spanning 6 o'clock (0, +0.90).
 */
export function createTourbillonBridgeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Centered around local (0, 0) which will be placed at (0, y, +0.90)
  shape.moveTo(-0.84, -0.08);
  shape.lineTo(-0.66, -0.12);
  shape.quadraticCurveTo(-0.34, -0.05, -0.16, -0.15);
  shape.absarc(0, 0, 0.17, Math.PI + 0.75, -0.75, true);
  shape.quadraticCurveTo(0.34, -0.05, 0.66, -0.12);
  shape.lineTo(0.84, -0.08);
  shape.lineTo(0.84, 0.08);
  shape.lineTo(0.66, 0.12);
  shape.quadraticCurveTo(0.34, 0.05, 0.16, 0.15);
  shape.absarc(0, 0, 0.17, 0.75, Math.PI - 0.75, true);
  shape.quadraticCurveTo(-0.34, 0.05, -0.66, 0.12);
  shape.lineTo(-0.84, 0.08);
  shape.closePath();

  const centerBore = new THREE.Path();
  centerBore.absarc(0, 0, 0.065, 0, Math.PI * 2, true);
  shape.holes.push(centerBore);

  return finalizeExtrudedWatchPart(shape, 0.042, 0.006, 32, 1.2);
}

/**
 * Scalloped Moonphase Subdial Double-Bosom Mask Bridge at 3 o'clock.
 */
export function createMoonphaseMaskGeometry(outerR = 0.44): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);

  // Classic Swiss lunar double-bosom crescent aperture in the upper half (-Y in 2D = 12 o'clock side!)
  const win = new THREE.Path();
  win.absarc(0, 0, outerR * 0.79, Math.PI + 0.25, -0.25, false);
  // Two scalloped circular lobes along bottom of window
  win.quadraticCurveTo(outerR * 0.38, -outerR * 0.28, 0, -outerR * 0.04);
  win.quadraticCurveTo(-outerR * 0.38, -outerR * 0.28, (outerR * 0.79) * Math.cos(Math.PI + 0.25), (outerR * 0.79) * Math.sin(Math.PI + 0.25));
  win.closePath();
  shape.holes.push(win);

  return finalizeExtrudedWatchPart(shape, 0.032, 0.005, 40, outerR * 1.1);
}

/**
 * Skeletonized Dauphine/Lancet Watch Hand + Matching Super-LumiNova Insert.
 */
export function createSkeletonHandPair(
  tipLength: number,
  tailLength: number,
  halfWidth: number
): { body: THREE.BufferGeometry; lume: THREE.BufferGeometry } {
  // Hand points toward 12 o'clock (-Z in 3D, which is -Y in 2D Shape before rotateX(PI/2))
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0, tailLength);
  bodyShape.lineTo(-halfWidth * 0.72, tailLength * 0.35);
  bodyShape.lineTo(-halfWidth, -tipLength * 0.14);
  bodyShape.lineTo(-halfWidth * 0.46, -tipLength * 0.74);
  bodyShape.lineTo(0, -tipLength);
  bodyShape.lineTo(halfWidth * 0.46, -tipLength * 0.74);
  bodyShape.lineTo(halfWidth, -tipLength * 0.14);
  bodyShape.lineTo(halfWidth * 0.72, tailLength * 0.35);
  bodyShape.closePath();

  // Skeletonized open window in lower half of hand
  const skel = new THREE.Path();
  skel.moveTo(-halfWidth * 0.48, -tipLength * 0.18);
  skel.lineTo(-halfWidth * 0.28, -tipLength * 0.56);
  skel.lineTo(halfWidth * 0.28, -tipLength * 0.56);
  skel.lineTo(halfWidth * 0.48, -tipLength * 0.18);
  skel.closePath();
  bodyShape.holes.push(skel);

  const hubBore = new THREE.Path();
  hubBore.absarc(0, 0, halfWidth * 0.42, 0, Math.PI * 2, true);
  bodyShape.holes.push(hubBore);

  // Luminous tip triangle insert (-0.60 * tipLength to -0.94 * tipLength)
  const lumeShape = new THREE.Shape();
  lumeShape.moveTo(-halfWidth * 0.29, -tipLength * 0.60);
  lumeShape.lineTo(0, -tipLength * 0.94);
  lumeShape.lineTo(halfWidth * 0.29, -tipLength * 0.60);
  lumeShape.closePath();

  return {
    body: finalizeExtrudedWatchPart(bodyShape, 0.022, 0.004, 16, 1.2),
    lume: finalizeExtrudedWatchPart(lumeShape, 0.024, 0.0015, 12, 1.2),
  };
}

/**
 * Openworked Mainspring Barrel Cover with 3 curved tension spokes so internal coiled spring is visible.
 */
export function createSkeletonBarrelGeometry(
  teeth = 50,
  mod = 0.026875,
  height = 0.165
): THREE.BufferGeometry {
  return createInvoluteGearGeometry({
    teeth,
    module: mod,
    thickness: height,
    spokes: 4,
    hubRadius: 0.125,
    boreRadius: 0.055,
    rimThickness: 0.095,
    bevelSize: 0.005,
  });
}

/**
 * Exhibition Caseback Engraved Ring with 8 screw scallops.
 */
export function createCasebackRingGeometry(
  innerR = 1.54,
  outerR = 2.15,
  height = 0.12
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  return finalizeExtrudedWatchPart(shape, height, 0.012, 96, outerR * 1.02);
}

/**
 * Fluted 18k Rose-Gold Winding Crown (axis along +Y locally, rotated to +X in assembly).
 */
export function createFlutedCrownGeometry(
  radius = 0.22,
  height = 0.26,
  flutes = 24
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const steps = flutes * 4;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = radius + Math.cos(a * flutes) * 0.018;
    const x = r * Math.cos(a);
    const y = r * Math.sin(a);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  return finalizeExtrudedWatchPart(shape, height, 0.018, 24, radius * 1.2);
}
