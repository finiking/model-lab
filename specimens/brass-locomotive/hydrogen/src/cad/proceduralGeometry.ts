import * as THREE from 'three';

/** Extruded flanged steel rail (Vignoles I-profile) along X axis */
export function createRailGeometry(length: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Cross section in Z-Y plane before rotating to extrude along X
  s.moveTo(-0.075, -0.14);
  s.lineTo(0.075, -0.14);
  s.lineTo(0.075, -0.12);
  s.lineTo(0.018, -0.105);
  s.lineTo(0.016, -0.042);
  s.lineTo(0.036, -0.03);
  s.lineTo(0.036, -0.004);
  s.quadraticCurveTo(0.036, 0, 0.028, 0);
  s.lineTo(-0.028, 0);
  s.quadraticCurveTo(-0.036, 0, -0.036, -0.004);
  s.lineTo(-0.036, -0.03);
  s.lineTo(-0.016, -0.042);
  s.lineTo(-0.018, -0.105);
  s.lineTo(-0.075, -0.12);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: length,
    bevelEnabled: false,
    steps: 1,
  });
  // Extrude is along +Z; rotate +90deg around Y so rail runs along X from -length/2 to +length/2
  geo.translate(0, 0, -length / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Profiled steel tyre with authentic conical tread and inner rail flange, oriented in X-Y plane around Z axle */
export function createWheelTyreGeometry(outerR: number, width = 0.13): THREE.LatheGeometry {
  const rInner = outerR - 0.065;
  const rFlange = outerR + 0.032;
  const hw = width / 2;
  // Lathe revolves around Y; we rotateX(PI/2) so axle aligns along Z!
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rInner, -hw),
    new THREE.Vector2(rFlange, -hw),
    new THREE.Vector2(rFlange, -hw + 0.018),
    new THREE.Vector2(outerR + 0.004, -hw + 0.032),
    new THREE.Vector2(outerR - 0.003, hw),
    new THREE.Vector2(rInner, hw),
    new THREE.Vector2(rInner, -hw),
  ];
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Crescent counterweight arc opposite the crankpin */
export function createCounterweightGeometry(
  outerR: number,
  innerR: number,
  spanRad: number,
  centerAngle: number,
  thickness = 0.095
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const a0 = centerAngle - spanRad / 2;
  const a1 = centerAngle + spanRad / 2;
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (i / steps) * (a1 - a0);
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = a0 + (i / steps) * (a1 - a0);
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    s.lineTo(x, y);
  }
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Fluted I-section connecting rod or coupling rod spanning along +X from (0,0) to (length,0) */
export function createFlutedRodGeometry(
  length: number,
  barHeight = 0.13,
  barDepth = 0.056,
  bossR1 = 0.105,
  bossR2 = 0.092
): THREE.BufferGeometry {
  const hh = barHeight / 2;
  const s = new THREE.Shape();
  const segs = 16;
  // Left boss outer semicircle (from +90 deg to +270 deg)
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI / 2 + (i / segs) * Math.PI;
    const x = Math.cos(a) * bossR1;
    const y = Math.sin(a) * bossR1;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.lineTo(bossR1 * 0.9, -hh);
  s.lineTo(length - bossR2 * 0.9, -hh);
  // Right boss outer semicircle (from -90 deg to +90 deg)
  for (let i = 0; i <= segs; i++) {
    const a = -Math.PI / 2 + (i / segs) * Math.PI;
    s.lineTo(length + Math.cos(a) * bossR2, Math.sin(a) * bossR2);
  }
  s.lineTo(length - bossR2 * 0.9, hh);
  s.lineTo(bossR1 * 0.9, hh);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: barDepth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -barDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Dished lathe smokebox door aligned with +X normal */
export function createSmokeboxDoorGeometry(radius = 0.92): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.25),
    new THREE.Vector2(0.14, 0.24),
    new THREE.Vector2(0.32, 0.20),
    new THREE.Vector2(0.62, 0.13),
    new THREE.Vector2(radius - 0.06, 0.04),
    new THREE.Vector2(radius, 0.02),
    new THREE.Vector2(radius, -0.05),
    new THREE.Vector2(radius - 0.07, -0.05),
    new THREE.Vector2(0.0, 0.16),
  ];
  const geo = new THREE.LatheGeometry(pts, 48);
  // Lathe is along +Y; rotate -PI/2 around Z so dome bulges along +X
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Classic lathe brass steam dome or sand dome centered around Y axis */
export function createBrassDomeGeometry(baseR = 0.48, height = 0.78): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(baseR * 1.18, 0.0),
    new THREE.Vector2(baseR * 1.14, 0.07),
    new THREE.Vector2(baseR * 0.95, 0.16),
    new THREE.Vector2(baseR * 0.88, height * 0.56),
    new THREE.Vector2(baseR * 0.78, height * 0.76),
    new THREE.Vector2(baseR * 0.52, height * 0.92),
    new THREE.Vector2(baseR * 0.22, height * 0.985),
    new THREE.Vector2(0.0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.computeVertexNormals();
  return geo;
}

/** Flared cast-iron smokestack chimney with rolled top lip */
export function createSmokestackGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.40, 0.0),
    new THREE.Vector2(0.37, 0.09),
    new THREE.Vector2(0.24, 0.26),
    new THREE.Vector2(0.22, 0.58),
    new THREE.Vector2(0.28, 0.82),
    new THREE.Vector2(0.33, 0.92),
    new THREE.Vector2(0.31, 0.97),
    new THREE.Vector2(0.21, 0.94),
    new THREE.Vector2(0.18, 0.15),
    new THREE.Vector2(0.18, 0.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.computeVertexNormals();
  return geo;
}

/** Arched riveted cab side plate with window opening */
export function createCabSideGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // X runs from -1.05 (rear) to +1.05 (front bulkhead), Y from 0 (floor) to 2.48 (roof eave)
  s.moveTo(-1.02, 0.0);
  s.lineTo(1.02, 0.0);
  s.lineTo(1.02, 2.45);
  s.lineTo(-1.02, 2.45);
  s.lineTo(-1.02, 1.05);
  s.quadraticCurveTo(-0.85, 0.92, -0.82, 0.62);
  s.lineTo(-0.82, 0.0);
  s.closePath();

  // Front sliding window
  const w1 = new THREE.Path();
  w1.moveTo(0.22, 1.25);
  w1.lineTo(0.84, 1.25);
  w1.lineTo(0.84, 2.02);
  w1.quadraticCurveTo(0.53, 2.16, 0.22, 2.02);
  w1.closePath();
  s.holes.push(w1);

  // Rear window
  const w2 = new THREE.Path();
  w2.moveTo(-0.56, 1.25);
  w2.lineTo(0.04, 1.25);
  w2.lineTo(0.04, 2.02);
  w2.quadraticCurveTo(-0.26, 2.16, -0.56, 2.02);
  w2.closePath();
  s.holes.push(w2);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.03);
  geo.computeVertexNormals();
  return geo;
}

/** Curved expansion link slotted arc for Walschaerts gear */
export function createExpansionLinkGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Local pivot at (0,0), tail at (0, -0.44), upper slot up to (0, +0.30)
  s.moveTo(-0.055, -0.46);
  s.quadraticCurveTo(0.03, -0.49, 0.065, -0.44);
  s.quadraticCurveTo(0.11, -0.08, 0.055, 0.34);
  s.quadraticCurveTo(0, 0.38, -0.055, 0.33);
  s.quadraticCurveTo(-0.01, -0.08, -0.055, -0.46);
  s.closePath();

  // Inner curved slot cutout
  const hole = new THREE.Path();
  hole.moveTo(-0.018, -0.26);
  hole.quadraticCurveTo(0.025, -0.04, -0.016, 0.24);
  hole.lineTo(0.018, 0.24);
  hole.quadraticCurveTo(0.055, -0.04, 0.016, -0.26);
  hole.closePath();
  s.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.0225);
  geo.computeVertexNormals();
  return geo;
}

/** Tapered or cylindrical slotted bar-frame plate with driver axle pedestals */
export function createBarFrameGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Spans X = -5.8 to +7.4, Y = 0.55 to 1.48
  s.moveTo(-5.8, 0.85);
  s.lineTo(-2.95, 0.85);
  // Axle #3 cutout around X=-2.0
  s.lineTo(-2.3, 0.58);
  s.lineTo(-2.22, 1.12);
  s.lineTo(-1.78, 1.12);
  s.lineTo(-1.70, 0.58);
  // Span to Axle #2 around X=0.05
  s.lineTo(-0.25, 0.58);
  s.lineTo(-0.17, 1.12);
  s.lineTo(0.27, 1.12);
  s.lineTo(0.35, 0.58);
  // Span to Axle #1 around X=2.10
  s.lineTo(1.80, 0.58);
  s.lineTo(1.88, 1.12);
  s.lineTo(2.32, 1.12);
  s.lineTo(2.40, 0.58);
  // Front frame taper past cylinder saddle
  s.lineTo(4.0, 0.78);
  s.lineTo(7.35, 0.78);
  s.lineTo(7.35, 1.24);
  s.lineTo(4.3, 1.44);
  s.lineTo(-5.8, 1.44);
  s.closePath();

  // Weight-saving frame lightening holes
  for (const hx of [-3.7, -1.0, 1.05, 3.25]) {
    const hole = new THREE.Path();
    hole.absellipse(hx, 1.18, 0.36, 0.14, 0, Math.PI * 2, false, 0);
    s.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.04);
  geo.computeVertexNormals();
  return geo;
}

/** Swept superheater U-bend copper tube */
export function createSuperheaterFlueGeometry(yOffset: number, zOffset: number): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.1, 2.75 + yOffset, zOffset - 0.05),
    new THREE.Vector3(3.75, 2.75 + yOffset, zOffset - 0.05),
    new THREE.Vector3(4.05, 2.75 + yOffset + 0.06, zOffset),
    new THREE.Vector3(3.75, 2.75 + yOffset + 0.12, zOffset + 0.05),
    new THREE.Vector3(-2.1, 2.75 + yOffset + 0.12, zOffset + 0.05),
  ]);
  return new THREE.TubeGeometry(curve, 32, 0.036, 10, false);
}

/** Arched cab roof profile extruded along X */
export function createCabRoofGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Cross section in Z-Y plane: Z from -1.45 to +1.45
  s.moveTo(-1.46, 0.0);
  s.quadraticCurveTo(0, 0.42, 1.46, 0.0);
  s.lineTo(1.46, 0.06);
  s.quadraticCurveTo(0, 0.48, -1.46, 0.06);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 2.35,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -1.175);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}
