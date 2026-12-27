import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ControlInputs, ShipState, SimMode, TelemetrySnapshot } from '../types';
import { VoronoiIceEngine } from '../sim/voronoiIceEngine';
import { IcebreakerShip } from './IcebreakerShip';
import { PolarEnvironment } from './PolarEnvironment';
import { PackIceRenderer } from './PackIceRenderer';
import { clamp, damp, sampleOceanHeight } from '../utils/math';
import { iceAudio } from '../audio/iceAudio';

interface ArcticSceneProps {
  mode: SimMode;
  surgeTriggerCount: number;
  controlsRef: React.MutableRefObject<ControlInputs>;
  throttleCmdRef: React.MutableRefObject<number | null>;
  onTelemetry: (snap: TelemetrySnapshot) => void;
}

interface CameraPreset {
  azimuth: number; // angle around ship relative to ship heading (0 = ahead of bow looking back)
  elevation: number; // radians above horizon
  distance: number;
  lookLocalX: number;
  lookLocalY: number;
  lookLocalZ: number;
}

const CAMERA_PRESETS: Record<SimMode, CameraPreset> = {
  // Mode 1: Low dramatic bow-quarter cam right above the ice shelf watching red bow split thick slabs
  1: {
    azimuth: -0.62,
    elevation: 0.085,
    distance: 26.5,
    lookLocalX: 0.0,
    lookLocalY: 3.1,
    lookLocalZ: 12.2,
  },
  // Mode 2: Dynamic quarter ramming-surge view framing dense multi-meter pressure ridge, bow pitch & wake
  2: {
    azimuth: 0.88,
    elevation: 0.21,
    distance: 34.5,
    lookLocalX: 0.0,
    lookLocalY: 3.8,
    lookLocalZ: 10.5,
  },
  // Mode 3: Wide polar night quarter view framing overhead Aurora curtains, lit ship, wake & sweeping bow searchlights
  3: {
    azimuth: -2.18,
    elevation: 0.11,
    distance: 43.0,
    lookLocalX: 0.0,
    lookLocalY: 9.2,
    lookLocalZ: 18.5,
  },
};

export const ArcticScene: React.FC<ArcticSceneProps> = ({
  mode,
  surgeTriggerCount,
  controlsRef,
  throttleCmdRef,
  onTelemetry,
}) => {
  const { camera, gl, scene } = useThree();

  const engine = useMemo(() => new VoronoiIceEngine(), []);

  const shipRef = useRef<ShipState>({
    x: 0,
    z: 0,
    heading: 0,
    speed: 6.8,
    throttle: 0.72,
    rudder: 0,
    heave: 0,
    heaveVel: 0,
    pitch: 0.015,
    pitchVel: 0,
    roll: 0,
    rollVel: 0,
    surgeTimer: 0,
    searchlightPhase: 0,
  });

  // Camera rig state with full mouse drag orbit + scroll zoom support in every mode
  const orbitRef = useRef({
    curAzimuth: CAMERA_PRESETS[1].azimuth,
    curElevation: CAMERA_PRESETS[1].elevation,
    curDistance: CAMERA_PRESETS[1].distance,
    curLookLocal: new THREE.Vector3(
      CAMERA_PRESETS[1].lookLocalX,
      CAMERA_PRESETS[1].lookLocalY,
      CAMERA_PRESETS[1].lookLocalZ
    ),
    userAzOffset: 0,
    userElOffset: 0,
    userDistMult: 1.0,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  const telemetryTimerRef = useRef(0);
  const lastModeRef = useRef<SimMode>(mode);
  const lastSurgeCountRef = useRef(surgeTriggerCount);

  // Attach pointer orbit & wheel zoom listeners to the WebGL canvas
  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      iceAudio.unlock();
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      dom.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;

      orbitRef.current.userAzOffset -= dx * 0.0062;
      orbitRef.current.userElOffset = clamp(
        orbitRef.current.userElOffset + dy * 0.0048,
        -0.35,
        1.05
      );
    };

    const onPointerUp = () => {
      orbitRef.current.dragging = false;
      dom.style.cursor = 'grab';
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      iceAudio.unlock();
      const factor = Math.exp(e.deltaY * 0.0011);
      orbitRef.current.userDistMult = clamp(orbitRef.current.userDistMult * factor, 0.42, 2.55);
    };

    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
    };
  }, [gl]);

  // Reset user orbit offset smoothly when switching modes 1 / 2 / 3
  useEffect(() => {
    if (mode !== lastModeRef.current) {
      lastModeRef.current = mode;
      orbitRef.current.userAzOffset = 0;
      orbitRef.current.userElOffset = 0;
      orbitRef.current.userDistMult = 1.0;

      if (mode === 1 && shipRef.current.throttle > 0.95) {
        shipRef.current.throttle = 0.74;
        shipRef.current.surgeTimer = 0;
      } else if (mode === 3 && shipRef.current.throttle > 0.95) {
        shipRef.current.throttle = 0.68;
        shipRef.current.surgeTimer = 0;
      }
    }
  }, [mode]);

  // Trigger Full Reactor Ramming Surge + Thick Multi-Meter Pressure Ridge whenever surgeTriggerCount increments!
  useEffect(() => {
    if (surgeTriggerCount !== lastSurgeCountRef.current) {
      lastSurgeCountRef.current = surgeTriggerCount;
      const ship = shipRef.current;
      ship.surgeTimer = 14.0;
      ship.throttle = 1.18;
      ship.speed = Math.max(ship.speed, 9.6);
      ship.pitchVel += 0.08;
      engine.spawnPressureRidgeAhead(ship);
      iceAudio.triggerIceCrunch(1.15, 0);
    }
  }, [surgeTriggerCount, engine]);

  const fogColor = useMemo(() => new THREE.Color('#3b4c63'), []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    const ship = shipRef.current;
    const ctrl = controlsRef.current;

    // Update scene exponential fog tint smoothly
    const targetFogHex = mode === 3 ? '#05101e' : mode === 2 ? '#58697c' : '#5b5662';
    fogColor.lerp(new THREE.Color(targetFogHex), clamp(dt * 2.4, 0, 1));
    if (!scene.fog) {
      scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.0028);
    } else if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(fogColor);
      scene.fog.density = damp(scene.fog.density, mode === 3 ? 0.0022 : 0.0028, 2.0, dt);
    }

    // 1. Throttle & Rudder Controls
    if (throttleCmdRef.current !== null) {
      ship.throttle = throttleCmdRef.current;
      throttleCmdRef.current = null;
    }

    if (ship.surgeTimer > 0) {
      ship.surgeTimer = Math.max(0, ship.surgeTimer - dt);
    }
    const isSurge = mode === 2 || ship.surgeTimer > 0;
    const maxThrottle = isSurge ? 1.20 : 1.00;

    if (ctrl.forward) {
      ship.throttle = clamp(ship.throttle + dt * 0.55, -0.35, maxThrottle);
    } else if (ctrl.backward) {
      ship.throttle = clamp(ship.throttle - dt * 0.60, -0.35, maxThrottle);
      if (ship.throttle < 0.85) ship.surgeTimer = 0;
    } else if (isSurge && ship.throttle < 1.15) {
      ship.throttle = damp(ship.throttle, 1.18, 2.5, dt);
    }

    // Rudder input: Left (A / ArrowLeft) -> Port (+heading in Y-up +Z forward), Right (D / ArrowRight) -> Starboard (-heading)
    const targetRudder = (ctrl.left ? -1 : 0) + (ctrl.right ? 1 : 0);
    ship.rudder = damp(ship.rudder, targetRudder, 4.8, dt);

    // 2. Heavy Nuclear Icebreaker Propulsion & Hydrodynamic Turning
    const maxSpeedMs = isSurge ? 13.2 : 9.4;
    const targetSpeed = ship.throttle * maxSpeedMs;
    ship.speed = damp(ship.speed, targetSpeed, isSurge ? 1.85 : 1.15, dt);

    // Turning rate proportional to water flow over twin rudders (left rudder < 0 => +heading port turn)
    const turnAuthority = clamp(Math.abs(ship.speed) / 5.5, 0.22, 1.15) * (ship.speed >= -0.1 ? 1 : -1);
    const yawRate = -ship.rudder * 0.34 * turnAuthority;
    ship.heading += yawRate * dt;

    const sinH = Math.sin(ship.heading);
    const cosH = Math.cos(ship.heading);
    ship.x += sinH * ship.speed * dt;
    ship.z += cosH * ship.speed * dt;

    // 3. Hull Heave, Pitch & Roll Spring-Damper Dynamics (coupled with ice impacts from VoronoiIceEngine!)
    const oceanY = sampleOceanHeight(ship.x, ship.z, t);
    const bowWaveY = sampleOceanHeight(ship.x + sinH * 16, ship.z + cosH * 16, t);
    const sternWaveY = sampleOceanHeight(ship.x - sinH * 16, ship.z - cosH * 16, t);
    const naturalWavePitch = (bowWaveY - sternWaveY) / 32;

    // Steady upward trim when riding onto thick pack ice / ramming surge
    const iceRideTrim = clamp(ship.speed * 0.0025 + (isSurge ? 0.022 : 0.006), 0, 0.06);

    ship.heaveVel += ((oceanY - ship.heave) * 9.5 - ship.heaveVel * 2.8) * dt;
    ship.heave += ship.heaveVel * dt;

    ship.pitchVel += ((naturalWavePitch + iceRideTrim - ship.pitch) * 8.4 - ship.pitchVel * 2.35) * dt;
    ship.pitch = clamp(ship.pitch + ship.pitchVel * dt, -0.09, 0.17);

    // Rudder heel + ocean roll + ice-impact roll
    const turnHeel = ship.rudder * clamp(ship.speed / 10, 0, 1) * 0.045;
    const waveRoll = Math.sin(t * 0.95 + ship.x * 0.04) * 0.014;
    ship.rollVel += ((turnHeel + waveRoll - ship.roll) * 7.2 - ship.rollVel * 2.1) * dt;
    ship.roll = clamp(ship.roll + ship.rollVel * dt, -0.16, 0.16);

    // 4. Step Real-Time Polygonal Voronoi Ice Fracture, 6-DOF Floe Buoyancy & Wake Field!
    engine.step(dt, t, ship, isSurge);

    // 5. Update Continuous Procedural WebAudio
    iceAudio.updateContinuous(ship.speed, ship.throttle, isSurge);

    // 6. Update Ship-Relative Orbit Camera Rig
    const preset = CAMERA_PRESETS[mode];
    const orb = orbitRef.current;

    const goalAz = preset.azimuth + orb.userAzOffset;
    const goalEl = clamp(preset.elevation + orb.userElOffset, 0.042, 1.28);
    const goalDist = clamp(preset.distance * orb.userDistMult, 12.5, 115.0);

    orb.curAzimuth = damp(orb.curAzimuth, goalAz, 4.2, dt);
    orb.curElevation = damp(orb.curElevation, goalEl, 4.2, dt);
    orb.curDistance = damp(orb.curDistance, goalDist, 5.0, dt);

    orb.curLookLocal.x = damp(orb.curLookLocal.x, preset.lookLocalX, 4.0, dt);
    orb.curLookLocal.y = damp(orb.curLookLocal.y, preset.lookLocalY, 4.0, dt);
    orb.curLookLocal.z = damp(orb.curLookLocal.z, preset.lookLocalZ, 4.0, dt);

    const worldAz = ship.heading + orb.curAzimuth;
    const horizDist = Math.cos(orb.curElevation) * orb.curDistance;
    const camHeight = Math.max(1.45, Math.sin(orb.curElevation) * orb.curDistance + 0.65);

    // Subtle visceral camera tremor during heavy pressure-ridge ramming impacts
    const shakeMag =
      (isSurge && engine.ridgeContactActive ? 0.14 : 0) +
      clamp(Math.abs(ship.pitchVel) * 0.35, 0, 0.12);
    const shakeX = Math.sin(t * 37.0) * shakeMag;
    const shakeY = Math.cos(t * 43.0) * shakeMag * 0.7;

    const rightX = cosH;
    const rightZ = -sinH;
    const lookWorldX = ship.x + sinH * orb.curLookLocal.z + rightX * orb.curLookLocal.x;
    const lookWorldY = ship.heave * 0.45 + orb.curLookLocal.y;
    const lookWorldZ = ship.z + cosH * orb.curLookLocal.z + rightZ * orb.curLookLocal.x;

    camera.position.set(
      lookWorldX + Math.sin(worldAz) * horizDist + shakeX,
      camHeight + shakeY,
      lookWorldZ + Math.cos(worldAz) * horizDist
    );
    camera.lookAt(lookWorldX, lookWorldY, lookWorldZ);

    // 7. Throttled HUD Telemetry Snapshot (~12 Hz)
    telemetryTimerRef.current += dt;
    if (telemetryTimerRef.current >= 0.08) {
      telemetryTimerRef.current = 0;
      const hdgNorm = (((-ship.heading * 180) / Math.PI) % 360 + 360) % 360;
      onTelemetry({
        mode,
        speedKnots: ship.speed * 1.94384,
        headingDeg: Math.round(hdgNorm),
        throttlePct: Math.round(ship.throttle * 100),
        reactorPct: Math.round(clamp(Math.abs(ship.throttle) * 95 + (isSurge ? 18 : 6), 8, 122)),
        rudderDeg: Math.round(ship.rudder * 35),
        pitchDeg: Number(((ship.pitch * 180) / Math.PI).toFixed(1)),
        rollDeg: Number(((ship.roll * 180) / Math.PI).toFixed(1)),
        iceThicknessM: Number(engine.currentBowIceThickness.toFixed(2)),
        platesFractured: engine.platesFractured,
        ridgeActive: engine.ridgeContactActive || ship.surgeTimer > 10,
        audioEnabled: iceAudio.isEnabled(),
        audioUnlocked: iceAudio.isUnlocked(),
      });
    }
  });

  return (
    <>
      <PolarEnvironment shipRef={shipRef} engine={engine} mode={mode} />
      <PackIceRenderer shipRef={shipRef} engine={engine} mode={mode} />
      <IcebreakerShip shipRef={shipRef} mode={mode} />
    </>
  );
};
