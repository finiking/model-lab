import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import {
  ApertureStop,
  CameraMechanicalRef,
  CameraViewPreset,
  ShellMode,
} from '../types';

type OrbitControlsImpl = React.ComponentRef<typeof OrbitControls>;
import { createOpticalStudioEnvMap } from '../procedural/studioEnv';
import { SummiluxLens } from './SummiluxLens';
import { ClockworkInternals } from './ClockworkInternals';
import { TransparentBodyAndControls } from './TransparentBodyAndControls';
import { soundEngine } from '../audio/soundEngine';

// G1 (22T) -> G3 (14T): advancing G1 by (14/22)*2π rotates 8-tooth sprocket G3 by exact 2π = 1 full 35mm frame!
export const DRIVE_RAD_PER_FRAME = (14 / 22) * Math.PI * 2;
const TOOTH_PITCH_RAD = (Math.PI * 2) / 22;

const VIEW_PRESET_TARGETS: Record<
  CameraViewPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: { pos: [1.95, 1.08, 2.75], target: [0.02, 0.04, 0.05] },
  lens: { pos: [-0.42, 0.16, 2.08], target: [0.04, -0.1, 0.56] },
  gears: { pos: [0.62, 2.35, 1.38], target: [0.28, 0.52, -0.02] },
  back: { pos: [-0.28, 0.25, -2.75], target: [0.02, 0.02, -0.15] },
  side: { pos: [2.75, 0.65, 1.15], target: [0.35, 0.12, 0.05] },
};

interface SceneInnerProps {
  mechRef: React.MutableRefObject<CameraMechanicalRef>;
  selectedAperture: ApertureStop;
  shutterSpeedIndex: number;
  shellMode: ShellMode;
  previewIris: boolean;
  frameCount: number;
  activePreset: CameraViewPreset | null;
  onClearPreset: () => void;
  onCockedStateChange: (cocked: boolean, progressPct: number) => void;
  onShutterFlashUI: (intensity: number) => void;
  onManualLeverDelta: (deltaPull: number) => void;
  onManualLeverEnd: () => void;
  onTriggerAutoWind: () => void;
  onPressShutter: () => void;
  onCycleAperture: () => void;
  onCycleShutterSpeed: () => void;
}

const StudioEnvironmentLoader: React.FC = () => {
  const { gl, scene } = useThree();
  useEffect(() => {
    const envTex = createOpticalStudioEnvMap(gl);
    scene.environment = envTex;
    return () => {
      scene.environment = null;
      envTex.dispose();
    };
  }, [gl, scene]);
  return null;
};

const ShadowPedestal: React.FC = () => {
  const shadowTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }, []);

  return (
    <mesh position={[0, -1.04, 0.08]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.85, 0.92, 1]}>
      <planeGeometry args={[2.4, 2.4]} />
      <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
    </mesh>
  );
};

const SceneController: React.FC<SceneInnerProps> = ({
  mechRef,
  selectedAperture,
  shutterSpeedIndex,
  shellMode,
  previewIris,
  frameCount,
  activePreset,
  onClearPreset,
  onCockedStateChange,
  onShutterFlashUI,
  onManualLeverDelta,
  onManualLeverEnd,
  onTriggerAutoWind,
  onPressShutter,
  onCycleAperture,
  onCycleShutterSpeed,
}) => {
  const orbitRef = useRef<OrbitControlsImpl | null>(null);
  const cameraAssemblyRef = useRef<THREE.Group | null>(null);
  const presetAnimRef = useRef<{ active: boolean; t: number }>({ active: false, t: 0 });
  const lastReportedPctRef = useRef<number>(-1);
  const lastReportedCockedRef = useRef<boolean>(false);

  const desiredPosVec = useMemo(() => new THREE.Vector3(), []);
  const desiredTargetVec = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (activePreset) {
      presetAnimRef.current = { active: true, t: 0 };
    }
  }, [activePreset]);

  const setOrbitEnabled = (enabled: boolean) => {
    if (orbitRef.current) {
      orbitRef.current.enabled = enabled;
    }
  };

  useFrame(({ camera }, delta) => {
    const m = mechRef.current;
    const dt = Math.min(0.05, delta);

    // 1. Smooth Camera View Preset Glide
    if (activePreset && presetAnimRef.current.active && orbitRef.current) {
      const cfg = VIEW_PRESET_TARGETS[activePreset];
      desiredPosVec.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      desiredTargetVec.set(cfg.target[0], cfg.target[1], cfg.target[2]);

      presetAnimRef.current.t += dt * 2.4;
      const lerpFactor = Math.min(1, dt * 6.5);
      camera.position.lerp(desiredPosVec, lerpFactor);
      orbitRef.current.target.lerp(desiredTargetVec, lerpFactor);
      orbitRef.current.update();

      if (
        camera.position.distanceTo(desiredPosVec) < 0.035 ||
        presetAnimRef.current.t > 1.15
      ) {
        presetAnimRef.current.active = false;
        onClearPreset();
      }
    }

    // 2. Automatic Smooth Wind Lever Stroke (triggered by tap or HUD button)
    if (m.autoWinding && m.shutterPhase === 'idle') {
      const windStep = dt * 1.95;
      const nextPull = Math.min(1, m.leverPull + windStep);
      const pullGain = Math.max(0, nextPull - m.leverPull);
      m.leverPull = nextPull;

      if (!m.isCocked && pullGain > 0) {
        const prevCock = m.cockProgress;
        const nextCock = Math.min(1, prevCock + pullGain * 1.04);
        const deltaCock = nextCock - prevCock;
        m.cockProgress = nextCock;
        m.driveGearAngle += deltaCock * DRIVE_RAD_PER_FRAME;
        m.filmAdvanceFrames += deltaCock;
        m.curtain1Pos = nextCock;
        m.curtain2Pos = nextCock;

        const toothIdx = Math.floor(m.driveGearAngle / TOOTH_PITCH_RAD);
        if (toothIdx > m.lastRatchetTooth) {
          m.lastRatchetTooth = toothIdx;
          soundEngine.playRatchetTick(0.92, nextCock);
        }

        if (nextCock >= 0.999 && !m.isCocked) {
          m.cockProgress = 1;
          m.curtain1Pos = 1;
          m.curtain2Pos = 1;
          m.isCocked = true;
          soundEngine.playCockedLatch();
        }
      }

      if (m.leverPull >= 0.999) {
        m.autoWinding = false;
        soundEngine.playLeverReturnZip();
      }
    } else if (!m.isDraggingLever && m.leverPull > 0.001) {
      // 3. Spring-loaded Wind Lever Return (one-way ratchet holds cockProgress & gears!)
      m.leverPull = Math.max(0, m.leverPull - dt * 4.8);
      if (m.leverPull <= 0.02 && m.queuedFireAfterWind) {
        m.leverPull = 0;
        m.queuedFireAfterWind = false;
        onPressShutter();
      }
    }

    // 4. Shutter Plunger Spring Return
    if (m.shutterButtonPress > 0.001) {
      m.shutterButtonPress = Math.max(0, m.shutterButtonPress - dt * 6.5);
    }

    // 5. Dual Focal-Plane Shutter Curtain Release Kinematics
    if (m.shutterPhase === 'firing') {
      m.shutterTimer += dt;
      const curtainTravelTime = 0.036; // Crisp visible cloth whip across 24x36mm gate
      const t1 = Math.min(1, m.shutterTimer / curtainTravelTime);
      // First curtain whips from right (1) to left (0)
      m.curtain1Pos = 1 - t1;

      // Second curtain follows after visualExposureDuration
      const t2Raw = (m.shutterTimer - m.visualExposureDuration) / curtainTravelTime;
      if (t2Raw <= 0) {
        m.curtain2Pos = 1;
      } else if (t2Raw < 1) {
        m.curtain2Pos = 1 - t2Raw;
      } else {
        m.curtain2Pos = 0;
        m.curtain1Pos = 0;
        m.cockProgress = 0;
        m.isCocked = false;
        m.shutterPhase = 'idle';
      }
    }

    // 6. Viewfinder Flash Decay + Micro Mechanical Recoil Shudder on Camera Body
    if (m.flashIntensity > 0.002) {
      m.flashIntensity = Math.max(0, m.flashIntensity * Math.pow(0.018, dt));
      onShutterFlashUI(m.flashIntensity);
    } else if (m.flashIntensity !== 0) {
      m.flashIntensity = 0;
      onShutterFlashUI(0);
    }

    if (cameraAssemblyRef.current) {
      const shudder =
        m.shutterPhase === 'firing' && m.shutterTimer < 0.06
          ? Math.sin(m.shutterTimer * 260) * 0.0045
          : 0;
      cameraAssemblyRef.current.position.y = shudder;
    }

    // 7. Sync HUD state without spamming React updates
    const pct = Math.round(m.cockProgress * 100);
    if (pct !== lastReportedPctRef.current || m.isCocked !== lastReportedCockedRef.current) {
      lastReportedPctRef.current = pct;
      lastReportedCockedRef.current = m.isCocked;
      onCockedStateChange(m.isCocked, pct);
    }
  });

  return (
    <>
      <StudioEnvironmentLoader />

      {/* Optical Studio Direct Key, Warm Brass Rim, and Cool Backlights */}
      <ambientLight intensity={0.35} />
      <directionalLight position={[-3.5, 4.8, 4.2]} intensity={2.1} color="#f5f8ff" />
      <directionalLight position={[4.2, 3.2, 2.8]} intensity={1.65} color="#ffdba0" />
      <directionalLight position={[0.5, 2.8, -4.5]} intensity={1.35} color="#b8e4ff" />
      <pointLight position={[0.9, 1.3, 0.8]} intensity={0.85} distance={4.5} color="#ffdfa8" />

      <group ref={cameraAssemblyRef}>
        <ClockworkInternals mechRef={mechRef} />
        <SummiluxLens
          mechRef={mechRef}
          selectedAperture={selectedAperture}
          previewIris={previewIris}
          onCycleAperture={onCycleAperture}
        />
        <TransparentBodyAndControls
          mechRef={mechRef}
          shellMode={shellMode}
          shutterSpeedIndex={shutterSpeedIndex}
          frameCount={frameCount}
          onManualLeverDelta={onManualLeverDelta}
          onManualLeverEnd={onManualLeverEnd}
          onTriggerAutoWind={onTriggerAutoWind}
          onPressShutter={onPressShutter}
          onCycleShutterSpeed={onCycleShutterSpeed}
          onSetOrbitEnabled={setOrbitEnabled}
        />
      </group>

      <ShadowPedestal />

      <OrbitControls
        ref={orbitRef}
        makeDefault
        enableDamping
        dampingFactor={0.065}
        rotateSpeed={0.82}
        zoomSpeed={0.9}
        minDistance={1.32}
        maxDistance={7.2}
        target={[0.02, 0.04, 0.05]}
      />
    </>
  );
};

export interface RangefinderSceneProps extends Omit<SceneInnerProps, 'onShutterFlashUI'> {
  onShutterFlashUI: (intensity: number) => void;
}

export const RangefinderScene: React.FC<RangefinderSceneProps> = (props) => {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [1.95, 1.08, 2.75], fov: 36, near: 0.08, far: 45 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.18,
        powerPreference: 'high-performance',
      }}
      onPointerDown={() => soundEngine.unlock()}
    >
      <SceneController {...props} />
    </Canvas>
  );
};
