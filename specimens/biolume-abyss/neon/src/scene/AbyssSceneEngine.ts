import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import {
  CAD_CALLOUTS,
  CUBE_H,
  CUBE_W,
  CUBE_WORLD_Y,
  CameraPresetId,
  LIGHTING_PALETTES,
  LightingMode,
  STRATA_OFFSETS,
  VENT_POS,
  WATER_INNER_HALF,
  WATER_Y,
} from '../sim/constants';
import { evalSeabedHeight } from '../sim/waveMath';
import { EcosystemSimulation } from '../sim/ecosystemSim';
import { AbyssAudioEngine } from '../audio/abyssAudio';
import { createHumpbackWhaleGeometry } from '../geometry/whaleGeometry';
import { createJellyfishGeometries } from '../geometry/jellyfishGeometry';
import { createSardineGeometry } from '../geometry/fishGeometry';
import { createReefGeometries } from '../geometry/seabedAndReef';
import { createResearchSubmersible, SubmersibleRig } from '../geometry/submersibleGeometry';
import { createMuseumPedestal } from '../geometry/pedestalGeometry';
import {
  createGlassChamferEdgesGroup,
  createOpticalGlassWallsGeometry,
  createSideWaterCurtainsGeometry,
  createStratumTrayFrame,
  createWaterSurfaceGeometry,
} from '../geometry/waterCubeGeometry';
import { createSharedAbyssUniforms } from '../shaders/commonNoise';
import {
  createGalleryBackdropMaterial,
  createOpticalGlassMaterial,
  createPlinthCausticsMaterial,
  createSideWaterCurtainsMaterial,
  createWaterSurfaceMaterial,
} from '../shaders/waterShaders';
import {
  createGodRayMaterial,
  createSearchlightConeMaterial,
  createSonarSphereMaterial,
  createVentPlumeMaterial,
} from '../shaders/volumetricShaders';
import {
  createJellyBellMaterial,
  createJellyGonadMaterial,
  createJellyStrandMaterial,
  createSardineMaterial,
  createWhaleMaterial,
} from '../shaders/creatureShaders';
import {
  createBubbleMaterial,
  createCoralMaterial,
  createCutawayWallMaterial,
  createPlanktonMaterial,
  createSeabedMaterial,
  createVentMaterial,
} from '../shaders/reefShaders';
import { createGalleryPMREM } from './galleryEnv';

export interface ProjectedCallout {
  id: string;
  anchorX: number; // viewport px
  anchorY: number; // viewport px
  visible: boolean;
}

export interface EngineHudSnapshot {
  preset: CameraPresetId;
  lightingMode: LightingMode;
  explodeFactor: number;
  muted: boolean;
  activeSonars: number;
  simTime: number;
  whaleDepthMeters: number;
  callouts: ProjectedCallout[];
}

export interface BiolumeAbyssAPI {
  setCameraPreset: (preset: CameraPresetId) => void;
  setLightingMode: (mode: LightingMode) => void;
  triggerSonar: (x?: number, y?: number, z?: number) => void;
  setCinemaOffset: (az: number, el: number, distMult?: number) => void;
  setMuted: (muted: boolean) => void;
  getState: () => {
    preset: CameraPresetId;
    lightingMode: LightingMode;
    explodeFactor: number;
    muted: boolean;
    simTime: number;
    whalePos: [number, number, number];
    activeSonars: number;
    fishCount: number;
    jellyfishCount: number;
    audioLogCount: number;
  };
}

declare global {
  interface Window {
    __biolumeAbyss?: BiolumeAbyssAPI;
  }
}

export class AbyssSceneEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;

  private readonly sim = new EcosystemSimulation();
  readonly audio = new AbyssAudioEngine();
  private readonly shared = createSharedAbyssUniforms();

  // Scene hierarchy groups
  private readonly cubeRoot = new THREE.Group();
  private readonly stratumSurface = new THREE.Group();
  private readonly stratumPelagic = new THREE.Group();
  private readonly stratumTwilight = new THREE.Group();
  private readonly stratumAbyssal = new THREE.Group();
  private readonly continuousEnclosure = new THREE.Group();
  private readonly fxGroup = new THREE.Group();

  // Key animated objects
  private readonly backdropMat: THREE.ShaderMaterial;
  private readonly pedestal: THREE.Group;
  private readonly whaleGroup = new THREE.Group();
  private readonly whaleMat: THREE.ShaderMaterial;
  private readonly sardineMesh: THREE.InstancedMesh;
  private readonly jellyGroups: THREE.Group[] = [];
  private readonly subRig: SubmersibleRig;
  private readonly subSpotLight: THREE.SpotLight;
  private readonly subSpotTarget = new THREE.Object3D();
  private readonly ventPointLight: THREE.PointLight;
  private readonly keySunLight: THREE.DirectionalLight;
  private readonly rimCyanLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly glassChamferMat: THREE.MeshPhysicalMaterial;

  private readonly bubbleGeo: THREE.BufferGeometry;
  private readonly sonarMeshes: Array<{ mesh: THREE.Mesh; mat: THREE.ShaderMaterial }> = [];
  private readonly stratumTrays: Array<{ lineMat: THREE.LineBasicMaterial; plateMat: THREE.MeshBasicMaterial }> = [];
  private readonly raycastCube: THREE.Mesh;

  // Mode & transition state
  private preset: CameraPresetId = 1;
  private lightingMode: LightingMode = 'sunlit';
  private lastNonAbyssMode: LightingMode = 'sunlit';
  private explodeTarget = 0;
  private explodeFactor = 0;

  // Smooth lighting interpolation scalars
  private curSunIntensity = 1.0;
  private curGodRayIntensity = 1.0;
  private curCausticsIntensity = 1.0;
  private curBiolumeIntensity = 0.32;
  private curSubLightIntensity = 0.34;
  private curBloomStrength = 0.29;
  private curBloomThreshold = 0.90;
  private readonly curWaterShallow = new THREE.Color(0.11, 0.84, 0.88);
  private readonly curWaterDeep = new THREE.Color(0.02, 0.20, 0.36);
  private readonly curSurfaceSky = new THREE.Color(0.58, 0.94, 1.0);
  private readonly curSunColor = new THREE.Color(0.95, 0.99, 1.0);
  private readonly curAmbientTop = new THREE.Color(0.32, 0.76, 0.88);
  private readonly curAmbientBottom = new THREE.Color(0.04, 0.14, 0.24);
  private readonly curBgZenith = new THREE.Color(0.032, 0.075, 0.125);
  private readonly curBgAbyss = new THREE.Color(0.014, 0.026, 0.050);

  // Orbit & Cinema Camera Rig
  private userAzOffset = 0;
  private userElOffset = 0;
  private userDistMult = 1.0;
  private cinemaAzOffset = 0;
  private cinemaElOffset = 0;
  private cinemaDistMult = 1.0;
  private hasCinemaOffset = false;

  private readonly camPosCur = new THREE.Vector3(12.2, 5.4, 15.6);
  private readonly camTargetCur = new THREE.Vector3(0, 0.12, 0);
  private readonly camPosGoal = new THREE.Vector3();
  private readonly camTargetGoal = new THREE.Vector3();

  // Pointer orbit & click-to-sonar interaction state
  private isDragging = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  // Loop management (100% performance.now() + rAF driven for locked 60fps virtual capture!)
  private rafId = 0;
  private lastNowMs = 0;
  private disposed = false;
  private readonly onHudUpdate?: (snap: EngineHudSnapshot) => void;
  private hudEmitAccum = 0;

  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpVecC = new THREE.Vector3();
  private readonly tmpProj = new THREE.Vector3();

  constructor(container: HTMLElement, onHudUpdate?: (snap: EngineHudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.12, 260);
    this.camera.position.copy(this.camPosCur);
    this.camera.lookAt(this.camTargetCur);

    // Procedural museum-gallery PMREM environment (ZERO external HDR files)
    this.scene.environment = createGalleryPMREM(this.renderer);
    this.scene.background = new THREE.Color('#04070d');

    // Post-processing with MSAA HalfFloat target + restrained UnrealBloom + OutputPass
    const rt = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      this.curBloomStrength,
      0.52,
      this.curBloomThreshold
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 1. Seamless Dark Infinity Gallery Backdrop Sphere (ZERO floor horizon seam!)
    this.backdropMat = createGalleryBackdropMaterial();
    const backdropMesh = new THREE.Mesh(new THREE.SphereGeometry(130, 36, 24), this.backdropMat);
    backdropMesh.renderOrder = -10;
    this.scene.add(backdropMesh);

    // 2. Studio & Underwater Physical Lights (for submersible, glass chamfers, pedestal)
    this.hemiLight = new THREE.HemisphereLight('#7ce8ff', '#071424', 1.15);
    this.scene.add(this.hemiLight);

    this.keySunLight = new THREE.DirectionalLight('#e8fbff', 2.1);
    this.keySunLight.position.set(7.5, 16.5, 6.2);
    this.scene.add(this.keySunLight);

    this.rimCyanLight = new THREE.DirectionalLight('#38bdf8', 0.85);
    this.rimCyanLight.position.set(-10.0, 4.0, -8.5);
    this.scene.add(this.rimCyanLight);

    // 3. Sculptural Museum Pedestal below the Floating Ocean Cube
    const plinthCausticsMat = createPlinthCausticsMaterial(this.shared);
    this.pedestal = createMuseumPedestal(plinthCausticsMat);
    this.scene.add(this.pedestal);

    // 4. Floating Ocean Cube Root Hierarchy
    this.cubeRoot.position.set(0, CUBE_WORLD_Y, 0);
    this.scene.add(this.cubeRoot);
    this.cubeRoot.add(
      this.stratumSurface,
      this.stratumPelagic,
      this.stratumTwilight,
      this.stratumAbyssal,
      this.continuousEnclosure,
      this.fxGroup
    );

    // Invisible cube proxy for click-to-sonar raycasting
    this.raycastCube = new THREE.Mesh(
      new THREE.BoxGeometry(CUBE_W, CUBE_H, CUBE_W),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.cubeRoot.add(this.raycastCube);

    // =========================================================================
    // STRATUM 1 (0m): GERSTNER OCEAN SURFACE + DIAGONAL VOLUMETRIC GOD RAYS
    // =========================================================================
    const waterSurfaceGeo = createWaterSurfaceGeometry();
    const waterSurfaceMat = createWaterSurfaceMaterial(this.shared);
    const waterSurfaceMesh = new THREE.Mesh(waterSurfaceGeo, waterSurfaceMat);
    waterSurfaceMesh.renderOrder = 18;
    this.stratumSurface.add(waterSurfaceMesh);

    // 16 Intersecting Diagonal Volumetric Tyndall God Ray Curtains descending from the wave surface
    const godRayMat = createGodRayMaterial(this.shared);
    const rayConfigs: Array<[number, number, number, number, number]> = [
      [-2.5, -1.6, 2.2, 6.4, 0.25],
      [-1.1, -0.5, 2.5, 6.8, -0.45],
      [0.4, -1.4, 2.1, 6.5, 0.82],
      [2.1, -0.4, 2.4, 6.3, -0.18],
      [-2.0, 1.4, 2.3, 6.6, 1.15],
      [-0.2, 1.9, 2.6, 6.9, -0.85],
      [1.7, 1.7, 2.1, 6.2, 0.52],
      [0.0, 0.1, 2.9, 7.1, 1.48],
      [-3.1, 0.2, 1.9, 5.8, -1.25],
      [3.0, 0.6, 1.9, 5.9, 0.95],
      [-0.8, -2.6, 2.0, 5.7, 0.38],
      [1.3, -2.5, 1.8, 5.6, -0.62],
      [-1.4, 0.7, 2.6, 6.7, 0.72],
      [1.2, 0.8, 2.5, 6.5, -0.92],
      [-0.4, -1.2, 2.7, 6.9, 1.25],
      [0.6, 2.4, 2.2, 6.0, -0.35],
    ];
    for (const [rx, rz, rw, rh, rotY] of rayConfigs) {
      const plane = new THREE.PlaneGeometry(rw, rh, 1, 1);
      const mesh = new THREE.Mesh(plane, godRayMat);
      // Tilt gracefully along sun direction (~15 deg) anchored right under the wave surface
      mesh.position.set(rx - 0.55, WATER_Y - rh * 0.5 + 0.05, rz - 0.35);
      mesh.rotation.set(0.18, rotY, -0.24);
      mesh.renderOrder = 15;
      this.stratumSurface.add(mesh);
    }

    const tray1 = createStratumTrayFrame(2.45, '#49f5ff');
    this.stratumSurface.add(tray1.group);
    this.stratumTrays.push({ lineMat: tray1.lineMat, plateMat: tray1.plateMat });

    // =========================================================================
    // STRATUM 2 (-120m): HERO HUMPBACK WHALE + 360 SILVER SARDINE BAITBALL
    // =========================================================================
    const whaleGeo = createHumpbackWhaleGeometry();
    this.whaleMat = createWhaleMaterial(this.shared);
    const whaleMesh = new THREE.Mesh(whaleGeo, this.whaleMat);
    whaleMesh.renderOrder = 5;
    this.whaleGroup.add(whaleMesh);

    // Subtle dark glossy eyes tucked smoothly near mouth corner
    const eyeGeo = new THREE.SphereGeometry(0.036, 12, 12);
    const eyeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#091322'),
      roughness: 0.08,
      metalness: 0.2,
    });
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx * 0.44, 0.03, 1.12);
      this.whaleGroup.add(eye);
    }
    this.stratumPelagic.add(this.whaleGroup);

    // 360 GPU-Instanced Silver Sardines (real-time 3D Boids)
    const sardineGeo = createSardineGeometry();
    const instData = new Float32Array(this.sim.boids.count * 2);
    for (let i = 0; i < this.sim.boids.count; i++) {
      instData[i * 2 + 0] = this.sim.boids.phases[i];
      instData[i * 2 + 1] = this.sim.boids.speeds[i];
    }
    sardineGeo.setAttribute('aInstanceData', new THREE.InstancedBufferAttribute(instData, 2));
    const sardineMat = createSardineMaterial(this.shared);
    this.sardineMesh = new THREE.InstancedMesh(sardineGeo, sardineMat, this.sim.boids.count);
    this.sardineMesh.frustumCulled = false;
    this.sardineMesh.renderOrder = 6;
    this.stratumPelagic.add(this.sardineMesh);

    const tray2 = createStratumTrayFrame(0.35, '#38bdf8');
    this.stratumPelagic.add(tray2.group);
    this.stratumTrays.push({ lineMat: tray2.lineMat, plateMat: tray2.plateMat });

    // =========================================================================
    // STRATUM 3 (-600m): 10 TRANSLUCENT BIOLUMINESCENT JELLYFISH + PLANKTON
    // =========================================================================
    const jellyGeos = createJellyfishGeometries();
    for (const j of this.sim.jellyfish) {
      const jGroup = new THREE.Group();
      const bellMat = createJellyBellMaterial(this.shared, j.primaryHex, j.secondaryHex, j.phaseOffset);
      const gonadMat = createJellyGonadMaterial(this.shared, j.coreHex, j.phaseOffset);
      const armMat = createJellyStrandMaterial(this.shared, j.primaryHex, j.coreHex, j.phaseOffset, true);
      const tentMat = createJellyStrandMaterial(this.shared, j.secondaryHex, j.primaryHex, j.phaseOffset, false);

      const gonadMesh = new THREE.Mesh(jellyGeos.gonadGeometry, gonadMat);
      gonadMesh.renderOrder = 10;
      const armsMesh = new THREE.Mesh(jellyGeos.oralArmsGeometry, armMat);
      armsMesh.renderOrder = 11;
      const tentMesh = new THREE.Mesh(jellyGeos.tentaclesGeometry, tentMat);
      tentMesh.renderOrder = 11;
      const bellMesh = new THREE.Mesh(jellyGeos.bellGeometry, bellMat);
      bellMesh.renderOrder = 12;

      jGroup.add(gonadMesh, armsMesh, tentMesh, bellMesh);
      jGroup.scale.setScalar(j.scale);
      jGroup.position.copy(j.pos);
      this.stratumTwilight.add(jGroup);
      this.jellyGroups.push(jGroup);
    }

    // 700 Bioluminescent Marine Snow & Glowing Plankton Motes
    const planktonCount = 700;
    const pPos = new Float32Array(planktonCount * 3);
    const pSize = new Float32Array(planktonCount);
    const pPhase = new Float32Array(planktonCount);
    const pColor = new Float32Array(planktonCount * 3);
    let prng = 884217;
    const prand = () => {
      prng = (prng * 1664525 + 1013904223) >>> 0;
      return prng / 0xffffffff;
    };
    const paletteHexes = ['#38f2ff', '#67e8f9', '#c084fc', '#f472b6', '#7dd3fc'];
    const tmpCol = new THREE.Color();
    for (let i = 0; i < planktonCount; i++) {
      const px = (prand() - 0.5) * (WATER_INNER_HALF * 1.9);
      const pz = (prand() - 0.5) * (WATER_INNER_HALF * 1.9);
      const floor = evalSeabedHeight(px, pz) + 0.35;
      const py = floor + prand() * (WATER_Y - 0.35 - floor);
      pPos[i * 3] = px;
      pPos[i * 3 + 1] = py;
      pPos[i * 3 + 2] = pz;
      pSize[i] = 0.042 + prand() * 0.088;
      pPhase[i] = prand() * Math.PI * 2;
      tmpCol.set(paletteHexes[i % paletteHexes.length]);
      pColor[i * 3] = tmpCol.r;
      pColor[i * 3 + 1] = tmpCol.g;
      pColor[i * 3 + 2] = tmpCol.b;
    }
    const planktonGeo = new THREE.BufferGeometry();
    planktonGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    planktonGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
    planktonGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhase, 1));
    planktonGeo.setAttribute('aColor', new THREE.BufferAttribute(pColor, 3));
    const planktonPoints = new THREE.Points(planktonGeo, createPlanktonMaterial(this.shared));
    planktonPoints.renderOrder = 14;
    this.stratumTwilight.add(planktonPoints);

    const tray3 = createStratumTrayFrame(-1.65, '#e879f9');
    this.stratumTwilight.add(tray3.group);
    this.stratumTrays.push({ lineMat: tray3.lineMat, plateMat: tray3.plateMat });

    // =========================================================================
    // STRATUM 4 (-2000m): BASALT REEF, CAUSTIC SEABED, HYDROTHERMAL VENT & SUB
    // =========================================================================
    const reefGeos = createReefGeometries();
    const seabedMesh = new THREE.Mesh(reefGeos.seabedGeometry, createSeabedMaterial(this.shared));
    seabedMesh.renderOrder = 1;
    const cutawayMesh = new THREE.Mesh(reefGeos.cutawayWallGeometry, createCutawayWallMaterial(this.shared));
    cutawayMesh.renderOrder = 1;
    const ventMesh = new THREE.Mesh(reefGeos.ventGeometry, createVentMaterial(this.shared));
    ventMesh.renderOrder = 2;
    const coralMesh = new THREE.Mesh(reefGeos.coralGeometry, createCoralMaterial(this.shared));
    coralMesh.renderOrder = 2;
    this.stratumAbyssal.add(seabedMesh, cutawayMesh, ventMesh, coralMesh);

    // Rising Volcanic Hydrothermal Shimmer Plumes emerging from the 3 chimney mouths
    const plumeMat = createVentPlumeMaterial(this.shared);
    const plumeSpots: Array<[number, number, number, number, number]> = [
      [VENT_POS[0], -1.85, VENT_POS[2], 0.56, 2.35],
      [VENT_POS[0] + 0.52, -2.28, VENT_POS[2] - 0.36, 0.38, 1.65],
      [VENT_POS[0] - 0.46, -2.42, VENT_POS[2] + 0.32, 0.34, 1.45],
    ];
    for (const [px, py, pz, rad, h] of plumeSpots) {
      const pGeo = new THREE.CylinderGeometry(rad * 1.45, rad * 0.32, h, 20, 14, true);
      pGeo.translate(0, h * 0.5, 0);
      const pMesh = new THREE.Mesh(pGeo, plumeMat);
      pMesh.position.set(px, py, pz);
      pMesh.renderOrder = 13;
      this.stratumAbyssal.add(pMesh);
    }

    // Warm molten point light illuminating nearby submersible & trench walls
    this.ventPointLight = new THREE.PointLight('#ff6a1a', 2.4, 6.5, 1.6);
    this.ventPointLight.position.set(VENT_POS[0], -1.95, VENT_POS[2]);
    this.stratumAbyssal.add(this.ventPointLight);

    // Mini Deep-Sea Acrylic-Sphere Research Submersible + Twin Volumetric Searchlights
    const searchlightMat = createSearchlightConeMaterial(this.shared);
    this.subRig = createResearchSubmersible(searchlightMat);
    this.subRig.group.position.copy(this.sim.subPos);
    this.stratumAbyssal.add(this.subRig.group);

    // Real Three.js SpotLight mounted to submersible for illuminating metallic & standard meshes
    this.subSpotLight = new THREE.SpotLight('#d8f8ff', 4.5, 9.5, Math.PI * 0.24, 0.65, 1.4);
    this.stratumAbyssal.add(this.subSpotLight, this.subSpotTarget);
    this.subSpotLight.target = this.subSpotTarget;

    const tray4 = createStratumTrayFrame(-4.32, '#2dd4bf');
    this.stratumAbyssal.add(tray4.group);
    this.stratumTrays.push({ lineMat: tray4.lineMat, plateMat: tray4.plateMat });

    // =========================================================================
    // CONTINUOUS RIMLESS OPTICAL GLASS ENCLOSURE + EXACT GERSTNER SIDE CURTAINS
    // =========================================================================
    const sideCurtainsMesh = new THREE.Mesh(
      createSideWaterCurtainsGeometry(),
      createSideWaterCurtainsMaterial(this.shared)
    );
    sideCurtainsMesh.renderOrder = 17;
    this.continuousEnclosure.add(sideCurtainsMesh);

    const opticalGlassMesh = new THREE.Mesh(
      createOpticalGlassWallsGeometry(),
      createOpticalGlassMaterial(this.shared)
    );
    opticalGlassMesh.renderOrder = 20;
    this.continuousEnclosure.add(opticalGlassMesh);

    this.glassChamferMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c8f7ff'),
      emissive: new THREE.Color('#2894b8'),
      emissiveIntensity: 0.42,
      metalness: 0.15,
      roughness: 0.08,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    const chamferGroup = createGlassChamferEdgesGroup(this.glassChamferMat);
    chamferGroup.renderOrder = 21;
    this.continuousEnclosure.add(chamferGroup);

    // =========================================================================
    // DYNAMIC FX: 420 RISING MICRO-BUBBLES + 3 EXPANDING 3D SONAR SPHERES
    // =========================================================================
    this.bubbleGeo = new THREE.BufferGeometry();
    this.bubbleGeo.setAttribute('position', new THREE.BufferAttribute(this.sim.bubblePos, 3));
    this.bubbleGeo.setAttribute('aSize', new THREE.BufferAttribute(this.sim.bubbleSizes, 1));
    this.bubbleGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.sim.bubbleAlphas, 1));
    const bubblePoints = new THREE.Points(this.bubbleGeo, createBubbleMaterial(this.shared));
    bubblePoints.renderOrder = 16;
    this.fxGroup.add(bubblePoints);

    const sonarUnitGeo = new THREE.SphereGeometry(1.0, 42, 28);
    for (let i = 0; i < 3; i++) {
      const mat = createSonarSphereMaterial();
      const mesh = new THREE.Mesh(sonarUnitGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 23;
      this.fxGroup.add(mesh);
      this.sonarMeshes.push({ mesh, mat });
    }

    // Bind pointer orbit, zoom, click-to-sonar & resize listeners
    this.bindEvents();
    this.exposeGlobalAPI();

    // Prime initial simulation frame so sardines & whale are properly positioned immediately
    this.stepFrame(1 / 60);
    this.lastNowMs = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private exposeGlobalAPI(): void {
    window.__biolumeAbyss = {
      setCameraPreset: (preset) => this.setCameraPreset(preset),
      setLightingMode: (mode) => this.setLightingMode(mode),
      triggerSonar: (x, y, z) => {
        if (typeof x === 'number' && typeof y === 'number' && typeof z === 'number') {
          this.triggerSonar(new THREE.Vector3(x, y, z));
        } else {
          this.triggerSonar();
        }
      },
      setCinemaOffset: (az, el, distMult = 1.0) => this.setCinemaOffset(az, el, distMult),
      setMuted: (muted) => this.setMuted(muted),
      getState: () => ({
        preset: this.preset,
        lightingMode: this.lightingMode,
        explodeFactor: Number(this.explodeFactor.toFixed(4)),
        muted: this.audio.isMuted(),
        simTime: Number(this.sim.simTime.toFixed(4)),
        whalePos: [
          Number(this.sim.whalePos.x.toFixed(3)),
          Number(this.sim.whalePos.y.toFixed(3)),
          Number(this.sim.whalePos.z.toFixed(3)),
        ],
        activeSonars: this.sim.activeSonars.length,
        fishCount: this.sim.boids.count,
        jellyfishCount: this.sim.jellyfish.length,
        audioLogCount: this.audio.eventLog.length,
      }),
    };
  }

  setCameraPreset(preset: CameraPresetId): void {
    const prev = this.preset;
    this.preset = preset;
    this.explodeTarget = preset === 4 ? 1.0 : 0.0;

    // Reset manual drag offsets so preset transitions frame heroically
    this.userAzOffset = 0;
    this.userElOffset = 0;
    this.userDistMult = 1.0;

    if (preset === 3) {
      if (this.lightingMode !== 'abyss') {
        this.lastNonAbyssMode = this.lightingMode;
      }
      this.lightingMode = 'abyss';
    } else if (prev === 3 && this.lightingMode === 'abyss') {
      this.lightingMode = this.lastNonAbyssMode || 'sunlit';
    }
    this.emitHudSnapshot();
  }

  setLightingMode(mode: LightingMode): void {
    this.lightingMode = mode;
    if (mode !== 'abyss') {
      this.lastNonAbyssMode = mode;
    }
    this.emitHudSnapshot();
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
    this.emitHudSnapshot();
  }

  setCinemaOffset(az: number, el: number, distMult = 1.0): void {
    this.cinemaAzOffset = az;
    this.cinemaElOffset = el;
    this.cinemaDistMult = Math.max(0.55, Math.min(1.85, distMult));
    this.hasCinemaOffset = true;
  }

  triggerSonar(originLocal?: THREE.Vector3): void {
    this.sim.triggerSonar(originLocal, {
      onSonarPing: (t, pan) => this.audio.triggerSonarPing(t, pan),
      onWhaleSong: (t, pan, vel) => this.audio.triggerWhaleSong(t, pan, vel),
      onJellyChime: (t, freq, pan, vel) => this.audio.triggerJellyChime(t, freq, pan, vel),
      onBubblePop: (t, freq, pan, vel) => this.audio.triggerBubblePop(t, freq, pan, vel),
    });
    this.emitHudSnapshot();
  }

  private readonly onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.isDragging = true;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.hasCinemaOffset = false;
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.userAzOffset -= dx * 0.0062;
    this.userElOffset = Math.max(-0.55, Math.min(0.78, this.userElOffset + dy * 0.0048));
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    if (!this.isDragging) return;
    this.isDragging = false;
    const moveDist = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
    if (moveDist < 6) {
      // Short click inside the ocean cube -> fire 3D Sonar Resonance Pulse at hit location!
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObject(this.raycastCube, false);
      if (hits.length > 0) {
        const localHit = this.cubeRoot.worldToLocal(hits[0].point.clone());
        // Pull hit point slightly inward into water volume
        localHit.multiplyScalar(0.75);
        this.triggerSonar(localHit);
      }
    }
  };

  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.hasCinemaOffset = false;
    const factor = Math.exp(e.deltaY * 0.00085);
    this.userDistMult = Math.max(0.55, Math.min(1.65, this.userDistMult * factor));
  };

  private readonly onResize = () => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('resize', this.onResize);
  }

  private tick = (nowMs: number) => {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.tick);

    const rawDt = (nowMs - this.lastNowMs) * 0.001;
    this.lastNowMs = nowMs;
    const dt = Math.max(0.001, Math.min(0.05, Number.isFinite(rawDt) ? rawDt : 1 / 60));

    this.stepFrame(dt);
    this.composer.render();
  };

  private stepFrame(dt: number): void {
    // 1. Smoothly transition 4-Strata Axial Explosion & Lighting Mode Palettes
    const lerpFast = 1.0 - Math.exp(-dt * 4.6);
    const lerpMed = 1.0 - Math.exp(-dt * 3.8);

    this.explodeFactor += (this.explodeTarget - this.explodeFactor) * lerpFast;
    if (Math.abs(this.explodeFactor - this.explodeTarget) < 0.0005) {
      this.explodeFactor = this.explodeTarget;
    }

    const pal = LIGHTING_PALETTES[this.lightingMode];
    this.curSunIntensity += (pal.sunIntensity - this.curSunIntensity) * lerpMed;
    this.curGodRayIntensity += (pal.godRayIntensity - this.curGodRayIntensity) * lerpMed;
    this.curCausticsIntensity += (pal.causticsIntensity - this.curCausticsIntensity) * lerpMed;
    this.curBiolumeIntensity += (pal.biolumeIntensity - this.curBiolumeIntensity) * lerpMed;
    this.curSubLightIntensity += (pal.subLightIntensity - this.curSubLightIntensity) * lerpMed;
    this.curBloomStrength += (pal.bloomStrength - this.curBloomStrength) * lerpMed;
    this.curBloomThreshold += (pal.bloomThreshold - this.curBloomThreshold) * lerpMed;

    const lerpRGB = (c: THREE.Color, target: [number, number, number]) => {
      c.r += (target[0] - c.r) * lerpMed;
      c.g += (target[1] - c.g) * lerpMed;
      c.b += (target[2] - c.b) * lerpMed;
    };
    lerpRGB(this.curWaterShallow, pal.waterShallow);
    lerpRGB(this.curWaterDeep, pal.waterDeep);
    lerpRGB(this.curSurfaceSky, pal.surfaceSky);
    lerpRGB(this.curSunColor, pal.sunColor);
    lerpRGB(this.curAmbientTop, pal.ambientTop);
    lerpRGB(this.curAmbientBottom, pal.ambientBottom);
    lerpRGB(this.curBgZenith, pal.bgZenith);
    lerpRGB(this.curBgAbyss, pal.bgAbyss);

    // 2. Advance Ecosystem & Boids Simulation
    this.sim.step(dt, this.explodeFactor, {
      onSonarPing: (t, pan) => this.audio.triggerSonarPing(t, pan),
      onWhaleSong: (t, pan, vel) => this.audio.triggerWhaleSong(t, pan, vel),
      onJellyChime: (t, freq, pan, vel) => this.audio.triggerJellyChime(t, freq, pan, vel),
      onBubblePop: (t, freq, pan, vel) => this.audio.triggerBubblePop(t, freq, pan, vel),
    });
    this.audio.setSimTime(this.sim.simTime);

    // 3. Apply 4-Strata Axial Vertical Separation (and lower pedestal cleanly beneath Stratum 4!)
    this.stratumSurface.position.y = STRATA_OFFSETS.surface * this.explodeFactor;
    this.stratumPelagic.position.y = STRATA_OFFSETS.pelagic * this.explodeFactor;
    this.stratumTwilight.position.y = STRATA_OFFSETS.twilight * this.explodeFactor;
    this.stratumAbyssal.position.y = STRATA_OFFSETS.abyssal * this.explodeFactor;
    this.pedestal.position.y = STRATA_OFFSETS.abyssal * this.explodeFactor;

    // Fade continuous glass chamfer frame smoothly out during 4-Strata Explode while fading 4 stratum trays in!
    const enclosureVis = Math.max(0, 1.0 - THREE.MathUtils.smoothstep(this.explodeFactor, 0.04, 0.42));
    this.glassChamferMat.opacity = 0.48 * enclosureVis;
    this.continuousEnclosure.visible = enclosureVis > 0.005;

    const trayVis = THREE.MathUtils.smoothstep(this.explodeFactor, 0.12, 0.85);
    for (const tr of this.stratumTrays) {
      tr.lineMat.opacity = trayVis * 0.56;
      tr.plateMat.opacity = trayVis * 0.032;
    }

    // 4. Sync Humpback Whale, 360 Sardines, 10 Jellyfish, Submersible & Bubbles
    this.whaleGroup.position.copy(this.sim.whalePos);
    this.whaleGroup.quaternion.copy(this.sim.whaleQuat);
    this.whaleMat.uniforms.uTurnBank.value = this.sim.whaleTurnBank;
    this.whaleMat.uniforms.uSongGlow.value = this.sim.whaleSongGlow;

    this.sim.boids.writeToInstancedMesh(this.sardineMesh);

    for (let i = 0; i < this.sim.jellyfish.length; i++) {
      const j = this.sim.jellyfish[i];
      const grp = this.jellyGroups[i];
      grp.position.copy(j.pos);
      grp.rotation.set(
        j.tiltX + Math.sin(this.sim.simTime * 0.65 + j.phaseOffset) * 0.09,
        this.sim.simTime * 0.14 + j.phaseOffset,
        j.tiltZ + Math.cos(this.sim.simTime * 0.55 + j.phaseOffset) * 0.09
      );
    }

    // Mini Research Submersible
    this.subRig.group.position.copy(this.sim.subPos);
    this.subRig.group.quaternion.copy(this.sim.subQuat);
    this.subRig.propeller.rotation.z = this.sim.subPropAngle;
    const beaconPulse = 0.5 + 0.5 * Math.sin(this.sim.simTime * 4.5);
    this.subRig.beaconMat.emissiveIntensity = 0.6 + beaconPulse * 3.2;
    this.subRig.lampBulbMat.emissiveIntensity = 1.6 + this.curSubLightIntensity * 2.8;

    // Update world-space submersible searchlight origin & aim direction for ALL custom shaders + SpotLight!
    const abyssalWorldY = CUBE_WORLD_Y + this.stratumAbyssal.position.y;
    this.shared.uSubPos.value.set(
      this.sim.subPos.x + this.sim.subForward.x * 0.28,
      this.sim.subPos.y + abyssalWorldY + 0.22,
      this.sim.subPos.z + this.sim.subForward.z * 0.28
    );
    this.shared.uSubDir.value.copy(this.sim.subForward).setY(this.sim.subForward.y - 0.07).normalize();
    this.subSpotLight.position.set(this.sim.subPos.x, this.sim.subPos.y + 0.22, this.sim.subPos.z);
    this.subSpotTarget.position
      .copy(this.sim.subPos)
      .addScaledVector(this.sim.subForward, 4.5)
      .setY(this.sim.subPos.y - 0.28);
    this.subSpotLight.intensity = 1.8 + this.curSubLightIntensity * 4.8;

    // Update Hydrothermal Vent world position & magma flicker light
    this.shared.uVentWorldPos.value.set(VENT_POS[0], VENT_POS[1] + abyssalWorldY, VENT_POS[2]);
    this.ventPointLight.intensity = (1.2 + 2.4 * this.curBiolumeIntensity) * (0.88 + 0.12 * Math.sin(this.sim.simTime * 3.8));

    // Update rising micro-bubbles buffer
    (this.bubbleGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

    // 5. Update 3D Sonar Waves (both shader uniforms and expanding volumetric sphere shells)
    const strengths = this.shared.uSonarStrengths.value;
    strengths.set(0, 0, 0);
    for (let i = 0; i < 3; i++) {
      const slot = this.sonarMeshes[i];
      const active = this.sim.activeSonars[i];
      if (active) {
        this.shared.uSonarWaves.value[i].set(
          active.originWorld.x,
          active.originWorld.y,
          active.originWorld.z,
          active.radius
        );
        strengths.setComponent(i, active.strength);

        slot.mesh.visible = true;
        slot.mesh.position.copy(active.originLocal);
        slot.mesh.scale.setScalar(active.radius);
        slot.mat.uniforms.uTime.value = this.sim.simTime;
        slot.mat.uniforms.uStrength.value = active.strength;
        slot.mat.uniforms.uProgress.value = active.age / active.maxDuration;
      } else {
        this.shared.uSonarWaves.value[i].set(0, 0, 0, 0);
        slot.mesh.visible = false;
      }
    }

    // 6. Push Shared Uniforms & Studio Lights
    this.shared.uTime.value = this.sim.simTime;
    this.shared.uSunIntensity.value = this.curSunIntensity;
    this.shared.uGodRayIntensity.value = this.curGodRayIntensity;
    this.shared.uCausticsIntensity.value = this.curCausticsIntensity;
    this.shared.uBiolumeIntensity.value = this.curBiolumeIntensity;
    this.shared.uSubLightIntensity.value = this.curSubLightIntensity;
    this.shared.uExplode.value = this.explodeFactor;
    this.shared.uWaterShallow.value.copy(this.curWaterShallow);
    this.shared.uWaterDeep.value.copy(this.curWaterDeep);
    this.shared.uSurfaceSky.value.copy(this.curSurfaceSky);
    this.shared.uSunColor.value.copy(this.curSunColor);
    this.shared.uAmbientTop.value.copy(this.curAmbientTop);
    this.shared.uAmbientBottom.value.copy(this.curAmbientBottom);

    this.backdropMat.uniforms.uZenithColor.value.copy(this.curBgZenith);
    this.backdropMat.uniforms.uAbyssColor.value.copy(this.curBgAbyss);
    this.keySunLight.color.copy(this.curSunColor);
    this.keySunLight.intensity = 0.28 + this.curSunIntensity * 2.05;
    this.hemiLight.intensity = 0.25 + this.curSunIntensity * 0.95;
    this.rimCyanLight.intensity = 0.45 + this.curBiolumeIntensity * 0.65;
    this.bloomPass.strength = this.curBloomStrength;
    this.bloomPass.threshold = this.curBloomThreshold;

    // 7. Update Synchronized Camera Preset & Orbit Rig
    this.updateCamera(dt);

    // 8. Emit Throttled HUD & Live CAD Anchor Projections (~20Hz or every frame during exploded view)
    this.hudEmitAccum += dt;
    if (this.explodeFactor > 0.04 || this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private updateCamera(dt: number): void {
    const azExtra = this.hasCinemaOffset ? this.cinemaAzOffset : this.userAzOffset;
    const elExtra = this.hasCinemaOffset ? this.cinemaElOffset : this.userElOffset;
    const distMult = this.hasCinemaOffset ? this.cinemaDistMult : this.userDistMult;

    if (this.preset === 2) {
      // PRESET 2: 潜入水下伴游 — Heroic inside-tank glide framing the ENTIRE whale (rostrum to flukes)
      // alongside diagonal Tyndall sunbeams, parting silver sardines & glowing twilight jellyfish!
      const pelagicY = CUBE_WORLD_Y + this.stratumPelagic.position.y;
      const whaleWorld = this.tmpVecA.set(
        this.sim.whalePos.x,
        this.sim.whalePos.y + pelagicY,
        this.sim.whalePos.z
      );
      const fwd = this.sim.whaleForward;
      // Side perpendicular vector pointing inward toward tank center so full whale stays framed cleanly!
      const side = this.tmpVecB.set(-fwd.z, 0, fwd.x).normalize();
      if (whaleWorld.x * side.x + whaleWorld.z * side.z > 0) {
        side.negate();
      }

      const orbitAz = azExtra;
      const cosA = Math.cos(orbitAz);
      const sinA = Math.sin(orbitAz);
      const rx = side.x * cosA - side.z * sinA;
      const rz = side.x * sinA + side.z * cosA;

      const d = 5.15 * distMult;
      const camX = whaleWorld.x + rx * d + fwd.x * 0.42;
      const camZ = whaleWorld.z + rz * d + fwd.z * 0.42;
      const camY = whaleWorld.y - 0.18 + elExtra * 2.2;

      // Keep camera strictly inside optical water volume while leaving full room for whale span
      const clampedX = Math.max(-WATER_INNER_HALF + 0.35, Math.min(WATER_INNER_HALF - 0.35, camX));
      const clampedZ = Math.max(-WATER_INNER_HALF + 0.35, Math.min(WATER_INNER_HALF - 0.35, camZ));
      const floorW = evalSeabedHeight(clampedX, clampedZ) + CUBE_WORLD_Y + 0.72;
      const ceilW = WATER_Y + CUBE_WORLD_Y - 0.55;
      const clampedY = Math.max(floorW, Math.min(ceilW, camY));

      this.camPosGoal.set(clampedX, clampedY, clampedZ);
      this.camTargetGoal.set(
        whaleWorld.x - fwd.x * 0.12,
        whaleWorld.y + 0.02,
        whaleWorld.z - fwd.z * 0.12
      );
    } else {
      // Gallery orbital camera presets (Preset 1 Hero, Preset 3 Midnight Abyss, Preset 4 4-Strata Explode)
      let baseAz = 0.62;
      let baseEl = 0.25;
      let baseDist = 21.6;
      let targetY = -0.46;

      if (this.preset === 3) {
        baseAz = -0.56;
        baseEl = 0.16;
        baseDist = 20.2;
        targetY = -0.36;
      } else if (this.preset === 4) {
        baseAz = 0.52;
        baseEl = 0.16;
        baseDist = 28.4;
        targetY = -0.35;
      }

      // Gentle autonomous museum-turntable drift when idle (disabled when cinema script sets offset)
      const idleDrift = this.hasCinemaOffset ? 0 : Math.sin(this.sim.simTime * 0.12) * 0.10;
      const az = baseAz + azExtra + idleDrift;
      const el = Math.max(-0.22, Math.min(1.08, baseEl + elExtra));
      const dist = baseDist * distMult;

      const cosE = Math.cos(el);
      this.camTargetGoal.set(0, targetY, 0);
      this.camPosGoal.set(
        Math.sin(az) * cosE * dist,
        targetY + Math.sin(el) * dist,
        Math.cos(az) * cosE * dist
      );
    }

    const camLerp = 1.0 - Math.exp(-dt * 5.2);
    this.camPosCur.lerp(this.camPosGoal, camLerp);
    this.camTargetCur.lerp(this.camTargetGoal, camLerp);
    this.camera.position.copy(this.camPosCur);
    this.camera.lookAt(this.camTargetCur);
  }

  private computeProjectedCallouts(): ProjectedCallout[] {
    if (this.explodeFactor < 0.06) return [];
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;

    return CAD_CALLOUTS.map((spec) => {
      // Live dynamic anchor tracking for whale & submersible callouts!
      let lx = spec.anchorLocal[0];
      let ly = spec.anchorLocal[1];
      let lz = spec.anchorLocal[2];
      if (spec.id === 'whale-hero') {
        lx = this.sim.whalePos.x;
        ly = this.sim.whalePos.y;
        lz = this.sim.whalePos.z;
      } else if (spec.id === 'vent-sub') {
        lx = (this.sim.subPos.x + VENT_POS[0]) * 0.5;
        ly = (this.sim.subPos.y - 2.2) * 0.5;
        lz = (this.sim.subPos.z + VENT_POS[2]) * 0.5;
      }

      const wy = ly + EcosystemSimulation.stratumWorldY(spec.stratum, this.explodeFactor);
      this.tmpProj.set(lx, wy, lz).project(this.camera);
      const visible = this.tmpProj.z > -1 && this.tmpProj.z < 1;
      return {
        id: spec.id,
        anchorX: (this.tmpProj.x * 0.5 + 0.5) * w,
        anchorY: (-this.tmpProj.y * 0.5 + 0.5) * h,
        visible,
      };
    });
  }

  private emitHudSnapshot(): void {
    if (!this.onHudUpdate) return;
    // Map whale cube Y into evocative oceanographic depth display
    const normDepth = Math.max(0, Math.min(1, (WATER_Y - this.sim.whalePos.y) / 6.5));
    const depthM = this.lightingMode === 'abyss'
      ? Math.round(1680 + normDepth * 340)
      : this.lightingMode === 'twilight'
      ? Math.round(320 + normDepth * 260)
      : Math.round(45 + normDepth * 140);

    this.onHudUpdate({
      preset: this.preset,
      lightingMode: this.lightingMode,
      explodeFactor: this.explodeFactor,
      muted: this.audio.isMuted(),
      activeSonars: this.sim.activeSonars.length,
      simTime: this.sim.simTime,
      whaleDepthMeters: depthM,
      callouts: this.computeProjectedCallouts(),
    });
  }

  dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
