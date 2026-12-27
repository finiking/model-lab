import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PALETTE_ORDER } from './palettes';
import { ImpastoRuntimeStore, PaletteId } from './types';
import { PLAYER_SPAWN, sampleWalkableHeight } from './world/terrain';
import { ImpastoScene } from './components/ImpastoScene';
import { HudOverlay } from './components/HudOverlay';

declare global {
  interface Window {
    __impastoStore?: ImpastoRuntimeStore;
    __impastoDirector?: {
      setPalette: (id: PaletteId, instant?: boolean) => void;
      setBrushThickness: (v: number) => void;
      setWipe: (enabled: boolean, position?: number) => void;
      setBeam: (angle: number, autoSweep?: boolean) => void;
      setPlayer: (x: number, z: number, yaw?: number, sprint?: boolean) => void;
      setForcedInput: (forward: number, right: number, sprint: boolean, jump?: boolean) => void;
      setCamera: (
        pos: [number, number, number],
        target: [number, number, number],
        fov?: number
      ) => void;
      releaseCamera: () => void;
      setHudHidden: (hidden: boolean) => void;
    };
  }
}

export const App: React.FC = () => {
  const [paletteId, setPaletteId] = useState<PaletteId>('sunrise');
  const [brushThickness, setBrushThickness] = useState<number>(1.18);
  const [wipeEnabled, setWipeEnabled] = useState<boolean>(false);
  const [wipePosition, setWipePosition] = useState<number>(0.48);
  const [beamAutoSweep, setBeamAutoSweep] = useState<boolean>(true);
  const [totalStrokes, setTotalStrokes] = useState<number>(146500);
  const [hudHidden, setHudHidden] = useState<boolean>(false);

  const spawnY = sampleWalkableHeight(PLAYER_SPAWN[0], PLAYER_SPAWN[1]).y;

  const storeRef = useRef<ImpastoRuntimeStore | null>(null);
  if (!storeRef.current) {
    const initialStore: ImpastoRuntimeStore = {
      paletteId: 'sunrise',
      paletteBlendFrom: 'sunrise',
      paletteBlendTo: 'sunrise',
      paletteBlend: 1.0,
      brushThickness: 1.18,
      wipeEnabled: false,
      wipePosition: 0.48,
      beamAutoSweep: true,
      beamAngle: -2.15,
      beamSpeed: 0.58,
      hudHidden: false,
      totalStrokes: 146500,
      playerPos: [PLAYER_SPAWN[0], spawnY, PLAYER_SPAWN[1]],
      playerVel: [0, 0, 0],
      playerYaw: Math.atan2(25 - PLAYER_SPAWN[0], -12.5 - PLAYER_SPAWN[1]),
      playerGrounded: true,
      playerSprinting: false,
      playerTrail: [PLAYER_SPAWN[0] - 0.6, spawnY, PLAYER_SPAWN[1] + 0.5],
      lanternWorldPos: [PLAYER_SPAWN[0] + 0.4, spawnY + 1.15, PLAYER_SPAWN[1] - 0.3],
      cameraYaw: -0.96,
      cameraPitch: 0.22,
      cameraDistance: 8.6,
      elapsedTime: 0,
      windmillAngle: 0,
      director: {
        active: false,
        camPos: [-19, 8.8, 15.5],
        camTarget: [-4, 7.2, 1.5],
        fov: 48,
      },
      forcedInput: {
        forward: 0,
        right: 0,
        sprint: false,
        jump: false,
      },
      resetPlayer: () => {
        const y = sampleWalkableHeight(PLAYER_SPAWN[0], PLAYER_SPAWN[1]).y;
        initialStore.playerPos = [PLAYER_SPAWN[0], y, PLAYER_SPAWN[1]];
        initialStore.playerVel = [0, 0, 0];
        initialStore.playerTrail = [PLAYER_SPAWN[0] - 0.6, y, PLAYER_SPAWN[1] + 0.5];
        initialStore.playerYaw = Math.atan2(25 - PLAYER_SPAWN[0], -12.5 - PLAYER_SPAWN[1]);
        initialStore.cameraYaw = -0.96;
        initialStore.cameraPitch = 0.22;
        initialStore.cameraDistance = 8.6;
        initialStore.director.active = false;
      },
      setPalette: (id: PaletteId, instant = false) => {
        if (instant) {
          initialStore.paletteBlendFrom = id;
          initialStore.paletteBlendTo = id;
          initialStore.paletteBlend = 1.0;
        } else {
          initialStore.paletteBlendFrom = initialStore.paletteBlendTo;
          initialStore.paletteBlendTo = id;
          initialStore.paletteBlend = 0.0;
        }
        initialStore.paletteId = id;
      },
    };
    storeRef.current = initialStore;
  }

  const store = storeRef.current;

  const handleSelectPalette = useCallback(
    (id: PaletteId, instant = false) => {
      store.setPalette(id, instant);
      setPaletteId(id);
    },
    [store]
  );

  const handleBrushThickness = useCallback(
    (val: number) => {
      store.brushThickness = val;
      setBrushThickness(val);
    },
    [store]
  );

  const handleToggleWipe = useCallback(() => {
    const next = !store.wipeEnabled;
    store.wipeEnabled = next;
    setWipeEnabled(next);
  }, [store]);

  const handleWipePos = useCallback(
    (pos: number) => {
      store.wipePosition = pos;
      setWipePosition(pos);
    },
    [store]
  );

  const handleToggleBeam = useCallback(() => {
    const next = !store.beamAutoSweep;
    store.beamAutoSweep = next;
    setBeamAutoSweep(next);
  }, [store]);

  const handleReset = useCallback(() => {
    store.resetPlayer();
  }, [store]);

  const handleToggleHud = useCallback(() => {
    const next = !store.hudHidden;
    store.hudHidden = next;
    setHudHidden(next);
  }, [store]);

  // Global keyboard shortcuts (1-4 palettes, W wireframe wipe, H hide HUD, R reset)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Digit1') handleSelectPalette(PALETTE_ORDER[0]);
      else if (e.code === 'Digit2') handleSelectPalette(PALETTE_ORDER[1]);
      else if (e.code === 'Digit3') handleSelectPalette(PALETTE_ORDER[2]);
      else if (e.code === 'Digit4') handleSelectPalette(PALETTE_ORDER[3]);
      else if (e.code === 'KeyG') handleToggleWipe();
      else if (e.code === 'KeyH') handleToggleHud();
      else if (e.code === 'KeyR') handleReset();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReset, handleSelectPalette, handleToggleHud, handleToggleWipe]);

  // Expose showcase director hooks cleanly
  useEffect(() => {
    window.__impastoStore = store;
    window.__impastoDirector = {
      setPalette: (id, instant = false) => {
        handleSelectPalette(id, instant);
      },
      setBrushThickness: (v) => {
        handleBrushThickness(v);
      },
      setWipe: (enabled, position) => {
        store.wipeEnabled = enabled;
        setWipeEnabled(enabled);
        if (typeof position === 'number') {
          store.wipePosition = position;
          setWipePosition(position);
        }
      },
      setBeam: (angle, autoSweep) => {
        store.beamAngle = angle;
        if (typeof autoSweep === 'boolean') {
          store.beamAutoSweep = autoSweep;
          setBeamAutoSweep(autoSweep);
        }
      },
      setPlayer: (x, z, yaw, sprint = false) => {
        const y = sampleWalkableHeight(x, z).y;
        store.playerPos[0] = x;
        store.playerPos[1] = y;
        store.playerPos[2] = z;
        store.playerTrail[0] = x - 0.55;
        store.playerTrail[1] = y;
        store.playerTrail[2] = z + 0.45;
        store.playerGrounded = true;
        store.playerSprinting = sprint;
        if (typeof yaw === 'number') store.playerYaw = yaw;
      },
      setForcedInput: (forward, right, sprint, jump = false) => {
        store.forcedInput.forward = forward;
        store.forcedInput.right = right;
        store.forcedInput.sprint = sprint;
        if (jump) store.forcedInput.jump = true;
      },
      setCamera: (pos, target, fov = 48) => {
        store.director.active = true;
        store.director.camPos = pos;
        store.director.camTarget = target;
        store.director.fov = fov;
      },
      releaseCamera: () => {
        store.director.active = false;
      },
      setHudHidden: (hidden) => {
        store.hudHidden = hidden;
        setHudHidden(hidden);
      },
    };

    return () => {
      delete window.__impastoDirector;
      delete window.__impastoStore;
    };
  }, [handleBrushThickness, handleSelectPalette, store]);

  return (
    <div className="app-shell">
      <ImpastoScene store={store} onStrokesReady={setTotalStrokes} />
      <HudOverlay
        paletteId={paletteId}
        brushThickness={brushThickness}
        wipeEnabled={wipeEnabled}
        wipePosition={wipePosition}
        beamAutoSweep={beamAutoSweep}
        totalStrokes={totalStrokes}
        hudHidden={hudHidden}
        onSelectPalette={(id) => handleSelectPalette(id, false)}
        onBrushThicknessChange={handleBrushThickness}
        onToggleWipe={handleToggleWipe}
        onWipePositionChange={handleWipePos}
        onToggleBeam={handleToggleBeam}
        onResetView={handleReset}
        onToggleHud={handleToggleHud}
      />
    </div>
  );
};

export default App;
