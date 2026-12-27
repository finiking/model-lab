import * as THREE from 'three';
import type { MaterialTextureSet } from '../textures';
import {
  createFestivalFireworkMaterial,
  createPlasmaCoreMaterial,
  createPlasmaHaloMaterial,
  createPlasmaShockMaterial,
  createPlasmaSparkMaterial,
  createSnowParticlesMaterial,
} from '../shaders';

export interface SurfaceBuildResult {
  plinthGroup: THREE.Group;
  tierSurface: THREE.Group;
  plasmaCoreMat: THREE.ShaderMaterial;
  plasmaShockMat: THREE.ShaderMaterial;
  plasmaHaloMat: THREE.ShaderMaterial;
  plasmaSparkMat: THREE.ShaderMaterial;
  festivalFireworkMat: THREE.ShaderMaterial;
  snowMat: THREE.ShaderMaterial;
  beaconMats: THREE.MeshStandardMaterial[];
  radiatorGlowMat: THREE.MeshStandardMaterial;
  plinthTrimMat: THREE.MeshStandardMaterial;
  nozzleSpinner: THREE.Group;
  radarDish: THREE.Group;
  updateSurface: (time: number, dt: number, ignitionLevel: number, festivalMix: number, dayMix: number) => number;
}

interface HaulTruck {
  group: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  wheels: THREE.Mesh[];
  phaseOffset: number;
}

function surfaceHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // Keep central engine foundation pad flat at y = 0 (world 2.4)
  if (r < 7.8) return 0;

  // Keep right-flank elevator zone relatively flat
  const dElev = Math.hypot(x - 9.8, z - 2.2);
  if (dElev < 2.3) return 0.12;

  // Keep haul road corridor smoothly graded
  const roadDist = Math.abs(z - (9.8 - (x + 11.5) * 0.28));
  const onRoadZone = x < 1.2 && x > -12.0 && z > 5.2 && z < 11.2;
  const roadFlatten = onRoadZone ? THREE.MathUtils.smoothstep(roadDist, 0.9, 2.8) : 1.0;

  // Sculpted arctic snowdrifts & jagged glacier ridges along back-left / back-right perimeter
  const edgeBoost = THREE.MathUtils.smoothstep(r, 8.2, 13.8);
  const backRidge = (z < -4.0 ? THREE.MathUtils.smoothstep(-z, 4.0, 12.2) * 1.45 : 0) +
    (x < -6.5 && z < 3.0 ? THREE.MathUtils.smoothstep(-x, 6.5, 12.2) * 1.05 : 0);

  const wave1 = Math.sin(x * 0.38 + z * 0.24) * 0.42 + Math.cos(x * 0.21 - z * 0.46) * 0.35;
  const ridge = Math.abs(Math.sin(x * 0.62 - z * 0.51)) * 0.48;
  const h = (0.18 + Math.max(0, wave1 + ridge) * edgeBoost + backRidge) * roadFlatten;

  // Gently taper to clean cutaway cliff rim at +/-12.2 so terrain never spills past block boundary
  const borderDist = 12.4 - Math.max(Math.abs(x), Math.abs(z));
  const rimClamp = THREE.MathUtils.smoothstep(borderDist, 0.0, 0.65);
  return Math.max(0.05, h * (0.4 + 0.6 * rimClamp));
}

export function buildPlinthAndSurface(textures: MaterialTextureSet): SurfaceBuildResult {
  // =========================================================================
  // 1. DARK TITANIUM & BRUSHED STEEL MUSEUM EXHIBITION PLINTH
  // =========================================================================
  const plinthGroup = new THREE.Group();
  plinthGroup.name = 'MuseumPlinth';

  const darkTitanium = new THREE.MeshStandardMaterial({
    color: '#171d26',
    metalness: 0.72,
    roughness: 0.36,
  });
  const brushedSteel = new THREE.MeshStandardMaterial({
    color: '#344150',
    metalness: 0.82,
    roughness: 0.28,
  });
  const plinthTrimMat = new THREE.MeshStandardMaterial({
    color: '#46c6f5',
    emissive: new THREE.Color('#2caee8'),
    emissiveIntensity: 0.85,
    metalness: 0.2,
    roughness: 0.25,
  });

  // Lower exhibition step
  const lowerStep = new THREE.Mesh(new THREE.BoxGeometry(28.6, 0.95, 28.6), darkTitanium);
  lowerStep.position.y = -11.35;
  lowerStep.receiveShadow = true;
  plinthGroup.add(lowerStep);

  // Mid chamfered plinth deck
  const midDeck = new THREE.Mesh(new THREE.BoxGeometry(27.0, 0.68, 27.0), brushedSteel);
  midDeck.position.y = -10.54;
  midDeck.receiveShadow = true;
  plinthGroup.add(midDeck);

  // Recessed glowing UEG optical accent strip around plinth perimeter
  const trimStrip = new THREE.Mesh(new THREE.BoxGeometry(27.14, 0.09, 27.14), plinthTrimMat);
  trimStrip.position.y = -10.52;
  plinthGroup.add(trimStrip);

  // Upper diorama cradle tray
  const topTray = new THREE.Mesh(new THREE.BoxGeometry(25.7, 0.58, 25.7), darkTitanium);
  topTray.position.y = -9.91;
  topTray.receiveShadow = true;
  plinthGroup.add(topTray);

  // 4 Machined titanium corner clamps
  const clampGeo = new THREE.BoxGeometry(1.4, 0.95, 1.4);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const clamp = new THREE.Mesh(clampGeo, brushedSteel);
      clamp.position.set(sx * 12.8, -10.15, sz * 12.8);
      plinthGroup.add(clamp);
    }
  }

  // Front (+Z) and Right (+X) Museum Brass-Titanium Nameplates
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: textures.plaqueMap,
    metalness: 0.45,
    roughness: 0.35,
  });
  const plaqueGeo = new THREE.PlaneGeometry(8.6, 1.85);

  const frontPlaqueMount = new THREE.Mesh(new THREE.BoxGeometry(9.0, 2.0, 0.28), darkTitanium);
  frontPlaqueMount.position.set(0, -10.82, 14.22);
  frontPlaqueMount.rotation.x = -0.26;
  plinthGroup.add(frontPlaqueMount);

  const frontPlaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  frontPlaque.position.set(0, 0, 0.15);
  frontPlaqueMount.add(frontPlaque);

  const rightPlaqueMount = new THREE.Mesh(new THREE.BoxGeometry(9.0, 2.0, 0.28), darkTitanium);
  rightPlaqueMount.position.set(14.22, -10.82, 0);
  rightPlaqueMount.rotation.y = Math.PI / 2;
  rightPlaqueMount.rotation.x = -0.26;
  plinthGroup.add(rightPlaqueMount);

  const rightPlaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  rightPlaque.position.set(0, 0, 0.15);
  rightPlaqueMount.add(rightPlaque);

  // =========================================================================
  // 2. TIER +1: FROZEN ICE-WASTELAND SURFACE & PLANETARY ENGINE
  // =========================================================================
  const tierSurface = new THREE.Group();
  tierSurface.name = 'TierSurface';
  const BASE_Y = 2.4;

  // Machined cutaway sub-plate under Tier +1 (clean solid silhouette during Explode!)
  const surfaceChassis = new THREE.Mesh(
    new THREE.BoxGeometry(24.8, 0.44, 24.8),
    new THREE.MeshStandardMaterial({ color: '#26323f', metalness: 0.65, roughness: 0.45 })
  );
  surfaceChassis.position.y = BASE_Y - 0.18;
  surfaceChassis.receiveShadow = true;
  tierSurface.add(surfaceChassis);

  // Sculpted Frozen Ice-Wasteland Terrain Mesh
  const terrainGeo = new THREE.PlaneGeometry(24.75, 24.75, 76, 76);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = surfaceHeightAt(x, z);
    posAttr.setY(i, y);
  }
  terrainGeo.computeVertexNormals();

  // Calibrated ice-snow material: crisp relief, ZERO daylight bloom whiteout!
  const snowMat = new THREE.MeshStandardMaterial({
    map: textures.snowMap,
    bumpMap: textures.snowBump,
    bumpScale: 0.22,
    color: '#bdd2e4',
    roughness: 0.80,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, snowMat);
  terrainMesh.position.y = BASE_Y;
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  tierSurface.add(terrainMesh);

  // Crisp faceted crystalline arctic glacier crags along back-left / back-right perimeter
  const glacierIceMat = new THREE.MeshStandardMaterial({
    color: '#7da8c8',
    roughness: 0.38,
    metalness: 0.14,
    flatShading: true,
  });
  const glacierRockMat = new THREE.MeshStandardMaterial({
    color: '#3f5062',
    roughness: 0.84,
    metalness: 0.1,
    flatShading: true,
  });
  const cragGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const ridgeCoords: Array<[number, number, number, number, number]> = [
    [-10.4, -10.2, 2.5, 1.8, 0.4],
    [-7.2, -10.9, 2.2, 1.5, -0.3],
    [-11.0, -5.8, 1.9, 1.4, 0.8],
    [9.4, -10.4, 2.2, 1.6, -0.6],
    [10.8, -6.2, 1.6, 1.2, 0.2],
    [-10.8, 1.6, 1.5, 1.0, 0.5],
  ];
  for (const [rx, rz, rw, rh, rot] of ridgeCoords) {
    const crag = new THREE.Group();
    const groundY = BASE_Y + surfaceHeightAt(rx, rz);
    crag.position.set(rx, groundY + rh * 0.22, rz);
    crag.rotation.y = rot;

    const mainChunk = new THREE.Mesh(cragGeo, glacierIceMat);
    mainChunk.scale.set(rw * 0.85, rh * 0.85, rw * 0.68);
    mainChunk.rotation.set(0.22, 0.3, -0.18);
    mainChunk.castShadow = true;
    mainChunk.receiveShadow = true;
    crag.add(mainChunk);

    const subChunk = new THREE.Mesh(cragGeo, glacierRockMat);
    subChunk.scale.set(rw * 0.55, rh * 0.55, rw * 0.62);
    subChunk.position.set(rw * 0.42, -rh * 0.14, rw * 0.25);
    subChunk.rotation.set(-0.15, 0.8, 0.25);
    crag.add(subChunk);

    tierSurface.add(crag);
  }

  // =========================================================================
  // 3. MONUMENTAL BEIJING NO.1 PLANETARY ENGINE (北京一号推进发动机)
  // =========================================================================
  const engineGroup = new THREE.Group();
  engineGroup.position.set(0, BASE_Y, 0);
  tierSurface.add(engineGroup);

  const armorMat = new THREE.MeshStandardMaterial({
    map: textures.armorMap,
    bumpMap: textures.armorBump,
    bumpScale: 0.16,
    color: '#aebfcf',
    metalness: 0.54,
    roughness: 0.44,
  });
  const darkArmorMat = new THREE.MeshStandardMaterial({
    color: '#344150',
    metalness: 0.66,
    roughness: 0.40,
  });
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: '#5f7185',
    metalness: 0.72,
    roughness: 0.34,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    color: '#d9982c',
    metalness: 0.35,
    roughness: 0.52,
  });
  const radiatorGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff9038',
    emissive: new THREE.Color('#ff7020'),
    emissiveIntensity: 0.92,
    roughness: 0.4,
  });

  // Base armored octagonal foundation skirt (y = 0..1.85)
  const baseSkirt = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.15, 1.9, 8), darkArmorMat);
  baseSkirt.position.y = 0.95;
  baseSkirt.rotation.y = Math.PI / 8;
  baseSkirt.castShadow = true;
  baseSkirt.receiveShadow = true;
  engineGroup.add(baseSkirt);

  // Heavy lower rim collar
  const lowerRing = new THREE.Mesh(new THREE.CylinderGeometry(7.35, 7.55, 0.45, 8), steelFrameMat);
  lowerRing.position.y = 1.95;
  lowerRing.rotation.y = Math.PI / 8;
  engineGroup.add(lowerRing);

  // Tier A armored octagonal hull (y = 2.0..5.2)
  const hullTierA = new THREE.Mesh(new THREE.CylinderGeometry(5.85, 6.95, 3.2, 8), armorMat);
  hullTierA.position.y = 3.6;
  hullTierA.rotation.y = Math.PI / 8;
  hullTierA.castShadow = true;
  hullTierA.receiveShadow = true;
  engineGroup.add(hullTierA);

  // Stepped mid armored service deck (y = 5.2..5.65)
  const midCollar = new THREE.Mesh(new THREE.CylinderGeometry(6.15, 6.25, 0.48, 8), darkArmorMat);
  midCollar.position.y = 5.38;
  midCollar.rotation.y = Math.PI / 8;
  midCollar.castShadow = true;
  engineGroup.add(midCollar);

  // Tier B armored hull (y = 5.6..8.4)
  const hullTierB = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 5.65, 2.85, 8), armorMat);
  hullTierB.position.y = 7.0;
  hullTierB.rotation.y = Math.PI / 8;
  hullTierB.castShadow = true;
  hullTierB.receiveShadow = true;
  engineGroup.add(hullTierB);

  // UEG Industrial Stencil Armor Plaques mounted cleanly on +Z and +X slopes of Tier B!
  const stencilMat = new THREE.MeshStandardMaterial({
    map: textures.armorStencil,
    emissive: new THREE.Color('#202b36'),
    emissiveMap: textures.armorStencil,
    emissiveIntensity: 0.32,
    metalness: 0.36,
    roughness: 0.42,
  });
  const stencilGeo = new THREE.PlaneGeometry(4.25, 1.38);
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const holder = new THREE.Group();
    holder.rotation.y = angle;
    const plaque = new THREE.Mesh(stencilGeo, stencilMat);
    plaque.position.set(0, 7.08, 4.92);
    plaque.rotation.x = -0.33;
    holder.add(plaque);
    engineGroup.add(holder);
  }

  // Tier C upper armored throat tower (y = 8.4..10.6)
  const upperCollar = new THREE.Mesh(new THREE.CylinderGeometry(4.92, 5.05, 0.46, 8), darkArmorMat);
  upperCollar.position.y = 8.58;
  upperCollar.rotation.y = Math.PI / 8;
  engineGroup.add(upperCollar);

  const hullTierC = new THREE.Mesh(new THREE.CylinderGeometry(3.82, 4.55, 2.05, 16), armorMat);
  hullTierC.position.y = 9.75;
  hullTierC.castShadow = true;
  hullTierC.receiveShadow = true;
  engineGroup.add(hullTierC);

  // 8 GIGANTIC STEPPED TRIANGULAR BUTTRESS RIBS (巨型支撑斜臂) + RADIATING FINNED HEAT EXCHANGERS + BEACONS
  const beaconMats: THREE.MeshStandardMaterial[] = [];
  const finGeo = new THREE.BoxGeometry(0.11, 2.2, 0.72);
  const beaconGeo = new THREE.SphereGeometry(0.19, 12, 12);

  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) * (Math.PI / 4);
    const armGroup = new THREE.Group();
    armGroup.rotation.y = angle;

    // Massive grounded snow-anchored foot pad
    const footPad = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.05, 2.35), darkArmorMat);
    footPad.position.set(0, 0.52, 8.55);
    footPad.castShadow = true;
    footPad.receiveShadow = true;
    armGroup.add(footPad);

    const footStripe = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 2.38), hazardMat);
    footStripe.position.set(0, 0.96, 8.55);
    armGroup.add(footStripe);

    // Lower steep buttress leg segment
    const lowerLeg = new THREE.Mesh(new THREE.BoxGeometry(1.25, 6.2, 1.55), armorMat);
    lowerLeg.position.set(0, 3.25, 6.85);
    lowerLeg.rotation.x = -0.45;
    lowerLeg.castShadow = true;
    lowerLeg.receiveShadow = true;
    armGroup.add(lowerLeg);

    // Side stiffening armor flanges on lower leg
    for (const sx of [-0.68, 0.68]) {
      const flange = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.6, 1.85), darkArmorMat);
      flange.position.set(sx, 3.15, 6.9);
      flange.rotation.x = -0.45;
      flange.castShadow = true;
      armGroup.add(flange);
    }

    // Upper stepped buttress spine rising to nozzle collar
    const upperLeg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 5.1, 1.18), steelFrameMat);
    upperLeg.position.set(0, 7.6, 4.92);
    upperLeg.rotation.x = -0.34;
    upperLeg.castShadow = true;
    armGroup.add(upperLeg);

    // Hydraulic twin damper pistons under each buttress
    for (const sx of [-0.34, 0.34]) {
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.2, 8), steelFrameMat);
      piston.position.set(sx, 2.35, 6.15);
      piston.rotation.x = -0.52;
      armGroup.add(piston);
    }

    // Upper cantilevered shoulder crane / antenna mast at rib crown
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.72, 1.45), darkArmorMat);
    shoulder.position.set(0, 10.15, 4.02);
    armGroup.add(shoulder);

    // Glowing Amber Aviation Warning Beacons along each buttress spine
    const bMat = new THREE.MeshStandardMaterial({
      color: '#ffbe58',
      emissive: new THREE.Color('#ff8c1a'),
      emissiveIntensity: 1.55,
      roughness: 0.25,
    });
    beaconMats.push(bMat);

    const bTop = new THREE.Mesh(beaconGeo, bMat);
    bTop.position.set(0, 10.62, 4.48);
    armGroup.add(bTop);

    const bMid = new THREE.Mesh(beaconGeo, bMat);
    bMid.position.set(0, 5.68, 6.45);
    armGroup.add(bMid);

    // Finned Heat-Exchanger Vent Bay positioned midway between adjacent buttresses!
    const bayGroup = new THREE.Group();
    bayGroup.rotation.y = i * (Math.PI / 4);

    // Recessed warm furnace glow backing plate
    const glowBack = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 2.05), radiatorGlowMat);
    glowBack.position.set(0, 3.65, 5.92);
    glowBack.rotation.x = -0.32;
    bayGroup.add(glowBack);

    // 7 crisp vertical metal heat-exchanger radiator fins per bay
    for (let f = -3; f <= 3; f++) {
      const fin = new THREE.Mesh(finGeo, darkArmorMat);
      fin.position.set(f * 0.37, 3.65, 6.08);
      fin.rotation.x = -0.32;
      bayGroup.add(fin);
    }
    engineGroup.add(bayGroup);
    engineGroup.add(armGroup);
  }

  // HEAVY-FUSION MAGNETIC NOZZLE RING (重核聚变喷口, y = 10.6..12.8 local -> 13.0..15.2 world)
  const nozzleBase = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.25, 0.85, 24), darkArmorMat);
  nozzleBase.position.y = 11.0;
  nozzleBase.castShadow = true;
  engineGroup.add(nozzleBase);

  const nozzleRim = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.44, 14, 32), steelFrameMat);
  nozzleRim.rotation.x = Math.PI / 2;
  nozzleRim.position.y = 11.75;
  engineGroup.add(nozzleRim);

  // Glowing cyan magnetic plasma stabilization ring inside nozzle throat
  const nozzleGlowRingMat = new THREE.MeshStandardMaterial({
    color: '#9cecff',
    emissive: new THREE.Color('#38c8ff'),
    emissiveIntensity: 1.75,
    roughness: 0.18,
  });
  const nozzleGlowRing = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.16, 12, 36), nozzleGlowRingMat);
  nozzleGlowRing.rotation.x = Math.PI / 2;
  nozzleGlowRing.position.y = 11.92;
  engineGroup.add(nozzleGlowRing);

  // 12 Armored inward-angled magnetic injector vanes
  const vaneGeo = new THREE.BoxGeometry(0.42, 1.55, 0.92);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const vaneHolder = new THREE.Group();
    vaneHolder.rotation.y = a;
    const vane = new THREE.Mesh(vaneGeo, darkArmorMat);
    vane.position.set(0, 11.95, 3.55);
    vane.rotation.x = 0.28;
    vane.castShadow = true;
    vaneHolder.add(vane);

    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.34), nozzleGlowRingMat);
    tip.position.set(0, 12.62, 3.22);
    vaneHolder.add(tip);
    engineGroup.add(vaneHolder);
  }

  // Rotating inner magnetic focal stabilizer assembly
  const nozzleSpinner = new THREE.Group();
  nozzleSpinner.position.y = 11.62;
  const innerTrack = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.12, 10, 24), steelFrameMat);
  innerTrack.rotation.x = Math.PI / 2;
  nozzleSpinner.add(innerTrack);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const node = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.72), nozzleGlowRingMat);
    node.position.set(Math.cos(a) * 2.15, 0, Math.sin(a) * 2.15);
    node.rotation.y = -a;
    nozzleSpinner.add(node);
  }
  engineGroup.add(nozzleSpinner);

  // Glowing incandescent fusion throat core disc
  const throatCore = new THREE.Mesh(
    new THREE.CircleGeometry(2.35, 32),
    new THREE.MeshBasicMaterial({ color: '#c4f4ff' })
  );
  throatCore.rotation.x = -Math.PI / 2;
  throatCore.position.y = 11.55;
  engineGroup.add(throatCore);

  // =========================================================================
  // 4. VOLUMETRIC PLASMA THRUSTER PLUME (万米蓝白等离子光柱)
  // =========================================================================
  const plasmaCoreMat = createPlasmaCoreMaterial();
  const plasmaShockMat = createPlasmaShockMaterial();
  const plasmaHaloMat = createPlasmaHaloMaterial();

  const plumeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 1.08, 22.0, 32, 20, true), plasmaCoreMat);
  plumeCore.position.y = 11.55 + 11.0;
  engineGroup.add(plumeCore);

  const plumeShock = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 2.02, 23.2, 36, 32, true), plasmaShockMat);
  plumeShock.position.y = 11.55 + 11.6;
  engineGroup.add(plumeShock);

  const plumeHalo = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 3.35, 24.0, 32, 14, true), plasmaHaloMat);
  plumeHalo.position.y = 11.55 + 12.0;
  engineGroup.add(plumeHalo);

  // Rising Ionized Plasma Sparks
  const sparkCount = 260;
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkPhase = new Float32Array(sparkCount);
  const sparkRad = new Float32Array(sparkCount);
  const sparkSpeed = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    sparkPos[i * 3] = 0;
    sparkPos[i * 3 + 1] = 14;
    sparkPos[i * 3 + 2] = 0;
    sparkPhase[i] = (i * 0.6180339) % 1;
    sparkRad[i] = 0.75 + ((i * 73) % 100) / 100 * 1.95;
    sparkSpeed[i] = 0.65 + ((i * 37) % 100) / 100 * 0.9;
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aPhase', new THREE.BufferAttribute(sparkPhase, 1));
  sparkGeo.setAttribute('aRadius', new THREE.BufferAttribute(sparkRad, 1));
  sparkGeo.setAttribute('aSpeed', new THREE.BufferAttribute(sparkSpeed, 1));

  const plasmaSparkMat = createPlasmaSparkMaterial(textures.glowSprite);
  const plasmaSparks = new THREE.Points(sparkGeo, plasmaSparkMat);
  plasmaSparks.frustumCulled = false;
  tierSurface.add(plasmaSparks);

  // Spring Festival 12-Shot (春节十二响) Skyward Celebratory Firework/Plasma Bursts
  // Placed cleanly in left/right upper sky bands around the beam so ALL bursts read spectacularly!
  const burstCount = 12;
  const ptsPerBurst = 52;
  const fwTotal = burstCount * ptsPerBurst;
  const fwGeo = new THREE.BufferGeometry();
  const fwPos = new Float32Array(fwTotal * 3);
  const fwCenter = new Float32Array(fwTotal * 3);
  const fwDir = new Float32Array(fwTotal * 3);
  const fwDelay = new Float32Array(fwTotal);
  const fwColorIdx = new Float32Array(fwTotal);

  const burstCoords: Array<[number, number, number]> = [
    [-11.5, 17.5, 5.2],
    [11.2, 18.2, -4.8],
    [-8.5, 21.8, -5.5],
    [8.8, 22.0, 5.4],
    [-13.8, 14.5, 2.0],
    [13.5, 15.2, -1.8],
    [-6.2, 18.6, 8.2],
    [6.5, 19.2, -8.4],
    [-10.2, 23.2, 1.4],
    [10.4, 23.6, -1.2],
    [-5.8, 15.8, -9.2],
    [5.8, 16.4, 9.0],
  ];

  for (let b = 0; b < burstCount; b++) {
    const [cx, cy, cz] = burstCoords[b];
    const delay = b * 0.25;
    const colIdx = (b % 3) / 3 + 0.1;

    for (let k = 0; k < ptsPerBurst; k++) {
      const idx = b * ptsPerBurst + k;
      const y = 1 - (k / (ptsPerBurst - 1)) * 2;
      const rr = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = k * 2.3999632;
      const spd = 0.68 + ((idx * 29) % 100) / 100 * 0.52;

      fwPos[idx * 3] = cx;
      fwPos[idx * 3 + 1] = cy;
      fwPos[idx * 3 + 2] = cz;

      fwCenter[idx * 3] = cx;
      fwCenter[idx * 3 + 1] = cy;
      fwCenter[idx * 3 + 2] = cz;

      fwDir[idx * 3] = Math.cos(theta) * rr * spd;
      fwDir[idx * 3 + 1] = y * spd;
      fwDir[idx * 3 + 2] = Math.sin(theta) * rr * spd;

      fwDelay[idx] = delay;
      fwColorIdx[idx] = colIdx;
    }
  }
  fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute('aCenter', new THREE.BufferAttribute(fwCenter, 3));
  fwGeo.setAttribute('aDir', new THREE.BufferAttribute(fwDir, 3));
  fwGeo.setAttribute('aDelay', new THREE.BufferAttribute(fwDelay, 1));
  fwGeo.setAttribute('aColorIdx', new THREE.BufferAttribute(fwColorIdx, 1));

  const festivalFireworkMat = createFestivalFireworkMaterial(textures.glowSprite);
  const festivalFireworks = new THREE.Points(fwGeo, festivalFireworkMat);
  festivalFireworks.frustumCulled = false;
  tierSurface.add(festivalFireworks);

  // =========================================================================
  // 5. BURIED FROZEN RUINS (冰封摩天楼 & 断裂高架桥)
  // =========================================================================
  const ruinConcreteMat = new THREE.MeshStandardMaterial({
    color: '#5a6875',
    roughness: 0.85,
    metalness: 0.12,
  });
  const frozenGlassMat = new THREE.MeshStandardMaterial({
    color: '#2c465e',
    roughness: 0.25,
    metalness: 0.65,
  });

  // Tilted Half-Buried Skyscraper at (-9.4, BASE_Y, 4.8) — strictly above BASE_Y so nothing protrudes underneath in Explode!
  const ruinTower = new THREE.Group();
  ruinTower.position.set(-9.2, BASE_Y + 0.58, 4.9);
  ruinTower.rotation.set(0.14, 0.42, -0.28);

  const towerCore = new THREE.Mesh(new THREE.BoxGeometry(2.1, 4.4, 1.8), frozenGlassMat);
  towerCore.position.y = 2.25;
  towerCore.castShadow = true;
  towerCore.receiveShadow = true;
  ruinTower.add(towerCore);

  // Exposed concrete floor slabs & structural ribs
  for (let f = 0; f < 5; f++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.16, 2.02), ruinConcreteMat);
    slab.position.y = 0.65 + f * 0.82;
    slab.castShadow = true;
    ruinTower.add(slab);
  }
  for (const sx of [-1.02, 1.02]) {
    for (const sz of [-0.88, 0.88]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.6, 0.18), ruinConcreteMat);
      col.position.set(sx, 2.4, sz);
      ruinTower.add(col);
    }
  }
  // Roof snow cap & broken antenna spire
  const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.34, 1.9), snowMat);
  roofSnow.position.y = 4.58;
  ruinTower.add(roofSnow);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 1.8, 6), steelFrameMat);
  spire.position.set(0.3, 5.4, -0.2);
  spire.rotation.z = 0.22;
  ruinTower.add(spire);
  tierSurface.add(ruinTower);

  // Broken Frozen Highway Overpass at (8.8, BASE_Y, -6.2)
  const overpass = new THREE.Group();
  overpass.position.set(8.6, BASE_Y, -6.4);
  overpass.rotation.y = -0.58;

  for (let p = 0; p < 2; p++) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.4, 0.82), ruinConcreteMat);
    pier.position.set(p * 3.1 - 1.5, 1.2, 0);
    pier.castShadow = true;
    overpass.add(pier);
  }
  const deckA = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.36, 2.1), ruinConcreteMat);
  deckA.position.set(-0.2, 2.48, 0);
  deckA.rotation.z = 0.08;
  deckA.castShadow = true;
  overpass.add(deckA);

  const deckSnow = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 1.95), snowMat);
  deckSnow.position.set(-0.2, 2.72, 0);
  deckSnow.rotation.z = 0.08;
  overpass.add(deckSnow);

  // Snapped collapsed deck piece angled into snow
  const deckBroken = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 2.0), ruinConcreteMat);
  deckBroken.position.set(3.0, 1.55, 0.15);
  deckBroken.rotation.z = -0.56;
  deckBroken.castShadow = true;
  overpass.add(deckBroken);
  tierSurface.add(overpass);

  // =========================================================================
  // 6. ELEVATED ORE-CONVEYOR GANTRY (运石传送桥) & 6-AXLE ORE HAUL TRUCKS
  // =========================================================================
  const haulCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-11.8, BASE_Y + 0.42, 9.8),
    new THREE.Vector3(-8.2, BASE_Y + 0.65, 9.7),
    new THREE.Vector3(-4.6, BASE_Y + 1.15, 9.2),
    new THREE.Vector3(-1.4, BASE_Y + 1.82, 8.2),
    new THREE.Vector3(0.5, BASE_Y + 2.38, 6.9),
  ]);

  // Elevated reinforced steel roadway deck along haulCurve
  const rampSegments = 26;
  const rampDeckMat = new THREE.MeshStandardMaterial({
    color: '#343e4a',
    metalness: 0.55,
    roughness: 0.62,
  });
  for (let i = 0; i < rampSegments; i++) {
    const t0 = i / rampSegments;
    const t1 = (i + 1) / rampSegments;
    const p0 = haulCurve.getPoint(t0);
    const p1 = haulCurve.getPoint(t1);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const segLen = p0.distanceTo(p1) + 0.12;

    const seg = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, segLen), rampDeckMat);
    seg.position.copy(mid);
    seg.lookAt(p1);
    seg.castShadow = true;
    seg.receiveShadow = true;
    tierSurface.add(seg);

    // Side safety curbs
    for (const sx of [-0.82, 0.82]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, segLen), hazardMat);
      curb.position.set(sx, 0.16, 0);
      seg.add(curb);
    }

    // Steel truss trestle piers every 4 segments — strictly clamped >= BASE_Y so nothing pokes underneath in Explode!
    if (i % 4 === 2) {
      const h = mid.y - BASE_Y - 0.1;
      if (h > 0.25) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.35, h, 0.32), darkArmorMat);
        pier.position.set(mid.x, BASE_Y + 0.05 + h * 0.5, mid.z);
        pier.lookAt(p1.x, BASE_Y + 0.05 + h * 0.5, p1.z);
        pier.castShadow = true;
        tierSurface.add(pier);
      }
    }
  }

  // Parallel enclosed elevated Ore Conveyor Bridge running beside the haul ramp into the engine intake!
  const conveyorCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-11.4, BASE_Y + 1.65, 8.1),
    new THREE.Vector3(-7.4, BASE_Y + 2.35, 7.6),
    new THREE.Vector3(-3.4, BASE_Y + 3.25, 6.7),
    new THREE.Vector3(-0.3, BASE_Y + 3.95, 5.5),
  ]);
  const convTube = new THREE.Mesh(
    new THREE.TubeGeometry(conveyorCurve, 24, 0.38, 6, false),
    steelFrameMat
  );
  convTube.castShadow = true;
  tierSurface.add(convTube);

  // Conveyor support pylons + warm amber gantry worklights
  const gantryLightMat = new THREE.MeshStandardMaterial({
    color: '#ffd588',
    emissive: new THREE.Color('#ffaa36'),
    emissiveIntensity: 1.4,
  });
  for (const t of [0.15, 0.48, 0.80]) {
    const pt = conveyorCurve.getPoint(t);
    const h = pt.y - BASE_Y;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.32, h, 0.32), darkArmorMat);
    pylon.position.set(pt.x, BASE_Y + h * 0.5, pt.z);
    tierSurface.add(pylon);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.24), gantryLightMat);
    lamp.position.set(pt.x, pt.y + 0.48, pt.z);
    tierSurface.add(lamp);
  }

  // Engine Front Ore-Intake Bay Gate
  const intakeBay = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.3, 1.8), darkArmorMat);
  intakeBay.position.set(0.6, BASE_Y + 3.15, 6.35);
  intakeBay.rotation.y = -0.22;
  tierSurface.add(intakeBay);

  const intakeGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.35),
    new THREE.MeshBasicMaterial({ color: '#ff9c38' })
  );
  intakeGlow.position.set(0.42, BASE_Y + 3.1, 7.28);
  intakeGlow.rotation.y = -0.22;
  tierSurface.add(intakeGlow);

  // 3 ARTICULATED HEAVY 6-AXLE ORE HAUL TRUCKS (CN171 重型运石车)
  const truckBodyMat = new THREE.MeshStandardMaterial({
    color: '#c9882c',
    metalness: 0.45,
    roughness: 0.48,
  });
  const truckArmorMat = new THREE.MeshStandardMaterial({
    color: '#3a4654',
    metalness: 0.65,
    roughness: 0.42,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#191d22',
    roughness: 0.88,
  });
  const oreMat = new THREE.MeshStandardMaterial({
    color: '#4e5c6b',
    roughness: 0.9,
    metalness: 0.25,
  });
  const headlightMat = new THREE.MeshBasicMaterial({ color: '#fff0aa' });
  const windshieldMat = new THREE.MeshBasicMaterial({ color: '#ffcf78' });
  const beamConeMat = new THREE.MeshBasicMaterial({
    color: '#ffe296',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const trucks: HaulTruck[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.14, 10);
  wheelGeo.rotateZ(Math.PI / 2);

  for (let k = 0; k < 3; k++) {
    const tg = new THREE.Group();
    const wheels: THREE.Mesh[] = [];

    // Heavy armored chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 1.85), truckArmorMat);
    chassis.position.y = 0.24;
    tg.add(chassis);

    // 6-axle wheel array (12 chunky off-road tires!)
    for (let ax = 0; ax < 6; ax++) {
      const zOff = -0.76 + ax * 0.305;
      for (const sx of [-0.36, 0.36]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(sx, 0.16, zOff);
        tg.add(w);
        wheels.push(w);
      }
    }

    // Iconic boxy armored forward cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.46, 0.56), truckBodyMat);
    cab.position.set(0, 0.52, 0.62);
    cab.castShadow = true;
    tg.add(cab);

    // Glowing amber windshield
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.18), windshieldMat);
    glass.position.set(0, 0.56, 0.91);
    tg.add(glass);

    // Dual warm yellow headlights + subtle headlight cones
    for (const sx of [-0.21, 0.21]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.05), headlightMat);
      hl.position.set(sx, 0.38, 0.91);
      tg.add(hl);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.5, 10, 1, true), beamConeMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(sx, 0.34, 1.65);
      tg.add(cone);
    }

    // Heavy ribbed armored ore dump bed + heaped ore boulders
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.48, 1.18), truckArmorMat);
    bed.position.set(0, 0.56, -0.32);
    bed.castShadow = true;
    tg.add(bed);

    const oreHeap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), oreMat);
    oreHeap.scale.set(0.95, 0.55, 1.45);
    oreHeap.position.set(0, 0.82, -0.32);
    tg.add(oreHeap);

    // Flashing amber roof beacon
    const bMat = new THREE.MeshStandardMaterial({
      color: '#ffbe48',
      emissive: new THREE.Color('#ff8c18'),
      emissiveIntensity: 1.65,
    });
    const roofBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), bMat);
    roofBeacon.position.set(0, 0.80, 0.66);
    tg.add(roofBeacon);

    tierSurface.add(tg);
    trucks.push({ group: tg, beaconMat: bMat, wheels, phaseOffset: k / 3 });
  }

  // =========================================================================
  // 7. SURFACE ELEVATOR HEADHOUSE (地表高速电梯井口) at (9.8, BASE_Y, 2.2)
  //    Offset gracefully to the right flank so the Heavy Fusion Core view stays 100% unobstructed!
  // =========================================================================
  const elevHead = new THREE.Group();
  elevHead.position.set(9.8, BASE_Y, 2.2);

  const headBase = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.82, 0.72, 12), darkArmorMat);
  headBase.position.y = 0.36;
  headBase.castShadow = true;
  elevHead.add(headBase);

  const headTower = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.28, 2.45, 16), armorMat);
  headTower.position.y = 1.75;
  headTower.castShadow = true;
  elevHead.add(headTower);

  // Illuminated vertical docking window strip facing cutaway
  const dockStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 2.0, 0.24),
    new THREE.MeshBasicMaterial({ color: '#78e6ff' })
  );
  dockStrip.position.set(0.84, 1.72, 0.84);
  elevHead.add(dockStrip);

  const headCap = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.24, 0.42, 16), steelFrameMat);
  headCap.position.y = 3.12;
  elevHead.add(headCap);

  // Rotating UEG communications radar dish on top
  const radarDish = new THREE.Group();
  radarDish.position.set(0, 3.68, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.72, 8), steelFrameMat);
  radarDish.add(mast);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.12, 0.24, 14), steelFrameMat);
  dish.rotation.x = 0.75;
  dish.position.set(0, 0.34, 0.15);
  radarDish.add(dish);
  elevHead.add(radarDish);

  tierSurface.add(elevHead);

  // =========================================================================
  // 8. DRIFTING POLAR SNOWSTORM / SPINDRIFT PARTICLES
  // =========================================================================
  const snowCount = 720;
  const snowGeo = new THREE.BufferGeometry();
  const sPos = new Float32Array(snowCount * 3);
  const sSpeed = new Float32Array(snowCount);
  const sPhase = new Float32Array(snowCount);
  const sSize = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    sPos[i * 3] = (((i * 97) % 1000) / 1000 - 0.5) * 32;
    sPos[i * 3 + 1] = (((i * 193) % 1000) / 1000) * 18;
    sPos[i * 3 + 2] = (((i * 317) % 1000) / 1000 - 0.5) * 32;
    sSpeed[i] = 0.6 + ((i * 53) % 100) / 100 * 1.1;
    sPhase[i] = ((i * 71) % 100) / 100 * Math.PI * 2;
    sSize[i] = 2.6 + ((i * 29) % 100) / 100 * 3.8;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(sSpeed, 1));
  snowGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));

  const snowParticleMat = createSnowParticlesMaterial(textures.glowSprite);
  const snowPoints = new THREE.Points(snowGeo, snowParticleMat);
  snowPoints.frustumCulled = false;
  tierSurface.add(snowPoints);

  // Animation update function
  const tmpPt = new THREE.Vector3();
  const tmpAhead = new THREE.Vector3();

  const updateSurface = (
    time: number,
    dt: number,
    ignitionLevel: number,
    festivalMix: number,
    dayMix: number
  ): number => {
    const dayDim = THREE.MathUtils.lerp(1.0, 0.78, dayMix);

    // Update plasma shaders
    plasmaCoreMat.uniforms.uTime.value = time;
    plasmaCoreMat.uniforms.uIgnition.value = ignitionLevel;
    plasmaCoreMat.uniforms.uFestival.value = festivalMix;
    plasmaCoreMat.uniforms.uDayDim.value = dayDim;

    plasmaShockMat.uniforms.uTime.value = time;
    plasmaShockMat.uniforms.uIgnition.value = ignitionLevel;
    plasmaShockMat.uniforms.uFestival.value = festivalMix;
    plasmaShockMat.uniforms.uDayDim.value = dayDim;

    plasmaHaloMat.uniforms.uTime.value = time;
    plasmaHaloMat.uniforms.uIgnition.value = ignitionLevel;
    plasmaHaloMat.uniforms.uFestival.value = festivalMix;
    plasmaHaloMat.uniforms.uDayDim.value = dayDim;

    plasmaSparkMat.uniforms.uTime.value = time;
    plasmaSparkMat.uniforms.uIgnition.value = ignitionLevel;
    plasmaSparkMat.uniforms.uFestival.value = festivalMix;

    festivalFireworkMat.uniforms.uTime.value = time;
    festivalFireworkMat.uniforms.uActive.value = festivalMix;

    // Scale plume dramatically during Ignition Overdrive
    const widthScale = 1.0 + ignitionLevel * 0.24;
    const heightScale = 1.0 + ignitionLevel * 0.16;
    plumeCore.scale.set(widthScale, heightScale, widthScale);
    plumeShock.scale.set(widthScale * 1.04, heightScale, widthScale * 1.04);
    plumeHalo.scale.set(widthScale * 1.06, heightScale, widthScale * 1.06);

    // Spin nozzle focal ring & radar dish
    nozzleSpinner.rotation.y = time * (1.25 + ignitionLevel * 2.4);
    radarDish.rotation.y = time * 0.65;

    // Pulse engine beacons (amber normal -> crimson-gold festive)
    const normalCol = new THREE.Color('#ff8c1a');
    const festCol = new THREE.Color('#ff3c24');
    beaconMats.forEach((m, idx) => {
      const pulse = 0.55 + 0.45 * Math.sin(time * 3.4 + idx * 0.78);
      m.emissive.copy(normalCol).lerp(festCol, festivalMix);
      m.emissiveIntensity = (0.95 + pulse * 0.95 + ignitionLevel * 0.45) * (1.0 - dayMix * 0.3);
    });

    radiatorGlowMat.emissiveIntensity = (0.75 + 0.18 * Math.sin(time * 2.2) + ignitionLevel * 0.75) * (1.0 - dayMix * 0.25);

    // Plinth accent strip mood tint
    plinthTrimMat.emissive
      .set('#2caee8')
      .lerp(new THREE.Color('#ff5e3a'), festivalMix);

    // Snowstorm wind speed
    snowParticleMat.uniforms.uTime.value = time;
    snowParticleMat.uniforms.uWind.value = THREE.MathUtils.lerp(1.0, 1.85, dayMix);
    snowParticleMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(0.56, 0.44, dayMix);

    // Advance 3 Heavy 6-Axle Ore Haul Trucks along the icy haul ramp
    const truckSpeed = 0.048 + ignitionLevel * 0.042;
    let leadPhase = 0;
    trucks.forEach((tr, idx) => {
      const u = (time * truckSpeed + tr.phaseOffset) % 1.0;
      if (idx === 0) leadPhase = u;
      haulCurve.getPointAt(u, tmpPt);
      haulCurve.getPointAt(Math.min(0.999, u + 0.015), tmpAhead);
      tr.group.position.set(tmpPt.x, tmpPt.y + 0.14, tmpPt.z);
      tr.group.lookAt(tmpAhead.x, tmpAhead.y + 0.14, tmpAhead.z);

      // Flash roof beacon & spin wheels
      const blink = Math.sin(time * 7.5 + idx * 2.1) > 0 ? 1.85 : 0.45;
      tr.beaconMat.emissiveIntensity = blink;
      for (const w of tr.wheels) {
        w.rotation.x += dt * (4.5 + ignitionLevel * 4.0);
      }
    });

    return leadPhase;
  };

  return {
    plinthGroup,
    tierSurface,
    plasmaCoreMat,
    plasmaShockMat,
    plasmaHaloMat,
    plasmaSparkMat,
    festivalFireworkMat,
    snowMat: snowParticleMat,
    beaconMats,
    radiatorGlowMat,
    plinthTrimMat,
    nozzleSpinner,
    radarDish,
    updateSurface,
  };
}
