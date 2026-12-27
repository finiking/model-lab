import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ImpastoWorld, WorldTelemetry } from './scene/ImpastoWorld';
import { MASTER_PALETTES } from './scene/palettes';

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<ImpastoWorld | null>(null);

  const [paletteIdx, setPaletteIdx] = useState<number>(0);
  const [brushFactor, setBrushFactor] = useState<number>(1.0);
  const [splitX, setSplitX] = useState<number>(0.0);
  const [audioOn, setAudioOn] = useState<boolean>(false);
  const [telemetry, setTelemetry] = useState<WorldTelemetry>({
    zone: 'Impasto Cape Overlook',
    activeStrokes: 128400,
    totalStrokes: 128400,
    fps: 60,
  });

  const draggingCurtainRef = useRef<boolean>(false);

  const selectPalette = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(MASTER_PALETTES.length - 1, idx));
    setPaletteIdx(clamped);
    worldRef.current?.setPalette(clamped);
  }, []);

  const updateBrush = useCallback((val: number) => {
    const clamped = Math.max(0.25, Math.min(1.0, val));
    setBrushFactor(clamped);
    worldRef.current?.setBrushFactor(clamped);
  }, []);

  const updateSplit = useCallback((val: number, instant = false) => {
    const clamped = Math.max(0, Math.min(1, val));
    setSplitX(clamped);
    worldRef.current?.setSplitX(clamped, instant);
  }, []);

  const toggleWireframeSplit = useCallback(() => {
    setSplitX((prev) => {
      const next = prev < 0.05 ? 0.5 : 0.0;
      worldRef.current?.setSplitX(next, false);
      return next;
    });
  }, []);

  const toggleAudio = useCallback(() => {
    const next = worldRef.current?.toggleAudio() ?? false;
    setAudioOn(next);
  }, []);

  // Mount WebGL2 Impasto World
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const world = new ImpastoWorld(host, (t) => {
      setTelemetry(t);
    });
    worldRef.current = world;

    return () => {
      world.dispose();
      worldRef.current = null;
    };
  }, []);

  // Synchronized Window Keyboard Shortcuts (1, 2, 3, 4, V, M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

      if (e.key === '1' || e.code === 'Digit1' || e.code === 'Numpad1') {
        selectPalette(0);
      } else if (e.key === '2' || e.code === 'Digit2' || e.code === 'Numpad2') {
        selectPalette(1);
      } else if (e.key === '3' || e.code === 'Digit3' || e.code === 'Numpad3') {
        selectPalette(2);
      } else if (e.key === '4' || e.code === 'Digit4' || e.code === 'Numpad4') {
        selectPalette(3);
      } else if (e.code === 'KeyV' || e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        toggleWireframeSplit();
      } else if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') {
        toggleAudio();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectPalette, toggleWireframeSplit, toggleAudio]);

  // Direct on-screen split-curtain handle dragging
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingCurtainRef.current) return;
      const frac = Math.max(0, Math.min(1, e.clientX / Math.max(window.innerWidth, 1)));
      updateSplit(frac, true);
    };
    const onPointerUp = () => {
      draggingCurtainRef.current = false;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [updateSplit]);

  const activePalette = MASTER_PALETTES[paletteIdx];
  const isSplitActive = splitX > 0.01;
  const brushPct = Math.round(brushFactor * 100);
  const splitPct = Math.round(splitX * 100);

  return (
    <div className="viewport-root">
      <div ref={hostRef} className="canvas-host" />

      {/* On-Screen Draggable Raw 3D Wireframe vs Painted Impasto Curtain */}
      {isSplitActive && (
        <div
          className="split-curtain-line"
          style={{ left: `${(splitX * 100).toFixed(2)}%` }}
        >
          <div className="split-side-tag left">RAW 3D WIREFRAME STROKES</div>
          <div className="split-side-tag right">PAINTED IMPASTO OIL</div>
          <button
            type="button"
            className="split-curtain-handle"
            aria-label="Drag Raw Wireframe vs Painted Impasto Split Curtain"
            onPointerDown={(e) => {
              e.stopPropagation();
              draggingCurtainRef.current = true;
            }}
          >
            ◀▶
          </button>
        </div>
      )}

      {/* Top Museum Gallery HUD */}
      <header className="hud-top">
        <div className="title-plaque">
          <div className="title-kicker">
            <span className="title-kicker-dot" />
            <span>WORLD-SPACE OIL PAINTING</span>
          </div>
          <h1 className="title-main">IMPASTO CAPE</h1>
          <div className="title-meta">
            <span className="meta-pill">
              <strong>{telemetry.activeStrokes.toLocaleString()}</strong>
              <span>/ {telemetry.totalStrokes.toLocaleString()} 3D Strokes</span>
            </span>
            <span className="meta-pill">{telemetry.zone}</span>
            <span className="meta-pill">{activePalette.name}</span>
            <span className="meta-pill">{telemetry.fps} FPS</span>
          </div>
        </div>

        <div className="top-right-bar">
          <div className="controls-pill">
            <span>
              <kbd className="keycap">WASD</kbd> Walk
            </span>
            <span>
              <kbd className="keycap">SHIFT</kbd> Sprint
            </span>
            <span>
              <kbd className="keycap">SPACE</kbd> Jump Stones
            </span>
            <span>
              <kbd className="keycap">DRAG</kbd> Orbit
            </span>
            <span>
              <kbd className="keycap">1–4</kbd> Palette
            </span>
            <span>
              <kbd className="keycap">V</kbd> Wireframe
            </span>
          </div>

          <button
            type="button"
            className={`audio-btn ${audioOn ? 'active' : ''}`}
            onClick={toggleAudio}
            title="Toggle Procedural Coastal Surf & Wind Audio (M)"
          >
            <span>{audioOn ? '◉ Sound On' : '◎ Sound'}</span>
            <kbd className="keycap">M</kbd>
          </button>
        </div>
      </header>

      {/* Bottom Interactive Painter's Palette & Brush Controls Dock */}
      <footer className="hud-dock">
        <div className="palette-row" role="group" aria-label="Master Oil Palettes">
          {MASTER_PALETTES.map((p, idx) => (
            <button
              key={p.key}
              type="button"
              className={`palette-btn ${paletteIdx === idx ? 'active' : ''}`}
              onClick={() => selectPalette(idx)}
            >
              <div className="swatch-strip" aria-hidden="true">
                {p.swatches.map((hex, sIdx) => (
                  <span key={sIdx} className="swatch-dab" style={{ backgroundColor: hex }} />
                ))}
              </div>
              <div className="palette-info">
                <div className="palette-title-line">
                  <span className="palette-name">{p.name}</span>
                  <kbd className="keycap">{p.key}</kbd>
                </div>
                <div className="palette-sub">{p.subtitle}</div>
              </div>
            </button>
          ))}
        </div>

        <div className="sliders-row">
          <label className="slider-group">
            <span className="slider-label">Brush Thickness / Stroke Density</span>
            <input
              type="range"
              className="impasto-range"
              min={0.25}
              max={1.0}
              step={0.01}
              value={brushFactor}
              onChange={(e) => updateBrush(parseFloat(e.target.value))}
            />
            <span className="slider-val">{brushPct}%</span>
          </label>

          <div className="slider-group">
            <button
              type="button"
              className={`wire-toggle-btn ${isSplitActive ? 'active' : ''}`}
              onClick={toggleWireframeSplit}
            >
              <span>{isSplitActive ? 'Wireframe Split On' : 'Raw Wireframe vs Painted'}</span>
              <kbd className="keycap">V</kbd>
            </button>
            <input
              type="range"
              className="impasto-range"
              aria-label="Raw Wireframe vs Painted Split Curtain Position"
              min={0}
              max={1}
              step={0.005}
              value={splitX}
              onChange={(e) => updateSplit(parseFloat(e.target.value), true)}
            />
            <span className="slider-val">{splitPct}%</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
