import * as THREE from 'three';
import {
  createConcreteTexture,
  createControlPanelTexture,
  createDoNotAnswerTexture,
  createOscilloscopeTexture,
  createTrajectoryBoardTexture,
} from '../textures';
import {
  createAcrylicCutawayMaterial,
  createKlystronPlasmaMaterial,
} from '../shaders';
import type { WeatherMode } from '../types';

export interface BunkerRig {
  group: THREE.Group;
  update: (time: number, surge: number, weather: WeatherMode) => void;
  worldAnchors: {
    controlRoom: THREE.Object3D;
    klystronVault: THREE.Object3D;
    waveguideShaft: THREE.Object3D;
  };
}

export function buildBunkerCutaway(): BunkerRig {
  const group = new THREE.Group();
  group.name = 'UndergroundBunkerCutaway';

  const concreteTex = createConcreteTexture();
  const doNotAnswerTex = createDoNotAnswerTexture();
  const trajectoryTex = createTrajectoryBoardTexture();
  const oscGreenTex = createOscilloscopeTexture('green');
  const oscAmberTex = createOscilloscopeTexture('amber');
  const oscSpecTex = createOscilloscopeTexture('spectrum');
  const panelTex = createControlPanelTexture();

  // Shared materials
  const wallMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    color: '#6b706d',
    roughness: 0.86,
    metalness: 0.08,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#343b3d',
    roughness: 0.72,
    metalness: 0.22,
  });
  const steelDarkMat = new THREE.MeshStandardMaterial({
    color: '#283038',
    roughness: 0.42,
    metalness: 0.76,
  });
  const consoleSteelMat = new THREE.MeshStandardMaterial({
    color: '#3c4a46', // Classic 1970s Chinese military equipment olive-slate
    roughness: 0.52,
    metalness: 0.48,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: '#c97848',
    roughness: 0.28,
    metalness: 0.88,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: '#d9d5cb',
    roughness: 0.34,
    metalness: 0.06,
  });
  const redPaintMat = new THREE.MeshStandardMaterial({
    color: '#b83226',
    roughness: 0.45,
    metalness: 0.3,
  });
  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: '#25523b', // Vintage green enamel industrial lamp shade
    roughness: 0.36,
    metalness: 0.45,
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: '#ffe3b3',
    emissive: '#ffab4c',
    emissiveIntensity: 1.55,
    roughness: 0.2,
  });

  // ── 1. BUNKER SHELL (Floor, Ceiling, Back Wall, Bulkhead Divider) ──
  const floor = new THREE.Mesh(new THREE.BoxGeometry(13.9, 0.16, 5.9), floorMat);
  floor.position.set(0, -4.34, 0.52);
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(13.9, 0.2, 5.9), wallMat);
  ceiling.position.set(0, -0.56, 0.52);
  group.add(ceiling);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(13.9, 3.82, 0.24), wallMat);
  backWall.position.set(0, -2.45, -2.35);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Concrete structural ceiling ribs
  for (let x = -6.0; x <= 6.0; x += 2.4) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 5.7), wallMat);
    beam.position.set(x, -0.74, 0.52);
    group.add(beam);
  }

  // Heavy reinforced blast bulkhead dividing Control Hall (left) & Klystron Vault (right)
  const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.74, 5.78), wallMat);
  bulkhead.position.set(1.12, -2.45, 0.52);
  bulkhead.castShadow = true;
  bulkhead.receiveShadow = true;
  group.add(bulkhead);

  // Circular steel blast door set into the bulkhead (visible on left face)
  const blastDoorRim = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.52, 24), steelDarkMat);
  blastDoorRim.rotation.z = Math.PI / 2;
  blastDoorRim.position.set(1.12, -3.1, 1.35);
  group.add(blastDoorRim);

  const blastWheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 10, 20), redPaintMat);
  blastWheel.rotation.y = Math.PI / 2;
  blastWheel.position.set(0.84, -3.1, 1.35);
  group.add(blastWheel);

  // ── 2. LEFT CHAMBER: 1970s RED COAST MAIN CONTROL HALL (红岸主控大厅) ──
  // Huge wall-mounted Stellar Trajectory Plotting Board (太阳增益发射轨道图)
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(4.65, 1.88, 0.14), steelDarkMat);
  boardFrame.position.set(-2.55, -2.72, -2.14);
  group.add(boardFrame);

  const trajectoryMat = new THREE.MeshStandardMaterial({
    map: trajectoryTex,
    emissiveMap: trajectoryTex,
    emissive: new THREE.Color('#6fe0d4'),
    emissiveIntensity: 0.78,
    roughness: 0.35,
    metalness: 0.1,
  });
  const trajectoryMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.48, 1.74), trajectoryMat);
  trajectoryMesh.position.set(-2.55, -2.72, -2.06);
  group.add(trajectoryMesh);

  // Iconic Blinking Crimson Warning Lightbox: 不要回答！不要回答！不要回答！
  // Positioned cleanly below the ceiling lintel so it is 100% legible even from the 3/4 Hero view!
  const alertBoxFrame = new THREE.Mesh(new THREE.BoxGeometry(4.68, 0.94, 0.18), steelDarkMat);
  alertBoxFrame.position.set(-2.55, -1.26, -2.06);
  alertBoxFrame.rotation.x = 0.08;
  group.add(alertBoxFrame);

  const doNotAnswerMat = new THREE.MeshStandardMaterial({
    map: doNotAnswerTex,
    emissiveMap: doNotAnswerTex,
    emissive: new THREE.Color('#ff422e'),
    emissiveIntensity: 1.35,
    roughness: 0.28,
    metalness: 0.08,
  });
  const doNotAnswerMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.52, 0.84), doNotAnswerMat);
  doNotAnswerMesh.position.set(-2.55, -1.26, -1.96);
  doNotAnswerMesh.rotation.x = 0.08;
  group.add(doNotAnswerMesh);

  // Curved 1970s Steel Console Banks (3 angled bays with CRT oscilloscopes & dials)
  const oscTextures = [oscGreenTex, oscAmberTex, oscSpecTex];
  const oscColors = ['#52ff9a', '#ffaa44', '#65f5a8'];
  const oscMats: THREE.MeshStandardMaterial[] = [];

  const consoleConfigs: [number, number, number][] = [
    [-4.35, 0.32, 0.34],
    [-2.55, -0.05, 0.0],
    [-0.75, 0.32, -0.34],
  ];

  consoleConfigs.forEach(([cx, cz, rotY], idx) => {
    const bay = new THREE.Group();
    bay.position.set(cx, -4.26, cz);
    bay.rotation.y = rotY;

    // Lower desk cabinet
    const baseCab = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.88, 0.92), consoleSteelMat);
    baseCab.position.set(0, 0.44, 0);
    baseCab.castShadow = true;
    baseCab.receiveShadow = true;
    bay.add(baseCab);

    // Sloped control switch desk top
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.16, 0.66), consoleSteelMat);
    deskTop.position.set(0, 0.92, 0.16);
    deskTop.rotation.x = 0.24;
    bay.add(deskTop);

    const panelFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 0.56),
      new THREE.MeshStandardMaterial({
        map: panelTex,
        emissiveMap: panelTex,
        emissive: new THREE.Color('#ff9d48'),
        emissiveIntensity: 0.25,
        roughness: 0.48,
      })
    );
    panelFace.position.set(0, 1.01, 0.18);
    panelFace.rotation.x = -Math.PI / 2 + 0.24;
    bay.add(panelFace);

    // Upper CRT monitor hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.82, 0.58), consoleSteelMat);
    hood.position.set(0, 1.34, -0.18);
    hood.castShadow = true;
    bay.add(hood);

    // Glowing CRT screen facing forward-up toward viewer & operator
    const oscMat = new THREE.MeshStandardMaterial({
      map: oscTextures[idx],
      emissiveMap: oscTextures[idx],
      emissive: new THREE.Color(oscColors[idx]),
      emissiveIntensity: 1.05,
      roughness: 0.24,
      metalness: 0.12,
    });
    oscMats.push(oscMat);
    const crt = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.62), oscMat);
    crt.position.set(0, 1.36, 0.12);
    bay.add(crt);

    // Center bay gets the iconic red emergency transmit lever (发射总闸)
    if (idx === 1) {
      const leverSlot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.32), steelDarkMat);
      leverSlot.position.set(0, 1.04, 0.28);
      bay.add(leverSlot);
      const leverStick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 8), steelDarkMat);
      leverStick.position.set(0, 1.18, 0.28);
      leverStick.rotation.x = -0.35;
      bay.add(leverStick);
      const leverKnob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), redPaintMat);
      leverKnob.position.set(0, 1.33, 0.22);
      bay.add(leverKnob);
    }

    // Vintage steel swivel operator stool in front
    const chairPed = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.22, 0.56, 10), steelDarkMat);
    chairPed.position.set(0, 0.28, 0.92);
    bay.add(chairPed);
    const chairSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 14), redPaintMat);
    chairSeat.position.set(0, 0.58, 0.92);
    bay.add(chairSeat);

    group.add(bay);
  });

  // Foreground Supervisor Desk with glowing desk lamp & red telephone
  const supDesk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 0.92), consoleSteelMat);
  supDesk.position.set(-2.55, -3.86, 2.25);
  supDesk.castShadow = true;
  supDesk.receiveShadow = true;
  group.add(supDesk);

  const deskLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.06, 12), steelDarkMat);
  deskLampBase.position.set(-1.85, -3.44, 2.22);
  group.add(deskLampBase);
  const deskLampShade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.16, 14), lampShadeMat);
  deskLampShade.position.set(-1.85, -3.14, 2.22);
  group.add(deskLampShade);
  const deskLampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), lampBulbMat);
  deskLampGlow.position.set(-1.85, -3.22, 2.22);
  group.add(deskLampGlow);

  // Vintage Reel-to-Reel Magnetic Tape Cabinets along the left wall (X = -6.32)
  const reelMeshes: THREE.Mesh[] = [];
  const reelMat = new THREE.MeshStandardMaterial({
    color: '#b8c0c8',
    metalness: 0.78,
    roughness: 0.28,
  });
  const ledRedMat = new THREE.MeshStandardMaterial({
    color: '#ff3a2c',
    emissive: '#ff3222',
    emissiveIntensity: 1.8,
  });
  const ledGreenMat = new THREE.MeshStandardMaterial({
    color: '#46f08e',
    emissive: '#3ae882',
    emissiveIntensity: 1.5,
  });

  for (let i = 0; i < 3; i++) {
    const rz = -1.35 + i * 1.48;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.75, 1.18), consoleSteelMat);
    cab.position.set(-6.35, -2.88, rz);
    cab.castShadow = true;
    group.add(cab);

    // Dark recessed tape deck face
    const deckFace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 0.96), steelDarkMat);
    deckFace.position.set(-5.91, -2.25, rz);
    group.add(deckFace);

    // Twin spinning aluminum magnetic tape reels
    for (const ro of [-0.24, 0.24]) {
      const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 18), reelMat);
      reel.rotation.z = Math.PI / 2;
      reel.position.set(-5.86, -2.18, rz + ro);
      group.add(reel);
      reelMeshes.push(reel);
    }

    // Status LEDs
    const led1 = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), i === 1 ? ledRedMat : ledGreenMat);
    led1.position.set(-5.89, -2.92, rz - 0.2);
    group.add(led1);
    const led2 = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), ledRedMat);
    led2.position.set(-5.89, -2.92, rz + 0.18);
    group.add(led2);
  }

  // Hanging Green-Enamel Industrial Caged Lamps flanking the Control Hall
  // Placed cleanly to the sides & high ceiling so the "不要回答！" lightbox has a 100% unobstructed sightline!
  for (const [lx, lz] of [
    [-5.15, 1.15],
    [0.05, 1.15],
  ] as const) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 6), steelDarkMat);
    cord.position.set(lx, -0.78, lz);
    group.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.20, 16, 1, true), lampShadeMat);
    shade.position.set(lx, -0.96, lz);
    group.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), lampBulbMat);
    bulb.position.set(lx, -1.05, lz);
    group.add(bulb);
  }

  // Warm tungsten interior point lights for Control Hall (rich moody cinema lighting)
  const ctrlLightMain = new THREE.PointLight('#ffaa55', 14.0, 11.5, 1.5);
  ctrlLightMain.position.set(-2.55, -1.55, 1.35);
  group.add(ctrlLightMain);

  const ctrlAlertLight = new THREE.PointLight('#ff3b28', 6.5, 7.5, 1.6);
  ctrlAlertLight.position.set(-2.55, -1.25, -1.25);
  group.add(ctrlAlertLight);

  // ── 3. RIGHT CHAMBER: 25 MW KLYSTRON & COOLING VAULT (25MW 速调管发射机房) ──
  const klystronPlasmaMats: THREE.ShaderMaterial[] = [];
  const klystronXs = [2.45, 4.10, 5.75];

  klystronXs.forEach((kx, idx) => {
    const kGroup = new THREE.Group();
    kGroup.position.set(kx, -4.26, 0.35);

    // Heavy bolted steel base plinth
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.42, 20), steelDarkMat);
    base.position.y = 0.21;
    base.castShadow = true;
    kGroup.add(base);

    // Copper cathode collector drum
    const lowerCopper = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.56, 24), copperMat);
    lowerCopper.position.y = 0.70;
    lowerCopper.castShadow = true;
    kGroup.add(lowerCopper);

    // Ribbed white-alumina ceramic high-voltage insulator stack
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.10, 24), ceramicMat);
      rib.position.y = 1.06 + r * 0.16;
      kGroup.add(rib);
    }

    // Glowing microwave plasma resonance chamber core
    const plasmaMat = createKlystronPlasmaMaterial();
    plasmaMat.uniforms.uPhase.value = idx * 2.1;
    klystronPlasmaMats.push(plasmaMat);
    const plasmaCore = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.92, 20), plasmaMat);
    plasmaCore.position.y = 2.08;
    kGroup.add(plasmaCore);

    // Protective dark-steel focusing solenoid cages around plasma core
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + Math.PI / 4;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.02, 8), steelDarkMat);
      rod.position.set(Math.cos(a) * 0.48, 2.08, Math.sin(a) * 0.48);
      kGroup.add(rod);
    }
    for (const cy of [1.72, 2.44]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.055, 10, 24), copperMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = cy;
      kGroup.add(ring);
    }

    // Upper copper anode collector & RF output flange
    const upperCopper = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.55, 0.52, 24), copperMat);
    upperCopper.position.y = 2.80;
    upperCopper.castShadow = true;
    kGroup.add(upperCopper);

    // Vertical copper rectangular waveguide feeder stub rising into ceiling collector bus
    const stub = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.65, 0.24), copperMat);
    stub.position.set(0, 3.35, -0.1);
    kGroup.add(stub);

    group.add(kGroup);
  });

  // Heavy Copper Waveguide Combiner Bus & Vertical Shaft Climbing Through Rock Ceiling Toward Radar Pedestal!
  const waveguideBus = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.30, 0.34), copperMat);
  waveguideBus.position.set(3.85, -0.98, 0.25);
  group.add(waveguideBus);

  // Dual heavy rectangular copper waveguides climbing right up out of the bunker top toward Tier 0 radar!
  for (const wz of [-0.08, 0.34]) {
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.25, 0.24), copperMat);
    riser.position.set(2.05, -0.45, wz);
    group.add(riser);

    // Flange collars along waveguide riser
    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.36), steelDarkMat);
    flange.position.set(2.05, -0.48, wz);
    group.add(flange);
  }

  // Pressurized Coolant Manifolds & Red Valve Handwheels along Klystron Back Wall
  const pipeMat = new THREE.MeshStandardMaterial({
    color: '#7a8a98',
    metalness: 0.72,
    roughness: 0.34,
  });
  for (const py of [-3.4, -2.75, -1.9]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 12), pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(4.1, py, -1.85);
    group.add(pipe);
  }
  for (const vx of [2.1, 3.6, 5.2, 6.2]) {
    const valve = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 16), redPaintMat);
    valve.position.set(vx, -2.75, -1.72);
    group.add(valve);
  }

  // Warm amber-violet Klystron Vault point light
  const klystronLight = new THREE.PointLight('#ff8f3e', 13.5, 11.0, 1.5);
  klystronLight.position.set(4.1, -1.8, 1.4);
  group.add(klystronLight);

  // ── 4. ANTI-REFLECTIVE FRESNEL ACRYLIC CUTAWAY PANE (NO transmission!) ──
  const acrylicMat = createAcrylicCutawayMaterial();
  const acrylicPane = new THREE.Mesh(new THREE.PlaneGeometry(13.86, 3.74), acrylicMat);
  acrylicPane.position.set(0, -2.45, 3.55);
  acrylicPane.renderOrder = 5;
  group.add(acrylicPane);

  // Slim dark-steel museum cutaway frame mullions around the glass
  const mullionTop = new THREE.Mesh(new THREE.BoxGeometry(14.1, 0.1, 0.14), steelDarkMat);
  mullionTop.position.set(0, -0.57, 3.55);
  group.add(mullionTop);
  const mullionBot = new THREE.Mesh(new THREE.BoxGeometry(14.1, 0.1, 0.14), steelDarkMat);
  mullionBot.position.set(0, -4.34, 3.55);
  group.add(mullionBot);
  for (const mx of [-6.95, 1.12, 6.95]) {
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.86, 0.14), steelDarkMat);
    mullionV.position.set(mx, -2.45, 3.55);
    group.add(mullionV);
  }

  // World-space anchor nodes for CAD callouts
  const anchorControl = new THREE.Object3D();
  anchorControl.position.set(-2.55, -2.2, 0.6);
  group.add(anchorControl);

  const anchorKlystron = new THREE.Object3D();
  anchorKlystron.position.set(4.1, -2.2, 0.5);
  group.add(anchorKlystron);

  const anchorWaveguide = new THREE.Object3D();
  anchorWaveguide.position.set(2.05, -0.5, 0.15);
  group.add(anchorWaveguide);

  function update(time: number, surge: number, weather: WeatherMode): void {
    // Spin vintage magnetic tape reels smoothly
    for (let i = 0; i < reelMeshes.length; i++) {
      reelMeshes[i].rotation.x = time * (1.2 + (i % 2) * 0.35 + surge * 1.4);
    }

    // Blinking crimson "不要回答！不要回答！不要回答！" lightbox!
    const blinkFreq = weather === 'blizzard' ? 4.4 : 2.6;
    const blink = 0.5 + 0.5 * Math.sin(time * (blinkFreq + surge * 6.0));
    const alertBoost = 0.85 + blink * 0.65 + surge * 1.15;
    doNotAnswerMat.emissiveIntensity = alertBoost;
    ctrlAlertLight.intensity = 4.2 + blink * 4.5 + surge * 7.0;

    // Subtle CRT waveform luminance flicker
    for (let i = 0; i < oscMats.length; i++) {
      oscMats[i].emissiveIntensity = 0.95 + 0.14 * Math.sin(time * 5.2 + i * 1.8) + surge * 0.35;
    }

    // Update 25 MW Klystron plasma cores
    for (const pm of klystronPlasmaMats) {
      pm.uniforms.uTime.value = time;
      pm.uniforms.uSurge.value = surge;
    }
    klystronLight.intensity = 12.5 + Math.sin(time * 3.8) * 1.6 + surge * 9.5;
  }

  return {
    group,
    update,
    worldAnchors: {
      controlRoom: anchorControl,
      klystronVault: anchorKlystron,
      waveguideShaft: anchorWaveguide,
    },
  };
}
