import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CameraAudioEngine } from '../audio/cameraAudio';
import {
  APERTURE_STOPS,
  SHUTTER_DURATION_MS,
  SHUTTER_SPEEDS,
  type ApertureStop,
  type CameraSnapshot,
  type InteractivePart,
  type ShellMode,
  type ShutterSpeed,
  type ViewPreset,
} from '../types';
import {
  createIrisBladeGeometry,
  createRangefinderBodyShape,
  createRangefinderShellWallShape,
  createRatchetWheelGeometry,
  createSpurGearGeometry,
} from './gearGeometry';
import { createLensCoatingMaterial } from './lensCoatingMaterial';
import { createStudioEnvironment } from './studioEnv';
import { createProceduralTextures, type ProceduralTextures } from './textures';

interface MeshedGearNode {
  mesh: THREE.Object3D;
  teeth: number;
  x: number;
  z: number;
  parentIndex: number; // -1 for root G1
  contactGamma: number;
}

interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const VIEW_POSES: Record<ViewPreset, CameraPose> = {
  hero: {
    position: new THREE.Vector3(-4.1, 2.75, 7.6),
    target: new THREE.Vector3(-0.1, 0.05, 0.35),
  },
  lens: {
    position: new THREE.Vector3(-1.45, 0.42, 5.25),
    target: new THREE.Vector3(0.05, -0.22, 2.05),
  },
  gears: {
    position: new THREE.Vector3(-2.35, 5.6, 2.35),
    target: new THREE.Vector3(-1.4, 1.15, -0.05),
  },
  back: {
    position: new THREE.Vector3(1.1, 0.9, -7.2),
    target: new THREE.Vector3(0.0, -0.1, -0.2),
  },
};

export class RangefinderCameraScene {
  private container: HTMLElement;
  private onStateChange: (snapshot: CameraSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envMap: THREE.Texture;
  private textures: ProceduralTextures;
  private audio = new CameraAudioEngine();

  private rootGroup = new THREE.Group();
  private rafId = 0;
  private clock = new THREE.Clock();
  private disposed = false;

  // Materials we dynamically animate or switch
  private shellGlassMat!: THREE.MeshPhysicalMaterial;
  private shellTopMat!: THREE.MeshPhysicalMaterial;
  private shellBackDoorMat!: THREE.MeshPhysicalMaterial;
  private leverAccentMat!: THREE.MeshStandardMaterial;
  private shutterBtnMat!: THREE.MeshStandardMaterial;
  private vfGlowMat!: THREE.MeshBasicMaterial;
  private vfBrightlineMat!: THREE.MeshBasicMaterial;
  private gateExposureGlowMat!: THREE.MeshBasicMaterial;
  private lensCoatingMats: THREE.ShaderMaterial[] = [];

  // Dynamic lights
  private vfFlashLight!: THREE.PointLight;
  private gateFlashLight!: THREE.PointLight;

  // Mechanical rigs
  private windLeverPivot = new THREE.Group();
  private shutterPlunger = new THREE.Group();
  private shutterDialGroup = new THREE.Group();
  private apertureRingGroup = new THREE.Group();
  private focusRingGroup = new THREE.Group();
  private ratchetWheelMesh!: THREE.Mesh;
  private pawlPivot = new THREE.Group();
  private frameCounterWheel!: THREE.Mesh;
  private takeUpSpoolGroup = new THREE.Group();
  private sprocketRollerGroup = new THREE.Group();
  private filmCanisterSpool = new THREE.Group();
  private rewindCrankGroup = new THREE.Group();

  // Meshed gear chains
  private topGearTrain: MeshedGearNode[] = [];
  private lowerSpoolGear!: THREE.Mesh;
  private lowerSprocketGear!: THREE.Mesh;
  private escapementGears: THREE.Mesh[] = [];
  private escapementPallet = new THREE.Group();

  // Dual horizontal cloth shutter curtains
  private curtain1Mesh!: THREE.Mesh;
  private curtain1Bar!: THREE.Mesh;
  private curtain2Mesh!: THREE.Mesh;
  private curtain2Bar!: THREE.Mesh;
  private curtainLeftRoller!: THREE.Mesh;
  private curtainRightRoller!: THREE.Mesh;
  private readonly gateCenterX = 0.05;
  private readonly gateWidth = 2.12;
  private readonly gateLeftX = 0.05 - 2.12 / 2;
  private readonly gateRightX = 0.05 + 2.12 / 2;

  // 9-blade curved iris diaphragm
  private irisBladePivots: THREE.Group[] = [];
  private currentIrisAngle = 0.04;

  // Raycasting & 3D interaction
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private hitTargets: { mesh: THREE.Object3D; part: Exclude<InteractivePart, null> }[] = [];
  private hoveredPart: InteractivePart = null;
  private draggingLever = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartAngle = 0;
  private dragMoved = false;
  private pointerDownPart: InteractivePart = null;
  private lastRatchetClickStep = 0;

  // Camera transition lerp
  private camLerpActive = false;
  private camLerpProgress = 0;
  private camStartPos = new THREE.Vector3();
  private camStartTarget = new THREE.Vector3();
  private camGoalPos = new THREE.Vector3();
  private camGoalTarget = new THREE.Vector3();

  // Mechanical state machine
  private cocked = false;
  private windingAuto = false;
  private windingReturn = false;
  private windAutoTimer = 0;
  private leverAngle = 0; // 0 .. maxLeverAngle (rad)
  private readonly maxLeverAngle = 2.08; // ~119 degrees ergonomic stroke
  private totalGearTheta = 0;
  private filmOffsetU = 0;
  private curtainCockedRatio = 0; // 0 = uncocked (right), 1 = cocked (left)

  private firing = false;
  private fireElapsed = 0;
  private fireDurationSec = 0.26;
  private shutterPlungerDepth = 0;
  private flashIntensity = 0;
  private escapementEnergy = 0;

  private frameCount = 1;
  private readonly maxFrames = 36;
  private shutterSpeed: ShutterSpeed = '1/60';
  private aperture: ApertureStop = 1.4;
  private shellMode: ShellMode = 'smoked';
  private viewPreset: ViewPreset = 'hero';
  private statusHint: string | null = '鼠标拖拽或点击顶部过片扳手，再按下快门键';
  private statusHintTimer = 0;
  private shotSequence = 0;

  constructor(container: HTMLElement, onStateChange: (snapshot: CameraSnapshot) => void) {
    this.container = container;
    this.onStateChange = onStateChange;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Scene & Studio HDR PMREM Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0d1015');
    this.envMap = createStudioEnvironment(this.renderer);
    this.scene.environment = this.envMap;

    // Camera
    const aspect = (container.clientWidth || 1280) / Math.max(1, container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 80);
    this.camera.position.copy(VIEW_POSES.hero.position);

    // Controls (360° smooth orbit + deep close-up inspection)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = true;
    this.controls.panSpeed = 0.55;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.9;
    this.controls.minDistance = 2.55;
    this.controls.maxDistance = 16.5;
    this.controls.minPolarAngle = 0.08;
    this.controls.maxPolarAngle = Math.PI - 0.08;
    this.controls.target.copy(VIEW_POSES.hero.target);
    this.controls.update();

    this.textures = createProceduralTextures();

    this.setupLighting();
    this.setupStudioPlinth();
    this.buildRangefinderCamera();
    this.scene.add(this.rootGroup);

    // Initial mechanical orientation
    this.updateGearTrain(0);
    this.updateCurtainsFromCock(0);
    this.updateIrisBlades(this.getApertureAngle(this.aperture));
    this.updateShutterDialRotation();

    this.bindEvents();
    this.emitState();
    this.animate();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#dce9ff', '#2a2219', 0.65);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff5e6', 2.45);
    key.position.set(5.5, 8.5, 7.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 24;
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 6;
    key.shadow.camera.bottom = -6;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    // Cool optical rim light from back-left
    const rim = new THREE.DirectionalLight('#a8d4ff', 1.65);
    rim.position.set(-7.5, 4.5, -6.0);
    this.scene.add(rim);

    // Warm golden side accent to ignite the internal brass gear train
    const brassFill = new THREE.PointLight('#ffcf86', 4.2, 11, 1.6);
    brassFill.position.set(-3.2, 2.5, 2.2);
    this.scene.add(brassFill);

    // Subtle interior warm glow right inside the chassis so gears sparkle even in dark angles
    const innerGlow = new THREE.PointLight('#ffdca0', 1.85, 5.5, 1.5);
    innerGlow.position.set(-1.35, 1.05, 0.25);
    this.rootGroup.add(innerGlow);

    // Dynamic viewfinder flash pulse light
    this.vfFlashLight = new THREE.PointLight('#fff4d2', 0, 7.5, 1.8);
    this.vfFlashLight.position.set(1.65, 1.42, 0.62);
    this.rootGroup.add(this.vfFlashLight);

    // Dynamic film-gate exposure light when shutter slit travels across
    this.gateFlashLight = new THREE.PointLight('#ffe8b8', 0, 4.5, 1.8);
    this.gateFlashLight.position.set(this.gateCenterX, -0.22, -0.15);
    this.rootGroup.add(this.gateFlashLight);
  }

  private setupStudioPlinth(): void {
    // Subtle dark architectural studio floor with soft contact shadow
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 8.2),
      new THREE.MeshBasicMaterial({
        map: this.textures.pedestalShadowMap,
        transparent: true,
        depthWrite: false,
        opacity: 0.9,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -1.94, 0.25);
    this.scene.add(shadowPlane);

    // Faint brushed obsidian turntable ring beneath the camera
    const ringGeo = new THREE.RingGeometry(4.15, 4.22, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#c9a153',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, -1.93, 0.25);
    this.scene.add(ring);
  }

  private buildRangefinderCamera(): void {
    // Shared precision horological & industrial materials
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#dfb256',
      metalness: 0.93,
      roughness: 0.22,
      bumpMap: this.textures.brassRadialBump,
      bumpScale: 0.012,
      envMapIntensity: 1.45,
    });

    const darkBrassMat = new THREE.MeshStandardMaterial({
      color: '#b88936',
      metalness: 0.9,
      roughness: 0.3,
      bumpMap: this.textures.brassRadialBump,
      bumpScale: 0.01,
      envMapIntensity: 1.35,
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#dde2ea',
      metalness: 0.95,
      roughness: 0.18,
      bumpMap: this.textures.chromeBrushedBump,
      bumpScale: 0.008,
      envMapIntensity: 1.4,
    });

    const steelMat = new THREE.MeshStandardMaterial({
      color: '#bcc4d0',
      metalness: 0.94,
      roughness: 0.24,
      envMapIntensity: 1.3,
    });

    const bluedSteelMat = new THREE.MeshStandardMaterial({
      color: '#2b558f',
      metalness: 0.9,
      roughness: 0.22,
      envMapIntensity: 1.4,
    });

    const rubyMat = new THREE.MeshPhysicalMaterial({
      color: '#d91c4e',
      emissive: '#3d0414',
      metalness: 0.1,
      roughness: 0.1,
      clearcoat: 1.0,
      reflectivity: 0.95,
    });

    const blackAnodizedMat = new THREE.MeshStandardMaterial({
      color: '#1b1e24',
      metalness: 0.72,
      roughness: 0.38,
      envMapIntensity: 1.1,
    });

    const knurledBlackMat = new THREE.MeshStandardMaterial({
      color: '#181b21',
      metalness: 0.65,
      roughness: 0.44,
      bumpMap: this.textures.knurlBump,
      bumpScale: 0.032,
      envMapIntensity: 1.1,
    });

    const knurledChromeMat = new THREE.MeshStandardMaterial({
      color: '#d4dae3',
      metalness: 0.92,
      roughness: 0.24,
      bumpMap: this.textures.knurlBump,
      bumpScale: 0.026,
      envMapIntensity: 1.35,
    });

    // Translucent outer shell materials (calibrated for crisp interior visibility + unmistakable glass-shell reflections)
    this.shellGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#252b36',
      metalness: 0.06,
      roughness: 0.09,
      transparent: true,
      opacity: 0.27,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      ior: 1.52,
      reflectivity: 0.95,
      envMapIntensity: 2.1,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    this.shellTopMat = new THREE.MeshPhysicalMaterial({
      color: '#cfd8e6',
      metalness: 0.1,
      roughness: 0.07,
      transparent: true,
      opacity: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      ior: 1.52,
      reflectivity: 0.96,
      envMapIntensity: 2.2,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    this.shellBackDoorMat = new THREE.MeshPhysicalMaterial({
      color: '#1e242e',
      metalness: 0.06,
      roughness: 0.08,
      transparent: true,
      opacity: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      ior: 1.5,
      envMapIntensity: 2.0,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    // 1. Internal Structural Chassis & Skeleton Frame
    this.buildInternalChassis(blackAnodizedMat, chromeMat, brassMat, bluedSteelMat);

    // 2. Precision Interlocking Brass Gear Train, Ratchet & Pawl, Escapement Governor
    this.buildBrassGearTrain(brassMat, darkBrassMat, steelMat, bluedSteelMat, rubyMat);

    // 3. 35mm Film Canister, Perforated Film Strip, Sprocket Roller & Tulip Take-Up Spool
    this.buildFilmTransportSystem(brassMat, steelMat, blackAnodizedMat, chromeMat);

    // 4. Dual Horizontal Rubberized Cloth Focal-Plane Shutter Curtains
    this.buildShutterCurtains(brassMat, steelMat, blackAnodizedMat);

    // 5. Rangefinder Optical Prism Assembly & Brightline Viewfinder Flash System
    this.buildRangefinderOptics(chromeMat, brassMat, blackAnodizedMat);

    // 6. Top Controls: Film Advance Lever, Shutter Release Button, Speed Dial, Rewind Crank, Hot Shoe
    this.buildTopControls(brassMat, chromeMat, blackAnodizedMat, knurledBlackMat, knurledChromeMat);

    // 7. 50mm f/1.4 Multi-Coated Prime Lens + 9-Blade Curved Iris Diaphragm
    this.buildMultiCoatedLens(chromeMat, blackAnodizedMat, knurledBlackMat, knurledChromeMat, brassMat);

    // 8. Semi-Transparent Sculpted Rangefinder Outer Shell & CNC Chrome Bezel Rims
    this.buildTranslucentOuterShell(chromeMat, brassMat, bluedSteelMat);
  }

  private buildInternalChassis(
    blackAnodizedMat: THREE.Material,
    chromeMat: THREE.Material,
    brassMat: THREE.Material,
    bluedSteelMat: THREE.Material
  ): void {
    const chassis = new THREE.Group();

    // Machined inner baseplate deck & top bridge frame rails (skeletonized so gears & film remain unobstructed)
    const lowerDeckShape = createRangefinderBodyShape(6.72, 1.48);
    const lowerDeckGeo = new THREE.ExtrudeGeometry(lowerDeckShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 2,
    });
    lowerDeckGeo.rotateX(Math.PI / 2);
    const lowerDeck = new THREE.Mesh(lowerDeckGeo, blackAnodizedMat);
    lowerDeck.position.y = -1.56;
    lowerDeck.castShadow = true;
    lowerDeck.receiveShadow = true;
    chassis.add(lowerDeck);

    // Mid-chassis horizontal structural plate separating top gear/optical deck from film chamber
    const midDeckGeo = new THREE.BoxGeometry(5.6, 0.08, 1.32);
    const midDeck = new THREE.Mesh(midDeckGeo, blackAnodizedMat);
    midDeck.position.set(0, 0.92, -0.04);
    chassis.add(midDeck);

    // Machined CNC Film Gate Frame (24x36mm aperture surrounding the shutter curtains)
    const gateGroup = new THREE.Group();
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.16, 0.24), blackAnodizedMat);
    topRail.position.set(this.gateCenterX, 0.56, -0.26);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.16, 0.24), blackAnodizedMat);
    botRail.position.set(this.gateCenterX, -1.0, -0.26);
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.72, 0.24), blackAnodizedMat);
    leftPost.position.set(this.gateLeftX - 0.12, -0.22, -0.26);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.72, 0.24), blackAnodizedMat);
    rightPost.position.set(this.gateRightX + 0.12, -0.22, -0.26);
    gateGroup.add(topRail, botRail, leftPost, rightPost);

    // Precision polished brass film-plane guide rails flanking the gate (classic Leica detail!)
    const guideRailGeo = new THREE.BoxGeometry(4.05, 0.045, 0.04);
    const upperGuide = new THREE.Mesh(guideRailGeo, brassMat);
    upperGuide.position.set(0.05, 0.45, -0.43);
    const lowerGuide = new THREE.Mesh(guideRailGeo, brassMat);
    lowerGuide.position.set(0.05, -0.89, -0.43);
    gateGroup.add(upperGuide, lowerGuide);

    // Subtle inner exposure flash plane behind the shutter curtains (glows briefly when shutter slit passes!)
    this.gateExposureGlowMat = new THREE.MeshBasicMaterial({
      color: '#ffdf9e',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const gateGlow = new THREE.Mesh(new THREE.PlaneGeometry(this.gateWidth, 1.38), this.gateExposureGlowMat);
    gateGlow.position.set(this.gateCenterX, -0.22, -0.35);
    gateGroup.add(gateGlow);
    chassis.add(gateGroup);

    // Vertical structural tie-pillars & blued-steel watchmaker screws
    const pillarPositions: [number, number][] = [
      [-3.02, 0.34],
      [-3.02, -0.34],
      [3.02, 0.34],
      [3.02, -0.34],
      [-1.18, 0.56],
      [1.34, 0.56],
    ];
    const pillarGeo = new THREE.CylinderGeometry(0.052, 0.052, 2.52, 16);
    const screwGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.04, 16);
    for (const [px, pz] of pillarPositions) {
      const p = new THREE.Mesh(pillarGeo, chromeMat);
      p.position.set(px, -0.3, pz);
      chassis.add(p);

      const screwTop = new THREE.Mesh(screwGeo, bluedSteelMat);
      screwTop.position.set(px, 0.98, pz);
      chassis.add(screwTop);
    }

    // Iconic front crimson enamel M-36 medallion badge (front right, below viewfinder)
    const badgeBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.33, 0.07, 32),
      chromeMat
    );
    badgeBody.rotation.x = Math.PI / 2;
    badgeBody.position.set(1.92, 0.42, 0.87);
    const badgeFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.3, 32),
      new THREE.MeshPhysicalMaterial({
        map: this.textures.redBadgeMap,
        roughness: 0.14,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );
    badgeFace.position.set(1.92, 0.42, 0.908);
    chassis.add(badgeBody, badgeFace);

    // Front classic mechanical self-timer / frameline preview lever (front left of lens)
    const selfTimerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 20), chromeMat);
    selfTimerBase.rotation.x = Math.PI / 2;
    selfTimerBase.position.set(-1.72, 0.18, 0.88);
    const selfTimerArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.54, 0.055), chromeMat);
    selfTimerArm.position.set(-1.72, -0.05, 0.94);
    const selfTimerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 16), brassMat);
    selfTimerTip.rotation.x = Math.PI / 2;
    selfTimerTip.position.set(-1.72, -0.3, 0.95);
    chassis.add(selfTimerBase, selfTimerArm, selfTimerTip);

    // Chrome strap eyelets on both rounded ends
    const lugGeo = new THREE.TorusGeometry(0.14, 0.036, 12, 24);
    const leftLug = new THREE.Mesh(lugGeo, chromeMat);
    leftLug.position.set(-3.56, 0.56, 0);
    leftLug.rotation.y = Math.PI / 2;
    const rightLug = new THREE.Mesh(lugGeo, chromeMat);
    rightLug.position.set(3.56, 0.56, 0);
    rightLug.rotation.y = Math.PI / 2;
    chassis.add(leftLug, rightLug);

    this.rootGroup.add(chassis);
  }

  private buildBrassGearTrain(
    brassMat: THREE.Material,
    darkBrassMat: THREE.Material,
    steelMat: THREE.Material,
    bluedSteelMat: THREE.Material,
    rubyMat: THREE.Material
  ): void {
    const trainGroup = new THREE.Group();
    const m = 0.05;
    const gearY = 1.32;

    // Watchmaker upper gear bridge plate (skeletonized brass bridge with ruby bearings!)
    const bridgeMat = new THREE.MeshStandardMaterial({
      color: '#c9a65e',
      metalness: 0.88,
      roughness: 0.28,
      transparent: true,
      opacity: 0.68,
    });
    const bridgeBar = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.045, 0.34), bridgeMat);
    bridgeBar.position.set(-1.35, 1.50, -0.08);
    trainGroup.add(bridgeBar);

    // Helper to add a gear node with exact pitch center distance from parent
    const addMeshedGear = (
      teeth: number,
      thickness: number,
      spokes: number,
      parentIndex: number,
      posOrAngle: { x: number; z: number } | { angle: number },
      mat: THREE.Material,
      yOffset = 0
    ): MeshedGearNode => {
      let gx = 0;
      let gz = 0;
      let gamma = 0;
      const rSelf = (teeth * m) / 2;

      if (parentIndex < 0 && 'x' in posOrAngle) {
        gx = posOrAngle.x;
        gz = posOrAngle.z;
      } else if (parentIndex >= 0 && 'angle' in posOrAngle) {
        const parent = this.topGearTrain[parentIndex];
        const rParent = (parent.teeth * m) / 2;
        const dist = rParent + rSelf;
        const a = posOrAngle.angle;
        gx = parent.x + dist * Math.cos(a);
        gz = parent.z + dist * Math.sin(a);
        // Contact direction angle in Three.js rotation.y convention
        gamma = Math.atan2(-(gz - parent.z), gx - parent.x);
      }

      const gearGroup = new THREE.Group();
      gearGroup.position.set(gx, gearY + yOffset, gz);

      const geom = createSpurGearGeometry({
        teeth,
        module: m,
        thickness,
        boreRadius: Math.max(0.06, m * 1.3),
        spokes,
        bevel: true,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      gearGroup.add(mesh);

      // Machined stainless steel axle & synthetic ruby jewel bearing cap
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, thickness + 0.08, 16), steelMat);
      gearGroup.add(hub);

      const ruby = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.032, 16), rubyMat);
      ruby.position.y = thickness / 2 + 0.045;
      gearGroup.add(ruby);

      trainGroup.add(gearGroup);

      const node: MeshedGearNode = {
        mesh: gearGroup,
        teeth,
        x: gx,
        z: gz,
        parentIndex,
        contactGamma: gamma,
      };
      this.topGearTrain.push(node);
      return node;
    };

    // G1: Wind Lever Primary Spur Gear (22T, coaxial with wind lever & take-up spool)
    const g1 = addMeshedGear(22, 0.14, 5, -1, { x: -2.4, z: -0.06 }, brassMat);

    // G2: Intermediate Transfer Spur Gear (14T, directly drives vertical sprocket shaft)
    const g2 = addMeshedGear(14, 0.14, 4, 0, { angle: -0.18 }, darkBrassMat);

    // G3: Shutter Speed & Curtain Tension Main Wheel (18T, coaxial with top shutter speed dial)
    const g3 = addMeshedGear(18, 0.14, 5, 1, { angle: 0.25 }, brassMat);

    // G4: Curtain Drum Drive Pinion (12T, feeds shutter curtain rollers & escapement)
    addMeshedGear(12, 0.13, 3, 2, { angle: -0.34 }, darkBrassMat);

    // G5: Frame Counter Star-Wheel Drive Gear (12T, positioned toward front-left under clear deck)
    const g5 = addMeshedGear(12, 0.13, 0, 1, { angle: 1.18 }, brassMat);

    // Frame Counter Printed Dial sitting atop G5 so users see frame numbers rotate through top shell!
    this.frameCounterWheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.03, 32),
      new THREE.MeshStandardMaterial({
        map: this.textures.frameCounterMap,
        metalness: 0.45,
        roughness: 0.35,
      })
    );
    this.frameCounterWheel.position.set(g5.x, gearY + 0.15, g5.z);
    trainGroup.add(this.frameCounterWheel);

    // Sawtooth Brass Ratchet Wheel + Blued-Steel Spring Pawl coaxially above G1!
    this.ratchetWheelMesh = new THREE.Mesh(
      createRatchetWheelGeometry(24, 0.44, 0.085),
      brassMat
    );
    this.ratchetWheelMesh.position.set(g1.x, gearY + 0.18, g1.z);
    trainGroup.add(this.ratchetWheelMesh);

    this.pawlPivot.position.set(g1.x + 0.56, gearY + 0.18, g1.z + 0.28);
    const pawlArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.065), bluedSteelMat);
    pawlArm.position.set(-0.14, 0, -0.05);
    pawlArm.rotation.y = 0.45;
    const pawlPin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 12), steelMat);
    this.pawlPivot.add(pawlArm, pawlPin);
    trainGroup.add(this.pawlPivot);

    // Helical brass torsion spring coils visible around G1 shaft
    const springRingGeo = new THREE.TorusGeometry(0.24, 0.018, 8, 28);
    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(springRingGeo, steelMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(g1.x, 1.05 + i * 0.055, g1.z);
      trainGroup.add(coil);
    }

    // Vertical stainless drive shafts linking top gear train down into film chamber
    const mainSpoolShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.75, 16), steelMat);
    mainSpoolShaft.position.set(g1.x, 0.15, g1.z);
    trainGroup.add(mainSpoolShaft);

    const sprocketShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 2.55, 16), steelMat);
    sprocketShaft.position.set(g2.x, 0.12, g2.z);
    trainGroup.add(sprocketShaft);

    const dialShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.92, 16), steelMat);
    dialShaft.position.set(g3.x, 1.48, g3.z);
    trainGroup.add(dialShaft);

    // Lower Tier Brass Gear Pair (y = +0.76) directly meshing Take-Up Spool & Sprocket Roller!
    // Exact center distance between G1 (-2.40, -0.06) and G2 (-1.515, -0.221) is 0.900.
    // Use module mLow = 0.050 -> zA = 20 (r=0.50), zB = 16 (r=0.40) -> d = 0.900 EXACT!
    this.lowerSpoolGear = new THREE.Mesh(
      createSpurGearGeometry({ teeth: 20, module: 0.05, thickness: 0.12, boreRadius: 0.1, spokes: 5 }),
      brassMat
    );
    this.lowerSpoolGear.position.set(g1.x, 0.76, g1.z);
    trainGroup.add(this.lowerSpoolGear);

    this.lowerSprocketGear = new THREE.Mesh(
      createSpurGearGeometry({ teeth: 16, module: 0.05, thickness: 0.12, boreRadius: 0.08, spokes: 4 }),
      darkBrassMat
    );
    this.lowerSprocketGear.position.set(g2.x, 0.76, g2.z);
    trainGroup.add(this.lowerSprocketGear);

    // Slow-Speed Clockwork Escapement Governor Trio (tiny watchmaker gears near center-rear top deck)
    const escM = 0.03;
    const escSpecs = [
      { teeth: 16, x: 0.44, z: -0.36, mat: brassMat },
      { teeth: 12, x: 0.44 + ((16 + 12) * escM) / 2, z: -0.36, mat: darkBrassMat },
      { teeth: 10, x: 0.44 + ((16 + 12) * escM) / 2 + ((12 + 10) * escM) / 2, z: -0.36, mat: brassMat },
    ];
    for (const spec of escSpecs) {
      const eg = new THREE.Mesh(
        createSpurGearGeometry({ teeth: spec.teeth, module: escM, thickness: 0.075, boreRadius: 0.04, spokes: 3 }),
        spec.mat
      );
      eg.position.set(spec.x, 1.24, spec.z);
      trainGroup.add(eg);
      this.escapementGears.push(eg);

      const jw = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.095, 12), rubyMat);
      jw.position.set(spec.x, 1.25, spec.z);
      trainGroup.add(jw);
    }

    // Blued-steel vibrating anchor pallet fork next to escapement star wheel
    this.escapementPallet.position.set(1.22, 1.26, -0.22);
    const forkBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.045), bluedSteelMat);
    forkBar.position.set(-0.08, 0, -0.05);
    this.escapementPallet.add(forkBar);
    trainGroup.add(this.escapementPallet);

    this.rootGroup.add(trainGroup);
  }

  private buildFilmTransportSystem(
    brassMat: THREE.Material,
    steelMat: THREE.Material,
    blackAnodizedMat: THREE.Material,
    chromeMat: THREE.Material
  ): void {
    const filmGroup = new THREE.Group();

    // 1. RIGHT CHAMBER (+X): 35mm Film Canister (NEONPAN 400)
    const canisterGroup = new THREE.Group();
    canisterGroup.position.set(2.36, -0.32, -0.1);

    // Outer painted metal cartridge body
    const canisterBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 2.08, 36, 1, true),
      new THREE.MeshStandardMaterial({
        map: this.textures.filmCanisterMap,
        metalness: 0.42,
        roughness: 0.34,
        envMapIntensity: 1.25,
      })
    );
    // Rotate so the bold NEONPAN 400 typography faces both front and rear attractively
    canisterBody.rotation.y = Math.PI * 0.72;
    canisterGroup.add(canisterBody);

    // Crimped matte-black end caps
    const capGeo = new THREE.CylinderGeometry(0.575, 0.575, 0.1, 32);
    const topCap = new THREE.Mesh(capGeo, blackAnodizedMat);
    topCap.position.y = 1.06;
    const botCap = new THREE.Mesh(capGeo, blackAnodizedMat);
    botCap.position.y = -1.06;
    canisterGroup.add(topCap, botCap);

    // Light-trap velvet exit lip pointing toward the film gate (-X / -Z)
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.04, 0.14), blackAnodizedMat);
    lip.position.set(-0.54, 0, -0.26);
    lip.rotation.y = 0.25;
    canisterGroup.add(lip);

    // Rotating internal cartridge spool core protruding up to meet rewind fork
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.52, 20), chromeMat);
    core.position.y = 0.12;
    const forkNotch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.06), brassMat);
    forkNotch.position.y = 1.4;
    this.filmCanisterSpool.add(core, forkNotch);
    canisterGroup.add(this.filmCanisterSpool);

    // Vertical shaft up to top rewind crank
    const rewindShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 16), steelMat);
    rewindShaft.position.y = 1.82;
    canisterGroup.add(rewindShaft);

    filmGroup.add(canisterGroup);

    // 2. PERFORATED 35mm CELLULOSE FILM STRIP (visible across focal plane from rear & through shutter slit!)
    const filmMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.filmStripMap,
      alphaMap: this.textures.filmStripAlpha,
      transparent: true,
      alphaTest: 0.15,
      opacity: 0.92,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide,
    });

    // Main taut film ribbon spanning from canister exit lip across film gate to sprocket roller
    const mainFilmStrip = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 1.54), filmMat);
    mainFilmStrip.position.set(0.16, -0.22, -0.49);
    filmGroup.add(mainFilmStrip);

    // Angled film leader transitioning from sprocket roller onto take-up spool
    const tailFilmStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.54), filmMat);
    tailFilmStrip.position.set(-1.92, -0.22, -0.34);
    tailFilmStrip.rotation.y = -0.34;
    filmGroup.add(tailFilmStrip);

    // 3. TOOTHED BRASS FILM SPROCKET ROLLER (x = -1.515, z = -0.221, coaxially driven by G2!)
    this.sprocketRollerGroup.position.set(-1.515, -0.22, -0.221);
    const rollerDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.66, 24), brassMat);
    this.sprocketRollerGroup.add(rollerDrum);

    // Upper & lower precision toothed sprocket wheels engaging the 35mm perforations
    const sprocketWheelGeo = createSpurGearGeometry({
      teeth: 8,
      module: 0.056,
      thickness: 0.09,
      boreRadius: 0.12,
      bevel: false,
    });
    const upperSprocket = new THREE.Mesh(sprocketWheelGeo, steelMat);
    upperSprocket.position.y = 0.66;
    const lowerSprocket = new THREE.Mesh(sprocketWheelGeo, steelMat);
    lowerSprocket.position.y = -0.66;
    this.sprocketRollerGroup.add(upperSprocket, lowerSprocket);
    filmGroup.add(this.sprocketRollerGroup);

    // 4. LEFT CHAMBER (-X): LEICA-STYLE TULIP TAKE-UP SPOOL (x = -2.40, z = -0.06, driven by G1!)
    this.takeUpSpoolGroup.position.set(-2.4, -0.24, -0.06);
    const spoolCore = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.72, 28), blackAnodizedMat);
    this.takeUpSpoolGroup.add(spoolCore);

    // Wound film coils around the take-up spool (amber-sepia wrapped cylinder)
    const woundFilm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.54, 28, 1, true),
      new THREE.MeshPhysicalMaterial({
        map: this.textures.filmStripMap,
        roughness: 0.2,
        clearcoat: 0.8,
        side: THREE.DoubleSide,
      })
    );
    this.takeUpSpoolGroup.add(woundFilm);

    // Brass top & bottom tulip flanges with milled indicator slots so rotation is super clear!
    const flangeGeo = new THREE.CylinderGeometry(0.51, 0.51, 0.08, 28);
    const topFlange = new THREE.Mesh(flangeGeo, brassMat);
    topFlange.position.y = 0.84;
    const botFlange = new THREE.Mesh(flangeGeo, brassMat);
    botFlange.position.y = -0.84;
    this.takeUpSpoolGroup.add(topFlange, botFlange);

    // 3 Tulip prongs protruding at bottom of take-up spool (iconic Leica M quick-load signature)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.35, 0.07), brassMat);
      prong.position.set(Math.cos(a) * 0.39, -0.96, Math.sin(a) * 0.39);
      prong.rotation.y = -a;
      this.takeUpSpoolGroup.add(prong);
    }

    filmGroup.add(this.takeUpSpoolGroup);
    this.rootGroup.add(filmGroup);
  }

  private buildShutterCurtains(
    brassMat: THREE.Material,
    steelMat: THREE.Material,
    blackAnodizedMat: THREE.Material
  ): void {
    const shutterGroup = new THREE.Group();

    const clothMat1 = new THREE.MeshStandardMaterial({
      color: '#1b1d22',
      roughness: 0.82,
      metalness: 0.08,
      bumpMap: this.textures.shutterClothBump,
      bumpScale: 0.018,
      side: THREE.DoubleSide,
    });
    const clothMat2 = new THREE.MeshStandardMaterial({
      color: '#23262d',
      roughness: 0.78,
      metalness: 0.1,
      bumpMap: this.textures.shutterClothBump,
      bumpScale: 0.018,
      side: THREE.DoubleSide,
    });

    // Curtain 1 (Opening Curtain): spans from curtain1EdgeX to gateRightX
    this.curtain1Mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.44), clothMat1);
    this.curtain1Mesh.position.set(this.gateCenterX, -0.22, -0.21);
    shutterGroup.add(this.curtain1Mesh);

    // Gleaming machined brass leading-edge baffle strip on Curtain 1
    this.curtain1Bar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.48, 0.032), brassMat);
    this.curtain1Bar.position.set(this.gateLeftX, -0.22, -0.205);
    shutterGroup.add(this.curtain1Bar);

    // Curtain 2 (Closing Curtain): spans from gateLeftX to curtain2EdgeX
    this.curtain2Mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.44), clothMat2);
    this.curtain2Mesh.position.set(this.gateCenterX, -0.22, -0.26);
    shutterGroup.add(this.curtain2Mesh);

    // Polished steel leading-edge baffle strip on Curtain 2 (high contrast against dark cloth!)
    this.curtain2Bar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.48, 0.032), steelMat);
    this.curtain2Bar.position.set(this.gateRightX, -0.22, -0.255);
    shutterGroup.add(this.curtain2Bar);

    // Twin vertical brass shutter curtain rollers flanking the film gate
    const rollerGeo = new THREE.CylinderGeometry(0.115, 0.115, 1.66, 20);
    this.curtainLeftRoller = new THREE.Mesh(rollerGeo, brassMat);
    this.curtainLeftRoller.position.set(this.gateLeftX - 0.14, -0.22, -0.24);
    // Add machined spline ring on roller so rotation is clearly visible
    const lCollar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.07), blackAnodizedMat);
    lCollar.position.y = 0.72;
    this.curtainLeftRoller.add(lCollar);

    this.curtainRightRoller = new THREE.Mesh(rollerGeo, brassMat);
    this.curtainRightRoller.position.set(this.gateRightX + 0.14, -0.22, -0.24);
    const rCollar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.07), blackAnodizedMat);
    rCollar.position.y = 0.72;
    this.curtainRightRoller.add(rCollar);

    shutterGroup.add(this.curtainLeftRoller, this.curtainRightRoller);
    this.rootGroup.add(shutterGroup);
  }

  private buildRangefinderOptics(
    chromeMat: THREE.Material,
    brassMat: THREE.Material,
    blackAnodizedMat: THREE.Material
  ): void {
    const vfGroup = new THREE.Group();

    // Optical Rangefinder Beam-Splitter Glass Prism Block inside upper-right housing
    const prismGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#a8dcff',
      metalness: 0.08,
      roughness: 0.05,
      transparent: true,
      opacity: 0.44,
      clearcoat: 1.0,
      ior: 1.56,
      envMapIntensity: 2.0,
    });

    const mainPrism = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.56, 0.92), prismGlassMat);
    mainPrism.position.set(1.62, 1.42, 0.12);
    vfGroup.add(mainPrism);

    // 45-degree semi-silvered golden beam-splitter mirror inside the prism
    const beamSplitter = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.52),
      new THREE.MeshPhysicalMaterial({
        color: '#ffe0a3',
        metalness: 0.85,
        roughness: 0.08,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    beamSplitter.position.set(1.62, 1.42, 0.12);
    beamSplitter.rotation.y = Math.PI / 4;
    vfGroup.add(beamSplitter);

    // Secondary rangefinder mirror (left-center) + horizontal brass coupling cam arm!
    const secondaryMirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.34, 0.06),
      chromeMat
    );
    secondaryMirror.position.set(-0.22, 1.44, 0.45);
    secondaryMirror.rotation.y = -Math.PI / 4;
    vfGroup.add(secondaryMirror);

    const opticalTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 1.75, 16),
      new THREE.MeshPhysicalMaterial({
        color: '#88c5f0',
        transparent: true,
        opacity: 0.28,
        roughness: 0.1,
      })
    );
    opticalTube.rotation.z = Math.PI / 2;
    opticalTube.position.set(0.72, 1.44, 0.36);
    vfGroup.add(opticalTube);

    // Luminous Viewfinder Flash Feedback Elements (front objective window, frameline diffuser, rear eyepiece)
    this.vfGlowMat = new THREE.MeshBasicMaterial({
      color: '#fff3cf',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });

    // Front large brightline viewfinder window (viewer's right, +X)
    const vfFrameFront = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.66, 0.1), chromeMat);
    vfFrameFront.position.set(1.68, 1.42, 0.85);
    const vfGlassFront = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.54),
      createLensCoatingMaterial({
        filmThicknessNm: 390,
        coatingStrength: 0.9,
        glassTint: '#1a2c38',
        baseAlpha: 0.34,
      })
    );
    vfGlassFront.position.set(1.68, 1.42, 0.905);
    const vfFlashFront = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.54), this.vfGlowMat);
    vfFlashFront.position.set(1.68, 1.42, 0.912);
    vfGroup.add(vfFrameFront, vfGlassFront, vfFlashFront);

    // Center ribbed frameline illuminator window (frosted condenser)
    const illumFrame = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.42, 0.09), chromeMat);
    illumFrame.position.set(0.62, 1.44, 0.85);
    const illumGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.32),
      new THREE.MeshStandardMaterial({
        color: '#dde5f0',
        roughness: 0.55,
        metalness: 0.1,
        bumpMap: this.textures.knurlBump,
        bumpScale: 0.02,
      })
    );
    illumGlass.position.set(0.62, 1.44, 0.9);
    const illumFlash = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.32), this.vfGlowMat);
    illumFlash.position.set(0.62, 1.44, 0.906);
    vfGroup.add(illumFrame, illumGlass, illumFlash);

    // Small rangefinder coincidence window (front center-left)
    const rfWinFrame = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.09), chromeMat);
    rfWinFrame.position.set(-0.22, 1.44, 0.85);
    const rfWinGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.28),
      createLensCoatingMaterial({
        filmThicknessNm: 480,
        coatingStrength: 0.95,
        glassTint: '#2b2012',
        baseAlpha: 0.38,
      })
    );
    rfWinGlass.position.set(-0.22, 1.44, 0.9);
    vfGroup.add(rfWinFrame, rfWinGlass);

    // Rear Viewfinder Eyepiece (with glowing 50mm brightline frameline flash!)
    const eyepieceCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.18, 28), blackAnodizedMat);
    eyepieceCollar.rotation.x = Math.PI / 2;
    eyepieceCollar.position.set(1.68, 1.42, -0.89);
    const eyepieceRim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 12, 28), chromeMat);
    eyepieceRim.position.set(1.68, 1.42, -0.97);
    const eyepieceGlass = new THREE.Mesh(
      new THREE.CircleGeometry(0.29, 28),
      createLensCoatingMaterial({
        filmThicknessNm: 410,
        coatingStrength: 0.85,
        glassTint: '#11202c',
        baseAlpha: 0.4,
      })
    );
    eyepieceGlass.rotation.y = Math.PI;
    eyepieceGlass.position.set(1.68, 1.42, -0.96);

    // Glowing brightline reticle inside the eyepiece
    this.vfBrightlineMat = new THREE.MeshBasicMaterial({
      color: '#ffefc2',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    const brightlineRing = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.21, 4), this.vfBrightlineMat);
    brightlineRing.rotation.z = Math.PI / 4;
    brightlineRing.position.set(1.68, 1.42, -0.94);

    // Brass rangefinder roller cam lever linking lens mount to prism
    const rfCamArm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.09), brassMat);
    rfCamArm.position.set(0.45, 1.16, 0.56);
    rfCamArm.rotation.z = 0.14;

    vfGroup.add(eyepieceCollar, eyepieceRim, eyepieceGlass, brightlineRing, rfCamArm);
    this.rootGroup.add(vfGroup);
  }

  private buildTopControls(
    brassMat: THREE.Material,
    chromeMat: THREE.Material,
    blackAnodizedMat: THREE.Material,
    knurledBlackMat: THREE.Material,
    knurledChromeMat: THREE.Material
  ): void {
    const controlsGroup = new THREE.Group();

    // 1. TOP FILM ADVANCE LEVER (`顶部过片扳手`) at x = -2.40, y = 1.92, z = -0.06
    this.windLeverPivot.position.set(-2.4, 1.94, -0.06);

    this.leverAccentMat = new THREE.MeshStandardMaterial({
      color: '#e0b55a',
      emissive: '#3a2505',
      emissiveIntensity: 0.2,
      metalness: 0.92,
      roughness: 0.2,
      envMapIntensity: 1.5,
    });

    // Machined brass hub boss
    const leverHub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.16, 28), chromeMat);
    this.windLeverPivot.add(leverHub);

    // Sculpted ergonomic Leica curved brass lever pointing along -Z (towards photographer's thumb)
    const leverArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 1.38), this.leverAccentMat);
    leverArm.position.set(-0.08, 0.04, -0.68);
    leverArm.rotation.y = 0.16;
    leverArm.castShadow = true;
    this.windLeverPivot.add(leverArm);

    // Curved thumb-tip black vulcanite ergonomic paddle at end of lever (sweeps cleanly outward!)
    const tipPivot = new THREE.Group();
    tipPivot.position.set(-0.22, 0.04, -1.32);
    tipPivot.rotation.y = -0.34;
    const tipCore = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.54), knurledBlackMat);
    tipCore.position.set(-0.06, 0, -0.2);
    const tipCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.15, 18), blackAnodizedMat);
    tipCap.position.set(-0.06, 0, -0.47);
    const tipPin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 14), brassMat);
    tipPivot.add(tipCore, tipCap, tipPin);
    this.windLeverPivot.add(tipPivot);

    // Generous invisible hit collider for effortless 3D click & drag!
    const leverHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.65, 2.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    leverHit.position.set(-0.15, 0.12, -0.92);
    this.windLeverPivot.add(leverHit);
    this.hitTargets.push({ mesh: leverHit, part: 'lever' });
    this.hitTargets.push({ mesh: leverArm, part: 'lever' });
    this.hitTargets.push({ mesh: tipCore, part: 'lever' });

    controlsGroup.add(this.windLeverPivot);

    // 2. COAXIAL SHUTTER RELEASE BUTTON (`快门键`) nested inside the wind lever hub!
    const shutterCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.24, 24), knurledChromeMat);
    shutterCollar.position.set(-2.4, 2.1, -0.06);
    controlsGroup.add(shutterCollar);

    this.shutterBtnMat = new THREE.MeshStandardMaterial({
      color: '#d9382e',
      emissive: '#3a0805',
      emissiveIntensity: 0.22,
      metalness: 0.55,
      roughness: 0.24,
      envMapIntensity: 1.4,
    });

    this.shutterPlunger.position.set(-2.4, 2.26, -0.06);
    const plungerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 24), chromeMat);
    const softReleaseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.085, 28), this.shutterBtnMat);
    softReleaseCap.position.y = 0.12;
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 10, 28), brassMat);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 0.16;
    this.shutterPlunger.add(plungerStem, softReleaseCap, brassRing);

    const shutterHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.55, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    shutterHit.position.y = 0.14;
    this.shutterPlunger.add(shutterHit);
    this.hitTargets.push({ mesh: shutterHit, part: 'shutter' });
    this.hitTargets.push({ mesh: softReleaseCap, part: 'shutter' });

    controlsGroup.add(this.shutterPlunger);

    // 3. TOP SHUTTER SPEED DIAL (`快门速度转盘`) coaxial with G3 (-0.742, y=2.04, z=-0.015)
    this.shutterDialGroup.position.set(-0.742, 2.02, -0.015);
    const dialBody = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.45, 0.24, 32), knurledBlackMat);
    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 32),
      new THREE.MeshStandardMaterial({
        map: this.textures.shutterDialMap,
        metalness: 0.5,
        roughness: 0.35,
      })
    );
    dialFace.rotation.x = -Math.PI / 2;
    dialFace.position.y = 0.122;
    const dialHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.4, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.shutterDialGroup.add(dialBody, dialFace, dialHit);
    this.hitTargets.push({ mesh: dialHit, part: 'speedDial' });
    controlsGroup.add(this.shutterDialGroup);

    // Fixed red index marker next to shutter speed dial
    const speedIndex = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 0.12),
      new THREE.MeshBasicMaterial({ color: '#e6392e' })
    );
    speedIndex.position.set(-0.742, 1.94, 0.5);
    controlsGroup.add(speedIndex);

    // 4. ACCESSORY COLD / HOT SHOE (center top plate)
    const shoeBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.88), chromeMat);
    shoeBase.position.set(0.48, 1.92, -0.05);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.88), chromeMat);
    railL.position.set(0.09, 1.99, -0.05);
    const railR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.88), chromeMat);
    railR.position.set(0.87, 1.99, -0.05);
    const syncContact = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 16), brassMat);
    syncContact.position.set(0.48, 1.97, -0.05);
    controlsGroup.add(shoeBase, railL, railR, syncContact);

    // 5. CLASSIC ANGLED FOLDING REWIND CRANK (`倒片摇把`) at top-right (+X) above film canister
    this.rewindCrankGroup.position.set(2.36, 1.94, -0.1);
    const rewindBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.22, 28), chromeMat);
    const crankTower = new THREE.Group();
    crankTower.position.set(0, 0.14, 0);
    crankTower.rotation.z = -0.36; // Classic Leica M4/M6 25-degree canted rewind crank!
    const crankDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.24, 24), knurledChromeMat);
    const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.46), chromeMat);
    crankArm.position.set(0, 0.14, -0.18);
    const crankKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 16), brassMat);
    crankKnob.position.set(0, 0.24, -0.38);
    crankTower.add(crankDrum, crankArm, crankKnob);
    this.rewindCrankGroup.add(rewindBase, crankTower);
    controlsGroup.add(this.rewindCrankGroup);

    this.rootGroup.add(controlsGroup);
  }

  private buildMultiCoatedLens(
    chromeMat: THREE.Material,
    blackAnodizedMat: THREE.Material,
    knurledBlackMat: THREE.Material,
    knurledChromeMat: THREE.Material,
    brassMat: THREE.Material
  ): void {
    const lensGroup = new THREE.Group();
    lensGroup.position.set(this.gateCenterX, -0.22, 0.86);

    // 1. M-Bayonet Satin Chrome Mount Flange with signature red alignment dot
    const mountFlange = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.4, 0.16, 48), chromeMat);
    mountFlange.rotation.x = Math.PI / 2;
    mountFlange.position.z = 0.08;
    lensGroup.add(mountFlange);

    const redMountDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 14, 14),
      new THREE.MeshBasicMaterial({ color: '#e52b22' })
    );
    redMountDot.position.set(0, 1.24, 0.17);
    lensGroup.add(redMountDot);

    // Lens release button next to bayonet flange
    const releaseGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 20), chromeMat);
    releaseGuard.rotation.x = Math.PI / 2;
    releaseGuard.position.set(-1.46, -0.52, 0.06);
    lensGroup.add(releaseGuard);

    // 2. Stepped Machined Anodized Focusing & Distance Barrel
    const rearBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(1.24, 1.28, 0.62, 48, 1, true),
      new THREE.MeshStandardMaterial({
        map: this.textures.lensDistanceMap,
        metalness: 0.52,
        roughness: 0.34,
        envMapIntensity: 1.2,
      })
    );
    rearBarrel.rotation.x = Math.PI / 2;
    rearBarrel.rotation.y = Math.PI * 0.5;
    rearBarrel.position.z = 0.46;
    lensGroup.add(rearBarrel);

    // Knurled focusing ring with scalloped Leica focusing tab
    this.focusRingGroup.position.z = 0.94;
    const focusRing = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 0.38, 48), knurledBlackMat);
    focusRing.rotation.x = Math.PI / 2;
    const focusTab = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.26), chromeMat);
    focusTab.position.set(-0.42, -1.26, 0);
    focusTab.rotation.z = -0.32;
    this.focusRingGroup.add(focusRing, focusTab);
    lensGroup.add(this.focusRingGroup);

    // Interactive Click-Stop Aperture Ring (knurled silver-accented ring)
    this.apertureRingGroup.position.z = 1.44;
    const apRing = new THREE.Mesh(new THREE.CylinderGeometry(1.21, 1.23, 0.42, 48), knurledChromeMat);
    apRing.rotation.x = Math.PI / 2;
    const apIndexRing = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.14, 48), blackAnodizedMat);
    apIndexRing.rotation.x = Math.PI / 2;
    apIndexRing.position.z = -0.18;
    const apHit = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.3, 0.48, 24),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    apHit.rotation.x = Math.PI / 2;
    this.apertureRingGroup.add(apRing, apIndexRing, apHit);
    this.hitTargets.push({ mesh: apHit, part: 'aperture' });
    lensGroup.add(this.apertureRingGroup);

    // Front stepped matte-black optical hood & filter thread collar
    const frontCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.2, 0.56, 48, 1, true), blackAnodizedMat);
    frontCollar.rotation.x = Math.PI / 2;
    frontCollar.position.z = 1.92;
    lensGroup.add(frontCollar);

    // Subtle brass internal helical focusing tube visible inside the outer front lip
    const innerTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.98, 0.98, 2.0, 40, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#090a0d',
        metalness: 0.35,
        roughness: 0.85,
        side: THREE.BackSide,
      })
    );
    innerTube.rotation.x = Math.PI / 2;
    innerTube.position.z = 1.1;
    lensGroup.add(innerTube);

    // Machined chamfered silver front filter bezel ring
    const frontRim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.042, 14, 48), chromeMat);
    frontRim.position.z = 2.2;
    lensGroup.add(frontRim);

    // Engraved front optical retaining ring (`OPTIK-M 1:1.4/50 ASPH.`)
    const frontPlate = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1.15, 48),
      new THREE.MeshStandardMaterial({
        map: this.textures.lensFrontRingMap,
        metalness: 0.45,
        roughness: 0.45,
      })
    );
    frontPlate.position.z = 2.17;
    lensGroup.add(frontPlate);

    // Subtle internal gold brass lens-element retaining collar deep inside optical tube
    const innerBrassRetainer = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.024, 10, 40), brassMat);
    innerBrassRetainer.position.z = 1.65;
    lensGroup.add(innerBrassRetainer);

    // 3. REAL 9-BLADE CURVED MECHANICAL IRIS DIAPHRAGM (`光圈叶片收缩`)
    const irisGroup = new THREE.Group();
    irisGroup.position.z = 1.24;

    const bladeGeo = createIrisBladeGeometry(0.84, 0.011);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: '#20242c',
      metalness: 0.82,
      roughness: 0.36,
      envMapIntensity: 1.25,
      side: THREE.DoubleSide,
    });

    const bladeCount = 9;
    const pivotRingRadius = 0.88;
    for (let i = 0; i < bladeCount; i++) {
      const theta = (i / bladeCount) * Math.PI * 2;
      const anchor = new THREE.Group();
      anchor.position.set(Math.cos(theta) * pivotRingRadius, Math.sin(theta) * pivotRingRadius, i * 0.0028);
      // Align local +X along tangent of iris circle pointing inward
      anchor.rotation.z = theta + Math.PI * 0.68;

      const pivot = new THREE.Group();
      const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
      pivot.add(bladeMesh);

      // Tiny brass pivot pin visible on blade outer ring
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.025, 8), brassMat);
      pin.rotation.x = Math.PI / 2;
      anchor.add(pin);

      anchor.add(pivot);
      irisGroup.add(anchor);
      this.irisBladePivots.push(pivot);
    }
    lensGroup.add(irisGroup);

    // 4. MULTI-LAYER COATED 4-ELEMENT OPTICAL GLASS GROUP (`多层镀膜镜头反光`)
    // Helper to build a spherical meniscus cap facing +Z (or -Z for concave optical parallax!)
    const makeLensCap = (
      apertureR: number,
      sphereR: number,
      zApex: number,
      concave: boolean,
      coatingMat: THREE.ShaderMaterial,
      renderOrder: number
    ) => {
      const phiMax = Math.asin(Math.min(0.95, apertureR / sphereR));
      const geo = new THREE.SphereGeometry(sphereR, 48, 28, 0, Math.PI * 2, 0, phiMax);
      // SphereGeometry top cap is along +Y; rotate +X by PI/2 so convex dome bulges toward +Z
      geo.rotateX(Math.PI / 2);
      if (concave) {
        geo.scale(1, 1, -1);
      }
      // Shift so outer edge aligns cleanly at zApex
      const edgeZ = sphereR * Math.cos(phiMax);
      geo.translate(0, 0, concave ? zApex + edgeZ : zApex - edgeZ);

      const mesh = new THREE.Mesh(geo, coatingMat);
      mesh.renderOrder = renderOrder;
      return mesh;
    };

    // Element 4 (Deep Rear Convex Element — warm amber-gold / indigo coating deep behind iris)
    const coatRear = createLensCoatingMaterial({
      filmThicknessNm: 540,
      coatingStrength: 0.92,
      glassTint: '#161224',
      baseAlpha: 0.22,
      accentShift: 120,
    });
    this.lensCoatingMats.push(coatRear);
    lensGroup.add(makeLensCap(0.84, 2.2, 0.82, false, coatRear, 11));

    // Element 3 (Mid-Rear Inner Group — sapphire-cyan / violet AR reflection behind iris)
    const coatMid = createLensCoatingMaterial({
      filmThicknessNm: 410,
      coatingStrength: 0.86,
      glassTint: '#0d1d29',
      baseAlpha: 0.16,
      accentShift: 45,
    });
    this.lensCoatingMats.push(coatMid);
    lensGroup.add(makeLensCap(0.86, 2.4, 1.06, true, coatMid, 12));

    // Element 2 (Inner Concave Meniscus in front of iris — counter-gliding magenta / emerald parallax!)
    const coatInnerConcave = createLensCoatingMaterial({
      filmThicknessNm: 360,
      coatingStrength: 1.05,
      glassTint: '#1a1026',
      baseAlpha: 0.16,
      accentShift: 185,
    });
    this.lensCoatingMats.push(coatInnerConcave);
    lensGroup.add(makeLensCap(0.87, 2.35, 1.72, true, coatInnerConcave, 14));

    // Element 1 (Hero Front Convex Meniscus — iconic Leica emerald-green ↔ royal-amethyst multi-coating!)
    const coatFront = createLensCoatingMaterial({
      filmThicknessNm: 465,
      coatingStrength: 1.22,
      glassTint: '#0c1c1a',
      baseAlpha: 0.18,
      accentShift: 20,
    });
    this.lensCoatingMats.push(coatFront);
    lensGroup.add(makeLensCap(0.89, 2.15, 2.03, false, coatFront, 16));

    this.rootGroup.add(lensGroup);
  }

  private buildTranslucentOuterShell(
    chromeMat: THREE.Material,
    brassMat: THREE.Material,
    bluedSteelMat: THREE.Material
  ): void {
    const shellGroup = new THREE.Group();
    const W = 7.0;
    const D = 1.72;
    const wall = 0.085;

    // 1. Main Translucent Smoked-Glass Mid-Body Wrap (hollow stadium shell with clear front lens cutout look)
    const bodyWallShape = createRangefinderShellWallShape(W, D, wall);
    const midShellGeo = new THREE.ExtrudeGeometry(bodyWallShape, {
      depth: 2.46,
      bevelEnabled: true,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      bevelSegments: 2,
      curveSegments: 32,
    });
    midShellGeo.rotateX(Math.PI / 2);
    const midShell = new THREE.Mesh(midShellGeo, this.shellGlassMat);
    midShell.position.y = 0.92;
    midShell.renderOrder = 20;
    shellGroup.add(midShell);

    // 2. Translucent Crystal Top Plate Housing (lets you look directly down into the meshing brass gears & rangefinder prism!)
    const topWallShape = createRangefinderShellWallShape(W, D, wall);
    const topWallGeo = new THREE.ExtrudeGeometry(topWallShape, {
      depth: 0.92,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 2,
      curveSegments: 32,
    });
    topWallGeo.rotateX(Math.PI / 2);
    const topWall = new THREE.Mesh(topWallGeo, this.shellTopMat);
    topWall.position.y = 1.88;
    topWall.renderOrder = 21;
    shellGroup.add(topWall);

    // Clear top cap lid (horizontal crystal roof over the gears)
    const topLidShape = createRangefinderBodyShape(W - 0.06, D - 0.06);
    const topLidGeo = new THREE.ExtrudeGeometry(topLidShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelSize: 0.015,
      bevelThickness: 0.015,
      bevelSegments: 2,
      curveSegments: 32,
    });
    topLidGeo.rotateX(Math.PI / 2);
    const topLid = new THREE.Mesh(topLidGeo, this.shellTopMat);
    topLid.position.y = 1.9;
    topLid.renderOrder = 22;
    shellGroup.add(topLid);

    // 3. Clear Rear Inspection Door (framed in satin chrome so film canister, perforated film & shutter curtains gleam!)
    const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 2.24), this.shellBackDoorMat);
    rearGlass.rotation.y = Math.PI;
    rearGlass.position.set(0, -0.32, -D / 2 - 0.005);
    rearGlass.renderOrder = 21;
    shellGroup.add(rearGlass);

    // 4. Precision CNC-Machined Satin Chrome Bezel Rims (defines the iconic Leica silhouette crisply!)
    const bezelShape = createRangefinderShellWallShape(W + 0.04, D + 0.04, 0.07);
    const makeBezel = (height: number, yPos: number, mat: THREE.Material) => {
      const geo = new THREE.ExtrudeGeometry(bezelShape, {
        depth: height,
        bevelEnabled: true,
        bevelSize: 0.018,
        bevelThickness: 0.018,
        bevelSegments: 2,
        curveSegments: 32,
      });
      geo.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.y = yPos;
      return m;
    };

    // Top crown bezel, waist belt bezel (separating top deck from body), and baseplate rim
    shellGroup.add(makeBezel(0.085, 1.91, chromeMat));
    shellGroup.add(makeBezel(0.095, 0.96, chromeMat));
    shellGroup.add(makeBezel(0.28, -1.58, chromeMat));

    // Solid bottom baseplate cap with classic tripod socket & brass twist-lock key
    const baseCapShape = createRangefinderBodyShape(W + 0.02, D + 0.02);
    const baseCapGeo = new THREE.ExtrudeGeometry(baseCapShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 2,
      curveSegments: 32,
    });
    baseCapGeo.rotateX(Math.PI / 2);
    const baseCap = new THREE.Mesh(baseCapGeo, chromeMat);
    baseCap.position.y = -1.84;
    shellGroup.add(baseCap);

    // Brass Leica baseplate twist-lock latch & 1/4" tripod bush underneath
    const baseLock = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), brassMat);
    baseLock.position.set(-2.35, -1.91, 0);
    const tripodSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 20), brassMat);
    tripodSocket.position.set(2.1, -1.91, 0);
    shellGroup.add(baseLock, tripodSocket);

    // Subtle blued-steel case perimeter screws along top front/back bevel
    const screwGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.05, 12);
    const screwCoords: [number, number, number][] = [
      [-2.85, 1.92, 0.56],
      [-1.35, 1.92, 0.68],
      [1.35, 1.92, 0.68],
      [2.85, 1.92, 0.56],
      [-2.85, 1.92, -0.56],
      [2.85, 1.92, -0.56],
    ];
    for (const [sx, sy, sz] of screwCoords) {
      const sc = new THREE.Mesh(screwGeo, bluedSteelMat);
      sc.position.set(sx, sy, sz);
      shellGroup.add(sc);
    }

    this.rootGroup.add(shellGroup);
  }

  // =========================================================================
  // MECHANICAL KINEMATICS (EXACT GEAR MESHING, FILM ADVANCE, CURTAINS, IRIS)
  // =========================================================================

  /**
   * Computes exact counter-rotating interlocking angles for every gear in the train
   * so no teeth ever overlap or clip at any rotation angle.
   */
  private updateGearTrain(rootTheta: number): void {
    const angles: number[] = new Array(this.topGearTrain.length).fill(0);
    for (let i = 0; i < this.topGearTrain.length; i++) {
      const node = this.topGearTrain[i];
      if (node.parentIndex < 0) {
        angles[i] = rootTheta;
      } else {
        const parent = this.topGearTrain[node.parentIndex];
        const parentTheta = angles[node.parentIndex];
        const g = node.contactGamma;
        // Exact pitch-circle tooth-in-valley meshing formula
        angles[i] = g + Math.PI - ((g - parentTheta) * parent.teeth + Math.PI) / node.teeth;
      }
      node.mesh.rotation.y = angles[i];
    }

    // Sync ratchet wheel directly with root G1
    this.ratchetWheelMesh.rotation.y = rootTheta;

    // Sync blued-steel ratchet pawl rocking over each of the 24 sawteeth
    const toothPhase = ((rootTheta * 24) / (Math.PI * 2)) % 1;
    const positivePhase = toothPhase < 0 ? toothPhase + 1 : toothPhase;
    this.pawlPivot.rotation.y = positivePhase * 0.22;

    // Sync lower tier take-up spool gear (20T) & sprocket gear (16T)
    if (this.topGearTrain.length >= 2) {
      const gamma12 = this.topGearTrain[1].contactGamma;
      this.lowerSpoolGear.rotation.y = rootTheta;
      this.lowerSprocketGear.rotation.y =
        gamma12 + Math.PI - ((gamma12 - rootTheta) * 20 + Math.PI) / 16;

      // Rotate physical take-up spool, sprocket drum, canister core, rewind crank & frame counter wheel
      this.takeUpSpoolGroup.rotation.y = rootTheta;
      this.sprocketRollerGroup.rotation.y = this.lowerSprocketGear.rotation.y;
      this.filmCanisterSpool.rotation.y = rootTheta * 0.65;
      this.rewindCrankGroup.rotation.y = rootTheta * 0.65;
    }

    // Frame counter star wheel indexes gently
    this.frameCounterWheel.rotation.y = -((this.frameCount - 1) / this.maxFrames) * Math.PI * 2;
  }

  /**
   * Positions the dual horizontal cloth shutter curtains inside the 24x36mm gate.
   * edge1X: Curtain 1 leading edge (covers [edge1X .. gateRightX])
   * edge2X: Curtain 2 leading edge (covers [gateLeftX .. edge2X])
   * Light passes through the open slit [edge2X .. edge1X] when edge1X > edge2X!
   */
  private setShutterCurtainEdges(edge1X: number, edge2X: number): void {
    const c1Left = Math.max(this.gateLeftX, Math.min(this.gateRightX, edge1X));
    const c1Width = Math.max(0.015, this.gateRightX - c1Left);
    this.curtain1Mesh.scale.x = c1Width;
    this.curtain1Mesh.position.x = c1Left + c1Width / 2;
    this.curtain1Bar.position.x = c1Left;

    const c2Right = Math.max(this.gateLeftX, Math.min(this.gateRightX, edge2X));
    const c2Width = Math.max(0.015, c2Right - this.gateLeftX);
    this.curtain2Mesh.scale.x = c2Width;
    this.curtain2Mesh.position.x = this.gateLeftX + c2Width / 2;
    this.curtain2Bar.position.x = c2Right;
  }

  /**
   * During film winding (cocking), both curtains remain overlapped (light-tight)
   * while gliding together from the right (+X) across to the wind-side left (-X) drum.
   */
  private updateCurtainsFromCock(cockRatio: number): void {
    const t = Math.max(0, Math.min(1, cockRatio));
    // Uncocked (t=0): Curtain 2 covers whole gate (edge2X = gateRightX), Curtain 1 retracted at gateRightX
    // Cocked (t=1): Curtain 1 covers whole gate (edge1X = gateLeftX), Curtain 2 retracted at gateLeftX
    const seamX = THREE.MathUtils.lerp(this.gateRightX, this.gateLeftX, t);
    this.setShutterCurtainEdges(seamX, seamX + 0.04);
    this.curtainLeftRoller.rotation.y = t * Math.PI * 3.5;
    this.curtainRightRoller.rotation.y = t * Math.PI * 3.5;
  }

  private getApertureAngle(stop: ApertureStop): number {
    // Maps f/1.4 (wide open) -> f/16 (tightly contracted pinhole)
    const map: Record<ApertureStop, number> = {
      1.4: 0.03,
      2.8: 0.16,
      5.6: 0.29,
      8: 0.39,
      16: 0.51,
    };
    return map[stop];
  }

  private updateIrisBlades(angleRad: number): void {
    this.currentIrisAngle = angleRad;
    for (const pivot of this.irisBladePivots) {
      pivot.rotation.z = angleRad;
    }
  }

  private updateShutterDialRotation(): void {
    const idx = SHUTTER_SPEEDS.indexOf(this.shutterSpeed);
    const dialAngles = [0.0, 1.25, 2.52, 3.76, 5.02];
    this.shutterDialGroup.rotation.y = dialAngles[Math.max(0, idx)] ?? 0;
  }

  // =========================================================================
  // PUBLIC CONTROLS (CALLED BY HUD OR 3D INTERACTION)
  // =========================================================================

  /** Smoothly winds the top film advance lever, meshing all brass gears & advancing film */
  public triggerWindLever(): void {
    if (this.firing || this.windingAuto || this.draggingLever) return;
    if (this.cocked) {
      this.setHint('快门已上弦就绪 — 请按下红色快门键拍摄');
      this.audio.playDialDetent(1.2);
      return;
    }

    this.windingAuto = true;
    this.windingReturn = false;
    this.windAutoTimer = 0;
    this.lastRatchetClickStep = 0;
    this.setHint('过片齿轮联动卷片中 · 快门帘幕上弦...');
    this.emitState();
  }

  /** Releases the shutter button — triggers iris contraction, dual cloth curtains, flash & WebAudio foley */
  public triggerShutter(): void {
    if (this.firing || this.windingAuto || this.draggingLever) return;

    // Physical button depression feel even if locked
    this.shutterPlungerDepth = 0.12;

    if (!this.cocked) {
      this.audio.playLockedClick();
      this.setHint('机械互锁：请先扳动顶部过片扳手完成卷片上弦');
      this.emitState();
      return;
    }

    this.cocked = false;
    this.firing = true;
    this.fireElapsed = 0;
    const expMs = SHUTTER_DURATION_MS[this.shutterSpeed];
    // Curtain 1 sweep (35ms) + exposure gap + Curtain 2 sweep (35ms) + iris settle (140ms)
    this.fireDurationSec = Math.max(0.24, (expMs + 190) / 1000);
    this.flashIntensity = 1.0;
    this.escapementEnergy = this.shutterSpeed === '1/4' || this.shutterSpeed === '1/15' ? 1.0 : 0.45;
    this.shotSequence += 1;

    this.audio.playShutterRelease(this.shutterSpeed);
    this.setHint(`咔嚓！曝光完成 (${this.shutterSpeed}s · f/${this.aperture}) — 取景器已闪光确认`);
    this.emitState();
  }

  public setShutterSpeed(speed: ShutterSpeed): void {
    if (this.shutterSpeed === speed) return;
    this.shutterSpeed = speed;
    this.updateShutterDialRotation();
    this.audio.playDialDetent(1.0 + SHUTTER_SPEEDS.indexOf(speed) * 0.08);
    this.setHint(`快门速度设定为 ${speed}s`);
    this.emitState();
  }

  public cycleShutterSpeed(): void {
    const nextIdx = (SHUTTER_SPEEDS.indexOf(this.shutterSpeed) + 1) % SHUTTER_SPEEDS.length;
    this.setShutterSpeed(SHUTTER_SPEEDS[nextIdx]);
  }

  public setAperture(stop: ApertureStop): void {
    if (this.aperture === stop) return;
    this.aperture = stop;
    this.audio.playDialDetent(0.85 + APERTURE_STOPS.indexOf(stop) * 0.1);
    this.setHint(`镜头光圈切换至 f/${stop}`);
    this.emitState();
  }

  public cycleAperture(): void {
    const nextIdx = (APERTURE_STOPS.indexOf(this.aperture) + 1) % APERTURE_STOPS.length;
    this.setAperture(APERTURE_STOPS[nextIdx]);
  }

  public setShellMode(mode: ShellMode): void {
    this.shellMode = mode;
    if (mode === 'smoked') {
      this.shellGlassMat.opacity = 0.27;
      this.shellTopMat.opacity = 0.24;
      this.shellBackDoorMat.opacity = 0.22;
      this.shellGlassMat.color.set('#252b36');
    } else if (mode === 'crystal') {
      this.shellGlassMat.opacity = 0.13;
      this.shellTopMat.opacity = 0.12;
      this.shellBackDoorMat.opacity = 0.11;
      this.shellGlassMat.color.set('#b8d0ee');
    } else {
      this.shellGlassMat.opacity = 0.0;
      this.shellTopMat.opacity = 0.0;
      this.shellBackDoorMat.opacity = 0.0;
    }
    this.shellGlassMat.visible = mode !== 'naked';
    this.shellTopMat.visible = mode !== 'naked';
    this.shellBackDoorMat.visible = mode !== 'naked';
    this.audio.playDialDetent(1.15);
    this.emitState();
  }

  public setViewPreset(preset: ViewPreset): void {
    this.viewPreset = preset;
    const pose = VIEW_POSES[preset];
    this.camStartPos.copy(this.camera.position);
    this.camStartTarget.copy(this.controls.target);
    this.camGoalPos.copy(pose.position);
    this.camGoalTarget.copy(pose.target);
    this.camLerpProgress = 0;
    this.camLerpActive = true;
    this.emitState();
  }

  public toggleMute(): void {
    this.audio.setMuted(!this.audio.isMuted());
    this.emitState();
  }

  public rewindRoll(): void {
    if (this.firing || this.windingAuto) return;
    this.frameCount = 1;
    this.cocked = false;
    this.curtainCockedRatio = 0;
    this.updateCurtainsFromCock(0);
    this.updateGearTrain(this.totalGearTheta - Math.PI * 2);
    this.audio.playLeverReturn();
    this.setHint('胶卷已倒片归零，换入全新 36 张 NEONPAN 400');
    this.emitState();
  }

  private setHint(msg: string): void {
    this.statusHint = msg;
    this.statusHintTimer = 4.2;
  }

  private completeWindStroke(): void {
    this.cocked = true;
    this.curtainCockedRatio = 1;
    this.updateCurtainsFromCock(1);
    this.frameCount = this.frameCount >= this.maxFrames ? 1 : this.frameCount + 1;
    this.updateGearTrain(this.totalGearTheta);
    this.windingReturn = true;
    this.audio.playLeverReturn();
    this.setHint(`第 ${String(this.frameCount).padStart(2, '0')} 张胶片已过片上弦 — 按下红色快门键拍摄`);
    this.emitState();
  }

  // =========================================================================
  // POINTER & RAYCAST INTERACTION (DRAG LEVER / CLICK SHUTTER / 360° ORBIT)
  // =========================================================================

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('resize', this.onResize);
  }

  private raycastInteractive(e: PointerEvent): InteractivePart {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const meshes = this.hitTargets.map((h) => h.mesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length === 0) return null;

    const firstObj = hits[0].object;
    const found = this.hitTargets.find((h) => h.mesh === firstObj);
    return found ? found.part : null;
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    // Cancel camera preset transition if user starts orbiting manually
    this.camLerpActive = false;

    const part = this.raycastInteractive(e);
    this.pointerDownPart = part;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragMoved = false;

    if (part === 'lever' && !this.firing && !this.windingAuto) {
      if (this.cocked) {
        this.setHint('快门已上弦 — 直接按下快门键即可拍摄');
        this.audio.playDialDetent(1.2);
        this.emitState();
        return;
      }
      this.draggingLever = true;
      this.dragStartAngle = this.leverAngle;
      this.lastRatchetClickStep = Math.floor((this.leverAngle / this.maxLeverAngle) * 8);
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'grabbing';
      this.emitState();
    } else if (part === 'shutter' || part === 'aperture' || part === 'speedDial') {
      // Prevent OrbitControls jump on quick button/dial click
      this.controls.enabled = false;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.draggingLever) {
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      if (Math.hypot(dx, dy) > 6) this.dragMoved = true;

      // Intuitive drag in any pulling direction (left/right/down depending on orbit angle)
      const pullMetric = Math.max(0, (-dx + dy * 0.55) / 145, (dx + dy * 0.55) / 145);
      const nextAngle = Math.min(this.maxLeverAngle, Math.max(0, this.dragStartAngle + pullMetric * this.maxLeverAngle));
      const deltaAngle = nextAngle - this.leverAngle;

      if (deltaAngle > 0.0005) {
        this.leverAngle = nextAngle;
        this.applyWindIncrement(deltaAngle);

        const step = Math.floor((this.leverAngle / this.maxLeverAngle) * 8);
        if (step > this.lastRatchetClickStep) {
          this.lastRatchetClickStep = step;
          this.audio.playWindRatchetTick(this.leverAngle / this.maxLeverAngle);
        }

        if (this.leverAngle >= this.maxLeverAngle * 0.96) {
          this.draggingLever = false;
          this.controls.enabled = true;
          this.completeWindStroke();
        }
      }
      return;
    }

    const part = this.raycastInteractive(e);
    if (part !== this.hoveredPart) {
      this.hoveredPart = part;
      const dom = this.renderer.domElement;
      if (part === 'lever') dom.style.cursor = 'grab';
      else if (part) dom.style.cursor = 'pointer';
      else dom.style.cursor = 'default';
      this.emitState();
    }
  };

  private onPointerUp = (): void => {
    if (this.draggingLever) {
      this.draggingLever = false;
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = this.hoveredPart === 'lever' ? 'grab' : 'default';

      if (!this.dragMoved) {
        // Simple click on the 3D wind lever triggers a full smooth wind stroke!
        this.triggerWindLever();
      } else if (this.leverAngle >= this.maxLeverAngle * 0.52) {
        // Past halfway: finish the stroke cleanly automatically
        this.windingAuto = true;
        this.windAutoTimer = (this.leverAngle / this.maxLeverAngle) * 0.44;
      } else {
        // Released early: spring lever back cleanly
        this.windingReturn = true;
        this.audio.playLeverReturn();
      }
      this.emitState();
    } else if (this.pointerDownPart) {
      this.controls.enabled = true;
      if (this.pointerDownPart === 'shutter') {
        this.triggerShutter();
      } else if (this.pointerDownPart === 'aperture') {
        this.cycleAperture();
      } else if (this.pointerDownPart === 'speedDial') {
        this.cycleShutterSpeed();
      }
    }
    this.pointerDownPart = null;
  };

  private applyWindIncrement(deltaLeverAngle: number): void {
    // Advance gear train, film strip texture scroll, and horizontal shutter curtains in lockstep!
    const gearDelta = deltaLeverAngle * 1.15;
    this.totalGearTheta += gearDelta;
    this.updateGearTrain(this.totalGearTheta);

    // Advance perforated 35mm film strip cleanly by 1 full frame over a full lever stroke
    const ratioDelta = deltaLeverAngle / this.maxLeverAngle;
    this.filmOffsetU += ratioDelta * 0.25;
    this.textures.filmStripMap.offset.x = this.filmOffsetU;
    this.textures.filmStripAlpha.offset.x = this.filmOffsetU;

    // Advance cloth shutter curtains into cocked state
    this.curtainCockedRatio = Math.min(1, this.curtainCockedRatio + ratioDelta);
    this.updateCurtainsFromCock(this.curtainCockedRatio);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  // =========================================================================
  // MAIN 60FPS ANIMATION LOOP
  // =========================================================================

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // 1. Camera Preset Smooth Glide
    if (this.camLerpActive) {
      this.camLerpProgress = Math.min(1, this.camLerpProgress + dt * 2.4);
      const ease = 1 - Math.pow(1 - this.camLerpProgress, 3);
      this.camera.position.lerpVectors(this.camStartPos, this.camGoalPos, ease);
      this.controls.target.lerpVectors(this.camStartTarget, this.camGoalTarget, ease);
      if (this.camLerpProgress >= 1) this.camLerpActive = false;
    }
    this.controls.update();

    // 2. Automated Smooth Film Winding Stroke
    if (this.windingAuto) {
      const strokeDur = 0.46;
      this.windAutoTimer += dt;
      const progress = Math.min(1, this.windAutoTimer / strokeDur);
      // Mechanical weighted ease-in-out
      const eased = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      const targetAngle = eased * this.maxLeverAngle;
      const delta = targetAngle - this.leverAngle;
      if (delta > 0) {
        this.leverAngle = targetAngle;
        this.applyWindIncrement(delta);
      }

      const step = Math.floor(eased * 8);
      if (step > this.lastRatchetClickStep) {
        this.lastRatchetClickStep = step;
        this.audio.playWindRatchetTick(eased);
      }

      if (progress >= 1) {
        this.windingAuto = false;
        this.completeWindStroke();
      }
    }

    // 3. Spring-Loaded Lever Return (without back-driving the ratcheted gear train!)
    if (this.windingReturn && !this.draggingLever && !this.windingAuto) {
      this.leverAngle = Math.max(0, this.leverAngle - dt * 13.5);
      if (this.leverAngle <= 0.001) {
        this.leverAngle = 0;
        this.windingReturn = false;
      }
    }
    // Rotate top wind lever outward toward -X (photographer's right thumb advance sweep, clear of all top dials!)
    this.windLeverPivot.rotation.y = this.leverAngle;

    // 4. Shutter Release Kinematics (Iris Contraction + Dual Cloth Curtain Slit + Flash Feedback)
    if (this.firing) {
      this.fireElapsed += dt;
      const exposureSec = Math.max(0.024, SHUTTER_DURATION_MS[this.shutterSpeed] / 1000);
      const curtainSweepSec = 0.042;

      // Curtain 1 starts at t = 0.015s, Curtain 2 starts at t = 0.015s + exposureSec
      const c1Start = 0.015;
      const c2Start = c1Start + exposureSec;

      const c1Prog = THREE.MathUtils.clamp((this.fireElapsed - c1Start) / curtainSweepSec, 0, 1);
      const c2Prog = THREE.MathUtils.clamp((this.fireElapsed - c2Start) / curtainSweepSec, 0, 1);

      const edge1X = THREE.MathUtils.lerp(this.gateLeftX, this.gateRightX, c1Prog);
      const edge2X = THREE.MathUtils.lerp(this.gateLeftX, this.gateRightX, c2Prog);
      this.setShutterCurtainEdges(edge1X, edge2X);

      // Curtain drums spin rapidly as tension releases!
      const drumSpin = 1 - (c1Prog * 0.5 + c2Prog * 0.5);
      this.curtainLeftRoller.rotation.y = drumSpin * Math.PI * 3.5;
      this.curtainRightRoller.rotation.y = drumSpin * Math.PI * 3.5;

      // Exposure light illuminating the film strip through the travelling shutter slit
      const slitOpen = Math.max(0, edge1X - edge2X) / this.gateWidth;
      this.gateExposureGlowMat.opacity = slitOpen * 0.85;
      this.gateFlashLight.intensity = slitOpen * 5.2;

      // Rapid 9-Blade Iris Diaphragm Contraction & Spring Rebound Pulse!
      // Contracts crisply during exposure so user clearly sees blades close & reopen even at f/1.4
      const restAngle = this.getApertureAngle(this.aperture);
      const peakClosedAngle = Math.max(restAngle + 0.24, 0.48);
      const peakClosedClamped = Math.min(0.54, peakClosedAngle);
      const irisPhaseEnd = c2Start + curtainSweepSec + 0.09;

      let targetIris = restAngle;
      if (this.fireElapsed < 0.045) {
        const k = this.fireElapsed / 0.045;
        targetIris = THREE.MathUtils.lerp(restAngle, peakClosedClamped, 1 - Math.pow(1 - k, 2));
      } else if (this.fireElapsed < c2Start + curtainSweepSec) {
        targetIris = peakClosedClamped;
      } else if (this.fireElapsed < irisPhaseEnd) {
        const k = (this.fireElapsed - (c2Start + curtainSweepSec)) / 0.09;
        targetIris = THREE.MathUtils.lerp(peakClosedClamped, restAngle, k);
      }
      this.updateIrisBlades(targetIris);

      if (this.fireElapsed >= this.fireDurationSec) {
        this.firing = false;
        this.curtainCockedRatio = 0;
        this.updateCurtainsFromCock(0);
        this.gateExposureGlowMat.opacity = 0;
        this.gateFlashLight.intensity = 0;
        this.emitState();
      }
    } else {
      // Smoothly interpolate iris blades toward selected aperture ring stop
      const desiredIris = this.getApertureAngle(this.aperture);
      if (Math.abs(desiredIris - this.currentIrisAngle) > 0.001) {
        this.updateIrisBlades(THREE.MathUtils.lerp(this.currentIrisAngle, desiredIris, Math.min(1, dt * 16)));
      }
    }

    // 5. Slow-Speed Escapement Governor Whirr & Pallet Fork Oscillation
    if (this.escapementEnergy > 0.005) {
      const spin = this.escapementEnergy * dt * 28;
      if (this.escapementGears.length >= 3) {
        this.escapementGears[0].rotation.y += spin;
        this.escapementGears[1].rotation.y -= spin * (16 / 12);
        this.escapementGears[2].rotation.y += spin * (16 / 10);
      }
      this.escapementPallet.rotation.y = Math.sin(elapsed * 95) * 0.28 * this.escapementEnergy;
      this.escapementEnergy = Math.max(0, this.escapementEnergy - dt * 2.2);
    }

    // 6. Shutter Plunger Spring Return
    if (this.shutterPlungerDepth > 0.001) {
      this.shutterPlungerDepth = THREE.MathUtils.lerp(this.shutterPlungerDepth, 0, Math.min(1, dt * 18));
    }
    this.shutterPlunger.position.y = 2.26 - this.shutterPlungerDepth;

    // 7. Aperture Ring Visual Rotation
    const apIdx = APERTURE_STOPS.indexOf(this.aperture);
    const targetApRot = -apIdx * 0.22;
    this.apertureRingGroup.rotation.z = THREE.MathUtils.lerp(
      this.apertureRingGroup.rotation.z,
      targetApRot,
      Math.min(1, dt * 12)
    );

    // 8. Viewfinder Optical Flash Feedback Decay + Multi-Coated Lens Glint Uniforms
    if (this.flashIntensity > 0.002) {
      this.flashIntensity = Math.max(0, this.flashIntensity - dt * 3.8);
      this.vfFlashLight.intensity = this.flashIntensity * 14.0;
      this.vfGlowMat.opacity = this.flashIntensity * 0.95;
      this.vfBrightlineMat.opacity = 0.14 + this.flashIntensity * 0.86;
    } else {
      this.vfFlashLight.intensity = 0;
      this.vfGlowMat.opacity = 0;
      this.vfBrightlineMat.opacity = 0.14;
    }

    for (const mat of this.lensCoatingMats) {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uFlashBoost.value = this.flashIntensity;
    }

    // 9. Subtle Interactive Hover / Ready Emissive Cues on Wind Lever & Shutter Button
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.2);
    const leverGlow = this.hoveredPart === 'lever' || this.draggingLever
      ? 0.95
      : !this.cocked && !this.windingAuto
        ? 0.22 + pulse * 0.24
        : 0.08;
    this.leverAccentMat.emissiveIntensity = leverGlow;

    const shutterGlow = this.hoveredPart === 'shutter'
      ? 1.15
      : this.cocked && !this.firing
        ? 0.35 + pulse * 0.4
        : 0.12;
    this.shutterBtnMat.emissiveIntensity = shutterGlow;

    // Hint fade-out timer
    if (this.statusHintTimer > 0) {
      this.statusHintTimer -= dt;
      if (this.statusHintTimer <= 0 && this.statusHint) {
        this.statusHint = null;
        this.emitState();
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  private emitState(): void {
    this.onStateChange({
      cocked: this.cocked,
      winding: this.windingAuto || this.draggingLever,
      firing: this.firing,
      windProgress: this.leverAngle / this.maxLeverAngle,
      frameCount: this.frameCount,
      maxFrames: this.maxFrames,
      shutterSpeed: this.shutterSpeed,
      aperture: this.aperture,
      shellMode: this.shellMode,
      viewPreset: this.viewPreset,
      hoveredPart: this.hoveredPart,
      statusHint: this.statusHint,
      flashPulse: this.flashIntensity,
      muted: this.audio.isMuted(),
      shotSequence: this.shotSequence,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.unbindEvents();
    this.controls.dispose();
    this.textures.dispose();
    this.envMap.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
