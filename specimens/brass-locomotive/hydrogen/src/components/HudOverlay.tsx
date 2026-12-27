import React from 'react';
import { SUB_ASSEMBLY_MAP } from '../cad/subAssemblies';
import type { LiveTelemetry, PresetId } from '../types/cad';

interface HudOverlayProps {
  preset: PresetId;
  onPresetChange: (preset: PresetId) => void;
  explodePct: number;
  onExplodeChange: (pct: number) => void;
  onToggleExplode: () => void;
  speedScale: number;
  onSpeedChange: (scale: number) => void;
  isolatedId: string | null;
  onReleaseIsolate: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onWhistle: () => void;
  telemetry: LiveTelemetry;
  partCount: number;
}

const PRESETS: { id: PresetId; label: string; keyHint: string }[] = [
  { id: 'studio', label: 'STUDIO TURNTABLE', keyHint: '1' },
  { id: 'macro', label: 'LINKAGE MACRO', keyHint: '2' },
  { id: 'viaduct', label: 'RAINY VIADUCT', keyHint: '3' },
  { id: 'xray', label: 'X-RAY BLUEPRINT', keyHint: '4' },
];

const SPEEDS = [
  { label: 'PAUSE', val: 0 },
  { label: '0.1x', val: 0.1 },
  { label: '0.5x', val: 0.5 },
  { label: '1.0x', val: 1.0 },
];

export const HudOverlay: React.FC<HudOverlayProps> = ({
  preset,
  onPresetChange,
  explodePct,
  onExplodeChange,
  onToggleExplode,
  speedScale,
  onSpeedChange,
  isolatedId,
  onReleaseIsolate,
  muted,
  onToggleMute,
  onWhistle,
  telemetry,
  partCount,
}) => {
  const isolatedMeta = isolatedId ? SUB_ASSEMBLY_MAP.get(isolatedId) : null;
  const effectiveBulletScale =
    explodePct > 8 ? Math.max(0.12, 1 - (explodePct / 100) * 0.88) * speedScale : speedScale;

  return (
    <div className="hud-root">
      {/* Top-Left Title & Live Telemetry Micro-Readout */}
      <header className="hud-panel hud-top-left">
        <div className="hud-title-row">
          <span className="hud-dot" />
          <span className="hud-kicker">4-6-2 PACIFIC CAD // {partCount} SUB-ASSEMBLIES</span>
        </div>
        <h1 className="hud-title">
          BRASS &amp; STEAM <span className="hud-title-zh">暗金蒸汽机车解剖室</span>
        </h1>
        <div className="hud-telemetry-strip">
          <span>
            <b>{Math.round(telemetry.rpm)}</b> RPM
          </span>
          <span>
            <b>{Math.round(telemetry.speedKmh)}</b> KM/H
          </span>
          <span>
            <b>{telemetry.boilerPressureBar.toFixed(1)}</b> BAR
          </span>
          <span>
            <b>{Math.round(telemetry.fireTubeTempC)}°C</b> CORE
          </span>
        </div>
      </header>

      {/* Top-Right Compact Preset & Steam Controls */}
      <nav className="hud-panel hud-top-right">
        <div className="hud-btn-group">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`hud-btn ${preset === p.id ? 'is-active' : ''}`}
              onClick={() => onPresetChange(p.id)}
            >
              <span className="hud-key">{p.keyHint}</span>
              {p.label}
            </button>
          ))}
        </div>

        <div className="hud-divider-row">
          <div className="hud-btn-group">
            {SPEEDS.map((sp) => (
              <button
                key={sp.label}
                type="button"
                className={`hud-btn hud-btn-sm ${Math.abs(speedScale - sp.val) < 0.01 ? 'is-active' : ''}`}
                onClick={() => onSpeedChange(sp.val)}
              >
                {sp.label}
              </button>
            ))}
          </div>

          <button type="button" className="hud-btn hud-btn-brass" onClick={onWhistle}>
            WHISTLE [W]
          </button>

          <button
            type="button"
            className={`hud-btn hud-btn-sm ${!muted ? 'is-active' : ''}`}
            onClick={onToggleMute}
          >
            {muted ? 'MUTED' : 'AUDIO'}
          </button>
        </div>
      </nav>

      {/* Isolated Part Macro Depth-of-Field Card */}
      {isolatedMeta && (
        <aside className="hud-panel hud-inspector">
          <div className="hud-inspector-head">
            <span className="hud-badge">{isolatedMeta.code}</span>
            <span className="hud-inspector-cat">{isolatedMeta.category.toUpperCase()}</span>
          </div>
          <div className="hud-inspector-name">{isolatedMeta.name}</div>
          <div className="hud-inspector-zh">{isolatedMeta.nameZh}</div>
          <div className="hud-inspector-spec">MAT // {isolatedMeta.materialLabel}</div>
          <button type="button" className="hud-btn hud-btn-brass hud-release-btn" onClick={onReleaseIsolate}>
            MAGNETIC SNAP RELEASE [ESC]
          </button>
        </aside>
      )}

      {/* Bottom Edge-Pinned Explode Slider Bar */}
      <footer className="hud-panel hud-bottom-bar">
        <button type="button" className="hud-btn hud-btn-brass" onClick={onToggleExplode}>
          {explodePct > 35 ? 'SNAP ASSEMBLE' : 'EXPLODE CAD'} [SPACE]
        </button>

        <div className="hud-slider-wrap">
          <span className="hud-slider-label">EXPLODE ASSEMBLY</span>
          <input
            type="range"
            min={0}
            max={100}
            step={0.5}
            value={explodePct}
            onChange={(e) => onExplodeChange(Number(e.target.value))}
            className="cad-slider"
            aria-label="Explode Assembly Percentage"
          />
          <span className="hud-slider-val">{Math.round(explodePct)}%</span>
        </div>

        <div className="hud-bullet-tag">
          {explodePct > 12 ? `BULLET-TIME ${(effectiveBulletScale).toFixed(2)}x` : 'CLICK PART TO ISOLATE'}
        </div>
      </footer>
    </div>
  );
};
