import React, { useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { createSharedImpastoUniforms } from '../shaders/impastoShaders';
import { ImpastoRuntimeStore } from '../types';
import { PaintedWorld } from './PaintedWorld';
import { ExplorerCharacter } from './ExplorerCharacter';

interface ImpastoSceneProps {
  store: ImpastoRuntimeStore;
  onStrokesReady: (total: number) => void;
}

export const ImpastoScene: React.FC<ImpastoSceneProps> = ({ store, onStrokesReady }) => {
  const sharedUniforms = useMemo(() => createSharedImpastoUniforms(), []);

  useEffect(() => {
    const preventContext = (e: MouseEvent) => {
      e.preventDefault();
    };
    window.addEventListener('contextmenu', preventContext);
    return () => window.removeEventListener('contextmenu', preventContext);
  }, []);

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: 50, near: 0.25, far: 420, position: [-18, 9, 16] }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.06,
      }}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <color attach="background" args={['#091124']} />
      <PaintedWorld
        store={store}
        sharedUniforms={sharedUniforms}
        onStrokesReady={onStrokesReady}
      />
      <ExplorerCharacter store={store} sharedUniforms={sharedUniforms} />
    </Canvas>
  );
};
