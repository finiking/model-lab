import * as THREE from 'three';
import {
  CYPRESS_TREES,
  STEPPING_STONES,
  WORLD_LANDMARKS,
  sampleTerrainHeight,
  sampleTerrainNormal,
} from './terrain';

export interface WorldUnderpainting {
  group: THREE.Group;
  windmillHub: THREE.Group;
  beamPivot: THREE.Group;
  beamOrigin: THREE.Vector3;
}

function tagMatId(geo: THREE.BufferGeometry, matId: number): THREE.BufferGeometry {
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count);
  arr.fill(matId);
  geo.setAttribute('aMatId', new THREE.BufferAttribute(arr, 1));
  return geo;
}

export function buildWorldUnderpainting(
  underpaintingMat: THREE.ShaderMaterial,
  beamMat: THREE.ShaderMaterial
): WorldUnderpainting {
  const group = new THREE.Group();

  // 1. Sky Dome Underpainting (radius 170m, BackSide)
  const skyGeo = tagMatId(new THREE.SphereGeometry(172, 48, 32), 5);
  const skyMat = underpaintingMat.clone();
  skyMat.side = THREE.BackSide;
  skyMat.depthWrite = false;
  skyMat.uniforms = underpaintingMat.uniforms;
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.renderOrder = -10;
  group.add(skyMesh);

  // 2. Coastal Cliffside Terrain Mesh (130x130 subdivided grid)
  const terrainSize = 136;
  const terrainSegs = 132;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position;
  const norm = terrainGeo.attributes.normal;
  const tmpN = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + 4.0;
    const z = pos.getZ(i) + 6.0;
    const y = sampleTerrainHeight(x, z);
    pos.setXYZ(i, x, y, z);
    sampleTerrainNormal(x, z, tmpN);
    norm.setXYZ(i, tmpN.x, tmpN.y, tmpN.z);
  }
  pos.needsUpdate = true;
  norm.needsUpdate = true;
  tagMatId(terrainGeo, 0);

  const terrainMesh = new THREE.Mesh(terrainGeo, underpaintingMat);
  group.add(terrainMesh);

  // 3. Ocean Surface Underpainting (animated via Gerstner waves in UNDERPAINTING_VERT)
  const oceanGeo = tagMatId(new THREE.PlaneGeometry(340, 340, 128, 128), 1);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, underpaintingMat);
  oceanMesh.position.set(10, -0.05, 16);
  group.add(oceanMesh);

  // 4. Five Navigable Basalt Cliff Stepping Stones
  for (const stone of STEPPING_STONES) {
    const pillarH = stone.topY + 2.6;
    const sGeo = new THREE.CylinderGeometry(
      stone.radius * 0.96,
      stone.radius * 1.28,
      pillarH,
      14,
      4
    );
    // Sculpt organic hexagonal basalt facets
    const sp = sGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const sx = sp.getX(i);
      const sy = sp.getY(i);
      const sz = sp.getZ(i);
      const ang = Math.atan2(sz, sx);
      const crag = 1.0 + Math.sin(ang * 5.0 + stone.seed) * 0.06 + Math.cos(sy * 1.3 + stone.seed) * 0.04;
      const topTilt = sy > pillarH * 0.42 ? sx * stone.tiltX + sz * stone.tiltZ : 0;
      sp.setXYZ(i, sx * crag, sy + topTilt, sz * crag);
    }
    sGeo.computeVertexNormals();
    tagMatId(sGeo, 0);
    const sMesh = new THREE.Mesh(sGeo, underpaintingMat);
    sMesh.position.set(stone.x, stone.topY - pillarH * 0.5, stone.z);
    group.add(sMesh);
  }

  // 5. Stone Windmill Tower + Conical Roof + Warm Windows + Rotating Sail Hub
  const wm = WORLD_LANDMARKS.windmill;
  const wmY = sampleTerrainHeight(wm.x, wm.z) - 0.4;
  const windmillGroup = new THREE.Group();
  windmillGroup.position.set(wm.x, wmY, wm.z);
  windmillGroup.rotation.y = wm.yaw;

  const wmTowerGeo = tagMatId(
    new THREE.CylinderGeometry(wm.baseRadius * 0.72, wm.baseRadius, wm.height * 0.78, 18, 6),
    2
  );
  const wmTower = new THREE.Mesh(wmTowerGeo, underpaintingMat);
  wmTower.position.y = wm.height * 0.39;
  windmillGroup.add(wmTower);

  const wmCapGeo = tagMatId(new THREE.ConeGeometry(wm.baseRadius * 0.80, 3.2, 18), 3);
  const wmCap = new THREE.Mesh(wmCapGeo, underpaintingMat);
  wmCap.position.y = wm.height * 0.78 + 1.5;
  windmillGroup.add(wmCap);

  // Warm glowing windmill arched doorway & upper window
  const wmDoorGeo = tagMatId(new THREE.BoxGeometry(1.1, 1.9, 0.45), 4);
  const wmDoor = new THREE.Mesh(wmDoorGeo, underpaintingMat);
  wmDoor.position.set(0, 1.25, wm.baseRadius * 0.92);
  windmillGroup.add(wmDoor);

  const wmWinGeo = tagMatId(new THREE.BoxGeometry(0.75, 0.95, 0.4), 4);
  const wmWin = new THREE.Mesh(wmWinGeo, underpaintingMat);
  wmWin.position.set(0, 5.4, wm.baseRadius * 0.77);
  windmillGroup.add(wmWin);

  // Rotating Windmill Hub & Timber Spars (the 1,400 rotating sail brushstrokes attach here!)
  const windmillHub = new THREE.Group();
  windmillHub.position.set(0, wm.height * 0.76, wm.baseRadius * 0.74);

  const hubNose = new THREE.Mesh(tagMatId(new THREE.CylinderGeometry(0.42, 0.48, 0.9, 12), 6), underpaintingMat);
  hubNose.rotation.x = Math.PI / 2;
  windmillHub.add(hubNose);

  for (let b = 0; b < 4; b++) {
    const sparGroup = new THREE.Group();
    sparGroup.rotation.z = (b * Math.PI) / 2;

    const spar = new THREE.Mesh(tagMatId(new THREE.BoxGeometry(6.3, 0.22, 0.18), 6), underpaintingMat);
    spar.position.set(3.2, 0, 0);
    sparGroup.add(spar);

    // Subtle canvas lattice backing behind the rotating sail brushstrokes
    const sailPlane = new THREE.Mesh(tagMatId(new THREE.BoxGeometry(5.1, 1.08, 0.06), 2), underpaintingMat);
    sailPlane.position.set(3.45, 0.62, -0.04);
    sparGroup.add(sailPlane);

    windmillHub.add(sparGroup);
  }
  windmillGroup.add(windmillHub);
  group.add(windmillGroup);

  // 6. Cliff-Edge Striped Lighthouse + Lantern Room + Sweeping Volumetric Beam
  const lh = WORLD_LANDMARKS.lighthouse;
  const lhY = WORLD_LANDMARKS.lighthouseIsland.topY - 0.35;
  const lhShaftH = lh.height - 2.4;
  const lhGroup = new THREE.Group();
  lhGroup.position.set(lh.x, lhY, lh.z);

  // 5 alternating cream & vermilion coastal bands
  const bandCount = 5;
  const bandH = lhShaftH / bandCount;
  for (let b = 0; b < bandCount; b++) {
    const f0 = b / bandCount;
    const f1 = (b + 1) / bandCount;
    const rBot = lh.baseRadius * (1.0 - f0 * 0.34);
    const rTop = lh.baseRadius * (1.0 - f1 * 0.34);
    const matId = b % 2 === 1 ? 3 : 2;
    const bandGeo = tagMatId(new THREE.CylinderGeometry(rTop, rBot, bandH + 0.04, 18), matId);
    const bandMesh = new THREE.Mesh(bandGeo, underpaintingMat);
    bandMesh.position.y = (b + 0.5) * bandH;
    lhGroup.add(bandMesh);
  }

  // Iron gallery deck
  const galleryGeo = tagMatId(new THREE.CylinderGeometry(lh.baseRadius * 0.86, lh.baseRadius * 0.74, 0.55, 18), 6);
  const gallery = new THREE.Mesh(galleryGeo, underpaintingMat);
  gallery.position.y = lhShaftH + 0.22;
  lhGroup.add(gallery);

  // Glowing Fresnel Lantern Room Core
  const lanternCoreGeo = tagMatId(new THREE.CylinderGeometry(lh.baseRadius * 0.58, lh.baseRadius * 0.58, 1.95, 16), 4);
  const lanternCore = new THREE.Mesh(lanternCoreGeo, underpaintingMat);
  lanternCore.position.y = lhShaftH + 1.4;
  lhGroup.add(lanternCore);

  // Vermilion Copper Dome + Finial
  const domeGeo = tagMatId(
    new THREE.SphereGeometry(lh.baseRadius * 0.72, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    3
  );
  const dome = new THREE.Mesh(domeGeo, underpaintingMat);
  dome.position.y = lhShaftH + 2.28;
  lhGroup.add(dome);

  const spireGeo = tagMatId(new THREE.ConeGeometry(0.16, 1.35, 8), 6);
  const spire = new THREE.Mesh(spireGeo, underpaintingMat);
  spire.position.y = lhShaftH + 4.2;
  lhGroup.add(spire);

  // Lighthouse warm door facing stepping stone approach
  const lhDoor = new THREE.Mesh(tagMatId(new THREE.BoxGeometry(0.95, 1.75, 0.5), 4), underpaintingMat);
  lhDoor.position.set(-lh.baseRadius * 0.7, 1.15, -lh.baseRadius * 0.65);
  lhDoor.rotation.y = Math.PI * 0.25;
  lhGroup.add(lhDoor);

  group.add(lhGroup);

  // Sweeping Volumetric Lighthouse Beam Pivot
  const beamOrigin = new THREE.Vector3(lh.x, lhY + lhShaftH + 1.45, lh.z);
  const beamPivot = new THREE.Group();
  beamPivot.position.copy(beamOrigin);

  const createBeamCone = (rNear: number, rFar: number, len: number) => {
    // Open-ended frustum along +Z
    const cGeo = new THREE.CylinderGeometry(rFar, rNear, len, 28, 1, true);
    cGeo.translate(0, len * 0.5, 0);
    cGeo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(cGeo, beamMat);
    mesh.rotation.x = 0.16; // Tilt slightly downward across the churning surf & headland!
    mesh.renderOrder = 15;
    mesh.frustumCulled = false;
    return mesh;
  };

  beamPivot.add(createBeamCone(0.55, 12.5, 96));
  beamPivot.add(createBeamCone(0.95, 20.5, 104));
  // Subtle opposite counter-beam shaft like classic rotating Fresnel coastal optics
  const backBeam = createBeamCone(0.45, 9.5, 68);
  backBeam.rotation.y = Math.PI;
  beamPivot.add(backBeam);
  // Start sweeping grandly right across the turquoise cove, stepping stones & cliff headland!
  beamPivot.rotation.y = -2.42;
  group.add(beamPivot);

  // 7. Subtle Dark Core Trunks inside the 9 Gnarled Cypress Trees
  for (const tree of CYPRESS_TREES) {
    const ty = sampleTerrainHeight(tree.x, tree.z) - 0.3;
    const coreGeo = tagMatId(
      new THREE.ConeGeometry(tree.radius * 0.52, tree.height * 0.92, 9, 4),
      6
    );
    const coreMesh = new THREE.Mesh(coreGeo, underpaintingMat);
    coreMesh.position.set(
      tree.x + tree.leanX * tree.height * 0.35,
      ty + tree.height * 0.48,
      tree.z + tree.leanZ * tree.height * 0.35
    );
    group.add(coreMesh);
  }

  return {
    group,
    windmillHub,
    beamPivot,
    beamOrigin,
  };
}
