import * as THREE from 'three';
import type { SongTextures } from './textures';

export const BRIDGE_CENTER_Z = 1.8;

/** Smooth parabolic deck height profile along span x in [-10.4, +10.4] */
export function getBridgeDeckY(x: number): number {
  const xc = Math.max(-10.4, Math.min(10.4, x));
  return 6.26 - 0.0442 * xc * xc;
}

export function getBridgeDeckSlope(x: number): number {
  const xc = Math.max(-10.4, Math.min(10.4, x));
  return -0.0884 * xc;
}

interface Pedestrian {
  group: THREE.Group;
  x: number;
  zOffset: number;
  dir: number;
  speed: number;
  phase: number;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
}

export interface BridgeAssembly {
  root: THREE.Group;
  lanternLights: THREE.PointLight[];
  lanternMaterials: THREE.MeshStandardMaterial[];
  snowMeshes: THREE.Mesh[];
  update: (time: number, dt: number, explodeProgress: number, forcePulse: number, snowAmount: number, lanternStrength: number) => void;
}

/**
 * Helper to create a timber beam connecting 3D point p1 to p2 with cross-section (w along Z, h perpendicular)
 */
function createTimberBeam(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  widthZ: number,
  heightPerp: number,
  mat: THREE.Material
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const geo = new THREE.BoxGeometry(len, heightPerp, widthZ);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  // Compute angle in XY plane (all arch beams lie in XY planes at fixed Z)
  const angle = Math.atan2(dir.y, dir.x);
  mesh.rotation.z = angle;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSongPerson(
  robeColor: string,
  trimColor: string,
  hasHat: boolean,
  hasFanOrPole: 'none' | 'fan' | 'pole',
  woodMat: THREE.Material
): { group: THREE.Group; leftLeg: THREE.Mesh; rightLeg: THREE.Mesh } {
  const g = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color: robeColor, roughness: 0.85, metalness: 0.02 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#d8b698', roughness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#262422', roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.8 });

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.045, 0.04, 0.34, 6);
  const leftLeg = new THREE.Mesh(legGeo, darkMat);
  leftLeg.position.set(0, 0.17, -0.06);
  const rightLeg = new THREE.Mesh(legGeo, darkMat);
  rightLeg.position.set(0, 0.17, 0.06);
  g.add(leftLeg, rightLeg);

  // Flowing Song scholar/merchant robe (tapered cylinder)
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.17, 0.62, 8), robeMat);
  robe.position.y = 0.56;
  robe.castShadow = true;
  g.add(robe);

  // Waist sash
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.13, 0.07, 8), trimMat);
  sash.position.y = 0.64;
  g.add(sash);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), skinMat);
  head.position.y = 0.96;
  head.castShadow = true;
  g.add(head);

  if (hasHat) {
    // Classic Song scholar Futou (襆头) black silk cap with slender horizontal wings
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.08, 8), darkMat);
    cap.position.y = 1.04;
    g.add(cap);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 0.38), darkMat);
    wings.position.y = 1.03;
    g.add(wings);
  } else {
    // Hair bun
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), darkMat);
    bun.position.set(-0.02, 1.04, 0);
    g.add(bun);
  }

  if (hasFanOrPole === 'fan') {
    const fan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.014, 10),
      new THREE.MeshStandardMaterial({ color: '#dfd2b8', roughness: 0.7 })
    );
    fan.rotation.z = Math.PI * 0.5;
    fan.position.set(0.14, 0.72, 0.12);
    g.add(fan);
  } else if (hasFanOrPole === 'pole') {
    // Carrying pole (扁担) with two hanging baskets
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.05, 6), woodMat);
    pole.rotation.z = Math.PI * 0.5;
    pole.position.set(0, 0.84, 0.11);
    g.add(pole);
    const basketMat = new THREE.MeshStandardMaterial({ color: '#8c6940', roughness: 0.9 });
    for (const bx of [-0.46, 0.46]) {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.16, 8), basketMat);
      basket.position.set(bx, 0.62, 0.11);
      g.add(basket);
    }
  }

  return { group: g, leftLeg, rightLeg };
}

export function createRainbowBridge(textures: SongTextures): BridgeAssembly {
  const root = new THREE.Group();
  root.position.set(0, 0, BRIDGE_CENTER_Z);

  // Authentic Song timber materials (clearly distinct warm cedar System-A vs walnut System-B)
  const cedarMat = new THREE.MeshStandardMaterial({
    map: textures.cedarWood,
    color: '#e2b079',
    roughness: 0.74,
    metalness: 0.04,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    map: textures.walnutWood,
    color: '#8e613e',
    roughness: 0.76,
    metalness: 0.04,
  });
  const crossBeamMat = new THREE.MeshStandardMaterial({
    map: textures.walnutWood,
    color: '#c28c58',
    roughness: 0.72,
    metalness: 0.05,
  });
  const mortiseCollarMat = new THREE.MeshStandardMaterial({
    color: '#4c301c',
    roughness: 0.85,
    metalness: 0.05,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.deckPlanks,
    color: '#c29b74',
    roughness: 0.84,
    metalness: 0.02,
  });
  const vermilionMat = new THREE.MeshStandardMaterial({
    color: '#9e382b', // Restrained Song cinnabar lacquer (never neon)
    roughness: 0.62,
    metalness: 0.05,
  });
  const brassCapMat = new THREE.MeshStandardMaterial({
    color: '#a88a50',
    roughness: 0.38,
    metalness: 0.65,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: '#cbd4dc', // Strictly capped below bloom threshold!
    roughness: 0.88,
    metalness: 0.02,
    transparent: true,
    opacity: 0.0,
  });

  const snowMeshes: THREE.Mesh[] = [];
  const lanternLights: THREE.PointLight[] = [];
  const lanternMaterials: THREE.MeshStandardMaterial[] = [];

  // =========================================================================
  // LAYER 1: SYSTEM A — 三节苗 (3-Segment Main Interlocking Arch Ribs)
  // Stays anchored onto the granite abutments during explode!
  // =========================================================================
  const systemAGroup = new THREE.Group();
  root.add(systemAGroup);

  const zSystemA = [-2.15, -1.29, -0.43, 0.43, 1.29, 2.15];
  const aLeftFoot = new THREE.Vector3(-10.18, 1.22, 0);
  const aNode1 = new THREE.Vector3(-3.60, 5.20, 0);
  const aNode2 = new THREE.Vector3(3.60, 5.20, 0);
  const aRightFoot = new THREE.Vector3(10.18, 1.22, 0);

  for (const z of zSystemA) {
    const p0 = aLeftFoot.clone().setZ(z);
    const p1 = aNode1.clone().setZ(z);
    const p2 = aNode2.clone().setZ(z);
    const p3 = aRightFoot.clone().setZ(z);

    // 3 main segments of System A
    systemAGroup.add(createTimberBeam(p0, p1, 0.24, 0.28, cedarMat));
    systemAGroup.add(createTimberBeam(p1, p2, 0.24, 0.28, cedarMat));
    systemAGroup.add(createTimberBeam(p2, p3, 0.24, 0.28, cedarMat));

    // Carved wooden skewback bearing shoes resting on granite abutment
    for (const sx of [-10.05, 10.05]) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.32), mortiseCollarMat);
      shoe.position.set(sx, 1.22, z);
      shoe.rotation.z = sx < 0 ? 0.54 : -0.54;
      shoe.castShadow = true;
      systemAGroup.add(shoe);
    }

    // Mortise-and-tenon saddle notches at nodes A1, A2
    for (const nx of [-3.60, 3.60]) {
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.29), mortiseCollarMat);
      saddle.position.set(nx, 5.20, z);
      systemAGroup.add(saddle);
    }
  }

  // Heavy anchor sleeper beams at both granite springings (垫木)
  for (const sx of [-10.18, 10.18]) {
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 5.75), mortiseCollarMat);
    sleeper.position.set(sx, 1.12, 0);
    sleeper.castShadow = true;
    sleeper.receiveShadow = true;
    systemAGroup.add(sleeper);
  }

  // =========================================================================
  // LAYER 2: TRANSVERSE LOCK CROSS-BEAMS — 横穿木 / 牛头 & 剪刀撑
  // =========================================================================
  const crossBeamGroup = new THREE.Group();
  root.add(crossBeamGroup);

  const crossBeamCoords: Array<{ x: number; y: number; r: number; kind: 'A' | 'B' }> = [
    { x: -6.70, y: 3.62, r: 0.18, kind: 'B' },
    { x: -3.60, y: 5.18, r: 0.20, kind: 'A' },
    { x: -1.80, y: 5.52, r: 0.18, kind: 'B' },
    { x: 1.80, y: 5.52, r: 0.18, kind: 'B' },
    { x: 3.60, y: 5.18, r: 0.20, kind: 'A' },
    { x: 6.70, y: 3.62, r: 0.18, kind: 'B' },
  ];

  for (const cb of crossBeamCoords) {
    // Cylindrical chamfered Song 牛头 transverse beam spanning across all ribs
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(cb.r, cb.r, 5.95, 10),
      crossBeamMat
    );
    beam.rotation.x = Math.PI * 0.5;
    beam.position.set(cb.x, cb.y, 0);
    beam.castShadow = true;
    beam.receiveShadow = true;
    crossBeamGroup.add(beam);

    // Carved wooden end-caps & mortise wedges protruding cleanly beyond outer fascia ribs
    for (const side of [-1, 1]) {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(cb.r * 1.18, cb.r * 1.08, 0.16, 10),
        mortiseCollarMat
      );
      cap.rotation.x = Math.PI * 0.5;
      cap.position.set(cb.x, cb.y, side * 2.98);
      crossBeamGroup.add(cap);

      // Decorative Song wooden lock-pin (销钉) piercing each projecting beam end
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.08, cb.r * 2.5, 0.08), cedarMat);
      pin.position.set(cb.x, cb.y, side * 2.86);
      crossBeamGroup.add(pin);
    }

    // Mortise notch collars along the cross-beam marking each interlocking rib seat
    for (const z of zSystemA) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(cb.r * 1.12, cb.r * 1.12, 0.12, 8),
        mortiseCollarMat
      );
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(cb.x, cb.y, z);
      crossBeamGroup.add(ring);
    }
  }

  // Under-arch diagonal X-bracing wind ties (剪刀撑) connecting cross-beams laterally
  const bracePairs: Array<[[number, number], [number, number]]> = [
    [[-6.70, 3.62], [-3.60, 5.18]],
    [[-3.60, 5.18], [3.60, 5.18]],
    [[3.60, 5.18], [6.70, 3.62]],
  ];
  for (const [[x1, y1], [x2, y2]] of bracePairs) {
    for (const diag of [-1, 1]) {
      const p1 = new THREE.Vector3(x1, y1 - 0.14, -2.0 * diag);
      const p2 = new THREE.Vector3(x2, y2 - 0.14, 2.0 * diag);
      const v = new THREE.Vector3().subVectors(p2, p1);
      const len = v.length();
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, len), mortiseCollarMat);
      brace.position.copy(p1).add(p2).multiplyScalar(0.5);
      brace.lookAt(p2);
      crossBeamGroup.add(brace);
    }
  }

  // =========================================================================
  // LAYER 3: SYSTEM B — 五节苗 (5-Segment Interlocking Secondary Arch Ribs)
  // =========================================================================
  const systemBGroup = new THREE.Group();
  root.add(systemBGroup);

  const zSystemB = [-2.58, -1.72, -0.86, 0.0, 0.86, 1.72, 2.58];
  const bPts = [
    new THREE.Vector3(-10.12, 1.66, 0),
    new THREE.Vector3(-6.70, 3.62, 0),
    new THREE.Vector3(-1.80, 5.50, 0),
    new THREE.Vector3(1.80, 5.50, 0),
    new THREE.Vector3(6.70, 3.62, 0),
    new THREE.Vector3(10.12, 1.66, 0),
  ];

  for (const z of zSystemB) {
    for (let s = 0; s < bPts.length - 1; s++) {
      const p1 = bPts[s].clone().setZ(z);
      const p2 = bPts[s + 1].clone().setZ(z);
      systemBGroup.add(createTimberBeam(p1, p2, 0.22, 0.25, walnutMat));
    }
    // Carved wooden wedges at B1..B4 joints
    for (let k = 1; k <= 4; k++) {
      const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.26), mortiseCollarMat);
      wedge.position.set(bPts[k].x, bPts[k].y, z);
      systemBGroup.add(wedge);
    }
  }

  // Outer carved fascia decorative side-boards (护拱板) along outermost System-B ribs
  for (const sideZ of [-2.72, 2.72]) {
    for (let s = 0; s < bPts.length - 1; s++) {
      const p1 = bPts[s].clone().setZ(sideZ);
      const p2 = bPts[s + 1].clone().setZ(sideZ);
      systemBGroup.add(createTimberBeam(p1, p2, 0.06, 0.30, cedarMat));
    }
  }

  // =========================================================================
  // LAYER 4: CURVED DECK, LEVELING STRUTS, GOOSE-NECK RAILINGS & MARKET LIFE
  // =========================================================================
  const deckGroup = new THREE.Group();
  root.add(deckGroup);

  // Short vertical leveling posts (垫柱) bridging from arch nodes up to curved deck stringers
  const strutXList = [-8.4, -6.7, -5.1, -3.6, -1.8, 0.0, 1.8, 3.6, 5.1, 6.7, 8.4];
  for (const sx of strutXList) {
    const topY = getBridgeDeckY(sx) - 0.16;
    // Approximate arch top envelope
    const archY =
      Math.abs(sx) <= 1.8
        ? 5.56
        : Math.abs(sx) <= 6.7
        ? 5.56 - ((Math.abs(sx) - 1.8) / 4.9) * 1.94
        : 3.62 - ((Math.abs(sx) - 6.7) / 3.45) * 1.96;
    const h = Math.max(0.22, topY - archY);
    for (const sz of [-2.35, -1.18, 0, 1.18, 2.35]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.18), walnutMat);
      post.position.set(sx, archY + h * 0.5, sz);
      post.castShadow = true;
      deckGroup.add(post);
    }
  }

  // 5 curved longitudinal deck stringers (纵梁) segmented along the arch curve
  const segCount = 24;
  const spanMin = -10.35;
  const spanMax = 10.35;
  for (const sz of [-2.45, -1.25, 0, 1.25, 2.45]) {
    for (let i = 0; i < segCount; i++) {
      const x1 = spanMin + (i / segCount) * (spanMax - spanMin);
      const x2 = spanMin + ((i + 1) / segCount) * (spanMax - spanMin);
      const p1 = new THREE.Vector3(x1, getBridgeDeckY(x1) - 0.16, sz);
      const p2 = new THREE.Vector3(x2, getBridgeDeckY(x2) - 0.16, sz);
      deckGroup.add(createTimberBeam(p1, p2, 0.18, 0.20, walnutMat));
    }
  }

  // 54 individual transverse timber deck planks (桥面木板) with subtle spacing
  const plankCount = 54;
  for (let i = 0; i < plankCount; i++) {
    const t = (i + 0.5) / plankCount;
    const x = spanMin + t * (spanMax - spanMin);
    const y = getBridgeDeckY(x);
    const slope = Math.atan(getBridgeDeckSlope(x));
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.11, 5.65), deckMat);
    plank.position.set(x, y, 0);
    plank.rotation.z = slope;
    plank.castShadow = true;
    plank.receiveShadow = true;
    deckGroup.add(plank);
  }

  // Carved curb beams & Song Goose-Neck Railings (鹅颈靠背栏杆) along both edges (z = +-2.72)
  const postCount = 15;
  const postXs: number[] = [];
  for (let i = 0; i < postCount; i++) {
    postXs.push(-9.8 + (i / (postCount - 1)) * 19.6);
  }

  for (const side of [-1, 1]) {
    const rz = side * 2.72;

    // Curb beam & continuous curved vermilion rails
    for (let i = 0; i < postXs.length - 1; i++) {
      const x1 = postXs[i];
      const x2 = postXs[i + 1];
      const y1 = getBridgeDeckY(x1);
      const y2 = getBridgeDeckY(x2);

      // Base timber curb (地栿)
      deckGroup.add(
        createTimberBeam(
          new THREE.Vector3(x1, y1 + 0.12, rz),
          new THREE.Vector3(x2, y2 + 0.12, rz),
          0.16,
          0.14,
          cedarMat
        )
      );
      // Lower vermilion rail
      deckGroup.add(
        createTimberBeam(
          new THREE.Vector3(x1, y1 + 0.44, rz),
          new THREE.Vector3(x2, y2 + 0.44, rz),
          0.10,
          0.08,
          vermilionMat
        )
      );
      // Mid-rail (腰枋)
      deckGroup.add(
        createTimberBeam(
          new THREE.Vector3(x1, y1 + 0.78, rz),
          new THREE.Vector3(x2, y2 + 0.78, rz),
          0.11,
          0.08,
          vermilionMat
        )
      );
      // Top goose-neck handrail (寻杖), overhanging slightly outward like authentic Song railings
      deckGroup.add(
        createTimberBeam(
          new THREE.Vector3(x1, y1 + 1.06, rz + side * 0.08),
          new THREE.Vector3(x2, y2 + 1.06, rz + side * 0.08),
          0.13,
          0.09,
          vermilionMat
        )
      );

      // Subtle snow dusting ribbon along top handrail
      const snowRail = createTimberBeam(
        new THREE.Vector3(x1, y1 + 1.125, rz + side * 0.08),
        new THREE.Vector3(x2, y2 + 1.125, rz + side * 0.08),
        0.11,
        0.045,
        snowCapMat
      );
      snowRail.castShadow = false;
      snowMeshes.push(snowRail);
      deckGroup.add(snowRail);

      // Diagonal Song lattice balusters (勾片栏板) inside each bay
      const xm = (x1 + x2) * 0.5;
      const ym = getBridgeDeckY(xm);
      for (const offset of [-0.34, 0, 0.34]) {
        const bal = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.62, 0.055), cedarMat);
        bal.position.set(xm + offset, ym + 0.46, rz);
        deckGroup.add(bal);
      }
      // Subtle X lattice strut in the bay
      const diagA = createTimberBeam(
        new THREE.Vector3(x1 + 0.14, y1 + 0.46, rz),
        new THREE.Vector3(x2 - 0.14, y2 + 0.76, rz),
        0.045,
        0.045,
        cedarMat
      );
      const diagB = createTimberBeam(
        new THREE.Vector3(x1 + 0.14, y1 + 0.76, rz),
        new THREE.Vector3(x2 - 0.14, y2 + 0.46, rz),
        0.045,
        0.045,
        cedarMat
      );
      deckGroup.add(diagA, diagB);
    }

    // Carved vertical newel posts (望柱) with lotus-bud finials & palace lanterns
    postXs.forEach((px, idx) => {
      const py = getBridgeDeckY(px);
      const isLanternPost = idx === 0 || idx === 4 || idx === 10 || idx === 14;
      const postH = isLanternPost ? 1.72 : 1.16;

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, postH, 0.15), vermilionMat);
      post.position.set(px, py + postH * 0.5, rz);
      post.castShadow = true;
      deckGroup.add(post);

      // Carved Song lotus-bud finial (莲瓣望柱头)
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.09, 8), cedarMat);
      neck.position.set(px, py + postH + 0.045, rz);
      deckGroup.add(neck);

      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), brassCapMat);
      bud.scale.set(1, 1.25, 1);
      bud.position.set(px, py + postH + 0.15, rz);
      deckGroup.add(bud);

      // Song silk palace lantern on 4 selected bridge posts per side
      if (isLanternPost && (idx === 4 || idx === 10 || (side === 1 && (idx === 0 || idx === 14)))) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.34), mortiseCollarMat);
        arm.position.set(px, py + postH - 0.08, rz - side * 0.16);
        deckGroup.add(arm);

        const lanternMat = new THREE.MeshStandardMaterial({
          color: '#ffd699',
          emissive: new THREE.Color('#ff9d3b'),
          emissiveIntensity: 1.55,
          roughness: 0.4,
        });
        lanternMaterials.push(lanternMat);

        const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.28, 6), lanternMat);
        lanternBody.position.set(px, py + postH - 0.28, rz - side * 0.28);
        deckGroup.add(lanternBody);

        const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.09, 6), mortiseCollarMat);
        capTop.position.set(px, py + postH - 0.11, rz - side * 0.28);
        deckGroup.add(capTop);

        // Add selective warm point lights at the 2 crown bridge lanterns (balanced GPU budget)
        if (side === 1 && (idx === 4 || idx === 10)) {
          const pt = new THREE.PointLight('#ffaa50', 2.4, 11.0, 1.6);
          pt.position.set(px, py + postH - 0.28, rz - side * 0.35);
          deckGroup.add(pt);
          lanternLights.push(pt);
        }
      }
    });
  }

  // Miniature Song Market Stalls & Ribbed Oiled-Paper Parasols (油纸伞摊) on bridge approaches
  const stallSpecs: Array<{ x: number; z: number; umbrellaColor: string }> = [
    { x: -8.5, z: -1.85, umbrellaColor: '#a64432' },
    { x: -6.9, z: 1.85, umbrellaColor: '#c29958' },
    { x: 7.1, z: -1.85, umbrellaColor: '#b56e43' },
    { x: 8.6, z: 1.85, umbrellaColor: '#993d2e' },
  ];
  const jarMat = new THREE.MeshStandardMaterial({ color: '#6b7e74', roughness: 0.45, metalness: 0.08 });
  for (const st of stallSpecs) {
    const sy = getBridgeDeckY(st.x);
    const stallG = new THREE.Group();
    stallG.position.set(st.x, sy, st.z);

    // Wooden merchant table
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 0.62), cedarMat);
    table.position.y = 0.28;
    table.castShadow = true;
    stallG.add(table);

    // Tea & celadon ceramic jars on counter
    for (const jx of [-0.34, -0.05, 0.26]) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.22, 8), jarMat);
      jar.position.set(jx, 0.65, 0.04);
      stallG.add(jar);
    }

    // Tall oiled-paper parasol pole + ribbed conical Song umbrella
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.95, 6), walnutMat);
    pole.position.set(0, 1.0, -0.14);
    stallG.add(pole);

    const umbMat = new THREE.MeshStandardMaterial({
      color: st.umbrellaColor,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.36, 12, 1, true), umbMat);
    canopy.position.set(0, 1.92, -0.14);
    canopy.castShadow = true;
    stallG.add(canopy);

    const snowUmb = new THREE.Mesh(new THREE.ConeGeometry(0.93, 0.35, 12, 1, true), snowCapMat);
    snowUmb.position.set(0, 1.95, -0.14);
    snowMeshes.push(snowUmb);
    stallG.add(snowUmb);

    deckGroup.add(stallG);
  }

  // Stylized Song-Dynasty Pedestrians & Scholars crossing the Rainbow Bridge
  const pedestrians: Pedestrian[] = [];
  const peopleSpecs: Array<{
    x: number;
    z: number;
    dir: number;
    speed: number;
    robe: string;
    trim: string;
    hat: boolean;
    prop: 'none' | 'fan' | 'pole';
  }> = [
    { x: -5.2, z: 0.65, dir: 1, speed: 0.42, robe: '#47646b', trim: '#c9b386', hat: true, prop: 'fan' },
    { x: -2.4, z: -0.75, dir: 1, speed: 0.36, robe: '#394c63', trim: '#b89f72', hat: true, prop: 'none' },
    { x: 0.3, z: 0.35, dir: -1, speed: 0.48, robe: '#7a5842', trim: '#3b2d23', hat: false, prop: 'pole' },
    { x: 2.1, z: -0.42, dir: -1, speed: 0.38, robe: '#8e625b', trim: '#d4c2a3', hat: false, prop: 'fan' },
    { x: 4.5, z: 0.88, dir: 1, speed: 0.35, robe: '#596b59', trim: '#cbb68e', hat: true, prop: 'none' },
    { x: -0.8, z: -1.15, dir: 1, speed: 0.44, robe: '#635344', trim: '#382a1e', hat: false, prop: 'pole' },
    { x: 6.0, z: -0.15, dir: -1, speed: 0.40, robe: '#495a66', trim: '#c7b89c', hat: true, prop: 'fan' },
    { x: -3.9, z: 1.12, dir: -1, speed: 0.34, robe: '#784c47', trim: '#d9c8ab', hat: false, prop: 'fan' },
    { x: 1.1, z: 1.25, dir: 1, speed: 0.30, robe: '#516964', trim: '#cbb894', hat: true, prop: 'none' },
    { x: -7.5, z: 0.15, dir: 1, speed: 0.45, robe: '#6d5b4a', trim: '#413224', hat: false, prop: 'pole' },
  ];

  peopleSpecs.forEach((ps, i) => {
    const p = createSongPerson(ps.robe, ps.trim, ps.hat, ps.prop, walnutMat);
    p.group.rotation.y = ps.dir > 0 ? 0 : Math.PI;
    deckGroup.add(p.group);
    pedestrians.push({
      group: p.group,
      x: ps.x,
      zOffset: ps.z,
      dir: ps.dir,
      speed: ps.speed,
      phase: i * 1.17,
      leftLeg: p.leftLeg,
      rightLeg: p.rightLeg,
    });
  });

  // =========================================================================
  // EXPLODE CAD GUIDE AXES & GOLDEN FORCE-FLOW THRUST VECTORS
  // =========================================================================
  const cadGuideGroup = new THREE.Group();
  root.add(cadGuideGroup);

  const guideLineMat = new THREE.LineBasicMaterial({
    color: '#e6c57a',
    transparent: true,
    opacity: 0.0,
  });

  // Vertical explode alignment axes at each of the 6 cross-beam nodes (both outer edges)
  const guideNodes: Array<{ x: number; baseY: number; topY: number }> = [
    { x: -6.70, baseY: 3.55, topY: 8.45 },
    { x: -3.60, baseY: 5.15, topY: 9.85 },
    { x: -1.80, baseY: 5.45, topY: 10.25 },
    { x: 1.80, baseY: 5.45, topY: 10.25 },
    { x: 3.60, baseY: 5.15, topY: 9.85 },
    { x: 6.70, baseY: 3.55, topY: 8.45 },
  ];

  for (const gn of guideNodes) {
    for (const gz of [-2.65, 2.65]) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(gn.x, gn.baseY, gz),
        new THREE.Vector3(gn.x, gn.topY, gz),
      ]);
      const line = new THREE.Line(geo, guideLineMat);
      cadGuideGroup.add(line);
    }
  }

  // Glowing pale-gold arch compression force-flow tubes (Arch Thrust -> Granite Abutments -> Pilings)
  const forceFlowGroup = new THREE.Group();
  root.add(forceFlowGroup);

  const forceMat = new THREE.MeshStandardMaterial({
    color: '#f2cc78',
    emissive: new THREE.Color('#e8ad42'),
    emissiveIntensity: 1.05,
    transparent: true,
    opacity: 0.0,
    roughness: 0.35,
  });

  // Left & Right compression thrust trajectories along System-A legs into abutments & pilings
  const thrustPaths: THREE.Vector3[][] = [
    // Right thrust path (crown -> A2 -> East Abutment -> East submerged pilings)
    [
      new THREE.Vector3(0, 5.20, 2.38),
      new THREE.Vector3(3.60, 5.20, 2.38),
      new THREE.Vector3(10.18, 1.22, 2.38),
      new THREE.Vector3(11.35, -0.35, 2.38),
      new THREE.Vector3(11.35, -2.55, 2.38),
    ],
    // Left thrust path (crown -> A1 -> West Abutment -> West submerged pilings)
    [
      new THREE.Vector3(0, 5.20, 2.38),
      new THREE.Vector3(-3.60, 5.20, 2.38),
      new THREE.Vector3(-10.18, 1.22, 2.38),
      new THREE.Vector3(-11.35, -0.35, 2.38),
      new THREE.Vector3(-11.35, -2.55, 2.38),
    ],
    // Rear-face twin force lines for 3D depth
    [
      new THREE.Vector3(0, 5.20, -2.38),
      new THREE.Vector3(3.60, 5.20, -2.38),
      new THREE.Vector3(10.18, 1.22, -2.38),
    ],
    [
      new THREE.Vector3(0, 5.20, -2.38),
      new THREE.Vector3(-3.60, 5.20, -2.38),
      new THREE.Vector3(-10.18, 1.22, -2.38),
    ],
  ];

  for (const pts of thrustPaths) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.08);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.055, 8, false), forceMat);
    forceFlowGroup.add(tube);
  }

  // Thrust arrowheads entering the East & West granite abutments
  for (const side of [-1, 1]) {
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 8), forceMat);
    arrow.position.set(side * 9.35, 1.72, 2.38);
    arrow.rotation.z = side > 0 ? -Math.PI * 0.5 - 0.54 : Math.PI * 0.5 + 0.54;
    forceFlowGroup.add(arrow);
  }

  // =========================================================================
  // PER-FRAME DETERMINISTIC UPDATE
  // =========================================================================
  function update(
    time: number,
    dt: number,
    explodeProgress: number,
    forcePulse: number,
    snowAmount: number,
    lanternStrength: number
  ) {
    // 1. Clean tiered vertical separation for 100% Explode CAD view
    const e = Math.max(0, Math.min(1, explodeProgress));
    // Smooth cubic ease
    const ease = e * e * (3 - 2 * e);

    deckGroup.position.y = ease * 4.05;
    systemBGroup.position.y = ease * 2.05;
    crossBeamGroup.position.y = ease * 1.05;
    systemAGroup.position.y = 0;

    // Show CAD guide axes in explode mode
    guideLineMat.opacity = Math.max(0, (ease - 0.06) / 0.94) * 0.72;
    cadGuideGroup.visible = ease > 0.03;

    // Show force-flow compression vectors in explode mode OR subtly during boat-pass force pulse
    const forceVis = Math.max(ease * 0.82, forcePulse * 0.45);
    forceMat.opacity = forceVis;
    forceMat.emissiveIntensity = 0.72 + Math.sin(time * 4.5) * 0.18 + forcePulse * 0.32;
    forceFlowGroup.visible = forceVis > 0.02;

    // 2. Pedestrians strolling along curved bridge deck
    for (const p of pedestrians) {
      p.x += p.dir * p.speed * dt;
      if (p.x > 9.4) {
        p.x = 9.4;
        p.dir = -1;
        p.group.rotation.y = Math.PI;
      } else if (p.x < -9.4) {
        p.x = -9.4;
        p.dir = 1;
        p.group.rotation.y = 0;
      }
      const py = getBridgeDeckY(p.x) + 0.055;
      p.group.position.set(p.x, py, p.zOffset);
      const stride = Math.sin(time * 5.2 + p.phase);
      p.leftLeg.rotation.z = stride * 0.28;
      p.rightLeg.rotation.z = -stride * 0.28;
    }

    // 3. Snow dusting on railings & parasols
    snowCapMat.opacity = snowAmount * 0.90;
    const showSnow = snowAmount > 0.02;
    for (const sm of snowMeshes) {
      sm.visible = showSnow;
    }

    // 4. Bridge lanterns warm intensity modulation
    for (const lm of lanternMaterials) {
      lm.emissiveIntensity = 0.35 + lanternStrength * 1.35;
    }
    for (const pl of lanternLights) {
      pl.intensity = lanternStrength * 2.4;
    }
  }

  return {
    root,
    lanternLights,
    lanternMaterials,
    snowMeshes,
    update,
  };
}
