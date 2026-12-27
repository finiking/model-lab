import * as THREE from 'three';

export interface SpurGearOptions {
  teeth: number;
  module: number;
  thickness: number;
  holeRadius?: number;
  rimWidth?: number;
  spokes?: number;
  hubRadius?: number;
  bevel?: boolean;
}

/**
 * Exact 2D gear meshing phase lock in a right-handed X-Y plane where Tooth #0 is at angle 0 (+X).
 */
export function computeMeshedGearAngle(
  thetaA: number,
  teethA: number,
  teethB: number,
  xA: number,
  yA: number,
  xB: number,
  yB: number
): number {
  const alphaAB = Math.atan2(yB - yA, xB - xA);
  const alphaBA = alphaAB + Math.PI;
  return alphaBA + Math.PI / teethB - (teethA / teethB) * (thetaA - alphaAB);
}

/**
 * Procedural involute-profiled watchmaker spur gear with optional hollowed spokes.
 * Tooth #0 is centered on +X (angle = 0) in the X-Y plane, extruded centered on Z = 0.
 */
export function createSpurGearGeometry(opts: SpurGearOptions): THREE.ExtrudeGeometry {
  const {
    teeth,
    module: m,
    thickness,
    holeRadius = m * 1.4,
    rimWidth = m * 2.2,
    spokes = 0,
    hubRadius = holeRadius * 1.9,
    bevel = true,
  } = opts;

  const pitchR = (teeth * m) / 2;
  const addendumR = pitchR + m * 0.86;
  const dedendumR = Math.max(holeRadius + m * 0.6, pitchR - m * 1.08);
  const step = (Math.PI * 2) / teeth;

  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const centerA = i * step;
    // Angular half-widths at root, pitch, and tip for realistic involute taper
    const halfRoot = step * 0.31;
    const halfPitch = step * 0.235;
    const halfTip = step * 0.135;

    const pts: Array<[number, number]> = [
      [dedendumR, centerA - step * 0.5],
      [dedendumR, centerA - halfRoot],
      [pitchR, centerA - halfPitch],
      [addendumR, centerA - halfTip],
      [addendumR, centerA + halfTip],
      [pitchR, centerA + halfPitch],
      [dedendumR, centerA + halfRoot],
    ];

    pts.forEach(([r, a], idx) => {
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0 && idx === 0) {
        shape.moveTo(x, y);
      } else {
        shape.lineTo(x, y);
      }
    });
  }
  shape.closePath();

  // Central axle bore
  if (holeRadius > 0.001) {
    const bore = new THREE.Path();
    bore.absarc(0, 0, holeRadius, 0, Math.PI * 2, true);
    shape.holes.push(bore);
  }

  // Spoked lightening cutouts for watchmaker visibility
  const innerWebR = hubRadius;
  const outerWebR = dedendumR - rimWidth;
  if (spokes >= 3 && outerWebR - innerWebR > m * 1.3) {
    const spokeSector = (Math.PI * 2) / spokes;
    const spokeHalfAngle = Math.max(0.11, (m * 0.95) / ((innerWebR + outerWebR) * 0.5));

    for (let s = 0; s < spokes; s++) {
      const a0 = s * spokeSector + spokeHalfAngle;
      const a1 = (s + 1) * spokeSector - spokeHalfAngle;
      if (a1 - a0 <= 0.08) continue;

      const win = new THREE.Path();
      const segs = 12;
      win.moveTo(Math.cos(a0) * innerWebR, Math.sin(a0) * innerWebR);
      for (let k = 0; k <= segs; k++) {
        const a = a0 + ((a1 - a0) * k) / segs;
        win.lineTo(Math.cos(a) * outerWebR, Math.sin(a) * outerWebR);
      }
      for (let k = segs; k >= 0; k--) {
        const a = a0 + ((a1 - a0) * k) / segs;
        win.lineTo(Math.cos(a) * innerWebR, Math.sin(a) * innerWebR);
      }
      win.closePath();
      shape.holes.push(win);
    }
  }

  const bevelSize = bevel ? Math.min(0.0035, thickness * 0.14) : 0;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.004, thickness - bevelSize * 2),
    bevelEnabled: bevel,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geom.translate(0, 0, -(thickness - bevelSize * 2) / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Crescent mechanical iris diaphragm blade designed around pivot (pivotRadius, 0).
 * At rotation = 0, blade rests inside annular ring [rOpen, rOuter].
 * Counter-clockwise positive rotation sweeps the blade strictly inward without ever exceeding rOuter.
 */
export function createIrisBladeGeometry(
  pivotRadius = 0.275,
  rOpen = 0.246,
  rOuter = 0.336,
  arcSpan = 1.24
): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  const steps = 20;

  // Inner concave edge (forms the polygonal aperture pupil)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = -0.06 + t * arcSpan;
    // Slight taper near tip for smooth 10-blade overlap
    const r = rOpen + Math.sin(t * Math.PI) * 0.004;
    const wx = Math.cos(a) * r - pivotRadius;
    const wy = Math.sin(a) * r;
    if (i === 0) shape.moveTo(wx, wy);
    else shape.lineTo(wx, wy);
  }

  // Outer convex back edge (stays concealed inside the lens iris housing)
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const a = -0.06 + t * (arcSpan * 0.96);
    const r = rOuter - t * 0.036;
    const wx = Math.cos(a) * r - pivotRadius;
    const wy = Math.sin(a) * r;
    shape.lineTo(wx, wy);
  }
  shape.closePath();

  const geom = new THREE.ShapeGeometry(shape, 16);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Spherical meniscus optical lens cap with analytical smooth normals for accurate
 * thin-film multi-coating specular reflections and parallax ghosting.
 */
export function createSphericalLensElementGeometry(
  apertureRadius: number,
  curvatureRadius: number,
  concave = false,
  radialSegments = 64,
  ringSegments = 20
): THREE.BufferGeometry {
  const R = Math.max(apertureRadius * 1.06, Math.abs(curvatureRadius));
  const geom = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const sagittaCenter = R - Math.sqrt(R * R - apertureRadius * apertureRadius);
  const sign = concave ? -1 : 1;

  for (let ir = 0; ir <= ringSegments; ir++) {
    const v = ir / ringSegments;
    const rho = v * apertureRadius;
    const dzSphere = Math.sqrt(Math.max(0, R * R - rho * rho)) - (R - sagittaCenter);
    const z = sign * dzSphere;

    for (let ia = 0; ia <= radialSegments; ia++) {
      const u = ia / radialSegments;
      const theta = u * Math.PI * 2;
      const x = Math.cos(theta) * rho;
      const y = Math.sin(theta) * rho;

      positions.push(x, y, z);

      // Analytical sphere normal pointing generally toward +Z (viewer side of front lens)
      const nx = (sign * x) / R;
      const ny = (sign * y) / R;
      const nz = Math.sqrt(Math.max(0.001, 1 - nx * nx - ny * ny));
      normals.push(nx, ny, nz);
      uvs.push(0.5 + (x / apertureRadius) * 0.5, 0.5 + (y / apertureRadius) * 0.5);
    }
  }

  const stride = radialSegments + 1;
  for (let ir = 0; ir < ringSegments; ir++) {
    for (let ia = 0; ia < radialSegments; ia++) {
      const a = ir * stride + ia;
      const b = a + stride;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c, c, b, d);
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

function makeRoundedRectPath(
  cx: number,
  cy: number,
  w: number,
  h: number,
  r: number
): THREE.Path {
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  const path = new THREE.Path();
  path.moveTo(x0 + r, y0);
  path.lineTo(x0 + w - r, y0);
  path.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  path.lineTo(x0 + w, y0 + h - r);
  path.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
  path.lineTo(x0 + r, y0 + h);
  path.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
  path.lineTo(x0, y0 + r);
  path.quadraticCurveTo(x0, y0, x0 + r, y0);
  path.closePath();
  return path;
}

/**
 * Front transparent crystal shell panel with precision cutouts for the M-bayonet lens mount
 * and the 3 classic rangefinder/viewfinder optical windows.
 */
export function createFrontShellGeometry(
  straightWidth = 2.04,
  height = 1.56,
  wallThickness = 0.032
): THREE.ExtrudeGeometry {
  const hw = straightWidth / 2;
  const hh = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  // 1. Lens mount circular bore at (0.04, -0.10), radius 0.455
  const lensHole = new THREE.Path();
  lensHole.absarc(0.04, -0.1, 0.455, 0, Math.PI * 2, true);
  shape.holes.push(lensHole);

  // 2. Main bright-line viewfinder window (-0.66, 0.54)
  shape.holes.push(makeRoundedRectPath(-0.66, 0.54, 0.3, 0.21, 0.022));

  // 3. Frosted frame-line illumination window (-0.24, 0.54)
  shape.holes.push(makeRoundedRectPath(-0.24, 0.54, 0.15, 0.175, 0.018));

  // 4. Rangefinder secondary prism window (+0.26, 0.54)
  shape.holes.push(makeRoundedRectPath(0.26, 0.54, 0.155, 0.16, 0.018));

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: wallThickness,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 48,
  });
  geom.translate(0, 0, -wallThickness);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Rear transparent crystal shell panel with punched viewfinder eyepiece aperture.
 */
export function createRearShellGeometry(
  straightWidth = 2.04,
  height = 1.56,
  wallThickness = 0.032
): THREE.ExtrudeGeometry {
  const hw = straightWidth / 2;
  const hh = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  // Rear viewfinder eyepiece bore aligned with (-0.66, 0.54)
  const eyeHole = new THREE.Path();
  eyeHole.absarc(-0.66, 0.54, 0.105, 0, Math.PI * 2, true);
  shape.holes.push(eyeHole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: wallThickness,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 36,
  });
  geom.computeVertexNormals();
  return geom;
}

/**
 * Curved semicircular crystal shell end-cap (left or right side of Leica stadium body).
 * Extruded along Y so it wraps seamlessly from front Z=+0.36 to rear Z=-0.36.
 */
export function createCurvedEndCapGeometry(
  side: 'left' | 'right',
  outerRadius = 0.36,
  wallThickness = 0.032,
  height = 1.56
): THREE.ExtrudeGeometry {
  const innerRadius = outerRadius - wallThickness;
  const startA = side === 'right' ? -Math.PI / 2 : Math.PI / 2;
  const endA = side === 'right' ? Math.PI / 2 : (Math.PI * 3) / 2;
  const segs = 40;

  const shape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = startA + ((endA - startA) * i) / segs;
    const x = Math.cos(a) * outerRadius;
    const y = Math.sin(a) * outerRadius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = startA + ((endA - startA) * i) / segs;
    const x = Math.cos(a) * innerRadius;
    const y = Math.sin(a) * innerRadius;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  // Rotate from X-Y (extruded +Z) into X-Z (extruded +Y centered at 0)
  geom.translate(0, 0, -height / 2);
  geom.rotateX(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Stadium-shaped top or bottom plate in X-Z plane, with optional circular shaft cutouts.
 */
export function createStadiumPlateGeometry(
  straightWidth = 2.04,
  endRadius = 0.36,
  thickness = 0.036,
  holes: Array<{ x: number; z: number; r: number }> = [],
  bevelSize = 0.006
): THREE.ExtrudeGeometry {
  const hw = straightWidth / 2;
  const shape = new THREE.Shape();
  // Note: rotateX(-PI/2) maps (x, y, z) -> (x, z, -y), so y = -zWorld
  shape.moveTo(-hw, -endRadius);
  shape.lineTo(hw, -endRadius);
  shape.absarc(hw, 0, endRadius, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-hw, endRadius);
  shape.absarc(-hw, 0, endRadius, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.closePath();

  for (const h of holes) {
    const p = new THREE.Path();
    p.absarc(h.x, -h.z, h.r, 0, Math.PI * 2, true);
    shape.holes.push(p);
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 40,
  });
  geom.translate(0, 0, -thickness / 2);
  geom.rotateX(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Stadium perimeter trim ring (thin machined metallic bezel frame around top/bottom edges).
 */
export function createStadiumRimGeometry(
  straightWidth = 2.04,
  outerRadius = 0.364,
  rimWidth = 0.026,
  height = 0.022
): THREE.ExtrudeGeometry {
  const hw = straightWidth / 2;
  const innerRadius = outerRadius - rimWidth;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -outerRadius);
  shape.lineTo(hw, -outerRadius);
  shape.absarc(hw, 0, outerRadius, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-hw, outerRadius);
  shape.absarc(-hw, 0, outerRadius, Math.PI / 2, (Math.PI * 3) / 2, false);
  shape.closePath();

  const inner = new THREE.Path();
  inner.moveTo(-hw, -innerRadius);
  inner.lineTo(hw, -innerRadius);
  inner.absarc(hw, 0, innerRadius, -Math.PI / 2, Math.PI / 2, false);
  inner.lineTo(-hw, innerRadius);
  inner.absarc(-hw, 0, innerRadius, Math.PI / 2, (Math.PI * 3) / 2, false);
  inner.closePath();
  shape.holes.push(inner);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 40,
  });
  geom.translate(0, 0, -height / 2);
  geom.rotateX(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Sculpted Leica M3/M6 swan-neck film advance lever arm in X-Z plane (pivot at origin).
 */
export function createWindLeverArmGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Collar ring around origin (r = 0.115) sweeping out to thumb tip at x = +0.52
  shape.absarc(0, 0, 0.115, Math.PI * 0.28, Math.PI * 1.72, false);
  shape.quadraticCurveTo(0.22, -0.095, 0.44, -0.065);
  shape.quadraticCurveTo(0.55, -0.045, 0.56, 0.015);
  shape.quadraticCurveTo(0.55, 0.075, 0.42, 0.068);
  shape.quadraticCurveTo(0.22, 0.045, Math.cos(Math.PI * 0.28) * 0.115, Math.sin(Math.PI * 0.28) * 0.115);
  shape.closePath();

  // Inner bore for concentric shutter release collar
  const bore = new THREE.Path();
  bore.absarc(0, 0, 0.076, 0, Math.PI * 2, true);
  shape.holes.push(bore);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 32,
  });
  geom.translate(0, 0, -0.016);
  geom.rotateX(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Watchmaker flat spiral mainspring ribbon coiled inside a gear barrel.
 */
export function createSpiralMainspringGeometry(
  turns = 4.2,
  innerR = 0.036,
  outerR = 0.148,
  ribbonHeight = 0.028,
  ribbonThickness = 0.0055
): THREE.BufferGeometry {
  const segs = Math.floor(turns * 42);
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = t * turns * Math.PI * 2;
    const rMid = innerR + (outerR - innerR) * t;
    const rIn = rMid - ribbonThickness * 0.5;
    const rOut = rMid + ribbonThickness * 0.5;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const hy = ribbonHeight * 0.5;

    // 4 vertices per cross-section: 0=in-bot, 1=out-bot, 2=out-top, 3=in-top
    positions.push(
      c * rIn, -hy, s * rIn,
      c * rOut, -hy, s * rOut,
      c * rOut, hy, s * rOut,
      c * rIn, hy, s * rIn
    );
  }

  for (let i = 0; i < segs; i++) {
    const b = i * 4;
    const n = (i + 1) * 4;
    // Top face
    indices.push(b + 3, n + 3, n + 2, b + 3, n + 2, b + 2);
    // Bottom face
    indices.push(b + 0, b + 1, n + 1, b + 0, n + 1, n + 0);
    // Outer face
    indices.push(b + 1, b + 2, n + 2, b + 1, n + 2, n + 1);
    // Inner face
    indices.push(b + 0, n + 0, n + 3, b + 0, n + 3, b + 3);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}
