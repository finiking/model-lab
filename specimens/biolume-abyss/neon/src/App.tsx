import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CameraPresetId, LightingMode } from './sim/constants';
import { AbyssSceneEngine, EngineHudSnapshot } from './scene/AbyssSceneEngine';
import { AbyssHud } from './ui/AbyssHud';
import { CadCalloutOverlay } from './ui/CadCalloutOverlay';

const INITIAL_SNAPSHOT: EngineHudSnapshot = {
  preset: 1,
  lightingMode: 'sunlit',
  explodeFactor: 0,
  muted: true,
  activeSonars: 0,
  simTime: 0,
  whaleDepthMeters: 82,
  callouts: [],
};

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AbyssSceneEngine | null>(null);
  const [snapshot, setSnapshot] = useState<EngineHudSnapshot>(INITIAL_SNAPSHOT);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: window.innerWidth,
    h: window.innerHeight,
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const engine = new AbyssSceneEngine(host, (snap) => {
      setSnapshot(snap);
    });
    engineRef.current = engine;

    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === '1') engine.setCameraPreset(1);
      else if (e.key === '2') engine.setCameraPreset(2);
      else if (e.key === '3') engine.setCameraPreset(3);
      else if (e.key === '4') engine.setCameraPreset(4);
      else if (e.code === 'Space') {
        e.preventDefault();
        engine.triggerSonar();
      } else if (e.key === 'm' || e.key === 'M') {
        engine.setMuted(!engine.audio.isMuted());
      } else if (e.key === 'l' || e.key === 'L') {
        const order: LightingMode[] = ['sunlit', 'twilight', 'abyss'];
        const cur = engine.audio ? engineRef.current : null;
        if (cur) {
          const st = window.__biolumeAbyss?.getState();
          const idx = order.indexOf(st?.lightingMode ?? 'sunlit');
          engine.setLightingMode(order[(idx + 1) % order.length]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectPreset = useCallback((p: CameraPresetId) => {
    engineRef.current?.setCameraPreset(p);
  }, []);

  const handleSelectLighting = useCallback((m: LightingMode) => {
    engineRef.current?.setLightingMode(m);
  }, []);

  const handleTriggerSonar = useCallback(() => {
    engineRef.current?.triggerSonar();
  }, []);

  const handleToggleMute = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.setMuted(!eng.audio.isMuted());
  }, []);

  return (
    <div className="abyss-root">
      <div ref={hostRef} className="abyss-canvas-host" />
      <CadCalloutOverlay
        explodeFactor={snapshot.explodeFactor}
        callouts={snapshot.callouts}
        viewportW={viewport.w}
        viewportH={viewport.h}
      />
      <AbyssHud
        snapshot={snapshot}
        onSelectPreset={handleSelectPreset}
        onSelectLighting={handleSelectLighting}
        onTriggerSonar={handleTriggerSonar}
        onToggleMute={handleToggleMute}
      />
    </div>
  );
};
