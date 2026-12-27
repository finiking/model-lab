import * as THREE from 'three';
import { getHullHalfBeam, HULL_BOW_Z, HULL_STERN_Z } from './IcebreakerVessel';
import { createIceSurfaceTextures } from './ProceduralTextures';
import { ImpactEvent } from './types';

const TILE_SIZE = 45.0;
const CELLS_PER_AXIS = 9; // 9x9 = 81 unique interlocking Voronoi shapes per tile
const CELLS_PER_TILE = CELLS_PER_AXIS * CELLS_PER_AXIS;
const TILE_GRID_RADIUS = 2; // 5x5 = 25 tiles covering 225 x 225 world units around ship
const TILES_PER_AXIS = TILE_GRID_RADIUS * 2 + 1;
const TOTAL_TILES = TILES_PER_AXIS * TILES_PER_AXIS;

interface Vec2 {
  x: number;
  y: number;
}

const SLAB_INTACT = 0;
const SLAB_BROKEN = 1;
const SLAB_RIDGE = 2;

interface SlabBody {
  tileIdx: number;
  cellIdx: number;
  state: number;
  // Base rest center in world XZ
  restX: number;
  restZ: number;
  // Dynamic world pos
  x: number;
  y: number;
  z: number;
  // Linear velocity
  vx: number;
  vy: number;
  vz: number;
  // Euler orientation & angular velocity
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
  // Physical properties
  thicknessScale: number;
  baseThickness: number;
  radius: number;
  buoyPhase: number;
  stress: number;
  impactCooldown: number;
}

interface RidgeBoulder {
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
  avx: number;
  avy: number;
  avz: number;
  sx: number;
  sy: number;
  sz: number;
  broken: boolean;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Sutherland-Hodgman polygon clip against half-plane: p.x * a + p.y * b <= c
 */
function clipPolygonHalfPlane(poly: Vec2[], a: number, b: number, c: number): Vec2[] {
  const out: Vec2[] = [];
  const n = poly.length;
  if (n === 0) return out;
  for (let i = 0; i < n; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % n];
    const d1 = p1.x * a + p1.y * b - c;
    const d2 = p2.x * a + p2.y * b - c;
    const in1 = d1 <= 1e-6;
    const in2 = d2 <= 1e-6;
    if (in1 && in2) {
      out.push(p2);
    } else if (in1 && !in2) {
      const t = d1 / (d1 - d2);
      out.push({ x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t });
    } else if (!in1 && in2) {
      const t = d1 / (d1 - d2);
      out.push({ x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t });
      out.push(p2);
    }
  }
  return out;
}

/**
 * Generates an exact periodic 2D Voronoi tessellation of TILE_SIZE x TILE_SIZE.
 * Every cell is returned as a centered convex polygon (local coordinates around centroid)
 * plus its centroid offset inside [0, TILE_SIZE).
 */
function buildPeriodicVoronoiCells(): {
  centroids: Vec2[];
  polygons: Vec2[][];
  radii: number[];
} {
  const rand = seededRand(202611);
  const cellStep = TILE_SIZE / CELLS_PER_AXIS;
  const seeds: Vec2[] = [];

  for (let gz = 0; gz < CELLS_PER_AXIS; gz++) {
    for (let gx = 0; gx < CELLS_PER_AXIS; gx++) {
      const sx = (gx + 0.14 + rand() * 0.72) * cellStep;
      const sy = (gz + 0.14 + rand() * 0.72) * cellStep;
      seeds.push({ x: sx, y: sy });
    }
  }

  const centroids: Vec2[] = [];
  const polygons: Vec2[][] = [];
  const radii: number[] = [];

  for (let idx = 0; idx < CELLS_PER_TILE; idx++) {
    const s = seeds[idx];
    const gx = idx % CELLS_PER_AXIS;
    const gz = Math.floor(idx / CELLS_PER_AXIS);

    // Start with local bounding square around seed (0,0)
    const box = cellStep * 1.65;
    let poly: Vec2[] = [
      { x: -box, y: -box },
      { x: box, y: -box },
      { x: box, y: box },
      { x: -box, y: box },
    ];

    // Clip against all nearby periodic neighbors
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx === 0 && dz === 0) continue;
        let ngx = gx + dx;
        let ngz = gz + dz;
        let wrapX = 0;
        let wrapZ = 0;
        if (ngx < 0) {
          ngx += CELLS_PER_AXIS;
          wrapX = -TILE_SIZE;
        } else if (ngx >= CELLS_PER_AXIS) {
          ngx -= CELLS_PER_AXIS;
          wrapX = TILE_SIZE;
        }
        if (ngz < 0) {
          ngz += CELLS_PER_AXIS;
          wrapZ = -TILE_SIZE;
        } else if (ngz >= CELLS_PER_AXIS) {
          ngz -= CELLS_PER_AXIS;
          wrapZ = TILE_SIZE;
        }

        const nb = seeds[ngz * CELLS_PER_AXIS + ngx];
        const rx = nb.x + wrapX - s.x;
        const ry = nb.y + wrapZ - s.y;
        const distSq = rx * rx + ry * ry;
        poly = clipPolygonHalfPlane(poly, rx, ry, 0.5 * distSq);
      }
    }

    // Ensure CCW winding & compute centroid
    let cx = 0;
    let cy = 0;
    for (const v of poly) {
      cx += v.x;
      cy += v.y;
    }
    cx /= Math.max(1, poly.length);
    cy /= Math.max(1, poly.length);

    // Re-center polygon around its true centroid and apply subtle hairline fracture seam gap
    let maxR = 1.0;
    const localPoly: Vec2[] = [];
    for (const v of poly) {
      const lx = v.x - cx;
      const ly = v.y - cy;
      const d = Math.hypot(lx, ly);
      const shrink = d > 0.3 ? (d - 0.065) / d : 0.94;
      const fx = lx * shrink;
      const fy = ly * shrink;
      maxR = Math.max(maxR, Math.hypot(fx, fy));
      localPoly.push({ x: fx, y: fy });
    }

    // Verify positive area (CCW in XY -> becomes CW/CCW when mapped to XZ, handle in mesh builder)
    centroids.push({ x: s.x + cx, y: s.y + cy });
    polygons.push(localPoly);
    radii.push(maxR);
  }

  return { centroids, polygons, radii };
}

/**
 * Builds a thick beveled 3D polygonal Arctic ice slab geometry from a 2D convex polygon.
 * Top face: crisp snow-white; Bevel lip: translucent icy cyan; Vertical walls: fractured turquoise-blue;
 * Submerged underside: deep glacial teal.
 */
function buildPolygonalIceSlabGeometry(poly: Vec2[], seedVal: number): THREE.BufferGeometry {
  const rand = seededRand(seedVal);
  const n = poly.length;

  // Compute signed area in XZ plane (x = p.x, z = p.y)
  let area2 = 0;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    area2 += a.x * b.y - b.x * a.y;
  }
  // If area2 < 0, reverse so vertices are strictly CCW in (x, y) -> (x, z)
  const pts = area2 < 0 ? [...poly].reverse() : poly;

  const yTop = 0.44 + (rand() - 0.5) * 0.08;
  const yShoulder = 0.30;
  const yBottom = -0.68;

  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];

  const pushVert = (x: number, y: number, z: number, r: number, g: number, b: number, u: number, v: number) => {
    pos.push(x, y, z);
    col.push(r, g, b);
    uv.push(u, v);
  };

  // Slight natural tint variation per slab
  const snowTint = 0.94 + rand() * 0.06;
  const topR = 0.90 * snowTint;
  const topG = 0.95 * snowTint;
  const topB = 0.99 * snowTint;

  // Inner beveled snow vertices (slightly inset toward center)
  const inner: Vec2[] = pts.map((p) => {
    const d = Math.hypot(p.x, p.y);
    const scale = d > 0.35 ? (d - 0.16) / d : 0.85;
    return { x: p.x * scale, y: p.y * scale };
  });

  // 1. TOP SNOW FACE (Fan from center (0, yTop + slight dome, 0))
  // Note: in Three.js XZ plane, going clockwise in (x,z) points normal +Y; since pts is CCW in (x,z),
  // triangle (center, b, a) has normal +Y!
  const centerDomeY = yTop + 0.05 + rand() * 0.05;
  for (let i = 0; i < n; i++) {
    const a = inner[i];
    const b = inner[(i + 1) % n];
    pushVert(0, centerDomeY, 0, topR, topG, topB, 0.5, 0.5);
    pushVert(b.x, yTop, b.y, topR * 0.98, topG * 0.99, topB, 0.5 + b.x * 0.14, 0.5 + b.y * 0.14);
    pushVert(a.x, yTop, a.y, topR * 0.98, topG * 0.99, topB, 0.5 + a.x * 0.14, 0.5 + a.y * 0.14);
  }

  // 2. UPPER BEVEL CHAMFER (Translucent snow-to-glacial-blue transition)
  const bevR = 0.64;
  const bevG = 0.87;
  const bevB = 0.97;
  for (let i = 0; i < n; i++) {
    const ia = inner[i];
    const ib = inner[(i + 1) % n];
    const oa = pts[i];
    const ob = pts[(i + 1) % n];

    // Quad (ia, ib, ob, oa) split into two triangles with outward-upward normal
    pushVert(ia.x, yTop, ia.y, topR * 0.95, topG * 0.97, topB, 0.2, 0.9);
    pushVert(ib.x, yTop, ib.y, topR * 0.95, topG * 0.97, topB, 0.8, 0.9);
    pushVert(ob.x, yShoulder, ob.y, bevR, bevG, bevB, 0.8, 0.65);

    pushVert(ia.x, yTop, ia.y, topR * 0.95, topG * 0.97, topB, 0.2, 0.9);
    pushVert(ob.x, yShoulder, ob.y, bevR, bevG, bevB, 0.8, 0.65);
    pushVert(oa.x, yShoulder, oa.y, bevR, bevG, bevB, 0.2, 0.65);
  }

  // 3. VERTICAL FRACTURED GLACIAL-BLUE SIDE WALLS
  const wallTopR = 0.42;
  const wallTopG = 0.78;
  const wallTopB = 0.94;
  const wallBotR = 0.10;
  const wallBotG = 0.40;
  const wallBotB = 0.58;

  for (let i = 0; i < n; i++) {
    const oa = pts[i];
    const ob = pts[(i + 1) % n];

    // Outward normal for CCW polygon in XZ: (oa -> ob) has outward normal (ob.y - oa.y, 0, -(ob.x - oa.x))
    // Triangle (oa_top, ob_top, ob_bot) -> cross(ob_top-oa_top, ob_bot-oa_top) points outward!
    pushVert(oa.x, yShoulder, oa.y, wallTopR, wallTopG, wallTopB, 0.0, 0.65);
    pushVert(ob.x, yShoulder, ob.y, wallTopR, wallTopG, wallTopB, 1.0, 0.65);
    pushVert(ob.x, yBottom, ob.y, wallBotR, wallBotG, wallBotB, 1.0, 0.0);

    pushVert(oa.x, yShoulder, oa.y, wallTopR, wallTopG, wallTopB, 0.0, 0.65);
    pushVert(ob.x, yBottom, ob.y, wallBotR, wallBotG, wallBotB, 1.0, 0.0);
    pushVert(oa.x, yBottom, oa.y, wallBotR, wallBotG, wallBotB, 0.0, 0.0);
  }

  // 4. SUBMERGED GLACIAL UNDERSIDE (Visible when floes flip onto their edges!)
  const botR = 0.08;
  const botG = 0.34;
  const botB = 0.52;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    // Normal points -Y
    pushVert(0, yBottom - 0.08, 0, botR, botG, botB, 0.5, 0.5);
    pushVert(a.x, yBottom, a.y, botR * 1.15, botG * 1.15, botB * 1.12, 0.5 + a.x * 0.14, 0.5 + a.y * 0.14);
    pushVert(b.x, yBottom, b.y, botR * 1.15, botG * 1.15, botB * 1.12, 0.5 + b.x * 0.14, 0.5 + b.y * 0.14);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Real-Time Polygonal Pack-Ice Fracture, Pressure Ridge & Damped Buoyancy Wake System.
 */
export class IceFieldSystem {
  public readonly root = new THREE.Group();

  private readonly centroids: Vec2[];
  private readonly cellRadii: number[];
  private readonly cellMeshes: THREE.InstancedMesh[] = [];
  private readonly iceMaterial: THREE.MeshStandardMaterial;

  // Tile grid tracking (world tile integer coords for each of the 25 active tiles)
  private readonly tileCoordsX = new Int32Array(TOTAL_TILES);
  private readonly tileCoordsZ = new Int32Array(TOTAL_TILES);
  private centerTileX = 0;
  private centerTileZ = 0;

  // All 2,025 dynamic Voronoi ice slabs
  private readonly slabs: SlabBody[] = [];

  // Distant horizon ice-pack skirt (bridges active 225x225 Voronoi field out to horizon)
  private readonly horizonSkirt: THREE.Mesh;

  // Extra jagged pressure-ridge crest hummock boulders (spawned during Key 2 / Space)
  private readonly ridgeBoulders: RidgeBoulder[] = [];
  private readonly ridgeBoulderMesh: THREE.InstancedMesh;
  private readonly maxRidgeBoulders = 90;

  // Active pressure ridge world anchor (for HUD distance readout)
  public activeRidgePos: THREE.Vector3 | null = null;
  public totalBrokenFloes = 0;
  public currentIceThicknessM = 1.4;

  // Scratch objects to avoid per-frame GC allocations
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();

  constructor() {
    const { centroids, polygons, radii } = buildPeriodicVoronoiCells();
    this.centroids = centroids;
    this.cellRadii = radii;

    const { bumpMap, roughnessMap } = createIceSurfaceTextures();

    this.iceMaterial = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      bumpMap,
      bumpScale: 0.14,
      roughnessMap,
      roughness: 0.56,
      metalness: 0.05,
    });

    // Build 81 InstancedMeshes (one per unique periodic Voronoi cell polygon), 25 instances each
    for (let c = 0; c < CELLS_PER_TILE; c++) {
      const geo = buildPolygonalIceSlabGeometry(polygons[c], 7000 + c * 31);
      const im = new THREE.InstancedMesh(geo, this.iceMaterial, TOTAL_TILES);
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      this.cellMeshes.push(im);
      this.root.add(im);
    }

    // Initialize 5x5 tile grid & 2,025 slab physics bodies
    for (let tz = -TILE_GRID_RADIUS; tz <= TILE_GRID_RADIUS; tz++) {
      for (let tx = -TILE_GRID_RADIUS; tx <= TILE_GRID_RADIUS; tx++) {
        const tileIdx = (tz + TILE_GRID_RADIUS) * TILES_PER_AXIS + (tx + TILE_GRID_RADIUS);
        this.tileCoordsX[tileIdx] = tx;
        this.tileCoordsZ[tileIdx] = tz;

        for (let c = 0; c < CELLS_PER_TILE; c++) {
          const slab: SlabBody = {
            tileIdx,
            cellIdx: c,
            state: SLAB_INTACT,
            restX: 0,
            restZ: 0,
            x: 0,
            y: 0,
            z: 0,
            vx: 0,
            vy: 0,
            vz: 0,
            rx: 0,
            ry: 0,
            rz: 0,
            avx: 0,
            avy: 0,
            avz: 0,
            thicknessScale: 1.0,
            baseThickness: 1.0,
            radius: this.cellRadii[c],
            buoyPhase: (tileIdx * 13 + c * 7) * 0.37,
            stress: 0,
            impactCooldown: 0,
          };
          this.slabs.push(slab);
          this.resetSlabForTile(slab, tx, tz);
        }
      }
    }

    for (let c = 0; c < CELLS_PER_TILE; c++) {
      const ic = this.cellMeshes[c].instanceColor;
      if (ic) ic.needsUpdate = true;
    }

    // Carve an initial open-water channel behind the ship's starting position so the scene immediately reads cleanly!
    this.carveInitialStartingChannel();

    // Distant Arctic ice-shelf horizon skirt (hollow square ring around the active Voronoi grid)
    const outerR = 740;
    const innerHalf = TILE_SIZE * (TILE_GRID_RADIUS + 0.46);
    const skirtShape = new THREE.Shape();
    skirtShape.moveTo(-outerR, -outerR);
    skirtShape.lineTo(outerR, -outerR);
    skirtShape.lineTo(outerR, outerR);
    skirtShape.lineTo(-outerR, outerR);
    skirtShape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-innerHalf, -innerHalf);
    hole.lineTo(innerHalf, -innerHalf);
    hole.lineTo(innerHalf, innerHalf);
    hole.lineTo(-innerHalf, innerHalf);
    hole.closePath();
    skirtShape.holes.push(hole);

    const skirtGeo = new THREE.ShapeGeometry(skirtShape, 4);
    skirtGeo.rotateX(-Math.PI * 0.5);
    const skirtMat = new THREE.MeshStandardMaterial({
      color: '#dceaf6',
      bumpMap,
      bumpScale: 0.2,
      roughness: 0.72,
      metalness: 0.04,
    });
    this.horizonSkirt = new THREE.Mesh(skirtGeo, skirtMat);
    this.horizonSkirt.position.y = 0.24;
    this.horizonSkirt.receiveShadow = true;
    this.root.add(this.horizonSkirt);

    // Pressure-Ridge Jagged Ice Hummock Boulders InstancedMesh
    const boulderGeo = new THREE.DodecahedronGeometry(1.0, 0);
    // Slightly flatten and facet boulders
    const bPos = boulderGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const vx = bPos.getX(i);
      const vy = bPos.getY(i);
      const vz = bPos.getZ(i);
      const jitter = 0.82 + 0.36 * Math.abs(Math.sin(vx * 4.1 + vy * 3.7 + vz * 2.9));
      bPos.setXYZ(i, vx * jitter, vy * jitter * 0.85, vz * jitter);
    }
    boulderGeo.computeVertexNormals();

    const boulderMat = new THREE.MeshStandardMaterial({
      color: '#bfe8f8',
      roughness: 0.34,
      metalness: 0.08,
      flatShading: true,
    });
    this.ridgeBoulderMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, this.maxRidgeBoulders);
    this.ridgeBoulderMesh.castShadow = true;
    this.ridgeBoulderMesh.receiveShadow = true;
    this.ridgeBoulderMesh.frustumCulled = false;

    for (let i = 0; i < this.maxRidgeBoulders; i++) {
      this.ridgeBoulders.push({
        active: false,
        x: 0,
        y: -30,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        avx: 0,
        avy: 0,
        avz: 0,
        sx: 1,
        sy: 1,
        sz: 1,
        broken: false,
      });
      this.tmpMatrix.makeTranslation(0, -50, 0);
      this.ridgeBoulderMesh.setMatrixAt(i, this.tmpMatrix);
    }
    this.ridgeBoulderMesh.instanceMatrix.needsUpdate = true;
    this.root.add(this.ridgeBoulderMesh);

    this.syncAllMatrices();
  }

  private resetSlabForTile(slab: SlabBody, tileX: number, tileZ: number): void {
    const c = this.centroids[slab.cellIdx];
    const wx = tileX * TILE_SIZE + c.x - TILE_SIZE * 0.5;
    const wz = tileZ * TILE_SIZE + c.y - TILE_SIZE * 0.5;

    // Deterministic organic thickness variation across the Arctic ice pack (0.85m .. 1.55m)
    const hash = Math.abs(Math.sin(wx * 0.071 + wz * 0.093) * 43758.5453) % 1;
    const thickness = 0.85 + hash * 0.65;

    slab.state = SLAB_INTACT;
    slab.restX = wx;
    slab.restZ = wz;
    slab.x = wx;
    slab.y = 0;
    slab.z = wz;
    slab.vx = 0;
    slab.vy = 0;
    slab.vz = 0;
    slab.rx = 0;
    slab.ry = 0;
    slab.rz = 0;
    slab.avx = 0;
    slab.avy = 0;
    slab.avz = 0;
    slab.thicknessScale = thickness;
    slab.baseThickness = thickness;
    slab.stress = 0;
    slab.impactCooldown = 0;

    // Normal pack-ice color
    this.tmpColor.setRGB(0.95 + hash * 0.05, 0.98 + hash * 0.02, 1.0);
    this.cellMeshes[slab.cellIdx].setColorAt(slab.tileIdx, this.tmpColor);
  }

  private carveInitialStartingChannel(): void {
    // Ship starts at (0,0) heading +Z. Push slabs behind bow (z < 12) aside into a realistic already-broken wake!
    for (const slab of this.slabs) {
      if (slab.z < 11.5 && slab.z > -95 && Math.abs(slab.x) < 8.5) {
        const side = slab.x >= 0 ? 1 : -1;
        slab.state = SLAB_BROKEN;
        slab.x += side * (6.2 + Math.abs(Math.sin(slab.z * 0.4)) * 3.8);
        slab.y = -0.18 + Math.sin(slab.z * 0.3) * 0.16;
        slab.rz = -side * (0.28 + Math.abs(Math.cos(slab.z * 0.6)) * 0.55);
        slab.rx = Math.sin(slab.x * 0.9) * 0.25;
        slab.ry = Math.sin(slab.z * 0.7) * 0.4;
      }
    }
  }

  /**
   * Spawns a dramatic multi-meter Thick Pressure Ridge directly ahead of the icebreaker's current bow!
   * Invoked on Key 2 or Space (Full Reactor Ramming Surge).
   */
  public spawnPressureRidgeAhead(shipX: number, shipZ: number, heading: number): void {
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const rightX = fwdZ;
    const rightZ = -fwdX;

    const ridgeCenterDist = 29.0;
    const rcx = shipX + fwdX * ridgeCenterDist;
    const rcz = shipZ + fwdZ * ridgeCenterDist;
    this.activeRidgePos = new THREE.Vector3(rcx, 0, rcz);

    // Elevate and compress intact Voronoi slabs along a curving ridge band 20m..39m ahead
    for (const slab of this.slabs) {
      const dx = slab.x - shipX;
      const dz = slab.z - shipZ;
      const localZ = dx * fwdX + dz * fwdZ;
      const localX = dx * rightX + dz * rightZ;

      // Gently curving natural Arctic compression ridge arc
      const curveOffset = Math.sin(localX * 0.085) * 4.5;
      const distFromCrest = Math.abs(localZ - (ridgeCenterDist + curveOffset));

      if (slab.state !== SLAB_BROKEN && distFromCrest < 10.5 && Math.abs(localX) < 42.0) {
        const crestFactor = Math.max(0, 1.0 - distFromCrest / 10.5);
        slab.state = SLAB_RIDGE;
        slab.thicknessScale = 1.9 + crestFactor * 2.45;
        slab.y = 0.28 + crestFactor * 0.85;
        // Jagged compression buckling tilts on the ridge slabs
        const hash = Math.sin(slab.restX * 1.7 + slab.restZ * 2.3);
        slab.rx = (hash * 0.28 + 0.16) * crestFactor;
        slab.rz = Math.cos(slab.restX * 2.1) * 0.32 * crestFactor;
        slab.ry = hash * 0.12;

        // Crystalline compressed blue-turquoise glacier ridge tint
        this.tmpColor.setRGB(
          0.74 + (1 - crestFactor) * 0.2,
          0.93 + (1 - crestFactor) * 0.06,
          1.0
        );
        this.cellMeshes[slab.cellIdx].setColorAt(slab.tileIdx, this.tmpColor);
        const ic = this.cellMeshes[slab.cellIdx].instanceColor;
        if (ic) ic.needsUpdate = true;
      }
    }

    // Pile jagged ice hummock ridge boulders right along the crest for dramatic shattering!
    for (let i = 0; i < this.maxRidgeBoulders; i++) {
      const b = this.ridgeBoulders[i];
      const lateral = ((i / this.maxRidgeBoulders) - 0.5) * 54.0 + (Math.random() - 0.5) * 3.0;
      const curveOffset = Math.sin(lateral * 0.085) * 4.5;
      const along = ridgeCenterDist + curveOffset + (Math.random() - 0.5) * 8.5;

      b.active = true;
      b.broken = false;
      b.x = shipX + fwdX * along + rightX * lateral;
      b.z = shipZ + fwdZ * along + rightZ * lateral;
      const centerBoost = Math.max(0.4, 1.0 - Math.abs(lateral) / 30.0);
      b.sx = 1.1 + Math.random() * 1.65 * centerBoost;
      b.sy = 0.9 + Math.random() * 1.75 * centerBoost;
      b.sz = 1.1 + Math.random() * 1.65 * centerBoost;
      b.y = 0.7 + b.sy * 0.55;
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      b.rx = Math.random() * Math.PI;
      b.ry = Math.random() * Math.PI;
      b.rz = Math.random() * Math.PI;
      b.avx = 0;
      b.avy = 0;
      b.avz = 0;
    }
  }

  /**
   * Seamless infinite-world tile recycling: keeps the 5x5 Voronoi tile grid centered on the ship.
   */
  private recycleTilesAroundShip(shipX: number, shipZ: number): void {
    const newCenterX = Math.round(shipX / TILE_SIZE);
    const newCenterZ = Math.round(shipZ / TILE_SIZE);
    if (newCenterX === this.centerTileX && newCenterZ === this.centerTileZ) {
      return;
    }

    this.centerTileX = newCenterX;
    this.centerTileZ = newCenterZ;

    // Recycle any tile that fell outside [center - R .. center + R] to the opposite edge
    for (let tileIdx = 0; tileIdx < TOTAL_TILES; tileIdx++) {
      let tx = this.tileCoordsX[tileIdx];
      let tz = this.tileCoordsZ[tileIdx];
      let wrapped = false;

      while (tx < newCenterX - TILE_GRID_RADIUS) {
        tx += TILES_PER_AXIS;
        wrapped = true;
      }
      while (tx > newCenterX + TILE_GRID_RADIUS) {
        tx -= TILES_PER_AXIS;
        wrapped = true;
      }
      while (tz < newCenterZ - TILE_GRID_RADIUS) {
        tz += TILES_PER_AXIS;
        wrapped = true;
      }
      while (tz > newCenterZ + TILE_GRID_RADIUS) {
        tz -= TILES_PER_AXIS;
        wrapped = true;
      }

      if (wrapped) {
        this.tileCoordsX[tileIdx] = tx;
        this.tileCoordsZ[tileIdx] = tz;
        const start = tileIdx * CELLS_PER_TILE;
        for (let c = 0; c < CELLS_PER_TILE; c++) {
          this.resetSlabForTile(this.slabs[start + c], tx, tz);
        }
        for (let c = 0; c < CELLS_PER_TILE; c++) {
          const ic = this.cellMeshes[c].instanceColor;
          if (ic) ic.needsUpdate = true;
        }
      }
    }

    // Move outer horizon ice skirt to stay centered on the active Voronoi grid
    this.horizonSkirt.position.x = newCenterX * TILE_SIZE;
    this.horizonSkirt.position.z = newCenterZ * TILE_SIZE;
  }

  /**
   * Main physics step:
   * - Pre-fracture stress heave ahead of bow
   * - Real-time bow cleaving, lifting/tilting floes onto their edges, lateral hull push
   * - Damped Archimedes buoyancy bobbing & wake channel dispersion
   * - Returns ship pitch/roll/heave recoil impulses + world impact events for spray/shards/audio!
   */
  public update(
    time: number,
    dt: number,
    shipX: number,
    shipZ: number,
    heading: number,
    shipSpeed: number,
    rammingFactor: number
  ): {
    pitchImpulse: number;
    rollImpulse: number;
    heaveImpulse: number;
    impacts: ImpactEvent[];
  } {
    this.recycleTilesAroundShip(shipX, shipZ);

    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    // In ship local frame: +X is Port (left), -X is Starboard (right)
    // Wait: let's match Three.js rotation.y = heading:
    // Local (1, 0, 0) rotated by +heading around Y -> (cos(heading), 0, -sin(heading))!
    const portX = Math.cos(heading);
    const portZ = -Math.sin(heading);

    let pitchImpulse = 0;
    let rollImpulse = 0;
    let heaveImpulse = 0;
    const impacts: ImpactEvent[] = [];

    let thicknessSum = 0;
    let thicknessCount = 0;

    // Clear active ridge indicator once the ship has smashed well past it
    if (this.activeRidgePos) {
      const rdx = this.activeRidgePos.x - shipX;
      const rdz = this.activeRidgePos.z - shipZ;
      const ridgeAhead = rdx * fwdX + rdz * fwdZ;
      if (ridgeAhead < -28) {
        this.activeRidgePos = null;
      }
    }

    const absSpeed = Math.max(2.0, Math.abs(shipSpeed));
    const wakeWiden = rammingFactor * 2.1;

    for (let i = 0; i < this.slabs.length; i++) {
      const s = this.slabs[i];
      if (s.impactCooldown > 0) s.impactCooldown -= dt;

      // Transform slab position into ship-local coordinates (localX = port, localZ = forward)
      const dx = s.x - shipX;
      const dz = s.z - shipZ;
      const distSq = dx * dx + dz * dz;

      // Fast skip for far intact slabs (still gentle ocean breathe)
      if (s.state === SLAB_INTACT && distSq > 1100) {
        s.y = Math.sin(time * 0.65 + s.buoyPhase) * 0.025;
        continue;
      }

      const localZ = dx * fwdX + dz * fwdZ;
      const localX = dx * portX + dz * portZ;

      // Sample ice thickness ahead of bow for live HUD telemetry
      if (localZ > 14 && localZ < 34 && Math.abs(localX) < 10) {
        thicknessSum += s.thicknessScale * 1.15;
        thicknessCount++;
      }

      // 1. PRE-FRACTURE BOW STRESS CONE (just ahead of the spoon stem: z in 17..26)
      if (s.state !== SLAB_BROKEN && localZ > HULL_BOW_Z - 2.0 && localZ < HULL_BOW_Z + 8.5) {
        const coneWidth = 5.5 + (localZ - HULL_BOW_Z + 2.0) * 0.45 + wakeWiden;
        if (Math.abs(localX) < coneWidth) {
          const proximity = 1.0 - (localZ - (HULL_BOW_Z - 2.0)) / 10.5;
          s.stress = Math.min(1.0, s.stress + dt * (1.8 + absSpeed * 0.35) * proximity);
          // Ice plate subtly buckles downward under bow pressure wave right before cracking!
          const buckle = s.stress * 0.22;
          if (s.state === SLAB_INTACT) {
            s.y = -buckle * 0.6;
            const sideSign = localX >= 0 ? 1 : -1;
            s.rz = sideSign * buckle * 0.35;
            s.rx = -buckle * 0.28;
          }
        }
      }

      // 2. HULL ENVELOPE COLLISION & ICE-KNIFE CLEAVING
      if (localZ > HULL_STERN_Z - 1.5 && localZ < HULL_BOW_Z + 2.4) {
        const hullHalfW = getHullHalfBeam(
          THREE.MathUtils.clamp(localZ, HULL_STERN_Z, HULL_BOW_Z),
          0.75
        );
        const effectiveW = hullHalfW + s.radius * 0.56 + 0.55 + (localZ > 6 ? wakeWiden * 0.65 : wakeWiden * 0.35);

        if (Math.abs(localX) < effectiveW) {
          const wasIntact = s.state !== SLAB_BROKEN;
          const isRidge = s.state === SLAB_RIDGE;
          const sideSign = localX >= 0 ? 1 : -1;
          const penetration = effectiveW - Math.abs(localX);

          // Outward push direction in world space (angled forward-and-outward at the bow)
          const bowZone = localZ > 6.5;
          const pushLat = (bowZone ? 1.0 : 0.85) * sideSign;
          const pushFwd = bowZone ? 0.34 : -0.06;
          const worldPushX = portX * pushLat + fwdX * pushFwd;
          const worldPushZ = portZ * pushLat + fwdZ * pushFwd;

          if (wasIntact) {
            s.state = SLAB_BROKEN;
            this.totalBrokenFloes++;

            // Forceful fracture impulse!
            const speedBoost = 0.55 + absSpeed * 0.14 + rammingFactor * 0.68;
            const ridgeBoost = isRidge ? 1.55 : 1.0;

            s.vx += worldPushX * (4.6 + Math.random() * 2.6) * speedBoost * ridgeBoost;
            s.vz += worldPushZ * (4.6 + Math.random() * 2.6) * speedBoost * ridgeBoost;
            // Spoon bow pushes inner edge down then pops floe upward onto its edge!
            s.vy += (isRidge ? 2.1 : -1.1 + Math.random() * 2.2) * speedBoost;

            // Dramatic Edge-Tilt angular impulse so broken 3D floes visibly flip onto their sides (35-80 deg)!
            const tiltTorque = (2.2 + Math.random() * 2.6) * speedBoost;
            // Roll around forward axis lifts inner edge & exposes bright cyan side/keel
            s.avx += fwdZ * sideSign * tiltTorque * 0.75 + (Math.random() - 0.5) * 1.8;
            s.avz += -fwdX * sideSign * tiltTorque * 0.75 + (Math.random() - 0.5) * 1.8;
            s.avy += sideSign * (0.9 + Math.random() * 1.4);

            // Impart physical recoil onto the 33,000-ton vessel
            const impactPower = (0.35 + s.thicknessScale * 0.25) * (isRidge ? 2.1 : 1.0) * (0.65 + rammingFactor * 0.55);
            if (bowZone) {
              pitchImpulse += impactPower * 0.048; // Bow rides up onto ice slab!
              heaveImpulse += impactPower * 0.08;
              rollImpulse += -sideSign * impactPower * 0.032;
            } else {
              rollImpulse += -sideSign * impactPower * 0.015;
            }

            if (s.impactCooldown <= 0) {
              s.impactCooldown = 0.35;
              impacts.push({
                x: s.x,
                y: Math.max(0.3, s.y + 0.4),
                z: s.z,
                nx: worldPushX,
                nz: worldPushZ,
                intensity: THREE.MathUtils.clamp(impactPower * 0.85, 0.25, 1.45),
                isRidge,
              });
            }
          }

          // Continuous hull sliding clearance so broken floes never clip inside the ship hull!
          const nudge = Math.min(penetration * 0.52, 2.2);
          s.x += portX * sideSign * nudge;
          s.z += portZ * sideSign * nudge;
          s.vx += worldPushX * (2.8 + absSpeed * 0.45) * dt * 6.5;
          s.vz += worldPushZ * (2.8 + absSpeed * 0.45) * dt * 6.5;
          // Scrape roll torque along hull shoulder
          s.avz += -sideSign * 1.8 * dt;
        }
      }

      // 3. STERN PROPELLER WASH TURBULENCE (pushes trailing floes gently outward & astern)
      if (s.state === SLAB_BROKEN && localZ < HULL_STERN_Z && localZ > HULL_STERN_Z - 32.0) {
        if (Math.abs(localX) < 11.0) {
          const washDecay = 1.0 - (HULL_STERN_Z - localZ) / 32.0;
          const sideSign = localX >= 0 ? 1 : -1;
          const washForce = washDecay * (1.2 + rammingFactor * 1.8) * dt;
          s.vx += (portX * sideSign * 1.6 - fwdX * 0.7) * washForce;
          s.vz += (portZ * sideSign * 1.6 - fwdZ * 0.7) * washForce;
          s.vy += Math.sin(time * 4.5 + s.buoyPhase) * washDecay * 1.4 * dt;
        }
      }

      // 4. DAMPED ARCHIMEDES BUOYANCY & WATER DRAG FOR BROKEN FLOES
      if (s.state === SLAB_BROKEN) {
        // Wave swell height
        const waveY =
          Math.sin(s.x * 0.14 + time * 1.35 + s.buoyPhase) * 0.14 +
          Math.cos(s.z * 0.12 - time * 1.1) * 0.1;

        // Buoyant equilibrium sits slightly lower than intact shelf, bobbing gently in dark water
        const targetY = waveY - 0.12 * Math.min(1.5, s.thicknessScale);
        const buoyK = 6.2;
        const buoyDamp = 2.4;
        const ay = (targetY - s.y) * buoyK - s.vy * buoyDamp;
        s.vy += ay * dt;

        // Hydrodynamic water drag
        const drag = Math.exp(-1.55 * dt);
        s.vx *= drag;
        s.vz *= drag;

        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;

        // Clamp vertical plunge/pop
        s.y = THREE.MathUtils.clamp(s.y, -1.6, 2.8);

        // Rotational righting torque (partial righting so many displaced floes stay dramatically tilted/rafted at 15-45 deg!)
        const restTiltX = Math.sin(s.buoyPhase * 2.1) * 0.24;
        const restTiltZ = Math.cos(s.buoyPhase * 1.7) * 0.32;
        s.avx += ((restTiltX - s.rx) * 2.6 - s.avx * 1.85) * dt;
        s.avz += ((restTiltZ - s.rz) * 2.6 - s.avz * 1.85) * dt;
        s.avy *= Math.exp(-1.6 * dt);

        s.rx += s.avx * dt;
        s.ry += s.avy * dt;
        s.rz += s.avz * dt;

        // Prevent wild perpetual spinning while allowing dramatic 85-degree edge-flips
        s.rx = THREE.MathUtils.clamp(s.rx, -1.48, 1.48);
        s.rz = THREE.MathUtils.clamp(s.rz, -1.48, 1.48);
      }
    }

    // 5. UPDATE PRESSURE RIDGE CREST BOULDERS (Shatter & fly when struck by bow!)
    let bouldersChanged = false;
    for (let i = 0; i < this.maxRidgeBoulders; i++) {
      const b = this.ridgeBoulders[i];
      if (!b.active) continue;
      bouldersChanged = true;

      const dx = b.x - shipX;
      const dz = b.z - shipZ;
      const localZ = dx * fwdX + dz * fwdZ;
      const localX = dx * portX + dz * portZ;

      if (!b.broken && localZ > HULL_STERN_Z && localZ < HULL_BOW_Z + 3.0) {
        const hw = getHullHalfBeam(THREE.MathUtils.clamp(localZ, HULL_STERN_Z, HULL_BOW_Z), 0.8) + 2.2;
        if (Math.abs(localX) < hw) {
          b.broken = true;
          const sideSign = localX >= 0 ? 1 : -1;
          const boost = 1.0 + rammingFactor * 0.9;
          b.vx = (portX * sideSign * (7.5 + Math.random() * 6.5) + fwdX * (3.5 + Math.random() * 5.0)) * boost;
          b.vz = (portZ * sideSign * (7.5 + Math.random() * 6.5) + fwdZ * (3.5 + Math.random() * 5.0)) * boost;
          b.vy = (5.5 + Math.random() * 6.5) * boost;
          b.avx = (Math.random() - 0.5) * 6.5;
          b.avy = (Math.random() - 0.5) * 6.5;
          b.avz = (Math.random() - 0.5) * 6.5;

          pitchImpulse += 0.065 * boost;
          heaveImpulse += 0.11 * boost;
          rollImpulse += -sideSign * 0.04;

          impacts.push({
            x: b.x,
            y: b.y + 0.5,
            z: b.z,
            nx: portX * sideSign,
            nz: portZ * sideSign,
            intensity: 1.4,
            isRidge: true,
          });
        }
      }

      if (b.broken) {
        if (b.y > 0.15) {
          b.vy -= 14.5 * dt; // Gravity airborne arc
        } else {
          // Splash into cold water with damped buoyancy
          const ay = (-0.25 - b.y) * 7.0 - b.vy * 3.0;
          b.vy += ay * dt;
          const drag = Math.exp(-2.2 * dt);
          b.vx *= drag;
          b.vz *= drag;
          b.avx *= drag;
          b.avy *= drag;
          b.avz *= drag;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        b.rx += b.avx * dt;
        b.ry += b.avy * dt;
        b.rz += b.avz * dt;
      }

      // Deactivate if far behind ship
      if (dx * dx + dz * dz > 140 * 140) {
        b.active = false;
        this.tmpMatrix.makeTranslation(0, -50, 0);
        this.ridgeBoulderMesh.setMatrixAt(i, this.tmpMatrix);
      } else {
        this.tmpPos.set(b.x, b.y, b.z);
        this.tmpEuler.set(b.rx, b.ry, b.rz);
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.set(b.sx, b.sy, b.sz);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.ridgeBoulderMesh.setMatrixAt(i, this.tmpMatrix);
      }
    }
    if (bouldersChanged) {
      this.ridgeBoulderMesh.instanceMatrix.needsUpdate = true;
    }

    // Smooth telemetry ice thickness readout
    if (thicknessCount > 0) {
      const targetThick = thicknessSum / thicknessCount;
      this.currentIceThicknessM = THREE.MathUtils.lerp(this.currentIceThicknessM, targetThick, Math.min(1, dt * 3.0));
    }

    this.syncAllMatrices();

    return {
      pitchImpulse: Math.min(0.24, pitchImpulse),
      rollImpulse: THREE.MathUtils.clamp(rollImpulse, -0.16, 0.16),
      heaveImpulse: Math.min(0.45, heaveImpulse),
      impacts,
    };
  }

  private syncAllMatrices(): void {
    for (let i = 0; i < this.slabs.length; i++) {
      const s = this.slabs[i];
      this.tmpPos.set(s.x, s.y, s.z);
      this.tmpEuler.set(s.rx, s.ry, s.rz);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(1.0, s.thicknessScale, 1.0);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.cellMeshes[s.cellIdx].setMatrixAt(s.tileIdx, this.tmpMatrix);
    }
    for (let c = 0; c < CELLS_PER_TILE; c++) {
      this.cellMeshes[c].instanceMatrix.needsUpdate = true;
    }
  }
}
