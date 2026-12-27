import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createSkyDomeMaterial } from '../shaders';
import { buildTierUnderground, type UndergroundHandles } from './tierUnderground';
import { buildTierStreet, type StreetHandles } from './tierStreet';
import { buildTierSkyRail, type SkyRailHandles } from './tierSkyRail';
import type {
  CalloutAnchor,
  DioramaMetrics,
  DioramaStatePatch,
  ViewPreset,
  WeatherMode,
} from '../types';

export const CALLOUT_ANCHORS: CalloutAnchor[] = [
  // Left column (4 cards — zero leader crossing, strictly below top-left header!)
  {
    id: 'skyline',
    side: 'left',
    tier: '+1',
    elevation: '+17m',
    title: '山城天际 · 重庆霓虹',
    subtitle: '防盗网立面、楼顶水箱与复古霓虹',
    tierGroup: 'sky',
    localPos: new THREE.Vector3(-2.6, 17.0, -3.5),
  },
  {
    id: 'diaojiaolou',
    side: 'left',
    tier: '0',
    elevation: '+3m',
    title: '巴渝吊脚楼 · 重庆老火锅',
    subtitle: '小青瓦飞檐、雕花木窗与九宫格烟火',
    tierGroup: 'street',
    localPos: new THREE.Vector3(-5.6, 3.8, 3.2),
  },
  {
    id: 'streetlife',
    side: 'left',
    tier: '0',
    elevation: '0m',
    title: '黄色出租车 · 烟火老街',
    subtitle: '渝A出租车、湿润雨路与霓虹倒影',
    tierGroup: 'street',
    localPos: new THREE.Vector3(-5.0, 0.9, 5.2),
  },
  {
    id: 'subway',
    side: 'left',
    tier: '-1',
    elevation: '-10m',
    title: '穿山地铁 · 洪崖雨巷站',
    subtitle: '盾构拱顶、盲道站台与红银地铁列车',
    tierGroup: 'underground',
    localPos: new THREE.Vector3(-2.4, -4.3, 7.5),
  },
  // Right column (4 cards — live targets tracking actual cableway gondola & emerging monorail!)
  {
    id: 'cableway',
    side: 'right',
    tier: '+1',
    elevation: '+18m',
    title: '长江索道 · 跨江缆车',
    subtitle: '红白复古客厢凌空跨越悬索',
    tierGroup: 'sky',
    localPos: new THREE.Vector3(4.4, 16.6, -1.6),
  },
  {
    id: 'liziba',
    side: 'right',
    tier: '+1',
    elevation: '+16m',
    title: '李子坝 · 单轨穿楼',
    subtitle: '2号线四编组跨座单轨穿行居民楼',
    tierGroup: 'sky',
    localPos: new THREE.Vector3(4.2, 10.1, -6.0),
  },
  {
    id: 'banyan',
    side: 'right',
    tier: '0',
    elevation: '+2m',
    title: '山城黄桷树 · 十八梯老街',
    subtitle: '崖壁气生根垂瀑、小面摊与青石梯步',
    tierGroup: 'street',
    localPos: new THREE.Vector3(3.2, 4.4, -0.6),
  },
  {
    id: 'hotpotcave',
    side: 'right',
    tier: '-1',
    elevation: '-10m',
    title: '防空洞 · 地下老火锅',
    subtitle: '砖拱洞穴暖灯、九宫格与砂岩地层',
    tierGroup: 'underground',
    localPos: new THREE.Vector3(9.4, -3.5, -2.8),
  },
];

interface CameraPose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<ViewPreset, CameraPose> = {
  hero: {
    pos: new THREE.Vector3(31.2, 18.2, 37.2),
    target: new THREE.Vector3(-0.2, 3.2, -0.4),
  },
  street: {
    pos: new THREE.Vector3(5.6, 4.5, 22.4),
    target: new THREE.Vector3(-0.2, 6.45, -3.2),
  },
  explode: {
    pos: new THREE.Vector3(36.8, 17.6, 44.8),
    target: new THREE.Vector3(-0.2, 5.1, -0.6),
  },
};

export interface DioramaCallbacks {
  onStateChange: () => void;
  onRenderFrame: (
    camera: THREE.PerspectiveCamera,
    tierOffsets: { sky: number; street: number; underground: number },
    explodeProgress: number
  ) => void;
  getCalloutBounds: () => DioramaMetrics['calloutBounds'];
  getAudioEnabled: () => boolean;
}

export class ChongqingDioramaEngine {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;

  private readonly tierUnderground: UndergroundHandles;
  private readonly tierStreet: StreetHandles;
  private readonly tierSkyRail: SkyRailHandles;
  private readonly explodeGuides: THREE.Group;

  private readonly skyDome: ReturnType<typeof createSkyDomeMaterial>;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fog: THREE.FogExp2;

  // Weather particle instanced meshes
  private readonly rainInst: THREE.InstancedMesh;
  private readonly rainSeeds: Array<{ x: number; y: number; z: number; speed: number }>;
  private readonly snowInst: THREE.InstancedMesh;
  private readonly snowSeeds: Array<{ x: number; y: number; z: number; speed: number; phase: number }>;
  private readonly dustInst: THREE.InstancedMesh;
  private readonly dustSeeds: Array<{ x: number; y: number; z: number; phase: number }>;
  private readonly particleDummy = new THREE.Object3D();

  // Interactive & simulation state
  public view: ViewPreset = 'hero';
  public weather: WeatherMode = 'rain';
  public exploded = false;
  public explodeProgress = 0;
  public convergence = false;
  public autoOrbit = false;
  public simTime = 3.2; // Starts right at rich active composition!

  private camGoalPos = CAMERA_PRESETS.hero.pos.clone();
  private camGoalTarget = CAMERA_PRESETS.hero.target.clone();
  private camLerping = false;
  private rafId = 0;
  private lastPerfTime = 0;
  private lastSceneDrawCalls = 0;
  private lastSceneTriangles = 0;
  private readonly callbacks: DioramaCallbacks;

  constructor(container: HTMLElement, callbacks: DioramaCallbacks) {
    this.callbacks = callbacks;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. WebGLRenderer (Chrome Metal Safe)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.localClippingEnabled = true;
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & Sky Dome
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x0d1320, 0.0085);
    this.scene.fog = this.fog;

    this.skyDome = createSkyDomeMaterial();
    const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(125, 32, 20), this.skyDome.material);
    this.scene.add(skyMesh);

    // 3. Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.25, 240);
    this.camera.position.copy(CAMERA_PRESETS.hero.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.hero.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 9.0;
    this.controls.maxDistance = 68.0;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.minPolarAngle = 0.14;
    this.controls.addEventListener('start', () => {
      this.camLerping = false;
      this.autoOrbit = false;
    });
    this.controls.update();

    // 4. Three-Climate Balanced Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x526b94, 0x3b2620, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0x90b4e4, 1.35);
    this.sunLight.position.set(18, 28, 20);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 75;
    this.sunLight.shadow.camera.left = -18;
    this.sunLight.shadow.camera.right = 18;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -14;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xff7848, 0.58);
    this.rimLight.position.set(-22, 12, -16);
    this.scene.add(this.rimLight);

    // 5. Box Boundary Clip Planes for Clean Moving Vehicle Portals (x = ±12.02)
    const vehicleClipPlanes = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), 12.02),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), 12.02),
    ];

    // 6. Build the Three Architectural Cutaway Tiers
    this.tierUnderground = buildTierUnderground(vehicleClipPlanes);
    this.tierStreet = buildTierStreet(vehicleClipPlanes);
    this.tierSkyRail = buildTierSkyRail(vehicleClipPlanes);
    this.scene.add(this.tierUnderground.group);
    this.scene.add(this.tierStreet.group);
    this.scene.add(this.tierSkyRail.group);

    // 7. Illuminated CAD Technical Explode Guide Axes
    this.explodeGuides = this.buildExplodeGuides();
    this.explodeGuides.visible = false;
    this.scene.add(this.explodeGuides);

    // 8. Three-Climate Atmospheric Particle Systems (Rain / Snow / Daylight Mist Motes)
    const rainData = this.buildRainParticles();
    this.rainInst = rainData.mesh;
    this.rainSeeds = rainData.seeds;
    this.scene.add(this.rainInst);

    const snowData = this.buildSnowParticles();
    this.snowInst = snowData.mesh;
    this.snowSeeds = snowData.seeds;
    this.snowInst.visible = false;
    this.scene.add(this.snowInst);

    const dustData = this.buildDustParticles();
    this.dustInst = dustData.mesh;
    this.dustSeeds = dustData.seeds;
    this.dustInst.visible = false;
    this.scene.add(this.dustInst);

    // 9. Selective Bloom EffectComposer (HalfFloatType MSAA — 100% Chrome Metal Safe!)
    const renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(this.renderer, renderTarget);
    const renderPass = new RenderPass(this.scene, this.camera);
    const origRender = renderPass.render.bind(renderPass);
    renderPass.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
      origRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
      this.lastSceneDrawCalls = renderer.info.render.calls;
      this.lastSceneTriangles = renderer.info.render.triangles;
    };
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.38, // strength
      0.56, // radius
      0.92 // high selective threshold -> ZERO whiteout!
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Apply initial climate & perform deterministic initial simulation step
    this.applyClimateVisuals();
    this.stepSimulation(0);

    window.addEventListener('resize', this.handleResize);
  }

  private buildExplodeGuides(): THREE.Group {
    const g = new THREE.Group();
    const axisMat = new THREE.MeshBasicMaterial({
      color: 0xe8b658,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const corners: Array<[number, number]> = [
      [-12.16, 10.16],
      [12.16, 10.16],
      [12.16, -10.16],
      [-12.16, -10.16],
    ];
    for (const [cx, cz] of corners) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 29.0, 6), axisMat);
      col.position.set(cx, 4.6, cz);
      g.add(col);
    }

    // Horizontal elevation CAD frame rings at the 3 separated datum levels
    const ringMat = new THREE.LineBasicMaterial({
      color: 0xe8b658,
      transparent: true,
      opacity: 0.42,
    });
    for (const ry of [-10.05, 0.25, 7.62]) {
      const pts = [
        new THREE.Vector3(-12.16, ry, 10.16),
        new THREE.Vector3(12.16, ry, 10.16),
        new THREE.Vector3(12.16, ry, -10.16),
        new THREE.Vector3(-12.16, ry, -10.16),
        new THREE.Vector3(-12.16, ry, 10.16),
      ];
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      g.add(new THREE.Line(lineGeo, ringMat));
    }
    return g;
  }

  private buildRainParticles() {
    const count = 1500;
    const geo = new THREE.CylinderGeometry(0.008, 0.008, 0.82, 4);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x9cb8d6,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const seeds: Array<{ x: number; y: number; z: number; speed: number }> = [];
    for (let i = 0; i < count; i++) {
      seeds.push({
        x: (Math.sin(i * 12.9898) * 43758.5453 % 1) * 32 - 16,
        y: ((Math.sin(i * 78.233) * 19341.23) % 1 + 1) % 1 * 28 - 4,
        z: (Math.sin(i * 39.425) * 28412.19 % 1) * 26 - 13,
        speed: 17 + (i % 7) * 1.4,
      });
    }
    return { mesh, seeds };
  }

  private buildSnowParticles() {
    const count = 1350;
    const geo = new THREE.SphereGeometry(0.055, 5, 4);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xc2d2e4, // Strictly below bloom threshold -> ZERO snow halo whiteout!
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const seeds: Array<{ x: number; y: number; z: number; speed: number; phase: number }> = [];
    for (let i = 0; i < count; i++) {
      seeds.push({
        x: (Math.sin(i * 21.71) * 31415.9 % 1) * 32 - 16,
        y: ((Math.sin(i * 53.19) * 17321.4) % 1 + 1) % 1 * 28 - 4,
        z: (Math.sin(i * 91.37) * 24681.2 % 1) * 26 - 13,
        speed: 1.85 + (i % 9) * 0.24,
        phase: (i * 0.73) % (Math.PI * 2),
      });
    }
    return { mesh, seeds };
  }

  private buildDustParticles() {
    const count = 260;
    const geo = new THREE.SphereGeometry(0.042, 5, 4);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf6dfaa,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const seeds: Array<{ x: number; y: number; z: number; phase: number }> = [];
    for (let i = 0; i < count; i++) {
      seeds.push({
        x: (Math.sin(i * 19.3) * 15432.1 % 1) * 26 - 13,
        y: ((Math.sin(i * 41.7) * 12345.6) % 1 + 1) % 1 * 18,
        z: (Math.sin(i * 73.1) * 21876.4 % 1) * 22 - 11,
        phase: i * 0.55,
      });
    }
    return { mesh, seeds };
  }

  public setView(preset: ViewPreset, snap = false): void {
    this.view = preset;
    this.exploded = preset === 'explode';
    const targetPose = CAMERA_PRESETS[preset];
    this.camGoalPos.copy(targetPose.pos);
    this.camGoalTarget.copy(targetPose.target);

    if (snap) {
      this.explodeProgress = this.exploded ? 1.0 : 0.0;
      this.camera.position.copy(this.camGoalPos);
      this.controls.target.copy(this.camGoalTarget);
      this.controls.update();
      this.camLerping = false;
    } else {
      this.camLerping = true;
    }
    this.callbacks.onStateChange();
  }

  public setWeather(w: WeatherMode): void {
    this.weather = w;
    this.applyClimateVisuals();
    this.callbacks.onStateChange();
  }

  public cycleWeather(): WeatherMode {
    const order: WeatherMode[] = ['rain', 'day', 'snow'];
    const next = order[(order.indexOf(this.weather) + 1) % order.length];
    this.setWeather(next);
    return next;
  }

  public setExploded(flag: boolean, snap = false): void {
    this.exploded = flag;
    this.view = flag ? 'explode' : this.view === 'explode' ? 'hero' : this.view;
    const pose = CAMERA_PRESETS[this.view];
    this.camGoalPos.copy(pose.pos);
    this.camGoalTarget.copy(pose.target);
    if (snap) {
      this.explodeProgress = flag ? 1.0 : 0.0;
      this.camera.position.copy(pose.pos);
      this.controls.target.copy(pose.target);
      this.controls.update();
      this.camLerping = false;
    } else {
      this.camLerping = true;
    }
    this.callbacks.onStateChange();
  }

  public setConvergence(flag: boolean): void {
    this.convergence = flag;
    this.callbacks.onStateChange();
  }

  public applyPatch(patch: DioramaStatePatch): void {
    if (patch.weather !== undefined) {
      this.weather = patch.weather;
      this.applyClimateVisuals();
    }
    if (patch.exploded !== undefined) {
      this.exploded = patch.exploded;
      this.explodeProgress = patch.exploded ? 1.0 : 0.0;
      if (patch.exploded && patch.view === undefined) {
        this.view = 'explode';
      } else if (!patch.exploded && this.view === 'explode' && patch.view === undefined) {
        this.view = 'hero';
      }
    }
    if (patch.view !== undefined) {
      this.view = patch.view;
      if (patch.exploded === undefined) {
        this.exploded = patch.view === 'explode';
        this.explodeProgress = this.exploded ? 1.0 : 0.0;
      }
      const pose = CAMERA_PRESETS[patch.view];
      this.camera.position.copy(pose.pos);
      this.controls.target.copy(pose.target);
      this.camGoalPos.copy(pose.pos);
      this.camGoalTarget.copy(pose.target);
      this.camLerping = false;
      this.controls.update();
    }
    if (patch.convergence !== undefined) {
      this.convergence = patch.convergence;
    }
    if (patch.autoOrbit !== undefined) {
      this.autoOrbit = patch.autoOrbit;
    }
    if (patch.time !== undefined) {
      this.simTime = patch.time;
    }

    this.stepSimulation(0);
    this.renderSingleFrame();
    this.callbacks.onStateChange();
  }

  public setCameraPose(pos: [number, number, number], target: [number, number, number]): void {
    this.autoOrbit = false;
    this.camLerping = false;
    this.camera.position.set(pos[0], pos[1], pos[2]);
    this.controls.target.set(target[0], target[1], target[2]);
    this.controls.update();
    this.renderSingleFrame();
  }

  public advanceSimulation(dt: number): void {
    const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    this.stepSimulation(safeDt);
    this.renderSingleFrame();
  }

  private applyClimateVisuals(): void {
    const isSnow = this.weather === 'snow';
    const isDay = this.weather === 'day';
    const isRain = this.weather === 'rain';

    // Sky Dome, Fog, Tone Mapping & Selective Bloom Calibration (ZERO whiteout!)
    if (isRain) {
      this.skyDome.uniforms.uTopColor.value.set(0x050914);
      this.skyDome.uniforms.uMidColor.value.set(0x0c1526);
      this.skyDome.uniforms.uHorizonColor.value.set(0x161d2e);
      this.skyDome.uniforms.uGlowColor.value.set(0x462226);
      this.skyDome.uniforms.uDay.value = 0.0;

      this.fog.color.set(0x0d1422);
      this.fog.density = 0.0072;

      this.hemiLight.color.set(0x526e9a);
      this.hemiLight.groundColor.set(0x3a241c);
      this.hemiLight.intensity = 0.72;

      this.sunLight.color.set(0x8fb4e8);
      this.sunLight.intensity = 1.32;
      this.sunLight.position.set(18, 28, 20);

      this.rimLight.color.set(0xff7848);
      this.rimLight.intensity = 0.56;

      this.renderer.toneMappingExposure = 1.05;
      this.bloomPass.threshold = 0.92;
      this.bloomPass.strength = 0.40;
      this.bloomPass.radius = 0.56;
    } else if (isDay) {
      // 江城晴午 — Radiant Golden-Hour Chongqing Mountain Afternoon Sky
      this.skyDome.uniforms.uTopColor.value.set(0x2b6ea8);
      this.skyDome.uniforms.uMidColor.value.set(0x74afd6);
      this.skyDome.uniforms.uHorizonColor.value.set(0xebca9c);
      this.skyDome.uniforms.uGlowColor.value.set(0xffdfa2);
      this.skyDome.uniforms.uDay.value = 1.0;

      this.fog.color.set(0xd9c2a2);
      this.fog.density = 0.0044;

      this.hemiLight.color.set(0xd8ecff);
      this.hemiLight.groundColor.set(0x846a4e);
      this.hemiLight.intensity = 1.15;

      this.sunLight.color.set(0xffe0ac);
      this.sunLight.intensity = 2.38;
      this.sunLight.position.set(24, 30, 18);

      this.rimLight.color.set(0x88bae6);
      this.rimLight.intensity = 0.52;

      this.renderer.toneMappingExposure = 1.02;
      this.bloomPass.threshold = 1.06;
      this.bloomPass.strength = 0.16;
      this.bloomPass.radius = 0.48;
    } else {
      // 山城初雪 — Cozy Lantern Snow Night (Strictly ZERO snow bloom whiteout!)
      this.skyDome.uniforms.uTopColor.value.set(0x0b1324);
      this.skyDome.uniforms.uMidColor.value.set(0x19253b);
      this.skyDome.uniforms.uHorizonColor.value.set(0x2c3448);
      this.skyDome.uniforms.uGlowColor.value.set(0x523836);
      this.skyDome.uniforms.uDay.value = 0.0;

      this.fog.color.set(0x182234);
      this.fog.density = 0.0082;

      this.hemiLight.color.set(0x7694bc);
      this.hemiLight.groundColor.set(0x3a2a24);
      this.hemiLight.intensity = 0.78;

      this.sunLight.color.set(0xb6cceb);
      this.sunLight.intensity = 1.08;
      this.sunLight.position.set(16, 26, 22);

      this.rimLight.color.set(0xff8e58);
      this.rimLight.intensity = 0.5;

      this.renderer.toneMappingExposure = 0.96;
      this.bloomPass.threshold = 0.98;
      this.bloomPass.strength = 0.30;
      this.bloomPass.radius = 0.54;
    }

    // Toggle particle layers
    this.rainInst.visible = isRain;
    this.snowInst.visible = isSnow;
    this.dustInst.visible = isDay;

    // Toggle snow caps, calibrate emissives & point lights across all 3 tiers
    const layers = [this.tierUnderground, this.tierStreet, this.tierSkyRail];
    for (const layer of layers) {
      for (const sm of layer.snowMeshes) {
        sm.visible = isSnow;
      }
      for (const em of layer.emissiveMaterials) {
        em.material.emissiveIntensity = isRain
          ? em.nightIntensity
          : isDay
            ? em.dayIntensity
            : em.snowIntensity;
      }
      for (const lt of layer.lights) {
        lt.light.intensity = isRain
          ? lt.nightIntensity
          : isDay
            ? lt.dayIntensity
            : lt.snowIntensity;
      }
    }
  }

  private getTierOffsets(): { sky: number; street: number; underground: number } {
    const e = this.explodeProgress;
    // Smooth cubic ease
    const s = e * e * (3 - 2 * e);
    return {
      sky: 3.85 * s,
      street: 0.3 * s,
      underground: -3.65 * s,
    };
  }

  private stepSimulation(dt: number): void {
    this.simTime += dt;
    this.skyDome.uniforms.uTime.value = this.simTime;

    // Smoothly interpolate explode state during live animation
    const targetExp = this.exploded ? 1.0 : 0.0;
    if (dt > 0) {
      const k = Math.min(1, dt * 4.5);
      this.explodeProgress += (targetExp - this.explodeProgress) * k;
      if (Math.abs(targetExp - this.explodeProgress) < 0.002) {
        this.explodeProgress = targetExp;
      }
    }

    const offsets = this.getTierOffsets();
    this.tierSkyRail.group.position.y = offsets.sky;
    this.tierStreet.group.position.y = offsets.street;
    this.tierUnderground.group.position.y = offsets.underground;
    this.explodeGuides.visible = this.explodeProgress > 0.08;

    // Update all 3 architectural tiers deterministically
    this.tierUnderground.update(this.simTime, dt, this.convergence);
    this.tierStreet.update(this.simTime, dt, this.weather, this.convergence);
    this.tierSkyRail.update(this.simTime, dt, this.convergence);

    // Sync live dynamic CAD callout anchor positions to actual moving Cableway Gondola & Liziba Monorail!
    const cableAnchor = CALLOUT_ANCHORS.find((a) => a.id === 'cableway');
    if (cableAnchor) {
      cableAnchor.localPos.copy(this.tierSkyRail.getGondolaLocalPos());
    }
    const lizibaAnchor = CALLOUT_ANCHORS.find((a) => a.id === 'liziba');
    if (lizibaAnchor) {
      const mx = THREE.MathUtils.clamp(this.tierSkyRail.getMonorailX(), 2.0, 6.2);
      lizibaAnchor.localPos.set(mx, 10.15, -5.9);
    }

    // Update active climate particles deterministically from simTime
    if (this.weather === 'rain') {
      const d = this.particleDummy;
      for (let i = 0; i < this.rainSeeds.length; i++) {
        const s = this.rainSeeds[i];
        const y = 24.0 - ((((this.simTime * s.speed + (24.0 - s.y)) % 30.0) + 30.0) % 30.0);
        const slant = (24.0 - y) * 0.08;
        d.position.set(s.x - slant, y, s.z);
        d.rotation.set(0, 0, -0.09);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        this.rainInst.setMatrixAt(i, d.matrix);
      }
      this.rainInst.instanceMatrix.needsUpdate = true;
    } else if (this.weather === 'snow') {
      const d = this.particleDummy;
      for (let i = 0; i < this.snowSeeds.length; i++) {
        const s = this.snowSeeds[i];
        const y = 23.0 - ((((this.simTime * s.speed + (23.0 - s.y)) % 29.0) + 29.0) % 29.0);
        const driftX = Math.sin(this.simTime * 0.8 + s.phase) * 0.7;
        const driftZ = Math.cos(this.simTime * 0.65 + s.phase) * 0.55;
        d.position.set(s.x + driftX, y, s.z + driftZ);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(0.75 + (i % 5) * 0.14);
        d.updateMatrix();
        this.snowInst.setMatrixAt(i, d.matrix);
      }
      this.snowInst.instanceMatrix.needsUpdate = true;
    } else {
      const d = this.particleDummy;
      for (let i = 0; i < this.dustSeeds.length; i++) {
        const s = this.dustSeeds[i];
        d.position.set(
          s.x + Math.sin(this.simTime * 0.35 + s.phase) * 0.8,
          s.y + Math.cos(this.simTime * 0.28 + s.phase) * 0.45,
          s.z + Math.sin(this.simTime * 0.25 + s.phase * 1.4) * 0.6
        );
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(0.8 + (i % 4) * 0.18);
        d.updateMatrix();
        this.dustInst.setMatrixAt(i, d.matrix);
      }
      this.dustInst.instanceMatrix.needsUpdate = true;
    }

    // Camera preset lerping or gentle museum auto-orbit
    if (this.camLerping && dt > 0) {
      const alpha = Math.min(1, dt * 4.2);
      this.camera.position.lerp(this.camGoalPos, alpha);
      this.controls.target.lerp(this.camGoalTarget, alpha);
      if (
        this.camera.position.distanceTo(this.camGoalPos) < 0.04 &&
        this.controls.target.distanceTo(this.camGoalTarget) < 0.04
      ) {
        this.camLerping = false;
      }
    } else if (this.autoOrbit && dt > 0) {
      const offset = this.camera.position.clone().sub(this.controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.18);
      this.camera.position.copy(this.controls.target).add(offset);
    }

    this.controls.update();
  }

  public renderSingleFrame(): void {
    this.camera.updateMatrixWorld();
    this.composer.render();
    this.callbacks.onRenderFrame(this.camera, this.getTierOffsets(), this.explodeProgress);
  }

  public startLoop(): void {
    this.lastPerfTime = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - this.lastPerfTime) / 1000));
      this.lastPerfTime = now;
      this.stepSimulation(dt);
      this.renderSingleFrame();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public getMetrics(): DioramaMetrics {
    return {
      view: this.view,
      weather: this.weather,
      exploded: this.exploded,
      explodeProgress: Number(this.explodeProgress.toFixed(3)),
      convergence: this.convergence,
      simTime: Number(this.simTime.toFixed(3)),
      autoOrbit: this.autoOrbit,
      audioEnabled: this.callbacks.getAudioEnabled(),
      monorailX: Number(this.tierSkyRail.getMonorailX().toFixed(2)),
      cablewayT: Number(this.tierSkyRail.getCablewayT().toFixed(3)),
      subwayX: Number(this.tierUnderground.getSubwayX().toFixed(2)),
      taxiCount: this.tierStreet.getTaxiCount(),
      banyanLeafInstances: this.tierStreet.getBanyanLeafCount(),
      fallenLeafInstances: this.tierStreet.getFallenLeafCount(),
      roofTileInstances: this.tierStreet.getRoofTileCount(),
      drawCalls: this.lastSceneDrawCalls || this.renderer.info.render.calls,
      triangles: this.lastSceneTriangles || this.renderer.info.render.triangles,
      cameraPos: [
        Number(this.camera.position.x.toFixed(2)),
        Number(this.camera.position.y.toFixed(2)),
        Number(this.camera.position.z.toFixed(2)),
      ],
      cameraTarget: [
        Number(this.controls.target.x.toFixed(2)),
        Number(this.controls.target.y.toFixed(2)),
        Number(this.controls.target.z.toFixed(2)),
      ],
      calloutBounds: this.callbacks.getCalloutBounds(),
    };
  }

  private handleResize = (): void => {
    const parent = this.renderer.domElement.parentElement;
    const width = parent?.clientWidth || window.innerWidth;
    const height = parent?.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
