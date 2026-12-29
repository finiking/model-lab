import * as THREE from 'three';
import { createDragonScaleTextures, createMistPuffTexture } from './textures';
import { brookWaterY, getTerrainHeight, SITES } from './terrain';
import { MoodConfig } from './types';

export const DRAGON_SEGMENTS = 68;
const RADIAL_SEGMENTS = 18;
const DORSAL_SPINE_COUNT = 56;
const WHISKER_SEGMENTS = 26;
const RIBBON_SEGMENTS = 72;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Anatomical serpentine Eastern Dragon radius profile from neck (u=0) to tail tip (u=1)
 */
function dragonBodyRadius(u: number): number {
  if (u < 0.06) {
    return 0.42 + smoothstep(0.0, 0.06, u) * 0.09;
  }
  if (u < 0.22) {
    return 0.51 + smoothstep(0.06, 0.22, u) * 0.25;
  }
  if (u < 0.54) {
    const t = (u - 0.22) / 0.32;
    return 0.76 - Math.sin(t * Math.PI) * 0.09 - t * 0.08;
  }
  if (u < 0.64) {
    const t = (u - 0.54) / 0.1;
    return 0.68 - t * 0.08 + Math.sin(t * Math.PI) * 0.04;
  }
  const t = (u - 0.64) / 0.36;
  return Math.max(0.07, 0.6 * Math.pow(1.0 - t, 1.15));
}

/**
 * Sculpted smooth S-curved calligraphic flame blade (dorsal spines, mane locks, elbow tufts, tail plumes)
 */
function createFlameBladeGeometry(
  length = 1.0,
  width = 0.26,
  thickness = 0.055,
  curveBack = 0.48
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.48, length * 0.26, width * 0.32 - curveBack * 0.25, length * 0.68, -curveBack, length);
  shape.bezierCurveTo(-width * 0.36 - curveBack * 0.52, length * 0.58, -width * 0.44, length * 0.2, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.34,
    bevelSize: thickness * 0.25,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Organic vertex-sculpted Song-dynasty Eastern Dragon Cranium & Upper Snout Shell!
 * Replaces primitive boxes/spheres with a single continuous sculpted anatomical skull:
 *   - Domed occipital crown -> fierce brow shelf -> sculpted recessed eye sockets ->
 *   - Tapered ridged nasal bridge -> broad flared classic Eastern snout tip (如意龙吻)!
 */
function createSculptedDragonSkullGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1.0, 28, 22);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i); // -1 (back of cranium) to +1 (snout tip)

    // Stretch into noble elongated dragon cranium + snout (z ∈ [-0.62, +1.42])
    const zPos = uz < 0 ? uz * 0.64 : uz * 1.44;
    const tSnout = clamp(uz, 0, 1);

    // Width profile: broad jaw/cheekbones at z≈0, slender tapered mid-snout at z≈0.55, classic flared dragon nostrils at z≈0.88!
    const midPinch = 1.0 - 0.36 * Math.sin(tSnout * Math.PI * 0.92);
    const noseFlare = 1.0 + 0.28 * Math.exp(-Math.pow((tSnout - 0.84) / 0.16, 2));
    const cheekSwell = 1.0 + 0.16 * Math.exp(-Math.pow((uz + 0.08) / 0.35, 2));
    const halfW = 0.54 * midPinch * noseFlare * cheekSwell;

    // Height profile: tall proud brow dome at z≈0, sweeping downward bridge along snout, slight proud nose tip lift
    const snoutSlope = 1.0 - tSnout * 0.42;
    const browDome = uy > 0 ? 0.18 * Math.exp(-Math.pow((uz - 0.08) / 0.32, 2)) * uy : 0;
    const nasalBump = uy > 0.2 ? 0.055 * Math.sin(tSnout * 14.0) * smoothstep(0.15, 0.85, tSnout) * uy : 0;
    const noseTipLift = uy > 0 ? 0.08 * Math.exp(-Math.pow((tSnout - 0.9) / 0.14, 2)) * uy : 0;

    // Recessed orbital eye sockets on upper-side flanks around z ≈ 0.28!
    const eyeSocketMask =
      Math.exp(-Math.pow((uz - 0.22) / 0.18, 2)) *
      Math.exp(-Math.pow((uy - 0.22) / 0.24, 2)) *
      smoothstep(0.45, 0.85, Math.abs(ux));
    const eyeIndent = 1.0 - eyeSocketMask * 0.24;

    // Flattened upper palate roof underneath (uy < 0) so mouth opens crisply over lower jaw
    const palateFlat = uy < 0 && uz > 0.05 ? 0.32 : 0.88;

    const x = ux * halfW * eyeIndent;
    const y = uy * 0.5 * snoutSlope * palateFlat + browDome + nasalBump + noseTipLift + (uz > 0.1 ? 0.06 : 0.04);

    pos.setXYZ(i, x, y, zPos);
    // Remap UVs smoothly along cylindrical skull contour so individual overlapping celadon dragon scales stay razor-crisp (zero longitudinal streaking!)
    const uvAttr = geo.attributes.uv;
    const cylAngle = (Math.atan2(x, Math.max(-0.5, y + 0.1)) / Math.PI) * 0.5 + 0.5;
    uvAttr.setXY(i, cylAngle * 0.3, (zPos + 0.7) * 0.42);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Organic sculpted Eastern Dragon Lower Mandible (curved jawbone tapering into noble chin)
 */
function createSculptedLowerJawGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1.0, 20, 14);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i); // -1..+1 -> shift forward to [0..1.28]
    const t = (uz + 1) * 0.5;
    const zPos = t * 1.24 - 0.06;

    // Taper smoothly forward toward sculpted rounded chin
    const widthProfile = 0.42 * (1.0 - t * 0.44 + 0.12 * Math.exp(-Math.pow((t - 0.9) / 0.16, 2)));
    const heightProfile = 0.17 * (1.0 - t * 0.25);
    const chinCurve = -0.05 * Math.sin(t * Math.PI) + 0.04 * smoothstep(0.7, 1.0, t);

    // Flatten top mouth surface gently
    const yScaled = uy > 0 ? uy * heightProfile * 0.45 : uy * heightProfile;
    pos.setXYZ(i, ux * widthProfile, yScaled + chinCurve, zPos);
    const uvAttr = geo.attributes.uv;
    uvAttr.setXY(i, (ux * 0.5 + 0.5) * 0.25, t * 0.4);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Regal multi-tined burnished-gold Eastern Stag Antlers (金鹿角)
 */
function createStagAntlerGroup(side: number, goldMat: THREE.Material): THREE.Group {
  const antler = new THREE.Group();

  const makeTaperedBranch = (pts: THREE.Vector3[], rStart: number, rEnd: number, segs = 14) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, segs, 1.0, 7, false);
    const pos = geo.attributes.position;
    const ringVerts = 8;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const center = curve.getPointAt(t);
      const r = rStart + (rEnd - rStart) * Math.pow(t, 0.82);
      for (let j = 0; j < ringVerts; j++) {
        const idx = i * ringVerts + j;
        if (idx >= pos.count) continue;
        pos.setXYZ(
          idx,
          center.x + (pos.getX(idx) - center.x) * r,
          center.y + (pos.getY(idx) - center.y) * r,
          center.z + (pos.getZ(idx) - center.z) * r
        );
      }
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, goldMat);
    mesh.castShadow = true;
    return mesh;
  };

  // Main sweeping majestic S-curved antler beam
  const mainPts = [
    new THREE.Vector3(side * 0.24, 0.36, -0.18),
    new THREE.Vector3(side * 0.48, 0.78, -0.58),
    new THREE.Vector3(side * 0.72, 1.28, -1.2),
    new THREE.Vector3(side * 0.64, 1.82, -1.86),
    new THREE.Vector3(side * 0.52, 2.28, -2.32),
  ];
  antler.add(makeTaperedBranch(mainPts, 0.072, 0.015, 16));

  // Forward-curving brow tine
  antler.add(
    makeTaperedBranch(
      [
        new THREE.Vector3(side * 0.42, 0.66, -0.48),
        new THREE.Vector3(side * 0.58, 0.98, -0.3),
        new THREE.Vector3(side * 0.52, 1.32, -0.14),
      ],
      0.044,
      0.012,
      8
    )
  );

  // Mid sweeping royal tine
  antler.add(
    makeTaperedBranch(
      [
        new THREE.Vector3(side * 0.64, 1.12, -1.02),
        new THREE.Vector3(side * 0.96, 1.5, -1.08),
        new THREE.Vector3(side * 1.04, 1.92, -1.22),
      ],
      0.042,
      0.011,
      8
    )
  );

  // Upper crown fork tine
  antler.add(
    makeTaperedBranch(
      [
        new THREE.Vector3(side * 0.66, 1.62, -1.64),
        new THREE.Vector3(side * 0.38, 1.98, -1.72),
        new THREE.Vector3(side * 0.24, 2.3, -1.84),
      ],
      0.036,
      0.01,
      8
    )
  );

  return antler;
}

/**
 * Articulated Muscular 5-Clawed Eastern Dragon Limb (四肢五爪金龙 + 肘毛)
 */
function createDragonLeg(
  side: number,
  isFore: boolean,
  scaleMat: THREE.Material,
  goldMat: THREE.Material,
  maneMat: THREE.Material
): { root: THREE.Group; lowerPivot: THREE.Group } {
  const root = new THREE.Group();
  const s = isFore ? 1.04 : 0.95;

  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 12, 10), scaleMat);
  shoulder.scale.set(0.88, 1.05, 1.18);
  shoulder.castShadow = true;
  root.add(shoulder);

  const upperLen = 0.96 * s;
  const upperGeo = new THREE.CylinderGeometry(0.24 * s, 0.18 * s, upperLen, 10);
  upperGeo.translate(0, -upperLen * 0.5, 0);
  const upper = new THREE.Mesh(upperGeo, scaleMat);
  upper.position.set(side * 0.22 * s, -0.1 * s, 0.06 * s);
  upper.rotation.z = side * 0.44;
  upper.rotation.x = isFore ? -0.36 : 0.32;
  upper.castShadow = true;
  root.add(upper);

  const lowerPivot = new THREE.Group();
  lowerPivot.position.set(0, -upperLen, 0);
  upper.add(lowerPivot);

  const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 10, 8), scaleMat);
  lowerPivot.add(elbowJoint);

  // Flowing golden elbow flame-tufts (肘毛)
  const tuftGeo = createFlameBladeGeometry(0.68 * s, 0.2 * s, 0.038, 0.36 * s);
  for (let i = 0; i < 3; i++) {
    const tuft = new THREE.Mesh(tuftGeo, maneMat);
    tuft.position.set(side * 0.04, 0.02, -0.14 * s);
    tuft.rotation.set(-1.35 + i * 0.2, side * (0.25 + i * 0.12), side * 0.18);
    tuft.scale.setScalar(0.86 - i * 0.12);
    lowerPivot.add(tuft);
  }

  const foreLen = 0.9 * s;
  const foreGeo = new THREE.CylinderGeometry(0.17 * s, 0.13 * s, foreLen, 10);
  foreGeo.translate(0, -foreLen * 0.5, 0);
  const fore = new THREE.Mesh(foreGeo, scaleMat);
  fore.rotation.x = isFore ? 0.72 : -0.62;
  fore.rotation.z = -side * 0.24;
  fore.castShadow = true;
  lowerPivot.add(fore);

  const paw = new THREE.Group();
  paw.position.set(0, -foreLen, 0);
  fore.add(paw);

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.18 * s, 10, 8), scaleMat);
  palm.scale.set(1.15, 0.72, 1.2);
  paw.add(palm);

  // 5 spreading curved imperial-gold talons (五爪)
  const talonAngles = [-0.72, -0.34, 0.04, 0.42, 2.55];
  for (let i = 0; i < 5; i++) {
    const ang = talonAngles[i];
    const isRear = i === 4;
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.sin(ang) * 0.24 * s, -0.05 * s, Math.cos(ang) * 0.26 * s),
      new THREE.Vector3(Math.sin(ang) * 0.38 * s, -0.28 * s, Math.cos(ang) * 0.38 * s),
    ]);
    const tGeo = new THREE.TubeGeometry(tCurve, 6, isRear ? 0.032 * s : 0.042 * s, 6, false);
    const tp = tGeo.attributes.position;
    for (let k = 0; k < tp.count; k++) {
      const idxSeg = Math.floor(k / 7);
      const frac = clamp(idxSeg / 6, 0, 1);
      const c = tCurve.getPointAt(frac);
      const scaleR = 1.0 - frac * 0.78;
      tp.setXYZ(
        k,
        c.x + (tp.getX(k) - c.x) * scaleR,
        c.y + (tp.getY(k) - c.y) * scaleR,
        c.z + (tp.getZ(k) - c.z) * scaleR
      );
    }
    tGeo.computeVertexNormals();
    const claw = new THREE.Mesh(tGeo, goldMat);
    claw.castShadow = true;
    paw.add(claw);
  }

  return { root, lowerPivot };
}

/**
 * Museum-Grade Sculpted Noble Eastern Celestial Dragon Head
 * Jewel-like contrast: rich DEEP celadon-emerald scaled cranium & snout vs burnished antique gold brow crests,
 * branching stag antlers, fierce glowing amber eyes with dark slit pupils, ivory fangs & streaming silk whiskers!
 */
function buildSculptedDragonHead(
  headScaleMat: THREE.Material,
  goldMat: THREE.Material,
  maneMat: THREE.Material,
  jadeManeMat: THREE.Material,
  eyeGlowMat: THREE.MeshStandardMaterial,
  whiskerMat: THREE.MeshStandardMaterial
): {
  headGroup: THREE.Group;
  lowerJawPivot: THREE.Group;
  whiskerGeos: Array<{ geo: THREE.BufferGeometry; side: number; isMain: boolean }>;
  nostrilWorldAnchors: THREE.Object3D[];
} {
  const headGroup = new THREE.Group();
  headGroup.name = 'CelestialDragonHead';

  // 1) Continuous Organically Vertex-Sculpted Celadon-Emerald Dragon Skull & Snout!
  const skull = new THREE.Mesh(createSculptedDragonSkullGeometry(), headScaleMat);
  skull.castShadow = true;
  skull.receiveShadow = true;
  headGroup.add(skull);

  // Sculpted dorsal nasal crest ridge plates (burnished gold running cleanly down nose bridge)
  for (let i = 0; i < 5; i++) {
    const crest = new THREE.Mesh(createFlameBladeGeometry(0.24 - i * 0.02, 0.1, 0.036, 0.1), goldMat);
    crest.position.set(0, 0.42 - i * 0.045, 0.08 + i * 0.25);
    crest.rotation.x = -0.35;
    headGroup.add(crest);
  }

  // Ornate upturned golden nose-bridge cloud scroll (如意鼻卷)
  const noseScroll = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16, Math.PI * 1.25), goldMat);
  noseScroll.position.set(0, 0.24, 1.38);
  noseScroll.rotation.set(0.45, 0, Math.PI * 0.38);
  headGroup.add(noseScroll);

  // 2) Flared Nostrils, Sculpted Gold Lip Scrollwork, Fierce Brow Horns & Luminous Amber Eyes!
  const darkRecessMat = new THREE.MeshBasicMaterial({ color: '#140c08' });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#0d0602' });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: '#fff8e0' });
  const fangMat = new THREE.MeshStandardMaterial({ color: '#f7f1e1', roughness: 0.22, metalness: 0.06 });

  const nostrilWorldAnchors: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    // Deep nostril vent tucked under flared celadon snout wing
    const nostrilHole = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), darkRecessMat);
    nostrilHole.position.set(side * 0.25, 0.14, 1.3);
    headGroup.add(nostrilHole);

    const anchor = new THREE.Object3D();
    anchor.position.set(side * 0.28, 0.14, 1.38);
    headGroup.add(anchor);
    nostrilWorldAnchors.push(anchor);

    // Sculpted curled golden upper lip edge (卷唇金纹)
    const lipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.44, -0.02, 0.14),
      new THREE.Vector3(side * 0.37, -0.05, 0.62),
      new THREE.Vector3(side * 0.38, 0.0, 1.12),
      new THREE.Vector3(side * 0.2, 0.05, 1.4),
    ]);
    const lipMesh = new THREE.Mesh(new THREE.TubeGeometry(lipCurve, 14, 0.058, 7, false), goldMat);
    headGroup.add(lipMesh);

    // Fierce sweeping sculpted golden brow ridge (龙眉金角) overarching eye socket!
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 0.29, 0.72),
      new THREE.Vector3(side * 0.42, 0.46, 0.38),
      new THREE.Vector3(side * 0.56, 0.48, -0.04),
      new THREE.Vector3(side * 0.54, 0.62, -0.52),
    ]);
    const brow = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 14, 0.066, 7, false), goldMat);
    brow.castShadow = true;
    headGroup.add(brow);

    // Sculpted dark orbital socket rim framing the luminous amber dragon eye (zero washout!)
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.38, 0.24, 0.34);
    eyeSocket.rotation.y = side * 0.54;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.026, 8, 16), darkRecessMat);
    rim.rotation.y = side * (Math.PI * 0.45);
    eyeSocket.add(rim);

    // Luminous molten-amber iris
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), eyeGlowMat);
    iris.scale.set(0.75, 0.92, 1.0);
    eyeSocket.add(iris);

    // Sharp vertical dark dragon slit pupil
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.145, 0.032), pupilMat);
    pupil.position.set(side * 0.072, 0, 0.03);
    eyeSocket.add(pupil);

    // Tiny crisp specular eye catchlight
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), catchlightMat);
    glint.position.set(side * 0.074, 0.038, 0.052);
    eyeSocket.add(glint);

    headGroup.add(eyeSocket);

    // Swept pointed celadon-jade dragon ear fin (龙耳)
    const ear = new THREE.Mesh(createFlameBladeGeometry(0.68, 0.22, 0.04, 0.28), headScaleMat);
    ear.position.set(side * 0.44, 0.28, -0.26);
    ear.rotation.set(-1.18, side * 0.46, -side * 0.42);
    headGroup.add(ear);

    // Regal Branching Golden Stag Antlers (金鹿角)
    headGroup.add(createStagAntlerGroup(side, goldMat));

    // Upper curved ivory fangs (龙牙)
    const uFang1 = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.25, 7), fangMat);
    uFang1.position.set(side * 0.25, -0.14, 1.04);
    uFang1.rotation.x = Math.PI + 0.18;
    headGroup.add(uFang1);

    const uFang2 = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 6), fangMat);
    uFang2.position.set(side * 0.28, -0.11, 0.78);
    uFang2.rotation.x = Math.PI + 0.12;
    headGroup.add(uFang2);
  }

  // 3) Articulated Organically Sculpted Lower Jaw & Flowing Chin Beard
  const lowerJawPivot = new THREE.Group();
  lowerJawPivot.position.set(0, -0.12, 0.04);
  lowerJawPivot.rotation.x = 0.25;

  const lowerJaw = new THREE.Mesh(createSculptedLowerJawGeometry(), headScaleMat);
  lowerJaw.castShadow = true;
  lowerJawPivot.add(lowerJaw);

  // Subtle gold trim along chin ridge
  const chinTrim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 6, 12, Math.PI), goldMat);
  chinTrim.position.set(0, -0.05, 1.05);
  chinTrim.rotation.x = Math.PI / 2;
  lowerJawPivot.add(chinTrim);

  for (const side of [-1, 1]) {
    const lFang = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.17, 6), fangMat);
    lFang.position.set(side * 0.2, 0.08, 0.94);
    lowerJawPivot.add(lFang);
  }

  // Sweeping layered chin beard locks curving smoothly backward along lower throat (NOT straight pegs!)
  const beardGeo = createFlameBladeGeometry(0.76, 0.16, 0.032, 0.42);
  for (let i = -2; i <= 2; i++) {
    const b = new THREE.Mesh(beardGeo, i % 2 === 0 ? maneMat : jadeManeMat);
    b.position.set(i * 0.085, -0.13, 0.92 - Math.abs(i) * 0.14);
    b.rotation.set(-2.25, i * 0.14, i * 0.08);
    b.scale.setScalar(0.92 - Math.abs(i) * 0.1);
    lowerJawPivot.add(b);
  }

  headGroup.add(lowerJawPivot);

  // 4) Flowing Layered Calligraphic Flame-Mane Collar (sweeping smoothly backward along neck, never spiky!)
  const maneBladeGeo = createFlameBladeGeometry(1.16, 0.28, 0.044, 0.68);
  const maneCount = 20;
  for (let i = 0; i < maneCount; i++) {
    const frac = i / maneCount;
    const angle = frac * Math.PI * 2;
    if (Math.sin(angle) < -0.76) continue;

    const ringRadius = 0.46;
    const mx = Math.cos(angle) * ringRadius;
    const my = Math.sin(angle) * ringRadius + 0.08;
    const mz = -0.34 - (i % 2) * 0.2;

    const mat = i % 3 === 0 ? maneMat : jadeManeMat;
    const plume = new THREE.Mesh(maneBladeGeo, mat);
    plume.position.set(mx, my, mz);
    // Swept gracefully backward hugging the contour of the neck!
    plume.rotation.set(-1.38 + Math.sin(angle) * 0.16, Math.cos(angle) * 0.28, angle - Math.PI / 2);
    const lenScale = (Math.sin(angle) > 0.1 ? 1.18 : 0.86) * (0.9 + (i % 3) * 0.1);
    plume.scale.set(0.82, lenScale, 0.85);
    plume.castShadow = true;
    headGroup.add(plume);
  }

  // 5) Dynamic Animated Streaming Luminous Whiskers (流光龙须 — 2 sweeping long + 2 shorter cheek barbels)
  const whiskerGeos: Array<{ geo: THREE.BufferGeometry; side: number; isMain: boolean }> = [];
  for (const side of [-1, 1]) {
    for (const isMain of [true, false]) {
      const segs = WHISKER_SEGMENTS;
      const radial = 5;
      const vertCount = (segs + 1) * (radial + 1);
      const positions = new Float32Array(vertCount * 3);
      const normals = new Float32Array(vertCount * 3);
      const indices: number[] = [];

      for (let i = 0; i < segs; i++) {
        for (let j = 0; j < radial; j++) {
          const a = i * (radial + 1) + j;
          const b = a + 1;
          const c = a + (radial + 1);
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }

      const wGeo = new THREE.BufferGeometry();
      wGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      wGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      wGeo.setIndex(indices);

      const wMesh = new THREE.Mesh(wGeo, whiskerMat);
      headGroup.add(wMesh);
      whiskerGeos.push({ geo: wGeo, side, isMain });
    }
  }

  return { headGroup, lowerJawPivot, whiskerGeos, nostrilWorldAnchors };
}

function updateWhiskerGeometry(
  geo: THREE.BufferGeometry,
  side: number,
  isMain: boolean,
  time: number,
  auraBoost: number
): void {
  const segs = WHISKER_SEGMENTS;
  const radial = 5;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;

  const totalLen = isMain ? 3.8 : 1.85;
  const startX = side * (isMain ? 0.34 : 0.44);
  const startY = isMain ? 0.04 : -0.04;
  const startZ = isMain ? 1.18 : 0.5;
  const baseRadius = isMain ? 0.032 : 0.022;
  const waveSpeed = 2.4 + auraBoost * 2.0;

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const sweepOut = Math.sin(t * Math.PI * 0.85) * (isMain ? 1.18 : 0.58) + t * (isMain ? 0.65 : 0.32);
    const waveY = Math.sin(t * 7.2 - time * waveSpeed + side * 0.9) * (0.34 * t * (1.0 + auraBoost * 0.42));
    const waveX = Math.cos(t * 5.8 - time * (waveSpeed * 0.85) + (isMain ? 0 : 1.7)) * (0.28 * t);
    const px = startX + side * sweepOut + waveX;
    const py = startY + Math.sin(t * Math.PI * 1.15) * (isMain ? 0.4 : 0.16) - t * 0.24 + waveY;
    const pz = startZ + Math.sin(t * Math.PI * 0.52) * (isMain ? 0.55 : 0.12) - Math.pow(t, 1.36) * totalLen;
    pts.push(new THREE.Vector3(px, py, pz));
  }

  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const binorm = new THREE.Vector3();
  const normalVec = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = pts[i];
    if (i < segs) tangent.subVectors(pts[i + 1], p).normalize();
    else tangent.subVectors(p, pts[i - 1]).normalize();

    binorm.crossVectors(tangent, up);
    if (binorm.lengthSq() < 1e-5) binorm.set(1, 0, 0);
    else binorm.normalize();
    normalVec.crossVectors(binorm, tangent).normalize();

    const r = Math.max(0.005, baseRadius * (1.0 - t * 0.86));
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = binorm.x * ca + normalVec.x * sa;
      const ny = binorm.y * ca + normalVec.y * sa;
      const nz = binorm.z * ca + normalVec.z * sa;
      const idx = i * (radial + 1) + j;
      pos.setXYZ(idx, p.x + nx * r, p.y + ny * r, p.z + nz * r);
      norm.setXYZ(idx, nx, ny, nz);
    }
  }
  pos.needsUpdate = true;
  norm.needsUpdate = true;
}

export interface CelestialDragonSystem {
  group: THREE.Group;
  segments: number;
  headPosition: THREE.Vector3;
  dragonLight: THREE.PointLight;
  updateMood: (mood: MoodConfig) => void;
  update: (time: number, descentActive: boolean, descentProgress: number) => {
    headPos: THREE.Vector3;
    auraBoost: number;
  };
}

export function createCelestialDragon(): CelestialDragonSystem {
  const group = new THREE.Group();
  group.name = 'CelestialEasternDragon';

  // 1. Rich Iridescent Celadon-Azure & Burnished Imperial-Gold Dragon Scale PBR + GLSL Fresnel Materials
  const scaleTex = createDragonScaleTextures();
  const scaleUniforms = {
    uAuraBoost: { value: 0.0 },
    uMoonBoost: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  // Body scale material (includes golden belly ventral plates along u ∈ [0.36, 0.64])
  const scaleMat = new THREE.MeshStandardMaterial({
    map: scaleTex.map,
    normalMap: scaleTex.normalMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: scaleTex.roughnessMap,
    metalnessMap: scaleTex.metalnessMap,
    emissive: new THREE.Color('#2fb5a8'),
    emissiveMap: scaleTex.emissiveMap,
    emissiveIntensity: 0.28,
    roughness: 0.36,
    metalness: 0.52,
  });

  // Dedicated Deep Celadon-Emerald Head Scale Material (cropped cleanly to individual scales, zero streaking!)
  const headScaleMap = scaleTex.map.clone();
  headScaleMap.repeat.set(1.0, 1.0);
  headScaleMap.offset.set(0.0, 0.0);
  headScaleMap.needsUpdate = true;
  const headNormMap = scaleTex.normalMap.clone();
  headNormMap.repeat.set(1.0, 1.0);
  headNormMap.offset.set(0.0, 0.0);
  headNormMap.needsUpdate = true;

  const headScaleMat = new THREE.MeshStandardMaterial({
    color: '#62d4c8',
    map: headScaleMap,
    normalMap: headNormMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    emissive: new THREE.Color('#197c78'),
    emissiveIntensity: 0.16,
    roughness: 0.34,
    metalness: 0.45,
  });

  // Restrained, jewel-like jade-gold Fresnel rim (ZERO blinding whiteout!)
  const injectJadeRim = (mat: THREE.MeshStandardMaterial, rimScale: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uAuraBoost = scaleUniforms.uAuraBoost;
      shader.uniforms.uMoonBoost = scaleUniforms.uMoonBoost;
      shader.uniforms.uTime = scaleUniforms.uTime;
      shader.fragmentShader =
        `
        uniform float uAuraBoost;
        uniform float uMoonBoost;
        uniform float uTime;
        ` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        vec3 viewDirFrag = normalize(vViewPosition + vec3(1e-6));
        vec3 fragNorm = normalize(normal + vec3(1e-6));
        float rim = pow(max(1.0 - abs(dot(fragNorm, viewDirFrag)), 0.0), 3.1);
        float pulse = 0.9 + 0.1 * sin(uTime * 2.4);
        vec3 rimCol = mix(vec3(0.22, 0.85, 0.76), vec3(0.95, 0.76, 0.32), 0.32 + 0.4 * uAuraBoost);
        totalEmissiveRadiance += rimCol * rim * (${rimScale.toFixed(2)} + 0.28 * uMoonBoost + 0.46 * uAuraBoost) * pulse;
        `
      );
    };
  };
  injectJadeRim(scaleMat, 0.22);
  injectJadeRim(headScaleMat, 0.14);

  // Burnished Imperial Antique Gold (antlers, brows, dorsal spines, claws — ZERO bloom blow-out!)
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#deb042',
    emissive: new THREE.Color('#9e6816'),
    emissiveIntensity: 0.08,
    roughness: 0.28,
    metalness: 0.86,
  });

  const maneMat = new THREE.MeshStandardMaterial({
    color: '#cca040',
    emissive: new THREE.Color('#7a5418'),
    emissiveIntensity: 0.12,
    roughness: 0.42,
    metalness: 0.62,
    side: THREE.DoubleSide,
  });

  const jadeManeMat = new THREE.MeshStandardMaterial({
    color: '#227c7a',
    emissive: new THREE.Color('#195a5c'),
    emissiveIntensity: 0.14,
    roughness: 0.44,
    metalness: 0.42,
    side: THREE.DoubleSide,
  });

  // Crisp glowing molten-amber eyes (catches tight jewel bloom without blinding the face!)
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffce52',
    emissive: new THREE.Color('#ff9614'),
    emissiveIntensity: 1.75,
    roughness: 0.12,
    metalness: 0.15,
  });

  // Silky shimmering gold whiskers (clearly legible calligraphy lines, zero flare blob!)
  const whiskerMat = new THREE.MeshStandardMaterial({
    color: '#f2ca68',
    emissive: new THREE.Color('#cf932a'),
    emissiveIntensity: 0.42,
    roughness: 0.34,
    metalness: 0.58,
  });

  // 2. Dynamic Articulated Tapered Anatomical Serpentine Body Mesh (DRAGON_SEGMENTS = 68)
  const bodyVertCount = (DRAGON_SEGMENTS + 1) * (RADIAL_SEGMENTS + 1);
  const bodyPositions = new Float32Array(bodyVertCount * 3);
  const bodyNormals = new Float32Array(bodyVertCount * 3);
  const bodyUvs = new Float32Array(bodyVertCount * 2);
  const bodyIndices: number[] = [];

  for (let i = 0; i <= DRAGON_SEGMENTS; i++) {
    const v = i / DRAGON_SEGMENTS;
    for (let j = 0; j <= RADIAL_SEGMENTS; j++) {
      const u = j / RADIAL_SEGMENTS;
      const idx = i * (RADIAL_SEGMENTS + 1) + j;
      bodyUvs[idx * 2] = u;
      bodyUvs[idx * 2 + 1] = v;
    }
  }
  for (let i = 0; i < DRAGON_SEGMENTS; i++) {
    for (let j = 0; j < RADIAL_SEGMENTS; j++) {
      const a = i * (RADIAL_SEGMENTS + 1) + j;
      const b = a + 1;
      const c = a + (RADIAL_SEGMENTS + 1);
      const d = c + 1;
      bodyIndices.push(a, b, c, b, d, c);
    }
  }

  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.BufferAttribute(bodyPositions, 3));
  bodyGeo.setAttribute('normal', new THREE.BufferAttribute(bodyNormals, 3));
  bodyGeo.setAttribute('uv', new THREE.BufferAttribute(bodyUvs, 2));
  bodyGeo.setIndex(bodyIndices);

  const bodyMesh = new THREE.Mesh(bodyGeo, scaleMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.frustumCulled = false;
  group.add(bodyMesh);

  // 3. Continuous Translucent Shimmering Dorsal Fin Membrane Ribbon (背鳍流光膜)
  const finVertCount = (DRAGON_SEGMENTS + 1) * 2;
  const finPositions = new Float32Array(finVertCount * 3);
  const finUvs = new Float32Array(finVertCount * 2);
  const finIndices: number[] = [];
  for (let i = 0; i <= DRAGON_SEGMENTS; i++) {
    const v = i / DRAGON_SEGMENTS;
    finUvs[i * 4] = 0;
    finUvs[i * 4 + 1] = v;
    finUvs[i * 4 + 2] = 1;
    finUvs[i * 4 + 3] = v;
    if (i < DRAGON_SEGMENTS) {
      const a = i * 2;
      finIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const finGeo = new THREE.BufferGeometry();
  finGeo.setAttribute('position', new THREE.BufferAttribute(finPositions, 3));
  finGeo.setAttribute('uv', new THREE.BufferAttribute(finUvs, 2));
  finGeo.setIndex(finIndices);

  const finMembraneMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAuraBoost: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAuraBoost;
      varying vec2 vUv;
      void main() {
        float scallop = 0.78 + 0.22 * sin(vUv.y * 165.0);
        if (vUv.x > scallop) discard;
        vec3 baseCol = mix(vec3(0.18, 0.72, 0.68), vec3(0.92, 0.74, 0.3), smoothstep(0.18, 0.9, vUv.x));
        float shimmer = 0.88 + 0.12 * sin(vUv.y * 42.0 - uTime * 3.5);
        float tipFade = smoothstep(0.02, 0.08, vUv.y) * (1.0 - smoothstep(0.88, 0.98, vUv.y));
        float alpha = (1.0 - vUv.x * 0.52) * 0.64 * tipFade * (1.0 + uAuraBoost * 0.28);
        gl_FragColor = vec4(baseCol * shimmer * (1.0 + uAuraBoost * 0.3), clamp(alpha, 0.0, 0.84));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const finMembraneMesh = new THREE.Mesh(finGeo, finMembraneMat);
  finMembraneMesh.frustumCulled = false;
  group.add(finMembraneMesh);

  // 4. 56 Individually Sculpted Curved Imperial-Gold Dorsal Ridge Spine Blades (金脊背鳍)
  const spineBladeGeo = createFlameBladeGeometry(0.76, 0.2, 0.055, 0.36);
  const spineInst = new THREE.InstancedMesh(spineBladeGeo, goldMat, DORSAL_SPINE_COUNT);
  spineInst.castShadow = true;
  spineInst.frustumCulled = false;
  group.add(spineInst);

  // 5. Museum-Grade Sculpted Noble Eastern Dragon Head
  const { headGroup, lowerJawPivot, whiskerGeos, nostrilWorldAnchors } = buildSculptedDragonHead(
    headScaleMat,
    goldMat,
    maneMat,
    jadeManeMat,
    eyeGlowMat,
    whiskerMat
  );
  headGroup.scale.setScalar(1.22);
  group.add(headGroup);

  // 6. 4 Articulated Muscular 5-Clawed Limbs (四肢五爪 — prominent heroic silhouette!)
  const foreLeft = createDragonLeg(-1, true, headScaleMat, goldMat, maneMat);
  const foreRight = createDragonLeg(1, true, headScaleMat, goldMat, maneMat);
  const hindLeft = createDragonLeg(-1, false, headScaleMat, goldMat, maneMat);
  const hindRight = createDragonLeg(1, false, headScaleMat, goldMat, maneMat);
  foreLeft.root.scale.setScalar(1.22);
  foreRight.root.scale.setScalar(1.22);
  hindLeft.root.scale.setScalar(1.18);
  hindRight.root.scale.setScalar(1.18);
  group.add(foreLeft.root, foreRight.root, hindLeft.root, hindRight.root);

  // 7. Sweeping Calligraphic Flame-Tufted Tail (流云金尾)
  const tailGroup = new THREE.Group();
  const tailBladeGeo = createFlameBladeGeometry(1.85, 0.44, 0.052, 0.68);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const plume = new THREE.Mesh(tailBladeGeo, i % 2 === 0 ? maneMat : jadeManeMat);
    plume.rotation.set(Math.PI * 0.46 + Math.sin(a) * 0.28, Math.cos(a) * 0.35, a);
    plume.scale.set(0.85, 0.85 + (i % 3) * 0.24, 0.85);
    plume.castShadow = true;
    tailGroup.add(plume);
  }
  group.add(tailGroup);

  // 8. Two Flowing Translucent Celestial Cloud-Scroll Silk Ribbons (祥云雾带)
  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAuraBoost: { value: 0 },
      uColorA: { value: new THREE.Color('#f7edd9') },
      uColorB: { value: new THREE.Color('#6fd8c8') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAuraBoost;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        float edgeV = sin(vUv.x * 3.14159265);
        float endsFade = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.y));
        float flow = 0.58 + 0.42 * sin(vUv.y * 22.0 - uTime * 3.2) * cos(vUv.y * 9.0 + uTime * 1.4);
        vec3 col = mix(uColorA, uColorB, 0.38 + 0.28 * sin(vUv.y * 12.0 - uTime * 2.0));
        col += vec3(0.92, 0.74, 0.34) * uAuraBoost * 0.28;
        float alpha = pow(max(edgeV, 0.0), 1.35) * endsFade * flow * (0.4 + uAuraBoost * 0.26);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.68));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const makeRibbonGeo = (): THREE.BufferGeometry => {
    const vCount = (RIBBON_SEGMENTS + 1) * 2;
    const positions = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);
    const indices: number[] = [];
    for (let i = 0; i <= RIBBON_SEGMENTS; i++) {
      const v = i / RIBBON_SEGMENTS;
      uvs[i * 4] = 0;
      uvs[i * 4 + 1] = v;
      uvs[i * 4 + 2] = 1;
      uvs[i * 4 + 3] = v;
      if (i < RIBBON_SEGMENTS) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex(indices);
    return g;
  };

  const ribbonGeoA = makeRibbonGeo();
  const ribbonGeoB = makeRibbonGeo();
  const ribbonMeshA = new THREE.Mesh(ribbonGeoA, ribbonMat);
  const ribbonMeshB = new THREE.Mesh(ribbonGeoB, ribbonMat);
  ribbonMeshA.frustumCulled = false;
  ribbonMeshB.frustumCulled = false;
  ribbonMeshA.renderOrder = 6;
  ribbonMeshB.renderOrder = 6;
  group.add(ribbonMeshA, ribbonMeshB);

  // 9. Body-Hugging Trailing Mist Puffs + Organic Nostril Mist Wisps + Expanding Descent Mist Rings!
  const puffTex = createMistPuffTexture();
  const trailMistMat = new THREE.SpriteMaterial({
    map: puffTex,
    color: new THREE.Color('#f5ebdc'),
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const trailPuffs: Array<{ sprite: THREE.Sprite; uAnchor: number; offset: THREE.Vector3; baseScale: number; phase: number }> = [];
  for (let i = 0; i < 22; i++) {
    const sp = new THREE.Sprite(trailMistMat);
    const uAnchor = 0.16 + (i / 21) * 0.82;
    const baseScale = 3.2 + Math.pow(uAnchor, 1.45) * 9.8;
    sp.scale.set(baseScale * 1.38, baseScale * 0.82, 1);
    sp.renderOrder = 5;
    group.add(sp);
    trailPuffs.push({
      sprite: sp,
      uAnchor,
      offset: new THREE.Vector3(Math.sin(i * 2.3) * 1.5, -0.45 + Math.cos(i * 1.9) * 0.7, Math.cos(i * 3.1) * 1.3),
      baseScale,
      phase: i * 0.9,
    });
  }

  // Soft curling nostril breath mist wisps (sprites instead of rigid dot lines!)
  const breathMistMat = new THREE.SpriteMaterial({
    map: puffTex,
    color: new THREE.Color('#ffe8bc'),
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const breathSprites: Array<{ sprite: THREE.Sprite; nostrilIdx: number; phase: number; driftSeed: number }> = [];
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(breathMistMat);
    sp.renderOrder = 7;
    group.add(sp);
    breathSprites.push({
      sprite: sp,
      nostrilIdx: i % 2,
      phase: i / 12,
      driftSeed: i * 2.17,
    });
  }

  // Shimmering celestial aura motes orbiting gracefully around the dragon's serpentine coils
  const moteCount = 68;
  const motePositions = new Float32Array(moteCount * 3);
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: '#ffe18c',
    size: 0.22,
    map: puffTex,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 7;
  group.add(motes);

  // 3 Concentric Expanding Luminous Ethereal Cloud-Scroll Mist Rings across Niangquan Spring Pool during Space descent!
  const shockRingMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#ffe0a2') },
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        // Delicate sharp outer mist ring + secondary subtle inner ripple (leaves sparkling water clearly visible inside!)
        float ring1 = exp(-pow((r - 0.8) * 14.0, 2.0));
        float ring2 = exp(-pow((r - 0.52) * 16.0, 2.0)) * 0.45;
        float angle = atan(p.y, p.x);
        float wisp = 0.55 + 0.45 * sin(angle * 9.0 + uTime * 3.2) * cos(angle * 5.0 - uTime * 1.8);
        float a = (ring1 + ring2) * wisp * uOpacity;
        if (a < 0.006) discard;
        gl_FragColor = vec4(uColor, clamp(a, 0.0, 0.58));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const shockRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shockRingMat);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.renderOrder = 6;
    group.add(rMesh);
    shockRings.push(rMesh);
  }

  // Calibrated soft warm dragon aura light placed gently beside/below coils (NEVER blowing out forehead!)
  const dragonLight = new THREE.PointLight('#ffcf78', 2.8, 20, 1.8);
  group.add(dragonLight);

  // ============================================================================
  // GRAND CALLIGRAPHIC CHOREOGRAPHY SPLINES (100% Visible Across Wide Valley, Zero Clipping!)
  // Ordered from Head/Neck (index 0) -> Sweeping S-Curve -> Tail inside Upper Mountain Mist (index 8)
  // ============================================================================

  // Pose A: Default Tranquil Hero Pose — Emerging from twin-peak Mount Langya clouds, sweeping its FULL celadon-gold S-body across the open autumn valley & emerald brook, settling regally beside Zuiweng Pavilion!
  const HERO_CTRL: [number, number, number][] = [
    [-0.25, 7.55, 1.75],   // 0: Neck base right beside Zuiweng Pavilion upturned eaves (6.8m clear of pav center (-6.2, -1.6)!)
    [1.85, 8.85, 0.2],     // 1: Noble swan-arched upper neck
    [4.45, 6.85, -1.2],    // 2: Broad muscular chest & 5-clawed forelegs poised right over Niangquan Spring Pool
    [5.85, 5.25, -5.8],    // 3: Dramatic low shimmering coil over turquoise brook & autumn maples!
    [2.15, 8.15, -12.8],   // 4: Calligraphic sweeping S-bend across the center ravine
    [-2.4, 11.6, -21.2],   // 5: Sweeping hindquarters & hindlegs above upper cascades
    [5.8, 16.0, -31.0],    // 6: High golden-sunlit mist coil between the twin peaks
    [0.6, 20.8, -42.5],    // 7: Threading smoothly out of Mount Langya upper fog sea
    [-6.0, 25.2, -52.5],   // 8: Tail plume vanishing into swirling peak clouds
  ];

  // Pose B: Descent Start (p = 0.00) — Emerging dramatically from deep within the twin Mount Langya clouds!
  const PEAK_EMERGE_CTRL: [number, number, number][] = [
    [1.8, 21.5, -31.0],
    [4.5, 23.2, -35.2],
    [1.2, 24.4, -39.8],
    [-4.2, 26.2, -45.5],
    [-1.5, 28.0, -51.5],
    [4.6, 29.5, -57.2],
    [1.2, 31.2, -63.0],
    [-4.8, 32.8, -69.0],
    [-8.5, 34.5, -75.0],
  ];

  // Pose C: Mid-Dive Swoop (p = 0.34) — Diving boldly down above the crimson maples & Niangquan arched stone bridge!
  const DIVE_SWOOP_CTRL: [number, number, number][] = [
    [4.6, 6.0, 7.6],
    [6.6, 7.4, 2.8],
    [5.8, 8.8, -2.5],
    [2.4, 10.8, -8.8],
    [6.2, 13.4, -16.2],
    [2.2, 16.6, -24.5],
    [-3.4, 19.8, -33.5],
    [2.4, 23.2, -43.0],
    [-3.8, 26.5, -52.5],
  ];

  // Pose D: Space Descent Climax (p = 0.62) — Unmistakably dramatic sweeping coil curling boldly forward across the emerald pool & arched bridge while rearing its radiant head beside Zuiweng Pavilion!
  const CLIMAX_COIL_CTRL: [number, number, number][] = [
    [0.35, 8.1, 3.65],     // Proud reared head sweeping forward beside Zuiweng Pavilion front eaves & bridge vista!
    [2.95, 9.65, 4.95],    // Dramatic raised imperial crest curving forward over the sparkling brook!
    [5.85, 6.45, 5.85],    // Forequarters & 5-clawed forelegs sweeping grandly just upstream of the arched stone bridge!
    [6.65, 4.45, 0.6],     // Dramatic low mist-skimming coil right over the turquoise spring pool!
    [4.85, 6.85, -6.4],    // Rising luminous celadon-gold coil framing the crimson slopes
    [0.2, 10.4, -15.5],    // Haunches & hindlegs surging dynamically out of the mountain mist
    [6.2, 14.8, -25.8],    // High sunlit skyward arch
    [1.2, 19.8, -37.2],    // Trailing into thick Mount Langya gorge clouds
    [-5.0, 24.4, -47.5],   // Cloud-wrapped tail
  ];

  // Pose E: Farewell Salute (p = 0.84) — Gracious lifted salute toward Zuiweng Pavilion before settling to Hero Pose
  const SALUTE_CTRL: [number, number, number][] = [
    [-0.25, 9.15, 2.05],
    [1.75, 9.85, 0.05],
    [4.35, 7.25, -1.3],
    [5.75, 5.5, -5.9],
    [2.15, 8.3, -12.9],
    [-2.4, 11.7, -21.2],
    [5.8, 16.1, -31.0],
    [0.6, 20.9, -42.5],
    [-6.0, 25.3, -52.5],
  ];

  const workCtrlPts: THREE.Vector3[] = HERO_CTRL.map(() => new THREE.Vector3());
  const spinePts: THREE.Vector3[] = Array.from({ length: DRAGON_SEGMENTS + 1 }, () => new THREE.Vector3());
  const spineTangents: THREE.Vector3[] = Array.from({ length: DRAGON_SEGMENTS + 1 }, () => new THREE.Vector3());
  const spineNormals: THREE.Vector3[] = Array.from({ length: DRAGON_SEGMENTS + 1 }, () => new THREE.Vector3());
  const spineBinormals: THREE.Vector3[] = Array.from({ length: DRAGON_SEGMENTS + 1 }, () => new THREE.Vector3());

  const headPosition = new THREE.Vector3(-0.25, 7.55, 1.75);
  const tmpMat = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpVecA = new THREE.Vector3();
  const tmpVecB = new THREE.Vector3();
  const tmpWorld = new THREE.Vector3();

  let baseDragonEmissive = 0.85;
  let currentMoonFactor = 0.0;

  /**
   * Mathematical anti-clipping clearance safety guard (guarantees ZERO intersection with pavilion, bridge, stele, or ground!)
   */
  const enforceClearance = (pt: THREE.Vector3) => {
    // 1. Zuiweng Pavilion bounding cylinder ((-6.2, -1.6), clearance radius 5.45m for y < 10.9m)
    if (pt.y < 10.9) {
      const dx = pt.x - SITES.pavilion.x;
      const dz = pt.z - SITES.pavilion.z;
      const d = Math.hypot(dx, dz);
      const minR = 5.45;
      if (d < minR && d > 1e-4) {
        pt.x = SITES.pavilion.x + (dx / d) * minR;
        pt.z = SITES.pavilion.z + (dz / d) * minR;
      }
    }
    // 2. East Stele Pavilion bounding cylinder ((11.4, -6.2), radius 4.2m for y < 9.8m)
    if (pt.y < 9.8) {
      const dx = pt.x - SITES.stele.x;
      const dz = pt.z - SITES.stele.z;
      const d = Math.hypot(dx, dz);
      const minR = 4.2;
      if (d < minR && d > 1e-4) {
        pt.x = SITES.stele.x + (dx / d) * minR;
        pt.z = SITES.stele.z + (dz / d) * minR;
      }
    }
    // 3. Arched Bridge vertical clearance ((1.5, 10.8), radius 4.8m -> keep y >= 4.9m)
    if (Math.hypot(pt.x - SITES.bridge.x, pt.z - SITES.bridge.z) < 4.8) {
      pt.y = Math.max(pt.y, SITES.bridge.waterY + 4.4);
    }
    // 4. Valley Terrain & Niangquan Brook clearance
    const floor = Math.max(getTerrainHeight(pt.x, pt.z), brookWaterY(pt.z)) + 1.9;
    if (pt.y < floor) pt.y = floor;
  };

  const lerpCtrl = (a: [number, number, number][], b: [number, number, number][], t: number) => {
    const s = t * t * (3 - 2 * t);
    for (let i = 0; i < workCtrlPts.length; i++) {
      workCtrlPts[i].set(
        a[i][0] + (b[i][0] - a[i][0]) * s,
        a[i][1] + (b[i][1] - a[i][1]) * s,
        a[i][2] + (b[i][2] - a[i][2]) * s
      );
    }
  };

  const updateMood = (mood: MoodConfig) => {
    baseDragonEmissive = mood.dragonEmissiveBoost;
    currentMoonFactor = mood.id === 2 ? 1.0 : mood.id === 1 ? 0.32 : 0.0;
    scaleUniforms.uMoonBoost.value = currentMoonFactor;
    scaleMat.emissiveIntensity = 0.24 * baseDragonEmissive;
    headScaleMat.emissiveIntensity = 0.14 * baseDragonEmissive;
    eyeGlowMat.emissiveIntensity = 1.65 + baseDragonEmissive * 0.55;
    whiskerMat.emissiveIntensity = 0.32 + baseDragonEmissive * 0.28;
    trailMistMat.color.set(mood.mistColorA);
    breathMistMat.color.set(mood.id === 2 ? '#a8f2e8' : '#ffe8be');
    ribbonMat.uniforms.uColorA.value.set(mood.mistColorA);
    ribbonMat.uniforms.uColorB.value.set(mood.id === 2 ? '#6be8dc' : mood.id === 1 ? '#ffd088' : '#7ae2d0');
    shockRingMat.uniforms.uColor.value.set(mood.id === 2 ? '#78ebe0' : '#ffda88');
  };

  const update = (time: number, descentActive: boolean, descentProgress: number) => {
    let auraBoost = 0.0;
    if (!descentActive) {
      for (let i = 0; i < HERO_CTRL.length; i++) {
        workCtrlPts[i].set(HERO_CTRL[i][0], HERO_CTRL[i][1], HERO_CTRL[i][2]);
      }
    } else {
      const p = clamp(descentProgress, 0, 1);
      if (p < 0.34) {
        lerpCtrl(PEAK_EMERGE_CTRL, DIVE_SWOOP_CTRL, p / 0.34);
      } else if (p < 0.62) {
        lerpCtrl(DIVE_SWOOP_CTRL, CLIMAX_COIL_CTRL, (p - 0.34) / 0.28);
      } else if (p < 0.84) {
        lerpCtrl(CLIMAX_COIL_CTRL, SALUTE_CTRL, (p - 0.62) / 0.22);
      } else {
        lerpCtrl(SALUTE_CTRL, HERO_CTRL, (p - 0.84) / 0.16);
      }
      auraBoost = smoothstep(0.18, 0.56, p) * (1.0 - smoothstep(0.72, 0.98, p));
    }

    // Continuous living serpentine motion wave
    const swimSpeed = 1.6 + auraBoost * 0.9;
    for (let i = 0; i < workCtrlPts.length; i++) {
      const frac = i / (workCtrlPts.length - 1);
      const amp = (i === 0 ? 0.14 : 0.3 + frac * 0.5) * (1.0 + auraBoost * 0.3);
      workCtrlPts[i].x += Math.sin(time * swimSpeed - frac * 5.8) * amp;
      workCtrlPts[i].y += Math.cos(time * (swimSpeed * 0.82) - frac * 4.4) * (amp * 0.55);
      workCtrlPts[i].z += Math.sin(time * (swimSpeed * 0.65) - frac * 3.6 + 1.2) * (amp * 0.32);
      enforceClearance(workCtrlPts[i]);
    }

    const spline = new THREE.CatmullRomCurve3(workCtrlPts, false, 'centripetal', 0.5);
    const worldUp = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= DRAGON_SEGMENTS; i++) {
      const u = i / DRAGON_SEGMENTS;
      spline.getPointAt(u, spinePts[i]);
      enforceClearance(spinePts[i]);
    }

    for (let i = 0; i <= DRAGON_SEGMENTS; i++) {
      if (i === 0) {
        spineTangents[i].subVectors(spinePts[1], spinePts[0]).normalize();
      } else if (i === DRAGON_SEGMENTS) {
        spineTangents[i].subVectors(spinePts[i], spinePts[i - 1]).normalize();
      } else {
        spineTangents[i].subVectors(spinePts[i + 1], spinePts[i - 1]).normalize();
      }

      const T = spineTangents[i];
      tmpVecA.copy(worldUp).addScaledVector(T, -worldUp.dot(T));
      if (tmpVecA.lengthSq() < 1e-4) {
        tmpVecA.set(0, 0, 1).addScaledVector(T, -T.z);
      }
      tmpVecA.normalize();
      const roll = Math.sin(time * 1.4 - (i / DRAGON_SEGMENTS) * 5.0) * 0.12;
      tmpVecB.crossVectors(tmpVecA, T).normalize();
      spineNormals[i].copy(tmpVecA).multiplyScalar(Math.cos(roll)).addScaledVector(tmpVecB, Math.sin(roll)).normalize();
      spineBinormals[i].crossVectors(spineNormals[i], T).normalize();
    }

    // Rebuild Dynamic Anatomical Serpentine Body & Dorsal Fin Membrane
    const bPos = bodyGeo.attributes.position as THREE.BufferAttribute;
    const bNorm = bodyGeo.attributes.normal as THREE.BufferAttribute;
    const fPos = finGeo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i <= DRAGON_SEGMENTS; i++) {
      const u = i / DRAGON_SEGMENTS;
      const center = spinePts[i];
      const upVec = spineNormals[i];
      const rightVec = spineBinormals[i];
      const baseR = dragonBodyRadius(u);

      const finH = baseR * (0.95 + 0.55 * Math.sin(u * Math.PI)) * (1.0 - smoothstep(0.88, 0.99, u));
      fPos.setXYZ(i * 2, center.x + upVec.x * (baseR * 0.92), center.y + upVec.y * (baseR * 0.92), center.z + upVec.z * (baseR * 0.92));
      fPos.setXYZ(
        i * 2 + 1,
        center.x + upVec.x * (baseR * 0.92 + finH),
        center.y + upVec.y * (baseR * 0.92 + finH),
        center.z + upVec.z * (baseR * 0.92 + finH)
      );

      for (let j = 0; j <= RADIAL_SEGMENTS; j++) {
        const theta = (j / RADIAL_SEGMENTS) * Math.PI * 2;
        const c = Math.cos(theta);
        const s = Math.sin(theta);

        const dorsalKeel = c > 0 ? 1.0 + Math.pow(c, 5.0) * 0.14 : 1.0;
        const bellyFlatten = c < 0 ? 1.0 - Math.pow(-c, 2.5) * 0.14 : 1.0;
        const rY = baseR * 1.08 * dorsalKeel * bellyFlatten;
        const rX = baseR * 0.94;

        const ox = upVec.x * (c * rY) + rightVec.x * (s * rX);
        const oy = upVec.y * (c * rY) + rightVec.y * (s * rX);
        const oz = upVec.z * (c * rY) + rightVec.z * (s * rX);

        const nx = upVec.x * c + rightVec.x * s;
        const ny = upVec.y * c + rightVec.y * s;
        const nz = upVec.z * c + rightVec.z * s;

        const idx = i * (RADIAL_SEGMENTS + 1) + j;
        bPos.setXYZ(idx, center.x + ox, center.y + oy, center.z + oz);
        bNorm.setXYZ(idx, nx, ny, nz);
      }
    }
    bPos.needsUpdate = true;
    bNorm.needsUpdate = true;
    fPos.needsUpdate = true;

    // Align 56 Curved Imperial-Gold Dorsal Spine Blades along the spine
    const basisMat = new THREE.Matrix4();
    for (let k = 0; k < DORSAL_SPINE_COUNT; k++) {
      const frac = 0.03 + (k / (DORSAL_SPINE_COUNT - 1)) * 0.9;
      const segIdx = Math.min(DRAGON_SEGMENTS - 1, Math.round(frac * DRAGON_SEGMENTS));
      const p = spinePts[segIdx];
      const up = spineNormals[segIdx];
      const right = spineBinormals[segIdx];
      const tang = spineTangents[segIdx];
      const r = dragonBodyRadius(frac);

      tmpPos.copy(p).addScaledVector(up, r * 0.96);
      basisMat.makeBasis(right, up, tang);
      tmpQuat.setFromRotationMatrix(basisMat);

      const sizeFactor = (0.72 + 0.58 * Math.sin(frac * Math.PI * 1.05)) * (r / 0.56);
      tmpScale.set(sizeFactor, sizeFactor * (0.95 + 0.14 * Math.sin(k * 1.2 + time * 2.5)), sizeFactor);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      spineInst.setMatrixAt(k, tmpMat);
    }
    spineInst.instanceMatrix.needsUpdate = true;

    // Position & Orient Sculpted Noble Dragon Head cleanly at Spine Head (i=0)
    headPosition.copy(spinePts[0]);
    const neckForward = tmpVecA.copy(spineTangents[0]).negate().normalize();
    // Regal 3/4 profile gaze framing snout, luminous eye, fangs & branching golden antlers dramatically!
    const gazeBias = tmpVecB.set(-0.46, -0.1, 0.72).normalize();
    if (!descentActive || (descentProgress > 0.44 && descentProgress < 0.97)) {
      const gazeMix = descentActive ? smoothstep(0.44, 0.6, descentProgress) * 0.5 : 0.48;
      neckForward.lerp(gazeBias, gazeMix).normalize();
    }
    const headRight = tmpVecB.crossVectors(worldUp, neckForward).normalize();
    const headUp = tmpPos.crossVectors(neckForward, headRight).normalize();

    basisMat.makeBasis(headRight, headUp, neckForward);
    headGroup.position.copy(headPosition);
    headGroup.quaternion.setFromRotationMatrix(basisMat);

    lowerJawPivot.rotation.x = 0.24 + Math.sin(time * 1.8) * 0.04 + auraBoost * 0.14;
    for (const w of whiskerGeos) {
      updateWhiskerGeometry(w.geo, w.side, w.isMain, time, auraBoost);
    }

    // Attach & Animate 4 Articulated 5-Clawed Limbs cleanly at Chest (u=0.19) and Haunches (u=0.56)
    const placeLimb = (
      limb: { root: THREE.Group; lowerPivot: THREE.Group },
      uFrac: number,
      side: number,
      phase: number
    ) => {
      const idx = Math.round(uFrac * DRAGON_SEGMENTS);
      const p = spinePts[idx];
      const up = spineNormals[idx];
      const right = spineBinormals[idx];
      const tang = spineTangents[idx];
      const r = dragonBodyRadius(uFrac);

      limb.root.position
        .copy(p)
        .addScaledVector(right, side * r * 0.74)
        .addScaledVector(up, -r * 0.34);

      const fwd = tmpVecA.copy(tang).negate();
      const lRight = tmpVecB.crossVectors(up, fwd).normalize();
      basisMat.makeBasis(lRight, up, fwd);
      limb.root.quaternion.setFromRotationMatrix(basisMat);

      const tread = Math.sin(time * (1.8 + auraBoost * 0.9) + phase);
      limb.root.rotateX(tread * 0.22);
      limb.lowerPivot.rotation.x = 0.18 + Math.cos(time * (1.8 + auraBoost * 0.9) + phase) * 0.24;
    };

    placeLimb(foreLeft, 0.19, -1, 0.0);
    placeLimb(foreRight, 0.19, 1, Math.PI * 0.85);
    placeLimb(hindLeft, 0.56, -1, Math.PI * 0.45);
    placeLimb(hindRight, 0.56, 1, Math.PI * 1.35);

    // Attach Sweeping Flame-Tufted Tail at Spine Tip
    const tailEnd = spinePts[DRAGON_SEGMENTS];
    const tailTang = spineTangents[DRAGON_SEGMENTS];
    const tailUp = spineNormals[DRAGON_SEGMENTS];
    const tailRight = spineBinormals[DRAGON_SEGMENTS];
    basisMat.makeBasis(tailRight, tailUp, tailTang);
    tailGroup.position.copy(tailEnd);
    tailGroup.quaternion.setFromRotationMatrix(basisMat);

    // Update Flowing Celestial Cloud-Scroll Silk Ribbons (祥云雾带)
    const updateRibbon = (rGeo: THREE.BufferGeometry, phaseOffset: number, radiusMult: number, width: number) => {
      const rPos = rGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= RIBBON_SEGMENTS; i++) {
        const frac = i / RIBBON_SEGMENTS;
        const uSpine = 0.06 + frac * 0.82;
        const segFloat = uSpine * DRAGON_SEGMENTS;
        const idx0 = Math.min(DRAGON_SEGMENTS - 1, Math.floor(segFloat));
        const idx1 = Math.min(DRAGON_SEGMENTS, idx0 + 1);
        const f = segFloat - idx0;

        tmpPos.lerpVectors(spinePts[idx0], spinePts[idx1], f);
        const up = spineNormals[idx0];
        const right = spineBinormals[idx0];

        const coilAngle = frac * Math.PI * 5.2 - time * (1.4 + auraBoost * 0.8) + phaseOffset;
        const coilR = dragonBodyRadius(uSpine) * radiusMult + 0.52 + Math.sin(frac * 9.0 + time) * 0.22;
        const cx = tmpPos.x + (right.x * Math.cos(coilAngle) + up.x * Math.sin(coilAngle)) * coilR;
        const cy = tmpPos.y + (right.y * Math.cos(coilAngle) + up.y * Math.sin(coilAngle)) * coilR;
        const cz = tmpPos.z + (right.z * Math.cos(coilAngle) + up.z * Math.sin(coilAngle)) * coilR;

        const hw = width * Math.sin(frac * Math.PI) * 0.5;
        const wx = (up.x * Math.cos(coilAngle) - right.x * Math.sin(coilAngle)) * hw;
        const wy = (up.y * Math.cos(coilAngle) - right.y * Math.sin(coilAngle)) * hw;
        const wz = (up.z * Math.cos(coilAngle) - right.z * Math.sin(coilAngle)) * hw;

        rPos.setXYZ(i * 2, cx - wx, cy - wy, cz - wz);
        rPos.setXYZ(i * 2 + 1, cx + wx, cy + wy, cz + wz);
      }
      rPos.needsUpdate = true;
    };

    updateRibbon(ribbonGeoA, 0.0, 1.45, 0.68);
    updateRibbon(ribbonGeoB, Math.PI, 1.75, 0.56);

    // Update Body-Hugging Trailing Mist Puffs
    for (const tp of trailPuffs) {
      const idx = Math.min(DRAGON_SEGMENTS, Math.round(tp.uAnchor * DRAGON_SEGMENTS));
      const p = spinePts[idx];
      tp.sprite.position.set(
        p.x + tp.offset.x + Math.sin(time * 0.7 + tp.phase) * 0.9,
        p.y + tp.offset.y + Math.cos(time * 0.6 + tp.phase) * 0.45,
        p.z + tp.offset.z + Math.cos(time * 0.5 + tp.phase) * 0.8
      );
    }
    trailMistMat.opacity = 0.28 + auraBoost * 0.24;

    // Update Delicate Organic Curling Nostril Mist Wisps (wispy translucent breath, NEVER blocking snout or eaves!)
    headGroup.updateMatrixWorld(true);
    for (const bs of breathSprites) {
      const anchor = nostrilWorldAnchors[bs.nostrilIdx];
      anchor.getWorldPosition(tmpWorld);
      const age = (time * (0.52 + auraBoost * 0.45) + bs.phase) % 1.0;
      const spread = age * (0.95 + auraBoost * 0.7);
      bs.sprite.position.set(
        tmpWorld.x + neckForward.x * age * 1.15 + Math.sin(time * 1.8 + bs.driftSeed + age * 4.5) * spread * 0.5,
        tmpWorld.y + neckForward.y * age * 0.5 + age * 0.75 + Math.cos(bs.driftSeed + age * 3.0) * 0.16,
        tmpWorld.z + neckForward.z * age * 1.15 + Math.cos(time * 1.5 + bs.driftSeed) * spread * 0.5
      );
      const sz = (0.18 + age * 0.68) * (1.0 + auraBoost * 0.45);
      bs.sprite.scale.set(sz, sz * 0.85, 1);
    }
    breathMistMat.opacity = 0.1 + auraBoost * 0.18;

    // Shimmering aura motes orbiting along serpentine coils
    const mPos = moteGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < moteCount; i++) {
      const u = (i / moteCount) * 0.82;
      const idx = Math.round(u * DRAGON_SEGMENTS);
      const p = spinePts[idx];
      const ang = time * 1.1 + i * 1.7;
      const rad = 1.15 + (i % 5) * 0.34 + auraBoost * 0.45;
      mPos.setXYZ(
        i,
        p.x + Math.cos(ang) * rad,
        p.y + Math.sin(ang * 1.3 + i) * 0.88,
        p.z + Math.sin(ang) * rad
      );
    }
    mPos.needsUpdate = true;
    moteMat.opacity = 0.46 + auraBoost * 0.42;

    // 3 Concentric Expanding Luminous Mist Shock-Rings across Niangquan Spring Pool during Space descent!
    shockRingMat.uniforms.uTime.value = time;
    shockRingMat.uniforms.uOpacity.value = auraBoost * 0.65;
    shockRings.forEach((ring, idx) => {
      ring.visible = auraBoost > 0.02;
      if (ring.visible) {
        const cycle = (time * 0.5 + idx * 0.333) % 1.0;
        const radius = 5.0 + cycle * 20.5;
        ring.scale.set(radius * 2, radius * 2, 1);
        ring.position.set(
          SITES.pavilion.x * 0.25 + headPosition.x * 0.75,
          1.55 + idx * 0.65 + cycle * 1.1,
          SITES.pavilion.z * 0.25 + headPosition.z * 0.75
        );
      }
    });

    // Update shader aura uniforms & calibrated soft aura light (offset softly toward chest/pool so head stays sculpted!)
    scaleUniforms.uTime.value = time;
    scaleUniforms.uAuraBoost.value = auraBoost;
    finMembraneMat.uniforms.uTime.value = time;
    finMembraneMat.uniforms.uAuraBoost.value = auraBoost;
    ribbonMat.uniforms.uTime.value = time;
    ribbonMat.uniforms.uAuraBoost.value = auraBoost;

    goldMat.emissiveIntensity = 0.08 + auraBoost * 0.28 + currentMoonFactor * 0.14;
    eyeGlowMat.emissiveIntensity = 1.65 + baseDragonEmissive * 0.45 + auraBoost * 0.85;
    dragonLight.position.copy(spinePts[12]).add(new THREE.Vector3(0, -1.2, 1.5));
    dragonLight.intensity = 2.6 + currentMoonFactor * 3.8 + auraBoost * 7.5;

    return { headPos: headPosition, auraBoost };
  };

  update(0, false, 0);

  return {
    group,
    segments: DRAGON_SEGMENTS,
    headPosition,
    dragonLight,
    updateMood,
    update,
  };
}
