import * as THREE from 'three';
import { WORLD, pondSDF } from './types';
import {
  createBambooTextures,
  createCarvedMarbleTextures,
  createCopperCoinTexture,
  createLotusLeafTexture,
} from './textures';
import {
  createPondFloorCausticsMaterial,
  createPondWaterMaterial,
  createWaterStreamMaterial,
} from './shaders';

export interface PondRig {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  waterMaterial: THREE.ShaderMaterial;
  causticsMaterial: THREE.ShaderMaterial;
  coinMaterial: THREE.MeshStandardMaterial;
  streamMaterial: THREE.ShaderMaterial;
  update: (time: number, bobberXZ: [number, number], rippleStrength: number, splashAge: number, splashXZ: [number, number]) => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds the Crystal-Clear Emerald Wishing Pond (天然寺放生许愿池):
 * - Mossy bluestone basin floor with animated GLSL Voronoi caustics
 * - Carved white-stone cloud-scroll balustrades (汉白玉云纹池栏)
 * - Graceful Arched Carved Stone Bridge (放生石桥) on the west span
 * - Picturesque Bamboo Spring Water Spout (洗手池竹筒引泉) with animated sparkling arc & droplets
 * - Submerged carved Stone Lotus Coin-Basin (聚宝莲台) + 340 glinting sunken copper/gold wishing coins
 * - Floating cupped lotus pads & blooming pink-white lotus flowers
 * - Mossy sunbathing turtle boulders (石上叠龟晒背石)
 * - Custom GLSL Emerald Pond Water surface (interactive ripples + Fresnel reflections)
 */
export function buildWishingPond(): PondRig {
  const group = new THREE.Group();
  const rng = seededRand(88421);

  const marbleTex = createCarvedMarbleTextures();
  const bambooTex = createBambooTextures();
  const coinTex = createCopperCoinTexture();
  const lotusLeafTex = createLotusLeafTexture();

  const marbleMat = new THREE.MeshStandardMaterial({
    map: marbleTex.map,
    normalMap: marbleTex.normalMap,
    roughnessMap: marbleTex.roughnessMap,
    roughness: 0.56,
    metalness: 0.04,
  });

  const darkStoneWallMat = new THREE.MeshStandardMaterial({
    color: 0x4b5c52,
    roughness: 0.85,
    metalness: 0.04,
  });

  // =========================================================================
  // 1. POND BASIN FLOOR (with Voronoi Caustics) + STONE BASIN WALLS
  // =========================================================================
  const causticsMaterial = createPondFloorCausticsMaterial();
  const floorGeo = new THREE.PlaneGeometry(16.2, 10.6, 72, 48);
  floorGeo.rotateX(-Math.PI / 2);
  const fp = floorGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i);
    const z = fp.getZ(i) + WORLD.POND_CZ;
    const sdf = pondSDF(x, z);
    // Gentle organic stone basin bowl: deeper in middle (-1.65), slightly terraced at rim (-0.85 -> +0.55)
    let y: number = WORLD.POND_FLOOR_Y;
    if (sdf > -1.35) {
      const t = THREE.MathUtils.smoothstep(sdf, -1.35, 0.25);
      y = THREE.MathUtils.lerp(WORLD.POND_FLOOR_Y, WORLD.DECK_Y - 0.05, t);
    } else {
      y += Math.sin(x * 0.8) * Math.cos(z * 0.9) * 0.08;
    }
    fp.setXYZ(i, x, y, z);
  }
  floorGeo.computeVertexNormals();
  const floorMesh = new THREE.Mesh(floorGeo, causticsMaterial);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // =========================================================================
  // 2. CARVED WHITE-STONE BALUSTRADES (汉白玉云纹池栏)
  // =========================================================================
  const addBalustradeRun = (
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    railHeight = 0.78
  ) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.2) return;
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const yaw = Math.atan2(dir.x, dir.z);

    const seg = new THREE.Group();
    seg.position.copy(mid);
    seg.rotation.y = yaw;

    // Coping base
    const coping = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, len + 0.14), marbleMat);
    coping.position.y = 0.08;
    // Cloud-carved central slab panel
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.11, railHeight - 0.24, len - 0.1), marbleMat);
    panel.position.y = 0.16 + (railHeight - 0.24) * 0.5;
    // Top rail cap
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, len + 0.12), marbleMat);
    topCap.position.y = railHeight;

    [coping, panel, topCap].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      seg.add(m);
    });

    const postCount = Math.max(2, Math.round(len / 2.15) + 1);
    for (let i = 0; i < postCount; i++) {
      const lz = THREE.MathUtils.lerp(-len * 0.5, len * 0.5, i / (postCount - 1));
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, railHeight + 0.14, 0.2), marbleMat);
      post.position.set(0, (railHeight + 0.14) * 0.5, lz);
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), marbleMat);
      bud.scale.set(1, 1.38, 1);
      bud.position.set(0, railHeight + 0.23, lz);
      post.castShadow = true;
      seg.add(post, bud);
    }

    group.add(seg);
  };

  const yD = WORLD.DECK_Y;
  // South balustrade (splits cleanly at the bridge abutment x = -4.65 .. -2.45; fishing rod rests cleanly atop rail at x = 0.25, z = 8.58!)
  addBalustradeRun(new THREE.Vector3(-6.1, yD, 8.62), new THREE.Vector3(-4.68, yD, 8.62));
  addBalustradeRun(new THREE.Vector3(-2.42, yD, 8.62), new THREE.Vector3(6.1, yD, 8.62));
  // North balustrade (splits cleanly for bridge north landing & central temple walkway)
  addBalustradeRun(new THREE.Vector3(-6.1, yD, -0.42), new THREE.Vector3(-4.68, yD, -0.42));
  addBalustradeRun(new THREE.Vector3(-2.42, yD, -0.42), new THREE.Vector3(-2.15, yD, -0.42));
  addBalustradeRun(new THREE.Vector3(2.15, yD, -0.42), new THREE.Vector3(5.6, yD, -0.42));
  // West balustrade
  addBalustradeRun(new THREE.Vector3(-7.42, yD, 0.95), new THREE.Vector3(-7.42, yD, 7.25));
  // East balustrade (leaves natural mossy rockery & bamboo water spout opening at z = 0.1 .. 2.7)
  addBalustradeRun(new THREE.Vector3(7.42, yD, 2.85), new THREE.Vector3(7.42, yD, 7.25));

  // Exact rounded-corner stone coping curves tracing ONLY the outer pond boundary (leaving NE rockery open!)
  const addCornerCopingArc = (cx: number, cz: number, startAngle: number, endAngle: number) => {
    const pts: THREE.Vector3[] = [];
    const steps = 12;
    const rad = WORLD.POND_CORNER_R + 0.06;
    for (let i = 0; i <= steps; i++) {
      const a = THREE.MathUtils.lerp(startAngle, endAngle, i / steps);
      pts.push(new THREE.Vector3(cx + Math.cos(a) * rad, yD + 0.07, cz + Math.sin(a) * rad));
    }
    const arcCurve = new THREE.CatmullRomCurve3(pts);
    const arc = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 14, 0.14, 8, false), marbleMat);
    arc.receiveShadow = true;
    arc.castShadow = true;
    group.add(arc);
  };
  // NW corner (-5.75, 1.25): angle PI -> 1.5*PI (x <= -5.75, z <= 1.25)
  addCornerCopingArc(-5.75, 1.25, Math.PI, Math.PI * 1.5);
  // SE corner (+5.75, 6.95): angle 0 -> 0.5*PI (x >= +5.75, z >= 6.95)
  addCornerCopingArc(5.75, 6.95, 0, Math.PI * 0.5);
  // SW corner (-5.75, 6.95): angle 0.5*PI -> PI (x <= -5.75, z >= 6.95)
  addCornerCopingArc(-5.75, 6.95, Math.PI * 0.5, Math.PI);

  // =========================================================================
  // 3. ARCHED CARVED STONE BRIDGE (放生石桥) across West Pond Span
  // =========================================================================
  const bridge = new THREE.Group();
  bridge.position.set(WORLD.BRIDGE_X, 0, WORLD.POND_CZ);

  const bridgeLen = 8.9; // runs along local Z from -4.45 to +4.45 (world z: -0.35 to 8.55)
  const bridgeW = 2.18;
  const deckArcY = (lz: number): number => {
    const t = THREE.MathUtils.clamp(lz / (bridgeLen * 0.5), -1, 1);
    return WORLD.DECK_Y + 1.36 * Math.cos(t * Math.PI * 0.5);
  };
  const soffitArcY = (lz: number): number => {
    const t = THREE.MathUtils.clamp(lz / (bridgeLen * 0.5), -1, 1);
    return -0.22 + 1.72 * Math.cos(t * Math.PI * 0.5);
  };

  // Sculpted true stone arch body via ExtrudeGeometry (XY profile extruded along X width)
  const archShape = new THREE.Shape();
  const archSteps = 32;
  for (let i = 0; i <= archSteps; i++) {
    const lz = THREE.MathUtils.lerp(-bridgeLen * 0.5, bridgeLen * 0.5, i / archSteps);
    const y = deckArcY(lz);
    if (i === 0) archShape.moveTo(lz, y);
    else archShape.lineTo(lz, y);
  }
  for (let i = archSteps; i >= 0; i--) {
    const lz = THREE.MathUtils.lerp(-bridgeLen * 0.5, bridgeLen * 0.5, i / archSteps);
    const y = Math.min(deckArcY(lz) - 0.28, soffitArcY(lz));
    archShape.lineTo(lz, y);
  }
  archShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: bridgeW,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  // Rotate so shape's X becomes bridge's Z, and extrusion depth centers along X
  archGeo.translate(0, 0, -bridgeW * 0.5);
  archGeo.rotateY(Math.PI * 0.5);
  const archMesh = new THREE.Mesh(archGeo, marbleMat);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  bridge.add(archMesh);

  // Carved stone steps climbing both slopes of the arched bridge
  const treadCount = 19;
  for (let i = 0; i < treadCount; i++) {
    const lz = THREE.MathUtils.lerp(-bridgeLen * 0.45, bridgeLen * 0.45, i / (treadCount - 1));
    const y = deckArcY(lz);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(bridgeW - 0.26, 0.08, 0.42), marbleMat);
    tread.position.set(0, y + 0.03, lz);
    tread.receiveShadow = true;
    bridge.add(tread);
  }

  // Curved carved white-stone parapets & lotus-bud posts following the bridge arch
  for (const sx of [-1, 1]) {
    const railPts: THREE.Vector3[] = [];
    const postCount = 7;
    for (let i = 0; i < postCount; i++) {
      const lz = THREE.MathUtils.lerp(-bridgeLen * 0.46, bridgeLen * 0.46, i / (postCount - 1));
      const y = deckArcY(lz);
      railPts.push(new THREE.Vector3(sx * (bridgeW * 0.5 - 0.09), y + 0.68, lz));

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 0.18), marbleMat);
      post.position.set(sx * (bridgeW * 0.5 - 0.09), y + 0.42, lz);
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), marbleMat);
      bud.scale.set(1, 1.38, 1);
      bud.position.set(sx * (bridgeW * 0.5 - 0.09), y + 0.92, lz);
      post.castShadow = true;
      bridge.add(post, bud);
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const topRail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 26, 0.075, 8, false), marbleMat);
    topRail.castShadow = true;
    bridge.add(topRail);

    // Recessed parapet slabs following the slope between posts
    for (let i = 0; i < postCount - 1; i++) {
      const z1 = THREE.MathUtils.lerp(-bridgeLen * 0.46, bridgeLen * 0.46, i / (postCount - 1));
      const z2 = THREE.MathUtils.lerp(-bridgeLen * 0.46, bridgeLen * 0.46, (i + 1) / (postCount - 1));
      const y1 = deckArcY(z1);
      const y2 = deckArcY(z2);
      const segLen = Math.hypot(z2 - z1, y2 - y1);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, segLen - 0.12), marbleMat);
      panel.position.set(sx * (bridgeW * 0.5 - 0.09), (y1 + y2) * 0.5 + 0.34, (z1 + z2) * 0.5);
      panel.rotation.x = -Math.atan2(y2 - y1, z2 - z1);
      panel.castShadow = true;
      bridge.add(panel);
    }
  }
  group.add(bridge);

  // =========================================================================
  // 4. BAMBOO SPRING WATER SPOUT (洗手池竹筒引泉) + ANIMATED STREAM & SPLASH
  // =========================================================================
  const spoutGroup = new THREE.Group();
  spoutGroup.position.set(6.48, WORLD.DECK_Y, 1.18);

  const bambooMat = new THREE.MeshStandardMaterial({
    map: bambooTex.map,
    normalMap: bambooTex.normalMap,
    roughness: 0.45,
    metalness: 0.06,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x6e5435, roughness: 0.92 });
  const mossyRockMat = new THREE.MeshStandardMaterial({ color: 0x5c6d5c, roughness: 0.88, flatShading: true });
  const lushMossMat = new THREE.MeshStandardMaterial({ color: 0x427541, roughness: 0.92, flatShading: true });

  // Natural mossy rockery cascade cradling the bamboo spring
  const rockSpecs: Array<[number, number, number, number, number, number]> = [
    [0.35, -0.08, -0.22, 1.15, 0.82, 1.05],
    [-0.18, -0.22, 0.65, 0.88, 0.64, 0.85],
    [0.62, 0.34, -0.62, 0.85, 0.92, 0.78],
    [-0.52, -0.45, -0.45, 0.82, 0.58, 0.76],
  ];
  for (const [rx, ry, rz, sx, sy, sz] of rockSpecs) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), mossyRockMat);
    r.position.set(rx, ry, rz);
    r.scale.set(sx, sy, sz);
    r.castShadow = r.receiveShadow = true;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.42),
      lushMossMat
    );
    cap.position.set(rx, ry + sy * 0.36, rz);
    cap.scale.set(sx * 0.88, sy * 0.55, sz * 0.88);
    spoutGroup.add(r, cap);
  }

  // Carved stone wash-basin (洗手石钵) perched by the bamboo spout
  const stoneBasin = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.42, 0.38, 12), darkStoneWallMat);
  stoneBasin.position.set(-0.22, 0.22, 0.08);
  stoneBasin.castShadow = true;
  spoutGroup.add(stoneBasin);

  // Vertical bamboo feed pipe + lashed bamboo cross-support + tilted pouring spout
  const feedPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.48, 10), bambooMat);
  feedPipe.position.set(0.18, 0.76, -0.18);
  feedPipe.castShadow = true;
  spoutGroup.add(feedPipe);

  // Crossed bamboo cradle legs
  for (const tilt of [-0.36, 0.36]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 1.25, 8), bambooMat);
    leg.position.set(-0.32, 0.48, 0.14 + tilt * 0.18);
    leg.rotation.x = tilt;
    spoutGroup.add(leg);
  }
  const lashing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.025, 6, 12), ropeMat);
  lashing.position.set(-0.32, 0.82, 0.14);
  lashing.rotation.y = Math.PI * 0.5;
  spoutGroup.add(lashing);

  // Main pouring bamboo spout angled cleanly toward the pond splash point (world 5.35, 0, 1.55)
  const spoutTube = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 1.32, 10), bambooMat);
  spoutTube.position.set(-0.24, 0.94, 0.02);
  spoutTube.rotation.z = Math.PI * 0.5 + 0.24;
  spoutTube.rotation.y = -0.32;
  spoutTube.castShadow = true;
  spoutGroup.add(spoutTube);
  group.add(spoutGroup);

  // Animated sparkling parabolic water stream pouring from spout tip into pond!
  const streamMaterial = createWaterStreamMaterial();
  const streamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(5.68, 1.31, 1.37),
    new THREE.Vector3(5.52, 1.02, 1.46),
    new THREE.Vector3(5.41, 0.52, 1.52),
    new THREE.Vector3(WORLD.SPOUT_SPLASH_X, -0.05, WORLD.SPOUT_SPLASH_Z),
  ]);
  const streamMesh = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 24, 0.044, 10, false), streamMaterial);
  group.add(streamMesh);

  // Continuous splashing droplets at bamboo spout impact point
  const spoutDropCount = 24;
  const dropGeo = new THREE.SphereGeometry(0.026, 6, 5);
  const dropMat = new THREE.MeshStandardMaterial({
    color: 0xe6fbf7,
    emissive: 0x8ad6cb,
    emissiveIntensity: 0.32,
    roughness: 0.12,
    transparent: true,
    opacity: 0.82,
  });
  const spoutDrops = new THREE.InstancedMesh(dropGeo, dropMat, spoutDropCount);
  const spoutDropSeeds = Array.from({ length: spoutDropCount }, () => ({
    angle: rng() * Math.PI * 2,
    speed: 0.45 + rng() * 0.65,
    height: 0.26 + rng() * 0.34,
    phase: rng(),
  }));
  group.add(spoutDrops);

  // =========================================================================
  // 5. SCULPTED ORGANIC MOSSY SUNBATHING TURTLE BOULDERS (自然青苔晒背石)
  // =========================================================================
  const wetRockMat = new THREE.MeshStandardMaterial({
    color: 0x46544a,
    roughness: 0.42,
    metalness: 0.06,
  });
  const dryMossRockMat = new THREE.MeshStandardMaterial({
    color: 0x5c7552,
    roughness: 0.88,
    metalness: 0.02,
  });

  const createOrganicRockGeometry = (rx: number, ry: number, rz: number, seedVal: number, flattenTop = true): THREE.BufferGeometry => {
    const geo = new THREE.IcosahedronGeometry(1.0, 3);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n1 = Math.sin(x * 3.1 + seedVal) * Math.cos(z * 2.7 - seedVal * 0.7) * 0.16;
      const n2 = Math.sin((x + y) * 5.2 + seedVal * 1.4) * 0.08;
      // Broader natural skirt near the pond floor, smooth mossy plateau on top for basking turtles
      const skirt = y < 0 ? 1.0 - y * 0.32 : 1.0 - y * 0.14;
      let wy = y * ry;
      if (flattenTop && y > 0.48) {
        wy = THREE.MathUtils.lerp(wy, ry * 0.62, THREE.MathUtils.smoothstep(y, 0.48, 0.92));
      }
      pos.setXYZ(i, x * rx * skirt * (1 + n1 + n2), wy + n2 * ry * 0.3, z * rz * skirt * (1 - n1 * 0.8 + n2));
    }
    geo.computeVertexNormals();
    return geo;
  };

  const addBaskingBoulder = (x: number, z: number, topY: number, rx: number, rz: number, seedVal: number) => {
    const bg = new THREE.Group();
    const h = topY - WORLD.POND_FLOOR_Y;
    // Lower submerged organic rock mass sloping cleanly into the pond bed
    const subRock = new THREE.Mesh(
      createOrganicRockGeometry(rx * 1.15, h * 0.62, rz * 1.12, seedVal, false),
      wetRockMat
    );
    subRock.position.set(x, WORLD.POND_FLOOR_Y + h * 0.34, z);
    subRock.castShadow = subRock.receiveShadow = true;
    bg.add(subRock);

    // Upper sculpted flat-topped basking stone protruding naturally out of the emerald water
    const upperRock = new THREE.Mesh(
      createOrganicRockGeometry(rx * 0.96, h * 0.48, rz * 0.92, seedVal + 2.3, true),
      dryMossRockMat
    );
    upperRock.position.set(x, topY - h * 0.29, z);
    upperRock.castShadow = upperRock.receiveShadow = true;
    bg.add(upperRock);

    // Flanking organic side pebbles / satellite stones breaking up the silhouette
    for (let k = 0; k < 3; k++) {
      const a = seedVal + k * 2.15;
      const sat = new THREE.Mesh(
        createOrganicRockGeometry(rx * 0.42, 0.44, rz * 0.38, seedVal + k * 3.7, false),
        k === 0 ? dryMossRockMat : wetRockMat
      );
      sat.position.set(x + Math.cos(a) * rx * 0.72, topY - 0.36 - k * 0.12, z + Math.sin(a) * rz * 0.68);
      sat.receiveShadow = true;
      bg.add(sat);
    }

    // Soft velvety moss cushion hugging the sunny basking top
    const mossPatch = new THREE.Mesh(
      createOrganicRockGeometry(rx * 0.76, 0.12, rz * 0.70, seedVal + 5.1, true),
      lushMossMat
    );
    mossPatch.position.set(x, topY - 0.04, z);
    mossPatch.receiveShadow = true;
    bg.add(mossPatch);

    group.add(bg);
  };
  // Hero organic mossy boulder for the 3-tier stacked sunbathing turtles!
  addBaskingBoulder(3.72, 1.62, 0.24, 1.05, 0.90, 1.4);
  // Secondary basking boulder near north bridge shadow
  addBaskingBoulder(-0.35, 0.88, 0.18, 0.92, 0.76, 4.2);
  // Accent submerged organic river boulders for underwater depth
  addBaskingBoulder(-5.6, 2.4, -0.45, 0.92, 0.78, 7.1);
  addBaskingBoulder(5.8, 5.8, -0.38, 0.86, 0.72, 9.6);

  // =========================================================================
  // 6. SUBMERGED CARVED STONE LOTUS COIN-BASIN (聚宝莲台) + 340 WISHING COINS
  // =========================================================================
  const lotusBasin = new THREE.Group();
  lotusBasin.position.set(2.05, WORLD.POND_FLOOR_Y, 2.88);

  const basinStoneMat = new THREE.MeshStandardMaterial({
    color: 0x8ea69a,
    roughness: 0.68,
    metalness: 0.08,
  });

  const basinPed = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.92, 0.65, 14), basinStoneMat);
  basinPed.position.y = 0.32;
  lotusBasin.add(basinPed);

  // Sculpted carved stone lotus petals radiating around the submerged wishing bowl
  const petalGeo = new THREE.SphereGeometry(0.32, 10, 8);
  petalGeo.scale(0.85, 1.35, 0.36);
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 10 : 12;
    const rad = ring === 0 ? 0.64 : 0.84;
    const py = ring === 0 ? 0.82 : 0.66;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.28;
      const p = new THREE.Mesh(petalGeo, basinStoneMat);
      p.position.set(Math.cos(a) * rad, py, Math.sin(a) * rad);
      p.rotation.y = -a + Math.PI * 0.5;
      p.rotation.x = ring === 0 ? 0.42 : 0.76;
      lotusBasin.add(p);
    }
  }

  // Concave inner coin-offering bowl
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.52, 0.24, 18), basinStoneMat);
  bowl.position.y = 0.92;
  lotusBasin.add(bowl);
  group.add(lotusBasin);

  // 340+ Glinting Sunken Copper & Gold Wishing Coins (方孔铜钱与金币)
  const coinMaterial = new THREE.MeshStandardMaterial({
    map: coinTex,
    color: 0xf7cf68,
    roughness: 0.22,
    metalness: 0.86,
    emissive: 0xd99b26,
    emissiveIntensity: 0.16,
  });
  const coinGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.016, 12);
  const COIN_COUNT = 340;
  const coinInst = new THREE.InstancedMesh(coinGeo, coinMaterial, COIN_COUNT);
  const dummy = new THREE.Object3D();
  const cGold = new THREE.Color(0xffdf78);
  const cCopper = new THREE.Color(0xd28b3a);
  const cCoin = new THREE.Color();

  for (let i = 0; i < COIN_COUNT; i++) {
    if (i < 135) {
      // Piled gleaming coins brimming inside the submerged stone lotus coin-basin
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * 0.64;
      dummy.position.set(
        2.05 + Math.cos(a) * r,
        WORLD.POND_FLOOR_Y + 1.05 + (1.0 - r / 0.64) * 0.09 + rng() * 0.04,
        2.88 + Math.sin(a) * r
      );
      dummy.rotation.set((rng() - 0.5) * 0.32, rng() * Math.PI * 2, (rng() - 0.5) * 0.32);
    } else {
      // Scattered across the mossy pond floor catching underwater caustics
      let cx = 0;
      let cz = WORLD.POND_CZ;
      for (let attempt = 0; attempt < 8; attempt++) {
        cx = -5.8 + rng() * 11.8;
        cz = 0.5 + rng() * 7.2;
        if (pondSDF(cx, cz) < -1.1) break;
      }
      dummy.position.set(cx, WORLD.POND_FLOOR_Y + 0.08, cz);
      dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
    }
    const sc = 0.78 + rng() * 0.55;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    coinInst.setMatrixAt(i, dummy.matrix);
    cCoin.copy(cCopper).lerp(cGold, rng() > 0.38 ? 0.85 : 0.25);
    coinInst.setColorAt(i, cCoin);
  }
  coinInst.instanceMatrix.needsUpdate = true;
  if (coinInst.instanceColor) coinInst.instanceColor.needsUpdate = true;
  group.add(coinInst);

  // =========================================================================
  // 7. FLOATING CUPPED LOTUS PADS & BLOOMING PINK-WHITE LOTUS FLOWERS
  // =========================================================================
  const lotusGroup = new THREE.Group();
  const padGeo = new THREE.CylinderGeometry(0.46, 0.38, 0.04, 18, 1, false, 0.16, Math.PI * 2 - 0.32);
  // Gently cup the lotus pad upward at rim
  const pp = padGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pp.count; i++) {
    const px = pp.getX(i);
    const pz = pp.getZ(i);
    const r = Math.hypot(px, pz);
    pp.setY(i, pp.getY(i) + r * r * 0.16);
  }
  padGeo.computeVertexNormals();

  const padMat = new THREE.MeshStandardMaterial({
    map: lotusLeafTex,
    roughness: 0.52,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const petalOuterMat = new THREE.MeshStandardMaterial({
    color: 0xf4a8bc,
    roughness: 0.44,
    emissive: 0x4a1628,
    emissiveIntensity: 0.12,
    side: THREE.DoubleSide,
  });
  const petalInnerMat = new THREE.MeshStandardMaterial({
    color: 0xfff0f4,
    roughness: 0.38,
    emissive: 0x3b1824,
    emissiveIntensity: 0.10,
    side: THREE.DoubleSide,
  });
  const stamenMat = new THREE.MeshStandardMaterial({
    color: 0xf2c641,
    roughness: 0.48,
    emissive: 0x6b4708,
    emissiveIntensity: 0.22,
  });

  const createLotusFlower = (scale: number): THREE.Group => {
    const fl = new THREE.Group();
    const fPetalGeo = new THREE.SphereGeometry(0.14, 8, 6);
    fPetalGeo.scale(0.55, 1.4, 0.25);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(fPetalGeo, petalOuterMat);
      p.position.set(Math.cos(a) * 0.14, 0.12, Math.sin(a) * 0.14);
      p.rotation.y = -a + Math.PI * 0.5;
      p.rotation.x = 0.72;
      fl.add(p);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.32;
      const p = new THREE.Mesh(fPetalGeo, petalInnerMat);
      p.position.set(Math.cos(a) * 0.08, 0.16, Math.sin(a) * 0.08);
      p.rotation.y = -a + Math.PI * 0.5;
      p.rotation.x = 0.38;
      fl.add(p);
    }
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.04, 0.08, 8), stamenMat);
    core.position.y = 0.16;
    fl.add(core);
    fl.scale.setScalar(scale);
    return fl;
  };

  // Curated lotus clusters kept strictly clear of fishing bobber (1.52, 4.22), stone bridge, and basking rocks!
  const lotusClusters: Array<{ cx: number; cz: number; pads: number; flowers: number }> = [
    { cx: 5.55, cz: 4.55, pads: 9, flowers: 4 },
    { cx: 4.35, cz: 6.85, pads: 8, flowers: 3 },
    { cx: -0.95, cz: 6.95, pads: 7, flowers: 2 },
    { cx: -5.65, cz: 5.65, pads: 8, flowers: 3 },
    { cx: -5.55, cz: 1.45, pads: 6, flowers: 2 },
    { cx: 2.35, cz: 0.65, pads: 5, flowers: 2 },
  ];

  const floatingLotusItems: Array<{ obj: THREE.Object3D; baseY: number; phase: number }> = [];
  for (const cl of lotusClusters) {
    for (let i = 0; i < cl.pads; i++) {
      const a = (i / cl.pads) * Math.PI * 2 + rng() * 0.5;
      const r = 0.25 + rng() * 1.15;
      const px = cl.cx + Math.cos(a) * r;
      const pz = cl.cz + Math.sin(a) * r;
      if (pondSDF(px, pz) > -0.55) continue;
      // Keep clear of bobber catch zone & basking boulders & bridge piers
      if (Math.hypot(px - WORLD.BOBBER_IDLE_X, pz - WORLD.BOBBER_IDLE_Z) < 1.55) continue;
      if (Math.hypot(px - 3.72, pz - 1.62) < 1.28) continue;
      if (Math.abs(px - WORLD.BRIDGE_X) < 1.22) continue;

      const pad = new THREE.Mesh(padGeo, padMat);
      const sc = 0.68 + rng() * 0.62;
      pad.scale.set(sc, 1, sc);
      pad.position.set(px, WORLD.WATER_Y + 0.014, pz);
      pad.rotation.y = rng() * Math.PI * 2;
      pad.receiveShadow = true;
      lotusGroup.add(pad);
      floatingLotusItems.push({ obj: pad, baseY: WORLD.WATER_Y + 0.014, phase: rng() * Math.PI * 2 });

      if (i < cl.flowers) {
        const flower = createLotusFlower(0.88 + rng() * 0.35);
        flower.position.set(px + (rng() - 0.5) * 0.16, WORLD.WATER_Y + 0.03, pz + (rng() - 0.5) * 0.16);
        lotusGroup.add(flower);
        floatingLotusItems.push({ obj: flower, baseY: WORLD.WATER_Y + 0.03, phase: rng() * Math.PI * 2 });
      }
    }
  }
  group.add(lotusGroup);

  // =========================================================================
  // 8. CUSTOM GLSL EMERALD POND WATER SURFACE (Click-to-cast raycast target)
  // =========================================================================
  const waterMaterial = createPondWaterMaterial();
  const waterGeo = new THREE.PlaneGeometry(15.2, 9.4, 96, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMaterial);
  waterMesh.position.set(WORLD.POND_CX, WORLD.WATER_Y, WORLD.POND_CZ);
  waterMesh.renderOrder = 4;
  waterMesh.name = 'wishing-pond-water';
  group.add(waterMesh);

  const update = (
    time: number,
    bobberXZ: [number, number],
    rippleStrength: number,
    splashAge: number,
    splashXZ: [number, number]
  ) => {
    waterMaterial.uniforms.uTime.value = time;
    waterMaterial.uniforms.uBobberPos.value.set(bobberXZ[0], bobberXZ[1]);
    waterMaterial.uniforms.uRippleStrength.value = rippleStrength;
    waterMaterial.uniforms.uSplashAge.value = splashAge;
    waterMaterial.uniforms.uSplashPos.value.set(splashXZ[0], splashXZ[1]);
    causticsMaterial.uniforms.uTime.value = time;
    streamMaterial.uniforms.uTime.value = time;

    // Gentle bobbing lotus pads & flowers
    for (const item of floatingLotusItems) {
      item.obj.position.y = item.baseY + Math.sin(time * 1.45 + item.phase) * 0.012;
      item.obj.rotation.z = Math.sin(time * 1.15 + item.phase) * 0.032;
    }

    // Continuous bamboo spout splash spray droplets
    for (let i = 0; i < spoutDropCount; i++) {
      const s = spoutDropSeeds[i];
      const t = (time * 1.65 + s.phase) % 1.0;
      const r = t * 0.44 * s.speed;
      const y = 4.0 * s.height * t * (1.0 - t);
      dummy.position.set(
        WORLD.SPOUT_SPLASH_X + Math.cos(s.angle) * r,
        WORLD.WATER_Y + 0.02 + y,
        WORLD.SPOUT_SPLASH_Z + Math.sin(s.angle) * r
      );
      const sc = Math.sin(t * Math.PI) * 1.15;
      dummy.scale.setScalar(Math.max(0.001, sc));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      spoutDrops.setMatrixAt(i, dummy.matrix);
    }
    spoutDrops.instanceMatrix.needsUpdate = true;
  };

  update(0, [WORLD.BOBBER_IDLE_X, WORLD.BOBBER_IDLE_Z], 0.45, 10.0, [WORLD.BOBBER_IDLE_X, WORLD.BOBBER_IDLE_Z]);

  return {
    group,
    waterMesh,
    waterMaterial,
    causticsMaterial,
    coinMaterial,
    streamMaterial,
    update,
  };
}
