import * as THREE from 'three';
import {
  BodyDeformParams,
  evalDeformedSurfaceFrameCPU,
  getPufferGroundRadius,
} from './pufferDeform';
import {
  applyPaletteToUniforms,
  createAirSacMaterial,
  createCrystalSpineMaterial,
  createGossamerFinMaterial,
  createJellyBodyMaterial,
  createLiquidEyeMaterial,
  createSharedPufferUniforms,
  createWireframeMaterial,
  PufferShaderUniforms,
} from './pufferShaders';
import { ColourwayPalette } from './types';

interface SpineSite {
  dir: THREE.Vector3;
  isBelly: number; // 0 dorsal, 1 belly
  lengthBias: number; // natural size variation
  stagger: number; // smooth erection threshold
  phaseOffset: number;
  currentErect: number;
  erectVel: number;
}

export interface PufferExpressionState {
  blink: number; // 0 open, 1 closed
  indignant: number; // 0..1 grumpy-cute puffed tilt
  happy: number; // 0..1 joyful ^ ^ eyes
  mouthOpen: number; // 0 resting "o", 1 wide gulp "O"
  mouthPurse: number; // 0..1 deflate "pffft!" pucker
  mouthMunch: number; // 0..1 chewing motion
  finSpeed: number; // current flutter frequency multiplier
  finPhase: number; // accumulated flutter phase
}

/**
 * Creates a smooth unit sphere with poles aligned along +Z (mouth) and -Z (tail),
 * keeping clean pinch-free quad rings across the forehead, dorsal back, cheeks, and belly.
 */
function createAnteriorAlignedUnitSphere(widthSegs = 96, heightSegs = 64): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, widthSegs, heightSegs);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/**
 * Creates a sculpted soft gummy-crystal spine geometry (height 0..1 along +Y)
 * with flared concave dimple base and glossy rounded bead tip.
 */
function createSoftCrystalSpineGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.32, 0.09),
    new THREE.Vector2(0.22, 0.24),
    new THREE.Vector2(0.16, 0.48),
    new THREE.Vector2(0.115, 0.72),
    new THREE.Vector2(0.082, 0.88),
    new THREE.Vector2(0.052, 0.96),
    new THREE.Vector2(0.0, 1.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a delicate curved fan fin sheet where uv.x goes 0 (root) -> 1 (scalloped tip)
 * and uv.y goes 0..1 across the fan angle.
 */
function createGossamerFanGeometry(
  length: number,
  spreadAngle: number,
  rootWidth: number,
  scallops = 6
): THREE.BufferGeometry {
  const segR = 14;
  const segA = 20;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segR; i++) {
    const u = i / segR;
    for (let j = 0; j <= segA; j++) {
      const v = j / segA;
      const angle = (v - 0.5) * spreadAngle;
      // Gentle scalloped silhouette at tip
      const scallop = 1.0 + 0.045 * Math.sin(v * Math.PI * scallops) * u * u;
      // Organic rounded fan outline (tapers slightly at outer edges of fan)
      const edgeRound = 1.0 - 0.16 * Math.pow((v - 0.5) * 2.0, 2.0);
      const r = u * length * scallop * edgeRound;

      const x = r * Math.cos(angle);
      const y = rootWidth * (v - 0.5) * (1.0 - u * 0.65) + r * Math.sin(angle);
      // Slight gentle gossamer camber in Z
      const z = Math.sin(u * Math.PI) * 0.035 * Math.cos(angle * 1.4);

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < segR; i++) {
    for (let j = 0; j < segA; j++) {
      const a = i * (segA + 1) + j;
      const b = (i + 1) * (segA + 1) + j;
      const c = (i + 1) * (segA + 1) + (j + 1);
      const d = i * (segA + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates evenly distributed Fibonacci-sphere crystal spine sites while keeping
 * eyes, face bridge, puckered mouth, fin sockets, and floor contact cleanly clear.
 */
function buildSpineSites(targetCount = 144): SpineSite[] {
  const candidates: SpineSite[] = [];
  const totalSamples = 236;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  const leftEyeDir = new THREE.Vector3(-0.51, 0.25, 0.82).normalize();
  const rightEyeDir = new THREE.Vector3(0.51, 0.25, 0.82).normalize();
  const mouthDir = new THREE.Vector3(0.0, -0.05, 0.998).normalize();
  const leftFinDir = new THREE.Vector3(-0.94, -0.08, 0.14).normalize();
  const rightFinDir = new THREE.Vector3(0.94, -0.08, 0.14).normalize();
  const dorsalFinDir = new THREE.Vector3(0.0, 0.88, -0.46).normalize();
  const tailDir = new THREE.Vector3(0.0, 0.08, -0.996).normalize();

  for (let i = 0; i < totalSamples; i++) {
    const y = 1 - (i / (totalSamples - 1)) * 2;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * radius;
    const z = Math.sin(theta) * radius;
    const dir = new THREE.Vector3(x, y, z).normalize();

    // Exclude expressive face zone (eyes, mouth, snout bridge & forehead center so zero horn-spike!)
    if (dir.distanceTo(leftEyeDir) < 0.44) continue;
    if (dir.distanceTo(rightEyeDir) < 0.44) continue;
    if (dir.distanceTo(mouthDir) < 0.38) continue;
    if (dir.z > 0.60 && dir.y > -0.22 && dir.y < 0.46 && Math.abs(dir.x) < 0.50) continue;

    // Exclude fin attachment sockets
    if (dir.distanceTo(leftFinDir) < 0.26) continue;
    if (dir.distanceTo(rightFinDir) < 0.26) continue;
    if (dir.distanceTo(dorsalFinDir) < 0.23) continue;
    if (dir.distanceTo(tailDir) < 0.29) continue;

    // Keep very bottom floor resting patch smooth
    if (dir.y < -0.87) continue;

    // Deterministic organic variation
    const hash = Math.abs(Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1;
    const isBelly = dir.y < -0.08 ? 1.0 : 0.0;
    const lengthBias = (isBelly > 0.5 ? 0.78 : 1.0) * (0.86 + hash * 0.28);
    // Dorsal & flank spines start rising slightly earlier than lower belly
    const stagger = 0.04 + (1.0 - Math.max(0, dir.y)) * 0.10 + hash * 0.09;

    candidates.push({
      dir,
      isBelly,
      lengthBias,
      stagger,
      phaseOffset: hash * Math.PI * 2,
      currentErect: 0,
      erectVel: 0,
    });
  }

  // Trim or keep cleanly around targetCount (144+)
  if (candidates.length > targetCount) {
    // Evenly subsample to preserve uniform Fibonacci distribution
    const selected: SpineSite[] = [];
    for (let i = 0; i < targetCount; i++) {
      const idx = Math.floor((i * candidates.length) / targetCount);
      selected.push(candidates[idx]);
    }
    return selected;
  }
  return candidates;
}

interface EyeRig {
  root: THREE.Group;
  eyeballGroup: THREE.Group;
  lidCap: THREE.Mesh;
  browBar: THREE.Mesh;
  happyArc: THREE.Mesh;
  side: -1 | 1;
  anchorDir: THREE.Vector3;
}

export class PufferCreature {
  public readonly root = new THREE.Group();
  public readonly raycastProxy: THREE.Mesh;
  public readonly uniforms: PufferShaderUniforms;

  private readonly bodyGeo: THREE.BufferGeometry;
  private readonly wireGeo: THREE.BufferGeometry;
  private readonly bodyMat: THREE.ShaderMaterial;
  private readonly bodyMesh: THREE.Mesh;

  private readonly airSacMat: THREE.ShaderMaterial;
  private readonly airSacMesh: THREE.Mesh;

  private readonly wireMat: THREE.ShaderMaterial;
  private readonly wireMesh: THREE.Mesh;

  private readonly spineSites: SpineSite[];
  private readonly spineGeo: THREE.BufferGeometry;
  private readonly spineMat: THREE.ShaderMaterial;
  private readonly spineInstanced: THREE.InstancedMesh;
  private readonly spineErectAttr: THREE.InstancedBufferAttribute;

  private readonly leftEye: EyeRig;
  private readonly rightEye: EyeRig;
  private readonly eyeSocketMat: THREE.MeshStandardMaterial;
  private readonly eyeLiquidMat: THREE.ShaderMaterial;
  private readonly lidMat: THREE.MeshStandardMaterial;

  private readonly mouthRoot = new THREE.Group();
  private readonly mouthLipMat: THREE.MeshPhysicalMaterial;

  private readonly leftPecRoot = new THREE.Group();
  private readonly rightPecRoot = new THREE.Group();
  private readonly dorsalFinRoot = new THREE.Group();
  private readonly tailFinRoot = new THREE.Group();
  private readonly finMaterials: THREE.ShaderMaterial[] = [];

  private erectCount = 0;
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpNorm = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpMat4 = new THREE.Matrix4();
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly tailStreamDir = new THREE.Vector3(0, 0.08, -1).normalize();

  constructor(palette: ColourwayPalette) {
    this.uniforms = createSharedPufferUniforms(palette);

    // 1. High-density deformable unit sphere for Body & Air-Sac; clean architectural 48x32 for Wireframe
    this.bodyGeo = createAnteriorAlignedUnitSphere(96, 64);
    this.wireGeo = createAnteriorAlignedUnitSphere(48, 32);

    // Internal shimmering pearlescent air-sac (rendered BEFORE outer gelatin body)
    this.airSacMat = createAirSacMaterial(this.uniforms);
    this.airSacMesh = new THREE.Mesh(this.bodyGeo, this.airSacMat);
    this.airSacMesh.renderOrder = 1;
    this.airSacMesh.frustumCulled = false;
    this.root.add(this.airSacMesh);

    // Primary translucent stretching-gelatin body
    this.bodyMat = createJellyBodyMaterial(this.uniforms);
    this.bodyMesh = new THREE.Mesh(this.bodyGeo, this.bodyMat);
    this.bodyMesh.castShadow = true;
    this.bodyMesh.renderOrder = 2;
    this.bodyMesh.frustumCulled = false;
    this.root.add(this.bodyMesh);

    // Synchronized clean wireframe overlay for "Show mesh" toggle
    this.wireMat = createWireframeMaterial(this.uniforms);
    this.wireMesh = new THREE.Mesh(this.wireGeo, this.wireMat);
    this.wireMesh.visible = false;
    this.wireMesh.renderOrder = 8;
    this.wireMesh.frustumCulled = false;
    this.root.add(this.wireMesh);

    // Raycast hit proxy (kept invisible, scales cleanly with inflation)
    const proxyGeo = new THREE.SphereGeometry(1.0, 20, 14);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.raycastProxy = new THREE.Mesh(proxyGeo, proxyMat);
    this.root.add(this.raycastProxy);

    // 2. 144 Translucent Crystal Soft Spines (InstancedMesh)
    this.spineSites = buildSpineSites(144);
    this.spineGeo = createSoftCrystalSpineGeometry();
    const bellyArr = new Float32Array(this.spineSites.length);
    const erectArr = new Float32Array(this.spineSites.length);
    for (let i = 0; i < this.spineSites.length; i++) {
      bellyArr[i] = this.spineSites[i].isBelly;
      erectArr[i] = 0;
    }
    this.spineGeo.setAttribute('aSpineBelly', new THREE.InstancedBufferAttribute(bellyArr, 1));
    this.spineErectAttr = new THREE.InstancedBufferAttribute(erectArr, 1);
    this.spineGeo.setAttribute('aSpineErect', this.spineErectAttr);

    this.spineMat = createCrystalSpineMaterial(this.uniforms);
    this.spineInstanced = new THREE.InstancedMesh(this.spineGeo, this.spineMat, this.spineSites.length);
    this.spineInstanced.castShadow = true;
    this.spineInstanced.renderOrder = 3;
    this.spineInstanced.frustumCulled = false;
    this.root.add(this.spineInstanced);

    // 3. Expressive Giant Liquid-Glass Eyes + Indignant Brows + Snug Happy ^ ^ Arcs
    this.eyeSocketMat = new THREE.MeshStandardMaterial({
      color: palette.dorsalBright,
      roughness: 0.28,
      metalness: 0.0,
    });
    this.eyeLiquidMat = createLiquidEyeMaterial(palette.irisColor);
    this.lidMat = new THREE.MeshStandardMaterial({
      color: palette.dorsalBase,
      roughness: 0.24,
      metalness: 0.0,
    });

    this.leftEye = this.createEyeRig(-1, new THREE.Vector3(-0.50, 0.25, 0.82).normalize());
    this.rightEye = this.createEyeRig(1, new THREE.Vector3(0.50, 0.25, 0.82).normalize());
    this.root.add(this.leftEye.root, this.rightEye.root);

    // 4. Adorable Puckered "o" Pout Lips
    this.mouthLipMat = new THREE.MeshPhysicalMaterial({
      color: palette.lipColor,
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    this.buildMouth();
    this.root.add(this.mouthRoot);

    // 5. Translucent Veined Gossamer Fins (Pectorals, Dorsal, Tail)
    this.buildFins();
  }

  private createEyeRig(side: -1 | 1, anchorDir: THREE.Vector3): EyeRig {
    const root = new THREE.Group();
    const eyeballGroup = new THREE.Group();
    root.add(eyeballGroup);

    // Subtle soft jelly bezel cushion cradling the glossy eyeball flush into cheek
    const socketGeo = new THREE.TorusGeometry(0.174, 0.032, 12, 28);
    const socketMesh = new THREE.Mesh(socketGeo, this.eyeSocketMat);
    socketMesh.position.z = 0.015;
    eyeballGroup.add(socketMesh);

    // Giant liquid-dark glossy jewel eyeball with refracted golden-pearl iris & dual catchlights
    const ballGeo = new THREE.SphereGeometry(0.178, 32, 24);
    const ballMesh = new THREE.Mesh(ballGeo, this.eyeLiquidMat);
    ballMesh.scale.set(1.0, 1.06, 0.78);
    eyeballGroup.add(ballMesh);

    // Curved upper eyelid cap (for natural blinking)
    const lidGeo = new THREE.SphereGeometry(0.188, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const lidCap = new THREE.Mesh(lidGeo, this.lidMat);
    lidCap.scale.set(1.02, 1.07, 0.82);
    lidCap.rotation.x = -Math.PI * 0.54;
    eyeballGroup.add(lidCap);

    // Cute indignant angled brow ridge (\ /) rotates down gently when puffed!
    const browGeo = new THREE.CapsuleGeometry(0.028, 0.155, 6, 12);
    browGeo.rotateZ(Math.PI / 2);
    const browBar = new THREE.Mesh(browGeo, this.lidMat);
    browBar.position.set(0, 0.175, 0.075);
    browBar.visible = false;
    eyeballGroup.add(browBar);

    // Joyful "^ ^" curved happy eye arc curving back around cheek contour (100% flush even in profile!)
    const happyCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.125, -0.025, -0.022),
      new THREE.Vector3(0.0, 0.095, 0.032),
      new THREE.Vector3(0.125, -0.025, -0.022)
    );
    const happyGeo = new THREE.TubeGeometry(happyCurve, 20, 0.024, 10, false);
    const happyMat = new THREE.MeshPhysicalMaterial({
      color: 0x261a14,
      roughness: 0.14,
      clearcoat: 1.0,
    });
    const happyArc = new THREE.Mesh(happyGeo, happyMat);
    happyArc.visible = false;
    root.add(happyArc);

    return {
      root,
      eyeballGroup,
      lidCap,
      browBar,
      happyArc,
      side,
      anchorDir,
    };
  }

  private buildMouth(): void {
    // Plump puckered "o" pout ring
    const lipGeo = new THREE.TorusGeometry(0.072, 0.033, 14, 28);
    const lipMesh = new THREE.Mesh(lipGeo, this.mouthLipMat);
    lipMesh.scale.set(1.12, 0.92, 1.05);
    this.mouthRoot.add(lipMesh);

    // Cute tiny dark-coral inner mouth hollow
    const cavityGeo = new THREE.SphereGeometry(0.062, 16, 12);
    const cavityMat = new THREE.MeshStandardMaterial({
      color: 0x6b2824,
      roughness: 0.45,
      metalness: 0.0,
    });
    const cavityMesh = new THREE.Mesh(cavityGeo, cavityMat);
    cavityMesh.position.z = -0.028;
    cavityMesh.scale.set(1.02, 0.85, 0.72);
    this.mouthRoot.add(cavityMesh);
  }

  private buildFins(): void {
    // Left & Right Pectoral Gossamer Fins
    const pecGeo = createGossamerFanGeometry(0.42, 1.28, 0.16, 7);

    const leftMat = createGossamerFinMaterial(this.uniforms, -1.0, false);
    const leftMesh = new THREE.Mesh(pecGeo, leftMat);
    leftMesh.rotation.y = Math.PI; // extend toward -X
    leftMesh.renderOrder = 4;
    this.leftPecRoot.add(leftMesh);
    this.root.add(this.leftPecRoot);

    const rightMat = createGossamerFinMaterial(this.uniforms, 1.0, false);
    const rightMesh = new THREE.Mesh(pecGeo, rightMat);
    rightMesh.renderOrder = 4;
    this.rightPecRoot.add(rightMesh);
    this.root.add(this.rightPecRoot);

    // Cute Dorsal Fin on upper back
    const dorsalGeo = createGossamerFanGeometry(0.32, 1.02, 0.14, 5);
    const dorsalMat = createGossamerFinMaterial(this.uniforms, 0.3, false);
    const dorsalMesh = new THREE.Mesh(dorsalGeo, dorsalMat);
    dorsalMesh.rotation.y = Math.PI / 2; // fan in Y-Z plane extending upward-back
    dorsalMesh.rotation.z = 0.78;
    dorsalMesh.renderOrder = 4;
    this.dorsalFinRoot.add(dorsalMesh);
    this.root.add(this.dorsalFinRoot);

    // Translucent Scalloped Tail Fan Fin
    const tailGeo = createGossamerFanGeometry(0.56, 1.18, 0.18, 8);
    const tailMat = createGossamerFinMaterial(this.uniforms, 0.0, true);
    const tailMesh = new THREE.Mesh(tailGeo, tailMat);
    tailMesh.rotation.y = Math.PI / 2; // extend toward -Z
    tailMesh.renderOrder = 4;
    this.tailFinRoot.add(tailMesh);
    this.root.add(this.tailFinRoot);

    this.finMaterials.push(leftMat, rightMat, dorsalMat, tailMat);
  }

  public applyPalette(palette: ColourwayPalette): void {
    applyPaletteToUniforms(this.uniforms, palette);
    this.eyeSocketMat.color.setHex(palette.dorsalBright);
    this.eyeLiquidMat.uniforms.uIrisColor.value.setHex(palette.irisColor);
    this.lidMat.color.setHex(palette.dorsalBase);
    this.mouthLipMat.color.setHex(palette.lipColor);
  }

  public setShowMesh(show: boolean): void {
    this.wireMesh.visible = show;
  }

  public getTotalSpines(): number {
    return this.spineSites.length;
  }

  public getErectSpines(): number {
    return this.erectCount;
  }

  public getMouthWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.mouthRoot.getWorldPosition(out);
    return out;
  }

  public getMouthWorldForward(out: THREE.Vector3): THREE.Vector3 {
    out.set(0, 0, 1).applyQuaternion(this.root.quaternion).normalize();
    return out;
  }

  /**
   * Snaps all per-spine erection springs immediately (used by deterministic __setStudyState).
   */
  public snapSpinesToInflation(inflation: number): void {
    const inf = Math.max(0, Math.min(1, inflation));
    for (let i = 0; i < this.spineSites.length; i++) {
      const s = this.spineSites[i];
      const target = Math.max(0, Math.min(1, (inf - s.stagger) / Math.max(0.15, 0.78 - s.stagger)));
      s.currentErect = target;
      s.erectVel = 0;
    }
  }

  /**
   * Synchronizes uniforms, 144 crystal spines, expressive eyes, lips, and fluttering fins
   * with live physics & deformation state.
   */
  public syncVisuals(
    deform: BodyDeformParams,
    expr: PufferExpressionState,
    dt: number
  ): number {
    const infClamped = Math.max(0, Math.min(1, deform.inflation));

    // Update shared shader uniforms
    this.uniforms.uInflation.value = deform.inflation;
    this.uniforms.uSquash.value = deform.squash;
    this.uniforms.uWobble.value.set(deform.wobbleX, deform.wobbleZ);
    this.uniforms.uPokeDir.value.copy(deform.pokeDir).normalize();
    this.uniforms.uPokeAmp.value = deform.pokeAmp;
    this.uniforms.uPokePhase.value = deform.pokePhase;
    this.uniforms.uTime.value = deform.time;
    this.uniforms.uGrounded.value = deform.groundedFactor;
    this.uniforms.uHappy.value = expr.happy;
    this.uniforms.uFinPhase.value = expr.finPhase;
    this.uniforms.uFinFlutterAmp.value = 0.85 + infClamped * 0.75 + expr.happy * 0.5;

    // Update raycast hit proxy radius
    const proxyR = 0.96 + infClamped * 0.34;
    this.raycastProxy.scale.set(proxyR, proxyR * Math.max(0.65, 1 + deform.squash * 0.6), proxyR);

    // 1. Update 144 Crystal Soft Spines (locked to exact deformed surface + spring erection!)
    const safeDt = Math.min(0.033, Math.max(0, dt));
    let erectCounter = 0;
    const pokeAbs = Math.abs(deform.pokeAmp);

    for (let i = 0; i < this.spineSites.length; i++) {
      const site = this.spineSites[i];
      const stretch = evalDeformedSurfaceFrameCPU(site.dir, deform, this.tmpPos, this.tmpNorm);

      // Base erection target driven by inflation & local stretch
      let targetErect = (infClamped - site.stagger) / Math.max(0.15, 0.78 - site.stagger);
      targetErect = Math.max(0, Math.min(1.0, targetErect));

      // Local poke ripple triggers snappy spine burst near poke point!
      if (pokeAbs > 0.01) {
        const pokeDot = Math.max(0, site.dir.dot(deform.pokeDir));
        const localPop = Math.pow(pokeDot, 3.0) * pokeAbs * 0.95;
        targetErect = Math.min(1.18, targetErect + localPop);
      }

      // Juicy second-order spring for spine pop-out
      if (safeDt > 0) {
        const stiffness = 135.0;
        const damping = 14.5;
        const acc = (targetErect - site.currentErect) * stiffness - site.erectVel * damping;
        site.erectVel += acc * safeDt;
        site.currentErect += site.erectVel * safeDt;
        site.currentErect = Math.max(0, Math.min(1.22, site.currentErect));
      } else {
        site.currentErect = targetErect;
      }

      const e = site.currentErect;
      if (e > 0.32) erectCounter++;
      this.spineErectAttr.setX(i, Math.min(1, e));

      // Calm tucked spines lean gently backward along streamline; puffed spines stand proudly upright!
      const leanAmount = (1.0 - Math.min(1, e)) * 0.62;
      this.tmpDir.copy(this.tmpNorm).addScaledVector(this.tailStreamDir, leanAmount).normalize();
      this.tmpQuat.setFromUnitVectors(this.upVec, this.tmpDir);

      // Slight sink into skin at base so zero floating seam
      const sink = 0.025 + (1.0 - Math.min(1, e)) * 0.018;
      this.tmpPos.addScaledVector(this.tmpNorm, -sink);

      // Height grows dramatically from tucked dimple bump (0.036) to crystal soft spike (0.285+)
      const stretchBoost = 1.0 + Math.max(0, stretch - 0.95) * 0.28;
      const height = (0.036 + e * 0.255 * site.lengthBias) * stretchBoost;
      const width = (0.072 + e * 0.145 * site.lengthBias) * (0.94 + infClamped * 0.12);
      this.tmpScale.set(width, height, width);

      this.tmpMat4.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.spineInstanced.setMatrixAt(i, this.tmpMat4);
    }
    this.spineInstanced.instanceMatrix.needsUpdate = true;
    this.spineErectAttr.needsUpdate = true;
    // Prevent tiny recessed dimple bumps from casting speckle dots through calm body onto tabletop
    this.spineInstanced.castShadow = infClamped > 0.25;
    this.erectCount = erectCounter;

    // 2. Sync Left & Right Expressive Giant Eyes
    this.syncEyeRig(this.leftEye, deform, expr, infClamped);
    this.syncEyeRig(this.rightEye, deform, expr, infClamped);

    // 3. Sync Puckered "o" Pout Lips
    this.tmpDir.set(0.0, -0.055, 0.998).normalize();
    evalDeformedSurfaceFrameCPU(this.tmpDir, deform, this.tmpPos, this.tmpNorm);
    this.mouthRoot.position.copy(this.tmpPos).addScaledVector(this.tmpNorm, 0.016);
    this.mouthRoot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.tmpNorm);

    const puffSpread = 1.0 + infClamped * 0.16;
    const openScale = 1.0 + expr.mouthOpen * 0.52;
    const purseScale = 1.0 - expr.mouthPurse * 0.28;
    const munchWave = 1.0 + Math.sin(expr.mouthMunch * Math.PI * 6.0) * 0.34 * Math.min(1, expr.mouthMunch * 2.5);
    const fizzJitter = expr.mouthPurse > 0.05 ? Math.sin(deform.time * 48.0) * 0.07 * expr.mouthPurse : 0;

    this.mouthRoot.scale.set(
      (1.0 + fizzJitter) * puffSpread * purseScale * (1.0 + expr.mouthOpen * 0.22),
      (1.0 - fizzJitter) * openScale * purseScale * munchWave,
      1.0 + expr.mouthPurse * 0.45
    );

    // 4. Sync Translucent Fluttering Fins (pectoral, dorsal, tail)
    const flutterS = Math.sin(expr.finPhase);
    const flutterC = Math.cos(expr.finPhase);
    const flapAmp = 0.26 + infClamped * 0.24 + expr.happy * 0.16;

    // Left Pectoral Fin
    this.tmpDir.set(-0.94, -0.08, 0.14).normalize();
    evalDeformedSurfaceFrameCPU(this.tmpDir, deform, this.tmpPos, this.tmpNorm);
    this.leftPecRoot.position.copy(this.tmpPos).addScaledVector(this.tmpNorm, -0.03);
    this.leftPecRoot.rotation.set(
      0.14 + flutterC * 0.12,
      -0.36 + flutterS * flapAmp,
      -0.12 + flutterC * flapAmp * 0.65
    );
    const pecScale = 0.98 + infClamped * 0.12;
    this.leftPecRoot.scale.setScalar(pecScale);

    // Right Pectoral Fin
    this.tmpDir.set(0.94, -0.08, 0.14).normalize();
    evalDeformedSurfaceFrameCPU(this.tmpDir, deform, this.tmpPos, this.tmpNorm);
    this.rightPecRoot.position.copy(this.tmpPos).addScaledVector(this.tmpNorm, -0.03);
    this.rightPecRoot.rotation.set(
      0.14 + flutterC * 0.12,
      0.36 - flutterS * flapAmp,
      0.12 - flutterC * flapAmp * 0.65
    );
    this.rightPecRoot.scale.setScalar(pecScale);

    // Dorsal Fin
    this.tmpDir.set(0.0, 0.88, -0.45).normalize();
    evalDeformedSurfaceFrameCPU(this.tmpDir, deform, this.tmpPos, this.tmpNorm);
    this.dorsalFinRoot.position.copy(this.tmpPos).addScaledVector(this.tmpNorm, -0.035);
    this.dorsalFinRoot.rotation.set(
      -0.12,
      flutterS * (0.14 + infClamped * 0.14),
      flutterC * 0.12
    );
    this.dorsalFinRoot.scale.setScalar(0.95 + infClamped * 0.08);

    // Tail Fin (swishes smoothly when calm, tiny frantic propeller wiggle when puffed!)
    this.tmpDir.set(0.0, 0.08, -0.996).normalize();
    evalDeformedSurfaceFrameCPU(this.tmpDir, deform, this.tmpPos, this.tmpNorm);
    this.tailFinRoot.position.copy(this.tmpPos).addScaledVector(this.tmpNorm, -0.04);
    const tailWag = Math.sin(expr.finPhase * 0.68) * (0.24 + infClamped * 0.22 + expr.happy * 0.18);
    this.tailFinRoot.rotation.set(0.08, tailWag, 0);
    // Tail stays adorably petite compared to the giant inflated crystal sphere!
    this.tailFinRoot.scale.setScalar(1.0 - infClamped * 0.08);

    return getPufferGroundRadius(deform);
  }

  private syncEyeRig(
    eye: EyeRig,
    deform: BodyDeformParams,
    expr: PufferExpressionState,
    inf: number
  ): void {
    // Shift eyes slightly further forward/wider as cheeks inflate
    this.tmpDir.copy(eye.anchorDir);
    this.tmpDir.x += eye.side * inf * 0.03;
    this.tmpDir.y += inf * 0.02;
    this.tmpDir.normalize();

    evalDeformedSurfaceFrameCPU(this.tmpDir, deform, this.tmpPos, this.tmpNorm);
    const happyMode = expr.happy > 0.35;
    // Snug eyeball recess when open; flush cheek wrap when showing ^ ^ happy eyes
    eye.root.position.copy(this.tmpPos).addScaledVector(this.tmpNorm, happyMode ? -0.004 : -0.048);

    // Orient eye along outward surface normal blended gently toward front (+Z) for adorable camera appeal
    const blendFront = happyMode ? 0.14 : 0.34;
    this.tmpDir.copy(this.tmpNorm).lerp(new THREE.Vector3(eye.side * 0.22, 0.08, 0.97).normalize(), blendFront).normalize();
    eye.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.tmpDir);

    // Happy "^ ^" mode vs wide glossy eyes
    eye.happyArc.visible = happyMode;
    eye.eyeballGroup.visible = !happyMode;

    if (happyMode) {
      const pop = Math.min(1, (expr.happy - 0.35) / 0.25);
      eye.happyArc.scale.setScalar(0.85 + pop * 0.28);
      return;
    }

    // Indignant wide-eye pop when inflated (O _ O)
    const eyeScale = 1.0 + inf * 0.14 + expr.indignant * 0.07;
    const blinkSquash = 1.0 - expr.blink * 0.86;
    eye.eyeballGroup.scale.set(eyeScale, eyeScale * blinkSquash, eyeScale);

    // Eyelid rotation: relaxed open -> closed on blink -> slightly lowered indignant glare when puffed
    const lidPitch = -Math.PI * 0.54 + expr.blink * 1.15 + expr.indignant * 0.18;
    eye.lidCap.rotation.x = lidPitch;

    // Adorable angry-cute slanted brow ridge (\ /) appears smoothly when puffed or startled!
    const showBrow = expr.indignant > 0.14 || inf > 0.32;
    eye.browBar.visible = showBrow;
    if (showBrow) {
      const amt = Math.max(expr.indignant, Math.max(0, (inf - 0.28) / 0.72));
      eye.browBar.position.set(eye.side * -0.015, 0.185 - amt * 0.048, 0.095);
      // Slant inner edge downward (\ /): left eye (-1) rotates -Z, right eye (+1) rotates +Z
      eye.browBar.rotation.z = eye.side * amt * 0.34;
      eye.browBar.scale.set(0.8 + amt * 0.3, 0.75 + amt * 0.28, 0.9);
    }
  }

  public dispose(): void {
    this.bodyGeo.dispose();
    this.wireGeo.dispose();
    this.bodyMat.dispose();
    this.airSacMat.dispose();
    this.wireMat.dispose();
    this.spineGeo.dispose();
    this.spineMat.dispose();
    this.eyeSocketMat.dispose();
    this.eyeLiquidMat.dispose();
    this.lidMat.dispose();
    this.mouthLipMat.dispose();
    this.finMaterials.forEach((m) => m.dispose());
    this.raycastProxy.geometry.dispose();
    (this.raycastProxy.material as THREE.Material).dispose();
  }
}
