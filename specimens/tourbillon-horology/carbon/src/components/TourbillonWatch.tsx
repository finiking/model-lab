import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { AnchorRegistry, TimeScale, WatchTelemetry } from '../types';
import {
  createBarrelBridgeGeometry,
  createBezelGeometry,
  createCarrureCaseGeometry,
  createCasebackRingGeometry,
  createEscapeWheelGeometry,
  createFlutedCrownGeometry,
  createGoingTrainBridgeGeometry,
  createInvoluteGearGeometry,
  createMoonphaseMaskGeometry,
  createPalletForkGeometry,
  createRatchetWheelGeometry,
  createSapphireDomeGeometry,
  createSkeletonBarrelGeometry,
  createSkeletonHandPair,
  createSkeletonMainplateGeometry,
  createSpiralSpringGeometry,
  createTourbillonBridgeGeometry,
} from '../utils/geometries';
import { createHorologyTextures, createStudioEnvironment } from '../utils/textures';
import { horologyAudio } from '../utils/audio';

interface TourbillonWatchProps {
  exploded: boolean;
  nocturnal: boolean;
  timeScale: TimeScale;
  windTriggerCount: number;
  onManualCrownWind: () => void;
  anchorsRef: React.MutableRefObject<AnchorRegistry>;
  telemetryRef: React.MutableRefObject<WatchTelemetry>;
}

interface JewelPlacement {
  x: number;
  z: number;
  r: number;
}

interface ScrewPlacement {
  x: number;
  z: number;
  r?: number;
  rot?: number;
}

const JEWEL_PLACEMENTS: JewelPlacement[] = [
  { x: 0, z: -0.86, r: 0.068 }, // Barrel arbor jewel
  { x: 0.64, z: -0.52, r: 0.056 }, // Crown wheel jewel
  { x: -0.66, z: -0.18, r: 0.058 }, // Third wheel jewel
  { x: -0.56, z: 0.46, r: 0.058 }, // Fourth wheel jewel
  { x: 0, z: 0.90, r: 0.065 }, // Tourbillon upper bridge chaton
  { x: 0.96, z: -0.02, r: 0.052 }, // Moonphase arbor jewel
  { x: -1.16, z: -0.18, r: 0.046 }, // Power reserve arbor jewel
  { x: 1.08, z: -0.22, r: 0.048 }, // Winding intermediate jewel
];

const BRIDGE_SCREWS: ScrewPlacement[] = [
  { x: -0.62, z: -1.02, rot: 0.4 },
  { x: 0.28, z: -1.24, rot: 1.1 },
  { x: 0.84, z: -0.82, rot: 2.2 },
  { x: 0.88, z: -0.46, rot: 0.8 },
  { x: -0.76, z: -0.28, rot: 1.7 },
  { x: -0.74, z: 0.08, rot: 2.6 },
  { x: -0.52, z: 0.58, rot: 0.5 },
  { x: 0.12, z: 0.02, rot: 1.9 },
  { x: -0.74, z: 0.90, rot: 0.9 },
  { x: 0.74, z: 0.90, rot: 2.4 },
  { x: 0.82, z: -0.34, rot: 1.3 },
  { x: 1.12, z: 0.28, rot: 2.8 },
];

// Exact Swiss-lever smooth discrete beat-step function (78% locked dwell + slight draw + 22% impulse advance)
function computeEscapeStep(totalBeats: number): number {
  const whole = Math.floor(totalBeats);
  const frac = totalBeats - whole;
  let sub = 0;
  if (frac < 0.74) {
    // Locked steady on ruby pallet resting plane
    sub = 0;
  } else if (frac < 0.80) {
    // Authentic tiny Swiss lever unlock recoil (draw angle ~3% of pitch)
    const u = (frac - 0.74) / 0.06;
    sub = -0.032 * Math.sin(u * Math.PI);
  } else {
    // Crisp impulse advance across ruby pallet lifting plane
    const u = (frac - 0.80) / 0.20;
    sub = u * u * (3 - 2 * u);
  }
  return whole + sub;
}

export const TourbillonWatch: React.FC<TourbillonWatchProps> = ({
  exploded,
  nocturnal,
  timeScale,
  windTriggerCount,
  onManualCrownWind,
  anchorsRef,
  telemetryRef,
}) => {
  const { gl, scene } = useThree();
  const [crownHovered, setCrownHovered] = useState(false);

  useEffect(() => {
    document.body.style.cursor = crownHovered ? 'grab' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [crownHovered]);

  // Procedural Studio Environment & Surface Textures
  const textures = useMemo(() => createHorologyTextures(), []);

  useEffect(() => {
    const envTex = createStudioEnvironment(gl);
    scene.environment = envTex;
    return () => {
      envTex.dispose();
    };
  }, [gl, scene]);

  // Procedural CAD Geometries (memoized once)
  const geos = useMemo(() => {
    // Exact center-to-center pitch-circle modules for zero-clipping gear meshing:
    // 1. Barrel (0, -0.86) <-> Center Pinion (0, 0): dist = 0.860, Z = 50 + 14 = 64 -> m = 0.026875
    const mBarrelCenter = (2 * 0.86) / (50 + 14);
    // 2. Center Wheel (0, 0) <-> Third Pinion (-0.66, -0.18): dist = hypot(0.66, 0.18) = 0.684105, Z = 38 + 14 = 52
    const dist23 = Math.hypot(-0.66, -0.18);
    const mCenterThird = (2 * dist23) / (38 + 14);
    // 3. Third Wheel (-0.66, -0.18) <-> Fourth Pinion (-0.56, 0.46): dist = hypot(0.10, 0.64) = 0.647765, Z = 36 + 14 = 50
    const dist34 = Math.hypot(0.10, 0.64);
    const mThirdFourth = (2 * dist34) / (36 + 14);
    // 4. Fourth Wheel (-0.56, 0.46) <-> Tourbillon Drive Gear (0, 0.90): dist = hypot(0.56, 0.44) = 0.712180, Z = 38 + 22 = 60
    const dist4T = Math.hypot(0.56, 0.44);
    const mFourthTourb = (2 * dist4T) / (38 + 22);
    // 5. Barrel Ratchet (0, -0.86) <-> Crown Wheel (0.64, -0.52): dist = hypot(0.64, 0.34) = 0.724707, Z = 36 + 26 = 62
    const distRatCrown = Math.hypot(0.64, 0.34);
    const mWinding = (2 * distRatCrown) / (36 + 26);
    // 6. Crown Wheel (0.64, -0.52) <-> Intermediate Winding Gear (1.08, -0.22): dist = hypot(0.44, 0.30) = 0.532541
    const distCrownInt = Math.hypot(0.44, 0.30);
    const mCrownInt = (2 * distCrownInt) / (26 + 20);

    const hourHand = createSkeletonHandPair(1.06, 0.22, 0.088);
    const minuteHand = createSkeletonHandPair(1.52, 0.28, 0.068);
    const reserveHand = createSkeletonHandPair(0.28, 0.07, 0.028);

    return {
      sapphireDome: createSapphireDomeGeometry(1.85, 0.25, 0.064),
      bezel: createBezelGeometry(1.77, 2.16, 0.16),
      carrure: createCarrureCaseGeometry(1.87, 2.19, 0.54),
      mainplate: createSkeletonMainplateGeometry(1.86),
      barrelBridge: createBarrelBridgeGeometry(),
      goingTrainBridge: createGoingTrainBridgeGeometry(),
      tourbillonBridge: createTourbillonBridgeGeometry(),
      moonphaseMask: createMoonphaseMaskGeometry(0.43),
      casebackRing: createCasebackRingGeometry(1.55, 2.14, 0.11),
      flutedCrown: createFlutedCrownGeometry(0.22, 0.25, 24),

      barrelDrum: createSkeletonBarrelGeometry(50, mBarrelCenter, 0.155),
      mainspring: createSpiralSpringGeometry(6.5, 0.12, 0.51, 0.115, 0.014, 280),
      ratchetWheel: createRatchetWheelGeometry(36, (36 * mWinding) / 2 + 0.015, 0.028),

      centerPinion: createInvoluteGearGeometry({
        teeth: 14,
        module: mBarrelCenter,
        thickness: 0.065,
        spokes: 0,
        boreRadius: 0.032,
      }),
      centerWheel: createInvoluteGearGeometry({
        teeth: 38,
        module: mCenterThird,
        thickness: 0.028,
        spokes: 5,
        boreRadius: 0.045,
      }),

      thirdPinion: createInvoluteGearGeometry({
        teeth: 14,
        module: mCenterThird,
        thickness: 0.09,
        spokes: 0,
        boreRadius: 0.022,
      }),
      thirdWheel: createInvoluteGearGeometry({
        teeth: 36,
        module: mThirdFourth,
        thickness: 0.026,
        spokes: 5,
        boreRadius: 0.032,
      }),

      fourthPinion: createInvoluteGearGeometry({
        teeth: 14,
        module: mThirdFourth,
        thickness: 0.09,
        spokes: 0,
        boreRadius: 0.022,
      }),
      fourthWheel: createInvoluteGearGeometry({
        teeth: 38,
        module: mFourthTourb,
        thickness: 0.026,
        spokes: 6,
        boreRadius: 0.032,
      }),

      tourbDriveGear: createInvoluteGearGeometry({
        teeth: 22,
        module: mFourthTourb,
        thickness: 0.032,
        spokes: 5,
        boreRadius: 0.06,
      }),

      crownWheel: createInvoluteGearGeometry({
        teeth: 26,
        module: mWinding,
        thickness: 0.03,
        spokes: 5,
        boreRadius: 0.055,
      }),
      windingIntGear: createInvoluteGearGeometry({
        teeth: 20,
        module: mCrownInt,
        thickness: 0.03,
        spokes: 4,
        boreRadius: 0.04,
      }),
      lunarStarWheel: createInvoluteGearGeometry({
        teeth: 32,
        module: 0.025,
        thickness: 0.022,
        spokes: 5,
        boreRadius: 0.035,
      }),

      escapeWheel: createEscapeWheelGeometry(15, 0.112, 0.016),
      escapePinion: createInvoluteGearGeometry({
        teeth: 8,
        module: 0.011,
        thickness: 0.055,
        spokes: 0,
        boreRadius: 0.008,
      }),
      palletFork: createPalletForkGeometry(),
      hairspring: createSpiralSpringGeometry(5.5, 0.018, 0.088, 0.010, 0.0032, 200),

      hourHandBody: hourHand.body,
      hourHandLume: hourHand.lume,
      minuteHandBody: minuteHand.body,
      minuteHandLume: minuteHand.lume,
      reserveHandBody: reserveHand.body,
      reserveHandLume: reserveHand.lume,
    };
  }, []);

  // Materials (memoized & dynamically modulated for Nocturnal Super-LumiNova mode)
  const mats = useMemo(() => {
    const sapphire = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e8f3ff'),
      metalness: 0.0,
      roughness: 0.01,
      transparent: true,
      opacity: 0.22,
      ior: 1.77, // Authentic synthetic corundum sapphire IOR
      reflectivity: 0.65,
      iridescence: 0.48, // Double-sided MgF2 anti-reflective blue-violet sheen
      iridescenceIOR: 1.38,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      envMapIntensity: 0.78,
      depthWrite: false,
    });

    const roseGoldPolished = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e6aa82'),
      metalness: 0.96,
      roughness: 0.13,
      envMapIntensity: 1.7,
    });

    const bezelRoseGold = new THREE.MeshStandardMaterial({
      map: textures.bezelColorMap,
      bumpMap: textures.bezelBumpMap,
      bumpScale: 0.012,
      emissive: new THREE.Color('#18ffd6'),
      emissiveMap: textures.bezelLumeMap,
      emissiveIntensity: 0.0,
      metalness: 0.92,
      roughness: 0.22,
      envMapIntensity: 1.65,
    });

    const titaniumBrushed = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8e96a3'),
      bumpMap: textures.circularGrainBump,
      bumpScale: 0.004,
      metalness: 0.91,
      roughness: 0.30,
      envMapIntensity: 1.45,
    });

    const casebackMat = new THREE.MeshStandardMaterial({
      map: textures.casebackColorMap,
      bumpMap: textures.casebackBumpMap,
      bumpScale: 0.01,
      metalness: 0.9,
      roughness: 0.28,
      envMapIntensity: 1.4,
    });

    const geneveRhodium = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#b9c0cc'),
      bumpMap: textures.geneveStripeBump,
      bumpScale: 0.011,
      roughnessMap: textures.geneveStripeRoughness,
      metalness: 0.92,
      roughness: 0.24,
      envMapIntensity: 1.65,
    });

    const mainplateAnthracite = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#323844'),
      bumpMap: textures.perlageBump,
      bumpScale: 0.008,
      metalness: 0.86,
      roughness: 0.32,
      envMapIntensity: 1.35,
    });

    const watchBrass = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e0b85c'),
      bumpMap: textures.circularGrainBump,
      bumpScale: 0.005,
      metalness: 0.94,
      roughness: 0.19,
      envMapIntensity: 1.7,
    });

    const polishedSteel = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dce3ed'),
      metalness: 0.97,
      roughness: 0.10,
      envMapIntensity: 1.8,
    });

    const bluedSteel = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1848a8'),
      metalness: 0.95,
      roughness: 0.14,
      envMapIntensity: 1.85,
    });

    const rubyCorundum = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#d8083c'),
      emissive: new THREE.Color('#6a001b'),
      emissiveIntensity: 0.42,
      metalness: 0.06,
      roughness: 0.05,
      transmission: 0.65,
      ior: 1.77,
      thickness: 0.24,
      attenuationColor: new THREE.Color('#ff0a44'),
      attenuationDistance: 0.16,
      clearcoat: 1.0,
      envMapIntensity: 1.9,
    });

    const goldChaton = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f0c27b'),
      metalness: 0.96,
      roughness: 0.12,
      envMapIntensity: 1.7,
    });

    const superLumiNovaTurquoise = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d9fff7'),
      emissive: new THREE.Color('#12f7d6'),
      emissiveIntensity: 0.12,
      metalness: 0.08,
      roughness: 0.28,
    });

    const superLumiNovaEmerald = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dcffec'),
      emissive: new THREE.Color('#2eff9d'),
      emissiveIntensity: 0.14,
      metalness: 0.08,
      roughness: 0.26,
    });

    const aventurineDisc = new THREE.MeshStandardMaterial({
      map: textures.aventurineColorMap,
      emissive: new THREE.Color('#3df5ff'),
      emissiveMap: textures.aventurineEmissiveMap,
      emissiveIntensity: 0.22,
      metalness: 0.35,
      roughness: 0.14,
      envMapIntensity: 1.5,
    });

    const powerReservePlate = new THREE.MeshStandardMaterial({
      map: textures.powerReserveMap,
      emissive: new THREE.Color('#18ffd6'),
      emissiveMap: textures.powerReserveLumeMap,
      emissiveIntensity: 0.05,
      metalness: 0.55,
      roughness: 0.32,
    });

    const redGasket = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#b61e36'),
      metalness: 0.1,
      roughness: 0.55,
    });

    const darkRehaut = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#151922'),
      metalness: 0.72,
      roughness: 0.36,
    });

    return {
      sapphire,
      roseGoldPolished,
      bezelRoseGold,
      titaniumBrushed,
      casebackMat,
      geneveRhodium,
      mainplateAnthracite,
      watchBrass,
      polishedSteel,
      bluedSteel,
      rubyCorundum,
      goldChaton,
      superLumiNovaTurquoise,
      superLumiNovaEmerald,
      aventurineDisc,
      powerReservePlate,
      redGasket,
      darkRehaut,
    };
  }, [textures]);

  // Precomputed exact initial tooth-meshing phase angles
  const meshPhases = useMemo(() => {
    // 1. Tourbillon Drive Gear (0, 0.90, Z=22) -> Fourth Wheel (-0.56, 0.46, Z=38)
    const aT4 = Math.atan2(0.46 - 0.90, -0.56 - 0);
    const rotT0 = -aT4;
    const rot4W0 = Math.PI / 38 - aT4 - Math.PI;

    // 2. Fourth Pinion (-0.56, 0.46, Z=14) -> Third Wheel (-0.66, -0.18, Z=36)
    const a43 = Math.atan2(-0.18 - 0.46, -0.66 - -0.56);
    const rot4P0 = -a43;
    const rot3W0 = Math.PI / 36 - a43 - Math.PI;

    // 3. Third Pinion (-0.66, -0.18, Z=14) -> Center Wheel (0, 0, Z=38)
    const a32 = Math.atan2(0 - -0.18, 0 - -0.66);
    const rot3P0 = -a32;
    const rot2W0 = Math.PI / 38 - a32 - Math.PI;

    // 4. Center Pinion (0, 0, Z=14) -> Barrel Drum (0, -0.86, Z=50)
    const a21 = Math.atan2(-0.86 - 0, 0 - 0);
    const rot2P0 = -a21;
    const rot1W0 = Math.PI / 50 - a21 - Math.PI;

    // 5. Crown Wheel (0.64, -0.52, Z=26) -> Barrel Ratchet (0, -0.86, Z=36)
    const aCR = Math.atan2(-0.86 - -0.52, 0 - 0.64);
    const rotCrown0 = -aCR;
    const rotRatchet0 = Math.PI / 36 - aCR - Math.PI;

    // 6. Winding Int Gear (1.08, -0.22, Z=20) -> Crown Wheel (0.64, -0.52, Z=26)
    const aIC = Math.atan2(-0.52 - -0.22, 0.64 - 1.08);
    const rotInt0 = -aIC;

    return {
      rotT0,
      rot4W0,
      rot4P0,
      rot3W0,
      rot3P0,
      rot2W0,
      rot2P0,
      rot1W0,
      rotCrown0,
      rotRatchet0,
      rotInt0,
    };
  }, []);

  // Layer Group Refs for smooth 100% Axial CAD Explosion
  const layerCrystalRef = useRef<THREE.Group>(null);
  const layerGasketTopRef = useRef<THREE.Mesh>(null);
  const layerBezelRef = useRef<THREE.Group>(null);
  const layerHourHandRef = useRef<THREE.Group>(null);
  const layerMinuteHandRef = useRef<THREE.Group>(null);
  const layerHandCapRef = useRef<THREE.Mesh>(null);
  const layerReserveHandRef = useRef<THREE.Group>(null);
  const layerComplicationsRef = useRef<THREE.Group>(null);
  const layerMoonDiscRef = useRef<THREE.Group>(null);
  const layerBridgesRef = useRef<THREE.Group>(null);
  const layerTourbBridgeRef = useRef<THREE.Group>(null);
  const layerTourbRootRef = useRef<THREE.Group>(null);
  const layerGoingTrainRef = useRef<THREE.Group>(null);
  const layerBarrelRef = useRef<THREE.Group>(null);
  const layerMainplateRef = useRef<THREE.Group>(null);
  const layerCarrureRef = useRef<THREE.Group>(null);
  const layerCrownAxisRef = useRef<THREE.Group>(null);
  const layerCasebackRef = useRef<THREE.Group>(null);
  const layerRearSapphireRef = useRef<THREE.Mesh>(null);

  // Kinematic Rotation Refs
  const outerCarriageRef = useRef<THREE.Group>(null);
  const tourbDriveGearRef = useRef<THREE.Mesh>(null);
  const middleGimbalRef = useRef<THREE.Group>(null);
  const innerCageRef = useRef<THREE.Group>(null);
  const balanceWheelRef = useRef<THREE.Group>(null);
  const hairspringRef = useRef<THREE.Mesh>(null);
  const palletForkRef = useRef<THREE.Group>(null);
  const escapeWheelGroupRef = useRef<THREE.Group>(null);

  const fourthWheelRef = useRef<THREE.Mesh>(null);
  const fourthPinionRef = useRef<THREE.Mesh>(null);
  const thirdWheelRef = useRef<THREE.Mesh>(null);
  const thirdPinionRef = useRef<THREE.Mesh>(null);
  const centerWheelRef = useRef<THREE.Mesh>(null);
  const centerPinionRef = useRef<THREE.Mesh>(null);
  const barrelDrumRef = useRef<THREE.Mesh>(null);
  const mainspringRef = useRef<THREE.Mesh>(null);
  const ratchetWheelRef = useRef<THREE.Mesh>(null);
  const clickLeverRef = useRef<THREE.Mesh>(null);
  const crownWheelRef = useRef<THREE.Mesh>(null);
  const windingIntGearRef = useRef<THREE.Mesh>(null);
  const crownSpinRef = useRef<THREE.Group>(null);
  const lunarStarWheelRef = useRef<THREE.Mesh>(null);

  // 3D Callout Anchor Refs
  const anchorSapphire = useRef<THREE.Object3D>(null);
  const anchorBezel = useRef<THREE.Object3D>(null);
  const anchorHands = useRef<THREE.Object3D>(null);
  const anchorMoon = useRef<THREE.Object3D>(null);
  const anchorBridge = useRef<THREE.Object3D>(null);
  const anchorRuby = useRef<THREE.Object3D>(null);
  const anchorTourbillon = useRef<THREE.Object3D>(null);
  const anchorEscape = useRef<THREE.Object3D>(null);
  const anchorTrain = useRef<THREE.Object3D>(null);
  const anchorBarrel = useRef<THREE.Object3D>(null);
  const anchorCaseback = useRef<THREE.Object3D>(null);

  useEffect(() => {
    anchorsRef.current = {
      sapphireDome: anchorSapphire.current,
      tachymeterBezel: anchorBezel.current,
      skeletonHands: anchorHands.current,
      moonphaseDisc: anchorMoon.current,
      geneveBridge: anchorBridge.current,
      rubyJewel: anchorRuby.current,
      triAxialTourbillon: anchorTourbillon.current,
      escapeWheel: anchorEscape.current,
      goingTrain: anchorTrain.current,
      mainspringBarrel: anchorBarrel.current,
      exhibitionCaseback: anchorCaseback.current,
    };
  }, [anchorsRef]);

  // Internal Simulation State
  const simState = useRef({
    watchTime: 0, // Accumulated horological time (seconds)
    lastBeatIndex: 0,
    explodeProgress: 0,
    lumeFactor: 0,
    windAngle: 0,
    windTargetAngle: 0,
    powerReserveHours: 58.4, // Out of 72H
    prevWindTrigger: windTriggerCount,
  });

  // React to Crown Wind button or 3D Crown click
  useEffect(() => {
    if (windTriggerCount !== simState.current.prevWindTrigger) {
      simState.current.prevWindTrigger = windTriggerCount;
      simState.current.windTargetAngle += Math.PI * 2.4;
      const nextReserve = Math.min(72, simState.current.powerReserveHours + 9.5);
      simState.current.powerReserveHours = nextReserve;
      horologyAudio.triggerCrownWind(nextReserve / 72, 10);
    }
  }, [windTriggerCount]);

  const handleCrownPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onManualCrownWind();
  };

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = simState.current;

    // 1. Advance horological time scaled by 1x or 0.15x Macro Slow-Mo
    const horoDt = dt * timeScale;
    s.watchTime += horoDt;

    // Subtle realistic power-reserve discharge + crown wind recharge
    s.powerReserveHours = Math.max(8, s.powerReserveHours - horoDt * 0.0025);

    // Smooth crown-winding spring animation
    const windDiff = s.windTargetAngle - s.windAngle;
    if (Math.abs(windDiff) > 0.0005) {
      s.windAngle += windDiff * (1 - Math.exp(-8.5 * dt));
    }

    // 2. Smooth Axial CAD Explosion & Nocturnal Lume Interpolation
    const targetExplode = exploded ? 1 : 0;
    s.explodeProgress += (targetExplode - s.explodeProgress) * (1 - Math.exp(-5.4 * dt));
    const e = s.explodeProgress;

    const targetLume = nocturnal ? 1 : 0;
    s.lumeFactor += (targetLume - s.lumeFactor) * (1 - Math.exp(-5.8 * dt));
    const lume = s.lumeFactor;

    // Modulate Super-LumiNova & studio reflection intensities smoothly
    mats.superLumiNovaTurquoise.emissiveIntensity = 0.12 + lume * 2.85;
    mats.superLumiNovaEmerald.emissiveIntensity = 0.14 + lume * 2.95;
    mats.bezelRoseGold.emissiveIntensity = lume * 1.45;
    mats.aventurineDisc.emissiveIntensity = 0.18 + lume * 2.1;
    mats.powerReservePlate.emissiveIntensity = 0.05 + lume * 1.55;

    const envScale = 1.0 - lume * 0.72;
    mats.bezelRoseGold.envMapIntensity = 1.65 * envScale + 0.18;
    mats.roseGoldPolished.envMapIntensity = 1.7 * envScale + 0.2;
    mats.titaniumBrushed.envMapIntensity = 1.45 * envScale + 0.18;
    mats.geneveRhodium.envMapIntensity = 1.65 * envScale + 0.18;
    mats.watchBrass.envMapIntensity = 1.7 * envScale + 0.2;
    mats.sapphire.envMapIntensity = 0.78 * envScale + 0.22;

    // 3. Apply 11-Stratum Axial CAD Separation along Watchmaking Assembly Axes
    if (layerCrystalRef.current) layerCrystalRef.current.position.y = 0.45 + e * 1.92;
    if (layerGasketTopRef.current) layerGasketTopRef.current.position.y = -0.02 - e * 0.16;
    if (layerBezelRef.current) layerBezelRef.current.position.y = 0.30 + e * 1.48;
    if (layerMinuteHandRef.current) layerMinuteHandRef.current.position.y = 0.435 + e * 1.12;
    if (layerHourHandRef.current) layerHourHandRef.current.position.y = 0.398 + e * 0.98;
    if (layerHandCapRef.current) layerHandCapRef.current.position.y = 0.46 + e * 1.18;
    if (layerReserveHandRef.current) layerReserveHandRef.current.position.y = 0.25 + e * 0.88;
    if (layerComplicationsRef.current) layerComplicationsRef.current.position.y = 0.21 + e * 0.72;
    if (layerMoonDiscRef.current) layerMoonDiscRef.current.position.y = -0.032 - e * 0.14;
    if (layerBridgesRef.current) layerBridgesRef.current.position.y = 0.14 + e * 0.38;
    if (layerTourbBridgeRef.current) layerTourbBridgeRef.current.position.y = 0.14 + e * 0.48;
    if (layerTourbRootRef.current) layerTourbRootRef.current.position.y = 0.02 + e * 0.08;
    if (layerGoingTrainRef.current) layerGoingTrainRef.current.position.y = 0.0 - e * 0.36;
    if (layerBarrelRef.current) layerBarrelRef.current.position.y = -0.08 - e * 0.74;
    if (layerMainplateRef.current) layerMainplateRef.current.position.y = -0.16 - e * 1.10;
    if (layerCarrureRef.current) layerCarrureRef.current.position.y = 0.02 - e * 1.34;
    if (layerCrownAxisRef.current) {
      // Winding stem & fluted crown separate radially along the 3 o'clock +X stem axis!
      layerCrownAxisRef.current.position.set(2.26 + e * 0.85, 0.02 - e * 1.34, 0);
    }
    if (layerCasebackRef.current) layerCasebackRef.current.position.y = -0.28 - e * 1.66;
    if (layerRearSapphireRef.current) layerRearSapphireRef.current.position.y = -0.05 - e * 0.22;

    // 4. 4 Hz (28,800 VPH = 8 Beats/Second) Escapement & Acoustic Trigger
    const t = s.watchTime;
    const totalBeats = t * 8.0; // 4 Hz full oscillation = 8 pallet impulses per second
    const beatIndex = Math.floor(totalBeats);
    if (beatIndex > s.lastBeatIndex) {
      s.lastBeatIndex = beatIndex;
      horologyAudio.triggerEscapementBeat(beatIndex % 2 === 0, timeScale);
    }

    // Balance wheel 4 Hz harmonic oscillation (amplitude ~235 deg = 4.10 rad)
    const oscPhase = t * Math.PI * 2 * 4.0;
    const balanceAngle = 4.1 * Math.sin(oscPhase);
    if (balanceWheelRef.current) {
      balanceWheelRef.current.rotation.y = balanceAngle;
    }
    if (hairspringRef.current) {
      // Breathing Breguet spiral hairspring expansion/contraction!
      const breath = 1.0 + 0.085 * Math.sin(oscPhase);
      hairspringRef.current.scale.set(breath, 1, breath);
      hairspringRef.current.rotation.y = balanceAngle * 0.18;
    }

    // Swiss lever pallet fork flips between +8.5° and -8.5° at each zero-crossing of balance wheel
    if (palletForkRef.current) {
      const forkWave = Math.tanh(4.8 * Math.sin(oscPhase));
      palletForkRef.current.rotation.y = 0.148 * forkWave;
    }

    // 15-tooth Club-Foot Escape Wheel advances 12° (PI/15) per beat with locked dwell
    const escapeSteps = computeEscapeStep(totalBeats);
    const escapeAngle = -escapeSteps * (Math.PI / 15);
    if (escapeWheelGroupRef.current) {
      escapeWheelGroupRef.current.rotation.y = escapeAngle;
    }

    // 5. Tri-Axial Tourbillon Concentric Carriages (60s Outer • 20s Middle • 12s Inner)
    const dThetaT = -((Math.PI * 2) / 60) * t; // 60s clockwise
    const thetaMid = ((Math.PI * 2) / 20) * t; // 20s gimbal tumble around X
    const thetaInner = ((Math.PI * 2) / 12) * t; // 12s inner cage tumble around Z

    if (outerCarriageRef.current) outerCarriageRef.current.rotation.y = dThetaT;
    if (tourbDriveGearRef.current) {
      tourbDriveGearRef.current.rotation.y = meshPhases.rotT0 + dThetaT;
    }
    if (middleGimbalRef.current) middleGimbalRef.current.rotation.x = thetaMid;
    if (innerCageRef.current) innerCageRef.current.rotation.z = thetaInner;

    // 6. Exact Meshing Going-Train Gear Kinematics (Opposite Rotation Signs & Tooth Ratios!)
    const dTheta4 = -dThetaT * (22 / 38); // Fourth wheel (opposite to Tourbillon)
    const dTheta3 = -dTheta4 * (14 / 36); // Third wheel (opposite to Fourth)
    const dTheta2 = -dTheta3 * (14 / 38); // Center wheel (opposite to Third)
    const dTheta1 = -dTheta2 * (14 / 50); // Mainspring barrel drum (opposite to Center)

    if (fourthWheelRef.current) fourthWheelRef.current.rotation.y = meshPhases.rot4W0 + dTheta4;
    if (fourthPinionRef.current) fourthPinionRef.current.rotation.y = meshPhases.rot4P0 + dTheta4;

    if (thirdWheelRef.current) thirdWheelRef.current.rotation.y = meshPhases.rot3W0 + dTheta3;
    if (thirdPinionRef.current) thirdPinionRef.current.rotation.y = meshPhases.rot3P0 + dTheta3;

    if (centerWheelRef.current) centerWheelRef.current.rotation.y = meshPhases.rot2W0 + dTheta2;
    if (centerPinionRef.current) centerPinionRef.current.rotation.y = meshPhases.rot2P0 + dTheta2;

    if (barrelDrumRef.current) barrelDrumRef.current.rotation.y = meshPhases.rot1W0 + dTheta1;

    // Winding Train: Crown Spin -> Intermediate Winding Gear -> Crown Wheel -> Barrel Ratchet
    const windSpin = s.windAngle;
    if (crownSpinRef.current) crownSpinRef.current.rotation.x = windSpin;

    const dCrownW = -windSpin * 0.55;
    const dRatchet = -dCrownW * (26 / 36) + dTheta1;
    const dIntW = -dCrownW * (26 / 20);

    if (crownWheelRef.current) crownWheelRef.current.rotation.y = meshPhases.rotCrown0 + dCrownW;
    if (ratchetWheelRef.current) {
      ratchetWheelRef.current.rotation.y = meshPhases.rotRatchet0 + dRatchet;
    }
    if (windingIntGearRef.current) {
      windingIntGearRef.current.rotation.y = meshPhases.rotInt0 + dIntW;
    }
    if (clickLeverRef.current) {
      // Recoil click bobs over wolf teeth during crown winding
      const toothPhase = Math.abs(Math.sin(windSpin * 9.0)) * Math.min(1, Math.abs(windDiff) * 2);
      clickLeverRef.current.rotation.y = -0.35 + toothPhase * 0.14;
    }
    if (mainspringRef.current) {
      // Coiled blued Nivaflex mainspring contracts radially as power reserve increases!
      const reserveNorm = s.powerReserveHours / 72;
      const coilScale = 1.03 - reserveNorm * 0.14;
      mainspringRef.current.scale.set(coilScale, 1, coilScale);
      mainspringRef.current.rotation.y = windSpin * 0.25 + dTheta1;
    }

    // 7. Skeleton Hands (Hero 10:10:30 aesthetic base offset + live mechanical progression)
    // Base 10:09:20 watchmaker framing so skeleton dial & brand architecture stay wide open!
    const baseMinutes = 10 * 60 + 9.4;
    const liveMinutes = baseMinutes + t / 60;
    const minuteRot = -((liveMinutes % 60) / 60) * Math.PI * 2;
    const hourRot = -(((liveMinutes / 60) % 12) / 12) * Math.PI * 2;

    if (layerMinuteHandRef.current) layerMinuteHandRef.current.rotation.y = minuteRot;
    if (layerHourHandRef.current) layerHourHandRef.current.rotation.y = hourRot;

    // Power Reserve Indicator Hand (-0.85 rad at 0H -> +0.85 rad at 72H, pointing right toward scale)
    if (layerReserveHandRef.current) {
      const prRatio = Math.max(0, Math.min(1, s.powerReserveHours / 72));
      // Hand geometry points -Z at rot=0; rotate -PI/2 to point +X, then sweep fan
      layerReserveHandRef.current.rotation.y = -Math.PI / 2 - (-0.85 + prRatio * 1.7);
    }

    // Lunar Star Wheel & Aventurine Moonphase Disc slow rotation
    if (lunarStarWheelRef.current) lunarStarWheelRef.current.rotation.y = t * 0.025;
    if (layerMoonDiscRef.current) layerMoonDiscRef.current.rotation.y = 0.58 + t * 0.004;

    // 8. Export live mechanical telemetry for HUD
    telemetryRef.current = {
      beatCount: beatIndex,
      powerReserveHours: s.powerReserveHours,
      outerCageDeg: (((-dThetaT * 180) / Math.PI) % 360 + 360) % 360,
      middleCageDeg: (((thetaMid * 180) / Math.PI) % 360 + 360) % 360,
      innerCageDeg: (((thetaInner * 180) / Math.PI) % 360 + 360) % 360,
      balanceAngleDeg: (balanceAngle * 180) / Math.PI,
      explodeProgress: e,
    };
  });

  // Precomputed 12 Hour Index angles (skipping 6 o'clock baton where Tourbillon arch sits)
  const hourIndices = useMemo(() => {
    const items: { idx: number; angle: number; isDouble: boolean; isShort: boolean }[] = [];
    for (let i = 0; i < 12; i++) {
      if (i === 6) continue; // Open stage for 6 o'clock Tri-Axial Tourbillon
      const angle = -Math.PI / 2 + (i / 12) * Math.PI * 2;
      items.push({
        idx: i,
        angle,
        isDouble: i === 0,
        isShort: i === 3 || i === 9,
      });
    }
    return items;
  }, []);

  return (
    <group rotation={[0.14, 0, 0]}>
      {/* ================= LAYER +5: CURVED AR SAPPHIRE CRYSTAL DOME ================= */}
      <group ref={layerCrystalRef} position={[0, 0.45, 0]}>
        <mesh geometry={geos.sapphireDome} material={mats.sapphire} renderOrder={8} />
        <object3D ref={anchorSapphire} position={[-1.25, 0.22, -0.55]} />
        {/* Red Hytrel Crystal Sealing Gasket */}
        <mesh
          ref={layerGasketTopRef}
          position={[0, -0.02, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          material={mats.redGasket}
        >
          <torusGeometry args={[1.84, 0.018, 16, 96]} />
        </mesh>
      </group>

      {/* ================= LAYER +4: 18K ROSE-GOLD TACHYMETER BEZEL & INDICES ================= */}
      <group ref={layerBezelRef} position={[0, 0.30, 0]}>
        <mesh geometry={geos.bezel} material={mats.bezelRoseGold} castShadow receiveShadow />
        <object3D ref={anchorBezel} position={[1.68, 0.12, -1.18]} />

        {/* Angled Dark Chapter Ring (Rehaut) */}
        <mesh position={[0, -0.03, 0]} material={mats.darkRehaut}>
          <cylinderGeometry args={[1.79, 1.71, 0.11, 96, 1, true]} />
        </mesh>

        {/* Applied 18k Rose-Gold & BGW9 Super-LumiNova Faceted Hour Batons */}
        {hourIndices.map(({ idx, angle, isDouble, isShort }) => {
          const rMid = isShort ? 1.62 : 1.56;
          const len = isShort ? 0.16 : 0.25;
          const x = Math.cos(angle) * rMid;
          const z = Math.sin(angle) * rMid;
          const rotY = -angle + Math.PI / 2;

          if (isDouble) {
            return (
              <group key={idx} position={[x, 0.01, z]} rotation={[0, rotY, 0]}>
                {[-0.048, 0.048].map((ox, k) => (
                  <group key={k} position={[ox, 0, 0]}>
                    <mesh material={mats.roseGoldPolished}>
                      <boxGeometry args={[0.056, 0.036, len]} />
                    </mesh>
                    <mesh position={[0, 0.014, 0]} material={mats.superLumiNovaTurquoise}>
                      <boxGeometry args={[0.032, 0.014, len * 0.78]} />
                    </mesh>
                  </group>
                ))}
              </group>
            );
          }

          return (
            <group key={idx} position={[x, 0.01, z]} rotation={[0, rotY, 0]}>
              <mesh material={mats.roseGoldPolished}>
                <boxGeometry args={[0.068, 0.036, len]} />
              </mesh>
              <mesh position={[0, 0.014, 0]} material={mats.superLumiNovaTurquoise}>
                <boxGeometry args={[0.038, 0.014, len * 0.76]} />
              </mesh>
            </group>
          );
        })}

        {/* 60 Luminous Perimeter Rehaut Minute Pips */}
        {Array.from({ length: 60 }).map((_, m) => {
          if (m % 5 === 0) return null;
          const a = -Math.PI / 2 + (m / 60) * Math.PI * 2;
          return (
            <mesh
              key={m}
              position={[Math.cos(a) * 1.73, 0.015, Math.sin(a) * 1.73]}
              material={m % 15 === 0 ? mats.superLumiNovaEmerald : mats.roseGoldPolished}
            >
              <sphereGeometry args={[0.012, 8, 8]} />
            </mesh>
          );
        })}
      </group>

      {/* ================= LAYER +3: SKELETON HANDS & POWER RESERVE HAND ================= */}
      <group ref={layerHourHandRef} position={[0, 0.398, 0]}>
        <mesh geometry={geos.hourHandBody} material={mats.roseGoldPolished} castShadow />
        <mesh
          geometry={geos.hourHandLume}
          position={[0, 0.002, 0]}
          material={mats.superLumiNovaTurquoise}
        />
      </group>

      <group ref={layerMinuteHandRef} position={[0, 0.435, 0]}>
        <mesh geometry={geos.minuteHandBody} material={mats.roseGoldPolished} castShadow />
        <mesh
          geometry={geos.minuteHandLume}
          position={[0, 0.002, 0]}
          material={mats.superLumiNovaTurquoise}
        />
        <object3D ref={anchorHands} position={[0, 0.02, -1.05]} />
      </group>

      <mesh ref={layerHandCapRef} position={[0, 0.46, 0]} material={mats.roseGoldPolished}>
        <cylinderGeometry args={[0.055, 0.072, 0.045, 24]} />
      </mesh>

      <group ref={layerReserveHandRef} position={[-1.16, 0.25, -0.18]}>
        <mesh geometry={geos.reserveHandBody} material={mats.bluedSteel} />
        <mesh
          geometry={geos.reserveHandLume}
          position={[0, 0.002, 0]}
          material={mats.superLumiNovaTurquoise}
        />
      </group>

      {/* ================= LAYER +2: AVENTURINE MOONPHASE & POWER RESERVE PLATE ================= */}
      <group ref={layerComplicationsRef} position={[0, 0.21, 0]}>
        {/* 3 o'clock Aventurine Starry Moonphase Subdial */}
        <group position={[0.96, 0, -0.02]}>
          {/* Scalloped Double-Bosom Lunar Aperture Mask */}
          <mesh geometry={geos.moonphaseMask} material={mats.geneveRhodium} castShadow />
          {/* Rose-Gold Subdial Bezel Ring */}
          <mesh position={[0, 0.018, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.roseGoldPolished}>
            <torusGeometry args={[0.435, 0.016, 16, 64]} />
          </mesh>
          <object3D ref={anchorMoon} position={[0.26, 0.03, -0.12]} />

          {/* Rotating Aventurine Starry Sky Disc + Twin Sculpted 18k Rose-Gold Moons */}
          <group ref={layerMoonDiscRef} position={[0, -0.032, 0]}>
            <mesh material={mats.aventurineDisc}>
              <cylinderGeometry args={[0.405, 0.405, 0.022, 64]} />
            </mesh>
            {[0, Math.PI].map((mAng, idx) => (
              <group
                key={idx}
                position={[Math.cos(mAng) * 0.22, 0.012, Math.sin(mAng) * 0.22]}
              >
                <mesh scale={[1, 0.34, 1]} material={mats.roseGoldPolished}>
                  <sphereGeometry args={[0.105, 28, 20]} />
                </mesh>
                {/* Luminous crescent highlight pip */}
                <mesh position={[0.03, 0.035, -0.02]} material={mats.superLumiNovaEmerald}>
                  <sphereGeometry args={[0.012, 10, 10]} />
                </mesh>
              </group>
            ))}
            {/* 8 Raised Luminous Constellation Pips on Aventurine Disc */}
            {Array.from({ length: 8 }).map((_, sIdx) => {
              const sa = (sIdx / 8) * Math.PI * 2 + 0.4;
              const sr = sIdx % 2 === 0 ? 0.31 : 0.14;
              return (
                <mesh
                  key={sIdx}
                  position={[Math.cos(sa) * sr, 0.014, Math.sin(sa) * sr]}
                  material={mats.superLumiNovaTurquoise}
                >
                  <sphereGeometry args={[0.01, 8, 8]} />
                </mesh>
              );
            })}
          </group>

          {/* 59-Tooth Style Brass Lunar Star Wheel beneath disc */}
          <mesh
            ref={lunarStarWheelRef}
            position={[0, -0.075, 0]}
            geometry={geos.lunarStarWheel}
            material={mats.watchBrass}
          />
        </group>

        {/* 9:30 Power Reserve Engraved Sector Plate (0..72H) */}
        <group position={[-1.16, 0, -0.18]}>
          <mesh material={mats.powerReservePlate}>
            <cylinderGeometry args={[0.36, 0.36, 0.024, 48, 1, false, -0.2, Math.PI * 1.15]} />
          </mesh>
          <mesh position={[0, 0.014, 0]} rotation={[Math.PI / 2, 0, -1.05]} material={mats.roseGoldPolished}>
            <torusGeometry args={[0.36, 0.012, 12, 48, Math.PI * 1.1]} />
          </mesh>
        </group>
      </group>

      {/* ================= LAYER +1: CÔTES DE GENÈVE SKELETON BRIDGES, RUBIES & BLUED SCREWS ================= */}
      <group ref={layerBridgesRef} position={[0, 0.14, 0]}>
        <mesh geometry={geos.barrelBridge} material={mats.geneveRhodium} castShadow receiveShadow />
        <mesh
          geometry={geos.goingTrainBridge}
          position={[0, -0.015, 0]}
          material={mats.geneveRhodium}
          castShadow
          receiveShadow
        />
        <object3D ref={anchorBridge} position={[-0.72, 0.03, -0.24]} />

        {/* Crimson Ruby Jewel Bearings in Mirror-Polished 18k Gold Chatons */}
        {JEWEL_PLACEMENTS.map((j, idx) => {
          if (idx === 4) return null; // Tourbillon upper jewel sits on arched bridge below
          return (
            <group key={idx} position={[j.x, 0.026, j.z]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.goldChaton}>
                <torusGeometry args={[j.r * 1.15, j.r * 0.28, 14, 32]} />
              </mesh>
              <mesh scale={[1, 0.48, 1]} material={mats.rubyCorundum}>
                <sphereGeometry args={[j.r, 20, 16]} />
              </mesh>
              {/* Polished Steel Arbor Pivot Tip */}
              <mesh position={[0, 0.018, 0]} material={mats.polishedSteel}>
                <cylinderGeometry args={[j.r * 0.28, j.r * 0.28, 0.025, 14]} />
              </mesh>
              {idx === 1 && <object3D ref={anchorRuby} position={[0.04, 0.03, 0]} />}
            </group>
          );
        })}

        {/* Heat-Blued Slotted Watchmaker Screws */}
        {BRIDGE_SCREWS.map((sc, idx) => {
          if (idx === 8 || idx === 9) return null; // Tourbillon arch foot screws sit on tourbillon bridge
          return (
            <group
              key={idx}
              position={[sc.x, 0.028, sc.z]}
              rotation={[0, sc.rot ?? 0, 0]}
            >
              <mesh material={mats.bluedSteel}>
                <cylinderGeometry args={[0.038, 0.038, 0.022, 20]} />
              </mesh>
              {/* Diametral Screwdriver Slot */}
              <mesh position={[0, 0.011, 0]} material={mats.darkRehaut}>
                <boxGeometry args={[0.068, 0.008, 0.011]} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Haute-Horlogerie Arched Double-Arm Tourbillon Bridge (Clears 3D tumbling gimbals!) */}
      <group ref={layerTourbBridgeRef} position={[0, 0.14, 0.90]}>
        {/* Left & Right Bridge Feet on Mainplate */}
        {[-0.74, 0.74].map((fx, side) => (
          <group key={side} position={[fx, 0, 0]}>
            <mesh material={mats.geneveRhodium}>
              <cylinderGeometry args={[0.11, 0.12, 0.045, 24]} />
            </mesh>
            <group position={[0, 0.026, 0]} rotation={[0, side === 0 ? 0.8 : 2.1, 0]}>
              <mesh material={mats.bluedSteel}>
                <cylinderGeometry args={[0.038, 0.038, 0.022, 20]} />
              </mesh>
              <mesh position={[0, 0.011, 0]} material={mats.darkRehaut}>
                <boxGeometry args={[0.068, 0.008, 0.011]} />
              </mesh>
            </group>
          </group>
        ))}

        {/* Raised Arched Crossbeam at y_local = +0.23 (world y = +0.37 when assembled, clearing r=0.325 sphere!) */}
        <group position={[0, 0.22, 0]}>
          <mesh geometry={geos.tourbillonBridge} material={mats.polishedSteel} castShadow />
          {/* Vertical Curved Pillars connecting Feet to Raised Arch */}
          {[-0.68, 0.68].map((px, k) => (
            <mesh key={k} position={[px, -0.11, 0]} material={mats.polishedSteel}>
              <cylinderGeometry args={[0.038, 0.048, 0.22, 16]} />
            </mesh>
          ))}
          {/* Upper Incabloc Lyre Ruby Jewel Chaton */}
          <group position={[0, 0.024, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.goldChaton}>
              <torusGeometry args={[0.088, 0.022, 14, 32]} />
            </mesh>
            <mesh scale={[1, 0.5, 1]} material={mats.rubyCorundum}>
              <sphereGeometry args={[0.072, 20, 16]} />
            </mesh>
          </group>
        </group>
      </group>

      {/* ================= LAYER 0: TRI-AXIAL TOURBILLON ESCAPEMENT (60s • 20s • 12s) ================= */}
      <group ref={layerTourbRootRef} position={[0, 0.02, 0.90]}>
        <object3D ref={anchorTourbillon} position={[-0.36, 0.08, 0.16]} />

        {/* Lower Peripheral Drive Gear (Z = 22, driven by Fourth Wheel) */}
        <mesh
          ref={tourbDriveGearRef}
          position={[0, -0.06, 0]}
          geometry={geos.tourbDriveGear}
          material={mats.watchBrass}
        />

        {/* AXIS 1: OUTER 60-SECOND TITANIUM CARRIAGE */}
        <group ref={outerCarriageRef}>
          {/* Equatorial Titanium Ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.titaniumBrushed}>
            <torusGeometry args={[0.385, 0.024, 18, 64]} />
          </mesh>
          {/* Upper & Lower Arched Yoke Struts */}
          <mesh rotation={[0, 0, 0]} material={mats.titaniumBrushed}>
            <torusGeometry args={[0.355, 0.014, 12, 48, Math.PI]} />
          </mesh>
          <mesh rotation={[Math.PI, 0, 0]} material={mats.titaniumBrushed}>
            <torusGeometry args={[0.355, 0.014, 12, 48, Math.PI]} />
          </mesh>
          {/* Luminous C3 Emerald 60-Second Tourbillon Pointer */}
          <mesh position={[0, 0.028, -0.385]} material={mats.superLumiNovaEmerald}>
            <coneGeometry args={[0.028, 0.075, 12]} />
          </mesh>
          {/* Trunnion Ruby Bearings for Axis 2 along +-X */}
          {[-0.355, 0.355].map((tx, k) => (
            <group key={k} position={[tx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <mesh material={mats.goldChaton}>
                <cylinderGeometry args={[0.042, 0.042, 0.036, 18]} />
              </mesh>
              <mesh material={mats.rubyCorundum}>
                <sphereGeometry args={[0.03, 14, 14]} />
              </mesh>
            </group>
          ))}

          {/* AXIS 2: INTERMEDIATE 20-SECOND ROSE-GOLD GIMBAL CAGE (Rotates around local X) */}
          <group ref={middleGimbalRef}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.roseGoldPolished}>
              <torusGeometry args={[0.312, 0.019, 16, 56]} />
            </mesh>
            {/* Perpendicular meridian ring */}
            <mesh rotation={[0, Math.PI / 2, 0]} material={mats.roseGoldPolished}>
              <torusGeometry args={[0.312, 0.013, 14, 48]} />
            </mesh>
            {/* Luminous Gimbal Pips + Ruby Trunnions along +-Z for Axis 3 */}
            {[-0.312, 0.312].map((tz, k) => (
              <group key={k} position={[0, 0, tz]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh material={mats.goldChaton}>
                  <cylinderGeometry args={[0.036, 0.036, 0.032, 16]} />
                </mesh>
                <mesh material={mats.rubyCorundum}>
                  <sphereGeometry args={[0.026, 14, 14]} />
                </mesh>
                <mesh position={[0, 0.022, 0]} material={mats.superLumiNovaEmerald}>
                  <sphereGeometry args={[0.015, 10, 10]} />
                </mesh>
              </group>
            ))}

            {/* AXIS 3: INNER 12-SECOND LYRE ESCAPEMENT CAGE (Rotates around local Z) */}
            <group ref={innerCageRef}>
              <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.polishedSteel}>
                <torusGeometry args={[0.252, 0.015, 14, 48]} />
              </mesh>
              {/* Inner Cage Crossbar */}
              <mesh position={[0, -0.045, 0]} material={mats.polishedSteel}>
                <boxGeometry args={[0.49, 0.014, 0.032]} />
              </mesh>
              <mesh position={[0, 0.055, 0]} material={mats.polishedSteel}>
                <boxGeometry args={[0.48, 0.012, 0.028]} />
              </mesh>

              {/* 4 HZ FREE-SPRUNG BALANCE WHEEL + 8 TIMING SCREWS + BREGUET HAIRSPRING */}
              <group position={[-0.02, 0.012, -0.035]}>
                {/* Breathing Blued Breguet Hairspring */}
                <mesh
                  ref={hairspringRef}
                  position={[0, 0.024, 0]}
                  geometry={geos.hairspring}
                  material={mats.bluedSteel}
                />

                <group ref={balanceWheelRef}>
                  {/* Aerodynamic 18k Rose-Gold Balance Rim */}
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.roseGoldPolished}>
                    <torusGeometry args={[0.145, 0.014, 14, 48]} />
                  </mesh>
                  {/* Balance Spokes */}
                  <mesh material={mats.roseGoldPolished}>
                    <boxGeometry args={[0.285, 0.01, 0.018]} />
                  </mesh>
                  {/* Balance Staff + Ruby Impulse Roller Jewel */}
                  <mesh material={mats.polishedSteel}>
                    <cylinderGeometry args={[0.014, 0.014, 0.095, 14]} />
                  </mesh>
                  <mesh position={[0, -0.018, 0.032]} material={mats.rubyCorundum}>
                    <cylinderGeometry args={[0.008, 0.008, 0.024, 10]} />
                  </mesh>
                  {/* 8 Radial Poising Gold Timing Screws (Masselottes) */}
                  {Array.from({ length: 8 }).map((_, mIdx) => {
                    const ma = (mIdx / 8) * Math.PI * 2;
                    return (
                      <mesh
                        key={mIdx}
                        position={[Math.cos(ma) * 0.158, 0, Math.sin(ma) * 0.158]}
                        rotation={[0, -ma, Math.PI / 2]}
                        material={mats.goldChaton}
                      >
                        <cylinderGeometry args={[0.011, 0.011, 0.028, 10]} />
                      </mesh>
                    );
                  })}
                </group>
              </group>

              {/* SWISS LEVER PALLET FORK (ANCRE) WITH ENTRY & EXIT RUBY PALLET STONES */}
              <group
                ref={palletForkRef}
                position={[0.015, -0.015, 0.055]}
                scale={[0.56, 0.85, 0.56]}
                rotation={[0, Math.PI, 0]}
              >
                <mesh geometry={geos.palletFork} material={mats.polishedSteel} />
                {/* Entry & Exit Crimson Ruby Pallet Jewels */}
                <mesh position={[-0.098, 0, 0.056]} rotation={[0, 0.45, 0]} material={mats.rubyCorundum}>
                  <boxGeometry args={[0.022, 0.024, 0.052]} />
                </mesh>
                <mesh position={[0.098, 0, 0.056]} rotation={[0, -0.45, 0]} material={mats.rubyCorundum}>
                  <boxGeometry args={[0.022, 0.024, 0.052]} />
                </mesh>
              </group>

              {/* 15-TOOTH CLUB-FOOT ESCAPE WHEEL & PINION (28,800 VPH DISCRETE IMPULSE) */}
              <group ref={escapeWheelGroupRef} position={[0.085, -0.018, 0.105]}>
                <mesh geometry={geos.escapeWheel} material={mats.watchBrass} />
                <mesh geometry={geos.escapePinion} material={mats.polishedSteel} />
                <object3D ref={anchorEscape} position={[0.06, 0.01, 0.04]} />
              </group>
            </group>
          </group>
        </group>
      </group>

      {/* ================= LAYER -1: INTERLOCKING BRASS GOING-TRAIN & WINDING GEARS ================= */}
      <group ref={layerGoingTrainRef} position={[0, 0, 0]}>
        {/* Center Great Wheel & Pinion at (0, 0) */}
        <group position={[0, 0, 0]}>
          <mesh
            ref={centerWheelRef}
            position={[0, -0.035, 0]}
            geometry={geos.centerWheel}
            material={mats.watchBrass}
          />
          <mesh
            ref={centerPinionRef}
            position={[0, -0.095, 0]}
            geometry={geos.centerPinion}
            material={mats.polishedSteel}
          />
          <mesh position={[0, 0.05, 0]} material={mats.goldChaton}>
            <cylinderGeometry args={[0.075, 0.092, 0.12, 28]} />
          </mesh>
        </group>

        {/* Third Wheel & Pinion at (-0.66, -0.18) */}
        <group position={[-0.66, 0, -0.18]}>
          <mesh
            ref={thirdWheelRef}
            position={[0, -0.105, 0]}
            geometry={geos.thirdWheel}
            material={mats.watchBrass}
          />
          <mesh
            ref={thirdPinionRef}
            position={[0, -0.035, 0]}
            geometry={geos.thirdPinion}
            material={mats.polishedSteel}
          />
          <object3D ref={anchorTrain} position={[-0.22, -0.08, -0.08]} />
        </group>

        {/* Fourth Drive Wheel & Pinion at (-0.56, 0.46) */}
        <group position={[-0.56, 0, 0.46]}>
          <mesh
            ref={fourthWheelRef}
            position={[0, -0.06, 0]}
            geometry={geos.fourthWheel}
            material={mats.watchBrass}
          />
          <mesh
            ref={fourthPinionRef}
            position={[0, -0.105, 0]}
            geometry={geos.fourthPinion}
            material={mats.polishedSteel}
          />
        </group>

        {/* Crown Winding Wheel at (0.64, -0.52) */}
        <group position={[0.64, 0.065, -0.52]}>
          <mesh
            ref={crownWheelRef}
            geometry={geos.crownWheel}
            material={mats.polishedSteel}
          />
          <mesh position={[0, 0.018, 0]} material={mats.bluedSteel}>
            <cylinderGeometry args={[0.075, 0.075, 0.018, 20]} />
          </mesh>
        </group>

        {/* Intermediate Winding Rocking Gear at (1.08, -0.22) */}
        <mesh
          ref={windingIntGearRef}
          position={[1.08, 0.065, -0.22]}
          geometry={geos.windingIntGear}
          material={mats.watchBrass}
        />
      </group>

      {/* ================= LAYER -2: SKELETONIZED MAINSPRING BARREL & RATCHET (12 O'CLOCK) ================= */}
      <group ref={layerBarrelRef} position={[0, -0.08, -0.86]}>
        <object3D ref={anchorBarrel} position={[0.42, 0.06, -0.35]} />

        {/* Openworked 50-Tooth Brass Barrel Drum */}
        <mesh
          ref={barrelDrumRef}
          position={[0, -0.01, 0]}
          geometry={geos.barrelDrum}
          material={mats.watchBrass}
          castShadow
        />

        {/* Visible Coiled Blued-Steel Nivaflex Mainspring */}
        <mesh
          ref={mainspringRef}
          position={[0, -0.005, 0]}
          geometry={geos.mainspring}
          material={mats.bluedSteel}
        />

        {/* Central Steel Barrel Arbor */}
        <mesh material={mats.polishedSteel}>
          <cylinderGeometry args={[0.11, 0.11, 0.22, 24]} />
        </mesh>

        {/* 36-Tooth Wolf-Tooth Steel Ratchet Wheel */}
        <mesh
          ref={ratchetWheelRef}
          position={[0, 0.145, 0]}
          geometry={geos.ratchetWheel}
          material={mats.polishedSteel}
        />
        <mesh position={[0, 0.165, 0]} material={mats.bluedSteel}>
          <cylinderGeometry args={[0.07, 0.07, 0.02, 20]} />
        </mesh>

        {/* Recoil Click (Cliquet) & Curved Click Spring */}
        <group position={[-0.47, 0.148, -0.14]}>
          <mesh ref={clickLeverRef} material={mats.bluedSteel}>
            <boxGeometry args={[0.16, 0.024, 0.042]} />
          </mesh>
          <mesh position={[-0.06, 0, 0.09]} rotation={[Math.PI / 2, 0, 0.6]} material={mats.polishedSteel}>
            <torusGeometry args={[0.12, 0.008, 8, 24, Math.PI * 0.85]} />
          </mesh>
        </group>
      </group>

      {/* ================= LAYER -3: OPENWORKED MAINPLATE, TITANIUM CASE & 3 O'CLOCK CROWN ================= */}
      <group ref={layerMainplateRef} position={[0, -0.16, 0]}>
        <mesh geometry={geos.mainplate} material={mats.mainplateAnthracite} receiveShadow />
        {/* Gold Beveled Chamfer Ring around 6 o'clock Tourbillon Theater */}
        <mesh position={[0, 0.04, 0.90]} rotation={[Math.PI / 2, 0, 0]} material={mats.roseGoldPolished}>
          <torusGeometry args={[0.575, 0.016, 16, 64]} />
        </mesh>
      </group>

      <group ref={layerCarrureRef} position={[0, 0.02, 0]}>
        <mesh geometry={geos.carrure} material={mats.titaniumBrushed} castShadow receiveShadow />
        {/* 4 Titanium Lug Strap Bars + Rose-Gold End Screws */}
        {[-1, 1].map((zSign) => (
          <group key={zSign} position={[0, -0.04, zSign * 2.42]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={mats.titaniumBrushed}>
              <cylinderGeometry args={[0.045, 0.045, 1.98, 20]} />
            </mesh>
            {[-1.02, 1.02].map((xCap, idx) => (
              <mesh
                key={idx}
                position={[xCap, 0, 0]}
                rotation={[0, 0, Math.PI / 2]}
                material={mats.roseGoldPolished}
              >
                <cylinderGeometry args={[0.068, 0.068, 0.04, 18]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Interactive 3 o'clock Fluted 18k Rose-Gold Winding Crown & Stem (Radial +X Axis!) */}
      <group
        ref={layerCrownAxisRef}
        position={[2.26, 0.02, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setCrownHovered(true);
        }}
        onPointerOut={() => setCrownHovered(false)}
        onPointerDown={handleCrownPointerDown}
      >
        {/* Square Steel Winding Stem + Sliding Clutch Pinion + O-Ring */}
        <mesh position={[-0.46, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.polishedSteel}>
          <cylinderGeometry args={[0.048, 0.048, 0.78, 16]} />
        </mesh>
        <mesh position={[-0.64, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.watchBrass}>
          <cylinderGeometry args={[0.115, 0.095, 0.11, 14]} />
        </mesh>
        <mesh position={[-0.14, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.redGasket}>
          <torusGeometry args={[0.095, 0.018, 12, 32]} />
        </mesh>

        {/* Rotating Fluted Rose-Gold Crown + Astral Star Emblem */}
        <group ref={crownSpinRef}>
          <mesh
            rotation={[0, 0, -Math.PI / 2]}
            geometry={geos.flutedCrown}
            material={mats.roseGoldPolished}
            castShadow
          />
          <mesh
            position={[0.14, 0, 0]}
            rotation={[0, 0, -Math.PI / 2]}
            material={mats.titaniumBrushed}
          >
            <cylinderGeometry args={[0.145, 0.165, 0.03, 24]} />
          </mesh>
          <mesh position={[0.16, 0, 0]} material={mats.superLumiNovaTurquoise}>
            <octahedronGeometry args={[0.055, 0]} />
          </mesh>
        </group>
      </group>

      {/* ================= LAYER -4: EXHIBITION CASEBACK & REAR SAPPHIRE ================= */}
      <group ref={layerCasebackRef} position={[0, -0.28, 0]}>
        <object3D ref={anchorCaseback} position={[-1.48, -0.02, 1.15]} />
        {/* Rear Waterproof Gasket */}
        <mesh position={[0, 0.065, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.redGasket}>
          <torusGeometry args={[1.92, 0.018, 12, 80]} />
        </mesh>
        {/* Engraved Grade-5 Titanium Caseback Ring */}
        <mesh geometry={geos.casebackRing} material={mats.casebackMat} />
        {/* 8 Polished Rose-Gold Caseback Security Screws */}
        {Array.from({ length: 8 }).map((_, cIdx) => {
          const ca = (cIdx / 8) * Math.PI * 2 + Math.PI / 8;
          return (
            <mesh
              key={cIdx}
              position={[Math.cos(ca) * 1.98, -0.055, Math.sin(ca) * 1.98]}
              material={mats.roseGoldPolished}
            >
              <cylinderGeometry args={[0.044, 0.044, 0.028, 16]} />
            </mesh>
          );
        })}
        {/* Rear Flat Anti-Reflective Sapphire Exhibition Crystal */}
        <mesh ref={layerRearSapphireRef} position={[0, -0.05, 0]} material={mats.sapphire} renderOrder={7}>
          <cylinderGeometry args={[1.56, 1.56, 0.045, 72]} />
        </mesh>
      </group>
    </group>
  );
};
