import * as THREE from 'three';
import type { SongTextures } from './textures';
import { createBoatWakeMaterial } from './shaders';
import { BRIDGE_CENTER_Z } from './bridge';

export interface SongShipAssembly {
  root: THREE.Group;
  bowLight: THREE.PointLight;
  getBoatZ: () => number;
  getMastFold: () => number;
  setBoatZ: (z: number) => void;
  update: (time: number, dt: number, speedMultiplier: number, lanternStrength: number) => void;
}

export function createSongMerchantShip(textures: SongTextures): SongShipAssembly {
  const root = new THREE.Group();
  // Ship sails along canal center X = 0.0 heading toward -Z (from +Z to -Z under the Rainbow Bridge)
  let boatZ = 5.4;
  let mastFold = 0;

  const hullGroup = new THREE.Group();
  root.add(hullGroup);

  const hullWoodMat = new THREE.MeshStandardMaterial({
    map: textures.walnutWood,
    color: '#6b472b',
    roughness: 0.78,
    metalness: 0.05,
  });
  const deckWoodMat = new THREE.MeshStandardMaterial({
    map: textures.deckPlanks,
    color: '#a37b52',
    roughness: 0.82,
    metalness: 0.03,
  });
  const trimWoodMat = new THREE.MeshStandardMaterial({
    color: '#3c2516',
    roughness: 0.84,
    metalness: 0.04,
  });
  const bambooMat = new THREE.MeshStandardMaterial({
    map: textures.bambooRoof,
    color: '#b89a6a',
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    map: textures.sailCanvas,
    color: '#cfc0a0',
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const pennantMat = new THREE.MeshStandardMaterial({
    color: '#a63628',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const cabinWindowMat = new THREE.MeshStandardMaterial({
    map: textures.latticeWindow,
    color: '#f0c888',
    emissive: new THREE.Color('#ff9d3e'),
    emissiveIntensity: 1.35,
    roughness: 0.5,
  });
  const bowLanternMat = new THREE.MeshStandardMaterial({
    color: '#ffe0a8',
    emissive: new THREE.Color('#ffa23c'),
    emissiveIntensity: 1.75,
    roughness: 0.35,
  });

  // -------------------------------------------------------------------------
  // 1. SCULPTED SONG RIVERBOAT HULL (Lofted cross-sections along Z in [-3.8, +3.8])
  // Bow is at -Z (heading into the Rainbow Bridge!), Stern is at +Z
  // -------------------------------------------------------------------------
  const hullSections: Array<{ z: number; halfW: number; bottomY: number; topY: number }> = [
    { z: -3.85, halfW: 0.52, bottomY: 0.16, topY: 0.88 }, // Upturned flat Song river bow (方头翘首)
    { z: -2.80, halfW: 0.92, bottomY: -0.24, topY: 0.64 },
    { z: -1.40, halfW: 1.08, bottomY: -0.32, topY: 0.56 },
    { z: 0.20, halfW: 1.08, bottomY: -0.32, topY: 0.56 },
    { z: 1.80, halfW: 1.00, bottomY: -0.26, topY: 0.62 },
    { z: 3.10, halfW: 0.82, bottomY: -0.10, topY: 0.78 },
    { z: 3.85, halfW: 0.66, bottomY: 0.14, topY: 0.94 }, // Raised stern transom (尾楼)
  ];

  // Build hull outer shell geometry from lofted rings
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringPts = 6; // Left top -> Left chine -> Bottom left -> Bottom right -> Right chine -> Right top
  hullSections.forEach((sec, si) => {
    const vCoord = si / (hullSections.length - 1);
    const chineW = sec.halfW * 0.82;
    const chineY = sec.bottomY + (sec.topY - sec.bottomY) * 0.28;
    const pts: Array<[number, number, number]> = [
      [-sec.halfW, sec.topY, sec.z],
      [-chineW, chineY, sec.z],
      [-chineW * 0.65, sec.bottomY, sec.z],
      [chineW * 0.65, sec.bottomY, sec.z],
      [chineW, chineY, sec.z],
      [sec.halfW, sec.topY, sec.z],
    ];
    pts.forEach((p, pi) => {
      positions.push(p[0], p[1], p[2]);
      uvs.push(pi / (ringPts - 1), vCoord * 2.0);
    });
  });

  for (let si = 0; si < hullSections.length - 1; si++) {
    for (let pi = 0; pi < ringPts - 1; pi++) {
      const a = si * ringPts + pi;
      const b = a + 1;
      const c = (si + 1) * ringPts + pi;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setIndex(indices);
  hullGeo.computeVertexNormals();
  const hullMesh = new THREE.Mesh(hullGeo, hullWoodMat);
  hullMesh.material = hullWoodMat;
  hullWoodMat.side = THREE.DoubleSide;
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  hullGroup.add(hullMesh);

  // Flat bow & stern transom end-plates
  const bowPlate = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.72, 0.14), trimWoodMat);
  bowPlate.position.set(0, 0.52, -3.82);
  bowPlate.rotation.x = 0.28;
  hullGroup.add(bowPlate);

  const sternPlate = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.80, 0.14), trimWoodMat);
  sternPlate.position.set(0, 0.54, 3.82);
  sternPlate.rotation.x = -0.22;
  hullGroup.add(sternPlate);

  // Main wooden planked deck & gunwale rails
  const deckSlab = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.10, 6.95), deckWoodMat);
  deckSlab.position.set(0, 0.50, 0.05);
  deckSlab.receiveShadow = true;
  hullGroup.add(deckSlab);

  for (const side of [-1, 1]) {
    const gunwale = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 6.75), trimWoodMat);
    gunwale.position.set(side * 1.01, 0.62, 0.05);
    hullGroup.add(gunwale);
  }

  // -------------------------------------------------------------------------
  // 2. ARCHED WOVEN-BAMBOO CABIN (竹篷船舱) & WARM GLOWING INTERIOR
  // -------------------------------------------------------------------------
  const cabinLen = 3.25;
  const cabinZ = 0.65;
  const cabinRadius = 0.96;

  // Curved arched bamboo roof shell
  const roofGeo = new THREE.CylinderGeometry(
    cabinRadius,
    cabinRadius,
    cabinLen,
    18,
    1,
    true,
    -Math.PI * 0.48,
    Math.PI * 0.96
  );
  roofGeo.rotateZ(Math.PI * 0.5);
  roofGeo.rotateY(Math.PI * 0.5);
  const cabinRoof = new THREE.Mesh(roofGeo, bambooMat);
  cabinRoof.scale.set(1.0, 0.86, 1.0);
  cabinRoof.position.set(0, 0.92, cabinZ);
  cabinRoof.castShadow = true;
  cabinRoof.receiveShadow = true;
  hullGroup.add(cabinRoof);

  // Dark arched wooden ribs over bamboo cabin
  for (let i = 0; i <= 4; i++) {
    const rz = cabinZ - cabinLen * 0.5 + (i / 4) * cabinLen;
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(cabinRadius * 0.99, 0.035, 6, 18, Math.PI * 0.95),
      trimWoodMat
    );
    rib.scale.set(1.0, 0.86, 1.0);
    rib.position.set(0, 0.92, rz);
    hullGroup.add(rib);
  }

  // Cabin wooden side bulkheads with warm glowing Song lattice windows
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, cabinLen - 0.12), hullWoodMat);
    sideWall.position.set(side * 0.90, 0.78, cabinZ);
    hullGroup.add(sideWall);

    // 2 warm lattice windows per side
    for (const wz of [cabinZ - 0.75, cabinZ + 0.75]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.34, 0.68), cabinWindowMat);
      win.position.set(side * 0.91, 0.82, wz);
      hullGroup.add(win);
    }
  }

  // Cabin front & rear gable walls with warm glowing doorway
  for (const endSide of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.12, 0.08), hullWoodMat);
    wall.position.set(0, 1.06, cabinZ + endSide * (cabinLen * 0.5 - 0.04));
    hullGroup.add(wall);
  }
  const frontDoorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.86, 0.11), cabinWindowMat);
  frontDoorGlow.position.set(0, 0.96, cabinZ - cabinLen * 0.5 + 0.02);
  hullGroup.add(frontDoorGlow);

  // Cargo crates & celadon wine jars on foredeck
  const crateMat = new THREE.MeshStandardMaterial({ color: '#8f6b43', roughness: 0.88 });
  const jarMat = new THREE.MeshStandardMaterial({ color: '#5f766d', roughness: 0.45 });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.52), crateMat);
  crate.position.set(-0.42, 0.72, -2.45);
  crate.castShadow = true;
  hullGroup.add(crate);

  for (const [jx, jz] of [[0.44, -2.50], [0.46, -2.18], [0.22, -2.36]]) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 0.28, 8), jarMat);
    jar.position.set(jx, 0.68, jz);
    hullGroup.add(jar);
  }

  // -------------------------------------------------------------------------
  // 3. GLOWING BOW PALACE LANTERN (船头灯笼)
  // -------------------------------------------------------------------------
  const davitPole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 1.38, 6), trimWoodMat);
  davitPole.position.set(0, 1.42, -3.55);
  davitPole.rotation.x = -0.32;
  hullGroup.add(davitPole);

  const bowLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.30, 6), bowLanternMat);
  bowLantern.position.set(0, 1.88, -3.86);
  hullGroup.add(bowLantern);

  const bowCap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.10, 6), trimWoodMat);
  bowCap.position.set(0, 2.06, -3.86);
  hullGroup.add(bowCap);

  const bowLight = new THREE.PointLight('#ffaa4c', 2.8, 12.0, 1.6);
  bowLight.position.set(0, 1.88, -3.95);
  hullGroup.add(bowLight);

  // -------------------------------------------------------------------------
  // 4. MECHANICALLY ARTICULATED HINGED MAIN MAST (可倾倒主桅杆)
  // Upright height 5.35m (reaches Y=+6.20, taller than 5.05m arch belly!)
  // Folds backward (+X rotation -> tilts toward +Z over bamboo cabin) to pass cleanly!
  // -------------------------------------------------------------------------
  const tabernacleZ = -1.55;
  const tabernacleY = 0.88;

  // Heavy twin timber tabernacle cheek-posts (夹桅木座) bolted to deck
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.34), trimWoodMat);
    cheek.position.set(side * 0.16, 0.92, tabernacleZ);
    cheek.castShadow = true;
    hullGroup.add(cheek);
  }
  // Horizontal iron/wood hinge pivot axle
  const pivotPin = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.50, 8), trimWoodMat);
  pivotPin.rotation.z = Math.PI * 0.5;
  pivotPin.position.set(0, tabernacleY, tabernacleZ);
  hullGroup.add(pivotPin);

  // Hinged Mast Pivot Group
  const mastPivot = new THREE.Group();
  mastPivot.position.set(0, tabernacleY, tabernacleZ);
  hullGroup.add(mastPivot);

  const mastHeight = 5.35;
  const mastShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.105, mastHeight, 10),
    new THREE.MeshStandardMaterial({ map: textures.cedarWood, color: '#ba8550', roughness: 0.72 })
  );
  mastShaft.position.y = mastHeight * 0.5 - 0.15;
  mastShaft.castShadow = true;
  mastPivot.add(mastShaft);

  // Horizontal Song batten junk sail yardarms & partially furled ribbed sail (硬帆)
  const topYard = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.35, 8), trimWoodMat);
  topYard.rotation.z = Math.PI * 0.5;
  topYard.position.set(0, 4.45, 0.12);
  mastPivot.add(topYard);

  // Partially furled batten sail accordion bundle hanging cleanly along the mast
  for (let b = 0; b < 5; b++) {
    const by = 2.55 + b * 0.44;
    const bw = 2.25 - b * 0.06;
    const batten = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, bw, 6), trimWoodMat);
    batten.rotation.z = Math.PI * 0.5;
    batten.position.set(0, by, 0.15);
    mastPivot.add(batten);

    const clothFold = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.96, 0.34, 0.07), sailMat);
    clothFold.position.set(0, by + 0.18, 0.14);
    clothFold.rotation.x = 0.08;
    clothFold.castShadow = true;
    mastPivot.add(clothFold);
  }

  // Masthead wooden finial & fluttering vermilion pennant (船幡)
  const mastFinial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), trimWoodMat);
  mastFinial.position.y = mastHeight - 0.12;
  mastPivot.add(mastFinial);

  const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.22, 6, 1), pennantMat);
  pennant.position.set(0, mastHeight - 0.32, 0.52);
  pennant.rotation.y = Math.PI * 0.5;
  mastPivot.add(pennant);

  // Hemp forestay rope connecting mast top to bow cleat (visual tension line updated on mast tilt)
  const stayLineMat = new THREE.LineBasicMaterial({ color: '#8f7958', transparent: true, opacity: 0.72 });
  const stayGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.85, -3.55),
    new THREE.Vector3(0, tabernacleY + 4.4, tabernacleZ),
  ]);
  const stayLine = new THREE.Line(stayGeo, stayLineMat);
  hullGroup.add(stayLine);

  // -------------------------------------------------------------------------
  // 5. ARTICULATED ROWING OARS, STERN SCULL (尾橹) & OARSMEN
  // -------------------------------------------------------------------------
  const oars: Array<{ pivot: THREE.Group; side: number; phase: number }> = [];
  for (const side of [-1, 1]) {
    for (const [idx, oz] of [[-1.95], [-0.95]].entries()) {
      const op = new THREE.Group();
      op.position.set(side * 1.02, 0.68, oz[0]);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.25, 6), trimWoodMat);
      shaft.rotation.z = side * (Math.PI * 0.5 - 0.36);
      shaft.position.set(side * 0.85, -0.34, 0);
      op.add(shaft);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.16), deckWoodMat);
      blade.rotation.z = side * -0.36;
      blade.position.set(side * 1.75, -0.68, 0);
      op.add(blade);

      hullGroup.add(op);
      oars.push({ pivot: op, side, phase: idx * 0.45 });
    }
  }

  // Stern sculling oar (尾橹)
  const sternScull = new THREE.Group();
  sternScull.position.set(0.32, 0.96, 3.72);
  const scullShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6), trimWoodMat);
  scullShaft.rotation.x = Math.PI * 0.5 + 0.38;
  scullShaft.position.set(0, -0.38, 1.05);
  sternScull.add(scullShaft);
  hullGroup.add(sternScull);

  // Stylized Song oarsmen & helmsman in bamboo hats (斗笠)
  const tunicMat = new THREE.MeshStandardMaterial({ color: '#58666a', roughness: 0.86 });
  const bambooHatMat = new THREE.MeshStandardMaterial({ color: '#b4945e', roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#d4b090', roughness: 0.8 });

  const crewSpots: Array<[number, number, number]> = [
    [-0.58, 0.55, -1.95],
    [0.58, 0.55, -1.95],
    [0.12, 0.68, 3.15], // Helmsman at stern
  ];
  for (const [cx, cy, cz] of crewSpots) {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.56, 7), tunicMat);
    body.position.y = 0.28;
    cg.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 7), skinMat);
    head.position.y = 0.64;
    cg.add(head);
    // Conical Song bamboo rain hat (斗笠)
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.11, 10), bambooHatMat);
    hat.position.y = 0.72;
    cg.add(hat);
    hullGroup.add(cg);
  }

  // -------------------------------------------------------------------------
  // 6. ANIMATED GLSL V-SHAPED WATER WAKE TRAILING BEHIND HULL
  // -------------------------------------------------------------------------
  const wakeMat = createBoatWakeMaterial();
  const wakeGeo = new THREE.PlaneGeometry(5.2, 8.6, 1, 1);
  wakeGeo.rotateX(-Math.PI * 0.5);
  const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
  wakeMesh.position.set(0, 0.03, 5.1);
  root.add(wakeMesh);

  function computeMastFoldForZ(z: number): number {
    // Bridge spans Z in [-1.1, +4.7], centered at BRIDGE_CENTER_Z = 1.8.
    // Mast is at local z = -1.55, so mast world Z = z - 1.55.
    const mastWorldZ = z - 1.55;
    const dist = mastWorldZ - BRIDGE_CENTER_Z;
    // Start folding as mast approaches +5.6, fully folded through [-2.8, +2.6], raise again past -5.2
    const approach = 1 - smoothstep(2.4, 5.8, dist);
    const departure = smoothstep(-5.6, -2.5, dist);
    return Math.max(0, Math.min(1, approach * departure));
  }

  function smoothstep(edge0: number, edge1: number, x: number): number {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function applyTransform(time: number) {
    root.position.set(0, 0, boatZ);

    // Gentle hydrodynamic bob & roll
    hullGroup.position.y = Math.sin(time * 1.9) * 0.032;
    hullGroup.rotation.z = Math.sin(time * 1.35 + 0.7) * 0.022;
    hullGroup.rotation.x = Math.cos(time * 1.6) * 0.012;

    // Hinged mast tilt backward (+X rotation tilts top toward +Z over bamboo cabin!)
    mastFold = computeMastFoldForZ(boatZ);
    const tiltAngle = mastFold * 1.30; // ~74.5 degrees smoothly cleared under 5.05m arch
    mastPivot.rotation.x = tiltAngle;

    // Update stay rope top anchor to follow tilting mast
    const topLocalY = 4.35;
    const stayTopY = tabernacleY + Math.cos(tiltAngle) * topLocalY;
    const stayTopZ = tabernacleZ + Math.sin(tiltAngle) * topLocalY;
    const posAttr = stayGeo.getAttribute('position') as THREE.BufferAttribute;
    posAttr.setXYZ(1, 0, stayTopY, stayTopZ);
    posAttr.needsUpdate = true;

    // Gentle pennant flutter
    pennant.rotation.y = Math.PI * 0.5 + Math.sin(time * 4.8) * 0.16;

    // Rowing oars cadence
    for (const o of oars) {
      const stroke = Math.sin(time * 2.5 + o.phase);
      o.pivot.rotation.y = o.side * stroke * 0.34;
      o.pivot.rotation.z = o.side * (Math.cos(time * 2.5 + o.phase) * 0.09);
    }
    sternScull.rotation.y = Math.sin(time * 2.2) * 0.28;

    wakeMat.uniforms.uTime.value = time;
  }

  function update(time: number, dt: number, speedMultiplier: number, lanternStrength: number) {
    // Advance boat gently along canal from +10.2 toward -9.2, wrapping gracefully
    const baseSpeed = 0.62 * speedMultiplier;
    boatZ -= baseSpeed * dt;
    if (boatZ < -9.4) {
      boatZ = 10.6;
    }

    cabinWindowMat.emissiveIntensity = 0.35 + lanternStrength * 1.25;
    bowLanternMat.emissiveIntensity = 0.45 + lanternStrength * 1.55;
    bowLight.intensity = lanternStrength * 2.8;

    applyTransform(time);
  }

  function setBoatZ(z: number) {
    boatZ = z;
    applyTransform(0);
  }

  applyTransform(0);

  return {
    root,
    bowLight,
    getBoatZ: () => boatZ,
    getMastFold: () => mastFold,
    setBoatZ,
    update,
  };
}
