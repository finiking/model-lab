import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { CalloutSpec, ExplodableAssembly, WeatherMode } from './types';

export interface SwayLantern {
  pivot: THREE.Object3D;
  phase: number;
  baseRotX: number;
  baseRotZ: number;
}

export interface CornerTowerRig {
  root: THREE.Group;
  assemblies: ExplodableAssembly[];
  layerGroups: Map<string, THREE.Object3D>;
  callouts: CalloutSpec[];
  snowMeshes: THREE.Object3D[];
  guideAxesGroup: THREE.Group;
  guideMaterials: THREE.Material[];
  swayLanterns: SwayLantern[];
  lanternGlowMat: THREE.MeshStandardMaterial;
  latticeMat: THREE.MeshStandardMaterial;
  goldenTileMat: THREE.MeshStandardMaterial;
  marbleMat: THREE.MeshStandardMaterial;
  crimsonWallMat: THREE.MeshStandardMaterial;
  assemblyCount: number;
  applyClimateMaterials: (mode: WeatherMode) => void;
  updateExplode: (progress: number) => void;
  updateAnimation: (time: number, mode: WeatherMode) => void;
}

interface SlopeParams {
  /** Half-length along ridge axis (local X) */
  ridgeHalfLen: number;
  /** Half-length along eave axis (local X) */
  eaveHalfLen: number;
  /** Horizontal depth from ridge (z=0) to eave (z=depth) */
  depth: number;
  /** Ridge elevation relative to group */
  ridgeY: number;
  /** Eave elevation relative to group */
  eaveY: number;
  /** Upward flying-eave corner lift */
  cornerLift: number;
  /** Outward flying-eave flare */
  cornerFlare: number;
  /** Concavity exponent (举折) */
  curveExp?: number;
  /** Whether corners at s=-1 and s=+1 curve upward */
  liftLeft?: boolean;
  liftRight?: boolean;
}

/**
 * Evaluates a point on a traditional Chinese 举折 (concave) + 起翘 (upturned flying eave)
 * roof slope surface.
 * u in [0, 1] from ridge (0) to eave (1)
 * s in [-1, 1] along horizontal span from left (-1) to right (+1)
 */
function evalSlopePoint(p: SlopeParams, u: number, s: number, target = new THREE.Vector3()): THREE.Vector3 {
  const exp = p.curveExp ?? 1.48;
  const halfX = THREE.MathUtils.lerp(p.ridgeHalfLen, p.eaveHalfLen, u);
  let x = s * halfX;
  let z = u * p.depth;
  let y = p.eaveY + (p.ridgeY - p.eaveY) * Math.pow(Math.max(1 - u, 0), exp);

  // Corner upturned flying-eave horn (飞檐翘角)
  const absS = Math.abs(s);
  const allowLift = (s < 0 && p.liftLeft !== false) || (s >= 0 && p.liftRight !== false);
  if (allowLift && absS > 0.46) {
    const cRaw = (absS - 0.46) / 0.54;
    const cPow = Math.pow(cRaw, 2.05);
    const uPow = Math.pow(u, 2.15);
    y += p.cornerLift * uPow * cPow;
    const signS = s < 0 ? -1 : 1;
    x += signS * p.cornerFlare * uPow * cPow * 0.85;
    z += p.cornerFlare * uPow * cPow * 0.72;
  }

  return target.set(x, y, z);
}

/**
 * Creates a smooth double-sided concave Chinese roof deck BufferGeometry
 * plus an optional drifted snow blanket mesh sitting slightly above the golden tiles.
 */
function buildSlopeGeometry(
  p: SlopeParams,
  segS = 22,
  segU = 12,
  normalOffset = 0,
  uMin = 0,
  uMax = 1
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const cols = segS + 1;
  const rows = segU + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const ptU = new THREE.Vector3();
  const ptS = new THREE.Vector3();
  const nrm = new THREE.Vector3();

  let ptr = 0;
  let uvPtr = 0;

  for (let iu = 0; iu <= segU; iu++) {
    const u = THREE.MathUtils.lerp(uMin, uMax, iu / segU);
    for (let is = 0; is <= segS; is++) {
      const s = -1 + (2 * is) / segS;
      evalSlopePoint(p, u, s, pt);

      if (normalOffset !== 0) {
        const du = 0.02;
        const ds = 0.04;
        evalSlopePoint(p, Math.min(1, u + du), s, ptU).sub(pt);
        evalSlopePoint(p, u, Math.min(1, s + ds), ptS).sub(pt);
        nrm.crossVectors(ptU, ptS).normalize();
        if (nrm.y < 0) nrm.negate();
        pt.addScaledVector(nrm, normalOffset);
      }

      positions[ptr++] = pt.x;
      positions[ptr++] = pt.y;
      positions[ptr++] = pt.z;

      uvs[uvPtr++] = (s * 0.5 + 0.5) * Math.max(1, p.eaveHalfLen * 0.85);
      uvs[uvPtr++] = u * Math.max(1, p.depth * 0.9);
    }
  }

  for (let iu = 0; iu < segU; iu++) {
    for (let is = 0; is < segS; is++) {
      const a = iu * cols + is;
      const b = a + 1;
      const c = (iu + 1) * cols + is;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper collector for GPU-instanced meshes within a single structural layer
 * so every explodable layer cleanly moves its own instanced tiles, rafters, and dougong!
 */
class InstanceBatch {
  private matrices: THREE.Matrix4[] = [];
  private colors: THREE.Color[] = [];
  private useColors: boolean;

  constructor(
    private geo: THREE.BufferGeometry,
    private mat: THREE.Material,
    useColors = false,
    private castShadow = true,
    private receiveShadow = true
  ) {
    this.useColors = useColors;
  }

  push(m: THREE.Matrix4, color?: THREE.Color): void {
    this.matrices.push(m.clone());
    if (this.useColors) {
      this.colors.push(color ? color.clone() : new THREE.Color(1, 1, 1));
    }
  }

  build(parent: THREE.Object3D): THREE.InstancedMesh | null {
    if (this.matrices.length === 0) return null;
    const mesh = new THREE.InstancedMesh(this.geo, this.mat, this.matrices.length);
    for (let i = 0; i < this.matrices.length; i++) {
      mesh.setMatrixAt(i, this.matrices[i]);
      if (this.useColors) {
        mesh.setColorAt(i, this.colors[i]);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = this.castShadow;
    mesh.receiveShadow = this.receiveShadow;
    parent.add(mesh);
    return mesh;
  }
}

/**
 * Shared reusable geometries for instanced tiles, rafters, beasts, and multi-tier Dougong
 */
interface SharedGeoKit {
  tileTube: THREE.BufferGeometry;
  wadangDisc: THREE.BufferGeometry;
  dishuiDrop: THREE.BufferGeometry;
  roundRafter: THREE.BufferGeometry;
  flyingRafter: THREE.BufferGeometry;
  beastBody: THREE.BufferGeometry;
  // Dougong multi-piece primitives
  dgCapBlock: THREE.BufferGeometry;
  dgCrossArm: THREE.BufferGeometry;
  dgQiaoArm: THREE.BufferGeometry;
  dgAngBeak: THREE.BufferGeometry;
  dgSmallBlock: THREE.BufferGeometry;
  dgQueti: THREE.BufferGeometry;
}

function createSharedGeoKit(): SharedGeoKit {
  const tileTube = new THREE.CylinderGeometry(0.038, 0.042, 1.0, 6, 1, false);
  tileTube.rotateX(Math.PI * 0.5);

  const wadangDisc = new THREE.CylinderGeometry(0.048, 0.048, 0.036, 10);
  wadangDisc.rotateX(Math.PI * 0.5);

  const dishuiDrop = new THREE.ConeGeometry(0.042, 0.072, 3);
  dishuiDrop.rotateX(Math.PI);

  const roundRafter = new THREE.CylinderGeometry(0.028, 0.028, 1.0, 6);
  roundRafter.rotateX(Math.PI * 0.5);

  const flyingRafter = new THREE.BoxGeometry(0.048, 0.048, 1.0);

  // Stylized crouching Imperial Ridge Beast (走兽) silhouette
  const beastBody = new THREE.BoxGeometry(0.056, 0.11, 0.095);
  beastBody.translate(0, 0.055, 0);

  // Multi-tier 重昂斗拱 components
  const dgCapBlock = new THREE.CylinderGeometry(0.115, 0.088, 0.105, 4);
  dgCapBlock.rotateY(Math.PI * 0.25);

  const dgCrossArm = new THREE.BoxGeometry(0.42, 0.085, 0.085);
  const dgQiaoArm = new THREE.BoxGeometry(0.082, 0.082, 0.36);

  // Sloped cantilever 昂 beak (angled outward-downward!)
  const dgAngBeak = new THREE.BoxGeometry(0.072, 0.072, 0.48);
  dgAngBeak.rotateX(0.24);

  const dgSmallBlock = new THREE.BoxGeometry(0.075, 0.058, 0.075);

  // Carved 雀替 spandrel bracket
  const quetiShape = new THREE.Shape();
  quetiShape.moveTo(0, 0);
  quetiShape.lineTo(0.36, 0);
  quetiShape.lineTo(0.36, -0.06);
  quetiShape.quadraticCurveTo(0.16, -0.09, 0.06, -0.24);
  quetiShape.lineTo(0, -0.24);
  quetiShape.closePath();
  const dgQueti = new THREE.ExtrudeGeometry(quetiShape, { depth: 0.06, bevelEnabled: false });
  dgQueti.translate(0, 0, -0.03);

  return {
    tileTube,
    wadangDisc,
    dishuiDrop,
    roundRafter,
    flyingRafter,
    beastBody,
    dgCapBlock,
    dgCrossArm,
    dgQiaoArm,
    dgAngBeak,
    dgSmallBlock,
    dgQueti,
  };
}

/**
 * Populates a 4-sided hip/gable roof assembly (including curved tiles, 瓦当/滴水,
 * exposed rafters, hip ridges, ridge beasts, optional gable pediments, and snow cap)
 * into the target Three.js group.
 */
interface RoofPopulatorMats {
  goldenTileMat: THREE.MeshStandardMaterial;
  goldRidgeMat: THREE.MeshStandardMaterial;
  goldTrimMat: THREE.MeshStandardMaterial;
  vermilionMat: THREE.MeshStandardMaterial;
  tealPaintMat: THREE.MeshStandardMaterial;
  gableCarvingMat: THREE.MeshStandardMaterial;
  snowMat: THREE.MeshStandardMaterial;
}

function addTiledSlopeToLayer(
  parent: THREE.Object3D,
  slope: SlopeParams,
  rotY: number,
  offset: THREE.Vector3,
  kit: SharedGeoKit,
  mats: RoofPopulatorMats,
  batches: {
    tiles: InstanceBatch;
    wadang: InstanceBatch;
    dishui: InstanceBatch;
    roundRafters: InstanceBatch;
    flyingRafters: InstanceBatch;
    beasts: InstanceBatch;
  },
  snowMeshes: THREE.Object3D[],
  options?: {
    tileRibSpacing?: number;
    addLeftHipRidge?: boolean;
    addRightHipRidge?: boolean;
    beastCount?: number;
    rafterSpacing?: number;
  }
): void {
  const slopeHolder = new THREE.Group();
  slopeHolder.position.copy(offset);
  slopeHolder.rotation.y = rotY;
  parent.add(slopeHolder);

  // 1. Solid curved roof deck underneath tiles (zero light leaks, supports underside rafters)
  const deckGeo = buildSlopeGeometry(slope, 20, 10, 0);
  const deckMesh = new THREE.Mesh(deckGeo, mats.goldenTileMat);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  slopeHolder.add(deckMesh);

  // Dark lacquered timber underside ceiling boarding (望板) right underneath deck
  const underGeo = buildSlopeGeometry(slope, 14, 7, -0.055);
  const underMat = new THREE.MeshStandardMaterial({
    color: '#4c1b15',
    roughness: 0.78,
    side: THREE.BackSide,
  });
  const underMesh = new THREE.Mesh(underGeo, underMat);
  slopeHolder.add(underMesh);

  // 2. Sculpted Snow Blanket Mesh resting gently on upper/mid slope (leaves golden eaves peeking!)
  const snowGeo = buildSlopeGeometry(slope, 24, 10, 0.048, 0.05, 0.90);
  const snowMesh = new THREE.Mesh(snowGeo, mats.snowMat);
  snowMesh.receiveShadow = true;
  slopeHolder.add(snowMesh);
  snowMeshes.push(snowMesh);

  // Helper transform from slope-local to parent-local space
  const holderMat = new THREE.Matrix4()
    .makeTranslation(offset.x, offset.y, offset.z)
    .multiply(new THREE.Matrix4().makeRotationY(rotY));

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const mat4 = new THREE.Matrix4();
  const upVec = new THREE.Vector3(0, 1, 0);
  const fwdVec = new THREE.Vector3(0, 0, 1);

  // 3. GPU-Instanced 3D Ribbed Golden Glazed Tube Tiles (筒瓦) + Eave 瓦当/滴水
  const spacing = options?.tileRibSpacing ?? 0.22;
  const ribCount = Math.max(5, Math.round((slope.eaveHalfLen * 2) / spacing));
  const segsPerRib = 4;

  for (let i = 0; i <= ribCount; i++) {
    const s = -0.97 + (1.94 * i) / ribCount;
    for (let seg = 0; seg < segsPerRib; seg++) {
      const uA = seg / segsPerRib;
      const uB = (seg + 1) / segsPerRib;
      evalSlopePoint(slope, uA, s, p0);
      evalSlopePoint(slope, uB, s, p1);
      mid.addVectors(p0, p1).multiplyScalar(0.5);
      mid.y += 0.032; // sit proudly on top of roof deck
      dir.subVectors(p1, p0);
      const len = dir.length();
      if (len < 1e-4) continue;
      dir.divideScalar(len);

      quat.setFromUnitVectors(fwdVec, dir);
      scale.set(1, 1, len * 1.04);
      mat4.compose(mid, quat, scale).premultiply(holderMat);

      // Subtle kiln glaze warmth variation per tile rib
      const tint = 0.94 + ((i * 37 + seg * 13) % 11) * 0.012;
      batches.tiles.push(mat4, new THREE.Color(tint, tint * 0.98, tint * 0.92));
    }

    // Circular stamped golden eave tile (瓦当) at eave edge (u = 1.0)
    evalSlopePoint(slope, 0.97, s, p0);
    evalSlopePoint(slope, 1.01, s, p1);
    dir.subVectors(p1, p0).normalize();
    p1.y += 0.025;
    quat.setFromUnitVectors(fwdVec, dir);
    scale.set(1, 1, 1);
    mat4.compose(p1, quat, scale).premultiply(holderMat);
    batches.wadang.push(mat4);

    // Triangular drip tile (滴水) tucked slightly between adjacent 瓦当
    if (i < ribCount) {
      const sMid = -0.97 + (1.94 * (i + 0.5)) / ribCount;
      evalSlopePoint(slope, 1.01, sMid, p1);
      p1.y -= 0.028;
      quat.identity();
      scale.set(1, 1, 1);
      mat4.compose(p1, quat, scale).premultiply(holderMat);
      batches.dishui.push(mat4);
    }
  }

  // 4. Exposed Under-Eave Rafters (檐椽 + 飞椽) visible from Detail upward angle & Explode!
  const rafterSpacing = options?.rafterSpacing ?? 0.24;
  const rafterCount = Math.max(5, Math.round((slope.eaveHalfLen * 2) / rafterSpacing));
  for (let i = 0; i <= rafterCount; i++) {
    const s = -0.94 + (1.88 * i) / rafterCount;
    // Inner round vermilion rafter (檐椽)
    evalSlopePoint(slope, 0.35, s, p0);
    evalSlopePoint(slope, 0.84, s, p1);
    p0.y -= 0.095;
    p1.y -= 0.095;
    mid.addVectors(p0, p1).multiplyScalar(0.5);
    dir.subVectors(p1, p0);
    const len = dir.length();
    if (len > 1e-4) {
      dir.divideScalar(len);
      quat.setFromUnitVectors(fwdVec, dir);
      scale.set(1, 1, len);
      mat4.compose(mid, quat, scale).premultiply(holderMat);
      batches.roundRafters.push(mat4);
    }

    // Outer cantilevered square blue-green flying rafter (飞椽) reaching right to the eave lip
    evalSlopePoint(slope, 0.72, s, p0);
    evalSlopePoint(slope, 0.99, s, p1);
    p0.y -= 0.135;
    p1.y -= 0.105;
    mid.addVectors(p0, p1).multiplyScalar(0.5);
    dir.subVectors(p1, p0);
    const flen = dir.length();
    if (flen > 1e-4) {
      dir.divideScalar(flen);
      quat.setFromUnitVectors(fwdVec, dir);
      scale.set(1, 1, flen);
      mat4.compose(mid, quat, scale).premultiply(holderMat);
      batches.flyingRafters.push(mat4);
    }
  }

  // 5. Sculpted Hip Ridges (垂脊 / 戗脊) + Marching Imperial Ridge Beasts (走兽)
  const buildHipRidge = (sideSign: -1 | 1) => {
    const ridgePts: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12;
      const pt = evalSlopePoint(slope, u, sideSign);
      pt.y += 0.085;
      ridgePts.push(pt);
    }
    const curve = new THREE.CatmullRomCurve3(ridgePts);
    const tubeGeo = new THREE.TubeGeometry(curve, 16, 0.068, 6, false);
    const tubeMesh = new THREE.Mesh(tubeGeo, mats.goldRidgeMat);
    tubeMesh.castShadow = true;
    slopeHolder.add(tubeMesh);

    // Ornate upturned hip-end horn cap (套兽)
    const tipPt = ridgePts[ridgePts.length - 1];
    const hornGeo = new THREE.ConeGeometry(0.065, 0.19, 6);
    const horn = new THREE.Mesh(hornGeo, mats.goldTrimMat);
    horn.position.copy(tipPt).add(new THREE.Vector3(sideSign * 0.04, 0.08, 0.05));
    horn.rotation.x = 0.42;
    horn.rotation.z = -sideSign * 0.35;
    slopeHolder.add(horn);

    // Marching tiny Imperial Ridge Beasts (走兽) along lower upturned ridge
    const count = options?.beastCount ?? 5;
    for (let b = 0; b < count; b++) {
      const uBeast = 0.56 + (0.37 * b) / Math.max(1, count - 1);
      const bp = evalSlopePoint(slope, uBeast, sideSign);
      const bpNext = evalSlopePoint(slope, Math.min(1, uBeast + 0.04), sideSign);
      bp.y += 0.12;
      dir.subVectors(bpNext, bp).setY(0).normalize();
      quat.setFromUnitVectors(fwdVec, dir.lengthSq() > 1e-4 ? dir : upVec);
      const sc = b === count - 1 ? 1.25 : 0.85 + 0.08 * (b / count); // lead 仙人骑凤 slightly taller
      scale.set(sc, sc, sc);
      mat4.compose(bp, quat, scale).premultiply(holderMat);
      batches.beasts.push(mat4);
    }
  };

  if (options?.addLeftHipRidge) buildHipRidge(-1);
  if (options?.addRightHipRidge) buildHipRidge(1);
}

/**
 * Adds a carved Gable Pediment (山花板 + 博风板 + 鎏金悬鱼) on the end of a Hip-and-Gable (歇山) roof.
 */
function addGablePediment(
  parent: THREE.Object3D,
  pos: THREE.Vector3,
  rotY: number,
  halfWidth: number,
  height: number,
  mats: RoofPopulatorMats
): void {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = rotY;
  parent.add(g);

  // Recessed carved dark teal-gold triangular gable wall (山花板)
  const triShape = new THREE.Shape();
  triShape.moveTo(-halfWidth, 0);
  triShape.lineTo(halfWidth, 0);
  triShape.lineTo(0, height);
  triShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.14, bevelEnabled: false });
  gableGeo.translate(0, 0, -0.07);
  const gableMesh = new THREE.Mesh(gableGeo, mats.gableCarvingMat);
  gableMesh.castShadow = true;
  g.add(gableMesh);

  // Sweeping curved gilded bargeboards (博风板) framing the gable slopes
  const slopeLen = Math.hypot(halfWidth * 1.06, height * 1.04);
  const slopeAng = Math.atan2(height, halfWidth);
  for (const sign of [-1, 1]) {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(slopeLen, 0.12, 0.22),
      mats.goldTrimMat
    );
    board.position.set(sign * halfWidth * 0.51, height * 0.52, 0.06);
    board.rotation.z = -sign * slopeAng;
    board.castShadow = true;
    g.add(board);
  }

  // Sculpted Gilded Hanging Fish Pendant (悬鱼) dangling gracefully from the gable apex!
  const fishGroup = new THREE.Group();
  fishGroup.position.set(0, height - 0.22, 0.11);
  const fishBody = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), mats.goldTrimMat);
  fishBody.scale.set(0.75, 1.55, 0.42);
  fishGroup.add(fishBody);
  const fishTail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 4), mats.goldTrimMat);
  fishTail.position.y = -0.18;
  fishGroup.add(fishTail);
  g.add(fishGroup);
}

/**
 * Adds a sculpted Imperial Dragon-Carp Ridge Finial (正吻 / 鸱吻) gripping a main cross-ridge end.
 */
function addChiwenFinial(
  parent: THREE.Object3D,
  pos: THREE.Vector3,
  rotY: number,
  scaleFactor: number,
  mats: RoofPopulatorMats
): void {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = rotY;
  g.scale.setScalar(scaleFactor);
  parent.add(g);

  // Jaws biting the ridge beam
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.26), mats.goldRidgeMat);
  jaw.position.set(0, 0.08, 0);
  g.add(jaw);

  // Curved sweeping dragon tail rising upward & curling inward
  const tailPts = [
    new THREE.Vector3(0, 0.14, 0.02),
    new THREE.Vector3(0, 0.34, 0.10),
    new THREE.Vector3(0, 0.52, -0.02),
    new THREE.Vector3(0, 0.44, -0.14),
  ];
  const tailCurve = new THREE.CatmullRomCurve3(tailPts);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.075, 6, false), mats.goldTrimMat);
  tailMesh.castShadow = true;
  g.add(tailMesh);

  // Crown ridge spine spike (背兽剑把)
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.22, 5), mats.goldTrimMat);
  spike.position.set(0, 0.44, 0.14);
  spike.rotation.x = 0.45;
  g.add(spike);
}

/**
 * Builds a complete multi-tier 重昂斗拱 bracket cluster into 5 GPU InstanceBatches.
 */
interface DougongBatches {
  capBlocks: InstanceBatch;
  crossArms: InstanceBatch;
  qiaoArms: InstanceBatch;
  angBeaks: InstanceBatch;
  smallBlocks: InstanceBatch;
  quetis: InstanceBatch;
}

function pushDougongCluster(
  batches: DougongBatches,
  x: number,
  y: number,
  z: number,
  rotY: number,
  scale = 1.0,
  withQueti = false
): void {
  const baseMat = new THREE.Matrix4()
    .makeTranslation(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationY(rotY))
    .multiply(new THREE.Matrix4().makeScale(scale, scale, scale));

  const tmp = new THREE.Matrix4();
  const pushPart = (batch: InstanceBatch, lx: number, ly: number, lz: number, sx = 1, sy = 1, sz = 1, ry = 0) => {
    tmp.makeTranslation(lx, ly, lz);
    if (ry !== 0) tmp.multiply(new THREE.Matrix4().makeRotationY(ry));
    if (sx !== 1 || sy !== 1 || sz !== 1) tmp.multiply(new THREE.Matrix4().makeScale(sx, sy, sz));
    tmp.premultiply(baseMat);
    batch.push(tmp);
  };

  // 1. 坐斗 (Base Cap Block seated on 平板枋)
  pushPart(batches.capBlocks, 0, 0.05, 0);

  // 2. 正心瓜拱 + 厢拱 (Transverse horizontal arms)
  pushPart(batches.crossArms, 0, 0.13, 0, 1.0, 1.0, 1.0);
  pushPart(batches.crossArms, 0, 0.23, 0.13, 1.18, 0.95, 0.95);
  pushPart(batches.crossArms, 0, 0.33, 0.24, 1.32, 0.9, 0.9);

  // 3. 华拱 / 翘 (Projecting perpendicular cantilever arms)
  pushPart(batches.qiaoArms, 0, 0.14, 0.08, 1.0, 1.0, 1.0);
  pushPart(batches.qiaoArms, 0, 0.24, 0.17, 1.0, 1.0, 1.15);

  // 4. 重昂 (Double-tier downward-beaked golden cantilever arms!)
  pushPart(batches.angBeaks, 0, 0.21, 0.24, 1.0, 1.0, 1.0);
  pushPart(batches.angBeaks, 0, 0.31, 0.33, 1.0, 1.0, 1.12);

  // 5. 散斗 / 十八斗 (Small crisp bearing blocks supporting outer eaves purlins)
  pushPart(batches.smallBlocks, -0.17, 0.19, 0.0);
  pushPart(batches.smallBlocks, 0.17, 0.19, 0.0);
  pushPart(batches.smallBlocks, -0.21, 0.29, 0.13);
  pushPart(batches.smallBlocks, 0.21, 0.29, 0.13);
  pushPart(batches.smallBlocks, 0.0, 0.29, 0.26);
  pushPart(batches.smallBlocks, -0.24, 0.39, 0.24);
  pushPart(batches.smallBlocks, 0.24, 0.39, 0.24);
  pushPart(batches.smallBlocks, 0.0, 0.39, 0.39);

  // 6. Optional flanking carved gilded 雀替 spandrels at column heads
  if (withQueti) {
    pushPart(batches.quetis, 0.12, -0.04, 0, 1, 1, 1, 0);
    pushPart(batches.quetis, -0.12, -0.04, 0, 1, 1, 1, Math.PI);
  }
}

/**
 * Builds a detailed hanging Hexagonal Imperial Palace Lantern (六角宫灯)
 */
function buildPalaceLantern(
  parent: THREE.Object3D,
  pos: THREE.Vector3,
  swayLanterns: SwayLantern[],
  phase: number,
  mats: {
    vermilion: THREE.MeshStandardMaterial;
    gold: THREE.MeshStandardMaterial;
    glow: THREE.MeshStandardMaterial;
  }
): void {
  const anchor = new THREE.Group();
  anchor.position.copy(pos);
  parent.add(anchor);

  // Curved gilded hook cord
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.24, 5), mats.gold);
  cord.position.y = -0.12;
  anchor.add(cord);

  const pivot = new THREE.Group();
  pivot.position.y = -0.22;
  anchor.add(pivot);

  // Miniature upturned hexagonal roof cap
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.165, 0.11, 6), mats.vermilion);
  cap.position.y = -0.04;
  pivot.add(cap);

  const capTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.025, 6), mats.gold);
  capTrim.position.y = -0.095;
  pivot.add(capTrim);

  // Warm glowing hexagonal silk lantern body
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.26, 6), mats.glow);
  core.position.y = -0.225;
  pivot.add(core);

  // 6 carved vermilion-gold hexagonal frame ribs
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.27, 4), mats.vermilion);
    rib.position.set(Math.cos(a) * 0.112, -0.225, Math.sin(a) * 0.112);
    pivot.add(rib);
  }

  // Lower carved base collar + crimson silk tassel (流苏)
  const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.075, 0.055, 6), mats.gold);
  baseCollar.position.y = -0.375;
  pivot.add(baseCollar);

  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.012, 0.24, 6), mats.vermilion);
  tassel.position.y = -0.51;
  pivot.add(tassel);

  swayLanterns.push({ pivot, phase, baseRotX: 0, baseRotZ: 0 });
}

/**
 * Builds sculptural Chinese Palace Pine (古松) & Weeping Willow (垂柳) bank trees
 */
function buildBankTrees(
  parent: THREE.Object3D,
  snowMeshes: THREE.Object3D[],
  snowMat: THREE.MeshStandardMaterial
): void {
  const barkMat = new THREE.MeshStandardMaterial({ color: '#392a21', roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: '#1b3829', roughness: 0.88 });
  const willowMat = new THREE.MeshStandardMaterial({ color: '#2f4931', roughness: 0.88 });
  const willowLightMat = new THREE.MeshStandardMaterial({ color: '#45613d', roughness: 0.86 });
  const rockMat = new THREE.MeshStandardMaterial({ color: '#585d64', roughness: 0.88 });

  // 1. Sculptural Palace Pine at far-right bank corner (10.1, -0.68, -6.0)
  const pine = new THREE.Group();
  pine.position.set(10.1, -0.68, -6.0);
  parent.add(pine);

  // Ornamental Taihu scholar boulders grounding the pine trunk
  const rockA = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), rockMat);
  rockA.scale.set(1.2, 0.72, 0.95);
  rockA.position.set(-0.22, 0.16, 0.18);
  pine.add(rockA);

  const trunkPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.22, 0.95, 0.14),
    new THREE.Vector3(-0.62, 1.85, 0.36),
    new THREE.Vector3(-0.92, 2.55, 0.45),
  ];
  const trunkMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trunkPts), 14, 0.135, 7, false),
    barkMat
  );
  trunkMesh.castShadow = true;
  pine.add(trunkMesh);

  // Secondary gnarled branch
  const brPts = [
    new THREE.Vector3(-0.35, 1.35, 0.22),
    new THREE.Vector3(0.28, 1.65, 0.44),
  ];
  pine.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(brPts), 8, 0.065, 6, false), barkMat));

  const pinePads: [number, number, number, number, number][] = [
    [-0.85, 2.65, 0.48, 1.05, 0.32],
    [-0.22, 2.18, -0.15, 0.86, 0.26],
    [-1.48, 2.24, 0.72, 0.78, 0.25],
    [0.28, 1.72, 0.45, 0.74, 0.24],
    [-0.65, 3.04, 0.22, 0.74, 0.26],
  ];
  for (const [px, py, pz, r, h] of pinePads) {
    const pad = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), pineMat);
    pad.scale.set(1.04, h / r, 0.90);
    pad.position.set(px, py, pz);
    pad.castShadow = true;
    pad.receiveShadow = true;
    pine.add(pad);

    // Subtle matte snow pillow atop each pine cloud pad
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.84, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.42), snowMat);
    cap.scale.set(1.0, (h / r) * 0.88, 0.84);
    cap.position.set(px, py + 0.05, pz);
    pine.add(cap);
    snowMeshes.push(cap);
  }

  // 2. Poetic Chinese Ink-Painting Weeping Willow (垂柳) at far-left bank corner (-6.0, -0.68, 10.1)
  const willow = new THREE.Group();
  willow.position.set(-6.0, -0.68, 10.1);
  parent.add(willow);

  const rockB = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), rockMat);
  rockB.scale.set(1.15, 0.65, 1.1);
  rockB.position.set(0.28, 0.14, -0.2);
  willow.add(rockB);

  const wTrunkPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.26, 0.98, -0.24),
    new THREE.Vector3(0.68, 2.08, -0.46),
    new THREE.Vector3(0.95, 2.86, -0.64),
  ];
  const wTrunk = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wTrunkPts), 14, 0.13, 7, false),
    barkMat
  );
  wTrunk.castShadow = true;
  willow.add(wTrunk);

  // Forked upper boughs
  const forks: THREE.Vector3[][] = [
    [new THREE.Vector3(0.65, 2.05, -0.45), new THREE.Vector3(1.42, 2.65, -0.22)],
    [new THREE.Vector3(0.75, 2.35, -0.52), new THREE.Vector3(0.28, 2.75, -1.18)],
  ];
  for (const fp of forks) {
    willow.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fp), 8, 0.06, 6, false), barkMat));
  }

  // Layered asymmetric weeping willow foliage puffs (instead of a single mushroom sphere!)
  const wClusters: [number, number, number, number, number][] = [
    [0.95, 2.95, -0.62, 0.85, 0.56],
    [1.45, 2.68, -0.22, 0.72, 0.48],
    [0.32, 2.78, -1.12, 0.68, 0.46],
    [0.52, 3.12, -0.35, 0.62, 0.44],
    [1.18, 2.52, -0.96, 0.66, 0.44],
  ];
  for (let idx = 0; idx < wClusters.length; idx++) {
    const [cx, cy, cz, r, h] = wClusters[idx];
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), idx % 2 === 0 ? willowMat : willowLightMat);
    puff.scale.set(1.08, h / r, 1.02);
    puff.position.set(cx, cy, cz);
    puff.castShadow = true;
    willow.add(puff);

    const wSnow = new THREE.Mesh(
      new THREE.SphereGeometry(r * 0.84, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.42),
      snowMat
    );
    wSnow.scale.set(1.05, (h / r) * 0.85, 0.98);
    wSnow.position.set(cx, cy + 0.05, cz);
    willow.add(wSnow);
    snowMeshes.push(wSnow);

    // Gracefully arching tapered weeping willow boughs hanging from each foliage cluster
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2 + idx * 0.7;
      const ox = cx + Math.cos(ang) * r * 0.68;
      const oz = cz + Math.sin(ang) * r * 0.68;
      const drop = 1.15 + ((idx * 3 + k) % 4) * 0.28;
      const swayX = Math.cos(ang) * 0.24;
      const swayZ = Math.sin(ang) * 0.24;
      const frondCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ox, cy + 0.05, oz),
        new THREE.Vector3(ox + swayX, cy - drop * 0.45, oz + swayZ),
        new THREE.Vector3(ox + swayX * 0.7, cy - drop, oz + swayZ * 0.7),
      ]);
      const frond = new THREE.Mesh(
        new THREE.TubeGeometry(frondCurve, 7, 0.024, 4, false),
        k % 2 === 0 ? willowLightMat : willowMat
      );
      willow.add(frond);
    }
  }
}

/**
 * Main Builder for the 1:80 Forbidden City Corner Watchtower (故宫角楼)
 * 8 Explodable Architectural Assemblies, 75+ Distinct Parts, Nail-Free Mortise-and-Tenon Core!
 */
export function buildForbiddenCornerTower(
  textures: ProceduralTextureSet,
  moatMaterial: THREE.ShaderMaterial
): CornerTowerRig {
  const root = new THREE.Group();
  const assemblies: ExplodableAssembly[] = [];
  const layerGroups = new Map<string, THREE.Object3D>();
  const snowMeshes: THREE.Object3D[] = [];
  const swayLanterns: SwayLantern[] = [];
  const kit = createSharedGeoKit();

  // =========================================================================
  // 1. CALIBRATED MUSEUM PBR MATERIALS (STRICTLY ZERO WHITEOUT / ZERO TRANSMISSION)
  // =========================================================================
  const walnutMat = new THREE.MeshStandardMaterial({
    map: textures.walnutWoodMap,
    color: '#4c3426',
    roughness: 0.62,
    metalness: 0.06,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c9a458',
    roughness: 0.30,
    metalness: 0.86,
  });

  const stoneFootMat = new THREE.MeshStandardMaterial({
    map: textures.stoneFootMap,
    color: '#888c92',
    roughness: 0.84,
    metalness: 0.04,
  });

  const crimsonWallMat = new THREE.MeshStandardMaterial({
    map: textures.crimsonWallMap,
    bumpMap: textures.crimsonWallBump,
    bumpScale: 0.04,
    color: '#b03a2d',
    roughness: 0.78,
    metalness: 0.02,
  });

  // Strictly capped alabaster white marble — never triggers bloom whiteout!
  const marbleMat = new THREE.MeshStandardMaterial({
    map: textures.marbleMap,
    bumpMap: textures.marbleBump,
    bumpScale: 0.025,
    color: '#dbd3c7',
    roughness: 0.72,
    metalness: 0.02,
    envMapIntensity: 0.36,
  });

  const palaceFloorMat = new THREE.MeshStandardMaterial({
    color: '#4f4e52',
    roughness: 0.68,
    metalness: 0.08,
  });

  const vermilionLacquerMat = new THREE.MeshStandardMaterial({
    color: '#8e2118',
    roughness: 0.34,
    metalness: 0.08,
    envMapIntensity: 0.65,
  });

  const hexiBeamMat = new THREE.MeshStandardMaterial({
    map: textures.hexiMap,
    color: '#d8dcd8',
    roughness: 0.56,
    metalness: 0.14,
  });

  const nanmuWoodMat = new THREE.MeshStandardMaterial({
    map: textures.nanmuWoodMap,
    color: '#d6a25c',
    roughness: 0.58,
    metalness: 0.04,
  });

  const mortiseDarkMat = new THREE.MeshStandardMaterial({
    color: '#4e2f16',
    roughness: 0.82,
  });

  const goldenTileMat = new THREE.MeshStandardMaterial({
    map: textures.goldenTileMap,
    bumpMap: textures.goldenTileBump,
    bumpScale: 0.035,
    color: '#e5ac34',
    roughness: 0.28,
    metalness: 0.24,
    envMapIntensity: 0.95,
    side: THREE.DoubleSide,
  });

  const goldRidgeMat = new THREE.MeshStandardMaterial({
    color: '#e8b33d',
    roughness: 0.24,
    metalness: 0.38,
    envMapIntensity: 1.05,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#e6b244',
    roughness: 0.28,
    metalness: 0.68,
    envMapIntensity: 0.78,
  });

  const tealPaintMat = new THREE.MeshStandardMaterial({
    color: '#1f5e4d',
    roughness: 0.55,
    metalness: 0.08,
  });

  const lapisPaintMat = new THREE.MeshStandardMaterial({
    color: '#1b436e',
    roughness: 0.54,
    metalness: 0.08,
  });

  const gableCarvingMat = new THREE.MeshStandardMaterial({
    map: textures.gableCarvingMap,
    color: '#cdd8d4',
    roughness: 0.62,
    metalness: 0.12,
  });

  const latticeMat = new THREE.MeshStandardMaterial({
    map: textures.latticeMap,
    emissiveMap: textures.latticeEmissive,
    emissive: new THREE.Color('#ffaa42'),
    emissiveIntensity: 0.85,
    roughness: 0.58,
  });

  // Calibrated lantern silk glow — triggers gentle selective bloom (> 0.94) ONLY on the lanterns!
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffbe5c',
    emissive: new THREE.Color('#ff9a2e'),
    emissiveIntensity: 1.45,
    roughness: 0.45,
  });

  // Soft matte winter snow — strictly kept below whiteout luminance!
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#c4d0e0',
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.24,
  });

  const roofPopMats: RoofPopulatorMats = {
    goldenTileMat,
    goldRidgeMat,
    goldTrimMat,
    vermilionMat: vermilionLacquerMat,
    tealPaintMat,
    gableCarvingMat,
    snowMat,
  };

  let assemblyCount = 0;

  const registerLayer = (
    id: string,
    tier: number,
    explodeDelta: THREE.Vector3
  ): THREE.Group => {
    const g = new THREE.Group();
    g.name = id;
    root.add(g);
    assemblies.push({
      id,
      group: g,
      basePosition: g.position.clone(),
      explodeDelta,
      tier,
    });
    layerGroups.set(id, g);
    return g;
  };

  // =========================================================================
  // LAYER 0: MUSEUM PLINTH + IMPERIAL MOAT (筒子河) + CRIMSON RAMPART + WHITE-MARBLE SUMERU PEDESTAL
  // =========================================================================
  const layer0 = registerLayer('layer-pedestal', 0, new THREE.Vector3(0, 0, 0));

  // Museum Plinth centered at (1.4, 0, 1.4), spanning [-9.0, +11.8]
  const plinthCX = 1.4;
  const plinthCZ = 1.4;
  const plinthSize = 20.8;

  const walnutBase = new THREE.Mesh(
    new THREE.BoxGeometry(plinthSize, 0.58, plinthSize),
    walnutMat
  );
  walnutBase.position.set(plinthCX, -1.68, plinthCZ);
  walnutBase.receiveShadow = true;
  layer0.add(walnutBase);
  assemblyCount++;

  // Recessed walnut perimeter lip framing the moat & diorama box
  const lipH = 0.72;
  const lipT = 0.42;
  const lipSpecs: [number, number, number, number][] = [
    [plinthCX, plinthCZ + plinthSize * 0.5 - lipT * 0.5, plinthSize, lipT],
    [plinthCX, plinthCZ - plinthSize * 0.5 + lipT * 0.5, plinthSize, lipT],
    [plinthCX + plinthSize * 0.5 - lipT * 0.5, plinthCZ, lipT, plinthSize - lipT * 2],
    [plinthCX - plinthSize * 0.5 + lipT * 0.5, plinthCZ, lipT, plinthSize - lipT * 2],
  ];
  for (const [lx, lz, lw, ld] of lipSpecs) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(lw, lipH, ld), walnutMat);
    lip.position.set(lx, -1.04, lz);
    lip.receiveShadow = true;
    layer0.add(lip);
  }
  assemblyCount += 4;

  // Brushed brass museum plinth collar & open perimeter top rim (NEVER covering the moat!)
  const brassCollar = new THREE.Mesh(
    new THREE.BoxGeometry(plinthSize + 0.08, 0.08, plinthSize + 0.08),
    brassMat
  );
  brassCollar.position.set(plinthCX, -1.42, plinthCZ);
  layer0.add(brassCollar);

  // Open 4-side brushed brass rim strips crowning the walnut moat border only
  const trimSpecs: [number, number, number, number][] = [
    [plinthCX, plinthCZ + plinthSize * 0.5 - 0.19, plinthSize + 0.04, 0.40],
    [plinthCX, plinthCZ - plinthSize * 0.5 + 0.19, plinthSize + 0.04, 0.40],
    [plinthCX + plinthSize * 0.5 - 0.19, plinthCZ, 0.40, plinthSize - 0.76],
    [plinthCX - plinthSize * 0.5 + 0.19, plinthCZ, 0.40, plinthSize - 0.76],
  ];
  for (const [tx, tz, tw, td] of trimSpecs) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.045, td), brassMat);
    rim.position.set(tx, -0.66, tz);
    layer0.add(rim);
  }
  assemblyCount += 5;

  // Engraved Museum Brass Nameplates on front +Z and +X plinth faces
  const nameplateMat = new THREE.MeshStandardMaterial({
    map: textures.nameplateMap,
    roughness: 0.34,
    metalness: 0.78,
  });
  const plaqueZ = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.66), nameplateMat);
  plaqueZ.position.set(plinthCX, -1.46, plinthCZ + plinthSize * 0.5 + 0.06);
  layer0.add(plaqueZ);

  const plaqueX = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.66), nameplateMat);
  plaqueX.position.set(plinthCX + plinthSize * 0.5 + 0.06, -1.46, plinthCZ);
  plaqueX.rotation.y = Math.PI * 0.5;
  layer0.add(plaqueX);
  assemblyCount += 2;

  // Moat riverbed + custom GLSL Imperial Moat (筒子河) water sheet
  const moatBed = new THREE.Mesh(
    new THREE.PlaneGeometry(plinthSize - 0.7, plinthSize - 0.7),
    new THREE.MeshStandardMaterial({ color: '#08111a', roughness: 0.95 })
  );
  moatBed.rotation.x = -Math.PI * 0.5;
  moatBed.position.set(plinthCX, -1.36, plinthCZ);
  layer0.add(moatBed);

  const moatWater = new THREE.Mesh(
    new THREE.PlaneGeometry(plinthSize - 0.82, plinthSize - 0.82, 1, 1),
    moatMaterial
  );
  moatWater.rotation.x = -Math.PI * 0.5;
  moatWater.position.set(plinthCX, -0.96, plinthCZ);
  layer0.add(moatWater);
  assemblyCount += 2;

  // Outer carved granite moat embankment terraces along far +X and +Z corners (holding trees & stone lamps)
  const bankStripX = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.72, 8.6), stoneFootMat);
  bankStripX.position.set(10.55, -1.04, -4.4);
  bankStripX.receiveShadow = true;
  layer0.add(bankStripX);

  const bankStripZ = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.72, 1.65), stoneFootMat);
  bankStripZ.position.set(-4.4, -1.04, 10.55);
  bankStripZ.receiveShadow = true;
  layer0.add(bankStripZ);

  // Subtle carved marble curbing & thin frost edge along embankment (never blocky white rectangles!)
  const bankCurbX = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 8.6), marbleMat);
  bankCurbX.position.set(9.75, -0.66, -4.4);
  layer0.add(bankCurbX);

  const bankCurbZ = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 0.18), marbleMat);
  bankCurbZ.position.set(-4.4, -0.66, 9.75);
  layer0.add(bankCurbZ);

  const bankSnowX = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 8.4), snowMat);
  bankSnowX.position.set(9.75, -0.57, -4.4);
  layer0.add(bankSnowX);
  snowMeshes.push(bankSnowX);

  const bankSnowZ = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.04, 0.14), snowMat);
  bankSnowZ.position.set(-4.4, -0.57, 9.75);
  layer0.add(bankSnowZ);
  snowMeshes.push(bankSnowZ);

  // Two warm glowing riverside Chinese stone lanterns (石灯笼) framing the moat banks!
  for (const [slx, slz] of [[9.95, -0.85], [-0.85, 9.95]] as [number, number][]) {
    const sl = new THREE.Group();
    sl.position.set(slx, -0.68, slz);
    sl.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.65, 6), stoneFootMat));
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 6), lanternGlowMat);
    head.position.y = 0.44;
    sl.add(head);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 6), stoneFootMat);
    roof.position.y = 0.64;
    sl.add(roof);
    const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.08, 6), snowMat);
    roofSnow.position.y = 0.72;
    sl.add(roofSnow);
    snowMeshes.push(roofSnow);
    layer0.add(sl);
  }

  // Sculptural riverside palace pine & weeping willow framing the far corners
  buildBankTrees(layer0, snowMeshes, snowMat);
  assemblyCount += 4;

  // Granite water-cut stone footing (石基) emerging out of the moat
  const stoneFooting = new THREE.Mesh(new THREE.BoxGeometry(9.75, 0.88, 9.75), stoneFootMat);
  stoneFooting.position.set(0, -1.02, 0);
  stoneFooting.receiveShadow = true;
  stoneFooting.castShadow = true;
  layer0.add(stoneFooting);

  // Battered (trapezoidal tapered 收分) Crimson City Wall Corner Bastion (朱红城台)
  const bastionGeo = new THREE.CylinderGeometry(6.32, 6.72, 2.32, 4);
  bastionGeo.rotateY(Math.PI * 0.25);
  const bastionMesh = new THREE.Mesh(bastionGeo, crimsonWallMat);
  bastionMesh.position.set(0, 0.56, 0);
  bastionMesh.castShadow = true;
  bastionMesh.receiveShadow = true;
  layer0.add(bastionMesh);

  // Stone cornice coping crowning the bastion
  const bastionCoping = new THREE.Mesh(new THREE.BoxGeometry(9.04, 0.16, 9.04), stoneFootMat);
  bastionCoping.position.set(0, 1.78, 0);
  bastionCoping.receiveShadow = true;
  layer0.add(bastionCoping);
  assemblyCount += 3;

  // Two receding Forbidden City Wall wings (-X and -Z) with authentic battlements (垛口)
  const buildCityWallWing = (isXWing: boolean) => {
    const wg = new THREE.Group();
    layer0.add(wg);

    const wallLen = 4.35;
    const wallThick = 4.65;
    const wallFoot = new THREE.Mesh(
      new THREE.BoxGeometry(isXWing ? wallLen : wallThick + 0.3, 0.88, isXWing ? wallThick + 0.3 : wallLen),
      stoneFootMat
    );
    wallFoot.position.set(isXWing ? -6.55 : -1.1, -1.02, isXWing ? -1.1 : -6.55);
    wg.add(wallFoot);

    const wallBody = new THREE.Mesh(
      new THREE.BoxGeometry(isXWing ? wallLen : wallThick, 2.18, isXWing ? wallThick : wallLen),
      crimsonWallMat
    );
    wallBody.position.set(isXWing ? -6.55 : -1.1, 0.50, isXWing ? -1.1 : -6.55);
    wallBody.castShadow = true;
    wallBody.receiveShadow = true;
    wg.add(wallBody);

    // Top rampart walkway stone
    const walkCap = new THREE.Mesh(
      new THREE.BoxGeometry(isXWing ? wallLen : wallThick + 0.12, 0.14, isXWing ? wallThick + 0.12 : wallLen),
      stoneFootMat
    );
    walkCap.position.set(isXWing ? -6.55 : -1.1, 1.66, isXWing ? -1.1 : -6.55);
    wg.add(walkCap);

    // Crenelated battlements (垛口 / 雉堞) facing the moat side (+Z on -X wing, +X on -Z wing)
    for (let i = 0; i < 4; i++) {
      const along = -5.05 - i * 1.04;
      const merlon = new THREE.Mesh(
        new THREE.BoxGeometry(isXWing ? 0.68 : 0.32, 0.56, isXWing ? 0.32 : 0.68),
        crimsonWallMat
      );
      merlon.position.set(isXWing ? along : 1.05, 2.0, isXWing ? 1.05 : along);
      merlon.castShadow = true;
      wg.add(merlon);

      const mCap = new THREE.Mesh(
        new THREE.BoxGeometry(isXWing ? 0.74 : 0.38, 0.08, isXWing ? 0.38 : 0.74),
        marbleMat
      );
      mCap.position.set(isXWing ? along : 1.05, 2.31, isXWing ? 1.05 : along);
      wg.add(mCap);

      const mSnow = new THREE.Mesh(
        new THREE.BoxGeometry(isXWing ? 0.68 : 0.32, 0.055, isXWing ? 0.32 : 0.68),
        snowMat
      );
      mSnow.position.set(isXWing ? along : 1.05, 2.37, isXWing ? 1.05 : along);
      wg.add(mSnow);
      snowMeshes.push(mSnow);
    }
  };
  buildCityWallWing(true);
  buildCityWallWing(false);
  assemblyCount += 4;

  // White-Marble Sumeru Pedestal (汉白玉须弥座) — authentic 5-molding carved profile!
  const sumeruTiers: [number, number, number][] = [
    [8.42, 0.16, 1.94], // 圭脚 / 下枋
    [8.12, 0.10, 2.07], // 下枭
    [7.78, 0.22, 2.23], // 束腰 (deep carved waist recess)
    [8.14, 0.10, 2.39], // 上枭
    [8.48, 0.12, 2.50], // 上枋 (terrace lip)
  ];
  for (const [w, h, y] of sumeruTiers) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), marbleMat);
    slab.position.set(0, y, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    layer0.add(slab);
  }
  assemblyCount += 5;

  // Palace paving stone courtyard floor (金砖墁地) atop the terrace
  const deckFloor = new THREE.Mesh(new THREE.BoxGeometry(7.92, 0.04, 7.92), palaceFloorMat);
  deckFloor.position.set(0, 2.57, 0);
  deckFloor.receiveShadow = true;
  layer0.add(deckFloor);

  // Thin snow carpet rim on the exposed outer marble terrace apron
  const terraceSnowRim = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.03, 8.1), snowMat);
  terraceSnowRim.position.set(0, 2.565, 0);
  terraceSnowRim.receiveShadow = true;
  layer0.add(terraceSnowRim);
  snowMeshes.push(terraceSnowRim);

  // Carved White-Marble Balustrade (汉白玉栏杆) + 28 Lotus-Bud Posts (望柱) + 28 Dragon-Head Waterspouts (螭首)
  const balRad = 4.06;
  const postsPerSide = 7; // 4 corners + 6 intermediates per side = 28 posts!
  const postBatch = new InstanceBatch(new THREE.BoxGeometry(0.16, 0.64, 0.16), marbleMat);
  const lotusBatch = new InstanceBatch(new THREE.OctahedronGeometry(0.115, 1), marbleMat);
  const chishouBatch = new InstanceBatch(new THREE.BoxGeometry(0.13, 0.11, 0.46), marbleMat);
  const railSnowBatch = new InstanceBatch(new THREE.BoxGeometry(1.16, 0.048, 0.14), snowMat, false, false, true);

  const tmpM = new THREE.Matrix4();
  const postCoords: { x: number; z: number; nx: number; nz: number }[] = [];

  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < postsPerSide; i++) {
      const t = -balRad + (2 * balRad * i) / postsPerSide;
      let x = 0;
      let z = 0;
      let nx = 0;
      let nz = 0;
      if (side === 0) {
        x = t;
        z = balRad;
        nz = 1;
      } else if (side === 1) {
        x = balRad;
        z = -t;
        nx = 1;
      } else if (side === 2) {
        x = -t;
        z = -balRad;
        nz = -1;
      } else {
        x = -balRad;
        z = t;
        nx = -1;
      }
      postCoords.push({ x, z, nx, nz });
    }
  }

  for (const p of postCoords) {
    tmpM.makeTranslation(p.x, 2.88, p.z);
    postBatch.push(tmpM);

    // Sculpted lotus-bud finial (莲花望柱头)
    tmpM.makeTranslation(p.x, 3.28, p.z).multiply(new THREE.Matrix4().makeScale(0.95, 1.3, 0.95));
    lotusBatch.push(tmpM);

    // Projecting carved Dragon-Head Waterspout (螭首) jutting out from Sumeru cornice!
    const angle = Math.atan2(p.nx, p.nz);
    tmpM
      .makeTranslation(p.x + p.nx * 0.28, 2.48, p.z + p.nz * 0.28)
      .multiply(new THREE.Matrix4().makeRotationY(angle));
    chishouBatch.push(tmpM);
  }
  postBatch.build(layer0);
  lotusBatch.build(layer0);
  chishouBatch.build(layer0);

  // Carved marble balustrade panels (栏板) & top handrails (寻杖) along all 4 sides
  for (let side = 0; side < 4; side++) {
    const isZ = side === 0 || side === 2;
    const sign = side === 0 || side === 1 ? 1 : -1;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(isZ ? balRad * 2 : 0.085, 0.36, isZ ? 0.085 : balRad * 2),
      marbleMat
    );
    panel.position.set(isZ ? 0 : sign * balRad, 2.78, isZ ? sign * balRad : 0);
    panel.castShadow = true;
    panel.receiveShadow = true;
    layer0.add(panel);

    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(isZ ? balRad * 2 + 0.14 : 0.16, 0.075, isZ ? 0.16 : balRad * 2 + 0.14),
      marbleMat
    );
    rail.position.set(isZ ? 0 : sign * balRad, 3.04, isZ ? sign * balRad : 0);
    rail.castShadow = true;
    layer0.add(rail);

    // Snow ribbons resting delicately on the marble handrails
    for (let s = 0; s < postsPerSide; s++) {
      const mid = -balRad + (2 * balRad * (s + 0.5)) / postsPerSide;
      tmpM
        .makeTranslation(isZ ? mid : sign * balRad, 3.10, isZ ? sign * balRad : mid)
        .multiply(new THREE.Matrix4().makeRotationY(isZ ? 0 : Math.PI * 0.5));
      railSnowBatch.push(tmpM);
    }
  }
  const railSnowMesh = railSnowBatch.build(layer0);
  if (railSnowMesh) snowMeshes.push(railSnowMesh);
  assemblyCount += 6;

  // =========================================================================
  // EXACT 18 COLUMN COORDINATES (九梁十八柱)
  // 4 Inner King Columns (金柱) + 2 Central Spine Columns (中柱)
  // + 4 Re-entrant Corner Columns (角柱) + 8 Wing Front Columns (抱厦檐柱) = 18!
  // =========================================================================
  interface ColumnSpec {
    x: number;
    z: number;
    tall: boolean; // inner king columns rise through the 2nd floor!
  }
  const columnSpecs: ColumnSpec[] = [
    // 4 Inner Core King Columns (金柱)
    { x: -1.05, z: -1.05, tall: true },
    { x: 1.05, z: -1.05, tall: true },
    { x: -1.05, z: 1.05, tall: true },
    { x: 1.05, z: 1.05, tall: true },
    // 2 Central Hall Core Columns (中心金柱) supporting the cross-ridge main beam
    { x: -0.56, z: 0, tall: true },
    { x: 0.56, z: 0, tall: true },
    // 4 Re-entrant Outer Corner Columns (重檐角柱)
    { x: -2.05, z: -2.05, tall: false },
    { x: 2.05, z: -2.05, tall: false },
    { x: -2.05, z: 2.05, tall: false },
    { x: 2.05, z: 2.05, tall: false },
    // 8 Cruciform Projecting Wing Columns (四面抱厦檐柱)
    { x: 2.92, z: -1.05, tall: false },
    { x: 2.92, z: 1.05, tall: false },
    { x: -2.92, z: -1.05, tall: false },
    { x: -2.92, z: 1.05, tall: false },
    { x: -1.05, z: 2.92, tall: false },
    { x: 1.05, z: 2.92, tall: false },
    { x: -1.05, z: -2.92, tall: false },
    { x: 1.05, z: -2.92, tall: false },
  ];

  // 18 Carved Drum Stone Column Bases (鼓镜柱础) anchored on Layer 0 marble deck
  const baseGeo = new THREE.CylinderGeometry(0.175, 0.215, 0.14, 14);
  const mortiseSocketGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.04, 8);
  for (const col of columnSpecs) {
    const base = new THREE.Mesh(baseGeo, marbleMat);
    base.position.set(col.x, 2.63, col.z);
    base.receiveShadow = true;
    layer0.add(base);

    // Visible recessed mortise socket (卯眼) at center of each stone base!
    const socket = new THREE.Mesh(mortiseSocketGeo, mortiseDarkMat);
    socket.position.set(col.x, 2.69, col.z);
    layer0.add(socket);
  }
  assemblyCount += 2;

  // =========================================================================
  // LAYER 1: 18 VERMILION LACQUER COLUMNS + 和玺彩画 ARCHITRAVES + CARVED LATTICE DOORS
  // =========================================================================
  const layer1 = registerLayer('layer-columns', 1, new THREE.Vector3(0, 1.35, 0));

  for (const col of columnSpecs) {
    const colH = col.tall ? 4.78 : 2.38;
    const rad = col.tall ? 0.135 : 0.12;
    const colMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 0.93, rad, colH, 14),
      vermilionLacquerMat
    );
    colMesh.position.set(col.x, 2.70 + colH * 0.5, col.z);
    colMesh.castShadow = true;
    colMesh.receiveShadow = true;
    layer1.add(colMesh);

    // Gilded brass column collar ring near base
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(rad * 1.06, rad * 1.06, 0.055, 14),
      goldTrimMat
    );
    collar.position.set(col.x, 2.76, col.z);
    layer1.add(collar);

    // Exposed Lower Foot Tenon (管脚榫) — revealed cleanly when columns lift off stone bases!
    const botTenon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.052, 0.18, 8),
      nanmuWoodMat
    );
    botTenon.position.set(col.x, 2.61, col.z);
    layer1.add(botTenon);

    // Exposed Upper Crown Tenon (馒头榫) — revealed cleanly when Dougong/Beams lift off!
    const topTenon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.062, 0.22, 8),
      nanmuWoodMat
    );
    topTenon.position.set(col.x, 2.70 + colH + 0.10, col.z);
    layer1.add(topTenon);
  }
  assemblyCount += 18;

  // Painted Architraves (大额枋 / 平板枋) with Imperial 和玺彩画 around entire cruciform perimeter
  const addHexiBeam = (
    parent: THREE.Object3D,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    y: number,
    height = 0.28,
    thick = 0.16
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(len, height, thick), hexiBeamMat);
    beam.position.set((x1 + x2) * 0.5, y, (z1 + z2) * 0.5);
    beam.rotation.y = -Math.atan2(dz, dx);
    beam.castShadow = true;
    beam.receiveShadow = true;
    parent.add(beam);

    // Crimson 平板枋 cap molding strip atop architrave
    const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.07, thick + 0.05), vermilionLacquerMat);
    cap.position.set((x1 + x2) * 0.5, y + height * 0.5 + 0.035, (z1 + z2) * 0.5);
    cap.rotation.y = -Math.atan2(dz, dx);
    parent.add(cap);

    // Visible wood tenon tongues (燕尾榫) at both beam junctions
    for (const endT of [0.02, 0.98]) {
      const tx = THREE.MathUtils.lerp(x1, x2, endT);
      const tz = THREE.MathUtils.lerp(z1, z2, endT);
      const tenon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, thick * 1.3), nanmuWoodMat);
      tenon.position.set(tx, y, tz);
      tenon.rotation.y = -Math.atan2(dz, dx);
      parent.add(tenon);
    }
  };

  // Perimeter cruciform beam path connecting the 12 outer veranda columns
  const outerRing: [number, number][] = [
    [-1.05, 2.92], [1.05, 2.92],
    [1.05, 2.05], [2.05, 2.05], [2.05, 1.05],
    [2.92, 1.05], [2.92, -1.05],
    [2.05, -1.05], [2.05, -2.05], [1.05, -2.05],
    [1.05, -2.92], [-1.05, -2.92],
    [-1.05, -2.05], [-2.05, -2.05], [-2.05, -1.05],
    [-2.92, -1.05], [-2.92, 1.05],
    [-2.05, 1.05], [-2.05, 2.05], [-1.05, 2.05],
  ];
  for (let i = 0; i < outerRing.length; i++) {
    const a = outerRing[i];
    const b = outerRing[(i + 1) % outerRing.length];
    addHexiBeam(layer1, a[0], a[1], b[0], b[1], 4.86);
  }
  assemblyCount += 8;

  // Inner core crimson-gold palace hall enclosure + warm glowing recessed lattice windows
  const innerWallCore = new THREE.Mesh(
    new THREE.BoxGeometry(3.75, 2.08, 3.75),
    new THREE.MeshStandardMaterial({ color: '#421510', roughness: 0.78 })
  );
  innerWallCore.position.set(0, 3.74, 0);
  layer1.add(innerWallCore);

  // Corner re-entrant crimson-plaster palace walls with inset glowing lattice windows
  const reentrantWalls: [number, number, number, number][] = [
    [1.96, 1.52, 0.14, 1.05],
    [1.52, 1.96, 1.05, 0.14],
    [-1.96, 1.52, 0.14, 1.05],
    [-1.52, 1.96, 1.05, 0.14],
    [1.96, -1.52, 0.14, 1.05],
    [1.52, -1.96, 1.05, 0.14],
    [-1.96, -1.52, 0.14, 1.05],
    [-1.52, -1.96, 1.05, 0.14],
  ];
  for (const [wx, wz, ww, wd] of reentrantWalls) {
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(ww, 2.04, wd), crimsonWallMat);
    wMesh.position.set(wx, 3.72, wz);
    wMesh.castShadow = true;
    layer1.add(wMesh);

    const win = new THREE.Mesh(
      new THREE.BoxGeometry(ww > wd ? ww * 0.68 : ww + 0.04, 1.15, wd > ww ? wd * 0.68 : wd + 0.04),
      latticeMat
    );
    win.position.set(wx, 3.85, wz);
    layer1.add(win);
  }

  // 4 Radially Explodable Carved Lattice Door Facades (菱花隔扇门) on the 4 projecting wings!
  const radialScreens: { id: string; dir: THREE.Vector3; pos: THREE.Vector3; rotY: number }[] = [
    { id: 'screen-pz', dir: new THREE.Vector3(0, 0, 1.25), pos: new THREE.Vector3(0, 3.72, 2.86), rotY: 0 },
    { id: 'screen-nz', dir: new THREE.Vector3(0, 0, -1.25), pos: new THREE.Vector3(0, 3.72, -2.86), rotY: Math.PI },
    { id: 'screen-px', dir: new THREE.Vector3(1.25, 0, 0), pos: new THREE.Vector3(2.86, 3.72, 0), rotY: Math.PI * 0.5 },
    { id: 'screen-nx', dir: new THREE.Vector3(-1.25, 0, 0), pos: new THREE.Vector3(-2.86, 3.72, 0), rotY: -Math.PI * 0.5 },
  ];
  for (const sc of radialScreens) {
    const sg = registerLayer(sc.id, 1, new THREE.Vector3(sc.dir.x, 1.35, sc.dir.z));
    const doorHolder = new THREE.Group();
    doorHolder.position.copy(sc.pos);
    doorHolder.rotation.y = sc.rotY;
    sg.add(doorHolder);

    // Carved wooden threshold sill & header frame
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.14, 0.18), vermilionLacquerMat);
    sill.position.y = -0.96;
    doorHolder.add(sill);

    // Main 4-leaf 三交六椀菱花隔扇门
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.94, 1.94, 0.09), latticeMat);
    panel.castShadow = true;
    doorHolder.add(panel);

    // Flanking vermilion wing cheek walls
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.02, 0.85), crimsonWallMat);
      cheek.position.set(side * 1.02, 0, -0.44);
      doorHolder.add(cheek);
    }
  }
  assemblyCount += 6;

  // =========================================================================
  // LAYER 2: LOWER-EAVE MULTI-TIERED DOUGONG RING (重昂斗拱) + HANGING PALACE LANTERNS (六角宫灯)
  // =========================================================================
  const layer2 = registerLayer('layer-dougong', 2, new THREE.Vector3(0, 2.65, 0));

  const createDougongBatches = (): DougongBatches => ({
    capBlocks: new InstanceBatch(kit.dgCapBlock, vermilionLacquerMat),
    crossArms: new InstanceBatch(kit.dgCrossArm, tealPaintMat),
    qiaoArms: new InstanceBatch(kit.dgQiaoArm, lapisPaintMat),
    angBeaks: new InstanceBatch(kit.dgAngBeak, goldTrimMat),
    smallBlocks: new InstanceBatch(kit.dgSmallBlock, vermilionLacquerMat),
    quetis: new InstanceBatch(kit.dgQueti, goldTrimMat),
  });

  const dgLower = createDougongBatches();

  // Populate orthogonal Dougong along all 4 projecting wing faces & returns + 45° Corner Dougong (角科)!
  const wingDirs: { rotY: number }[] = [
    { rotY: 0 },
    { rotY: Math.PI * 0.5 },
    { rotY: Math.PI },
    { rotY: -Math.PI * 0.5 },
  ];
  const rotPt = (x: number, z: number, rotY: number): [number, number] => {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    return [x * c + z * s, -x * s + z * c];
  };

  for (const w of wingDirs) {
    // 3 bracket sets across wing front face (柱头科 + 平身科 + 柱头科)
    for (const lx of [-0.95, -0.32, 0.32, 0.95]) {
      const [wx, wz] = rotPt(lx, 2.94, w.rotY);
      pushDougongCluster(dgLower, wx, 5.04, wz, w.rotY, 0.92, Math.abs(lx) > 0.8);
    }
    // Side returns of each wing
    for (const side of [-1, 1]) {
      const [wx, wz] = rotPt(side * 1.06, 2.48, w.rotY);
      pushDougongCluster(dgLower, wx, 5.04, wz, w.rotY + side * Math.PI * 0.5, 0.88, false);
    }
    // 45° Diagonal Corner Dougong (角科) at wing outer corners & re-entrant outer corners
    const [cx1, cz1] = rotPt(1.06, 2.94, w.rotY);
    pushDougongCluster(dgLower, cx1, 5.04, cz1, w.rotY + Math.PI * 0.25, 0.98, false);
    const [cx2, cz2] = rotPt(-1.06, 2.94, w.rotY);
    pushDougongCluster(dgLower, cx2, 5.04, cz2, w.rotY - Math.PI * 0.25, 0.98, false);
    const [crx, crz] = rotPt(2.06, 2.06, w.rotY);
    pushDougongCluster(dgLower, crx, 5.04, crz, w.rotY + Math.PI * 0.25, 0.98, true);
  }

  dgLower.capBlocks.build(layer2);
  dgLower.crossArms.build(layer2);
  dgLower.qiaoArms.build(layer2);
  dgLower.angBeaks.build(layer2);
  dgLower.smallBlocks.build(layer2);
  dgLower.quetis.build(layer2);
  assemblyCount += 8;

  // 8 Hanging Carved Hexagonal Palace Lanterns beneath the upturned lower veranda corners
  const lanternMats = { vermilion: vermilionLacquerMat, gold: goldTrimMat, glow: lanternGlowMat };
  const lowerLanternPos: [number, number, number][] = [
    [3.88, 5.56, 1.88],
    [3.88, 5.56, -1.88],
    [-3.88, 5.56, 1.88],
    [-3.88, 5.56, -1.88],
    [1.88, 5.56, 3.88],
    [-1.88, 5.56, 3.88],
    [1.88, 5.56, -3.88],
    [-1.88, 5.56, -3.88],
  ];
  lowerLanternPos.forEach(([lx, ly, lz], idx) => {
    buildPalaceLantern(layer2, new THREE.Vector3(lx, ly, lz), swayLanterns, idx * 0.85, lanternMats);
  });
  assemblyCount += 8;

  // =========================================================================
  // LAYER 3: LOWER CRUCIFORM VERANDA EAVE ROOF (下层重檐 + 3D琉璃金瓦 + 檐椽飞椽 + 走兽)
  // =========================================================================
  const layer3 = registerLayer('layer-lower-roof', 3, new THREE.Vector3(0, 4.10, 0));

  const createRoofBatches = () => ({
    tiles: new InstanceBatch(kit.tileTube, goldenTileMat, true, true, true),
    wadang: new InstanceBatch(kit.wadangDisc, goldTrimMat, false, false, true),
    dishui: new InstanceBatch(kit.dishuiDrop, goldRidgeMat, false, false, false),
    roundRafters: new InstanceBatch(kit.roundRafter, vermilionLacquerMat, false, false, true),
    flyingRafters: new InstanceBatch(kit.flyingRafter, tealPaintMat, false, false, true),
    beasts: new InstanceBatch(kit.beastBody, goldTrimMat, false, true, false),
  });

  const lowerRoofBatches = createRoofBatches();

  // Build Lower Cruciform Roof as 3 seamlessly intersecting hip skirts:
  // A) X-Axis Projecting Wing Skirt (eaves reach x = ±4.15, z = ±2.06)
  // B) Z-Axis Projecting Wing Skirt (eaves reach z = ±4.15, x = ±2.06)
  // C) Central Diagonal Corner Skirt (eaves reach ±3.25 × ±3.25)
  const addFourSidedHipSkirt = (
    targetLayer: THREE.Object3D,
    batches: ReturnType<typeof createRoofBatches>,
    halfRidgeX: number,
    halfRidgeZ: number,
    halfEaveX: number,
    halfEaveZ: number,
    ridgeY: number,
    eaveY: number,
    cornerLift: number,
    cornerFlare: number,
    beastCount: number,
    tileSpacing = 0.22
  ) => {
    const depthZ = halfEaveZ - halfRidgeZ;
    const depthX = halfEaveX - halfRidgeX;

    // +Z and -Z slopes
    for (const sign of [1, -1]) {
      const slope: SlopeParams = {
        ridgeHalfLen: halfRidgeX,
        eaveHalfLen: halfEaveX,
        depth: depthZ,
        ridgeY,
        eaveY,
        cornerLift,
        cornerFlare,
      };
      addTiledSlopeToLayer(
        targetLayer,
        slope,
        sign === 1 ? 0 : Math.PI,
        new THREE.Vector3(0, 0, sign * halfRidgeZ),
        kit,
        roofPopMats,
        batches,
        snowMeshes,
        {
          tileRibSpacing: tileSpacing,
          addLeftHipRidge: true,
          addRightHipRidge: true,
          beastCount,
        }
      );
    }

    // +X and -X slopes
    for (const sign of [1, -1]) {
      const slope: SlopeParams = {
        ridgeHalfLen: halfRidgeZ,
        eaveHalfLen: halfEaveZ,
        depth: depthX,
        ridgeY,
        eaveY,
        cornerLift,
        cornerFlare,
      };
      addTiledSlopeToLayer(
        targetLayer,
        slope,
        sign === 1 ? Math.PI * 0.5 : -Math.PI * 0.5,
        new THREE.Vector3(sign * halfRidgeX, 0, 0),
        kit,
        roofPopMats,
        batches,
        snowMeshes,
        {
          tileRibSpacing: tileSpacing,
          addLeftHipRidge: false,
          addRightHipRidge: false,
          beastCount: 0,
        }
      );
    }
  };

  // X-wing lower eave skirt
  addFourSidedHipSkirt(layer3, lowerRoofBatches, 2.35, 0.72, 4.18, 2.08, 6.62, 5.36, 0.44, 0.24, 5, 0.24);
  // Z-wing lower eave skirt (tiny +0.008 Y offset prevents coplanar z-fighting)
  addFourSidedHipSkirt(layer3, lowerRoofBatches, 0.72, 2.35, 2.08, 4.18, 6.628, 5.368, 0.44, 0.24, 5, 0.24);
  // Diagonal corner re-entrant eave skirt (+0.016 Y offset)
  addFourSidedHipSkirt(layer3, lowerRoofBatches, 1.55, 1.55, 3.22, 3.22, 6.636, 5.376, 0.42, 0.22, 5, 0.24);

  lowerRoofBatches.tiles.build(layer3);
  lowerRoofBatches.wadang.build(layer3);
  lowerRoofBatches.dishui.build(layer3);
  lowerRoofBatches.roundRafters.build(layer3);
  lowerRoofBatches.flyingRafters.build(layer3);
  lowerRoofBatches.beasts.build(layer3);
  assemblyCount += 8;

  // =========================================================================
  // LAYER 4: EXPOSED NINE-BEAM TIMBER ROOF TRUSS (九梁抬梁木构架) + UPPER GALLERY (平座槛窗)
  // Visible Mortise-and-Tenon (榫卯) Engineering Centerpiece of Explode Mode!
  // =========================================================================
  const layer4 = registerLayer('layer-truss', 4, new THREE.Vector3(0, 5.55, 0));

  // Helper to build a timber beam with exposed carved mortise pockets & protruding tenons!
  const addTimberBeam = (
    x: number,
    y: number,
    z: number,
    len: number,
    h: number,
    w: number,
    alongZ = false
  ) => {
    const bg = new THREE.Group();
    bg.position.set(x, y, z);
    if (alongZ) bg.rotation.y = Math.PI * 0.5;
    layer4.add(bg);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(len, h, w), nanmuWoodMat);
    beam.castShadow = true;
    beam.receiveShadow = true;
    bg.add(beam);

    // Protruding stepped dovetail tenon tips (燕尾榫头) on both ends!
    for (const sign of [-1, 1]) {
      const tenon = new THREE.Mesh(new THREE.BoxGeometry(0.24, h * 0.56, w * 0.62), nanmuWoodMat);
      tenon.position.set(sign * (len * 0.5 + 0.11), 0, 0);
      bg.add(tenon);

      // Contrasting dark recessed mortise shoulder line (卯口线)
      const groove = new THREE.Mesh(new THREE.BoxGeometry(0.035, h * 1.02, w * 1.03), mortiseDarkMat);
      groove.position.set(sign * (len * 0.5 - 0.02), 0, 0);
      bg.add(groove);
    }
  };

  // --- THE NINE-BEAM HIERARCHY (七架梁 · 五架梁 · 三架梁 · 瓜柱 · 檩条 · 角梁) ---
  // Tier A: Lower 7-Purlin Tie Beams (七架梁) at y = 5.62 spanning across both cross axes
  addTimberBeam(0, 5.62, -1.05, 5.2, 0.24, 0.19, false);
  addTimberBeam(0, 5.62, 1.05, 5.2, 0.24, 0.19, false);
  addTimberBeam(-1.05, 5.76, 0, 5.2, 0.24, 0.19, true);
  addTimberBeam(1.05, 5.76, 0, 5.2, 0.24, 0.19, true);

  // Carved King Posts (瓜柱) + Camel-Hump Bolsters (驼峰) standing atop the 7-purlin beams
  const kingPostCoords: [number, number][] = [
    [-1.65, -1.05], [1.65, -1.05], [-1.65, 1.05], [1.65, 1.05],
    [-1.05, -1.65], [1.05, -1.65], [-1.05, 1.65], [1.05, 1.65],
  ];
  for (const [kx, kz] of kingPostCoords) {
    const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.24), mortiseDarkMat);
    bolster.position.set(kx, 5.84, kz);
    layer4.add(bolster);

    const kPost = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.72, 10), nanmuWoodMat);
    kPost.position.set(kx, 6.22, kz);
    kPost.castShadow = true;
    layer4.add(kPost);
  }

  // Tier B: Middle 5-Purlin Tie Beams (五架梁) at y = 6.62 interlocking at 90°
  addTimberBeam(0, 6.62, -0.82, 3.85, 0.22, 0.17, false);
  addTimberBeam(0, 6.62, 0.82, 3.85, 0.22, 0.17, false);
  addTimberBeam(-0.82, 6.75, 0, 3.85, 0.22, 0.17, true);
  addTimberBeam(0.82, 6.75, 0, 3.85, 0.22, 0.17, true);

  // Mid-tier King Posts supporting the 3-Purlin Top Beams
  for (const [kx, kz] of [[-0.82, -0.82], [0.82, -0.82], [-0.82, 0.82], [0.82, 0.82]]) {
    const kPost = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.10, 0.82, 10), nanmuWoodMat);
    kPost.position.set(kx, 7.22, kz);
    layer4.add(kPost);
  }

  // Tier C: Upper 3-Purlin Beams (三架梁) at y = 7.72 + Ridge King Posts (脊瓜柱)
  addTimberBeam(0, 7.72, 0, 2.55, 0.20, 0.16, false);
  addTimberBeam(0, 7.86, 0, 2.55, 0.20, 0.16, true);

  // Longitudinal Purlins (金檩 / 脊檩) locking perpendicular to beams
  for (const offset of [-1.62, 1.62]) {
    addTimberBeam(0, 6.56, offset, 3.6, 0.14, 0.14, false);
    addTimberBeam(offset, 6.56, 0, 3.6, 0.14, 0.14, true);
  }
  for (const offset of [-0.95, 0.95]) {
    addTimberBeam(0, 7.64, offset, 2.75, 0.13, 0.13, false);
    addTimberBeam(offset, 7.64, 0, 2.75, 0.13, 0.13, true);
  }

  // 4 Radiating Diagonal Corner Hip Beams (老角梁) tucked cleanly inside upper truss cavity!
  for (let i = 0; i < 4; i++) {
    const ang = Math.PI * 0.25 + i * Math.PI * 0.5;
    const hipBeam = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 0.14), nanmuWoodMat);
    hipBeam.position.set(Math.cos(ang) * 0.96, 6.85, Math.sin(ang) * 0.96);
    hipBeam.rotation.y = -ang;
    hipBeam.rotation.z = -0.26;
    layer4.add(hipBeam);
  }

  // Upper Clerestory Gallery Enclosure (二层平座栏杆 + 槛窗 + 和玺额枋, y = 6.58..7.52)
  // Framing the middle waist cleanly between Lower Roof & Middle Cross-Gable Roof
  const upperWalls: [number, number, number, number][] = [
    [0, 1.92, 2.04, 0.12],
    [0, -1.92, 2.04, 0.12],
    [1.92, 0, 0.12, 2.04],
    [-1.92, 0, 0.12, 2.04],
  ];
  for (const [ux, uz, uw, ud] of upperWalls) {
    const winWall = new THREE.Mesh(new THREE.BoxGeometry(uw, 0.92, ud), latticeMat);
    winWall.position.set(ux, 7.02, uz);
    layer4.add(winWall);

    // Upper 和玺彩画 architrave above clerestory windows
    const arch = new THREE.Mesh(
      new THREE.BoxGeometry(uw > ud ? uw + 0.25 : 0.18, 0.22, ud > uw ? ud + 0.25 : 0.18),
      hexiBeamMat
    );
    arch.position.set(ux, 7.52, uz);
    layer4.add(arch);
  }

  // Diagonal 45° Corner Clerestory Lattice Windows & 和玺 Architraves (closes any corner gap in Detail view!)
  for (let i = 0; i < 4; i++) {
    const ang = Math.PI * 0.25 + i * Math.PI * 0.5;
    const dx = Math.cos(ang) * 1.98;
    const dz = Math.sin(ang) * 1.98;
    const diagWin = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.90, 0.12), latticeMat);
    diagWin.position.set(dx, 7.02, dz);
    diagWin.rotation.y = -ang + Math.PI * 0.5;
    layer4.add(diagWin);

    const diagArch = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 0.16), hexiBeamMat);
    diagArch.position.set(dx, 7.52, dz);
    diagArch.rotation.y = -ang + Math.PI * 0.5;
    layer4.add(diagArch);
  }

  // Upper corner gallery posts & vermilion-gold 平座 balcony skirt
  const upperCornerCoords: [number, number][] = [
    [-1.02, 1.95], [1.02, 1.95], [-1.02, -1.95], [1.02, -1.95],
    [1.95, -1.02], [1.95, 1.02], [-1.95, -1.02], [-1.95, 1.02],
  ];
  for (const [cx, cz] of upperCornerCoords) {
    const upCol = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.095, 1.05, 10), vermilionLacquerMat);
    upCol.position.set(cx, 7.05, cz);
    layer4.add(upCol);
  }
  // Recessed inner dark-crimson octagonal/square upper core closing all light leaks cleanly
  const upperCoreBox = new THREE.Mesh(
    new THREE.CylinderGeometry(2.04, 2.04, 0.94, 8),
    crimsonWallMat
  );
  upperCoreBox.rotation.y = Math.PI / 8;
  upperCoreBox.position.set(0, 7.02, 0);
  layer4.add(upperCoreBox);
  assemblyCount += 14;

  // =========================================================================
  // LAYER 5: MIDDLE-TIER CROSS-GABLE DOUGONG + SWEEPING DOUBLE-EAVE ROOF + 山花博风板
  // =========================================================================
  const layer5 = registerLayer('layer-mid-roof', 5, new THREE.Vector3(0, 7.15, 0));

  // Middle-tier Dougong bracket ring (y = 7.54)
  const dgMid = createDougongBatches();
  for (const w of wingDirs) {
    for (const lx of [-0.72, 0, 0.72]) {
      const [wx, wz] = rotPt(lx, 1.98, w.rotY);
      pushDougongCluster(dgMid, wx, 7.54, wz, w.rotY, 0.78, Math.abs(lx) > 0.5);
    }
    const [cx1, cz1] = rotPt(0.98, 1.98, w.rotY);
    pushDougongCluster(dgMid, cx1, 7.54, cz1, w.rotY + Math.PI * 0.25, 0.82, false);
    const [cx2, cz2] = rotPt(-0.98, 1.98, w.rotY);
    pushDougongCluster(dgMid, cx2, 7.54, cz2, w.rotY - Math.PI * 0.25, 0.82, false);
  }
  dgMid.capBlocks.build(layer5);
  dgMid.crossArms.build(layer5);
  dgMid.qiaoArms.build(layer5);
  dgMid.angBeaks.build(layer5);
  dgMid.smallBlocks.build(layer5);
  dgMid.quetis.build(layer5);

  // Middle-Tier Cross-Gable Roofs (中层十字歇山顶)
  const midRoofBatches = createRoofBatches();
  // X-wing middle gable-hip roof
  addFourSidedHipSkirt(layer5, midRoofBatches, 2.02, 0.54, 3.42, 1.68, 9.02, 7.78, 0.42, 0.22, 5, 0.21);
  // Z-wing middle gable-hip roof
  addFourSidedHipSkirt(layer5, midRoofBatches, 0.54, 2.02, 1.68, 3.42, 9.028, 7.788, 0.42, 0.22, 5, 0.21);
  // Diagonal corner collar roof filling inner corners seamlessly
  addFourSidedHipSkirt(layer5, midRoofBatches, 1.15, 1.15, 2.52, 2.52, 9.036, 7.796, 0.36, 0.18, 4, 0.22);

  midRoofBatches.tiles.build(layer5);
  midRoofBatches.wadang.build(layer5);
  midRoofBatches.dishui.build(layer5);
  midRoofBatches.roundRafters.build(layer5);
  midRoofBatches.flyingRafters.build(layer5);
  midRoofBatches.beasts.build(layer5);

  // 4 Middle-Tier Carved Gable Pediments (山花板 + 博风板 + 鎏金悬鱼) on +X, -X, +Z, -Z!
  addGablePediment(layer5, new THREE.Vector3(0, 8.32, 2.16), 0, 0.88, 0.72, roofPopMats);
  addGablePediment(layer5, new THREE.Vector3(0, 8.32, -2.16), Math.PI, 0.88, 0.72, roofPopMats);
  addGablePediment(layer5, new THREE.Vector3(2.16, 8.32, 0), Math.PI * 0.5, 0.88, 0.72, roofPopMats);
  addGablePediment(layer5, new THREE.Vector3(-2.16, 8.32, 0), -Math.PI * 0.5, 0.88, 0.72, roofPopMats);

  // 4 Hanging Palace Lanterns tucked under the middle-tier gable flying eaves!
  const midLanternPos: [number, number, number][] = [
    [3.12, 7.98, 1.48],
    [1.48, 7.98, 3.12],
    [-3.12, 7.98, 1.48],
    [1.48, 7.98, -3.12],
  ];
  midLanternPos.forEach(([lx, ly, lz], idx) => {
    buildPalaceLantern(layer5, new THREE.Vector3(lx, ly, lz), swayLanterns, 3.5 + idx * 1.1, lanternMats);
  });

  // Uppermost mini drum / clerestory collar supporting the top cross-ridge roof
  const topNeck = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.56, 2.08), crimsonWallMat);
  topNeck.position.set(0, 9.06, 0);
  layer5.add(topNeck);

  for (let side = 0; side < 4; side++) {
    const rotY = side * Math.PI * 0.5;
    const [wx, wz] = rotPt(0, 1.07, rotY);
    const topArch = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.20, 0.14), hexiBeamMat);
    topArch.position.set(wx, 9.16, wz);
    topArch.rotation.y = rotY;
    layer5.add(topArch);
  }
  assemblyCount += 10;

  // =========================================================================
  // LAYER 6: TOP CROSS-RIDGE IMPERIAL MAIN ROOF (顶层十字脊歇山主屋盖 + 鸱吻 + 藻井)
  // =========================================================================
  const layer6 = registerLayer('layer-top-roof', 6, new THREE.Vector3(0, 8.75, 0));

  // Top-tier Dougong ring (y = 9.24)
  const dgTop = createDougongBatches();
  for (const w of wingDirs) {
    for (const lx of [-0.52, 0, 0.52]) {
      const [wx, wz] = rotPt(lx, 1.08, w.rotY);
      pushDougongCluster(dgTop, wx, 9.22, wz, w.rotY, 0.68, false);
    }
    const [cx, cz] = rotPt(0.95, 1.08, w.rotY);
    pushDougongCluster(dgTop, cx, 9.22, cz, w.rotY + Math.PI * 0.25, 0.72, false);
  }
  dgTop.capBlocks.build(layer6);
  dgTop.crossArms.build(layer6);
  dgTop.qiaoArms.build(layer6);
  dgTop.angBeaks.build(layer6);
  dgTop.smallBlocks.build(layer6);
  dgTop.quetis.build(layer6);

  // Ornate Octagonal Gilded Caisson Ceiling (八角藻井) visible inside the top roof when exploded!
  const caissonOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.92, 0.14, 8),
    tealPaintMat
  );
  caissonOuter.position.set(0, 9.36, 0);
  layer6.add(caissonOuter);
  const caissonInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.68, 0.22, 8),
    goldTrimMat
  );
  caissonInner.position.set(0, 9.48, 0);
  layer6.add(caissonInner);

  // Crowning Cross-Ridge Hip-and-Gable Roof (顶层十字脊歇山顶)
  const topRoofBatches = createRoofBatches();
  // X-ridge arm (main ridge spans x ∈ [-1.62, +1.62] at y = 10.74!)
  addFourSidedHipSkirt(layer6, topRoofBatches, 1.62, 0.04, 2.58, 1.24, 10.74, 9.42, 0.44, 0.22, 5, 0.18);
  // Z-ridge arm (main ridge spans z ∈ [-1.62, +1.62] at y = 10.748!)
  addFourSidedHipSkirt(layer6, topRoofBatches, 0.04, 1.62, 1.24, 2.58, 10.748, 9.428, 0.44, 0.22, 5, 0.18);

  topRoofBatches.tiles.build(layer6);
  topRoofBatches.wadang.build(layer6);
  topRoofBatches.dishui.build(layer6);
  topRoofBatches.roundRafters.build(layer6);
  topRoofBatches.flyingRafters.build(layer6);
  topRoofBatches.beasts.build(layer6);

  // 4 Top Main Cross-Ridges (正脊) intersecting cleanly at (0, 10.78, 0)
  const ridgeX = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.22, 0.16), goldRidgeMat);
  ridgeX.position.set(0, 10.80, 0);
  ridgeX.castShadow = true;
  layer6.add(ridgeX);

  const ridgeZ = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 3.32), goldRidgeMat);
  ridgeZ.position.set(0, 10.805, 0);
  ridgeZ.castShadow = true;
  layer6.add(ridgeZ);

  // Subtle snow crest along the top ridges
  const ridgeSnowX = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.055, 0.14), snowMat);
  ridgeSnowX.position.set(0, 10.93, 0);
  layer6.add(ridgeSnowX);
  snowMeshes.push(ridgeSnowX);

  const ridgeSnowZ = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 3.12), snowMat);
  ridgeSnowZ.position.set(0, 10.935, 0);
  layer6.add(ridgeSnowZ);
  snowMeshes.push(ridgeSnowZ);

  // 4 Top Carved Gable Pediments (山花博风板 + 悬鱼)
  addGablePediment(layer6, new THREE.Vector3(0, 10.02, 1.64), 0, 0.68, 0.72, roofPopMats);
  addGablePediment(layer6, new THREE.Vector3(0, 10.02, -1.64), Math.PI, 0.68, 0.72, roofPopMats);
  addGablePediment(layer6, new THREE.Vector3(1.64, 10.02, 0), Math.PI * 0.5, 0.68, 0.72, roofPopMats);
  addGablePediment(layer6, new THREE.Vector3(-1.64, 10.02, 0), -Math.PI * 0.5, 0.68, 0.72, roofPopMats);

  // 4 Sculpted Imperial Dragon-Carp Finials (正吻 / 鸱吻) gripping the 4 cross-ridge ends!
  addChiwenFinial(layer6, new THREE.Vector3(1.64, 10.84, 0), Math.PI * 0.5, 0.92, roofPopMats);
  addChiwenFinial(layer6, new THREE.Vector3(-1.64, 10.84, 0), -Math.PI * 0.5, 0.92, roofPopMats);
  addChiwenFinial(layer6, new THREE.Vector3(0, 10.84, 1.64), 0, 0.92, roofPopMats);
  addChiwenFinial(layer6, new THREE.Vector3(0, 10.84, -1.64), Math.PI, 0.92, roofPopMats);
  assemblyCount += 12;

  // =========================================================================
  // LAYER 7: GILDED IMPERIAL TREASURY FINIAL (鎏金宝顶) + CENTRAL KING-POST SPINDLE (雷公柱)
  // =========================================================================
  const layer7 = registerLayer('layer-finial', 7, new THREE.Vector3(0, 10.15, 0));

  // Carved Lotus-Petal Sumeru Finial Pedestal (莲瓣底座)
  const finialBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.24, 8),
    goldRidgeMat
  );
  finialBase.position.set(0, 10.96, 0);
  layer7.add(finialBase);

  // High-resolution LatheGeometry for the ornate Gilded Treasury Vase & Flaming Pearl (鎏金宝顶)
  const lathePts: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.30, 0.04),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.16, 0.26),
    new THREE.Vector2(0.27, 0.42),
    new THREE.Vector2(0.25, 0.56),
    new THREE.Vector2(0.12, 0.72),
    new THREE.Vector2(0.19, 0.86),
    new THREE.Vector2(0.15, 1.02),
    new THREE.Vector2(0.055, 1.18),
    new THREE.Vector2(0.008, 1.38),
  ];
  const finialMesh = new THREE.Mesh(new THREE.LatheGeometry(lathePts, 20), goldTrimMat);
  finialMesh.position.set(0, 11.06, 0);
  finialMesh.castShadow = true;
  layer7.add(finialMesh);

  // Exposed Central King-Post Mortise Spindle (雷公柱通天榫芯) descending into cross-ridge!
  const leigongPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.068, 1.25, 10),
    nanmuWoodMat
  );
  leigongPost.position.set(0, 10.35, 0);
  layer7.add(leigongPost);

  // Cross-pin timber locking wedge (木销栓) passing through the 雷公柱 spindle!
  const crossPin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.065), mortiseDarkMat);
  crossPin.position.set(0, 10.12, 0);
  layer7.add(crossPin);
  assemblyCount += 4;

  // =========================================================================
  // ILLUMINATED GOLD TECHNICAL CAD EXPLODE GUIDE AXES
  // =========================================================================
  const guideAxesGroup = new THREE.Group();
  guideAxesGroup.visible = false;
  root.add(guideAxesGroup);

  const guideLineMat = new THREE.LineDashedMaterial({
    color: '#f2c15a',
    dashSize: 0.26,
    gapSize: 0.16,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  const guideRingMat = new THREE.MeshBasicMaterial({
    color: '#f2c15a',
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Central vertical axis + 4 金柱 corner vertical CAD guide axes
  const verticalAxes: [number, number, number, number][] = [
    [0, 0, 2.5, 22.4],
    [-1.05, -1.05, 2.5, 15.2],
    [1.05, -1.05, 2.5, 15.2],
    [-1.05, 1.05, 2.5, 15.2],
    [1.05, 1.05, 2.5, 15.2],
  ];
  for (const [ax, az, yMin, yMax] of verticalAxes) {
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(ax, yMin, az),
      new THREE.Vector3(ax, yMax, az),
    ]);
    const line = new THREE.Line(g, guideLineMat);
    line.computeLineDistances();
    guideAxesGroup.add(line);
  }

  // 4 horizontal radial CAD extension axes for the sliding lattice screens
  const radialDirs: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  for (const [dx, dz] of radialDirs) {
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(dx * 2.5, 5.05, dz * 2.5),
      new THREE.Vector3(dx * 4.5, 5.05, dz * 4.5),
    ]);
    const line = new THREE.Line(g, guideLineMat);
    line.computeLineDistances();
    guideAxesGroup.add(line);
  }

  // Delicate golden datum alignment rings around the central axis at key exploded joints
  const datumHeights = [3.95, 7.65, 11.45, 15.65, 20.65];
  for (const dy of datumHeights) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.50, 32), guideRingMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(0, dy, 0);
    guideAxesGroup.add(ring);
  }

  // =========================================================================
  // 8 《营造法式》 TECHNICAL CAD CALLOUT ANCHORS (4 LEFT + 4 RIGHT)
  // Ordered cleanly top-to-bottom so SVG leader lines never cross!
  // =========================================================================
  const callouts: CalloutSpec[] = [
    // LEFT COLUMN (top -> bottom)
    {
      id: 'c-finial',
      code: '01',
      side: 'left',
      slot: 0,
      titleZh: '鎏金宝顶 · 雷公柱',
      titleEn: 'GILDED TREASURY FINIAL',
      detail: '莲瓣须弥座承托火焰宝珠，下接通天雷公柱与木销锁死十字脊心。',
      layerId: 'layer-finial',
      anchorLocal: [-0.28, 11.35, 0.25],
    },
    {
      id: 'c-toproof',
      code: '02',
      side: 'left',
      slot: 1,
      titleZh: '十字脊歇山主屋盖',
      titleEn: 'CROSS-RIDGE IMPERIAL ROOF',
      detail: '《营造法式》举折曲面覆琉璃金瓦，四端正吻鸱吻与走兽列脊。',
      layerId: 'layer-top-roof',
      anchorLocal: [-1.45, 10.35, 0.85],
    },
    {
      id: 'c-truss',
      code: '03',
      side: 'left',
      slot: 2,
      titleZh: '九梁抬梁榫卯构架',
      titleEn: 'NINE-BEAM TIMBER TRUSS',
      detail: '七架、五架、三架梁叠瓜柱驼峰，全燕尾榫与十字搭接无钉咬合。',
      layerId: 'layer-truss',
      anchorLocal: [-1.75, 6.45, 1.05],
    },
    {
      id: 'c-columns',
      code: '04',
      side: 'left',
      slot: 3,
      titleZh: '十八朱漆柱网',
      titleEn: '18 VERMILION COLUMNS',
      detail: '四金柱两中柱承内堂，十二檐柱布十字抱厦，底露管脚榫入础。',
      layerId: 'layer-columns',
      anchorLocal: [-2.05, 4.15, 2.05],
    },
    // RIGHT COLUMN (top -> bottom)
    {
      id: 'c-midroof',
      code: '05',
      side: 'right',
      slot: 0,
      titleZh: '重檐山花与飞檐椽望',
      titleEn: 'GABLE PEDIMENT & FLYING EAVES',
      detail: '透雕山花板配博风板与鎏金悬鱼，下承圆檐椽与起翘飞椽。',
      layerId: 'layer-mid-roof',
      anchorLocal: [2.15, 8.55, 0.65],
    },
    {
      id: 'c-lowerroof',
      code: '06',
      side: 'right',
      slot: 1,
      titleZh: '下层重檐与琉璃滴水',
      titleEn: 'LOWER EAVE GLAZED TILES',
      detail: '十字抱厦三裙屋面无缝交汇，瓦当滴水环檐，翼角高挑飞翘。',
      layerId: 'layer-lower-roof',
      anchorLocal: [3.25, 5.75, 1.55],
    },
    {
      id: 'c-dougong',
      code: '07',
      side: 'right',
      slot: 2,
      titleZh: '重昂斗拱与和玺彩画',
      titleEn: 'MULTI-TIERED DOUGONG & HEXI',
      detail: '坐斗承翘昂与耍头，柱头科角科层叠卸荷，悬六角宫灯映彩画。',
      layerId: 'layer-dougong',
      anchorLocal: [2.65, 5.25, 1.45],
    },
    {
      id: 'c-pedestal',
      code: '08',
      side: 'right',
      slot: 3,
      titleZh: '汉白玉须弥座与城台',
      titleEn: 'MARBLE SUMERU PEDESTAL',
      detail: '束腰须弥座绕莲花望柱与螭首，踞朱红收分城台俯瞰筒子河。',
      layerId: 'layer-pedestal',
      anchorLocal: [4.15, 2.55, 2.25],
    },
  ];

  // =========================================================================
  // DYNAMIC CLIMATE MATERIAL RESPONSE & EXPLODE / ANIMATION UPDATERS
  // =========================================================================
  const applyClimateMaterials = (mode: WeatherMode) => {
    const showSnow = mode === 'snow';
    for (const sm of snowMeshes) {
      sm.visible = showSnow;
    }

    if (mode === 'snow') {
      goldenTileMat.roughness = 0.30;
      goldenTileMat.envMapIntensity = 0.92;
      marbleMat.roughness = 0.72;
      crimsonWallMat.roughness = 0.78;
      lanternGlowMat.emissiveIntensity = 1.42;
      latticeMat.emissiveIntensity = 0.88;
    } else if (mode === 'sunset') {
      goldenTileMat.roughness = 0.24;
      goldenTileMat.envMapIntensity = 1.15;
      marbleMat.roughness = 0.68;
      crimsonWallMat.roughness = 0.74;
      lanternGlowMat.emissiveIntensity = 0.95;
      latticeMat.emissiveIntensity = 0.56;
    } else {
      // 宫灯夜雨 — rich glossy wet specular sheen on glazed tiles & damp stone!
      goldenTileMat.roughness = 0.12;
      goldenTileMat.envMapIntensity = 1.38;
      marbleMat.roughness = 0.34;
      crimsonWallMat.roughness = 0.42;
      lanternGlowMat.emissiveIntensity = 1.72;
      latticeMat.emissiveIntensity = 1.18;
    }
  };

  // Smoothly eases vertical & radial CAD separation with subtle tier staggering
  const updateExplode = (progress: number) => {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    // Smooth cubic-quintic architectural magnetic snap curve
    const eased = p * p * (3 - 2 * p);

    for (const asm of assemblies) {
      asm.group.position.set(
        asm.basePosition.x + asm.explodeDelta.x * eased,
        asm.basePosition.y + asm.explodeDelta.y * eased,
        asm.basePosition.z + asm.explodeDelta.z * eased
      );
    }

    const guideAlpha = THREE.MathUtils.smoothstep(p, 0.06, 0.36);
    guideAxesGroup.visible = guideAlpha > 0.005;
    guideLineMat.opacity = guideAlpha * 0.62;
    guideRingMat.opacity = guideAlpha * 0.38;
  };

  const updateAnimation = (time: number, mode: WeatherMode) => {
    const swayAmp = mode === 'rain' ? 0.075 : mode === 'snow' ? 0.052 : 0.032;
    const swaySpeed = mode === 'rain' ? 2.4 : 1.55;
    for (const ln of swayLanterns) {
      ln.pivot.rotation.z = Math.sin(time * swaySpeed + ln.phase) * swayAmp;
      ln.pivot.rotation.x = Math.cos(time * (swaySpeed * 0.78) + ln.phase * 1.3) * swayAmp * 0.65;
    }
    // Gentle living warm lantern pulse
    const baseEm = mode === 'rain' ? 1.72 : mode === 'snow' ? 1.42 : 0.95;
    lanternGlowMat.emissiveIntensity = baseEm * (0.94 + 0.06 * Math.sin(time * 2.8));
  };

  return {
    root,
    assemblies,
    layerGroups,
    callouts,
    snowMeshes,
    guideAxesGroup,
    guideMaterials: [guideLineMat, guideRingMat],
    swayLanterns,
    lanternGlowMat,
    latticeMat,
    goldenTileMat,
    marbleMat,
    crimsonWallMat,
    assemblyCount,
    applyClimateMaterials,
    updateExplode,
    updateAnimation,
  };
}
