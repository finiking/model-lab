import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { ControlInputs, SimMode, TelemetrySnapshot } from './types';
import { ArcticScene } from './components/ArcticScene';
import { BridgeHud } from './components/BridgeHud';
import { iceAudio } from './audio/iceAudio';

export const App: React.FC = () => {
  const [mode, setMode] = useState<SimMode>(1);
  const [surgeTriggerCount, setSurgeTriggerCount] = useState<number>(0);

  const controlsRef = useRef<ControlInputs>({
    forward: false,
    backward: false,
    left: false,
    right: false,
  });

  const throttleCmdRef = useRef<number | null>(null);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    mode: 1,
    speedKnots: 13.2,
    headingDeg: 0,
    throttlePct: 72,
    reactorPct: 74,
    rudderDeg: 0,
    pitchDeg: 0.9,
    rollDeg: 0.0,
    iceThicknessM: 1.25,
    platesFractured: 0,
    ridgeActive: false,
    audioEnabled: true,
    audioUnlocked: false,
  });

  const selectMode = useCallback((next: SimMode) => {
    iceAudio.unlock();
    setMode(next);
  }, []);

  const triggerRammingSurge = useCallback(() => {
    iceAudio.unlock();
    setMode(2);
    setSurgeTriggerCount((c) => c + 1);
  }, []);

  const handleToggleAudio = useCallback(() => {
    const enabled = iceAudio.toggle();
    setTelemetry((prev) => ({ ...prev, audioEnabled: enabled, audioUnlocked: iceAudio.isUnlocked() }));
  }, []);

  const handleSetThrottle = useCallback((val: number) => {
    iceAudio.unlock();
    throttleCmdRef.current = val;
  }, []);

  // Bind keyboard shortcuts on `window`: 1, 2, 3, Space, WASD, ArrowLeft/Right/Up/Down, M
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      iceAudio.unlock();

      const code = e.code;
      const key = e.key;

      if (code === 'Digit1' || key === '1') {
        e.preventDefault();
        setMode(1);
        return;
      }
      if (code === 'Digit2' || key === '2' || code === 'Space' || key === ' ') {
        e.preventDefault();
        if (!e.repeat) {
          setMode(2);
          setSurgeTriggerCount((c) => c + 1);
        }
        return;
      }
      if (code === 'Digit3' || key === '3') {
        e.preventDefault();
        setMode(3);
        return;
      }

      if (code === 'KeyW' || code === 'ArrowUp') {
        e.preventDefault();
        controlsRef.current.forward = true;
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        e.preventDefault();
        controlsRef.current.backward = true;
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        e.preventDefault();
        controlsRef.current.left = true;
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        e.preventDefault();
        controlsRef.current.right = true;
      } else if ((code === 'KeyM' || key === 'm' || key === 'M') && !e.repeat) {
        const enabled = iceAudio.toggle();
        setTelemetry((prev) => ({ ...prev, audioEnabled: enabled }));
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') {
        controlsRef.current.forward = false;
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        controlsRef.current.backward = false;
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        controlsRef.current.left = false;
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        controlsRef.current.right = false;
      }
    };

    const onBlur = () => {
      controlsRef.current.forward = false;
      controlsRef.current.backward = false;
      controlsRef.current.left = false;
      controlsRef.current.right = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  return (
    <div className="app-shell">
      <div className="canvas-layer">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ fov: 46, near: 0.4, far: 1200, position: [-15, 3.2, 34] }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
        >
          <ArcticScene
            mode={mode}
            surgeTriggerCount={surgeTriggerCount}
            controlsRef={controlsRef}
            throttleCmdRef={throttleCmdRef}
            onTelemetry={setTelemetry}
          />
        </Canvas>
      </div>

      <BridgeHud
        telemetry={telemetry}
        mode={mode}
        onSelectMode={selectMode}
        onTriggerSurge={triggerRammingSurge}
        onToggleAudio={handleToggleAudio}
        onSetThrottle={handleSetThrottle}
        controlsRef={controlsRef}
      />
    </div>
  );
};

export default App;
