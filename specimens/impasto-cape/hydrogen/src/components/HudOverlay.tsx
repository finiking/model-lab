import React, { useRef } from 'react';
import { PALETTES, PALETTE_ORDER } from '../palettes';
import { PaletteId } from '../types';

interface HudOverlayProps {
  paletteId: PaletteId;
  brushThickness: number;
  wipeEnabled: boolean;
  wipePosition: number;
  beamAutoSweep: boolean;
  totalStrokes: number;
  hudHidden: boolean;
  onSelectPalette: (id: PaletteId) => void;
  onBrushThicknessChange: (val: number) => void;
  onToggleWipe: () => void;
  onWipePositionChange: (pos: number) => void;
  onToggleBeam: () => void;
  onResetView: () => void;
  onToggleHud: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  paletteId,
  brushThickness,
  wipeEnabled,
  wipePosition,
  beamAutoSweep,
  totalStrokes,
  hudHidden,
  onSelectPalette,
  onBrushThicknessChange,
  onToggleWipe,
  onWipePositionChange,
  onToggleBeam,
  onResetView,
  onToggleHud,
}) => {
  const draggingSplitRef = useRef(false);
  const currentPal = PALETTES[paletteId];

  const handleSplitPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    draggingSplitRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleSplitPointerMove = (e: React.PointerEvent) => {
    if (!draggingSplitRef.current) return;
    e.stopPropagation();
    const pos = Math.max(0.05, Math.min(0.95, e.clientX / Math.max(window.innerWidth, 1)));
    onWipePositionChange(pos);
  };

  const handleSplitPointerUp = (e: React.PointerEvent) => {
    draggingSplitRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  return (
    <div className="hud-root">
      {/* Interactive Split-Curtain Wireframe vs Oil Impasto Handle */}
      {wipeEnabled && (
        <div className="wipe-overlay">
          <div
            className="wipe-tag wipe-tag-left"
            style={{ opacity: wipePosition > 0.14 ? 1 : 0 }}
          >
            <span className="wipe-dot-wire" />
            3D WORLD-SPACE WIREFRAME
          </div>
          <div
            className="wipe-tag wipe-tag-right"
            style={{ opacity: wipePosition < 0.86 ? 1 : 0 }}
          >
            <span className="wipe-dot-oil" />
            OIL IMPASTO SHADER
          </div>
          <div
            className="wipe-divider"
            style={{ left: `${wipePosition * 100}%` }}
            onPointerDown={handleSplitPointerDown}
            onPointerMove={handleSplitPointerMove}
            onPointerUp={handleSplitPointerUp}
            onPointerCancel={handleSplitPointerUp}
            title="Drag to compare 3D Wireframe Geometry vs World-Space Oil Impasto"
          >
            <div className="wipe-handle">
              <span>◄ ►</span>
            </div>
          </div>
        </div>
      )}

      {/* Top-Left Gallery Title Plaque */}
      {!hudHidden && (
        <div className="hud-panel hud-top-left">
          <div className="title-eyebrow">
            <span className="stroke-badge">
              {totalStrokes.toLocaleString()} 3D STROKES
            </span>
            <span className="tech-badge">WORLD-SPACE GLSL</span>
          </div>
          <h1 className="title-main">IMPASTO CAPE</h1>
          <div className="title-sub">
            《莫奈风暴灯塔 · 世界空间厚涂油画岛》
          </div>
          <div className="palette-caption">
            <span
              className="caption-swatch"
              style={{ background: currentPal.swatch[0] }}
            />
            <span>{currentPal.name}</span>
            <span className="caption-zh">· {currentPal.zhName}</span>
          </div>
        </div>
      )}

      {/* Top-Right Wireframe Proof & Quick Actions */}
      <div className="hud-top-right">
        {!hudHidden && (
          <>
            <button
              type="button"
              className={`hud-btn ${wipeEnabled ? 'hud-btn-active' : ''}`}
              onClick={onToggleWipe}
            >
              <span className="btn-key">G</span>
              {wipeEnabled ? 'Exit Split Proof' : 'Wireframe vs Impasto'}
            </button>
            <button
              type="button"
              className={`hud-btn ${beamAutoSweep ? 'hud-btn-amber' : ''}`}
              onClick={onToggleBeam}
              title="Toggle Lighthouse Beam Sweep"
            >
              Beacon {beamAutoSweep ? 'Sweep' : 'Hold'}
            </button>
            <button
              type="button"
              className="hud-btn"
              onClick={onResetView}
              title="Reset Explorer Position"
            >
              <span className="btn-key">R</span>
              Reset
            </button>
          </>
        )}
        <button
          type="button"
          className="hud-btn hud-btn-icon"
          onClick={onToggleHud}
          title="Toggle HUD (H)"
        >
          {hudHidden ? 'Show UI' : 'Hide'}
        </button>
      </div>

      {/* Bottom Painter's Palette Dock & Brush Thickness Control */}
      {!hudHidden && (
        <div className="hud-bottom-bar">
          <div className="hud-panel palette-dock">
            <div className="palette-grid">
              {PALETTE_ORDER.map((id, idx) => {
                const pal = PALETTES[id];
                const active = id === paletteId;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`palette-pill ${active ? 'palette-pill-active' : ''}`}
                    onClick={() => onSelectPalette(id)}
                  >
                    <span className="swatch-cluster">
                      {pal.swatch.map((hex, sIdx) => (
                        <i
                          key={sIdx}
                          className="swatch-dot"
                          style={{ background: hex }}
                        />
                      ))}
                    </span>
                    <span className="palette-labels">
                      <span className="palette-name">{pal.name}</span>
                      <span className="palette-zh">{pal.zhName}</span>
                    </span>
                    <span className="palette-hotkey">{idx + 1}</span>
                  </button>
                );
              })}
            </div>

            <div className="sliders-row">
              <label className="slider-control">
                <span className="slider-label">Brush Thickness</span>
                <input
                  type="range"
                  min={0.35}
                  max={2.2}
                  step={0.05}
                  value={brushThickness}
                  onChange={(e) => onBrushThicknessChange(parseFloat(e.target.value))}
                />
                <span className="slider-val">{brushThickness.toFixed(2)}×</span>
              </label>

              {wipeEnabled && (
                <label className="slider-control">
                  <span className="slider-label">Curtain Split</span>
                  <input
                    type="range"
                    min={0.06}
                    max={0.94}
                    step={0.01}
                    value={wipePosition}
                    onChange={(e) => onWipePositionChange(parseFloat(e.target.value))}
                  />
                  <span className="slider-val">{Math.round(wipePosition * 100)}%</span>
                </label>
              )}
            </div>
          </div>

          <div className="hud-panel controls-legend">
            <span><b>WASD</b> Run</span>
            <span><b>SHIFT</b> Sprint</span>
            <span><b>SPACE</b> Jump Stones</span>
            <span><b>DRAG</b> Orbit</span>
            <span><b>G</b> Wireframe Wipe</span>
            <span><b>1-4</b> Palettes</span>
          </div>
        </div>
      )}
    </div>
  );
};
