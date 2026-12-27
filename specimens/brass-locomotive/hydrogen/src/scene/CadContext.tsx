import React, { createContext, useContext } from 'react';
import * as THREE from 'three';
import type { LiveTelemetry, PresetId } from '../types/cad';
import type { LocomotiveKinematics } from '../cad/kinematics';

export interface CadRuntimeRef {
  theta: number;
  speedScale: number;
  explodeTarget: number;
  explodeCurrent: number;
  whistleTimer: number;
  chuffCount: number;
  lastChuffIndex: number;
  kinematics: LocomotiveKinematics;
  partWorldPositions: Map<string, THREE.Vector3>;
  telemetry: LiveTelemetry;
  cameraOverride: {
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
    immediate: boolean;
  };
}

export interface CadContextValue {
  preset: PresetId;
  isolatedId: string | null;
  hoveredId: string | null;
  explodeUi: number;
  onSelectPart: (id: string | null) => void;
  onHoverPart: (id: string | null) => void;
  runtimeRef: React.MutableRefObject<CadRuntimeRef>;
}

export const CadContext = createContext<CadContextValue | null>(null);

export function useCad(): CadContextValue {
  const ctx = useContext(CadContext);
  if (!ctx) throw new Error('useCad must be used inside CadContext.Provider');
  return ctx;
}
