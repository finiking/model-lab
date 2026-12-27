import * as THREE from 'three';
import { createAcrylicMaterial } from './shaders';
import type { TextureLibrary } from './textures';

export interface SubwayController {
  group: THREE.Group;
  plinthGroup: THREE.Group;
  update: (time: number, convergencePhase: number | null) => {
    metroX: number;
    stationStatus: string;
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTierSubway(textures: TextureLibrary): SubwayController {
  const group = new THREE.Group();
  group.name = 'TierLowerSubway';

  const plinthGroup = new THREE.Group();
  plinthGroup.name = 'MuseumPlinth';

  const rand = mulberry32(8842);

  // Clean cutaway clipping planes for the Suzhou Metro train:
  // Enters at left cutaway (-13.65) and enters the shield tunnel bore right at X = +6.15!
  const subwayClipPlanes = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), 13.65),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), 6.15),
  ];

  // ---------------------------------------------------------------------------
  // 1. Dark-Ebony & Brushed-Brass Exhibition Plinth (博物馆乌木黄铜展台)
  // ---------------------------------------------------------------------------
  const ebonyMat = new THREE.MeshStandardMaterial({
    color: '#171719',
    roughness: 0.48,
    metalness: 0.16,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c2a266',
    roughness: 0.34,
    metalness: 0.80,
  });

  const plinthMain = new THREE.Mesh(new THREE.BoxGeometry(28.8, 0.96, 19.6), ebonyMat);
  plinthMain.position.set(0, -6.68, 0);
  plinthMain.receiveShadow = true;
  plinthGroup.add(plinthMain);

  // Chamfered brushed-brass top & bottom trim collars
  const topBrass = new THREE.Mesh(new THREE.BoxGeometry(28.92, 0.075, 19.72), brassMat);
  topBrass.position.set(0, -6.20, 0);
  plinthGroup.add(topBrass);

  const botBrass = new THREE.Mesh(new THREE.BoxGeometry(28.98, 0.06, 19.78), brassMat);
  botBrass.position.set(0, -7.14, 0);
  plinthGroup.add(botBrass);

  // Recessed ebony base shadow plinth feet
  const subFoot = new THREE.Mesh(new THREE.BoxGeometry(27.2, 0.24, 18.0), ebonyMat);
  subFoot.position.set(0, -7.28, 0);
  plinthGroup.add(subFoot);

  // Engraved Front Brushed-Brass Museum Nameplate
  const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.62, 0.10), brassMat);
  plaqueBack.position.set(0, -6.68, 9.83);
  plinthGroup.add(plaqueBack);

  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 0.54),
    new THREE.MeshStandardMaterial({
      map: textures.plinthPlaque,
      roughness: 0.35,
      metalness: 0.62,
    })
  );
  plaqueFace.position.set(0, -6.68, 9.885);
  plinthGroup.add(plaqueFace);

  // ---------------------------------------------------------------------------
  // 2. Subterranean Geological Strata Cutaway Housing (江南地质剖面层)
  // ---------------------------------------------------------------------------
  const strataMat = new THREE.MeshStandardMaterial({
    map: textures.strataCutaway,
    roughness: 0.92,
    metalness: 0.02,
  });
  const concreteSubMat = new THREE.MeshStandardMaterial({
    map: textures.concreteColor,
    color: '#9fa6ab',
    roughness: 0.80,
    metalness: 0.06,
  });
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: '#5c646b',
    roughness: 0.86,
    metalness: 0.05,
  });

  // Base floor bed across full diorama bottom (Y = -6.15..-5.85)
  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(27.6, 0.32, 18.4), darkConcreteMat);
  baseSlab.position.set(0, -6.0, 0);
  baseSlab.receiveShadow = true;
  group.add(baseSlab);

  // Rear geological earth block behind the metro station (Z = -9.2..-4.8)
  const rearEarth = new THREE.Mesh(new THREE.BoxGeometry(27.6, 5.42, 4.4), strataMat);
  rearEarth.position.set(0, -3.18, -7.0);
  group.add(rearEarth);

  // Right geological earth cutaway block behind shield tunnel & pilings (recessed cleanly so BOTH shield rings AND pilings stand out in 3D!)
  const rightEarthFarRear = new THREE.Mesh(new THREE.BoxGeometry(8.2, 5.42, 4.6), strataMat);
  rightEarthFarRear.position.set(9.7, -3.18, -2.5);
  group.add(rightEarthFarRear);

  // Earth mass around the ancient pilings (X = +8.55..+13.8, Z = -0.25..+6.45 so back rows embed into soft clay while front 3 rows stand in crisp 3D relief!)
  const rightPilingsEarth = new THREE.Mesh(new THREE.BoxGeometry(5.25, 5.42, 6.7), strataMat);
  rightPilingsEarth.position.set(11.175, -3.18, 3.10);
  group.add(rightPilingsEarth);

  // Lower right front earth bed beneath the shield tunnel & piling tips
  const rightEarthFrontLow = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.45, 3.6), strataMat);
  rightEarthFrontLow.position.set(9.7, -5.14, 7.4);
  group.add(rightEarthFrontLow);

  // Subtle translucent shimmering groundwater seepage layer band along right cutaway face
  const waterTableMat = new THREE.MeshStandardMaterial({
    color: '#5faab5',
    emissive: new THREE.Color('#2f6d78'),
    emissiveIntensity: 0.52,
    roughness: 0.25,
    transparent: true,
    opacity: 0.68,
  });
  const waterTableStrip = new THREE.Mesh(new THREE.BoxGeometry(5.26, 0.14, 0.08), waterTableMat);
  waterTableStrip.position.set(11.18, -3.28, 6.48);
  group.add(waterTableStrip);

  // ---------------------------------------------------------------------------
  // 3. Unobstructed Suzhou-Style Subterranean Metro Station (穿湖地铁 · 平江路站)
  //    X = -13.6 to +5.6 | Tunnel ribs hug ONLY back wall (Z=-4.52) & ceiling arch (ZERO front/signboard occlusion!)
  // ---------------------------------------------------------------------------
  const stationLen = 19.2; // -13.6..+5.6
  const stationCenterX = -4.0;

  // Pale Celadon-White Suzhou Lattice-Accented Station Back Wall (Z = -4.55)
  const stationWallMat = new THREE.MeshStandardMaterial({
    map: textures.metroWallTile,
    roughness: 0.56,
    metalness: 0.06,
  });
  const stationBackWall = new THREE.Mesh(new THREE.BoxGeometry(stationLen, 4.45, 0.24), stationWallMat);
  stationBackWall.position.set(stationCenterX, -3.35, -4.55);
  stationBackWall.receiveShadow = true;
  group.add(stationBackWall);

  // Arched Shield-Tunnel Concrete Ribs — STRICTLY hugging back wall (Z = -4.48) straight up,
  // then arching cleanly across the ceiling ABOVE Y = -1.35 and stopping at the top-front lip (Z = +3.95)!
  // ZERO slanted legs blocking signboards or train!
  const ribMat = new THREE.MeshStandardMaterial({
    color: '#7e888f',
    roughness: 0.72,
    metalness: 0.12,
  });
  const archPts: THREE.Vector3[] = [
    new THREE.Vector3(0, -5.60, -4.46),
    new THREE.Vector3(0, -3.40, -4.46),
    new THREE.Vector3(0, -1.62, -4.40),
    new THREE.Vector3(0, -1.12, -3.10),
    new THREE.Vector3(0, -0.94, -0.80),
    new THREE.Vector3(0, -0.98, 1.80),
    new THREE.Vector3(0, -1.18, 3.95),
  ];
  const ribCurve = new THREE.CatmullRomCurve3(archPts);
  const singleRibGeo = new THREE.TubeGeometry(ribCurve, 26, 0.13, 8, false);

  // Place ribs at structural bays that frame (never bisect) the Chinese station signboards!
  for (const rx of [-13.2, -10.9, -4.3, -2.5, 3.8, 5.4]) {
    const rib = new THREE.Mesh(singleRibGeo, ribMat);
    rib.position.x = rx;
    group.add(rib);
  }

  // Smooth concrete vaulted ceiling shell above the ribs (closes roof cleanly against Tier 0)
  const ceilingVault = new THREE.Mesh(new THREE.BoxGeometry(stationLen, 0.28, 8.8), darkConcreteMat);
  ceilingVault.position.set(stationCenterX, -0.78, -0.35);
  group.add(ceilingVault);

  // Calibrated Louvered Ceiling Light Coves (warm museum illumination — ZERO whiteout!)
  const coveGlowMat = new THREE.MeshStandardMaterial({
    color: '#ece6d8',
    emissive: new THREE.Color('#e6d9be'),
    emissiveIntensity: 0.72, // strictly below 0.92 bloom threshold -> crisp, zero whiteout!
    roughness: 0.35,
  });
  for (const lz of [-2.8, -0.4, 2.0]) {
    const coveBox = new THREE.Mesh(new THREE.BoxGeometry(stationLen - 1.2, 0.10, 0.42), darkConcreteMat);
    coveBox.position.set(stationCenterX, -1.06, lz);
    group.add(coveBox);
    const coveLight = new THREE.Mesh(new THREE.PlaneGeometry(stationLen - 1.6, 0.28), coveGlowMat);
    coveLight.rotation.x = Math.PI * 0.5;
    coveLight.position.set(stationCenterX, -1.12, lz);
    group.add(coveLight);
  }

  // Crisp Calibrated Chinese Station Signboards mounted high on Back Wall (Y = -2.25, cleanly above train!)
  const signMainMat = new THREE.MeshStandardMaterial({
    map: textures.metroSignMain,
    emissive: new THREE.Color('#b8d4cc'),
    emissiveMap: textures.metroSignMain,
    emissiveIntensity: 0.42, // museum-crisp legibility, zero bloom blur!
    roughness: 0.35,
  });
  const signMainFrame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.18, 0.12), ebonyMat);
  signMainFrame.position.set(-7.6, -2.22, -4.38);
  group.add(signMainFrame);
  const signMainFace = new THREE.Mesh(new THREE.PlaneGeometry(5.46, 1.08), signMainMat);
  signMainFace.position.set(-7.6, -2.22, -4.31);
  group.add(signMainFace);

  const signTransMat = new THREE.MeshStandardMaterial({
    map: textures.metroSignTransfer,
    emissive: new THREE.Color('#b8d4cc'),
    emissiveMap: textures.metroSignTransfer,
    emissiveIntensity: 0.42,
    roughness: 0.35,
  });
  const signTransFrame = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.18, 0.12), ebonyMat);
  signTransFrame.position.set(0.6, -2.22, -4.38);
  group.add(signTransFrame);
  const signTransFace = new THREE.Mesh(new THREE.PlaneGeometry(5.66, 1.08), signTransMat);
  signTransFace.position.set(0.6, -2.22, -4.31);
  group.add(signTransFace);

  // Station Platform Deck (Y = -5.85..-4.88, Z = -4.5..+0.55)
  const platformMat = new THREE.MeshStandardMaterial({
    color: '#aeb6b8',
    roughness: 0.58,
    metalness: 0.08,
  });
  const platform = new THREE.Mesh(new THREE.BoxGeometry(stationLen, 0.96, 5.05), platformMat);
  platform.position.set(stationCenterX, -5.36, -1.98);
  platform.receiveShadow = true;
  group.add(platform);

  // Bright Yellow Tactile Safety Paving Strip (盲道) along platform front edge
  const tactileMat = new THREE.MeshStandardMaterial({
    color: '#d9b53b',
    roughness: 0.65,
    metalness: 0.05,
  });
  const tactileStrip = new THREE.Mesh(new THREE.BoxGeometry(stationLen - 0.4, 0.03, 0.28), tactileMat);
  tactileStrip.position.set(stationCenterX, -4.87, 0.24);
  group.add(tactileStrip);

  // Dark-wood Suzhou Waiting Benches & Commuters on Platform
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: '#5c3f2c', roughness: 0.72 });
  for (const bx of [-9.5, -2.2, 2.8]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.10, 0.44), benchWoodMat);
    bench.position.set(bx, -4.46, -2.55);
    group.add(bench);
    for (const lx of [-0.62, 0.62]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.40, 0.36), ebonyMat);
      leg.position.set(bx + lx, -4.68, -2.55);
      group.add(leg);
    }
  }

  // Subtle Suzhou Platform Pillars with Emerald Accent Bands (spaced cleanly to never block signage)
  const emeraldMat = new THREE.MeshStandardMaterial({
    color: '#1f8e6b',
    roughness: 0.38,
    metalness: 0.22,
  });
  for (const px of [-12.2, -3.5, 4.4]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.85, 0.36), platformMat);
    col.position.set(px, -2.96, -3.25);
    group.add(col);
    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.22, 0.39), emeraldMat);
    ring.position.set(px, -3.55, -3.25);
    group.add(ring);
  }

  // 8 Miniature Commuters waiting along the station platform
  const commuterColors = ['#344452', '#4a3d39', '#2b4a46', '#564d42', '#3a424d', '#61413a', '#2f3d47', '#4b4b52'];
  const commuterXs = [-10.4, -8.8, -5.4, -1.6, 0.8, 2.2, 3.1, 4.1];
  commuterXs.forEach((cx, idx) => {
    const cg = new THREE.Group();
    const z = idx % 3 === 0 ? -1.45 : -0.45;
    cg.position.set(cx, -4.86, z);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.11, 0.56, 8),
      new THREE.MeshStandardMaterial({ color: commuterColors[idx], roughness: 0.82 })
    );
    body.position.y = 0.32;
    cg.add(body);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#d8b798', roughness: 0.78 })
    );
    head.position.y = 0.68;
    cg.add(head);
    group.add(cg);
  });

  // Subterranean Trackbed & Steel Rails (Z centerline = +2.35, Y = -5.80)
  const trackZ = 2.35;
  const railMat = new THREE.MeshStandardMaterial({ color: '#99a3ad', roughness: 0.32, metalness: 0.84 });
  for (const rz of [-0.46, 0.46]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.08, 0.06), railMat);
    rail.position.set(-3.4, -5.78, trackZ + rz);
    group.add(rail);
  }
  // Concrete sleeper ties along trackbed
  for (let sx = -13.2; sx <= 5.8; sx += 0.65) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.45), darkConcreteMat);
    tie.position.set(sx, -5.82, trackZ);
    group.add(tie);
  }

  // ---------------------------------------------------------------------------
  // 4. Articulated White-and-Emerald Suzhou Metro Train (苏州轨交绿白列车)
  // ---------------------------------------------------------------------------
  const metroGroup = new THREE.Group();
  metroGroup.position.set(-4.0, -5.70, trackZ);
  group.add(metroGroup);

  const metroWhiteMat = new THREE.MeshStandardMaterial({
    color: '#dce3e1',
    roughness: 0.32,
    metalness: 0.24,
    clippingPlanes: subwayClipPlanes,
  });
  const metroEmeraldMat = new THREE.MeshStandardMaterial({
    color: '#1b8e69',
    roughness: 0.35,
    metalness: 0.22,
    clippingPlanes: subwayClipPlanes,
  });
  const metroDarkMat = new THREE.MeshStandardMaterial({
    color: '#1d242b',
    roughness: 0.22,
    metalness: 0.55,
    clippingPlanes: subwayClipPlanes,
  });
  const metroWinMat = new THREE.MeshStandardMaterial({
    color: '#f2d9a2',
    emissive: new THREE.Color('#ebb86c'),
    emissiveIntensity: 0.88,
    roughness: 0.28,
    clippingPlanes: subwayClipPlanes,
  });
  const metroHeadlightMat = new THREE.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: new THREE.Color('#ffe5a8'),
    emissiveIntensity: 1.45,
    roughness: 0.2,
    clippingPlanes: subwayClipPlanes,
  });
  const metroTailMat = new THREE.MeshStandardMaterial({
    color: '#ff6464',
    emissive: new THREE.Color('#f03232'),
    emissiveIntensity: 1.45,
    roughness: 0.2,
    clippingPlanes: subwayClipPlanes,
  });

  function createMetroCar(len: number, noseDir: -1 | 0 | 1): THREE.Group {
    const cg = new THREE.Group();
    const w = 1.68;
    const h = 1.95;

    // Main white aluminum body
    const shell = new THREE.Mesh(new THREE.BoxGeometry(len, h, w), metroWhiteMat);
    shell.position.y = h * 0.5 + 0.14;
    cg.add(shell);

    // Signature Suzhou Rail Transit Emerald-Green waist stripe & roof accent
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.24, w + 0.025), metroEmeraldMat);
    stripe.position.y = 0.78;
    cg.add(stripe);

    const roofLine = new THREE.Mesh(new THREE.BoxGeometry(len + 0.01, 0.12, w * 0.94), metroEmeraldMat);
    roofLine.position.y = h + 0.15;
    cg.add(roofLine);

    // Recessed warm illuminated passenger windows & sliding door frames on both sides
    for (const sz of [-1, 1]) {
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(len * 0.92, 0.62, 0.03), metroDarkMat);
      fascia.position.set(0, 1.38, sz * (w * 0.5 + 0.005));
      cg.add(fascia);

      for (let wi = 0; wi < 4; wi++) {
        const wx = -len * 0.34 + (wi / 3) * (len * 0.68);
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.44), metroWinMat);
        win.position.set(wx, 1.38, sz * (w * 0.5 + 0.025));
        if (sz < 0) win.rotation.y = Math.PI;
        cg.add(win);
      }
    }

    // Dark bogies underneath
    for (const bx of [-len * 0.3, len * 0.3]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, w * 0.72), metroDarkMat);
      bogie.position.set(bx, 0.12, 0);
      cg.add(bogie);
    }

    // Rounded aerodynamic cab nose on end cars
    if (noseDir !== 0) {
      const noseX = noseDir * (len * 0.5);
      const cab = new THREE.Mesh(
        new THREE.CylinderGeometry(w * 0.48, w * 0.50, h * 0.94, 14, 1, false, 0, Math.PI),
        metroWhiteMat
      );
      cab.rotation.y = noseDir > 0 ? 0 : Math.PI;
      cab.scale.set(0.72, 1.0, 1.0);
      cab.position.set(noseX, h * 0.5 + 0.14, 0);
      cg.add(cab);

      // Emerald curved cab belt & dark cockpit windshield
      const cabBelt = new THREE.Mesh(
        new THREE.CylinderGeometry(w * 0.495, w * 0.505, 0.24, 14, 1, false, 0, Math.PI),
        metroEmeraldMat
      );
      cabBelt.rotation.y = noseDir > 0 ? 0 : Math.PI;
      cabBelt.scale.set(0.73, 1.0, 1.0);
      cabBelt.position.set(noseX, 0.78, 0);
      cg.add(cabBelt);

      const wind = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, w * 0.76), metroDarkMat);
      wind.position.set(noseX + noseDir * 0.42, 1.46, 0);
      wind.rotation.z = noseDir * 0.16;
      cg.add(wind);

      // Headlights (+X nose) / Red tail markers (-X nose)
      const lampMat = noseDir > 0 ? metroHeadlightMat : metroTailMat;
      for (const lz of [-0.46, 0.46]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.12, 0.22), lampMat);
        lamp.position.set(noseX + noseDir * 0.54, 0.78, lz);
        cg.add(lamp);
      }
    }

    return cg;
  }

  // 3-car articulated Suzhou Metro (length ~11.6m)
  const mCarCenter = createMetroCar(3.5, 0);
  metroGroup.add(mCarCenter);
  const mCarLead = createMetroCar(3.5, 1);
  mCarLead.position.x = 3.74;
  metroGroup.add(mCarLead);
  const mCarTail = createMetroCar(3.5, -1);
  mCarTail.position.x = -3.74;
  metroGroup.add(mCarTail);

  for (const bx of [-1.87, 1.87]) {
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.78, 1.44), metroDarkMat);
    bellows.position.set(bx, 1.10, 0);
    metroGroup.add(bellows);
  }

  // ---------------------------------------------------------------------------
  // 5. Ancient vs. Modern Geological Foundation Cutaway (X = +5.6..+13.6)
  //    Left of divide: Modern Shield-Tunnel Concrete Liner Segments (现代盾构管片)
  //    Right of divide: Ancient Song/Ming Submerged Pine Timber Pilings (传统松木桩基础)
  // ---------------------------------------------------------------------------
  const shieldMat = new THREE.MeshStandardMaterial({
    map: textures.shieldSegmentColor,
    roughness: 0.74,
    metalness: 0.10,
  });

  // Exposed Modern Shield-Tunnel Ring Segments (X = +5.6..+8.4) centered on trackZ = +2.35
  {
    const tunnelCenterY = -3.45;
    const outerR = 2.45;
    const innerR = 2.02;

    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const ringHole = new THREE.Path();
    ringHole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    ringShape.holes.push(ringHole);

    // 4 consecutive bolted shield-tunnel rings emerging out of the clay bore!
    for (let r = 0; r < 4; r++) {
      const ringGeo = new THREE.ExtrudeGeometry(ringShape, {
        depth: 0.66,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.015,
        bevelSegments: 1,
        curveSegments: 24,
      });
      ringGeo.rotateY(Math.PI * 0.5);
      const ringMesh = new THREE.Mesh(ringGeo, shieldMat);
      ringMesh.position.set(5.65 + r * 0.72, tunnelCenterY, trackZ);
      ringMesh.castShadow = true;
      ringMesh.receiveShadow = true;
      group.add(ringMesh);
    }

    // Dark recessed tunnel interior bore depth inside the shield ring so train vanishes into authentic tunnel darkness!
    const boreDark = new THREE.Mesh(
      new THREE.CylinderGeometry(innerR - 0.04, innerR - 0.04, 2.8, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: '#14191e', roughness: 0.92, side: THREE.BackSide })
    );
    boreDark.rotation.z = Math.PI * 0.5;
    boreDark.position.set(7.1, tunnelCenterY, trackZ);
    group.add(boreDark);

    const boreBackCap = new THREE.Mesh(
      new THREE.CircleGeometry(innerR - 0.04, 20),
      new THREE.MeshStandardMaterial({ color: '#0d1115', roughness: 0.95 })
    );
    boreBackCap.rotation.y = -Math.PI * 0.5;
    boreBackCap.position.set(8.45, tunnelCenterY, trackZ);
    group.add(boreBackCap);
  }

  // Ancient Song/Ming Submerged Pine Timber Pilings (传统松木桩基础) at X = +8.8..+13.3, Z = +5.6..+8.6
  // Directly supporting the East Canal Bank & Waterside Suzhou Pavilion overhead!
  {
    const timberMat = new THREE.MeshStandardMaterial({
      map: textures.woodDarkColor,
      color: '#8f6948',
      roughness: 0.84,
      metalness: 0.02,
    });
    const timberWetMat = new THREE.MeshStandardMaterial({
      map: textures.woodDarkColor,
      color: '#6d4e34',
      roughness: 0.80,
      metalness: 0.04,
    });
    const stoneFootMat = new THREE.MeshStandardMaterial({
      map: textures.quayStoneColor,
      color: '#8f9699',
      roughness: 0.82,
    });

    // 42 staggered cylindrical pine timber stakes driven deep into soft Jiangnan clay
    const rowsZ = [5.95, 6.55, 7.15, 7.75, 8.35];
    for (let r = 0; r < rowsZ.length; r++) {
      const count = 8;
      for (let i = 0; i < count; i++) {
        const px = 8.95 + i * 0.57 + (r % 2) * 0.22 + (rand() - 0.5) * 0.08;
        const pz = rowsZ[r] + (rand() - 0.5) * 0.12;
        const rad = 0.115 + rand() * 0.032;
        const len = 3.75 + rand() * 0.65;
        const stake = new THREE.Mesh(
          new THREE.CylinderGeometry(rad, rad * 0.82, len, 8),
          r % 2 === 0 ? timberMat : timberWetMat
        );
        stake.position.set(px, -1.62 - len * 0.5, pz);
        stake.rotation.z = (rand() - 0.5) * 0.05;
        stake.rotation.x = (rand() - 0.5) * 0.05;
        stake.castShadow = true;
        group.add(stake);
      }
    }

    // Horizontal Timber Cross-Sleepers (睡木 / 地龙木) capping the pine pile cluster
    for (const sz of [6.15, 7.15, 8.15]) {
      const sleeper = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.24, 0.34), timberMat);
      sleeper.position.set(11.15, -1.52, sz);
      sleeper.castShadow = true;
      group.add(sleeper);
    }
    for (const sx of [9.2, 10.5, 11.8, 13.1]) {
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.20, 2.75), timberWetMat);
      crossBeam.position.set(sx, -1.32, 7.15);
      group.add(crossBeam);
    }

    // Stacked Heavy Bluestone Masonry Footing Courses (条石驳岸基础) transferring load from Tier 0!
    for (let course = 0; course < 2; course++) {
      const blocks = 6;
      for (let b = 0; b < blocks; b++) {
        const blk = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.36, 2.85), stoneFootMat);
        blk.position.set(9.18 + b * 0.78, -1.04 + course * 0.39, 7.15);
        blk.receiveShadow = true;
        group.add(blk);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Crystal-Clear Anti-Reflective Fresnel Acrylic Cutaway Frame (NO transmission!)
  // ---------------------------------------------------------------------------
  const acrylicMat = createAcrylicMaterial();
  const caseH = 5.65;
  const caseY = -3.32;

  // Front subtle anti-reflective acrylic pane (center >95% crystal clear, crisp beveled Fresnel edge!)
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(27.64, caseH), acrylicMat);
  frontGlass.position.set(0, caseY, 9.22);
  group.add(frontGlass);

  // Left & Right side acrylic panes
  for (const sx of [-1, 1]) {
    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(18.44, caseH), acrylicMat);
    sideGlass.rotation.y = Math.PI * 0.5;
    sideGlass.position.set(sx * 13.82, caseY, 0);
    group.add(sideGlass);
  }

  // Slim Mitered Brushed-Brass Cutaway Corner Pillars & Top/Bottom Lip Trim
  for (const [cx, cz] of [
    [-13.82, 9.22],
    [13.82, 9.22],
    [-13.82, -9.22],
    [13.82, -9.22],
  ]) {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.10, caseH + 0.08, 0.10), brassMat);
    corner.position.set(cx, caseY, cz);
    group.add(corner);
  }
  const frontLipTop = new THREE.Mesh(new THREE.BoxGeometry(27.72, 0.06, 0.08), brassMat);
  frontLipTop.position.set(0, -0.49, 9.22);
  group.add(frontLipTop);

  return {
    group,
    plinthGroup,
    update(time, convergencePhase) {
      let metroX: number;
      let stationStatus = '平江路站 · 运行中';

      if (convergencePhase !== null) {
        // Smooth ease-in-out glide into 平江路站, centered dramatically at X = -4.2 at phase = 0.5!
        const eased =
          convergencePhase < 0.5
            ? 2 * convergencePhase * convergencePhase
            : 1 - Math.pow(-2 * convergencePhase + 2, 2) * 0.5;
        metroX = THREE.MathUtils.lerp(-16.5, 8.2, eased);
        if (Math.abs(convergencePhase - 0.5) < 0.18) {
          stationStatus = '平江路站 · 到站交汇';
        }
      } else {
        // Cyclic station stop & departure: enter -> dwell smoothly at X = -4.2 -> depart into shield bore!
        const cycle = (time * 0.078 + 0.42) % 1.0;
        if (cycle < 0.34) {
          const u = cycle / 0.34;
          const easeOut = 1 - Math.pow(1 - u, 3);
          metroX = THREE.MathUtils.lerp(-18.5, -4.2, easeOut);
          stationStatus = '平江路站 · 进站';
        } else if (cycle < 0.66) {
          metroX = -4.2;
          stationStatus = '平江路站 · 停靠上下客';
        } else {
          const u = (cycle - 0.66) / 0.34;
          const easeIn = u * u * u;
          metroX = THREE.MathUtils.lerp(-4.2, 12.0, easeIn);
          stationStatus = '穿湖盾构区间 · 出站';
        }
      }

      metroGroup.position.x = metroX;
      return { metroX, stationStatus };
    },
  };
}
