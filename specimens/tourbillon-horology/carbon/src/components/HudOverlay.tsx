import React, { useEffect, useState } from 'react';
import { TimeScale, WatchTelemetry } from '../types';

interface HudOverlayProps {
  exploded: boolean;
  nocturnal: boolean;
  timeScale: TimeScale;
  soundEnabled: boolean;
  telemetryRef: React.MutableRefObject<WatchTelemetry>;
  onSelectAssembled: () => void;
  onToggleExploded: () => void;
  onToggleNocturnal: () => void;
  onToggleTimeScale: () => void;
  onWindCrown: () => void;
  onToggleSound: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  exploded,
  nocturnal,
  timeScale,
  soundEnabled,
  telemetryRef,
  onSelectAssembled,
  onToggleExploded,
  onToggleNocturnal,
  onToggleTimeScale,
  onWindCrown,
  onToggleSound,
}) => {
  const [telemetry, setTelemetry] = useState<WatchTelemetry>(() => telemetryRef.current);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTelemetry({ ...telemetryRef.current });
    }, 90);
    return () => window.clearInterval(id);
  }, [telemetryRef]);

  const reservePct = Math.max(0, Math.min(100, (telemetry.powerReserveHours / 72) * 100));

  return (
    <div className={`hud-root ${nocturnal ? 'is-nocturnal' : ''}`}>
      {/* TOP BAR: BRAND ARCHITECTURE & LIVE HOROLOGICAL TELEMETRY */}
      <header className="hud-header">
        <div className="brand-block">
          <div className="brand-eyebrow">GENÈVE HAUTE HORLOGERIE // CALIBRE CA-01</div>
          <h1 className="brand-title">
            CHRONO ASTRA <span>// Tri-Axial Tourbillon Horology Studio</span>
          </h1>
          <div className="brand-specs">
            <span>64 PROCEDURAL PARTS</span>
            <span className="dot">•</span>
            <span>28,800 VPH (4.00 HZ)</span>
            <span className="dot">•</span>
            <span>SAPPHIRE IOR 1.77</span>
            <span className="dot">•</span>
            <span>47 RUBY JEWELS</span>
          </div>
        </div>

        <div className="telemetry-cluster">
          <div className="telemetry-pill">
            <span className="t-label">TRI-AXIAL GIMBALS (60s • 20s • 12s)</span>
            <span className="t-value">
              {telemetry.outerCageDeg.toFixed(0).padStart(3, '0')}° /{' '}
              {telemetry.middleCageDeg.toFixed(0).padStart(3, '0')}° /{' '}
              {telemetry.innerCageDeg.toFixed(0).padStart(3, '0')}°
            </span>
          </div>

          <div className="telemetry-pill">
            <span className="t-label">ESCAPEMENT IMPULSE</span>
            <span className="t-value">
              {timeScale === 1 ? '8.0 BEATS/S' : '1.2 BEATS/S'} • #{telemetry.beatCount}
            </span>
          </div>

          <div className="telemetry-pill reserve-pill">
            <div className="reserve-row">
              <span className="t-label">BARREL RESERVE</span>
              <span className="t-value">{telemetry.powerReserveHours.toFixed(1)} / 72.0 H</span>
            </div>
            <div className="reserve-bar-track">
              <div className="reserve-bar-fill" style={{ width: `${reservePct.toFixed(1)}%` }} />
            </div>
          </div>
        </div>
      </header>

      {/* BOTTOM CONTROL DOCK: SYNCHRONIZED MODES, TIME-SCALE, CROWN WIND & AUDIO */}
      <footer className="hud-footer">
        <div className="control-dock">
          {/* Primary View & Lighting Modes (Keys 1, 2/Space, 3) */}
          <div className="control-group" role="group" aria-label="Horology Studio Modes">
            <button
              type="button"
              className={`hud-btn ${!exploded && !nocturnal ? 'active' : ''}`}
              onClick={onSelectAssembled}
              title="Hero 3/4 Assembled Watchmaker View (Key 1)"
            >
              <kbd>1</kbd>
              <span>Assembled Dial</span>
            </button>

            <button
              type="button"
              className={`hud-btn ${exploded ? 'active' : ''}`}
              onClick={onToggleExploded}
              title="100% Axial CAD Exploded Movement & Callouts (Key 2 or Space)"
            >
              <kbd>2</kbd>
              <kbd className="kbd-wide">SPACE</kbd>
              <span>Axial CAD Exploded</span>
            </button>

            <button
              type="button"
              className={`hud-btn lume-btn ${nocturnal ? 'active' : ''}`}
              onClick={onToggleNocturnal}
              title="Nocturnal Super-LumiNova BGW9/C3 Mode (Key 3)"
            >
              <kbd>3</kbd>
              <span>Nocturnal LumiNova</span>
            </button>
          </div>

          <div className="dock-divider" />

          {/* Time-Scale Toggle: 1x Real-Time vs 0.15x Macro Slow-Mo */}
          <div className="control-group" role="group" aria-label="Escapement Time Scale">
            <button
              type="button"
              className={`hud-btn ${timeScale === 1 ? 'active-gold' : ''}`}
              onClick={() => timeScale !== 1 && onToggleTimeScale()}
            >
              <span>1x Real-Time</span>
            </button>
            <button
              type="button"
              className={`hud-btn ${timeScale === 0.15 ? 'active-gold' : ''}`}
              onClick={() => timeScale !== 0.15 && onToggleTimeScale()}
            >
              <span>0.15x Macro Slow-Mo</span>
            </button>
          </div>

          <div className="dock-divider" />

          {/* Interactive Crown Wind & Mechanical Escapement Audio */}
          <div className="control-group">
            <button
              type="button"
              className="hud-btn action-btn"
              onClick={onWindCrown}
              title="Wind 3 o'clock Fluted Rose-Gold Crown (+9.5h Mainspring Torque)"
            >
              <span>⟳ Wind Crown</span>
            </button>

            <button
              type="button"
              className={`hud-btn icon-btn ${soundEnabled ? 'sound-on' : ''}`}
              onClick={onToggleSound}
              title="Toggle Procedural 28,800 VPH Escapement WebAudio"
            >
              <span>{soundEnabled ? '♪ Tick Audio ON' : '✕ Audio Muted'}</span>
            </button>
          </div>
        </div>

        <div className="orbit-hint">
          DRAG TO ORBIT 360° • SCROLL TO MACRO ZOOM • CLICK 3 O&apos;CLOCK CROWN TO WIND • KEYS{' '}
          <strong>1</strong> / <strong>2</strong> / <strong>3</strong> / <strong>SPACE</strong>
        </div>
      </footer>
    </div>
  );
};
