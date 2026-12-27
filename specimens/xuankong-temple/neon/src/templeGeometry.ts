import * as THREE from 'three';
import { BeamSpec, StiltSpec, WeatherMode } from './types';
import { MaterialTextureSet } from './textures';
import { getCliffFaceZ } from './cliffAndGorge';

export interface TempleBuild {
  root: THREE.Group;
  beamsGroup: THREE.Group;
  stiltsGroup: THREE.Group;
  pavilionsGroup: THREE.Group;
  roofsGroup: THREE.Group;
  stiltSpecs: StiltSpec[];
  lanternPivots: Array<{ pivot: THREE.Group; phase: number; amp: number }>;
  lanternLights: THREE.PointLight[];
  lanternCoreMat: THREE.MeshStandardMaterial;
  latticeWindowMat: THREE.MeshStandardMaterial;
  roofSnowUniform: { value: number };
  update: (time: number, dt: number, weather: WeatherMode, explodeProgress: number) => void;
}

interface TileInstanceData {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  scl: THREE.Vector3;
}

export function buildXuankongTemple(
  beamSpecs: BeamSpec[],
  textures: MaterialTextureSet
): TempleBuild {
  const root = new THREE.Group();
  root.name = 'XuankongTemple';

  const beamsGroup = new THREE.Group();
  beamsGroup.name = 'CantileverBeams27';

  const stiltsGroup = new THREE.Group();
  stiltsGroup.name = 'SlenderStilts';

  const pavilionsGroup = new THREE.Group();
  pavilionsGroup.name = 'PavilionsAndWalkways';

  const roofsGroup = new THREE.Group();
  roofsGroup.name = 'CurvedRoofsAndDougong';

  root.add(beamsGroup, stiltsGroup, pavilionsGroup, roofsGroup);

  // =========================================================================
  // SHARED ARCHITECTURAL MATERIALS
  // =========================================================================
  const roofSnowUniform = { value: 0.0 };

  const hemlockMat = new THREE.MeshStandardMaterial({
    map: textures.hemlockMap,
    bumpMap: textures.hemlockBump,
    bumpScale: 0.08,
    roughness: 0.78,
    metalness: 0.04,
    color: new THREE.Color('#6a4a33'),
  });

  const wedgeCedarMat = new THREE.MeshStandardMaterial({
    map: textures.hemlockMap,
    roughness: 0.72,
    color: new THREE.Color('#b88952'),
  });

  const stiltTimberMat = new THREE.MeshStandardMaterial({
    map: textures.hemlockMap,
    roughness: 0.82,
    color: new THREE.Color('#7a5338'),
  });

  const cinnabarMat = new THREE.MeshStandardMaterial({
    map: textures.cinnabarWoodMap,
    roughness: 0.56,
    metalness: 0.06,
    color: new THREE.Color('#a43022'),
  });

  const darkBeamMat = new THREE.MeshStandardMaterial({
    map: textures.hemlockMap,
    roughness: 0.72,
    color: new THREE.Color('#3b271c'),
  });

  const dougongGoldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c89342'),
    roughness: 0.48,
    metalness: 0.34,
  });

  const gildedFinialMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d9ab50'),
    roughness: 0.32,
    metalness: 0.78,
  });

  const stonePlinthMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7c7368'),
    roughness: 0.9,
  });

  const wallPlasterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#73261d'),
    roughness: 0.72,
  });

  const latticeWindowMat = new THREE.MeshStandardMaterial({
    map: textures.latticeWindowMap,
    emissive: new THREE.Color('#f09536'),
    emissiveMap: textures.latticeWindowMap,
    emissiveIntensity: 0.78,
    roughness: 0.52,
  });

  const lanternCoreMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d4371e'),
    emissive: new THREE.Color('#ff7a24'),
    emissiveIntensity: 1.35,
    roughness: 0.42,
  });

  const roofTileMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#323a44'),
    bumpMap: textures.tileBumpMap,
    bumpScale: 0.06,
    roughness: 0.58,
    metalness: 0.16,
  });

  const ridgeGlazeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8e6e3e'),
    roughness: 0.44,
    metalness: 0.32,
  });

  const injectRoofSnow = (mat: THREE.MeshStandardMaterial) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSnow = roofSnowUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vRoofWorldNormal;`
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vRoofWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uSnow;
           varying vec3 vRoofWorldNormal;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float snowTop = smoothstep(0.38, 0.82, vRoofWorldNormal.y);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.80, 0.86), clamp(uSnow * snowTop * 0.86, 0.0, 0.86));`
        );
    };
  };
  injectRoofSnow(roofTileMat);
  injectRoofSnow(ridgeGlazeMat);

  // =========================================================================
  // 1. 27 CANTILEVERED HEMLOCK BEAMS (27 根铁杉半插飞梁 + 后部涨紧木楔)
  // =========================================================================
  for (const bm of beamSpecs) {
    const totalLen = bm.embedDepth + bm.outreach;
    const centerZ = bm.cliffZ + (bm.outreach - bm.embedDepth) * 0.5;

    // Main horizontal hemlock cantilever beam
    const beamMesh = new THREE.Mesh(
      new THREE.BoxGeometry(bm.width, bm.height, totalLen),
      hemlockMat
    );
    beamMesh.position.set(bm.x, bm.y, centerZ);
    beamMesh.castShadow = true;
    beamMesh.receiveShadow = true;
    beamsGroup.add(beamMesh);

    // Sculpted upturned beam nose (龙头雀替梁头) on the front cantilevered tip
    const tipCap = new THREE.Mesh(
      new THREE.BoxGeometry(bm.width * 1.16, bm.height * 0.78, 0.18),
      cinnabarMat
    );
    tipCap.position.set(bm.x, bm.y + bm.height * 0.05, bm.cliffZ + bm.outreach + 0.06);
    beamsGroup.add(tipCap);

    // Authentic split-end rear wooden expansion wedges (涨紧木楔) — visible when pulled from rock!
    const wedgeGeo = new THREE.BoxGeometry(bm.width * 1.24, bm.height * 0.34, 0.36);
    const wedgeTop = new THREE.Mesh(wedgeGeo, wedgeCedarMat);
    wedgeTop.position.set(bm.x, bm.y + bm.height * 0.24, bm.cliffZ - bm.embedDepth + 0.2);
    wedgeTop.rotation.x = -0.14;
    const wedgeBot = new THREE.Mesh(wedgeGeo, wedgeCedarMat);
    wedgeBot.position.set(bm.x, bm.y - bm.height * 0.24, bm.cliffZ - bm.embedDepth + 0.2);
    wedgeBot.rotation.x = 0.14;
    beamsGroup.add(wedgeTop, wedgeBot);

    // Subtle dark timber corbel brace under each heavy lower cantilever beam
    if (bm.tier === 'lower') {
      const corbel = new THREE.Mesh(
        new THREE.BoxGeometry(bm.width * 0.85, bm.height * 0.72, bm.outreach * 0.58),
        darkBeamMat
      );
      corbel.position.set(bm.x, bm.y - bm.height * 0.76, bm.cliffZ + bm.outreach * 0.32);
      beamsGroup.add(corbel);
    }
  }

  // Longitudinal tie-beams (纵枋) knitting the 27 cantilevers into rigid floor decks
  const addTieBeam = (x1: number, x2: number, y: number, z: number, thick = 0.16) => {
    const len = Math.abs(x2 - x1);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(len, thick, thick), darkBeamMat);
    tie.position.set((x1 + x2) * 0.5, y, z);
    tie.castShadow = true;
    beamsGroup.add(tie);
  };
  // South lower floor stringers
  addTieBeam(-5.9, -1.6, 5.38, 1.05, 0.17);
  addTieBeam(-5.9, -1.6, 5.38, 0.15, 0.15);
  // Bridge floor stringers
  addTieBeam(-1.35, 1.45, 6.46, 0.05, 0.14);
  addTieBeam(-1.35, 1.45, 6.46, -0.58, 0.13);
  // North lower floor stringers
  addTieBeam(1.7, 6.0, 5.78, 1.15, 0.17);
  addTieBeam(1.7, 6.0, 5.78, 0.22, 0.15);

  // =========================================================================
  // 2. ULTRA-SLENDER VERTICAL WOODEN SUPPORT STILTS (16 根纤细立木 + 斜撑)
  // =========================================================================
  const stiltSpecs: StiltSpec[] = [];
  let stiltId = 1;
  const stiltDefs: Array<{ x: number; topY: number; zOffset: number; zone: 'south' | 'bridge' | 'north' }> = [
    // South Pavilion slender stilts (6)
    { x: -5.75, topY: 5.14, zOffset: 2.38, zone: 'south' },
    { x: -4.95, topY: 5.14, zOffset: 2.35, zone: 'south' },
    { x: -4.15, topY: 5.14, zOffset: 2.32, zone: 'south' },
    { x: -3.35, topY: 5.14, zOffset: 2.32, zone: 'south' },
    { x: -2.55, topY: 5.14, zOffset: 2.35, zone: 'south' },
    { x: -1.75, topY: 5.14, zOffset: 2.38, zone: 'south' },
    // Connecting Bridge tall dramatic stilts (4)
    { x: -1.15, topY: 6.26, zOffset: 1.56, zone: 'bridge' },
    { x: -0.35, topY: 6.26, zOffset: 1.52, zone: 'bridge' },
    { x: 0.45, topY: 6.26, zOffset: 1.52, zone: 'bridge' },
    { x: 1.25, topY: 6.26, zOffset: 1.56, zone: 'bridge' },
    // North Pavilion slender stilts (6)
    { x: 1.85, topY: 5.54, zOffset: 2.48, zone: 'north' },
    { x: 2.65, topY: 5.54, zOffset: 2.44, zone: 'north' },
    { x: 3.45, topY: 5.54, zOffset: 2.42, zone: 'north' },
    { x: 4.25, topY: 5.54, zOffset: 2.42, zone: 'north' },
    { x: 5.05, topY: 5.54, zOffset: 2.45, zone: 'north' },
    { x: 5.85, topY: 5.54, zOffset: 2.48, zone: 'north' },
  ];

  for (const sd of stiltDefs) {
    const cz = getCliffFaceZ(sd.x, sd.topY);
    const z = cz + sd.zOffset;
    const bottomY = 0.65 + Math.abs(Math.sin(sd.x * 0.7)) * 0.42;
    const h = sd.topY - bottomY;
    const radius = sd.zone === 'bridge' ? 0.056 : 0.068;

    stiltSpecs.push({
      id: stiltId++,
      x: sd.x,
      bottomY,
      topY: sd.topY,
      z,
      radius,
      zone: sd.zone,
    });

    // Ultra-slender vertical wooden column (立木)
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.88, radius * 1.08, h, 8),
      stiltTimberMat
    );
    pole.position.set(sd.x, bottomY + h * 0.5, z);
    pole.castShadow = true;
    pole.receiveShadow = true;
    stiltsGroup.add(pole);

    // Carved stone column base pad (柱础石墩) seated on cliff ledge
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 2.3, radius * 3.1, 0.36, 8),
      stonePlinthMat
    );
    pad.position.set(sd.x, bottomY - 0.14, z);
    pad.receiveShadow = true;
    stiltsGroup.add(pad);

    // Top timber saddle cushion beneath cantilever beam
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.24), darkBeamMat);
    cap.position.set(sd.x, sd.topY - 0.04, z);
    stiltsGroup.add(cap);

    // Diagonal rock-brace strut from mid-stilt back toward cliff foot
    const midY = bottomY + h * 0.56;
    const cliffFootZ = getCliffFaceZ(sd.x, midY - 0.9);
    const pStart = new THREE.Vector3(sd.x, midY, z);
    const pEnd = new THREE.Vector3(sd.x, midY - 1.15, cliffFootZ + 0.1);
    const dir = pEnd.clone().sub(pStart);
    const braceLen = dir.length();
    const brace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.042, braceLen, 6),
      darkBeamMat
    );
    brace.position.copy(pStart).addScaledVector(dir, 0.5);
    brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    stiltsGroup.add(brace);
  }

  // Horizontal sway-bracing crossbars tying slender stilts together
  for (let i = 0; i < stiltSpecs.length - 1; i++) {
    const a = stiltSpecs[i];
    const b = stiltSpecs[i + 1];
    if (a.zone !== b.zone) continue;
    const pA = new THREE.Vector3(a.x, a.bottomY + (a.topY - a.bottomY) * 0.48, a.z);
    const pB = new THREE.Vector3(b.x, b.bottomY + (b.topY - b.bottomY) * 0.48, b.z);
    const diff = pB.clone().sub(pA);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, diff.length(), 6), darkBeamMat);
    bar.position.copy(pA).addScaledVector(diff, 0.5);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
    stiltsGroup.add(bar);
  }

  // =========================================================================
  // 3. ARCHITECTURAL BUILDER HELPERS (PAVILION TIERS, DOUGONG, CURVED ROOFS)
  // =========================================================================
  const tileInstances: TileInstanceData[] = [];
  const eaveCapInstances: TileInstanceData[] = [];
  const lanternPivots: TempleBuild['lanternPivots'] = [];
  const lanternLights: THREE.PointLight[] = [];

  const addLantern = (parent: THREE.Object3D, x: number, y: number, z: number, phase: number, addLight = false) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);

    // Suspension cord
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 4), darkBeamMat);
    cord.position.y = -0.11;
    pivot.add(cord);

    // Top & bottom gilded caps
    const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.05, 8), gildedFinialMat);
    capT.position.y = -0.23;
    const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.07, 0.05, 8), gildedFinialMat);
    capB.position.y = -0.53;
    pivot.add(capT, capB);

    // Glowing crimson silk lantern body
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), lanternCoreMat);
    body.scale.set(0.92, 1.16, 0.92);
    body.position.y = -0.38;
    pivot.add(body);

    // Crimson silk tassel below
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 6), cinnabarMat);
    tassel.position.y = -0.64;
    pivot.add(tassel);

    if (addLight) {
      const pl = new THREE.PointLight(0xff8c3a, 2.2, 8.2, 1.65);
      pl.position.set(0, -0.38, 0.18);
      pivot.add(pl);
      lanternLights.push(pl);
    }

    parent.add(pivot);
    lanternPivots.push({ pivot, phase, amp: 0.055 + (phase % 3) * 0.012 });
  };

  /**
   * Builds a carved Chinese balustrade (朱红勾栏望柱) along an edge.
   */
  const addBalustrade = (
    parent: THREE.Object3D,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    y: number,
    height = 0.56
  ) => {
    const p1 = new THREE.Vector3(x1, y, z1);
    const p2 = new THREE.Vector3(x2, y, z2);
    const diff = p2.clone().sub(p1);
    const len = diff.length();
    const angle = Math.atan2(diff.x, diff.z);

    const railGroup = new THREE.Group();
    railGroup.position.copy(p1);
    railGroup.rotation.y = angle;

    // Top handrail, mid lattice bar, bottom sill
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, len), cinnabarMat);
    topRail.position.set(0, height, len * 0.5);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, len), cinnabarMat);
    midRail.position.set(0, height * 0.52, len * 0.5);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), darkBeamMat);
    botRail.position.set(0, 0.06, len * 0.5);
    railGroup.add(topRail, midRail, botRail);

    // Posts (望柱) & balusters
    const postCount = Math.max(2, Math.round(len / 0.58) + 1);
    for (let i = 0; i < postCount; i++) {
      const tz = (i / (postCount - 1)) * len;
      const isMajor = i === 0 || i === postCount - 1 || i % 2 === 0;
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(isMajor ? 0.08 : 0.045, isMajor ? height + 0.12 : height, isMajor ? 0.08 : 0.045),
        cinnabarMat
      );
      post.position.set(0, (isMajor ? height + 0.12 : height) * 0.5, tz);
      railGroup.add(post);

      if (isMajor) {
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.046, 6, 6), dougongGoldMat);
        finial.position.set(0, height + 0.14, tz);
        railGroup.add(finial);
      }
    }
    parent.add(railGroup);
  };

  /**
   * Builds a multi-layer Dougong bracket cluster (斗拱) along an eave frieze.
   */
  const addDougongRow = (
    parent: THREE.Object3D,
    centerX: number,
    y: number,
    frontZ: number,
    width: number,
    count: number
  ) => {
    // Eave lintel beam (额枋)
    const architrave = new THREE.Mesh(new THREE.BoxGeometry(width + 0.15, 0.16, 0.18), cinnabarMat);
    architrave.position.set(centerX, y - 0.06, frontZ);
    parent.add(architrave);

    // Painted frieze strip (平板枋)
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.11, 0.22), dougongGoldMat);
    frieze.position.set(centerX, y + 0.07, frontZ + 0.02);
    parent.add(frieze);

    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const bx = centerX - width * 0.46 + t * width * 0.92;
      // 3-step cantilevered bracket set (三踩斗拱)
      const cap1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.22), dougongGoldMat);
      cap1.position.set(bx, y + 0.14, frontZ + 0.05);
      const cap2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.30), cinnabarMat);
      cap2.position.set(bx, y + 0.21, frontZ + 0.11);
      const cap3 = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.075, 0.38), dougongGoldMat);
      cap3.position.set(bx, y + 0.28, frontZ + 0.17);
      parent.add(cap1, cap2, cap3);
    }
  };

  /**
   * Builds an authentic Chinese curved roof (歇山顶 / 单坡飞檐) with concave catenary pitch,
   * upturned flying corner eaves (飞檐翘角), glazed ridges, ridge beasts, AND queues
   * GPU-instanced 3D ribbed roof tiles (小青瓦 筒瓦 + 瓦当)!
   */
  const addCurvedChineseRoof = (
    parent: THREE.Object3D,
    centerX: number,
    baseY: number,
    centerZ: number,
    width: number,
    depth: number,
    ridgeHeight: number,
    isFullGable: boolean, // true = grand hip-and-gable crown (歇山顶), false = overhanging skirt eave (腰檐)
    cornerLift = 0.36
  ) => {
    const roofHolder = new THREE.Group();
    roofHolder.position.set(centerX, baseY, centerZ);
    parent.add(roofHolder);

    const buildSlopeMesh = (isBack: boolean) => {
      const segU = 22;
      const segV = 12;
      const geo = new THREE.PlaneGeometry(width, depth * (isFullGable ? 0.56 : 1.0), segU, segV);
      const pos = geo.attributes.position as THREE.BufferAttribute;

      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i); // -width/2 .. +width/2
        const ly = pos.getY(i); // -halfD .. +halfD (top is ridge, bottom is eave)
        const u = Math.max(0, Math.min(1, Math.abs(lx) / Math.max(1e-5, width * 0.5)));
        // v = 0 at ridge (top), 1 at outer eave edge (bottom)
        const halfD = (depth * (isFullGable ? 0.56 : 1.0)) * 0.5;
        const v = Math.max(0, Math.min(1, (halfD - ly) / Math.max(1e-5, halfD * 2)));

        // Concave Chinese Juzhe (举折) roof curve
        const dropY = ridgeHeight * (1.0 - Math.pow(v, 0.72));
        // Dramatic upturned flying corners (飞檐翘角) near u -> 1 and v -> 1
        const cornerFactor = Math.pow(u, 2.4) * Math.pow(v, 1.65);
        const yVal = dropY + cornerFactor * cornerLift;

        // Slight outward flare at flying corners
        const xFlare = lx * (1.0 + cornerFactor * 0.085);
        const zSpan = isFullGable
          ? (isBack ? -v * depth * 0.54 : v * depth * 0.54)
          : (v - 0.42) * depth;
        const zFlare = zSpan + (isBack ? -1 : 1) * cornerFactor * 0.16;

        pos.setXYZ(i, xFlare, yVal, zFlare);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, roofTileMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      roofHolder.add(mesh);

      // Dark wooden soffit underside rafters visible from below (crucial for Detail close-up!)
      const soffit = new THREE.Mesh(geo, darkBeamMat);
      soffit.position.y = -0.055;
      roofHolder.add(soffit);

      // Populate GPU-instanced 3D ribbed ceramic tiles (小青瓦筒瓦 + 瓦当) along the slope!
      const tileCols = Math.max(10, Math.round(width / 0.165));
      const tileSteps = isFullGable ? 5 : 4;
      const upAxis = new THREE.Vector3(0, 1, 0);

      for (let c = 0; c <= tileCols; c++) {
        const uFrac = -1 + (2 * c) / tileCols;
        const uAbs = Math.abs(uFrac);
        const lx = uFrac * width * 0.495;

        for (let s = 0; s < tileSteps; s++) {
          const v0 = (s + 0.04) / tileSteps;
          const v1 = (s + 0.96) / tileSteps;
          const evalPt = (v: number) => {
            const cf = Math.pow(uAbs, 2.4) * Math.pow(v, 1.65);
            const py = ridgeHeight * (1.0 - Math.pow(v, 0.72)) + cf * cornerLift + 0.036;
            const px = lx * (1.0 + cf * 0.085);
            const pz =
              (isFullGable ? (isBack ? -v * depth * 0.54 : v * depth * 0.54) : (v - 0.42) * depth) +
              (isBack ? -1 : 1) * cf * 0.16;
            return new THREE.Vector3(px, py, pz);
          };

          const p0 = evalPt(v0);
          const p1 = evalPt(v1);
          const mid = p0.clone().add(p1).multiplyScalar(0.5);
          const segDir = p1.clone().sub(p0);
          const segLen = segDir.length();
          const quat = new THREE.Quaternion().setFromUnitVectors(upAxis, segDir.clone().normalize());

          tileInstances.push({
            pos: mid.add(new THREE.Vector3(centerX, baseY, centerZ)),
            quat,
            scl: new THREE.Vector3(0.042, segLen * 1.06, 0.042),
          });

          // Circular glazed eave endcap (瓦当) at the outer eave lip!
          if (s === tileSteps - 1) {
            eaveCapInstances.push({
              pos: p1.clone().add(new THREE.Vector3(centerX, baseY - 0.01, centerZ)),
              quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.5, 0, 0)),
              scl: new THREE.Vector3(0.056, 0.035, 0.056),
            });
          }
        }
      }
    };

    buildSlopeMesh(false);
    if (isFullGable) {
      buildSlopeMesh(true);

      // Gable triangular walls (山花板) under the hip-and-gable crown
      const gableW = depth * 0.62;
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-gableW * 0.5, 0);
      gableShape.lineTo(gableW * 0.5, 0);
      gableShape.lineTo(0, ridgeHeight * 0.92);
      gableShape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.1, bevelEnabled: false });
      for (const sx of [-1, 1]) {
        const gMesh = new THREE.Mesh(gableGeo, cinnabarMat);
        gMesh.rotation.y = Math.PI * 0.5;
        gMesh.position.set(sx * (width * 0.36), 0.08, 0);
        roofHolder.add(gMesh);
      }

      // Grand glazed main ridge beam (琉璃正脊) + upturned dragon beasts (吻兽) + central finial
      const ridgeLen = width * 0.78;
      const mainRidge = new THREE.Mesh(new THREE.BoxGeometry(ridgeLen, 0.16, 0.16), ridgeGlazeMat);
      mainRidge.position.set(0, ridgeHeight + 0.07, 0);
      roofHolder.add(mainRidge);

      // Ornate Chiwen dragon beasts at both ends of the main ridge
      for (const sx of [-1, 1]) {
        const beast = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.15), gildedFinialMat);
        beast.position.set(sx * (ridgeLen * 0.5 + 0.02), ridgeHeight + 0.21, 0);
        beast.rotation.z = sx * -0.18;
        roofHolder.add(beast);
      }

      // Central gilded lotus roof finial (宝顶)
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 8), gildedFinialMat);
      finial.position.set(0, ridgeHeight + 0.28, 0);
      roofHolder.add(finial);

      // Four diagonal hip ridges (垂脊) sweeping out to the upturned corners
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pTop = new THREE.Vector3(sx * ridgeLen * 0.48, ridgeHeight + 0.05, 0);
          const pBot = new THREE.Vector3(sx * width * 0.535, cornerLift + 0.06, sz * depth * 0.58);
          const pMid = pTop.clone().lerp(pBot, 0.52);
          pMid.y -= 0.16;
          const hipCurve = new THREE.QuadraticBezierCurve3(pTop, pMid, pBot);
          const hipMesh = new THREE.Mesh(new THREE.TubeGeometry(hipCurve, 10, 0.052, 6, false), ridgeGlazeMat);
          roofHolder.add(hipMesh);

          // Tiny corner upturned ornament (套兽)
          const tipOrn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 6), gildedFinialMat);
          tipOrn.position.copy(pBot).add(new THREE.Vector3(sx * 0.03, 0.09, sz * 0.03));
          tipOrn.rotation.z = -sx * 0.35;
          roofHolder.add(tipOrn);
        }
      }
    } else {
      // Skirt eave ridge trim hugging the pavilion wall
      const trim = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.11, 0.14), ridgeGlazeMat);
      trim.position.set(0, ridgeHeight + 0.02, -depth * 0.42);
      roofHolder.add(trim);
    }

    // Exposed timber roof framing trusses underneath (visible when roofs lift in Explode!)
    const trussCount = Math.max(3, Math.round(width / 1.15));
    for (let t = 0; t < trussCount; t++) {
      const tx = -width * 0.42 + (t / (trussCount - 1)) * width * 0.84;
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, depth * 0.72), darkBeamMat);
      tie.position.set(tx, -0.06, 0);
      roofHolder.add(tie);
      if (isFullGable) {
        const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, ridgeHeight * 0.88, 0.1), darkBeamMat);
        kingPost.position.set(tx, ridgeHeight * 0.42, 0);
        roofHolder.add(kingPost);
      }
    }
  };

  /**
   * Builds one multi-bay traditional timber pavilion story (柱网 + 格扇门窗 + 地板 + 勾栏).
   */
  const addPavilionStory = (opts: {
    centerX: number;
    baseY: number;
    cliffBackZ: number;
    width: number;
    depth: number;
    height: number;
    bays: number;
    balconyExtra?: number;
    plaqueTex?: THREE.CanvasTexture;
    hasInteriorShrine?: boolean;
    lanternPositions?: number[];
    addLanternLightAt?: number;
  }) => {
    const {
      centerX,
      baseY,
      cliffBackZ,
      width,
      depth,
      height,
      bays,
      balconyExtra = 0.52,
      plaqueTex,
      hasInteriorShrine = false,
      lanternPositions = [],
      addLanternLightAt = -1,
    } = opts;

    const frontDeckZ = cliffBackZ + depth + balconyExtra;
    const wallFrontZ = cliffBackZ + depth;
    const centerZ = cliffBackZ + (depth + balconyExtra) * 0.5;

    // 1. Timber floor deck with exposed plank framing
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.34, 0.15, depth + balconyExtra + 0.18),
      hemlockMat
    );
    deck.position.set(centerX, baseY + 0.075, centerZ);
    deck.castShadow = true;
    deck.receiveShadow = true;
    pavilionsGroup.add(deck);

    // 2. Perimeter crimson veranda balustrade
    addBalustrade(
      pavilionsGroup,
      centerX - width * 0.5 - 0.1,
      frontDeckZ + 0.02,
      centerX + width * 0.5 + 0.1,
      frontDeckZ + 0.02,
      baseY + 0.14
    );
    addBalustrade(
      pavilionsGroup,
      centerX - width * 0.5 - 0.1,
      cliffBackZ + 0.15,
      centerX - width * 0.5 - 0.1,
      frontDeckZ + 0.02,
      baseY + 0.14
    );
    addBalustrade(
      pavilionsGroup,
      centerX + width * 0.5 + 0.1,
      cliffBackZ + 0.15,
      centerX + width * 0.5 + 0.1,
      frontDeckZ + 0.02,
      baseY + 0.14
    );

    // 3. Recessed timber sanctuary hall walls + warm glowing lattice window bays
    const hallDepth = depth * 0.84;
    const hallCenterZ = cliffBackZ + hallDepth * 0.52;
    const hallBody = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.88, height - 0.18, hallDepth),
      wallPlasterMat
    );
    hallBody.position.set(centerX, baseY + 0.15 + (height - 0.18) * 0.5, hallCenterZ);
    hallBody.castShadow = true;
    hallBody.receiveShadow = true;
    pavilionsGroup.add(hallBody);

    // Glowing lattice window panels across the front bays
    const bayW = (width * 0.86) / bays;
    for (let b = 0; b < bays; b++) {
      const bx = centerX - width * 0.43 + (b + 0.5) * bayW;
      const winPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(bayW * 0.78, height * 0.64),
        latticeWindowMat
      );
      winPanel.position.set(bx, baseY + height * 0.52, cliffBackZ + hallDepth + 0.04);
      pavilionsGroup.add(winPanel);
    }

    // 4. Exterior crimson columns along front colonnade + side flanks
    const colGeo = new THREE.CylinderGeometry(0.072, 0.08, height, 8);
    for (let i = 0; i <= bays; i++) {
      const cx = centerX - width * 0.5 + (i / bays) * width;
      const col = new THREE.Mesh(colGeo, cinnabarMat);
      col.position.set(cx, baseY + height * 0.5 + 0.1, frontDeckZ - 0.14);
      col.castShadow = true;
      pavilionsGroup.add(col);

      // Decorative golden Que-ti (雀替) architrave knee braces flanking each column top
      const queti = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.09), dougongGoldMat);
      queti.position.set(cx, baseY + height - 0.08, frontDeckZ - 0.14);
      pavilionsGroup.add(queti);
    }

    // Side wing columns
    for (const sx of [-1, 1]) {
      const sideCol = new THREE.Mesh(colGeo, cinnabarMat);
      sideCol.position.set(centerX + sx * width * 0.5, baseY + height * 0.5 + 0.1, wallFrontZ - depth * 0.45);
      pavilionsGroup.add(sideCol);
    }

    // 5. Calligraphic imperial plaque hanging cleanly beneath the top lintel
    if (plaqueTex) {
      const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.44, 0.07), dougongGoldMat);
      plaqueFrame.position.set(centerX, baseY + height - 0.36, frontDeckZ - 0.04);
      pavilionsGroup.add(plaqueFrame);

      const plaqueFace = new THREE.Mesh(
        new THREE.PlaneGeometry(1.04, 0.38),
        new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.45 })
      );
      plaqueFace.position.set(centerX, baseY + height - 0.36, frontDeckZ + 0.002);
      pavilionsGroup.add(plaqueFace);
    }

    // 6. Special interior backlit shrine of Three Religions (三教殿: 孔子·老子·释迦牟尼)
    // Exposed dramatically when the grand roof lifts up in Explode Mode!
    if (hasInteriorShrine) {
      const altar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, 0.42, 0.55), cinnabarMat);
      altar.position.set(centerX, baseY + 0.36, cliffBackZ + hallDepth * 0.55);
      pavilionsGroup.add(altar);

      for (const offset of [-0.72, 0, 0.72]) {
        const sageGroup = new THREE.Group();
        sageGroup.position.set(centerX + offset, baseY + 0.62, cliffBackZ + hallDepth * 0.55);
        // Lotus pedestal
        const lotus = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 8), gildedFinialMat);
        lotus.position.y = 0.08;
        // Seated robed torso
        const torso = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.44, 8), gildedFinialMat);
        torso.position.y = 0.36;
        // Head + subtle golden halo ring
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), gildedFinialMat);
        head.position.y = 0.64;
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 16), gildedFinialMat);
        halo.position.set(0, 0.58, -0.08);
        sageGroup.add(lotus, torso, head, halo);
        pavilionsGroup.add(sageGroup);
      }
    }

    // 7. Hanging swaying crimson palace lanterns under the eaves
    lanternPositions.forEach((frac, idx) => {
      const lx = centerX - width * 0.46 + frac * width * 0.92;
      addLantern(
        pavilionsGroup,
        lx,
        baseY + height + 0.04,
        frontDeckZ + 0.04,
        lx * 0.9 + baseY * 0.4,
        idx === addLanternLightAt
      );
    });
  };

  // =========================================================================
  // 4. ASSEMBLE SOUTH PAVILION (南楼 · 三层叠构, x = -5.85 .. -1.65)
  // =========================================================================
  const southX = -3.75;
  const southCliffZ = getCliffFaceZ(southX, 5.25);

  // South Tier 1 (三官殿, y = 5.38 .. 7.55)
  addPavilionStory({
    centerX: southX,
    baseY: 5.38,
    cliffBackZ: southCliffZ + 0.1,
    width: 4.25,
    depth: 1.75,
    height: 2.15,
    bays: 4,
    balconyExtra: 0.56,
    plaqueTex: textures.nanLouPlaqueMap,
    lanternPositions: [0.1, 0.9],
    addLanternLightAt: 1,
  });
  addDougongRow(roofsGroup, southX, 7.52, southCliffZ + 2.38, 4.35, 7);
  addCurvedChineseRoof(roofsGroup, southX, 7.72, southCliffZ + 2.15, 4.95, 1.45, 0.55, false, 0.28);

  // South Tier 2 (纯阳宫, y = 7.75 .. 9.85 — gently stepped back hugging the cliff!)
  addPavilionStory({
    centerX: southX + 0.08,
    baseY: 7.75,
    cliffBackZ: southCliffZ + 0.04,
    width: 3.72,
    depth: 1.55,
    height: 2.05,
    bays: 3,
    balconyExtra: 0.48,
    lanternPositions: [0.15, 0.85],
    addLanternLightAt: 0,
  });
  addDougongRow(roofsGroup, southX + 0.08, 9.78, southCliffZ + 2.02, 3.85, 6);
  addCurvedChineseRoof(roofsGroup, southX + 0.08, 9.96, southCliffZ + 1.82, 4.45, 1.32, 0.52, false, 0.28);

  // South Tier 3 (雷音殿, y = 10.0 .. 11.95 — Crowning pavilion with grand 歇山顶!)
  addPavilionStory({
    centerX: southX + 0.12,
    baseY: 10.0,
    cliffBackZ: southCliffZ - 0.02,
    width: 3.15,
    depth: 1.42,
    height: 1.85,
    bays: 3,
    balconyExtra: 0.42,
    lanternPositions: [0.18, 0.82],
  });
  addDougongRow(roofsGroup, southX + 0.12, 11.86, southCliffZ + 1.76, 3.32, 6);
  addCurvedChineseRoof(roofsGroup, southX + 0.12, 12.06, southCliffZ + 1.02, 4.38, 2.75, 1.28, true, 0.44);

  // =========================================================================
  // 5. ASSEMBLE NORTH PAVILION & SANJIAO HALL (北楼·三教殿, x = +1.75 .. +5.95)
  // =========================================================================
  const northX = 3.85;
  const northCliffZ = getCliffFaceZ(northX, 5.65);

  // North Tier 1 (五佛殿, y = 5.78 .. 7.98 — staggered +0.4 higher than South!)
  addPavilionStory({
    centerX: northX,
    baseY: 5.78,
    cliffBackZ: northCliffZ + 0.1,
    width: 4.35,
    depth: 1.82,
    height: 2.18,
    bays: 4,
    balconyExtra: 0.58,
    lanternPositions: [0.12, 0.5, 0.88],
    addLanternLightAt: 1,
  });
  addDougongRow(roofsGroup, northX, 7.94, northCliffZ + 2.46, 4.45, 7);
  addCurvedChineseRoof(roofsGroup, northX, 8.14, northCliffZ + 2.22, 5.05, 1.48, 0.56, false, 0.30);

  // North Tier 2 (观音殿, y = 8.18 .. 10.30)
  addPavilionStory({
    centerX: northX - 0.06,
    baseY: 8.18,
    cliffBackZ: northCliffZ + 0.04,
    width: 3.88,
    depth: 1.62,
    height: 2.08,
    bays: 4,
    balconyExtra: 0.50,
    lanternPositions: [0.14, 0.86],
    addLanternLightAt: 1,
  });
  addDougongRow(roofsGroup, northX - 0.06, 10.24, northCliffZ + 2.10, 3.98, 7);
  addCurvedChineseRoof(roofsGroup, northX - 0.06, 10.42, northCliffZ + 1.88, 4.62, 1.38, 0.54, false, 0.30);

  // North Tier 3 (三教殿 — Iconic Hall of Three Religions, y = 10.45 .. 12.42!)
  addPavilionStory({
    centerX: northX - 0.1,
    baseY: 10.45,
    cliffBackZ: northCliffZ - 0.02,
    width: 3.45,
    depth: 1.50,
    height: 1.92,
    bays: 3,
    balconyExtra: 0.45,
    plaqueTex: textures.sanJiaoPlaqueMap,
    hasInteriorShrine: true,
    lanternPositions: [0.14, 0.86],
    addLanternLightAt: 0,
  });
  addDougongRow(roofsGroup, northX - 0.1, 12.36, northCliffZ + 1.88, 3.62, 7);
  addCurvedChineseRoof(roofsGroup, northX - 0.1, 12.56, northCliffZ + 1.12, 4.78, 2.92, 1.42, true, 0.48);

  // =========================================================================
  // 6. SUSPENDED CONNECTING PLANK BRIDGES (长线凌空栈道 — LOWER + UPPER)
  // =========================================================================
  const bridgeCliffZ = getCliffFaceZ(0.05, 6.35);

  // Lower Iconic Long Suspended Plank Bridge (y = 6.46, x = -1.62 .. +1.72)
  const plankCount = 24;
  for (let i = 0; i < plankCount; i++) {
    const px = -1.52 + (i / (plankCount - 1)) * 3.14;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.09, 1.24), hemlockMat);
    plank.position.set(px, 6.52, bridgeCliffZ + 0.96);
    plank.castShadow = true;
    plank.receiveShadow = true;
    pavilionsGroup.add(plank);
  }
  // Crimson bridge railing on front cliff-drop side
  addBalustrade(
    pavilionsGroup,
    -1.6,
    bridgeCliffZ + 1.54,
    1.7,
    bridgeCliffZ + 1.54,
    6.56,
    0.58
  );
  // Subtle cliffside back handrail
  addBalustrade(
    pavilionsGroup,
    -1.5,
    bridgeCliffZ + 0.42,
    1.6,
    bridgeCliffZ + 0.42,
    6.56,
    0.48
  );

  // Connecting timber stair ramps stepping between lower bridge (y=6.52) and South (y=5.45) / North (y=5.85)
  for (let s = 0; s < 6; s++) {
    const t = s / 5;
    // Left stair down to South Tier 1
    const stL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.92), hemlockMat);
    stL.position.set(-1.55 - t * 0.48, 6.45 - t * 0.95, bridgeCliffZ + 1.02 + t * 0.18);
    pavilionsGroup.add(stL);
    // Right stair down to North Tier 1
    const stR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.92), hemlockMat);
    stR.position.set(1.65 + t * 0.42, 6.45 - t * 0.58, bridgeCliffZ + 1.02 + t * 0.18);
    pavilionsGroup.add(stR);
  }

  // Hanging lanterns along the suspended bridge railing posts (iconic night silhouette!)
  addLantern(pavilionsGroup, -0.85, 7.12, bridgeCliffZ + 1.62, 1.2, false);
  addLantern(pavilionsGroup, 0.05, 7.12, bridgeCliffZ + 1.62, 2.7, true);
  addLantern(pavilionsGroup, 0.95, 7.12, bridgeCliffZ + 1.62, 4.1, false);

  // Upper Cliffside Gallery Sky-Walkway (y = 9.48, x = -1.8 .. +1.9) connecting South Tier 2 <-> North Tier 2
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.12, 1.02), hemlockMat);
  upperDeck.position.set(0.05, 9.48, bridgeCliffZ + 0.85);
  upperDeck.castShadow = true;
  pavilionsGroup.add(upperDeck);
  addBalustrade(pavilionsGroup, -1.82, bridgeCliffZ + 1.32, 1.92, bridgeCliffZ + 1.32, 9.54, 0.52);

  // Corridor pillars & covered gallery roof for the upper sky-walkway
  for (const cx of [-1.4, -0.45, 0.5, 1.45]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 1.72, 8), cinnabarMat);
    col.position.set(cx, 9.54 + 0.86, bridgeCliffZ + 1.26);
    pavilionsGroup.add(col);
  }
  const upperBackWall = new THREE.Mesh(new THREE.BoxGeometry(3.75, 1.65, 0.14), wallPlasterMat);
  upperBackWall.position.set(0.05, 9.54 + 0.82, bridgeCliffZ + 0.36);
  pavilionsGroup.add(upperBackWall);
  for (const wx of [-0.92, 0.05, 1.02]) {
    const wPane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.02), latticeWindowMat);
    wPane.position.set(wx, 9.54 + 0.88, bridgeCliffZ + 0.44);
    pavilionsGroup.add(wPane);
  }
  addCurvedChineseRoof(roofsGroup, 0.05, 11.24, bridgeCliffZ + 0.95, 4.12, 1.32, 0.48, false, 0.22);

  // =========================================================================
  // 7. BUILD SINGLE GPU-INSTANCED 3D RIBBED ROOF TILE MESH (小青瓦 + 瓦当)
  // =========================================================================
  const tileGeo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, false);
  const instancedTiles = new THREE.InstancedMesh(tileGeo, roofTileMat, tileInstances.length);
  instancedTiles.castShadow = false;
  instancedTiles.receiveShadow = true;

  const tmpMat = new THREE.Matrix4();
  tileInstances.forEach((td, i) => {
    tmpMat.compose(td.pos, td.quat, td.scl);
    instancedTiles.setMatrixAt(i, tmpMat);
  });
  instancedTiles.instanceMatrix.needsUpdate = true;
  roofsGroup.add(instancedTiles);

  const eaveCapGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
  const instancedCaps = new THREE.InstancedMesh(eaveCapGeo, ridgeGlazeMat, eaveCapInstances.length);
  eaveCapInstances.forEach((cd, i) => {
    tmpMat.compose(cd.pos, cd.quat, cd.scl);
    instancedCaps.setMatrixAt(i, tmpMat);
  });
  instancedCaps.instanceMatrix.needsUpdate = true;
  roofsGroup.add(instancedCaps);

  // =========================================================================
  // DETERMINISTIC UPDATE (SWAYING LANTERNS, SNOW ROOF, EXPLODE RIGGING)
  // =========================================================================
  let snowBlend = 0;

  const update = (time: number, dt: number, weather: WeatherMode, explodeProgress: number) => {
    // 1. Horizontal Cliff-Pull & Vertical Roof Explode Kinematics!
    // Smooth cubic ease for museum-grade mechanical choreography
    const p = explodeProgress * explodeProgress * (3 - 2 * explodeProgress);

    // 27 cantilevered hemlock beams pull cleanly outward from the 27 rock sockets along +Z
    beamsGroup.position.set(0, 0, p * 2.95);

    // 16 slender vertical stilts pull slightly less forward & drop slightly to show auxiliary prop role
    stiltsGroup.position.set(0, -p * 0.48, p * 1.95);

    // Pavilions & suspended walkways pull further forward off the beam deck
    pavilionsGroup.position.set(0, p * 0.24, p * 4.25);

    // Curved tile roofs & Dougong brackets lift vertically upward while staying horizontally aligned with pavilions
    roofsGroup.position.set(0, p * 2.15, p * 4.25);

    // 2. Gentle breeze sway on crimson lanterns
    const windMult = weather === 'snow' ? 1.55 : 1.0;
    for (const lp of lanternPivots) {
      lp.pivot.rotation.z = Math.sin(time * 1.65 * windMult + lp.phase) * lp.amp;
      lp.pivot.rotation.x = Math.cos(time * 1.25 * windMult + lp.phase * 1.3) * lp.amp * 0.65;
    }

    // 3. Climate-calibrated emissive & lantern PointLight intensity (strictly bloom-safe!)
    const targetSnow = weather === 'snow' ? 1.0 : 0.0;
    snowBlend += (targetSnow - snowBlend) * Math.min(1, dt * 4.5 + (dt === 0 ? 1 : 0));
    if (dt === 0) snowBlend = targetSnow;
    roofSnowUniform.value = snowBlend;

    const flicker = 0.94 + 0.06 * Math.sin(time * 5.2);
    if (weather === 'night') {
      lanternCoreMat.emissiveIntensity = 1.85 * flicker;
      latticeWindowMat.emissiveIntensity = 1.25;
      for (const pl of lanternLights) {
        pl.intensity = 6.2 * flicker;
        pl.distance = 12.0;
      }
    } else if (weather === 'snow') {
      lanternCoreMat.emissiveIntensity = 1.55 * flicker;
      latticeWindowMat.emissiveIntensity = 0.95;
      for (const pl of lanternLights) {
        pl.intensity = 3.2 * flicker;
        pl.distance = 9.0;
      }
    } else {
      // Dusk hero
      lanternCoreMat.emissiveIntensity = 1.38 * flicker;
      latticeWindowMat.emissiveIntensity = 0.84;
      for (const pl of lanternLights) {
        pl.intensity = 2.6 * flicker;
        pl.distance = 8.5;
      }
    }
  };

  return {
    root,
    beamsGroup,
    stiltsGroup,
    pavilionsGroup,
    roofsGroup,
    stiltSpecs,
    lanternPivots,
    lanternLights,
    lanternCoreMat,
    latticeWindowMat,
    roofSnowUniform,
    update,
  };
}
