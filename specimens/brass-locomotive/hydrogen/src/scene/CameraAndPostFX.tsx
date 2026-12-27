import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Bloom, DepthOfField, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import type { ComponentRef } from 'react';
import * as THREE from 'three';
import { SUB_ASSEMBLY_MAP } from '../cad/subAssemblies';
import { useCad } from './CadContext';
import type { PresetId } from '../types/cad';

interface CameraPresetPose {
  pos: [number, number, number];
  target: [number, number, number];
}

const PRESET_POSES: Record<PresetId, CameraPresetPose> = {
  studio: { pos: [10.4, 4.9, 11.4], target: [0.85, 2.05, 0.0] },
  macro: { pos: [3.25, 1.38, 4.75], target: [1.85, 1.08, 0.92] },
  viaduct: { pos: [12.6, 3.05, 7.2], target: [1.6, 2.35, 0.0] },
  xray: { pos: [8.8, 3.85, 9.2], target: [1.15, 2.52, 0.0] },
};

export const CameraAndPostFX: React.FC = () => {
  const { preset, isolatedId, runtimeRef } = useCad();
  const { camera } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const dofRef = useRef<any>(null);

  const userDraggingRef = useRef(false);
  const desiredPos = useMemo(() => new THREE.Vector3(...PRESET_POSES.studio.pos), []);
  const desiredTarget = useMemo(() => new THREE.Vector3(...PRESET_POSES.studio.target), []);
  const macroOrbitAngle = useRef(0.55);
  const needsPresetSnap = useRef(true);
  const prevPreset = useRef<PresetId>(preset);
  const prevIsolated = useRef<string | null>(isolatedId);

  useEffect(() => {
    if (prevPreset.current !== preset) {
      prevPreset.current = preset;
      needsPresetSnap.current = true;
    }
  }, [preset]);

  useEffect(() => {
    if (prevIsolated.current !== isolatedId) {
      prevIsolated.current = isolatedId;
      needsPresetSnap.current = true;
      macroOrbitAngle.current = 0.58;
    }
  }, [isolatedId]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const controls = controlsRef.current;
    const rt = runtimeRef.current;

    if (!controls) return;

    // 1. Director camera override (takes full precedence during video showcase)
    if (rt.cameraOverride.active) {
      if (rt.cameraOverride.immediate) {
        camera.position.copy(rt.cameraOverride.pos);
        controls.target.copy(rt.cameraOverride.target);
        rt.cameraOverride.immediate = false;
      } else {
        const k = 1 - Math.exp(-dt * 5.2);
        camera.position.lerp(rt.cameraOverride.pos, k);
        controls.target.lerp(rt.cameraOverride.target, k);
      }
      controls.update();
    } else if (isolatedId) {
      // 2. Click-to-isolate Macro Depth-of-Field Orbit
      const partPos = rt.partWorldPositions.get(isolatedId);
      const meta = SUB_ASSEMBLY_MAP.get(isolatedId);
      const fallback = meta ? meta.centroid : [1, 2, 0];
      desiredTarget.set(
        partPos ? partPos.x : fallback[0],
        partPos ? partPos.y : fallback[1],
        partPos ? partPos.z : fallback[2]
      );

      if (!userDraggingRef.current && needsPresetSnap.current) {
        macroOrbitAngle.current += dt * 0.28;
        const radius = meta?.category === 'boiler' || meta?.category === 'chassis' ? 4.4 : 3.4;
        desiredPos.set(
          desiredTarget.x + Math.cos(macroOrbitAngle.current) * radius,
          desiredTarget.y + 1.05,
          desiredTarget.z + Math.sin(macroOrbitAngle.current) * radius
        );
        const k = 1 - Math.exp(-dt * 5.5);
        camera.position.lerp(desiredPos, k);
        controls.target.lerp(desiredTarget, k);
      } else {
        const k = 1 - Math.exp(-dt * 7.5);
        controls.target.lerp(desiredTarget, k);
      }
      controls.update();
    } else if (!userDraggingRef.current && needsPresetSnap.current) {
      // 3. Preset camera pose (pull back cleanly as explode grows so full diagram fits)
      const base = PRESET_POSES[preset];
      const explodePull = preset === 'studio' ? 1 + rt.explodeCurrent * 0.28 : 1 + rt.explodeCurrent * 0.14;
      desiredTarget.set(base.target[0], base.target[1] + rt.explodeCurrent * 0.28, base.target[2]);
      desiredPos.set(
        desiredTarget.x + (base.pos[0] - base.target[0]) * explodePull,
        desiredTarget.y + (base.pos[1] - base.target[1]) * explodePull,
        desiredTarget.z + (base.pos[2] - base.target[2]) * explodePull
      );
      const k = 1 - Math.exp(-dt * 4.5);
      camera.position.lerp(desiredPos, k);
      controls.target.lerp(desiredTarget, k);
      controls.update();
    } else {
      controls.update();
    }

    // 4. Update DepthOfField live parameters cleanly without remounting EffectComposer
    if (dofRef.current) {
      const dist = camera.position.distanceTo(controls.target);
      const activeDof = isolatedId !== null || preset === 'macro';
      const targetBokeh = isolatedId !== null ? 3.8 : preset === 'macro' ? 2.2 : 0.0;
      dofRef.current.bokehScale = THREE.MathUtils.lerp(
        dofRef.current.bokehScale ?? 0,
        targetBokeh,
        1 - Math.exp(-dt * 6.0)
      );
      if (activeDof && dofRef.current.cocMaterial) {
        dofRef.current.cocMaterial.focusDistance = dist;
        dofRef.current.cocMaterial.focusRange = isolatedId ? 2.8 : 3.6;
      }
    }
  });

  return (
    <>
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.07}
        minDistance={1.6}
        maxDistance={32}
        maxPolarAngle={Math.PI * 0.495}
        onStart={() => {
          userDraggingRef.current = true;
          needsPresetSnap.current = false;
        }}
        onEnd={() => {
          userDraggingRef.current = false;
        }}
      />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1.04} luminanceSmoothing={0.28} intensity={0.44} />
        <DepthOfField
          ref={dofRef}
          focusDistance={8.0}
          focusRange={3.5}
          bokehScale={0}
        />
        <Vignette eskil={false} offset={0.24} darkness={0.34} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </>
  );
};
