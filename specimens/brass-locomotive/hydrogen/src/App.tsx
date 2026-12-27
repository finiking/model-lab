import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LOCO_DIMS, solveLocomotiveKinematics } from './cad/kinematics';
import { SUB_ASSEMBLIES } from './cad/subAssemblies';
import { audioEngine } from './audio/audioEngine';
import { CadContext, type CadRuntimeRef } from './scene/CadContext';
import { TrackAndEnvironment } from './scene/TrackAndEnvironment';
import { LocomotiveChassisAndWheels } from './scene/LocomotiveChassisAndWheels';
import { LocomotiveRunningGear } from './scene/LocomotiveRunningGear';
import { LocomotiveBoilerAndCab } from './scene/LocomotiveBoilerAndCab';
import { SteamAndRainParticles } from './scene/SteamAndRainParticles';
import { CameraAndPostFX } from './scene/CameraAndPostFX';
import {
  CadCalloutOverlay,
  CalloutProjector,
  type CalloutOverlayHandle,
} from './components/CadCalloutOverlay';
import { HudOverlay } from './components/HudOverlay';
import type { LiveTelemetry, PresetId } from './types/cad';

const BASE_OMEGA = 7.8; // rad/s (~74.5 RPM visual smooth rotation without wheel spoke strobe)

const SimulationDriver: React.FC<{
  runtimeRef: React.MutableRefObject<CadRuntimeRef>;
  onSyncHud: (explodePct: number, telemetry: LiveTelemetry) => void;
}> = ({ runtimeRef, onSyncHud }) => {
  const hudSyncAcc = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const rt = runtimeRef.current;

    // Smoothly damp explode progress (faster snappy magnetic return toward 0)
    const isCollapsing = rt.explodeTarget < rt.explodeCurrent;
    const dampRate = isCollapsing ? 9.5 : 6.2;
    rt.explodeCurrent = THREE.MathUtils.lerp(
      rt.explodeCurrent,
      rt.explodeTarget,
      1 - Math.exp(-dt * dampRate)
    );
    if (Math.abs(rt.explodeTarget - rt.explodeCurrent) < 0.001) {
      rt.explodeCurrent = rt.explodeTarget;
    }

    // Bullet-time slow-motion ramp during CAD disassembly
    const bulletRamp = THREE.MathUtils.smoothstep(rt.explodeCurrent, 0.06, 0.48);
    const bulletScale = THREE.MathUtils.lerp(1.0, 0.14, bulletRamp);
    const effectiveOmega = BASE_OMEGA * rt.speedScale * bulletScale;

    rt.theta += dt * effectiveOmega;
    rt.kinematics = solveLocomotiveKinematics(rt.theta, 0.68);

    if (rt.whistleTimer > 0) {
      rt.whistleTimer = Math.max(0, rt.whistleTimer - dt);
    }

    // Live telemetry derived from wheel phase & speed
    const rpm = (effectiveOmega * 60) / (Math.PI * 2);
    const speedKmh = effectiveOmega * LOCO_DIMS.driveWheelR * 3.6 * 3.1; // scaled express readout
    const phasePulse = Math.sin(rt.theta * 2) * 0.35;
    rt.telemetry = {
      rpm: Math.max(0, rpm * 1.9), // express twin-stage crank equivalence
      speedKmh: Math.max(0, speedKmh),
      boilerPressureBar: 17.5 + Math.sin(rt.theta * 0.25) * 0.2,
      fireboxTempC: 1180 + phasePulse * 24,
      fireTubeTempC: 620 + phasePulse * 12,
      cutoffPct: 68,
      chuffCount: rt.chuffCount,
      steamChestBar: 15.2 + Math.abs(Math.sin(rt.theta)) * 1.6,
    };

    hudSyncAcc.current += dt;
    if (hudSyncAcc.current >= 0.08) {
      hudSyncAcc.current = 0;
      onSyncHud(rt.explodeCurrent * 100, { ...rt.telemetry });
    }
  });

  return null;
};

export const App: React.FC = () => {
  const [preset, setPreset] = useState<PresetId>('studio');
  const [explodePct, setExplodePct] = useState(0);
  const [speedScale, setSpeedScale] = useState(1.0);
  const [isolatedId, setIsolatedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [telemetry, setTelemetry] = useState<LiveTelemetry>({
    rpm: 142,
    speedKmh: 88,
    boilerPressureBar: 17.5,
    fireboxTempC: 1180,
    fireTubeTempC: 620,
    cutoffPct: 68,
    chuffCount: 0,
    steamChestBar: 15.8,
  });

  const calloutOverlayRef = useRef<CalloutOverlayHandle | null>(null);

  const runtimeRef = useRef<CadRuntimeRef>({
    theta: 0.4,
    speedScale: 1.0,
    explodeTarget: 0,
    explodeCurrent: 0,
    whistleTimer: 0,
    chuffCount: 0,
    lastChuffIndex: 0,
    kinematics: solveLocomotiveKinematics(0.4, 0.68),
    partWorldPositions: new Map<string, THREE.Vector3>(),
    telemetry,
    cameraOverride: {
      active: false,
      pos: new THREE.Vector3(10.4, 4.9, 11.4),
      target: new THREE.Vector3(0.85, 2.05, 0),
      immediate: false,
    },
  });

  const handleSelectPart = useCallback((id: string | null) => {
    audioEngine.unlock();
    setIsolatedId(id);
    audioEngine.triggerMagneticSnap(id !== null);
  }, []);

  const handleExplodeChange = useCallback((pct: number) => {
    audioEngine.unlock();
    const clamped = Math.max(0, Math.min(100, pct));
    runtimeRef.current.explodeTarget = clamped / 100;
    setExplodePct(clamped);
  }, []);

  const handleToggleExplode = useCallback(() => {
    audioEngine.unlock();
    const entering = runtimeRef.current.explodeTarget < 0.5;
    const next = entering ? 100 : 0;
    runtimeRef.current.explodeTarget = next / 100;
    setExplodePct(next);
    audioEngine.triggerMagneticSnap(entering);
  }, []);

  const handleSpeedChange = useCallback((scale: number) => {
    audioEngine.unlock();
    runtimeRef.current.speedScale = scale;
    setSpeedScale(scale);
  }, []);

  const handleWhistle = useCallback((durationMs = 1150) => {
    audioEngine.unlock();
    runtimeRef.current.whistleTimer = durationMs / 1000;
    audioEngine.triggerWhistle(durationMs / 1000);
  }, []);

  const handleToggleMute = useCallback(() => {
    audioEngine.unlock();
    const next = !audioEngine.isMuted();
    audioEngine.setMuted(next);
    setMuted(next);
  }, []);

  const handlePresetChange = useCallback((nextPreset: PresetId) => {
    audioEngine.unlock();
    setPreset(nextPreset);
    setIsolatedId(null);
  }, []);

  const handleSyncHud = useCallback((pct: number, nextTelemetry: LiveTelemetry) => {
    setTelemetry(nextTelemetry);
    // Keep slider readout synced when director drives explode smoothly
    setExplodePct((prev) => (Math.abs(prev - pct) > 0.4 ? pct : prev));
  }, []);

  // Keyboard shortcuts: SPACE (Explode toggle), ESC (Magnetic Snap Release), 1-4 (Presets), W (Whistle)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleExplode();
      } else if (e.code === 'Escape') {
        if (isolatedId !== null) {
          handleSelectPart(null);
        } else if (runtimeRef.current.explodeTarget > 0) {
          handleExplodeChange(0);
          audioEngine.triggerMagneticSnap(false);
        }
      } else if (e.key === '1') {
        handlePresetChange('studio');
      } else if (e.key === '2') {
        handlePresetChange('macro');
      } else if (e.key === '3') {
        handlePresetChange('viaduct');
      } else if (e.key === '4') {
        handlePresetChange('xray');
      } else if (e.key === 'w' || e.key === 'W') {
        handleWhistle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleToggleExplode,
    handleSelectPart,
    handleExplodeChange,
    handlePresetChange,
    handleWhistle,
    isolatedId,
  ]);

  // Expose deterministic Window Director Hook for 60fps showcase capture
  useEffect(() => {
    window.__locomotiveDirector = {
      setPreset: (nextPreset: PresetId) => {
        setPreset(nextPreset);
      },
      setExplode: (value: number, immediate = false) => {
        const clamped = Math.max(0, Math.min(1, value));
        runtimeRef.current.explodeTarget = clamped;
        if (immediate) {
          runtimeRef.current.explodeCurrent = clamped;
        }
        setExplodePct(clamped * 100);
      },
      setSpeedScale: (scale: number) => {
        runtimeRef.current.speedScale = scale;
        setSpeedScale(scale);
      },
      setTheta: (theta: number) => {
        runtimeRef.current.theta = theta;
        runtimeRef.current.kinematics = solveLocomotiveKinematics(theta, 0.68);
      },
      isolatePart: (id: string | null) => {
        setIsolatedId(id);
      },
      triggerWhistle: (durationMs = 1150) => {
        runtimeRef.current.whistleTimer = durationMs / 1000;
      },
      setCameraPose: (pos, target, immediate = false) => {
        const ov = runtimeRef.current.cameraOverride;
        ov.active = true;
        ov.pos.set(pos[0], pos[1], pos[2]);
        ov.target.set(target[0], target[1], target[2]);
        if (immediate) ov.immediate = true;
      },
      clearCameraOverride: () => {
        runtimeRef.current.cameraOverride.active = false;
      },
      getStats: () => ({
        subAssemblyCount: SUB_ASSEMBLIES.length,
        explode: runtimeRef.current.explodeCurrent,
        preset,
        theta: runtimeRef.current.theta,
        isolatedId,
        calloutCount: SUB_ASSEMBLIES.filter((s) => Boolean(s.callout)).length,
      }),
    };
    return () => {
      delete window.__locomotiveDirector;
    };
  }, [preset, isolatedId]);

  const contextValue = useMemo(
    () => ({
      preset,
      isolatedId,
      hoveredId,
      explodeUi: explodePct,
      onSelectPart: handleSelectPart,
      onHoverPart: setHoveredId,
      runtimeRef,
    }),
    [preset, isolatedId, hoveredId, explodePct, handleSelectPart]
  );

  return (
    <div className="app-shell">
      <CadContext.Provider value={contextValue}>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ fov: 40, near: 0.1, far: 160, position: [10.4, 4.9, 11.4] }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onPointerMissed={() => {
            if (isolatedId !== null) handleSelectPart(null);
          }}
        >
          <SimulationDriver runtimeRef={runtimeRef} onSyncHud={handleSyncHud} />
          <TrackAndEnvironment />
          <LocomotiveChassisAndWheels />
          <LocomotiveRunningGear />
          <LocomotiveBoilerAndCab />
          <SteamAndRainParticles />
          <CalloutProjector overlayRef={calloutOverlayRef} />
          <CameraAndPostFX />
        </Canvas>
      </CadContext.Provider>

      <CadCalloutOverlay overlayRef={calloutOverlayRef} />

      <HudOverlay
        preset={preset}
        onPresetChange={handlePresetChange}
        explodePct={explodePct}
        onExplodeChange={handleExplodeChange}
        onToggleExplode={handleToggleExplode}
        speedScale={speedScale}
        onSpeedChange={handleSpeedChange}
        isolatedId={isolatedId}
        onReleaseIsolate={() => handleSelectPart(null)}
        muted={muted}
        onToggleMute={handleToggleMute}
        onWhistle={() => handleWhistle(1150)}
        telemetry={telemetry}
        partCount={SUB_ASSEMBLIES.length}
      />
    </div>
  );
};

export default App;
