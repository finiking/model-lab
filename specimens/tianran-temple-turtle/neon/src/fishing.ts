import * as THREE from 'three';
import { COLLECTIBLE_TURTLES, CollectibleTurtleId, WORLD } from './types';
import { createBambooTextures } from './textures';
import { TurtleRig, createSculptedTurtle } from './creatures';

export interface FishingFrameOutput {
  bobberXZ: [number, number];
  rippleStrength: number;
  splashAge: number;
  splashXZ: [number, number];
  showBanner: boolean;
  bannerOrder: number;
  activeSpeciesId: CollectibleTurtleId;
}

export interface FishingRig {
  group: THREE.Group;
  evaluate: (
    castActive: boolean,
    castProgress: number,
    turtleIndex: CollectibleTurtleId,
    caughtCount: number,
    time: number
  ) => FishingFrameOutput;
}

const ROD_SEGMENTS = 22;
const ROD_RADIAL = 10;
const ROD_LENGTH = 4.55;
const LINE_SEGMENTS = 26;
const LINE_RADIAL = 6;

/**
 * Updates a custom dynamic tube buffer geometry along an ordered polyline of points
 * with exact per-point radii — guarantees ZERO detachment and smooth curved flexing!
 */
function updateDynamicTubeGeometry(
  geo: THREE.BufferGeometry,
  pts: THREE.Vector3[],
  radii: number[],
  radialSegs: number
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nPts = pts.length;
  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const altUp = new THREE.Vector3(1, 0, 0);
  const binorm = new THREE.Vector3();
  const norm = new THREE.Vector3();

  let idx = 0;
  for (let i = 0; i < nPts; i++) {
    const p = pts[i];
    if (i === 0) {
      tangent.subVectors(pts[1], pts[0]);
    } else if (i === nPts - 1) {
      tangent.subVectors(pts[nPts - 1], pts[nPts - 2]);
    } else {
      tangent.subVectors(pts[i + 1], pts[i - 1]);
    }
    if (tangent.lengthSq() < 1e-8) tangent.set(0, 1, 0);
    else tangent.normalize();

    const refUp = Math.abs(tangent.dot(up)) > 0.94 ? altUp : up;
    binorm.crossVectors(tangent, refUp).normalize();
    norm.crossVectors(binorm, tangent).normalize();

    const r = radii[i];
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.setXYZ(
        idx++,
        p.x + (binorm.x * ca + norm.x * sa) * r,
        p.y + (binorm.y * ca + norm.y * sa) * r,
        p.z + (binorm.z * ca + norm.z * sa) * r
      );
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function createDynamicTubeGeometry(segCount: number, radialSegs: number): THREE.BufferGeometry {
  const ringVerts = radialSegs + 1;
  const vertCount = (segCount + 1) * ringVerts;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segCount; i++) {
    const v = i / segCount;
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const k = i * ringVerts + j;
      uvs[k * 2] = u;
      uvs[k * 2 + 1] = v;
    }
  }
  for (let i = 0; i < segCount; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringVerts + j;
      const b = (i + 1) * ringVerts + j;
      const c = (i + 1) * ringVerts + (j + 1);
      const d = i * ringVerts + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds the Hero Interactive Showstopper — 「许愿池钓乌龟」:
 * - Carved rosewood & brass Y-fork rod-rest anchored cleanly atop the south white-stone balustrade
 * - Multi-segment flexing tapered bamboo rod with dark bamboo nodes & gleaming brass ferrules
 * - Continuous unbreakable curved silk fishing line (rodTip -> bobberTop -> bobberBottom -> hookEye)
 * - Sculpted red-white traditional bobber float & gleaming brass hook
 * - All 5 bespoke collectible comedic-auspicious turtles cycling cleanly with deterministic
 *   Cast (0.00-0.16) -> Nibble & Bite (0.16-0.38) -> Mid-Air Spotlight Hoist (0.38-0.78) -> Release (0.78-1.00)
 * - Sparkling flying water droplets & bubble spray bursts!
 */
export function buildBambooFishingRig(): FishingRig {
  const group = new THREE.Group();
  const bambooTex = createBambooTextures();

  // 1. Carved Rosewood & Brass Rod-Rest Fork anchored on South Balustrade (x = 0.25, rail top y = 1.33, z = 8.62)
  const standBase = new THREE.Group();
  standBase.position.set(WORLD.ROD_BASE_X, WORLD.DECK_Y + 0.78, 8.62);

  const rosewoodMat = new THREE.MeshStandardMaterial({ color: 0x4b2116, roughness: 0.45, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdca844, roughness: 0.24, metalness: 0.85 });
  const redSilkMat = new THREE.MeshStandardMaterial({ color: 0xb8291d, roughness: 0.56 });

  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.30), rosewoodMat);
  clamp.position.y = 0.03;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.20, 8), brassMat);
  stem.position.y = 0.14;
  const fork = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 6, 12, Math.PI), brassMat);
  fork.position.y = 0.26;
  fork.rotation.z = Math.PI;
  standBase.add(clamp, stem, fork);
  group.add(standBase);

  // 2. Flexing Tapered Bamboo Rod Shaft + Dark Bamboo Nodes (竹节) + Brass Ferrules
  const rodGeo = createDynamicTubeGeometry(ROD_SEGMENTS, ROD_RADIAL);
  const rodMat = new THREE.MeshStandardMaterial({
    map: bambooTex.map,
    normalMap: bambooTex.normalMap,
    roughness: 0.38,
    metalness: 0.08,
  });
  const rodMesh = new THREE.Mesh(rodGeo, rodMat);
  rodMesh.castShadow = true;
  group.add(rodMesh);

  // Raised dark bamboo nodes & brass ferrules sliding strictly onto the flexed rod spline
  const nodeFractions = [0.06, 0.15, 0.27, 0.40, 0.53, 0.66, 0.79, 0.90];
  const nodeMat = new THREE.MeshStandardMaterial({ color: 0x3a2a16, roughness: 0.55 });
  const nodeMeshes: Array<{ mesh: THREE.Mesh; frac: number }> = [];
  nodeFractions.forEach((frac, idx) => {
    const r = THREE.MathUtils.lerp(0.031, 0.008, frac);
    const mat = idx === 0 ? redSilkMat : idx === 1 || idx === 4 ? brassMat : nodeMat;
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.18, r * 1.18, idx === 0 ? 0.32 : 0.034, 10),
      mat
    );
    ring.castShadow = true;
    group.add(ring);
    nodeMeshes.push({ mesh: ring, frac });
  });

  // 3. Continuous Unbreakable Silk Fishing Line (rodTip -> bobber -> hook)
  const lineGeo = createDynamicTubeGeometry(LINE_SEGMENTS, LINE_RADIAL);
  const lineMat = new THREE.MeshStandardMaterial({
    color: 0xfaf6ec,
    emissive: 0xeee3cb,
    emissiveIntensity: 0.38,
    roughness: 0.25,
    metalness: 0.12,
  });
  const lineMesh = new THREE.Mesh(lineGeo, lineMat);
  lineMesh.renderOrder = 6;
  group.add(lineMesh);

  // 4. Crisp Red-White Traditional Bobber Float (红白浮漂)
  const bobberGroup = new THREE.Group();
  const redCapMat = new THREE.MeshStandardMaterial({
    color: 0xe33322,
    emissive: 0x520b05,
    emissiveIntensity: 0.24,
    roughness: 0.24,
    metalness: 0.06,
  });
  const whiteBodyMat = new THREE.MeshStandardMaterial({
    color: 0xfaf6ee,
    emissive: 0x38342b,
    emissiveIntensity: 0.16,
    roughness: 0.26,
    metalness: 0.04,
  });
  const bobTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    redCapMat
  );
  bobTop.scale.set(1, 1.38, 1);
  const bobBot = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    whiteBodyMat
  );
  bobBot.scale.set(1, 1.38, 1);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.11, 8), redCapMat);
  antenna.position.y = 0.15;
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 10), brassMat);
  eyeRing.position.y = -0.14;
  bobberGroup.add(bobTop, bobBot, antenna, eyeRing);
  bobberGroup.castShadow = true;
  group.add(bobberGroup);

  // 5. Sculpted Brass Fishing Hook + Tiny Golden Bait Pellet
  const hookGroup = new THREE.Group();
  const hookShank = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.10, 6), brassMat);
  hookShank.position.y = -0.05;
  const hookBend = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0085, 6, 12, Math.PI * 1.15), brassMat);
  hookBend.position.set(0.034, -0.10, 0);
  hookBend.rotation.z = Math.PI;
  const baitPellet = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xf0c254, roughness: 0.48 })
  );
  baitPellet.position.set(0.055, -0.11, 0);
  hookGroup.add(hookShank, hookBend, baitPellet);
  group.add(hookGroup);

  // 6. All 5 Collectible Hero Turtles (pre-built once so switching is instant & 0-allocation!)
  const collectibleThemes: Record<CollectibleTurtleId, 'golden' | 'mossy' | 'koi' | 'xuanwu'> = {
    0: 'golden',
    1: 'mossy',
    2: 'koi',
    3: 'xuanwu',
    4: 'golden',
  };
  const heroTurtles: Record<CollectibleTurtleId, TurtleRig> = {
    0: createSculptedTurtle({ theme: collectibleThemes[0], scale: COLLECTIBLE_TURTLES[0].scale * 1.72, collectibleId: 0 }),
    1: createSculptedTurtle({ theme: collectibleThemes[1], scale: COLLECTIBLE_TURTLES[1].scale * 1.72, collectibleId: 1 }),
    2: createSculptedTurtle({ theme: collectibleThemes[2], scale: COLLECTIBLE_TURTLES[2].scale * 1.72, collectibleId: 2 }),
    3: createSculptedTurtle({ theme: collectibleThemes[3], scale: COLLECTIBLE_TURTLES[3].scale * 1.65, collectibleId: 3 }),
    4: createSculptedTurtle({ theme: collectibleThemes[4], scale: COLLECTIBLE_TURTLES[4].scale * 1.66, collectibleId: 4 }),
  };
  (Object.values(heroTurtles) as TurtleRig[]).forEach((t) => {
    t.root.visible = false;
    group.add(t.root);
  });

  // 7. Sparkling Flying Water Droplets & Splash Spray Instanced Particle Pool (deterministic!)
  const DROP_COUNT = 54;
  const dropGeo = new THREE.SphereGeometry(0.032, 7, 6);
  const dropMat = new THREE.MeshStandardMaterial({
    color: 0xebfcf9,
    emissive: 0xa4e2d8,
    emissiveIntensity: 0.42,
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.88,
  });
  const dropInst = new THREE.InstancedMesh(dropGeo, dropMat, DROP_COUNT);
  dropInst.renderOrder = 7;
  group.add(dropInst);

  // Precomputed deterministic seeds for droplets
  const dropSeeds = Array.from({ length: DROP_COUNT }, (_, i) => {
    const a = (i * 2.3999632) % (Math.PI * 2);
    const sp = 0.55 + ((i * 19) % 13) / 13 * 1.15;
    const h = 0.45 + ((i * 7) % 11) / 11 * 0.85;
    const ph = ((i * 31) % 100) / 100;
    return { angle: a, speed: sp, height: h, phase: ph };
  });

  // Reusable scratch vectors (zero per-frame GC churn!)
  const rodPts: THREE.Vector3[] = Array.from({ length: ROD_SEGMENTS + 1 }, () => new THREE.Vector3());
  const rodRadii: number[] = Array.from({ length: ROD_SEGMENTS + 1 }, (_, i) =>
    THREE.MathUtils.lerp(0.029, 0.0056, Math.pow(i / ROD_SEGMENTS, 0.82))
  );
  const linePts: THREE.Vector3[] = Array.from({ length: LINE_SEGMENTS + 1 }, () => new THREE.Vector3());
  const lineRadii: number[] = Array.from({ length: LINE_SEGMENTS + 1 }, () => 0.0055);
  const rodBase = new THREE.Vector3(WORLD.ROD_BASE_X, WORLD.ROD_BASE_Y, WORLD.ROD_BASE_Z);
  const tmpDir = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpUp = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const bobberPos = new THREE.Vector3();
  const bobberTop = new THREE.Vector3();
  const bobberBot = new THREE.Vector3();
  const hookPos = new THREE.Vector3();
  const mouthWorld = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  const yAxis = new THREE.Vector3(0, 1, 0);

  const smooth = (edge0: number, edge1: number, x: number): number =>
    THREE.MathUtils.smoothstep(x, edge0, edge1);

  const evaluate = (
    castActive: boolean,
    castProgress: number,
    turtleIndex: CollectibleTurtleId,
    caughtCount: number,
    time: number
  ): FishingFrameOutput => {
    const p = castActive ? THREE.MathUtils.clamp(castProgress, 0, 1) : -1;

    // ---------------------------------------------------------------------
    // A. Compute Flexing Bamboo Rod Pose (yaw, pitch, elastic cantilever bend)
    // ---------------------------------------------------------------------
    // Base rod points northward over the emerald wishing pond (+X slightly toward open center 1.4, -Z toward 4.2)
    let yaw = 0.255; // radians east of -Z
    let pitch = 0.34 + Math.sin(time * 1.15) * 0.014;
    let bend = 0.20 + Math.sin(time * 1.4) * 0.018;
    let sideFlex = 0.0;

    if (castActive) {
      if (p < 0.06) {
        // Backswing windup
        const t = smooth(0.0, 0.06, p);
        pitch = THREE.MathUtils.lerp(0.34, 0.96, t);
        bend = THREE.MathUtils.lerp(0.20, -0.26, t);
      } else if (p < 0.14) {
        // Crisp forward bamboo whip cast!
        const t = smooth(0.06, 0.14, p);
        pitch = THREE.MathUtils.lerp(0.96, 0.28, t);
        bend = THREE.MathUtils.lerp(-0.26, 0.42, Math.sin(t * Math.PI)) + 0.18 * t;
      } else if (p < 0.24) {
        // Waiting & first curious nibbles
        const t = (p - 0.14) / 0.10;
        const nibble = Math.sin(t * Math.PI * 5.0) * 0.08 * t;
        pitch = 0.28 - nibble * 0.3;
        bend = 0.18 + Math.max(0, nibble) * 2.2;
      } else if (p < 0.38) {
        // DRAMATIC TURTLE BITE & TUG! Bamboo rod arcs heavily downward!
        const t = smooth(0.24, 0.32, p);
        const tug = Math.sin((p - 0.24) * 78.0) * 0.12;
        pitch = THREE.MathUtils.lerp(0.28, 0.16, t) + tug * 0.25;
        bend = THREE.MathUtils.lerp(0.22, 1.05, t) + tug;
        sideFlex = Math.sin((p - 0.24) * 44.0) * 0.14 * t;
      } else if (p < 0.49) {
        // Joyful upward hoist arc pulling turtle right out of the emerald pond!
        const t = smooth(0.38, 0.49, p);
        pitch = THREE.MathUtils.lerp(0.16, 0.72, t);
        bend = THREE.MathUtils.lerp(1.05, 0.76, t);
        yaw = THREE.MathUtils.lerp(0.255, 0.21, t);
      } else if (p < 0.76) {
        // HERO MID-AIR SPOTLIGHT CLIMAX (covers castProgress = 0.58 dead-on with FULL curved rod tip visible!)
        const bounce = Math.sin((p - 0.49) * 32.0) * Math.exp(-(p - 0.49) * 6.5) * 0.08;
        const wriggle = Math.sin(time * 9.0) * 0.025;
        pitch = 0.72 + bounce * 0.45;
        bend = 0.76 + bounce + wriggle;
        yaw = 0.21 + Math.sin(time * 3.2) * 0.014;
      } else if (p < 0.88) {
        // Gentle dip to release turtle cleanly back into the pond
        const t = smooth(0.76, 0.86, p);
        pitch = THREE.MathUtils.lerp(0.72, 0.40, t);
        bend = THREE.MathUtils.lerp(0.76, 0.14, t);
        yaw = THREE.MathUtils.lerp(0.21, 0.255, t);
      } else {
        // Settle smoothly back to serene idle posture
        const t = smooth(0.88, 1.0, p);
        pitch = THREE.MathUtils.lerp(0.42, 0.34, t);
        bend = THREE.MathUtils.lerp(0.14, 0.20, t);
      }
    }

    // Build exact world-space flexed bamboo rod centerline points
    tmpDir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).normalize();
    tmpRight.crossVectors(tmpDir, worldUp).normalize();
    tmpUp.crossVectors(tmpRight, tmpDir).normalize();

    for (let i = 0; i <= ROD_SEGMENTS; i++) {
      const s = i / ROD_SEGMENTS;
      const flexAmt = Math.pow(s, 2.35) * bend;
      const latAmt = Math.pow(s, 2.2) * sideFlex;
      // Straight chord shrinks slightly when bent to preserve true rod arc length
      const lenComp = 1.0 - Math.min(0.16, bend * bend * 0.08 * s * s);
      rodPts[i]
        .copy(rodBase)
        .addScaledVector(tmpDir, s * ROD_LENGTH * lenComp)
        .addScaledVector(tmpUp, -flexAmt)
        .addScaledVector(tmpRight, latAmt);
    }
    updateDynamicTubeGeometry(rodGeo, rodPts, rodRadii, ROD_RADIAL);

    // Position bamboo nodes & brass ferrules cleanly along flexed rod curve
    for (const nm of nodeMeshes) {
      const fIdx = nm.frac * ROD_SEGMENTS;
      const i0 = Math.min(ROD_SEGMENTS - 1, Math.floor(fIdx));
      const alpha = fIdx - i0;
      nm.mesh.position.lerpVectors(rodPts[i0], rodPts[i0 + 1], alpha);
      const segDir = tmpDir.subVectors(rodPts[i0 + 1], rodPts[i0]).normalize();
      nm.mesh.quaternion.setFromUnitVectors(yAxis, segDir);
    }

    const rodTip = rodPts[ROD_SEGMENTS];

    // ---------------------------------------------------------------------
    // B. Compute Bobber, Hook, Hero Turtle & Water Interaction State
    // ---------------------------------------------------------------------
    (Object.values(heroTurtles) as TurtleRig[]).forEach((t) => {
      t.root.visible = false;
    });
    const activeTurtle = heroTurtles[turtleIndex];

    let lineSlack = 0.24;
    let rippleStrength = 0.45;
    let splashAge = 10.0;
    const splashXZ: [number, number] = [WORLD.BOBBER_IDLE_X, WORLD.BOBBER_IDLE_Z];
    let dropMode: 'none' | 'castSplash' | 'biteSpray' | 'hoistDrip' | 'releaseSplash' = 'none';
    let dropCenter = new THREE.Vector3(WORLD.BOBBER_IDLE_X, 0, WORLD.BOBBER_IDLE_Z);
    let dropPhaseT = 0;

    if (!castActive) {
      // Serene alive idle: red-white bobber bobbing gently on the emerald pond surface
      const bobY = WORLD.WATER_Y + 0.025 + Math.sin(time * 2.8) * 0.024;
      bobberPos.set(
        WORLD.BOBBER_IDLE_X + Math.sin(time * 0.85) * 0.05,
        bobY,
        WORLD.BOBBER_IDLE_Z + Math.cos(time * 0.72) * 0.04
      );
      bobberGroup.rotation.set(Math.sin(time * 2.1) * 0.08, 0, Math.cos(time * 1.9) * 0.08);
      hookPos.set(bobberPos.x, bobberPos.y - 0.42, bobberPos.z);
      baitPellet.visible = true;
      lineSlack = 0.22;
      rippleStrength = 0.48;
    } else if (p < 0.14) {
      // Cast arc: bobber lifts cleanly with backswing then arcs smoothly out onto the pond
      const t = p / 0.14;
      if (t < 0.42) {
        const u = t / 0.42;
        bobberPos.set(
          THREE.MathUtils.lerp(WORLD.BOBBER_IDLE_X, rodTip.x, u * 0.6),
          THREE.MathUtils.lerp(0.04, rodTip.y - 1.4, u),
          THREE.MathUtils.lerp(WORLD.BOBBER_IDLE_Z, rodTip.z - 0.3, u)
        );
      } else {
        const u = (t - 0.42) / 0.58;
        bobberPos.set(
          THREE.MathUtils.lerp(rodTip.x, WORLD.BOBBER_IDLE_X, u),
          THREE.MathUtils.lerp(rodTip.y - 1.4, WORLD.WATER_Y + 0.02, u) + Math.sin(u * Math.PI) * 1.35,
          THREE.MathUtils.lerp(rodTip.z - 0.3, WORLD.BOBBER_IDLE_Z - 0.14, u)
        );
      }
      bobberGroup.rotation.set(0.35, 0, 0.2);
      hookPos.set(bobberPos.x, bobberPos.y - 0.38, bobberPos.z);
      baitPellet.visible = true;
      lineSlack = 0.12;
      rippleStrength = 0.1;
    } else if (p < 0.24) {
      // Bobber splashdown + curious collectible turtle swims eagerly up toward the hook!
      const sinceSplash = (p - 0.14) * WORLD.CAST_DURATION;
      splashAge = sinceSplash;
      splashXZ[0] = WORLD.BOBBER_IDLE_X;
      splashXZ[1] = WORLD.BOBBER_IDLE_Z - 0.14;

      const u = (p - 0.14) / 0.10;
      const nibbleDip = Math.max(0, Math.sin(u * Math.PI * 4.5)) * 0.09 * u;
      bobberPos.set(WORLD.BOBBER_IDLE_X, WORLD.WATER_Y + 0.02 - nibbleDip, WORLD.BOBBER_IDLE_Z - 0.14);
      bobberGroup.rotation.set(nibbleDip * 1.8, 0, -nibbleDip * 1.4);
      hookPos.set(bobberPos.x, bobberPos.y - 0.36, bobberPos.z);
      baitPellet.visible = true;
      lineSlack = 0.14 * (1.0 - u * 0.7);
      rippleStrength = 0.85;

      // Collectible turtle glides up from the pond directly to the submerged hook
      activeTurtle.root.visible = true;
      const approach = smooth(0.0, 0.92, u);
      activeTurtle.root.position.set(
        THREE.MathUtils.lerp(WORLD.BOBBER_IDLE_X + 1.05, WORLD.BOBBER_IDLE_X + 0.38, approach),
        THREE.MathUtils.lerp(-0.82, -0.34, approach),
        THREE.MathUtils.lerp(WORLD.BOBBER_IDLE_Z - 1.15, WORLD.BOBBER_IDLE_Z - 0.42, approach)
      );
      activeTurtle.root.rotation.set(-0.22, -0.78, 0);
      activeTurtle.animate('swim', time, 0.5);

      if (sinceSplash < 0.75) {
        dropMode = 'castSplash';
        dropCenter.set(splashXZ[0], 0.02, splashXZ[1]);
        dropPhaseT = sinceSplash / 0.75;
      }
    } else if (p < 0.38) {
      // NIBBLE & BITE! Bobber plunges underwater, turtle chomps hook & tugs fiercely!
      const u = (p - 0.24) / 0.14;
      const plunge = smooth(0.0, 0.26, u);
      const tugX = Math.sin(u * 26.0) * 0.12;
      const tugZ = Math.cos(u * 22.0) * 0.10;
      bobberPos.set(
        WORLD.BOBBER_IDLE_X + tugX * 0.5,
        THREE.MathUtils.lerp(0.02, -0.26, plunge) + Math.sin(u * 30.0) * 0.04,
        WORLD.BOBBER_IDLE_Z - 0.14 + tugZ * 0.5
      );
      bobberGroup.rotation.set(0.32, 0, tugX * 1.4);
      lineSlack = 0.0; // Razor-taut!
      rippleStrength = 1.65;
      splashAge = ((p - 0.24) * 3.5) % 0.9;
      splashXZ[0] = bobberPos.x;
      splashXZ[1] = bobberPos.z;

      activeTurtle.root.visible = true;
      activeTurtle.animate('bite', time, 0.5);
      activeTurtle.root.position.set(bobberPos.x + 0.08, bobberPos.y - 0.34, bobberPos.z - 0.22);
      activeTurtle.root.rotation.set(-0.42, 0.42 + tugX * 0.8, Math.sin(u * 24.0) * 0.14);
      activeTurtle.root.updateMatrixWorld(true);
      activeTurtle.mouthAnchor.getWorldPosition(mouthWorld);
      hookPos.copy(mouthWorld);
      baitPellet.visible = false;

      dropMode = 'biteSpray';
      dropCenter.set(bobberPos.x, 0.02, bobberPos.z);
      dropPhaseT = u;
    } else if (p < 0.78) {
      // REEL UP & MID-AIR HERO SPOTLIGHT CLIMAX! (p = 0.58 sits cleanly right in the spotlight sweet spot!)
      const liftT = smooth(0.38, 0.49, p);
      // Horizontal anchor swings cleanly under the flexing rod tip in mid-air over the open emerald pond!
      const anchorX = THREE.MathUtils.lerp(WORLD.BOBBER_IDLE_X, rodTip.x, liftT);
      const anchorZ = THREE.MathUtils.lerp(WORLD.BOBBER_IDLE_Z - 0.14, rodTip.z, liftT);

      // Gentle pendulum sway in mid-air
      const swayX = Math.sin(time * 2.8) * 0.055 * liftT;
      const swayZ = Math.cos(time * 2.4) * 0.042 * liftT;

      // Exact vertical chain hanging straight down from flexing rodTip -> bobber -> hook -> turtle mouth!
      const bobberTargetY = rodTip.y - 0.76;
      const hookTargetY = rodTip.y - 1.24;
      bobberPos.set(
        anchorX + swayX * 0.55,
        THREE.MathUtils.lerp(-0.22, bobberTargetY, liftT),
        anchorZ + swayZ * 0.55
      );
      bobberGroup.rotation.set(swayZ * 1.4, 0, -swayX * 1.4);

      const hookTargetPos = new THREE.Vector3(
        anchorX + swayX,
        THREE.MathUtils.lerp(-0.56, hookTargetY, liftT),
        anchorZ + swayZ
      );

      // Orient hoisted turtle 3/4 dorsal-facing toward View 1 & View 2 so its hexagonal shell,
      // bespoke coin / lotus hat / piggyback baby, bright eyes, AND all 4 kicking flippers shine!
      activeTurtle.root.visible = true;
      activeTurtle.animate('kick', time, 0.8);
      const heroYaw = 0.52 + Math.sin(time * 2.6) * 0.16;
      const heroPitch = 0.14 + Math.sin(time * 5.2) * 0.05;
      const heroRoll = 0.16 + Math.sin(time * 4.4) * 0.08;
      activeTurtle.root.rotation.set(heroPitch, heroYaw, heroRoll);
      activeTurtle.root.position.set(0, 0, 0);
      activeTurtle.root.updateMatrixWorld(true);
      activeTurtle.mouthAnchor.getWorldPosition(mouthWorld);
      // Translate turtle root so its exact mouthAnchor snaps 100.0% onto hookTargetPos!
      activeTurtle.root.position.subVectors(hookTargetPos, mouthWorld);
      activeTurtle.root.updateMatrixWorld(true);
      hookPos.copy(hookTargetPos);
      baitPellet.visible = false;

      lineSlack = 0.0; // Completely taut under the turtle's weight!
      rippleStrength = 0.95;
      splashXZ[0] = anchorX;
      splashXZ[1] = anchorZ;
      splashAge = ((p - 0.38) * 4.2) % 1.15;

      dropMode = 'hoistDrip';
      dropCenter.copy(activeTurtle.root.position);
      dropPhaseT = (p - 0.38) / 0.40;
    } else {
      // GENTLE RELEASE (功德放生, 0.78 -> 1.00): turtle unhooks with a joyful flip & splashes gracefully back into the pond!
      const u = (p - 0.78) / 0.22;
      const dropStart = new THREE.Vector3(rodTip.x, rodTip.y - 1.55, rodTip.z);
      const splashTarget = new THREE.Vector3(WORLD.BOBBER_IDLE_X + 0.15, WORLD.WATER_Y, WORLD.BOBBER_IDLE_Z - 0.25);

      // Bobber & hook drift serenely back down onto the pond surface
      const bobReturn = smooth(0.15, 0.82, u);
      bobberPos.set(
        THREE.MathUtils.lerp(rodTip.x, WORLD.BOBBER_IDLE_X, bobReturn),
        THREE.MathUtils.lerp(rodTip.y - 1.05, WORLD.WATER_Y + 0.025, bobReturn),
        THREE.MathUtils.lerp(rodTip.z, WORLD.BOBBER_IDLE_Z, bobReturn)
      );
      bobberGroup.rotation.set(0.08 * (1 - bobReturn), 0, 0);
      hookPos.set(bobberPos.x, bobberPos.y - 0.40, bobberPos.z);
      baitPellet.visible = true;
      lineSlack = THREE.MathUtils.lerp(0.06, 0.22, bobReturn);

      activeTurtle.root.visible = true;
      if (u < 0.42) {
        // Joyful mid-air flip arc into the emerald pond
        const f = u / 0.42;
        activeTurtle.root.position.lerpVectors(dropStart, splashTarget, f);
        activeTurtle.root.position.y += Math.sin(f * Math.PI) * 0.42;
        activeTurtle.root.rotation.set(f * Math.PI * 1.15, 0.62 + f * 0.9, 0);
        activeTurtle.animate('kick', time, 1.2);
        rippleStrength = 0.5;
      } else {
        // Graceful splashdown & swimming happily away beneath the emerald water!
        const s = (u - 0.42) / 0.58;
        splashAge = s * 1.4;
        splashXZ[0] = splashTarget.x;
        splashXZ[1] = splashTarget.z;
        rippleStrength = THREE.MathUtils.lerp(1.5, 0.5, s);

        activeTurtle.root.position.set(
          splashTarget.x + s * 1.45,
          THREE.MathUtils.lerp(-0.18, -0.78, smooth(0, 0.6, s)),
          splashTarget.z - s * 1.15
        );
        activeTurtle.root.rotation.set(0.18 * (1 - s), 2.35, 0);
        activeTurtle.animate('swim', time, 2.0);

        if (s < 0.72) {
          dropMode = 'releaseSplash';
          dropCenter.set(splashTarget.x, 0.02, splashTarget.z);
          dropPhaseT = s / 0.72;
        }
      }
    }

    // Apply bobber & hook transforms
    bobberGroup.position.copy(bobberPos);
    hookGroup.position.copy(hookPos);

    // ---------------------------------------------------------------------
    // C. Update Continuous Unbreakable Silk Fishing Line (rodTip -> bobber -> hook)
    // ---------------------------------------------------------------------
    bobberTop.set(bobberPos.x, bobberPos.y + 0.19, bobberPos.z);
    bobberBot.set(bobberPos.x, bobberPos.y - 0.14, bobberPos.z);

    const upperSegs = Math.floor(LINE_SEGMENTS * 0.74);
    for (let i = 0; i <= upperSegs; i++) {
      const t = i / upperSegs;
      linePts[i].lerpVectors(rodTip, bobberTop, t);
      // Natural catenary sag when idle/slack, razor-straight when taut!
      linePts[i].y -= Math.sin(t * Math.PI) * lineSlack;
    }
    const lowerSegs = LINE_SEGMENTS - upperSegs;
    for (let i = 1; i <= lowerSegs; i++) {
      const t = i / lowerSegs;
      linePts[upperSegs + i].lerpVectors(bobberBot, hookPos, t);
    }
    updateDynamicTubeGeometry(lineGeo, linePts, lineRadii, LINE_RADIAL);

    // ---------------------------------------------------------------------
    // D. Update Deterministic Sparkling Water Droplets & Splash Spray!
    // ---------------------------------------------------------------------
    for (let i = 0; i < DROP_COUNT; i++) {
      const s = dropSeeds[i];
      if (dropMode === 'none') {
        dummy.scale.setScalar(0.0001);
        dummy.position.set(0, -10, 0);
      } else if (dropMode === 'castSplash' || dropMode === 'releaseSplash') {
        const localT = THREE.MathUtils.clamp(dropPhaseT * 1.15 - s.phase * 0.18, 0, 1);
        const rad = localT * (dropMode === 'releaseSplash' ? 0.92 : 0.65) * s.speed;
        const y = 4.0 * s.height * (dropMode === 'releaseSplash' ? 1.15 : 0.85) * localT * (1 - localT);
        const sc = Math.sin(localT * Math.PI) * (dropMode === 'releaseSplash' ? 1.25 : 0.95);
        dummy.position.set(
          dropCenter.x + Math.cos(s.angle) * rad,
          WORLD.WATER_Y + 0.03 + y,
          dropCenter.z + Math.sin(s.angle) * rad
        );
        dummy.scale.setScalar(Math.max(0.0001, sc));
      } else if (dropMode === 'biteSpray') {
        const cyc = (time * 2.4 + s.phase) % 1.0;
        const rad = cyc * 0.58 * s.speed;
        const y = 4.0 * s.height * 0.65 * cyc * (1 - cyc);
        dummy.position.set(
          dropCenter.x + Math.cos(s.angle) * rad,
          WORLD.WATER_Y + 0.02 + y,
          dropCenter.z + Math.sin(s.angle) * rad
        );
        dummy.scale.setScalar(Math.max(0.0001, Math.sin(cyc * Math.PI) * 1.15));
      } else {
        // hoistDrip: sparkling water droplets flying off the kicking wet turtle & cascading down to the pond!
        const cyc = (time * 1.75 + dropPhaseT * 2.2 + s.phase) % 1.0;
        const rad = 0.22 + cyc * 0.52 * s.speed;
        const startY = dropCenter.y + 0.14 - (s.phase * 0.25);
        const y = startY - cyc * cyc * (startY + 0.15) + Math.sin(cyc * Math.PI) * 0.18;
        const sc = Math.sin(cyc * Math.PI) * 1.12;
        dummy.position.set(
          dropCenter.x + Math.cos(s.angle) * rad,
          Math.max(WORLD.WATER_Y + 0.02, y),
          dropCenter.z + Math.sin(s.angle) * rad
        );
        dummy.scale.setScalar(Math.max(0.0001, sc));
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      dropInst.setMatrixAt(i, dummy.matrix);
    }
    dropInst.instanceMatrix.needsUpdate = true;

    const showBanner = castActive && p >= 0.45 && p <= 0.80;
    const bannerOrder = caughtCount + 1;

    return {
      bobberXZ: [bobberPos.x, bobberPos.z],
      rippleStrength,
      splashAge,
      splashXZ,
      showBanner,
      bannerOrder,
      activeSpeciesId: turtleIndex,
    };
  };

  return {
    group,
    evaluate,
  };
}
