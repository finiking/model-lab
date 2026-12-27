import * as THREE from 'three';
import {
  createConcreteTexture,
  createGraniteTextures,
  createPlinthBrassTexture,
  createSloganPlaqueTexture,
} from '../textures';

export interface TerrainAndPlinthResult {
  plinthAndLowerCliff: THREE.Group; // attaches to Tier -1
  summitTerrainGroup: THREE.Group;  // attaches to Tier 0
  getSummitHeight: (x: number, z: number) => number;
}

/** Deterministic organic mountain elevation function for Greater Khingan Radar Peak */
export function evaluateSummitHeight(x: number, z: number): number {
  // Normalized distance from peak center
  const nx = x / 8.0;
  const nz = (z + 0.6) / 6.2;
  const r2 = nx * nx + nz * nz;

  // Base dome & craggy back ridge (higher behind radar at Z < -2)
  let h = 0.52 + Math.max(0, 1.0 - r2 * 0.65) * 0.48;
  h += Math.max(0, (-z - 1.2) * 0.34) * Math.exp(-Math.pow((x + 1.5) * 0.14, 2));
  h += Math.max(0, (-z - 1.5) * 0.28) * Math.exp(-Math.pow((x - 4.8) * 0.19, 2));

  // Stratified rocky ridges & wind-sculpted drifts
  h += Math.sin(x * 0.75 + z * 0.42) * 0.14;
  h += Math.cos(x * 1.45 - z * 1.15) * 0.07;
  h += Math.sin(x * 2.6 + z * 2.1) * 0.03;

  // Flatten concrete radar terrace around (0.6, -0.6) radius ~3.3
  const dRadar = Math.hypot(x - 0.6, z + 0.6);
  const radarBlend = THREE.MathUtils.smoothstep(dRadar, 2.2, 4.1);
  h = THREE.MathUtils.lerp(0.54, h, radarBlend);

  // Flatten snow-cleared concrete jeep ramp & apron on front-left (-4.1, +1.5)
  const dRamp = Math.hypot((x + 4.1) / 2.2, (z - 1.5) / 1.7);
  const rampBlend = THREE.MathUtils.smoothstep(dRamp, 0.72, 1.35);
  h = THREE.MathUtils.lerp(0.35, h, rampBlend);

  // Taper cleanly down near front cutaway edge (z -> +3.55) so geological slice is crisp
  const frontLip = THREE.MathUtils.smoothstep(z, 2.8, 3.65);
  h = THREE.MathUtils.lerp(h, 0.14, frontLip * 0.85);

  // Outer perimeter cliff drop-off to align neatly with plinth edges
  const edgeX = THREE.MathUtils.smoothstep(Math.abs(x), 6.9, 8.05);
  const edgeBack = THREE.MathUtils.smoothstep(-z, 4.8, 6.25);
  const edgeDrop = Math.max(edgeX, edgeBack);
  h = THREE.MathUtils.lerp(h, -0.25, edgeDrop);

  return h;
}

export function buildPlinthAndMountain(): TerrainAndPlinthResult {
  const plinthAndLowerCliff = new THREE.Group();
  plinthAndLowerCliff.name = 'PlinthAndLowerCliff';

  const summitTerrainGroup = new THREE.Group();
  summitTerrainGroup.name = 'SummitTerrainGroup';

  const granite = createGraniteTextures();
  const concreteTex = createConcreteTexture();
  const brassTex = createPlinthBrassTexture();
  const sloganTex = createSloganPlaqueTexture();

  // ── 1. MUSEUM EXHIBITION PLINTH (Tier -1 base: Y = -5.45 to -4.55) ──
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: '#171c24',
    metalness: 0.42,
    roughness: 0.56,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#a8874e',
    metalness: 0.72,
    roughness: 0.36,
  });

  // Lower stepped base
  const plinthFoot = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.36, 12.6), gunmetalMat);
  plinthFoot.position.set(0, -5.27, -0.7);
  plinthFoot.receiveShadow = true;
  plinthAndLowerCliff.add(plinthFoot);

  // Upper beveled deck
  const plinthDeck = new THREE.Mesh(new THREE.BoxGeometry(17.1, 0.56, 11.9), gunmetalMat);
  plinthDeck.position.set(0, -4.83, -0.7);
  plinthDeck.receiveShadow = true;
  plinthDeck.castShadow = true;
  plinthAndLowerCliff.add(plinthDeck);

  // Brushed brass horizontal trim channel around plinth perimeter
  const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(17.24, 0.08, 12.04), brassMat);
  brassTrim.position.set(0, -4.64, -0.7);
  plinthAndLowerCliff.add(brassTrim);

  // Corner brass calibration bolts
  const boltGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.14, 16);
  for (const bx of [-8.25, 8.25]) {
    for (const bz of [-6.35, 4.95]) {
      const bolt = new THREE.Mesh(boltGeo, brassMat);
      bolt.position.set(bx, -4.54, bz);
      plinthAndLowerCliff.add(bolt);
    }
  }

  // Front museum brass nameplate (angled subtly up for crisp legibility)
  const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.64, 0.08), brassMat);
  plaqueBack.position.set(0, -4.96, 5.3);
  plaqueBack.rotation.x = -0.18;
  plinthAndLowerCliff.add(plaqueBack);

  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(6.24, 0.56),
    new THREE.MeshStandardMaterial({
      map: brassTex,
      metalness: 0.62,
      roughness: 0.36,
    })
  );
  plaqueFace.position.set(0, -4.955, 5.346);
  plaqueFace.rotation.x = -0.18;
  plinthAndLowerCliff.add(plaqueFace);

  // ── 2. STRATIFIED GRANITE LOWER BEDROCK SHELL (Tier -1, wrapping back & flanks of bunker) ──
  const graniteMat = new THREE.MeshStandardMaterial({
    map: granite.map,
    bumpMap: granite.bumpMap,
    bumpScale: 0.22,
    color: '#6b7480',
    roughness: 0.88,
    metalness: 0.06,
  });

  // Sculpted back cliff rock mass (Z = -6.2 to -2.4)
  const backRockGeo = new THREE.BoxGeometry(16.1, 4.25, 3.85, 28, 12, 8);
  const bPos = backRockGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    // Keep front interior wall (vz > 1.8) and bottom (vy < -2.0) crisp and flat
    if (vz < 1.7 && vy > -2.05 && vy < 2.05) {
      const strata = Math.sin(vy * 3.8 + vx * 0.45) * 0.24 + Math.cos(vx * 1.15 + vz * 0.9) * 0.18;
      if (vz < -1.6) bPos.setZ(i, vz + strata);
      if (Math.abs(vx) > 7.6) bPos.setX(i, vx + Math.sign(vx) * strata * 0.8);
    }
  }
  backRockGeo.computeVertexNormals();
  const backRock = new THREE.Mesh(backRockGeo, graniteMat);
  backRock.position.set(0, -2.42, -4.32);
  backRock.castShadow = true;
  backRock.receiveShadow = true;
  plinthAndLowerCliff.add(backRock);

  // Left & right granite cutaway side walls flanking the bunker chambers
  for (const side of [-1, 1]) {
    const sideGeo = new THREE.BoxGeometry(1.15, 4.25, 6.05, 6, 12, 16);
    const sp = sideGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const vx = sp.getX(i);
      const vy = sp.getY(i);
      const vz = sp.getZ(i);
      // Displace outer cliff face only; keep inner bunker wall and front slice clean!
      const isOuter = side < 0 ? vx < -0.45 : vx > 0.45;
      if (isOuter && vz < 2.85 && vy > -2.05 && vy < 2.05) {
        const strata = Math.sin(vy * 3.5 + vz * 0.7) * 0.22 + Math.cos(vz * 1.4) * 0.14;
        sp.setX(i, vx + side * strata);
      }
    }
    sideGeo.computeVertexNormals();
    const sideWall = new THREE.Mesh(sideGeo, graniteMat);
    sideWall.position.set(side * 7.46, -2.42, 0.56);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    plinthAndLowerCliff.add(sideWall);
  }

  // Geological granite header beam along top front slice of bunker (clean architectural cross-section)
  const sliceLintMat = new THREE.MeshStandardMaterial({
    map: granite.map,
    bumpMap: granite.bumpMap,
    bumpScale: 0.12,
    color: '#4e5662',
    roughness: 0.82,
    metalness: 0.08,
  });
  const topLintel = new THREE.Mesh(new THREE.BoxGeometry(16.06, 0.34, 0.55), sliceLintMat);
  topLintel.position.set(0, -0.42, 3.35);
  plinthAndLowerCliff.add(topLintel);

  const bottomSill = new THREE.Mesh(new THREE.BoxGeometry(16.06, 0.22, 0.58), sliceLintMat);
  bottomSill.position.set(0, -4.44, 3.38);
  plinthAndLowerCliff.add(bottomSill);

  // ── 3. TIER 0 SNOW-BLANKETED GREATER KHINGAN SUMMIT TERRAIN ──
  const segX = 88;
  const segZ = 68;
  const spanX = 16.1;
  const spanZ = 9.95; // Z from -6.28 to +3.67
  const centerZ = -1.30;

  const terrainGeo = new THREE.PlaneGeometry(spanX, spanZ, segX, segZ);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i) + centerZ;
    const y = evaluateSummitHeight(x, z);
    posAttr.setXYZ(i, x, y, z);
  }
  terrainGeo.computeVertexNormals();

  // Blend snow white-blue on gentle upper slopes with dark granite on steep faces & concrete pads
  const normAttr = terrainGeo.attributes.normal;
  const cSnow = new THREE.Color('#b6c8dc'); // Bloom-safe moonlit icy snow!
  const cSnowShadow = new THREE.Color('#7f97b2');
  const cRock = new THREE.Color('#3c444f');
  const cConcrete = new THREE.Color('#5a626b');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ny = normAttr.getY(i);

    const snowFactor = THREE.MathUtils.smoothstep(ny, 0.62, 0.88);
    const driftTint = 0.5 + 0.5 * Math.sin(x * 0.9 + z * 0.7);
    tmpCol.copy(cRock).lerp(cSnowShadow, snowFactor * 0.6);
    tmpCol.lerp(cSnow, snowFactor * (0.68 + driftTint * 0.32));

    // Concrete cleared zones around radar pad & jeep ramp
    const dRadar = Math.hypot(x - 0.6, z + 0.6);
    const radarPad = 1.0 - THREE.MathUtils.smoothstep(dRadar, 2.5, 3.2);
    const dRamp = Math.hypot((x + 4.1) / 1.9, (z - 1.5) / 1.45);
    const rampPad = 1.0 - THREE.MathUtils.smoothstep(dRamp, 0.8, 1.15);
    const padMask = Math.max(radarPad, rampPad * 0.85);
    tmpCol.lerp(cConcrete, padMask * 0.78);

    // Slight darkening near cutaway rock edge
    const edgeDark = THREE.MathUtils.smoothstep(z, 3.1, 3.65);
    tmpCol.lerp(cRock, edgeDark * 0.65);

    // Subtle elevation snow brightening (strictly capped below bloom threshold)
    const elevBoost = THREE.MathUtils.clamp((y - 0.3) * 0.08, 0, 0.08);
    colors[i * 3] = Math.min(0.84, tmpCol.r + elevBoost);
    colors[i * 3 + 1] = Math.min(0.88, tmpCol.g + elevBoost);
    colors[i * 3 + 2] = Math.min(0.93, tmpCol.b + elevBoost);
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: granite.bumpMap,
    bumpScale: 0.06,
    roughness: 0.76,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  summitTerrainGroup.add(terrainMesh);

  // Skirt collar under Tier 0 terrain so during Explode view the mountain summit cap looks like a solid carved geological slab!
  const slabThickness = 0.58;
  const skirtMat = new THREE.MeshStandardMaterial({
    map: granite.map,
    bumpMap: granite.bumpMap,
    bumpScale: 0.16,
    color: '#4a535f',
    roughness: 0.88,
    metalness: 0.06,
  });
  const slabBox = new THREE.Mesh(new THREE.BoxGeometry(16.04, slabThickness, 9.88), skirtMat);
  slabBox.position.set(0, -0.32, -1.30);
  slabBox.receiveShadow = true;
  slabBox.castShadow = true;
  summitTerrainGroup.add(slabBox);

  // Rugged exposed granite boulders & rocky outcrops along summit ridges
  const boulderGeo = new THREE.DodecahedronGeometry(0.65, 1);
  const bP = boulderGeo.attributes.position;
  for (let i = 0; i < bP.count; i++) {
    const vx = bP.getX(i);
    const vy = bP.getY(i);
    const vz = bP.getZ(i);
    const n = 0.84 + 0.24 * Math.sin(vx * 4.2 + vy * 3.1 + vz * 2.7);
    bP.setXYZ(i, vx * n * 1.25, vy * n * 0.72, vz * n * 1.1);
  }
  boulderGeo.computeVertexNormals();

  const boulderSpots: [number, number, number, number][] = [
    [-6.6, -0.8, 1.15, 0.5],
    [-5.8, -4.4, 1.35, 1.4],
    [-2.5, -4.8, 1.5, 2.1],
    [3.8, -4.6, 1.4, 0.9],
    [6.4, -2.5, 1.25, 1.9],
    [6.6, 1.4, 1.1, 0.3],
    [-6.8, 2.2, 0.95, 2.6],
    [4.4, 2.5, 0.9, 1.1],
  ];
  for (const [bx, bz, sc, rot] of boulderSpots) {
    const by = evaluateSummitHeight(bx, bz) - 0.12;
    const rock = new THREE.Mesh(boulderGeo, graniteMat);
    rock.position.set(bx, by, bz);
    rock.scale.setScalar(sc);
    rock.rotation.set(0.15, rot, -0.1);
    rock.castShadow = true;
    rock.receiveShadow = true;
    summitTerrainGroup.add(rock);
  }

  // ── 4. SNOW-CLEARED CONCRETE APRON & ACCESS RAMP ──
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    color: '#737c85',
    roughness: 0.84,
    metalness: 0.08,
  });
  const radarApron = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.25, 0.24, 32), concreteMat);
  radarApron.position.set(0.6, 0.56, -0.6);
  radarApron.receiveShadow = true;
  summitTerrainGroup.add(radarApron);

  // Concrete access road & jeep parking pad
  const rampPadMesh = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.16, 3.0), concreteMat);
  rampPadMesh.position.set(-4.15, 0.36, 1.48);
  rampPadMesh.rotation.y = 0.22;
  rampPadMesh.receiveShadow = true;
  summitTerrainGroup.add(rampPadMesh);

  // Connector concrete walkway from jeep pad to radar pedestal
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.14, 1.15), concreteMat);
  walkway.position.set(-2.1, 0.45, 0.55);
  walkway.rotation.set(0, 0.42, 0.08);
  walkway.receiveShadow = true;
  summitTerrainGroup.add(walkway);

  // Red-white hazard curb markers along jeep ramp edge
  const curbRed = new THREE.MeshStandardMaterial({ color: '#a83329', roughness: 0.65 });
  const curbWhite = new THREE.MeshStandardMaterial({ color: '#b4bcc4', roughness: 0.65 });
  for (let i = 0; i < 6; i++) {
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.14, 0.12),
      i % 2 === 0 ? curbRed : curbWhite
    );
    curb.position.set(-5.65 + i * 0.58, 0.47, 2.82 - i * 0.12);
    curb.rotation.y = 0.22;
    summitTerrainGroup.add(curb);
  }

  // ── 5. FADED 1970s RED SLOGAN PLAQUE ("探索宇宙奥秘") ──
  const sloganGroup = new THREE.Group();
  const sx = -2.35;
  const sz = 2.62;
  const sy = evaluateSummitHeight(sx, sz);
  sloganGroup.position.set(sx, sy, sz);
  sloganGroup.rotation.y = 0.26;

  const postMat = new THREE.MeshStandardMaterial({
    color: '#464e56',
    metalness: 0.6,
    roughness: 0.5,
  });
  for (const px of [-0.72, 0.72]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.12, 10), postMat);
    post.position.set(px, 0.52, 0);
    post.castShadow = true;
    sloganGroup.add(post);
  }
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.58, 0.08), postMat);
  boardFrame.position.set(0, 0.86, 0);
  boardFrame.castShadow = true;
  sloganGroup.add(boardFrame);

  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.78, 0.52),
    new THREE.MeshStandardMaterial({
      map: sloganTex,
      roughness: 0.68,
      metalness: 0.08,
    })
  );
  boardFace.position.set(0, 0.86, 0.044);
  sloganGroup.add(boardFace);
  summitTerrainGroup.add(sloganGroup);

  // ── 6. PERIMETER BARBED-WIRE GUARD POSTS ──
  const fencePts: [number, number][] = [
    [-7.4, 2.8], [-7.4, 0.6], [-7.3, -1.8], [-7.1, -4.4],
    [7.2, -4.2], [7.3, -1.6], [7.3, 0.9], [7.2, 2.8],
  ];
  const wireMat = new THREE.LineBasicMaterial({ color: '#708090', transparent: true, opacity: 0.65 });
  const beaconRedMat = new THREE.MeshStandardMaterial({
    color: '#ff3b2f',
    emissive: '#ff2b1c',
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });

  for (let i = 0; i < fencePts.length; i++) {
    const [fx, fz] = fencePts[i];
    const fy = evaluateSummitHeight(fx, fz);

    // Concrete post + angled barbed-wire outrigger arm
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.92, 8), postMat);
    post.position.set(fx, fy + 0.42, fz);
    post.castShadow = true;
    summitTerrainGroup.add(post);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 6), postMat);
    arm.position.set(fx + Math.sign(fx) * 0.08, fy + 0.94, fz);
    arm.rotation.z = -Math.sign(fx) * 0.55;
    summitTerrainGroup.add(arm);

    if (i === 0 || i === 3 || i === 4 || i === 7) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), beaconRedMat);
      lamp.position.set(fx, fy + 0.96, fz);
      summitTerrainGroup.add(lamp);
    }

    // Connect wire strands within each side (0-3 left, 4-7 right)
    if (i !== 3 && i !== 7) {
      const [nx, nz] = fencePts[i + 1];
      const ny = evaluateSummitHeight(nx, nz);
      for (const hOff of [0.35, 0.62, 0.86]) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(fx, fy + hOff, fz),
          new THREE.Vector3((fx + nx) * 0.5, (fy + ny) * 0.5 + hOff - 0.07, (fz + nz) * 0.5),
          new THREE.Vector3(nx, ny + hOff, nz),
        ]);
        summitTerrainGroup.add(new THREE.Line(lineGeo, wireMat));
      }
    }
  }

  return {
    plinthAndLowerCliff,
    summitTerrainGroup,
    getSummitHeight: evaluateSummitHeight,
  };
}
