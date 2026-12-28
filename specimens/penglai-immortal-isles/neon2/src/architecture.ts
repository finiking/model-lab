import * as THREE from 'three';
import { AtmospherePreset, ProceduralTextureSet, UpdatableSystem } from './types';

interface ArchMaterials {
  roof: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  jade: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  window: THREE.MeshStandardMaterial;
  lantern: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  talisman: THREE.MeshBasicMaterial;
  incense: THREE.MeshBasicMaterial;
}

/**
 * Builds an authentic classical Chinese rectangular hip-and-gable roof (歇山顶 / 庑殿顶)
 * with concave catenary slope and dramatic upturned flying eaves at all 4 corners (飞檐翘角).
 */
function buildCurvedRectRoof(
  width: number,
  depth: number,
  height: number,
  ridgeWidth: number,
  eaveLift: number,
  mats: ArchMaterials,
  addRidgeFinials = true
): THREE.Group {
  const group = new THREE.Group();
  const segsPerSide = 12;
  const slopeRings = 10;
  const totalPerim = segsPerSide * 4;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const halfRidge = ridgeWidth * 0.5;

  // Parametric boundary point on rectangle perimeter (s in [0, totalPerim])
  const perimPoint = (s: number): { x: number; z: number; cornerWeight: number; uPos: number } => {
    const side = Math.floor(s / segsPerSide) % 4;
    const f = (s % segsPerSide) / segsPerSide; // 0..1 along side
    // Corner proximity weight (1 at corners, 0 at edge midpoint)
    const cw = Math.pow(Math.max(Math.abs(f * 2 - 1), 0), 2.4);
    let x = 0;
    let z = 0;
    if (side === 0) {
      x = -halfW + f * width;
      z = halfD;
    } else if (side === 1) {
      x = halfW;
      z = halfD - f * depth;
    } else if (side === 2) {
      x = halfW - f * width;
      z = -halfD;
    } else {
      x = -halfW;
      z = -halfD + f * depth;
    }
    return { x, z, cornerWeight: cw, uPos: s / segsPerSide };
  };

  for (let r = 0; r <= slopeRings; r++) {
    const t = r / slopeRings; // 0 = outer flying eave edge, 1 = top ridge crest
    // Authentic Chinese concave catenary roof curve (举折)
    const baseY = Math.pow(t, 1.48) * height;
    for (let s = 0; s <= totalPerim; s++) {
      const p = perimPoint(s === totalPerim ? 0 : s);
      // Target point on central ridge segment at t = 1
      const rx = THREE.MathUtils.clamp(p.x * (halfRidge / Math.max(halfW, 0.01)), -halfRidge, halfRidge);
      const rz = 0;

      // Subtle flare outward at upturned corner eaves
      const flare = (1.0 - t) * (1.0 - t) * p.cornerWeight * 0.14;
      const x = THREE.MathUtils.lerp(p.x * (1.0 + flare), rx, t);
      const z = THREE.MathUtils.lerp(p.z * (1.0 + flare), rz, t);
      // Dramatic upturned flying eave corner sweep (飞檐翘角)
      const cornerKick = Math.pow(1.0 - t, 2.2) * p.cornerWeight * eaveLift;
      const y = baseY + cornerKick;

      positions.push(x, y, z);
      // v = 0 at outer eave (so gilded drip tiles line the eave!), v = 1 at ridge
      uvs.push(p.uPos * 2.5, t);
    }
  }

  const stride = totalPerim + 1;
  for (let r = 0; r < slopeRings; r++) {
    for (let s = 0; s < totalPerim; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const roofMesh = new THREE.Mesh(geo, mats.roof);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Dark sandalwood underside ceiling slab tucked cleanly beneath roof so looking up from View 2 looks solid & architectural
  const underMesh = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.88, 0.24, depth * 0.88),
    mats.darkWood
  );
  underMesh.position.y = 0.25;
  group.add(underMesh);

  // Gilded main ridge beam (正脊) & 4 curved hip corner ridges (垂脊/戗脊)
  if (ridgeWidth > 0.2) {
    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(ridgeWidth + 0.35, 0.36, 0.36), mats.gold);
    ridgeBeam.position.y = height + 0.14;
    group.add(ridgeBeam);

    if (addRidgeFinials) {
      // Sculpted curled Chiwen dragon-fish finials (鸱吻) at both ends of main ridge
      const finialGeo = new THREE.ConeGeometry(0.28, 1.05, 6);
      for (const side of [-1, 1]) {
        const finial = new THREE.Mesh(finialGeo, mats.gold);
        finial.position.set(side * (halfRidge + 0.12), height + 0.62, 0);
        finial.rotation.z = -side * 0.28;
        group.add(finial);
      }
      // Central imperial lotus-orb crest
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 1), mats.gold);
      orb.position.set(0, height + 0.56, 0);
      group.add(orb);
    }
  }

  // 4 sweeping gilded corner hip ridges + upturned corner ornaments
  const cornerSigns: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const [sx, sz] of cornerSigns) {
    const pts = [
      new THREE.Vector3(sx * halfRidge, height + 0.1, 0),
      new THREE.Vector3(sx * THREE.MathUtils.lerp(halfW, halfRidge, 0.45), height * 0.42 + eaveLift * 0.2, sz * halfD * 0.52),
      new THREE.Vector3(sx * halfW * 1.14, eaveLift + 0.08, sz * halfD * 1.14),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const hipMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.13, 6, false), mats.gold);
    group.add(hipMesh);

    // Upturned gilded flying-eave tip spire
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.58, 5), mats.gold);
    tip.position.set(sx * halfW * 1.15, eaveLift + 0.3, sz * halfD * 1.15);
    tip.rotation.z = -sx * 0.42;
    tip.rotation.x = sz * 0.42;
    group.add(tip);
  }

  return group;
}

/**
 * Builds an authentic Chinese polygonal curved roof (Octagonal Pagoda / Hexagonal Kiosk)
 * with concave eaves and sweeping upturned flying corners.
 */
function buildCurvedPolygonRoof(
  sides: number,
  radius: number,
  height: number,
  eaveLift: number,
  mats: ArchMaterials,
  topRadius = 0.08
): THREE.Group {
  const group = new THREE.Group();
  const subPerEdge = 6;
  const totalPerim = sides * subPerEdge;
  const rings = 9;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const verts: [number, number][] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    verts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }

  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const baseY = Math.pow(t, 1.52) * height;
    for (let s = 0; s <= totalPerim; s++) {
      const idx = s % totalPerim;
      const edge = Math.floor(idx / subPerEdge);
      const f = (idx % subPerEdge) / subPerEdge;
      const vA = verts[edge];
      const vB = verts[(edge + 1) % sides];
      const px = THREE.MathUtils.lerp(vA[0], vB[0], f);
      const pz = THREE.MathUtils.lerp(vA[1], vB[1], f);
      const cornerWeight = Math.pow(Math.max(Math.abs(f * 2 - 1), 0), 2.2);

      const flare = (1.0 - t) * (1.0 - t) * cornerWeight * 0.16;
      const shrink = THREE.MathUtils.lerp(1.0 + flare, topRadius / Math.max(radius, 0.1), t);
      const y = baseY + Math.pow(1.0 - t, 2.2) * cornerWeight * eaveLift;

      positions.push(px * shrink, y, pz * shrink);
      uvs.push((s / subPerEdge) * 1.5, t);
    }
  }

  const stride = totalPerim + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < totalPerim; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mats.roof);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Solid underside soffit
  const under = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.84, 0.22, sides), mats.darkWood);
  under.position.y = 0.2;
  under.rotation.y = Math.PI / sides;
  group.add(under);

  // Gilded radial hip ribs + upturned corner finials
  for (let i = 0; i < sides; i++) {
    const [vx, vz] = verts[i];
    const pts = [
      new THREE.Vector3((vx / radius) * topRadius, height + 0.08, (vz / radius) * topRadius),
      new THREE.Vector3(vx * 0.56, height * 0.36 + eaveLift * 0.22, vz * 0.56),
      new THREE.Vector3(vx * 1.15, eaveLift + 0.08, vz * 1.15),
    ];
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.09, 5, false), mats.gold);
    group.add(rib);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 5), mats.gold);
    tip.position.set(vx * 1.16, eaveLift + 0.26, vz * 1.16);
    group.add(tip);
  }

  return group;
}

/**
 * Adds a carved white-jade balustrade run with lotus-bud pillar posts (望柱).
 */
function addBalustradeRun(
  parent: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  mats: ArchMaterials,
  height = 0.88,
  stepSpacing = 1.9
): void {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  if (len < 0.3) return;
  const count = Math.max(2, Math.round(len / stepSpacing) + 1);
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  const yaw = Math.atan2(dir.x, dir.z);

  // Carved slab wall + upper rail
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, height * 0.72, len), mats.jade);
  wall.position.set(mid.x, mid.y + height * 0.36, mid.z);
  wall.rotation.y = yaw;
  wall.castShadow = true;
  wall.receiveShadow = true;
  parent.add(wall);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, len + 0.12), mats.jade);
  rail.position.set(mid.x, mid.y + height * 0.78, mid.z);
  rail.rotation.y = yaw;
  parent.add(rail);

  const postGeo = new THREE.BoxGeometry(0.28, height + 0.16, 0.28);
  const lotusGeo = new THREE.OctahedronGeometry(0.15, 0);
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const px = THREE.MathUtils.lerp(start.x, end.x, f);
    const py = THREE.MathUtils.lerp(start.y, end.y, f);
    const pz = THREE.MathUtils.lerp(start.z, end.z, f);
    const post = new THREE.Mesh(postGeo, mats.jade);
    post.position.set(px, py + (height + 0.16) * 0.5, pz);
    parent.add(post);

    const finial = new THREE.Mesh(lotusGeo, mats.gold);
    finial.position.set(px, py + height + 0.26, pz);
    parent.add(finial);
  }
}

/**
 * Adds a classical glowing stone/palace lantern (宫灯 / 石灯笼).
 */
function buildPalaceLantern(mats: ArchMaterials, scale = 1.0, hanging = false): THREE.Group {
  const g = new THREE.Group();
  if (!hanging) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.35, 6), mats.jade);
    ped.position.y = 0.675;
    g.add(ped);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.48, 6), mats.lantern);
    glow.position.y = 1.56;
    g.add(glow);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.34, 6), mats.roof);
    cap.position.y = 1.94;
    g.add(cap);
  } else {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), mats.gold);
    cord.position.y = -0.45;
    g.add(cord);
    const topRing = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.14, 6), mats.gold);
    topRing.position.y = -0.92;
    g.add(topRing);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), mats.lantern);
    body.scale.set(0.95, 1.25, 0.95);
    body.position.y = -1.32;
    g.add(body);
    const botRing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.16, 6), mats.gold);
    botRing.position.y = -1.76;
    g.add(botRing);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 5), mats.wood);
    tassel.rotation.x = Math.PI;
    tassel.position.y = -2.04;
    g.add(tassel);
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Adds a patinated bronze tripod incense cauldron (青铜三足宝鼎) with rising smoke ribbons.
 */
function buildIncenseCauldron(
  mats: ArchMaterials,
  smokeMeshes: THREE.Mesh[]
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.35, 8), mats.jade);
  base.position.y = 0.175;
  g.add(base);

  // 3 sculpted tripod legs
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.85, 6), mats.bronze);
    leg.position.set(Math.cos(a) * 0.52, 0.72, Math.sin(a) * 0.52);
    g.add(leg);
  }

  // Cauldron belly & golden rim
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 8), mats.bronze);
  bowl.scale.set(1, 0.76, 1);
  bowl.position.y = 1.42;
  g.add(bowl);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 6, 16), mats.gold);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.y = 1.88;
  g.add(rim);

  // Twin upright cauldron ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 5, 12), mats.gold);
    ear.position.set(s * 0.72, 2.02, 0);
    g.add(ear);
  }

  // Warm glowing ember bed
  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.54, 12), mats.lantern);
  ember.rotation.x = -Math.PI * 0.5;
  ember.position.y = 1.86;
  g.add(ember);

  // Rising gossamer incense wisp ribbon
  const smokeGeo = new THREE.PlaneGeometry(0.9, 5.2, 1, 10);
  smokeGeo.translate(0, 2.6, 0);
  const s1 = new THREE.Mesh(smokeGeo, mats.incense);
  s1.position.y = 1.92;
  const s2 = new THREE.Mesh(smokeGeo, mats.incense);
  s2.position.y = 1.92;
  s2.rotation.y = Math.PI * 0.5;
  g.add(s1, s2);
  smokeMeshes.push(s1, s2);

  return g;
}

/**
 * 1. Summit Immortal Grand Pavilion (蓬莱玉清主殿) — grounded solidly on Main Peak at (0, 26.0, -3.5)
 */
function buildGrandPavilion(mats: ArchMaterials, smokeMeshes: THREE.Mesh[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SummitGrandPavilion';
  group.position.set(0, 26.0, -3.5);

  // 3-Tier Carved White-Jade Sumeru Terrace (三层汉白玉须弥座)
  const tiers: [number, number, number, number][] = [
    [19.2, 14.0, 1.05, 0.28], // sunk 0.25 into plateau -> top y = 0.80
    [16.8, 12.0, 0.82, 1.21], // top y = 1.62
    [14.6, 10.0, 0.78, 2.01], // top y = 2.40
  ];

  for (const [w, d, h, cy] of tiers) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.jade);
    slab.position.y = cy;
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);

    // Subtle gilded trim cornice around plinth top
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.1, d + 0.16), mats.gold);
    trim.position.y = cy + h * 0.5 - 0.05;
    group.add(trim);
  }

  // Carved balustrades wrapping tier 1 & tier 3 (leaving front axial stair opening x in [-2.3, 2.3])
  const addTerraceRails = (hw: number, hd: number, y: number, openFront: boolean) => {
    addBalustradeRun(group, new THREE.Vector3(-hw, y, -hd), new THREE.Vector3(hw, y, -hd), mats);
    addBalustradeRun(group, new THREE.Vector3(-hw, y, -hd), new THREE.Vector3(-hw, y, hd), mats);
    addBalustradeRun(group, new THREE.Vector3(hw, y, -hd), new THREE.Vector3(hw, y, hd), mats);
    if (openFront) {
      addBalustradeRun(group, new THREE.Vector3(-hw, y, hd), new THREE.Vector3(-2.35, y, hd), mats);
      addBalustradeRun(group, new THREE.Vector3(2.35, y, hd), new THREE.Vector3(hw, y, hd), mats);
    } else {
      addBalustradeRun(group, new THREE.Vector3(-hw, y, hd), new THREE.Vector3(hw, y, hd), mats);
    }
  };
  addTerraceRails(9.45, 6.85, 0.8, true);
  addTerraceRails(7.15, 4.85, 2.4, true);

  // Imperial Marble Front Steps ascending onto the Sumeru Plinth (z = +8.8 -> +4.8 local)
  const stepCount = 10;
  for (let i = 0; i < stepCount; i++) {
    const f = i / (stepCount - 1);
    const sy = 0.12 + f * 2.18;
    const sz = 8.4 - f * 3.6;
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 0.52), mats.jade);
    step.position.set(0, sy, sz);
    step.receiveShadow = true;
    group.add(step);
  }
  // Stepped side cheek walls flanking imperial stairs
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.4, 4.2), mats.jade);
    cheek.position.set(s * 2.45, 1.15, 6.5);
    cheek.rotation.x = 0.44;
    group.add(cheek);
  }

  // Helper to build one architectural story (vermilion columns, glowing lattice core, DouGong brackets)
  const buildStory = (
    yBase: number,
    w: number,
    d: number,
    h: number,
    colsX: number,
    colsZ: number
  ) => {
    // Inner glowing palace hall core with warm amber carved lattice windows
    const core = new THREE.Mesh(new THREE.BoxGeometry(w - 1.3, h - 0.35, d - 1.3), mats.window);
    core.position.y = yBase + h * 0.5;
    core.castShadow = true;
    group.add(core);

    // Vermilion structural corner piers & eaves frame
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.42, d + 0.3), mats.wood);
    beamTop.position.y = yBase + h - 0.15;
    group.add(beamTop);

    // Layered golden DouGong bracket frieze (斗拱) tucked right under the eave beam
    const dougong = new THREE.Mesh(new THREE.BoxGeometry(w + 0.72, 0.38, d + 0.72), mats.gold);
    dougong.position.y = yBase + h + 0.18;
    group.add(dougong);

    // Perimeter vermilion columns on white-jade drum bases (柱础)
    const colGeo = new THREE.CylinderGeometry(0.24, 0.26, h, 8);
    const drumGeo = new THREE.CylinderGeometry(0.36, 0.42, 0.28, 8);

    const placeCol = (cx: number, cz: number) => {
      const col = new THREE.Mesh(colGeo, mats.wood);
      col.position.set(cx, yBase + h * 0.5, cz);
      col.castShadow = true;
      group.add(col);
      const drum = new THREE.Mesh(drumGeo, mats.jade);
      drum.position.set(cx, yBase + 0.14, cz);
      group.add(drum);
    };

    const hw = w * 0.5;
    const hd = d * 0.5;
    for (let i = 0; i < colsX; i++) {
      const x = THREE.MathUtils.lerp(-hw, hw, i / (colsX - 1));
      placeCol(x, hd);
      placeCol(x, -hd);
    }
    for (let j = 1; j < colsZ - 1; j++) {
      const z = THREE.MathUtils.lerp(-hd, hd, j / (colsZ - 1));
      placeCol(-hw, z);
      placeCol(hw, z);
    }
  };

  // Story 1 (Y = 2.4..7.4 local -> 28.4..33.4 world)
  buildStory(2.4, 12.6, 8.2, 5.0, 6, 4);
  // Lower Sweeping Triple-Eave Roof Tier 1
  const roof1 = buildCurvedRectRoof(18.6, 13.4, 3.1, 11.4, 1.35, mats, false);
  roof1.position.y = 7.35;
  group.add(roof1);

  // Story 2 (Y = 9.7..13.3 local -> 35.7..39.3 world)
  buildStory(9.7, 9.8, 6.4, 3.6, 5, 3);
  addTerraceRails(5.4, 3.65, 9.65, false);
  // Middle Sweeping Curved Roof Tier 2
  const roof2 = buildCurvedRectRoof(15.2, 11.0, 2.7, 9.0, 1.2, mats, false);
  roof2.position.y = 13.25;
  group.add(roof2);

  // Story 3 Clerestory (Y = 15.2..17.6 local -> 41.2..43.6 world)
  buildStory(15.2, 7.2, 4.6, 2.4, 4, 3);
  // Grand Sweeping Top Hip-and-Gable Roof (重檐歇山顶 -> ridge Y = 47.6 world, Chiwen Y = 48.6)
  const roof3 = buildCurvedRectRoof(12.6, 8.9, 3.9, 6.4, 1.35, mats, true);
  roof3.position.y = 17.55;
  group.add(roof3);

  // Flanking bronze tripod incense cauldrons (青铜三足宝鼎) & palace stone lanterns on front plaza
  for (const s of [-1, 1]) {
    const cauldron = buildIncenseCauldron(mats, smokeMeshes);
    cauldron.position.set(s * 5.6, 0.0, 8.6);
    group.add(cauldron);

    const lantern = buildPalaceLantern(mats, 1.08, false);
    lantern.position.set(s * 3.1, 0.8, 7.1);
    group.add(lantern);

    const lanternOuter = buildPalaceLantern(mats, 1.0, false);
    lanternOuter.position.set(s * 9.2, 0.8, 6.6);
    group.add(lanternOuter);
  }

  // Grand Axial Cloud-Step Staircase (九重云阶) connecting Main Terrace (z=+5.8, Y=26.0) down to Front Arrival Terrace (z=+11.4, Y=22.0)
  // Local coords: z = +9.3..+14.9, y = 0.0..-4.0
  const grandSteps = 16;
  for (let i = 0; i < grandSteps; i++) {
    const f = i / (grandSteps - 1);
    const sy = THREE.MathUtils.lerp(-0.1, -3.95, f);
    const sz = THREE.MathUtils.lerp(9.3, 14.9, f);
    const step = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.34, 0.56), mats.jade);
    step.position.set(0, sy, sz);
    step.receiveShadow = true;
    group.add(step);
  }
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 6.9), mats.jade);
    rail.position.set(s * 2.75, -1.6, 12.1);
    rail.rotation.x = 0.61;
    group.add(rail);

    const topLantern = buildPalaceLantern(mats, 0.96, false);
    topLantern.position.set(s * 3.0, 0.0, 9.2);
    group.add(topLantern);

    const botLantern = buildPalaceLantern(mats, 0.96, false);
    botLantern.position.set(s * 3.0, -4.0, 15.1);
    group.add(botLantern);
  }

  return group;
}

/**
 * 2. Five-Story Octagonal Sword-Vault Pagoda (五层藏剑阁) on East Peak (+37.5, 20.5, +6.0)
 */
function buildSwordVaultPagoda(mats: ArchMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'EastSwordVaultPagoda';
  group.position.set(37.5, 20.5, 6.0);

  // Grounded 2-tier octagonal white-jade terrace
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.6, 1.0, 8), mats.jade);
  base1.position.y = 0.25;
  base1.receiveShadow = true;
  group.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.4, 0.78, 8), mats.jade);
  base2.position.y = 1.14;
  base2.receiveShadow = true;
  group.add(base2);

  // Octagonal balustrade posts around lower terrace
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const a2 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    if (i === 5) continue; // open west bridge entry facing Main Peak
    addBalustradeRun(
      group,
      new THREE.Vector3(Math.cos(a1) * 5.95, 0.75, Math.sin(a1) * 5.95),
      new THREE.Vector3(Math.cos(a2) * 5.95, 0.75, Math.sin(a2) * 5.95),
      mats,
      0.82,
      2.2
    );
  }

  // 5 gracefully tapering octagonal stories
  let curY = 1.52;
  for (let s = 0; s < 5; s++) {
    const shrink = 1.0 - s * 0.125;
    const bodyR = 3.85 * shrink;
    const storyH = (3.45 - s * 0.24);
    const roofR = 5.65 * shrink;
    const roofH = s === 4 ? 3.2 : 1.78 * shrink;

    // Glowing octagonal core + vermilion columns
    const core = new THREE.Mesh(new THREE.CylinderGeometry(bodyR * 0.86, bodyR * 0.88, storyH, 8), mats.window);
    core.position.y = curY + storyH * 0.5;
    core.rotation.y = Math.PI / 8;
    core.castShadow = true;
    group.add(core);

    // Gilded DouGong collar ring
    const dg = new THREE.Mesh(new THREE.CylinderGeometry(bodyR * 1.08, bodyR * 1.02, 0.34, 8), mats.gold);
    dg.position.y = curY + storyH;
    dg.rotation.y = Math.PI / 8;
    group.add(dg);

    // 8 Perimeter vermilion columns
    const colGeo = new THREE.CylinderGeometry(0.16 * shrink + 0.04, 0.18 * shrink + 0.04, storyH, 6);
    for (let c = 0; c < 8; c++) {
      const a = (c / 8) * Math.PI * 2 + Math.PI / 8;
      const col = new THREE.Mesh(colGeo, mats.wood);
      col.position.set(Math.cos(a) * bodyR, curY + storyH * 0.5, Math.sin(a) * bodyR);
      group.add(col);
    }

    // Wrap balcony collar on upper tiers
    if (s > 0) {
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(bodyR * 1.18, bodyR * 1.12, 0.45, 8), mats.jade);
      bal.position.y = curY + 0.22;
      bal.rotation.y = Math.PI / 8;
      group.add(bal);
    }

    // Sweeping octagonal curved roof with upturned flying eaves
    const roof = buildCurvedPolygonRoof(
      8,
      roofR,
      roofH,
      0.88 * shrink + 0.18,
      mats,
      s === 4 ? 0.16 : bodyR * 0.72
    );
    roof.position.y = curY + storyH - 0.06;
    group.add(roof);

    curY += storyH + roofH * (s === 4 ? 1.0 : 0.54);
  }

  // Gleaming multi-ring gilded bronze spire (鎏金宝刹)
  const spirePole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 4.4, 8), mats.gold);
  spirePole.position.y = curY + 2.1;
  group.add(spirePole);
  for (let r = 0; r < 4; r++) {
    const disc = new THREE.Mesh(new THREE.TorusGeometry(0.46 - r * 0.08, 0.06, 6, 12), mats.gold);
    disc.rotation.x = Math.PI * 0.5;
    disc.position.y = curY + 0.75 + r * 0.65;
    group.add(disc);
  }
  const crownOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), mats.lantern);
  crownOrb.position.y = curY + 4.35;
  group.add(crownOrb);

  // Pair of approach lanterns facing East Sky-Bridge
  for (const dz of [-1.8, 1.8]) {
    const l = buildPalaceLantern(mats, 0.92, false);
    l.position.set(-6.3, 0.0, dz);
    group.add(l);
  }

  return group;
}

/**
 * 3. Hexagonal Waterfall Viewing Kiosk (观瀑亭) perched on West Cliff (-29.8, 19.5, +11.2)
 */
function buildViewingKiosk(mats: ArchMaterials, hangingLanterns: THREE.Group[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'WestWaterfallViewingKiosk';
  group.position.set(-29.8, 19.5, 11.2);

  // Grounded hexagonal white-jade plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.55, 0.95, 6), mats.jade);
  base.position.y = 0.22;
  base.receiveShadow = true;
  group.add(base);

  const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 3.1, 0.25, 6), mats.jade);
  floor.position.y = 0.8;
  group.add(floor);

  const colR = 2.48;
  const colH = 3.25;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const cx = Math.cos(a) * colR;
    const cz = Math.sin(a) * colR;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, colH, 8), mats.wood);
    col.position.set(cx, 0.9 + colH * 0.5, cz);
    col.castShadow = true;
    group.add(col);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 8), mats.jade);
    drum.position.set(cx, 0.98, cz);
    group.add(drum);

    // Carved wooden viewing bench rail (美人靠) between pillars (leave east-facing entry open)
    if (i !== 5) {
      const aNext = ((i + 1) / 6) * Math.PI * 2 + Math.PI / 6;
      const pA = new THREE.Vector3(cx, 0.92, cz);
      const pB = new THREE.Vector3(Math.cos(aNext) * colR, 0.92, Math.sin(aNext) * colR);
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const segLen = pA.distanceTo(pB);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, segLen * 0.92), mats.wood);
      bench.position.set(mid.x, 1.32, mid.z);
      bench.rotation.y = Math.atan2(pB.x - pA.x, pB.z - pA.z);
      group.add(bench);
    }
  }

  // Gilded hexagonal lintel ring
  const lintel = new THREE.Mesh(new THREE.CylinderGeometry(colR * 1.05, colR * 1.05, 0.36, 6), mats.gold);
  lintel.position.y = 4.18;
  lintel.rotation.y = Math.PI / 6;
  group.add(lintel);

  // Double-eaved sweeping hexagonal upturned celadon-gold roofs
  const lowerRoof = buildCurvedPolygonRoof(6, 4.15, 1.55, 0.92, mats, 2.05);
  lowerRoof.position.y = 4.15;
  group.add(lowerRoof);

  const upperDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 1.05, 6), mats.window);
  upperDrum.position.y = 5.65;
  upperDrum.rotation.y = Math.PI / 6;
  group.add(upperDrum);

  const upperRoof = buildCurvedPolygonRoof(6, 3.05, 2.15, 0.76, mats, 0.14);
  upperRoof.position.y = 6.08;
  group.add(upperRoof);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.15, 6), mats.gold);
  finial.position.y = 8.65;
  group.add(finial);

  // Warm central hanging palace lantern swaying gently inside kiosk
  const lantern = buildPalaceLantern(mats, 0.95, true);
  lantern.position.set(0, 4.1, 0);
  group.add(lantern);
  hangingLanterns.push(lantern);

  return group;
}

/**
 * 4. Monumental Foreground Cloud-Step Mountain Gate (蓬莱山门牌坊) on Peak 1 (0, 14.5, +45.8)
 */
function buildMountainGate(mats: ArchMaterials, hangingLanterns: THREE.Group[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CloudStepMountainGate';
  group.position.set(0, 14.5, 45.8);

  // Grounded stepped white-jade ceremonial gate terrace
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.05, 5.4), mats.jade);
  terrace.position.y = 0.22;
  terrace.receiveShadow = true;
  group.add(terrace);

  // 4 monumental pillars (4-pillar, 3-bay Paifang archway)
  const pillarXs = [-5.4, -2.55, 2.55, 5.4];
  const pillarHs = [6.3, 8.2, 8.2, 6.3];

  for (let i = 0; i < 4; i++) {
    const px = pillarXs[i];
    const ph = pillarHs[i];
    const isInner = i === 1 || i === 2;

    // Carved white-jade drum-stone pedestal clamping base (抱鼓石)
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.55, 1.95), mats.jade);
    clamp.position.set(px, 1.45, 0);
    clamp.castShadow = true;
    group.add(clamp);

    // Tall vermilion pillar
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(isInner ? 0.34 : 0.28, isInner ? 0.38 : 0.32, ph, 10),
      mats.wood
    );
    pillar.position.set(px, 0.72 + ph * 0.5, 0);
    pillar.castShadow = true;
    group.add(pillar);

    // Golden capital collar
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 0.86), mats.gold);
    cap.position.set(px, 0.72 + ph, 0);
    group.add(cap);
  }

  // Carved gilded lintel tie-beams spanning central bay & flanking bays
  const mainLowerBeam = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.55, 0.65), mats.wood);
  mainLowerBeam.position.set(0, 6.85, 0);
  group.add(mainLowerBeam);

  const mainUpperBeam = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.52, 0.72), mats.gold);
  mainUpperBeam.position.set(0, 8.25, 0);
  group.add(mainUpperBeam);

  // Ornamental golden-framed imperial medallion plaque (pure sculptural geometric relief — zero text clutter)
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.05, 0.34), mats.darkWood);
  plaque.position.set(0, 7.55, 0);
  group.add(plaque);
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(3.05, 1.22, 0.24), mats.gold);
  plaqueFrame.position.set(0, 7.55, 0);
  group.add(plaqueFrame);
  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mats.lantern);
  emblem.position.set(0, 7.55, 0.22);
  group.add(emblem);

  // Side bay tie-beams & ceremonial upturned roofs
  for (const s of [-1, 1]) {
    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.45, 0.54), mats.wood);
    sideBeam.position.set(s * 3.98, 5.75, 0);
    group.add(sideBeam);

    const sideGold = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.34, 0.64), mats.gold);
    sideGold.position.set(s * 3.98, 6.65, 0);
    group.add(sideGold);

    const sideRoof = buildCurvedRectRoof(4.45, 2.75, 1.55, 2.1, 0.75, mats, true);
    sideRoof.position.set(s * 4.15, 6.75, 0);
    group.add(sideRoof);

    // Suspended glowing palace lantern under each side arch
    const lanternSide = buildPalaceLantern(mats, 0.85, true);
    lanternSide.position.set(s * 3.98, 5.55, 0);
    group.add(lanternSide);
    hangingLanterns.push(lanternSide);

    // Suspended glowing palace lanterns flanking central archway
    const lanternMain = buildPalaceLantern(mats, 0.95, true);
    lanternMain.position.set(s * 1.75, 6.6, 0);
    group.add(lanternMain);
    hangingLanterns.push(lanternMain);

    // Pair of stone beacon lanterns framing gate entrance
    const floorLantern = buildPalaceLantern(mats, 1.05, false);
    floorLantern.position.set(s * 6.8, 0.72, 1.85);
    group.add(floorLantern);
  }

  // Grand central ceremonial roof crowning the Paifang
  const mainRoof = buildCurvedRectRoof(7.3, 3.45, 2.35, 4.1, 0.98, mats, true);
  mainRoof.position.set(0, 8.55, 0);
  group.add(mainRoof);

  return group;
}

/**
 * 5. Sweeping Arched White-Jade Sky-Bridge Builder (凌空玉桥)
 * Builds a true parabolic masonry arch deck + underside arch ribs + carved balustrades + glowing bridge lanterns,
 * anchored cleanly into both peak plateaus with zero floating gap!
 */
function buildArchedJadeBridge(
  start: THREE.Vector3,
  end: THREE.Vector3,
  archRise: number,
  width: number,
  mats: ArchMaterials
): THREE.Group {
  const group = new THREE.Group();
  const spanVec = new THREE.Vector3().subVectors(end, start);
  const horizLen = Math.hypot(spanVec.x, spanVec.z);
  const segs = Math.max(18, Math.round(horizLen * 1.1));

  // Point along arched bridge centerline
  const bridgePt = (t: number): THREE.Vector3 => {
    const p = new THREE.Vector3().lerpVectors(start, end, t);
    p.y += Math.sin(t * Math.PI) * archRise;
    return p;
  };

  // Horizontal sideways normal perpendicular to bridge axis
  const horizForward = new THREE.Vector3(spanVec.x, 0, spanVec.z).normalize();
  const right = new THREE.Vector3(-horizForward.z, 0, horizForward.x);
  const yaw = Math.atan2(horizForward.x, horizForward.z);

  // Grounded stone abutment piers anchored firmly into both cliff lips
  for (const anchor of [start, end]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(width + 0.9, 3.6, 2.4), mats.jade);
    pier.position.set(anchor.x, anchor.y - 1.65, anchor.z);
    pier.rotation.y = yaw;
    pier.receiveShadow = true;
    group.add(pier);
  }

  // Stepped arched white-jade deck + curved arch belly segments
  const segLen = horizLen / segs;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    const p0 = bridgePt(t0);
    const p1 = bridgePt(t1);
    const pm = bridgePt(tm);

    const pitch = -Math.atan2(p1.y - p0.y, Math.hypot(p1.x - p0.x, p1.z - p0.z));
    const stepD = Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z) + 0.14;

    // Arched stone slab thickness tapers gracefully thinner at apex, thicker near abutments
    const archThick = 0.65 + (1.0 - Math.sin(tm * Math.PI)) * 1.25;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, archThick, stepD), mats.jade);
    deck.position.set(pm.x, pm.y - archThick * 0.5 + 0.12, pm.z);
    deck.rotation.order = 'YXZ';
    deck.rotation.y = yaw;
    deck.rotation.x = pitch;
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    // Gilded side cornice trim along arch ribs
    for (const s of [-1, 1]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, stepD), mats.gold);
      trim.position.set(
        pm.x + right.x * s * (width * 0.5 + 0.04),
        pm.y + 0.06,
        pm.z + right.z * s * (width * 0.5 + 0.04)
      );
      trim.rotation.order = 'YXZ';
      trim.rotation.y = yaw;
      trim.rotation.x = pitch;
      group.add(trim);
    }
  }

  // Sweeping side balustrades & carved posts + bridge lanterns
  const halfRail = width * 0.5 - 0.16;
  for (const s of [-1, 1]) {
    const railPts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = bridgePt(t);
      p.addScaledVector(right, s * halfRail);
      p.y += 0.88;
      railPts.push(p);
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const railTube = new THREE.Mesh(new THREE.TubeGeometry(railCurve, segs * 2, 0.11, 6, false), mats.jade);
    group.add(railTube);

    // Lower solid jade parapet curb
    const curbPts = railPts.map((pt) => pt.clone().add(new THREE.Vector3(0, -0.42, 0)));
    const curbCurve = new THREE.CatmullRomCurve3(curbPts);
    const curbTube = new THREE.Mesh(new THREE.TubeGeometry(curbCurve, segs * 2, 0.14, 5, false), mats.jade);
    group.add(curbTube);

    const postCount = Math.max(5, Math.round(horizLen / 2.6) + 1);
    for (let k = 0; k < postCount; k++) {
      const t = k / (postCount - 1);
      const p = bridgePt(t).addScaledVector(right, s * halfRail);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 0.24), mats.jade);
      post.position.set(p.x, p.y + 0.52, p.z);
      group.add(post);

      // Glowing bridge lantern on every second post + start/end piers
      if (k === 0 || k === postCount - 1 || k % 2 === 0) {
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mats.lantern);
        orb.position.set(p.x, p.y + 1.24, p.z);
        group.add(orb);
      } else {
        const knob = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), mats.gold);
        knob.position.set(p.x, p.y + 1.15, p.z);
        group.add(knob);
      }
    }
  }

  return group;
}

/**
 * 6. Colossal Catenary Forged-Bronze Spirit Chains (悬空玄铁灵链) with glowing talisman rings
 */
function buildSpiritChainsSystem(
  mats: ArchMaterials,
  talismanRings: THREE.Mesh[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SpiritChains';

  const chains: { a: [number, number, number]; b: [number, number, number]; sag: number }[] = [
    // Flanking beneath Main Approach Bridge (Peak 1 -> Main Peak)
    { a: [-5.8, 12.2, 36.8], b: [-6.8, 16.5, 16.2], sag: 4.8 },
    { a: [5.8, 12.2, 36.8], b: [6.8, 16.5, 16.2], sag: 4.8 },
    // Main Peak -> East Sword-Vault Peak
    { a: [13.5, 16.2, 1.5], b: [30.2, 14.5, 2.0], sag: 4.4 },
    // Main Peak -> West Waterfall Cliff
    { a: [-13.8, 15.8, 3.2], b: [-28.0, 14.2, 4.5], sag: 4.2 },
    // Main Peak -> NW Guardian Crag
    { a: [-13.2, 20.5, -11.5], b: [-34.5, 23.0, -27.2], sag: 6.5 },
    // Main Peak -> NE Guardian Crag
    { a: [13.2, 20.2, -11.2], b: [35.5, 21.8, -25.2], sag: 6.4 },
    // Peak 1 Gate Peak -> SW Sentinel Spire
    { a: [-9.2, 11.2, 41.8], b: [-23.8, 9.6, 37.5], sag: 3.6 },
    // West Waterfall Cliff -> SW Sentinel Spire
    { a: [-33.5, 13.8, 15.8], b: [-29.2, 9.8, 32.0], sag: 4.6 },
    // East Pagoda Peak -> NE Guardian Crag
    { a: [39.5, 16.0, -1.8], b: [41.5, 21.5, -23.5], sag: 5.5 },
  ];

  // Count total links to batch into 1 super-efficient InstancedMesh!
  const linkTransforms: THREE.Matrix4[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const dummy = new THREE.Object3D();
  const ringGeo = new THREE.PlaneGeometry(2.5, 2.5);

  for (const c of chains) {
    const start = new THREE.Vector3(...c.a);
    const end = new THREE.Vector3(...c.b);
    const dist = start.distanceTo(end);
    const linkStep = 0.72;
    const count = Math.max(12, Math.floor(dist / linkStep));

    const evalCat = (t: number): THREE.Vector3 => {
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      // True catenary-like parabolic droop
      p.y -= 4.0 * t * (1.0 - t) * c.sag;
      return p;
    };

    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const p = evalCat(t);
      const pNext = evalCat(Math.min(1, t + 0.02));
      const pPrev = evalCat(Math.max(0, t - 0.02));
      const tangent = new THREE.Vector3().subVectors(pNext, pPrev).normalize();

      dummy.position.copy(p);
      dummy.quaternion.setFromUnitVectors(up, tangent);
      // Alternate 90° twist on consecutive interlocking chain links
      dummy.rotateY(i % 2 === 0 ? 0 : Math.PI * 0.5);
      dummy.scale.set(1.0, 1.0, 1.0);
      dummy.updateMatrix();
      linkTransforms.push(dummy.matrix.clone());
    }

    // Add 2–3 hovering luminous gilded-jade talisman seal rings encircling each chain!
    for (const rt of [0.28, 0.5, 0.72]) {
      const p = evalCat(rt);
      const tangent = new THREE.Vector3()
        .subVectors(evalCat(Math.min(1, rt + 0.02)), evalCat(Math.max(0, rt - 0.02)))
        .normalize();
      const ring = new THREE.Mesh(ringGeo, mats.talisman);
      ring.position.copy(p);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      ring.userData.spinDir = rt === 0.5 ? -1 : 1;
      group.add(ring);
      talismanRings.push(ring);
    }
  }

  // Sculpted chunky elongated forged-bronze chain link geometry
  const linkGeo = new THREE.TorusGeometry(0.32, 0.095, 6, 12);
  linkGeo.scale(0.72, 1.38, 1.0);
  const instancedLinks = new THREE.InstancedMesh(linkGeo, mats.bronze, linkTransforms.length);
  for (let i = 0; i < linkTransforms.length; i++) {
    instancedLinks.setMatrixAt(i, linkTransforms[i]);
  }
  instancedLinks.instanceMatrix.needsUpdate = true;
  instancedLinks.castShadow = true;
  group.add(instancedLinks);

  return group;
}

export interface ArchitectureSystemResult {
  group: THREE.Group;
  system: UpdatableSystem;
}

export function createArchitectureSystem(textures: ProceduralTextureSet): ArchitectureSystemResult {
  const group = new THREE.Group();
  group.name = 'XianxiaArchitecture';

  const mats: ArchMaterials = {
    roof: new THREE.MeshStandardMaterial({
      map: textures.roofMap,
      normalMap: textures.roofNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.roofRough,
      roughness: 0.36,
      metalness: 0.28,
      side: THREE.DoubleSide,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: '#e5b84c',
      roughness: 0.28,
      metalness: 0.82,
      emissive: new THREE.Color('#6b4810'),
      emissiveIntensity: 0.16,
    }),
    jade: new THREE.MeshStandardMaterial({
      map: textures.jadeMap,
      normalMap: textures.jadeNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.jadeRough,
      roughness: 0.52,
      metalness: 0.05,
    }),
    wood: new THREE.MeshStandardMaterial({
      map: textures.woodMap,
      roughnessMap: textures.woodRough,
      roughness: 0.48,
      metalness: 0.08,
    }),
    darkWood: new THREE.MeshStandardMaterial({
      color: '#2e1612',
      roughness: 0.78,
      metalness: 0.05,
    }),
    window: new THREE.MeshStandardMaterial({
      map: textures.windowMap,
      emissiveMap: textures.windowEmissive,
      emissive: new THREE.Color('#ffba58'),
      emissiveIntensity: 1.55,
      roughness: 0.45,
      metalness: 0.04,
    }),
    lantern: new THREE.MeshStandardMaterial({
      color: '#ffe3a8',
      emissive: new THREE.Color('#ffae42'),
      emissiveIntensity: 1.9,
      roughness: 0.3,
      metalness: 0.0,
    }),
    bronze: new THREE.MeshStandardMaterial({
      map: textures.bronzeMap,
      roughnessMap: textures.bronzeRough,
      roughness: 0.45,
      metalness: 0.78,
    }),
    talisman: new THREE.MeshBasicMaterial({
      map: textures.talismanRing,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      color: new THREE.Color('#ffdf88'),
    }),
    incense: new THREE.MeshBasicMaterial({
      map: textures.mistPuff,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
      color: new THREE.Color('#d8f2ee'),
    }),
  };

  const smokeMeshes: THREE.Mesh[] = [];
  const hangingLanterns: THREE.Group[] = [];
  const talismanRings: THREE.Mesh[] = [];

  // 1. Summit Immortal Grand Pavilion (蓬莱玉清主殿)
  group.add(buildGrandPavilion(mats, smokeMeshes));

  // 2. Five-Story Octagonal Sword-Vault Pagoda (五层藏剑阁)
  group.add(buildSwordVaultPagoda(mats));

  // 3. Hexagonal Waterfall Viewing Kiosk (观瀑亭)
  group.add(buildViewingKiosk(mats, hangingLanterns));

  // 4. Foreground Cloud-Step Mountain Gate (蓬莱山门牌坊)
  group.add(buildMountainGate(mats, hangingLanterns));

  // 5. Three Soaring Arched White-Jade Sky-Bridges (凌空玉桥)
  // Bridge 1: Main Approach Bridge (Peak 1 -> Main Peak Front Terrace)
  group.add(
    buildArchedJadeBridge(
      new THREE.Vector3(0, 14.5, 36.2),
      new THREE.Vector3(0, 22.0, 16.4),
      3.15,
      3.8,
      mats
    )
  );
  // Bridge 2: East Bridge (Main Peak -> East Sword-Vault Peak)
  group.add(
    buildArchedJadeBridge(
      new THREE.Vector3(12.8, 22.0, 7.6),
      new THREE.Vector3(29.2, 20.5, 6.2),
      2.65,
      2.7,
      mats
    )
  );
  // Bridge 3: West Bridge (Main Peak -> West Waterfall Cliff)
  group.add(
    buildArchedJadeBridge(
      new THREE.Vector3(-12.6, 22.0, 9.6),
      new THREE.Vector3(-26.8, 19.5, 10.2),
      2.45,
      2.7,
      mats
    )
  );

  // 6. Colossal Catenary Forged-Bronze Spirit Chains with hovering talisman seal rings
  group.add(buildSpiritChainsSystem(mats, talismanRings));

  const system: UpdatableSystem = {
    update(time, _dt, resonanceLevel) {
      // Gentle swaying palace lanterns
      for (let i = 0; i < hangingLanterns.length; i++) {
        const l = hangingLanterns[i];
        l.rotation.z = Math.sin(time * 1.45 + i * 1.1) * 0.065;
        l.rotation.x = Math.cos(time * 1.15 + i * 0.7) * 0.04;
      }
      // Rising gossamer incense smoke sway
      for (let i = 0; i < smokeMeshes.length; i++) {
        const s = smokeMeshes[i];
        s.rotation.z = Math.sin(time * 0.9 + i * 1.3) * 0.14;
        s.scale.y = 0.95 + 0.12 * Math.sin(time * 1.3 + i);
      }
      // Slowly spinning & pulsing talisman seal rings along spirit chains
      for (let i = 0; i < talismanRings.length; i++) {
        const ring = talismanRings[i];
        const dir = (ring.userData.spinDir as number) || 1;
        ring.rotateZ(0.008 * dir * (1.0 + resonanceLevel * 3.2));
        const sc = 1.0 + 0.06 * Math.sin(time * 2.1 + i) + resonanceLevel * 0.22;
        ring.scale.setScalar(sc);
      }
      mats.talisman.opacity = 0.56 + 0.14 * Math.sin(time * 2.0) + resonanceLevel * 0.3;
    },
    applyAtmosphere(preset: AtmospherePreset) {
      mats.window.emissive.set(preset.windowEmissive);
      mats.window.emissiveIntensity = preset.windowIntensity;
      mats.lantern.emissiveIntensity = preset.lanternIntensity;
      mats.talisman.color.set(preset.baguaGold);
      mats.incense.color.set(preset.waterMist);
    },
  };

  return { group, system };
}
