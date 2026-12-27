import * as THREE from 'three';
import { ShipState } from '../types';
import {
  Vec2,
  clamp,
  clipPolygonHalfPlane,
  hash2i,
  lerp,
  polygonCentroidAndRadius,
  ridgeNoise2D,
  sampleOceanHeight,
  splitConvexPolygonIntoShards,
  valueNoise2D,
} from '../utils/math';
import { iceAudio } from '../audio/iceAudio';

export const CELL_STEP = 4.2;
export const CELLS_PER_CHUNK = 7;
export const CHUNK_SIZE = CELL_STEP * CELLS_PER_CHUNK; // 29.4m
export const CHUNK_RADIUS = 4; // (2*4+1)^2 = 81 chunks -> ~265m x 265m seamless sheet

export const WAKE_TEX_SIZE = 256; // 256m x 256m toroidal world-space wake & foam map

export interface PressureRidgeBand {
  cx: number;
  cz: number;
  dirX: number; // along ship travel direction (normal to ridge wall)
  dirZ: number;
  halfDepth: number;
  halfWidth: number;
  peakBoost: number;
}

interface LocalExtrudedTemplate {
  vertCount: number;
  localPos: Float32Array; // xyz relative to floe centroid & equilibrium surface
  localNorm: Float32Array;
  faceMeta: Float32Array; // [edgeDist, faceType (0=top,1=side,2=bot), shadeSeed, ridgeFactor]
}

export interface IntactPlate {
  gx: number;
  gz: number;
  cx: number;
  cz: number;
  radius: number;
  thickness: number;
  elevation: number;
  ridgeFactor: number;
  broken: boolean;
  stress: number;
  vertStart: number;
  vertCount: number;
  poly: Vec2[];
  childPolys: Vec2[][];
}

export interface IceChunkData {
  key: string;
  cx: number;
  cz: number;
  geometry: THREE.BufferGeometry;
  posAttr: THREE.BufferAttribute;
  stressAttr: THREE.BufferAttribute;
  plates: IntactPlate[];
}

export interface BrokenFloe {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  pitch: number;
  yaw: number;
  roll: number;
  vpitch: number;
  vyaw: number;
  vroll: number;
  radius: number;
  thickness: number;
  ridgeFactor: number;
  wetness: number;
  age: number;
  template: LocalExtrudedTemplate;
}

export interface SprayParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  growRate: number;
  age: number;
  maxAge: number;
  kind: 0 | 1; // 0 = ice-crush spray/foam, 1 = warm stack steam
}

export interface FlyingIceShard {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  age: number;
  maxAge: number;
}

export interface IcebergBody {
  id: number;
  x: number;
  z: number;
  radius: number;
  height: number;
  rotY: number;
  seed: number;
}

export const MAX_BROKEN_FLOES = 540;
export const MAX_BROKEN_VERTS = MAX_BROKEN_FLOES * 66;
export const MAX_SPRAY_PARTICLES = 750;
export const MAX_ICE_SHARDS = 320;
export const ICEBERG_COUNT = 20;

function seedPosition(gx: number, gz: number): Vec2 {
  const jx = 0.16 + 0.68 * hash2i(gx, gz, 11);
  const jz = 0.16 + 0.68 * hash2i(gx, gz, 29);
  return {
    x: (gx + jx) * CELL_STEP,
    z: (gz + jz) * CELL_STEP,
  };
}

/**
 * Computes exact 2D Voronoi polygon for global lattice cell (gx, gz) with subtle fracture seam inset.
 */
function computeVoronoiCell(gx: number, gz: number): Vec2[] {
  const site = seedPosition(gx, gz);
  const bound = CELL_STEP * 2.15;
  let poly: Vec2[] = [
    { x: site.x - bound, z: site.z - bound },
    { x: site.x + bound, z: site.z - bound },
    { x: site.x + bound, z: site.z + bound },
    { x: site.x - bound, z: site.z + bound },
  ];

  const seamInset = 0.032; // crisp 6.4cm dark-water / frost seam between intact slabs

  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx === 0 && dz === 0) continue;
      const nb = seedPosition(gx + dx, gz + dz);
      const vx = site.x - nb.x;
      const vz = site.z - nb.z;
      const len = Math.hypot(vx, vz);
      if (len < 1e-4) continue;
      const nx = vx / len;
      const nz = vz / len;
      const mx = (site.x + nb.x) * 0.5 + nx * seamInset;
      const mz = (site.z + nb.z) * 0.5 + nz * seamInset;
      poly = clipPolygonHalfPlane(poly, mx, mz, nx, nz);
      if (poly.length < 3) return [];
    }
  }

  return poly;
}

/**
 * Builds local extruded 3D prism vertices for a convex polygon centered at (cx, cz).
 */
function buildExtrudedTemplate(
  poly: Vec2[],
  cx: number,
  cz: number,
  thickness: number,
  elevation: number,
  ridgeFactor: number,
  shadeSeed: number,
  tiltNx = 0,
  tiltNz = 0
): LocalExtrudedTemplate {
  const n = poly.length;
  // Top fan: n tris (3n) + Side quads: 2n tris (6n) + Bottom fan: (n-2) tris (3*(n-2))
  const vertCount = 3 * n + 6 * n + Math.max(0, 3 * (n - 2));
  const localPos = new Float32Array(vertCount * 3);
  const localNorm = new Float32Array(vertCount * 3);
  const faceMeta = new Float32Array(vertCount * 4);

  const topCenterY = elevation + thickness * 0.14;
  const rimBevelDrop = 0.045 + ridgeFactor * 0.09;
  const botY = -thickness * 0.86;

  // Ensure CCW winding in (x, z) so upward normal is +Y (remember in Three.js Y-up:
  // cross((p1 - c), (p2 - c)) has +Y when x1*z2 - z1*x2 < 0, i.e., clockwise in XZ or standard check)
  let signedArea = 0;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    signedArea += (a.x - cx) * (b.z - cz) - (b.x - cx) * (a.z - cz);
  }
  const ordered = signedArea > 0 ? [...poly].reverse() : poly;

  let ptr = 0;
  const pushVert = (
    px: number,
    py: number,
    pz: number,
    nx: number,
    ny: number,
    nz: number,
    edgeDist: number,
    faceType: number
  ) => {
    const i3 = ptr * 3;
    const i4 = ptr * 4;
    localPos[i3] = px;
    localPos[i3 + 1] = py;
    localPos[i3 + 2] = pz;
    localNorm[i3] = nx;
    localNorm[i3 + 1] = ny;
    localNorm[i3 + 2] = nz;
    faceMeta[i4] = edgeDist;
    faceMeta[i4 + 1] = faceType;
    faceMeta[i4 + 2] = shadeSeed;
    faceMeta[i4 + 3] = ridgeFactor;
    ptr++;
  };

  // Normalize slight surface hummock normal for pressure ridges
  const tnx = tiltNx;
  const tnz = tiltNz;
  const tny = Math.sqrt(Math.max(0.2, 1 - tnx * tnx - tnz * tnz));

  const topYAt = (lx: number, lz: number, isRim: boolean) =>
    topCenterY - (isRim ? rimBevelDrop : 0) - lx * tnx - lz * tnz;

  // 1. Top surface triangle fan (center -> v_i -> v_{i+1})
  const cTopY = topYAt(0, 0, false) + ridgeFactor * 0.16;
  for (let i = 0; i < n; i++) {
    const p0 = ordered[i];
    const p1 = ordered[(i + 1) % n];
    const lx0 = p0.x - cx;
    const lz0 = p0.z - cz;
    const lx1 = p1.x - cx;
    const lz1 = p1.z - cz;

    pushVert(0, cTopY, 0, tnx, tny, tnz, 1.0, 0);
    pushVert(lx0, topYAt(lx0, lz0, true), lz0, tnx, tny, tnz, 0.0, 0);
    pushVert(lx1, topYAt(lx1, lz1, true), lz1, tnx, tny, tnz, 0.0, 0);
  }

  // 2. Thick 3D vertical crystalline side walls
  for (let i = 0; i < n; i++) {
    const p0 = ordered[i];
    const p1 = ordered[(i + 1) % n];
    const lx0 = p0.x - cx;
    const lz0 = p0.z - cz;
    const lx1 = p1.x - cx;
    const lz1 = p1.z - cz;

    const ex = lx1 - lx0;
    const ez = lz1 - lz0;
    const elen = Math.hypot(ex, ez) || 1;
    // Outward normal in XZ for `ordered` (where cross in XZ was negative -> outward is (-ez, +ex))
    let snx = -ez / elen;
    let snz = ex / elen;
    const midX = (lx0 + lx1) * 0.5;
    const midZ = (lz0 + lz1) * 0.5;
    if (midX * snx + midZ * snz < 0) {
      snx = -snx;
      snz = -snz;
    }

    const ty0 = topYAt(lx0, lz0, true);
    const ty1 = topYAt(lx1, lz1, true);
    // Slight inward taper at submerged base
    const bx0 = lx0 * 0.96;
    const bz0 = lz0 * 0.96;
    const bx1 = lx1 * 0.96;
    const bz1 = lz1 * 0.96;

    pushVert(lx0, ty0, lz0, snx, 0.08, snz, 0.0, 1);
    pushVert(bx0, botY, bz0, snx, -0.08, snz, 1.0, 1);
    pushVert(lx1, ty1, lz1, snx, 0.08, snz, 0.0, 1);

    pushVert(lx1, ty1, lz1, snx, 0.08, snz, 0.0, 1);
    pushVert(bx0, botY, bz0, snx, -0.08, snz, 1.0, 1);
    pushVert(bx1, botY, bz1, snx, -0.08, snz, 1.0, 1);
  }

  // 3. Submerged underside cap (visible when broken slabs flip or tilt > 60 deg!)
  const pAnchor = ordered[0];
  const ax = (pAnchor.x - cx) * 0.96;
  const az = (pAnchor.z - cz) * 0.96;
  for (let i = 1; i < n - 1; i++) {
    const pB = ordered[i + 1];
    const pC = ordered[i];
    pushVert(ax, botY, az, 0, -1, 0, 0.3, 2);
    pushVert((pB.x - cx) * 0.96, botY, (pB.z - cz) * 0.96, 0, -1, 0, 0.5, 2);
    pushVert((pC.x - cx) * 0.96, botY, (pC.z - cz) * 0.96, 0, -1, 0, 0.5, 2);
  }

  return { vertCount: ptr, localPos, localNorm, faceMeta };
}

/**
 * Ship waterline half-beam profile in ship-local space (lz in [-20.5 .. +21.5], bow at +21.5).
 */
export function shipHalfBeamAtZ(lz: number): number {
  if (lz > 21.6 || lz < -20.8) return 0;
  if (lz >= 10.5) {
    // Spoon-shaped ice-knife bow curve
    const u = clamp((21.6 - lz) / 11.1, 0, 1);
    return 5.0 * Math.pow(Math.sin(u * Math.PI * 0.5), 0.68);
  }
  if (lz >= -12.0) {
    return 5.0;
  }
  // Cruiser ice-clearing stern taper
  const s = clamp((lz + 20.8) / 8.8, 0, 1);
  return 3.2 + 1.8 * Math.sin(s * Math.PI * 0.5);
}

export class VoronoiIceEngine {
  public chunks = new Map<string, IceChunkData>();
  public chunkList: IceChunkData[] = [];
  public chunksVersion = 0;

  public brokenFloes: BrokenFloe[] = [];
  public floeCursor = 0;
  public brokenGeometry: THREE.BufferGeometry;
  private brokenPos: Float32Array;
  private brokenNorm: Float32Array;
  private brokenMeta: Float32Array; // [edgeDist, faceType, shadeSeed, wetness]

  public sprayParticles: SprayParticle[] = [];
  public sprayCursor = 0;

  public iceShards: FlyingIceShard[] = [];
  public shardCursor = 0;

  public icebergs: IcebergBody[] = [];

  public pressureRidges: PressureRidgeBand[] = [];
  public platesFractured = 0;
  public currentBowIceThickness = 1.25;
  public ridgeContactActive = false;

  // Toroidal 256x256 world-space wake & foam DataTexture
  public wakeData: Uint8Array;
  public wakeTexture: THREE.DataTexture;
  private lastWakeClearX = 0;
  private lastWakeClearZ = 0;
  private wakeDecayAccum = 0;

  private dummyTemplate: LocalExtrudedTemplate;

  constructor() {
    this.dummyTemplate = {
      vertCount: 0,
      localPos: new Float32Array(0),
      localNorm: new Float32Array(0),
      faceMeta: new Float32Array(0),
    };

    for (let i = 0; i < MAX_BROKEN_FLOES; i++) {
      this.brokenFloes.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        pitch: 0,
        yaw: 0,
        roll: 0,
        vpitch: 0,
        vyaw: 0,
        vroll: 0,
        radius: 1.5,
        thickness: 1.1,
        ridgeFactor: 0,
        wetness: 0.25,
        age: 0,
        template: this.dummyTemplate,
      });
    }

    this.brokenPos = new Float32Array(MAX_BROKEN_VERTS * 3);
    this.brokenNorm = new Float32Array(MAX_BROKEN_VERTS * 3);
    this.brokenMeta = new Float32Array(MAX_BROKEN_VERTS * 4);

    this.brokenGeometry = new THREE.BufferGeometry();
    const bPosAttr = new THREE.BufferAttribute(this.brokenPos, 3);
    bPosAttr.setUsage(THREE.DynamicDrawUsage);
    const bNormAttr = new THREE.BufferAttribute(this.brokenNorm, 3);
    bNormAttr.setUsage(THREE.DynamicDrawUsage);
    const bMetaAttr = new THREE.BufferAttribute(this.brokenMeta, 4);
    bMetaAttr.setUsage(THREE.DynamicDrawUsage);

    this.brokenGeometry.setAttribute('position', bPosAttr);
    this.brokenGeometry.setAttribute('normal', bNormAttr);
    this.brokenGeometry.setAttribute('aMeta', bMetaAttr);
    this.brokenGeometry.setDrawRange(0, 0);
    this.brokenGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5000);

    for (let i = 0; i < MAX_SPRAY_PARTICLES; i++) {
      this.sprayParticles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1,
        growRate: 2,
        age: 0,
        maxAge: 1,
        kind: 0,
      });
    }

    for (let i = 0; i < MAX_ICE_SHARDS; i++) {
      this.iceShards.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scaleX: 0.3,
        scaleY: 0.2,
        scaleZ: 0.3,
        age: 0,
        maxAge: 1.5,
      });
    }

    // Wake texture setup (R = dark open-water churn, G = white foam/brash, B = kelvin ripple, A = 255)
    this.wakeData = new Uint8Array(WAKE_TEX_SIZE * WAKE_TEX_SIZE * 4);
    for (let i = 3; i < this.wakeData.length; i += 4) {
      this.wakeData[i] = 255;
    }
    this.wakeTexture = new THREE.DataTexture(
      this.wakeData,
      WAKE_TEX_SIZE,
      WAKE_TEX_SIZE,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    this.wakeTexture.wrapS = THREE.RepeatWrapping;
    this.wakeTexture.wrapT = THREE.RepeatWrapping;
    this.wakeTexture.magFilter = THREE.LinearFilter;
    this.wakeTexture.minFilter = THREE.LinearFilter;
    this.wakeTexture.needsUpdate = true;

    this.initIcebergs();
    this.syncChunksAround(0, 0);
    this.carveInitialWakeChannel();
  }

  private initIcebergs(): void {
    this.icebergs = [];
    for (let i = 0; i < ICEBERG_COUNT; i++) {
      const angle = (i / ICEBERG_COUNT) * Math.PI * 2 + (hash2i(i, 7, 301) - 0.5) * 0.22;
      // Keep direct initial bow lane (angle near 0 => +Z, sin(angle) ~ 0) clear within 80m, place dramatic flanking icebergs!
      let dist = 62 + hash2i(i, 13, 305) * 115;
      let wx = Math.sin(angle) * dist;
      let wz = Math.cos(angle) * dist;
      if (Math.abs(wx) < 26 && wz > -30 && wz < 95) {
        wx = (wx >= 0 ? 1 : -1) * (32 + hash2i(i, 19, 309) * 24);
      }

      this.icebergs.push({
        id: i,
        x: wx,
        z: wz,
        radius: 7.5 + hash2i(i, 23, 311) * 11.5,
        height: 9.5 + hash2i(i, 29, 317) * 19.5,
        rotY: hash2i(i, 31, 331) * Math.PI * 2,
        seed: i * 17 + 5,
      });
    }
  }

  /**
   * Evaluates ice thickness & pressure ridge factor at world (wx, wz).
   */
  public evaluateIceProfile(wx: number, wz: number): {
    thickness: number;
    elevation: number;
    ridgeFactor: number;
  } {
    const baseVar = valueNoise2D(wx * 0.045, wz * 0.045, 55);
    const naturalRidge = ridgeNoise2D(wx, wz);
    let ridgeFactor = naturalRidge > 0.36 ? clamp((naturalRidge - 0.36) * 1.65, 0, 1) : 0;
    let extraRidgeHeight = ridgeFactor * 1.45;

    // Add any dynamically spawned Full-Reactor Pressure Ridges!
    for (let i = 0; i < this.pressureRidges.length; i++) {
      const r = this.pressureRidges[i];
      const dx = wx - r.cx;
      const dz = wz - r.cz;
      const along = dx * r.dirX + dz * r.dirZ;
      const across = -dx * r.dirZ + dz * r.dirX;

      // Slightly sinuous natural ridge spine
      const spineWobble = Math.sin(across * 0.14 + r.cx * 0.1) * 2.4;
      const normAlong = Math.abs(along - spineWobble) / r.halfDepth;
      const normAcross = Math.abs(across) / r.halfWidth;

      if (normAlong < 1.0 && normAcross < 1.0) {
        const profileAlong = Math.cos(normAlong * Math.PI * 0.5);
        const profileAcross = clamp((1.0 - normAcross) * 2.5, 0, 1);
        const craggy = 0.72 + 0.52 * hash2i(Math.floor(wx * 0.35), Math.floor(wz * 0.35), 409);
        const boost = profileAlong * profileAcross * craggy;
        ridgeFactor = Math.max(ridgeFactor, clamp(boost * 1.15, 0, 1.35));
        extraRidgeHeight = Math.max(extraRidgeHeight, boost * r.peakBoost);
      }
    }

    const thickness = 0.85 + baseVar * 0.65 + ridgeFactor * 2.15;
    const elevation = extraRidgeHeight * 0.72;
    return { thickness, elevation, ridgeFactor };
  }

  /**
   * Spawns a massive Multi-Meter Pressure Ridge directly ahead of the ship's current heading (Mode 2 / Space).
   */
  public spawnPressureRidgeAhead(ship: ShipState): void {
    const fwdX = Math.sin(ship.heading);
    const fwdZ = Math.cos(ship.heading);
    // Center the pressure ridge ~33m ahead of ship center (~11.5m ahead of bow tip!)
    const ridgeCx = ship.x + fwdX * 35.0;
    const ridgeCz = ship.z + fwdZ * 35.0;

    if (this.pressureRidges.length >= 5) {
      this.pressureRidges.shift();
    }
    this.pressureRidges.push({
      cx: ridgeCx,
      cz: ridgeCz,
      dirX: fwdX,
      dirZ: fwdZ,
      halfDepth: 9.8,
      halfWidth: 32.0,
      peakBoost: 2.35,
    });

    // Rebuild intact chunks overlapping the newly raised ridge (preserving already broken plates!)
    let rebuiltAny = false;
    for (const chunk of this.chunks.values()) {
      const chunkCenterX = (chunk.cx + 0.5) * CHUNK_SIZE;
      const chunkCenterZ = (chunk.cz + 0.5) * CHUNK_SIZE;
      if (Math.hypot(chunkCenterX - ridgeCx, chunkCenterZ - ridgeCz) < CHUNK_SIZE * 1.65) {
        const brokenSet = new Set<string>();
        for (const p of chunk.plates) {
          if (p.broken) brokenSet.add(`${p.gx},${p.gz}`);
        }
        chunk.geometry.dispose();
        const fresh = this.buildChunk(chunk.cx, chunk.cz, brokenSet);
        this.chunks.set(chunk.key, fresh);
        rebuiltAny = true;
      }
    }

    if (rebuiltAny) {
      this.chunkList = Array.from(this.chunks.values());
      this.chunksVersion++;
    }
  }

  private buildChunk(cx: number, cz: number, preBroken?: Set<string>): IceChunkData {
    const plates: IntactPlate[] = [];
    const templates: LocalExtrudedTemplate[] = [];
    let totalVerts = 0;

    const startGx = cx * CELLS_PER_CHUNK;
    const startGz = cz * CELLS_PER_CHUNK;

    for (let lz = 0; lz < CELLS_PER_CHUNK; lz++) {
      for (let lx = 0; lx < CELLS_PER_CHUNK; lx++) {
        const gx = startGx + lx;
        const gz = startGz + lz;

        const poly = computeVoronoiCell(gx, gz);
        if (poly.length < 3) continue;

        const { cx: pcx, cz: pcz, radius, area } = polygonCentroidAndRadius(poly);
        if (area < 1.2) continue;

        const { thickness, elevation, ridgeFactor } = this.evaluateIceProfile(pcx, pcz);
        const shadeSeed = hash2i(gx, gz, 511);

        // Give pressure-ridge hummock plates dramatic tilted crystalline facets!
        const tiltAngle = hash2i(gx, gz, 613) * Math.PI * 2;
        const tiltMag = ridgeFactor * (0.14 + 0.18 * hash2i(gx, gz, 617));
        const tiltNx = Math.cos(tiltAngle) * tiltMag;
        const tiltNz = Math.sin(tiltAngle) * tiltMag;

        const tmpl = buildExtrudedTemplate(
          poly,
          pcx,
          pcz,
          thickness,
          elevation,
          ridgeFactor,
          shadeSeed,
          tiltNx,
          tiltNz
        );

        const childPolys = splitConvexPolygonIntoShards(poly, gx, gz);
        const isBroken = preBroken ? preBroken.has(`${gx},${gz}`) : false;

        plates.push({
          gx,
          gz,
          cx: pcx,
          cz: pcz,
          radius,
          thickness,
          elevation,
          ridgeFactor,
          broken: isBroken,
          stress: 0,
          vertStart: totalVerts,
          vertCount: tmpl.vertCount,
          poly,
          childPolys,
        });
        templates.push(tmpl);
        totalVerts += tmpl.vertCount;
      }
    }

    const posArr = new Float32Array(totalVerts * 3);
    const normArr = new Float32Array(totalVerts * 3);
    const metaArr = new Float32Array(totalVerts * 4);
    const stressArr = new Float32Array(totalVerts);

    for (let p = 0; p < plates.length; p++) {
      const plate = plates[p];
      const tmpl = templates[p];
      const v0 = plate.vertStart;

      for (let v = 0; v < tmpl.vertCount; v++) {
        const dst3 = (v0 + v) * 3;
        const dst4 = (v0 + v) * 4;
        const src3 = v * 3;
        const src4 = v * 4;

        if (plate.broken) {
          posArr[dst3] = 0;
          posArr[dst3 + 1] = -80;
          posArr[dst3 + 2] = 0;
        } else {
          posArr[dst3] = plate.cx + tmpl.localPos[src3];
          posArr[dst3 + 1] = tmpl.localPos[src3 + 1];
          posArr[dst3 + 2] = plate.cz + tmpl.localPos[src3 + 2];
        }

        normArr[dst3] = tmpl.localNorm[src3];
        normArr[dst3 + 1] = tmpl.localNorm[src3 + 1];
        normArr[dst3 + 2] = tmpl.localNorm[src3 + 2];

        metaArr[dst4] = tmpl.faceMeta[src4];
        metaArr[dst4 + 1] = tmpl.faceMeta[src4 + 1];
        metaArr[dst4 + 2] = tmpl.faceMeta[src4 + 2];
        metaArr[dst4 + 3] = tmpl.faceMeta[src4 + 3];
      }
    }

    const geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(posArr, 3);
    const normAttr = new THREE.BufferAttribute(normArr, 3);
    const metaAttr = new THREE.BufferAttribute(metaArr, 4);
    const stressAttr = new THREE.BufferAttribute(stressArr, 1);

    geometry.setAttribute('position', posAttr);
    geometry.setAttribute('normal', normAttr);
    geometry.setAttribute('aMeta', metaAttr);
    geometry.setAttribute('aStress', stressAttr);
    geometry.boundingSphere = new THREE.Sphere(
      new THREE.Vector3((cx + 0.5) * CHUNK_SIZE, 0, (cz + 0.5) * CHUNK_SIZE),
      CHUNK_SIZE * 1.15
    );

    return {
      key: `${cx},${cz}`,
      cx,
      cz,
      geometry,
      posAttr,
      stressAttr,
      plates,
    };
  }

  /**
   * Carves an initial open-water wake channel behind the ship at startup so frame 0 looks lived-in & active!
   */
  private carveInitialWakeChannel(): void {
    for (const chunk of this.chunks.values()) {
      let modified = false;
      const arr = chunk.posAttr.array as Float32Array;

      for (const plate of chunk.plates) {
        if (plate.broken) continue;
        // Ship sits at (0,0) facing +Z: stern at -20.5, bow at +21.5
        const inSternWake = plate.cz > -78 && plate.cz < 19.5 && Math.abs(plate.cx) < 5.6;
        if (inSternWake) {
          plate.broken = true;
          modified = true;
          for (let v = 0; v < plate.vertCount; v++) {
            const i3 = (plate.vertStart + v) * 3;
            arr[i3] = 0;
            arr[i3 + 1] = -80;
            arr[i3 + 2] = 0;
          }

          // Place displaced bobbing floes along the outer edges of the initial channel!
          if (plate.cz < -14 && Math.abs(plate.cx) > 2.2) {
            const side = plate.cx >= 0 ? 1 : -1;
            for (const sub of plate.childPolys) {
              const { cx: scx, cz: scz, radius } = polygonCentroidAndRadius(sub);
              const floeX = side * (6.0 + Math.abs(scx) * 0.42);
              this.spawnBrokenFloe(
                sub,
                floeX,
                scz,
                plate.thickness,
                plate.ridgeFactor,
                radius,
                side * 0.2,
                0,
                -side * 0.28
              );
            }
          }
        }
      }
      if (modified) {
        chunk.posAttr.needsUpdate = true;
      }
    }

    // Stamp initial open-water wake & foam behind ship (-75 .. +18)
    for (let z = -75; z <= 18; z += 1.5) {
      const fade = clamp((z + 75) / 93, 0.15, 1.0);
      this.stampWakeWorld(0, z, 6.2, 220 * fade, 75 * fade, 140 * fade);
      this.stampWakeWorld(-5.6, z, 2.2, 120 * fade, 195 * fade, 180 * fade);
      this.stampWakeWorld(5.6, z, 2.2, 120 * fade, 195 * fade, 180 * fade);
    }
    this.wakeTexture.needsUpdate = true;
  }

  public syncChunksAround(wx: number, wz: number): void {
    const centerCx = Math.floor(wx / CHUNK_SIZE);
    const centerCz = Math.floor(wz / CHUNK_SIZE);
    let changed = false;

    for (const [key, chunk] of this.chunks.entries()) {
      if (
        Math.abs(chunk.cx - centerCx) > CHUNK_RADIUS + 1 ||
        Math.abs(chunk.cz - centerCz) > CHUNK_RADIUS + 1
      ) {
        chunk.geometry.dispose();
        this.chunks.delete(key);
        changed = true;
      }
    }

    for (let dz = -CHUNK_RADIUS; dz <= CHUNK_RADIUS; dz++) {
      for (let dx = -CHUNK_RADIUS; dx <= CHUNK_RADIUS; dx++) {
        const cx = centerCx + dx;
        const cz = centerCz + dz;
        const key = `${cx},${cz}`;
        if (!this.chunks.has(key)) {
          this.chunks.set(key, this.buildChunk(cx, cz));
          changed = true;
        }
      }
    }

    if (changed) {
      this.chunkList = Array.from(this.chunks.values());
      this.chunksVersion++;
    }
  }

  private spawnBrokenFloe(
    poly: Vec2[],
    wx: number,
    wz: number,
    thickness: number,
    ridgeFactor: number,
    radius: number,
    vx: number,
    vz: number,
    initialRoll: number
  ): BrokenFloe {
    const slot = this.brokenFloes[this.floeCursor];
    this.floeCursor = (this.floeCursor + 1) % MAX_BROKEN_FLOES;

    const { cx, cz } = polygonCentroidAndRadius(poly);
    const shadeSeed = hash2i(Math.floor(wx * 3.1), Math.floor(wz * 3.1), 881);
    const tmpl = buildExtrudedTemplate(poly, cx, cz, thickness, 0, ridgeFactor, shadeSeed);

    slot.active = true;
    slot.x = wx;
    slot.y = ridgeFactor * 0.35;
    slot.z = wz;
    slot.vx = vx;
    slot.vy = -0.35 - ridgeFactor * 0.4;
    slot.vz = vz;
    slot.pitch = (Math.random() - 0.5) * 0.18;
    slot.yaw = 0;
    slot.roll = initialRoll;
    slot.vpitch = (Math.random() - 0.5) * 1.1;
    slot.vyaw = (Math.random() - 0.5) * 0.85;
    slot.vroll = initialRoll * 1.8;
    slot.radius = Math.max(0.7, radius);
    slot.thickness = thickness;
    slot.ridgeFactor = ridgeFactor;
    slot.wetness = 0.25;
    slot.age = 0;
    slot.template = tmpl;

    return slot;
  }

  public emitSpray(
    wx: number,
    wy: number,
    wz: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    maxAge: number,
    kind: 0 | 1 = 0
  ): void {
    const p = this.sprayParticles[this.sprayCursor];
    this.sprayCursor = (this.sprayCursor + 1) % MAX_SPRAY_PARTICLES;

    p.active = true;
    p.x = wx;
    p.y = wy;
    p.z = wz;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.size = size;
    p.growRate = kind === 1 ? 2.4 : 3.2;
    p.age = 0;
    p.maxAge = maxAge;
    p.kind = kind;
  }

  public emitIceShard(
    wx: number,
    wy: number,
    wz: number,
    vx: number,
    vy: number,
    vz: number,
    scaleBase: number
  ): void {
    const s = this.iceShards[this.shardCursor];
    this.shardCursor = (this.shardCursor + 1) % MAX_ICE_SHARDS;

    s.active = true;
    s.x = wx;
    s.y = wy;
    s.z = wz;
    s.vx = vx;
    s.vy = vy;
    s.vz = vz;
    s.rx = Math.random() * Math.PI * 2;
    s.ry = Math.random() * Math.PI * 2;
    s.rz = Math.random() * Math.PI * 2;
    s.vrx = (Math.random() - 0.5) * 9.5;
    s.vry = (Math.random() - 0.5) * 9.5;
    s.vrz = (Math.random() - 0.5) * 9.5;
    s.scaleX = scaleBase * (0.65 + Math.random() * 0.85);
    s.scaleY = scaleBase * (0.35 + Math.random() * 0.55);
    s.scaleZ = scaleBase * (0.65 + Math.random() * 0.85);
    s.age = 0;
    s.maxAge = 1.6 + Math.random() * 1.1;
  }

  /**
   * Stamps churn/foam into the toroidal 256x256 world wake map.
   */
  public stampWakeWorld(
    wx: number,
    wz: number,
    radius: number,
    churnVal: number,
    foamVal: number,
    rippleVal: number
  ): void {
    const r = Math.ceil(radius);
    const r2 = radius * radius;
    const cx = Math.floor(wx);
    const cz = Math.floor(wz);

    for (let dz = -r; dz <= r; dz++) {
      const d2z = dz * dz;
      const tz = (((cz + dz) % WAKE_TEX_SIZE) + WAKE_TEX_SIZE) % WAKE_TEX_SIZE;
      const rowOffset = tz * WAKE_TEX_SIZE;

      for (let dx = -r; dx <= r; dx++) {
        const d2 = dx * dx + d2z;
        if (d2 > r2) continue;
        const falloff = 1 - Math.sqrt(d2) / radius;
        const tx = (((cx + dx) % WAKE_TEX_SIZE) + WAKE_TEX_SIZE) % WAKE_TEX_SIZE;
        const idx = (rowOffset + tx) * 4;

        const cAdd = Math.round(churnVal * falloff);
        const fAdd = Math.round(foamVal * falloff * falloff);
        const pAdd = Math.round(rippleVal * falloff);

        if (cAdd > this.wakeData[idx]) this.wakeData[idx] = Math.min(255, cAdd);
        this.wakeData[idx + 1] = Math.min(255, this.wakeData[idx + 1] + fAdd);
        if (pAdd > this.wakeData[idx + 2]) this.wakeData[idx + 2] = Math.min(255, pAdd);
      }
    }
  }

  /**
   * Main per-frame fracture, rigid-body floe buoyancy, wake & particle step!
   */
  public step(dt: number, time: number, ship: ShipState, isRammingSurge: boolean): void {
    this.syncChunksAround(ship.x, ship.z);

    const sinH = Math.sin(ship.heading);
    const cosH = Math.cos(ship.heading);
    // Ship local axes in world space:
    // Forward (+lz) = (sinH, cosH)
    // Starboard (+lx) = (cosH, -sinH)
    const rightX = cosH;
    const rightZ = -sinH;

    const absSpeed = Math.abs(ship.speed);
    const surgeExpand = isRammingSurge ? 1.55 : 0.35;

    let frameMaxThickness = 0.95;
    let hitRidgeThisFrame = false;

    // 1. Check intact Voronoi plates near the ship for stress cracks & bow fracture!
    for (let c = 0; c < this.chunkList.length; c++) {
      const chunk = this.chunkList[c];
      const chunkMidX = (chunk.cx + 0.5) * CHUNK_SIZE;
      const chunkMidZ = (chunk.cz + 0.5) * CHUNK_SIZE;
      if (Math.hypot(chunkMidX - ship.x, chunkMidZ - ship.z) > 48) continue;

      let posDirty = false;
      let stressDirty = false;
      const posArr = chunk.posAttr.array as Float32Array;
      const stressArr = chunk.stressAttr.array as Float32Array;

      for (let p = 0; p < chunk.plates.length; p++) {
        const plate = chunk.plates[p];
        if (plate.broken) continue;

        const dx = plate.cx - ship.x;
        const dz = plate.cz - ship.z;
        const lz = dx * sinH + dz * cosH;
        const lx = dx * rightX + dz * rightZ;

        // Sample ice thickness right ahead of bow for HUD telemetry
        if (lz > 20 && lz < 28 && Math.abs(lx) < 5.5) {
          if (plate.thickness > frameMaxThickness) frameMaxThickness = plate.thickness;
        }

        if (lz < -23.0 || lz > 31.0 || Math.abs(lx) > 13.5) continue;

        const halfBeam = shipHalfBeamAtZ(clamp(lz, -20.6, 21.5));
        const contactLimit = halfBeam + plate.radius * 0.58 + surgeExpand;

        // Propagate glowing internal fracture stress veins ahead of the spoon bow!
        const bowDist = Math.hypot(Math.max(0, Math.abs(lx) - halfBeam), Math.max(0, lz - 20.8));
        const stressRange = isRammingSurge ? 8.8 : 5.8;
        if (lz > 15.0 && bowDist < stressRange && absSpeed > 0.35) {
          const nextStress = clamp(1 - bowDist / stressRange, 0, 1);
          if (nextStress > plate.stress + 0.03) {
            plate.stress = nextStress;
            stressDirty = true;
            for (let v = 0; v < plate.vertCount; v++) {
              stressArr[plate.vertStart + v] = nextStress;
            }
          }
        }

        // Physical Hull/Bow Fracture Contact!
        const hitsHull = lz <= 22.2 + surgeExpand * 0.6 && lz >= -20.5 && Math.abs(lx) < contactLimit;
        if (hitsHull) {
          plate.broken = true;
          posDirty = true;
          this.platesFractured++;

          for (let v = 0; v < plate.vertCount; v++) {
            const i3 = (plate.vertStart + v) * 3;
            posArr[i3] = 0;
            posArr[i3 + 1] = -80;
            posArr[i3 + 2] = 0;
          }

          if (plate.ridgeFactor > 0.35) hitRidgeThisFrame = true;

          // Physical reaction onto ship's spoon bow (ride-up pitch, crushing heave, slight roll, axial drag)
          const impactScale = clamp((0.35 + absSpeed * 0.11) * (0.65 + plate.thickness * 0.55), 0.2, 2.8);
          if (lz > 9.0) {
            // Spoon bow rides UP onto thick ice plate, then crushes it downward!
            ship.pitchVel += impactScale * (0.042 + plate.ridgeFactor * 0.065);
            ship.heaveVel -= impactScale * 0.18;
            ship.rollVel += (lx >= 0 ? -1 : 1) * impactScale * 0.024;
            // Realistic ice resistance (overpowered cleanly in reactor surge!)
            const dragLoss = (0.048 + plate.ridgeFactor * 0.085) * (isRammingSurge ? 0.38 : 1.0);
            ship.speed = Math.max(1.2, ship.speed - dragLoss);
          }

          // Trigger stereo procedural WebAudio ice crack & hull crunch!
          iceAudio.triggerIceCrunch(
            0.35 + plate.thickness * 0.38 + (isRammingSurge ? 0.35 : 0),
            clamp(lx / 6.0, -0.85, 0.85)
          );

          // Spawn exact jigsaw child 3D ice floes!
          const sideSign = lx >= 0 ? 1 : -1;
          for (let s = 0; s < plate.childPolys.length; s++) {
            const sub = plate.childPolys[s];
            const { cx: scx, cz: scz, radius } = polygonCentroidAndRadius(sub);
            const subDx = scx - ship.x;
            const subDz = scz - ship.z;
            const subLx = subDx * rightX + subDz * rightZ;
            const floeSide = Math.abs(subLx) > 0.25 ? (subLx >= 0 ? 1 : -1) : sideSign * (s % 2 === 0 ? 1 : -1);

            const outwardSpeed = (1.6 + absSpeed * 0.38 + plate.ridgeFactor * 2.1) * (isRammingSurge ? 1.45 : 1.0);
            const fwdCarry = ship.speed * 0.22;
            const vx = rightX * floeSide * outwardSpeed + sinH * fwdCarry;
            const vz = rightZ * floeSide * outwardSpeed + cosH * fwdCarry;

            // Tilt slab steeply onto its edge outward from hull!
            const initialTilt = -floeSide * (0.48 + Math.random() * 0.58 + plate.ridgeFactor * 0.35);
            this.spawnBrokenFloe(
              sub,
              scx,
              scz,
              plate.thickness,
              plate.ridgeFactor,
              radius,
              vx,
              vz,
              initialTilt
            );
          }

          // Emit white ice-crush spray & mist plume along bow contact!
          const sprayCount = Math.min(22, Math.floor(5 + absSpeed * 0.9 + plate.ridgeFactor * 10 + (isRammingSurge ? 7 : 0)));
          for (let k = 0; k < sprayCount; k++) {
            const upSpeed = 2.4 + Math.random() * (3.6 + absSpeed * 0.48 + plate.ridgeFactor * 4.2);
            const latSpeed = sideSign * (1.8 + Math.random() * (3.2 + absSpeed * 0.42));
            const aftSlip = -ship.speed * (0.15 + Math.random() * 0.35);

            this.emitSpray(
              plate.cx + (Math.random() - 0.5) * 1.8,
              0.35 + plate.elevation * 0.7,
              plate.cz + (Math.random() - 0.5) * 1.8,
              rightX * latSpeed + sinH * aftSlip + (Math.random() - 0.5) * 1.4,
              upSpeed,
              rightZ * latSpeed + cosH * aftSlip + (Math.random() - 0.5) * 1.4,
              0.85 + Math.random() * 1.25 + plate.ridgeFactor * 0.7,
              0.85 + Math.random() * 0.95,
              0
            );
          }

          // Emit tumbling 3D crystalline ice shards!
          const shardCount = Math.min(
            18,
            Math.floor(2 + (absSpeed > 3 ? 2 : 0) + plate.ridgeFactor * 9 + (isRammingSurge ? 6 : 0))
          );
          for (let k = 0; k < shardCount; k++) {
            const lat = sideSign * (2.2 + Math.random() * 5.8);
            const up = 3.5 + Math.random() * (5.2 + plate.ridgeFactor * 5.5 + (isRammingSurge ? 3.2 : 0));
            const fwd = (Math.random() - 0.25) * 4.5 + ship.speed * 0.28;
            this.emitIceShard(
              plate.cx + (Math.random() - 0.5) * 1.4,
              0.6 + plate.elevation,
              plate.cz + (Math.random() - 0.5) * 1.4,
              rightX * lat + sinH * fwd,
              up,
              rightZ * lat + cosH * fwd,
              0.22 + plate.ridgeFactor * 0.24 + (isRammingSurge ? 0.12 : 0)
            );
          }

          // Stamp white crushed-ice foam into wake map
          this.stampWakeWorld(plate.cx, plate.cz, 2.8, 180, 220, 200);
        }
      }

      if (posDirty) chunk.posAttr.needsUpdate = true;
      if (stressDirty) chunk.stressAttr.needsUpdate = true;
    }

    this.currentBowIceThickness = lerp(this.currentBowIceThickness, frameMaxThickness, clamp(dt * 4, 0, 1));
    this.ridgeContactActive = hitRidgeThisFrame || this.currentBowIceThickness > 1.85;

    // 2. Iceberg glancing hull collision safety (so steering into a towering iceberg physically deflects & crunches!)
    for (let i = 0; i < this.icebergs.length; i++) {
      const berg = this.icebergs[i];
      // Recycle distant icebergs ahead of ship if > 215m behind
      const bdx = berg.x - ship.x;
      const bdz = berg.z - ship.z;
      const dist = Math.hypot(bdx, bdz);
      if (dist > 225) {
        const aheadAngle = ship.heading + (Math.random() - 0.5) * 2.1;
        const spawnDist = 165 + Math.random() * 45;
        berg.x = ship.x + Math.sin(aheadAngle) * spawnDist;
        berg.z = ship.z + Math.cos(aheadAngle) * spawnDist;
        continue;
      }

      const minClearance = berg.radius + 5.8;
      if (dist < minClearance && dist > 0.1) {
        const nx = bdx / dist;
        const nz = bdz / dist;
        const overlap = minClearance - dist;
        ship.x -= nx * overlap * 0.85;
        ship.z -= nz * overlap * 0.85;
        ship.heading += ((nx * rightX + nz * rightZ) > 0 ? -1 : 1) * dt * 0.65;
        ship.speed *= 0.92;
        ship.rollVel += (Math.random() - 0.5) * 0.22;
        iceAudio.triggerIceCrunch(1.45, 0);
      }
    }

    // 3. Step 6-DOF Broken 3D Ice Floes & Build Dynamic Vertex Buffer
    const channelBoost = isRammingSurge ? 2.1 : 0.65;
    let vCursor = 0;

    for (let i = 0; i < MAX_BROKEN_FLOES; i++) {
      const floe = this.brokenFloes[i];
      if (!floe.active) continue;

      floe.age += dt;
      const dx = floe.x - ship.x;
      const dz = floe.z - ship.z;
      if (dx * dx + dz * dz > 145 * 145 || floe.age > 55) {
        floe.active = false;
        continue;
      }

      // Ship-local coordinates
      const lz = dx * sinH + dz * cosH;
      const lx = dx * rightX + dz * rightZ;

      // Hull boundary displacement & edge-tilting along the spoon bow & black ice-belt!
      if (lz > -21.0 && lz < 22.0) {
        const hb = shipHalfBeamAtZ(lz);
        const targetClear = hb + floe.radius * 0.62 + channelBoost;
        const absLx = Math.abs(lx);

        if (absLx < targetClear) {
          const side = lx >= 0 ? 1 : -1;
          const pen = targetClear - absLx;

          // Push floe cleanly outside hull beam so dark open-water channel forms astern!
          const pushWorldX = rightX * side;
          const pushWorldZ = rightZ * side;
          floe.x += pushWorldX * pen * 0.72;
          floe.z += pushWorldZ * pen * 0.72;

          const outImpulse = (2.8 + absSpeed * 0.34) * clamp(pen, 0.15, 2.2);
          floe.vx = lerp(floe.vx, pushWorldX * outImpulse - sinH * absSpeed * 0.12, clamp(dt * 9, 0, 1));
          floe.vz = lerp(floe.vz, pushWorldZ * outImpulse - cosH * absSpeed * 0.12, clamp(dt * 9, 0, 1));

          // Spoon bow lifts & tilts broken slabs steeply onto their edges (35° - 78°)!
          const edgeTiltTarget = -side * clamp(0.65 + pen * 0.42 + floe.ridgeFactor * 0.25, 0.35, 1.38);
          floe.vroll += (edgeTiltTarget - floe.roll) * 14.0 * dt;
          floe.vy -= (lz > 9.0 ? 2.4 : 0.7) * dt;
          floe.wetness = clamp(floe.wetness + dt * 2.2, 0, 1);

          // Occasional hull-scrape spray puff
          if (absSpeed > 2.5 && Math.random() < dt * 7.0) {
            this.emitSpray(
              floe.x,
              0.3,
              floe.z,
              pushWorldX * 2.2 + (Math.random() - 0.5),
              1.6 + Math.random() * 2.0,
              pushWorldZ * 2.2 + (Math.random() - 0.5),
              0.75 + Math.random() * 0.7,
              0.75,
              0
            );
          }
        }
      } else if (lz <= -21.0 && lz > -48.0 && Math.abs(lx) < 5.2 + channelBoost) {
        // Twin-screw propeller wash astern keeps central channel clear and swirls wake floes!
        const side = lx >= 0 ? 1 : -1;
        const washStrength = (1 - (-21.0 - lz) / 27.0) * clamp(absSpeed * 0.18, 0.2, 2.2);
        floe.vx += (rightX * side * 2.6 - sinH * 2.2) * washStrength * dt;
        floe.vz += (rightZ * side * 2.6 - cosH * 2.2) * washStrength * dt;
        floe.vyaw += side * washStrength * 1.4 * dt;
        floe.wetness = clamp(floe.wetness + dt * 0.8, 0, 1);
      }

      // Damped Archimedes Buoyancy & Ocean Wave Bobbing
      const waveY = sampleOceanHeight(floe.x, floe.z, time);
      const eqY = waveY - 0.02;
      const prevVy = floe.vy;

      floe.vy += ((eqY - floe.y) * 15.5 - floe.vy * 3.1) * dt;
      floe.y += floe.vy * dt;

      // Stamp splash ring if heavy tilted slab slams back down onto water!
      if (prevVy < -1.8 && Math.abs(floe.y - eqY) < 0.25) {
        this.stampWakeWorld(floe.x, floe.z, floe.radius * 1.15, 90, 155, 180);
      }

      // Horizontal hydrodynamic water drag
      const hDrag = Math.exp(-2.35 * dt);
      floe.vx *= hDrag;
      floe.vz *= hDrag;
      floe.x += floe.vx * dt;
      floe.z += floe.vz * dt;

      // Metacentric rotational righting torque (bobs & rocks naturally in the dark wake!)
      const waveSlopeX = Math.cos(floe.x * 0.09 + floe.z * 0.06 + time * 1.35) * 0.045;
      const waveSlopeZ = -Math.sin(floe.x * -0.05 + floe.z * 0.12 + time * 1.05) * 0.045;

      // Allow slabs tilted past 115 deg to settle upside-down, otherwise bob upright!
      const restRoll = Math.abs(floe.roll) > 2.05 ? Math.sign(floe.roll) * Math.PI : waveSlopeX;
      floe.vpitch += ((waveSlopeZ - floe.pitch) * 8.2 - floe.vpitch * 2.15) * dt;
      floe.vroll += ((restRoll - floe.roll) * 7.8 - floe.vroll * 1.95) * dt;
      floe.vyaw *= Math.exp(-1.8 * dt);

      floe.pitch += floe.vpitch * dt;
      floe.roll += floe.vroll * dt;
      floe.yaw += floe.vyaw * dt;
      floe.wetness = Math.max(0.18, floe.wetness - dt * 0.035);

      // Write transformed 3D vertices into brokenGeometry buffers
      const tmpl = floe.template;
      if (vCursor + tmpl.vertCount >= MAX_BROKEN_VERTS) continue;

      // Fast 3x3 rotation matrix (YXZ: yaw -> pitch -> roll)
      const cy = Math.cos(floe.yaw), sy = Math.sin(floe.yaw);
      const cp = Math.cos(floe.pitch), sp = Math.sin(floe.pitch);
      const cr = Math.cos(floe.roll), sr = Math.sin(floe.roll);

      const m00 = cy * cr + sy * sp * sr;
      const m01 = -cy * sr + sy * sp * cr;
      const m02 = sy * cp;
      const m10 = cp * sr;
      const m11 = cp * cr;
      const m12 = -sp;
      const m20 = -sy * cr + cy * sp * sr;
      const m21 = sy * sr + cy * sp * cr;
      const m22 = cy * cp;

      const fx = floe.x;
      const fy = floe.y;
      const fz = floe.z;
      const wet = floe.wetness;

      const lPos = tmpl.localPos;
      const lNorm = tmpl.localNorm;
      const lMeta = tmpl.faceMeta;

      for (let v = 0; v < tmpl.vertCount; v++) {
        const s3 = v * 3;
        const s4 = v * 4;
        const d3 = (vCursor + v) * 3;
        const d4 = (vCursor + v) * 4;

        const px = lPos[s3];
        const py = lPos[s3 + 1];
        const pz = lPos[s3 + 2];

        this.brokenPos[d3] = fx + m00 * px + m01 * py + m02 * pz;
        this.brokenPos[d3 + 1] = fy + m10 * px + m11 * py + m12 * pz;
        this.brokenPos[d3 + 2] = fz + m20 * px + m21 * py + m22 * pz;

        const nx = lNorm[s3];
        const ny = lNorm[s3 + 1];
        const nz = lNorm[s3 + 2];

        this.brokenNorm[d3] = m00 * nx + m01 * ny + m02 * nz;
        this.brokenNorm[d3 + 1] = m10 * nx + m11 * ny + m12 * nz;
        this.brokenNorm[d3 + 2] = m20 * nx + m21 * ny + m22 * nz;

        this.brokenMeta[d4] = lMeta[s4];
        this.brokenMeta[d4 + 1] = lMeta[s4 + 1];
        this.brokenMeta[d4 + 2] = lMeta[s4 + 2];
        this.brokenMeta[d4 + 3] = wet;
      }

      vCursor += tmpl.vertCount;
    }

    this.brokenGeometry.setDrawRange(0, vCursor);
    (this.brokenGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.brokenGeometry.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
    (this.brokenGeometry.attributes.aMeta as THREE.BufferAttribute).needsUpdate = true;

    // 4. Emit Twin Nuclear Stack Steam & Continuous Hull Wake / Propeller Wash!
    if (Math.random() < clamp(dt * (14 + absSpeed * 2.5), 0, 1)) {
      const stackSide = Math.random() < 0.5 ? -2.0 : 2.0;
      const stackLocalZ = -4.3;
      const sx = ship.x + sinH * stackLocalZ + rightX * stackSide;
      const sz = ship.z + cosH * stackLocalZ + rightZ * stackSide;
      const surgeHeat = isRammingSurge ? 1.65 : 1.0;

      this.emitSpray(
        sx + (Math.random() - 0.5) * 0.5,
        16.1 + ship.heave,
        sz + (Math.random() - 0.5) * 0.5,
        -sinH * (1.2 + ship.speed * 0.35) + (Math.random() - 0.5) * 0.9,
        (2.0 + Math.random() * 1.6) * surgeHeat,
        -cosH * (1.2 + ship.speed * 0.35) + (Math.random() - 0.5) * 0.9,
        1.15 * surgeHeat,
        1.8 + Math.random() * 1.1,
        1
      );
    }

    // Step Spray & Steam Particles
    for (let i = 0; i < MAX_SPRAY_PARTICLES; i++) {
      const p = this.sprayParticles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }
      if (p.kind === 0) {
        // Gravity + air drag on white ice-crush spray
        p.vy -= 9.2 * dt;
        p.vx *= Math.exp(-1.4 * dt);
        p.vz *= Math.exp(-1.4 * dt);
      } else {
        // Buoyant dispersing stack exhaust steam
        p.vy *= Math.exp(-0.7 * dt);
        p.vx *= Math.exp(-0.8 * dt);
        p.vz *= Math.exp(-0.8 * dt);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.size += p.growRate * dt;

      if (p.kind === 0 && p.y < 0.05) {
        p.y = 0.05;
        p.vy = 0;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
    }

    // Step Tumbling 3D Ice Shards
    for (let i = 0; i < MAX_ICE_SHARDS; i++) {
      const s = this.iceShards[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        continue;
      }
      s.vy -= 13.5 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      s.rz += s.vrz * dt;

      if (s.y < 0.08 && s.vy < 0) {
        // Bounce once off ice/water surface!
        s.y = 0.08;
        s.vy = -s.vy * 0.34;
        s.vx *= 0.58;
        s.vz *= 0.58;
      }
    }

    // 5. Update Toroidal Wake & Foam DataTexture
    this.updateWakeField(dt, ship, sinH, cosH, rightX, rightZ, isRammingSurge);
  }

  private updateWakeField(
    dt: number,
    ship: ShipState,
    sinH: number,
    cosH: number,
    rightX: number,
    rightZ: number,
    isRammingSurge: boolean
  ): void {
    // Clear wrapped frontier bands if ship moved >= 2m
    const curX = Math.floor(ship.x);
    const curZ = Math.floor(ship.z);
    if (Math.abs(curX - this.lastWakeClearX) >= 2 || Math.abs(curZ - this.lastWakeClearZ) >= 2) {
      const clearAheadX = (((curX + 124) % WAKE_TEX_SIZE) + WAKE_TEX_SIZE) % WAKE_TEX_SIZE;
      const clearAheadZ = (((curZ + 124) % WAKE_TEX_SIZE) + WAKE_TEX_SIZE) % WAKE_TEX_SIZE;
      for (let i = 0; i < WAKE_TEX_SIZE; i++) {
        for (let b = -2; b <= 2; b++) {
          const tx = (clearAheadX + b + WAKE_TEX_SIZE) % WAKE_TEX_SIZE;
          const tz = (clearAheadZ + b + WAKE_TEX_SIZE) % WAKE_TEX_SIZE;
          const idxCol = (i * WAKE_TEX_SIZE + tx) * 4;
          this.wakeData[idxCol] = 0;
          this.wakeData[idxCol + 1] = 0;
          this.wakeData[idxCol + 2] = 0;

          const idxRow = (tz * WAKE_TEX_SIZE + i) * 4;
          this.wakeData[idxRow] = 0;
          this.wakeData[idxRow + 1] = 0;
          this.wakeData[idxRow + 2] = 0;
        }
      }
      this.lastWakeClearX = curX;
      this.lastWakeClearZ = curZ;
    }

    // Gentle foam decay every ~0.08s
    this.wakeDecayAccum += dt;
    if (this.wakeDecayAccum >= 0.08) {
      this.wakeDecayAccum = 0;
      const data = this.wakeData;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 0) data[i] = Math.max(0, data[i] - 1);
        if (data[i + 1] > 0) data[i + 1] = Math.max(0, data[i + 1] - 3);
        if (data[i + 2] > 0) data[i + 2] = Math.max(0, data[i + 2] - 2);
      }
    }

    const absSpeed = Math.abs(ship.speed);
    const channelHalf = isRammingSurge ? 7.6 : 5.8;

    // Stamp dark open-water channel along ship footprint
    for (let lz = -20; lz <= 18; lz += 6) {
      const wx = ship.x + sinH * lz;
      const wz = ship.z + cosH * lz;
      this.stampWakeWorld(wx, wz, channelHalf, 245, 18, 95);
    }

    // Stamp twin-propeller churning white wash right behind the stern!
    const thrustPow = clamp(Math.abs(ship.throttle) + (isRammingSurge ? 0.45 : 0), 0.15, 1.6);
    for (const propSide of [-2.2, 2.2]) {
      const px = ship.x - sinH * 21.6 + rightX * propSide;
      const pz = ship.z - cosH * 21.6 + rightZ * propSide;
      this.stampWakeWorld(
        px,
        pz,
        2.8 + thrustPow * 1.4,
        255,
        Math.min(255, Math.round(95 + thrustPow * 135)),
        245
      );
    }

    // Stamp bow shoulder Kelvin foam waves
    if (absSpeed > 0.6) {
      for (const bSide of [-4.6, 4.6]) {
        const bx = ship.x + sinH * 13.5 + rightX * bSide;
        const bz = ship.z + cosH * 13.5 + rightZ * bSide;
        this.stampWakeWorld(bx, bz, 2.4, 195, Math.min(255, Math.round(55 + absSpeed * 16)), 220);
      }
    }

    this.wakeTexture.needsUpdate = true;
  }
}
