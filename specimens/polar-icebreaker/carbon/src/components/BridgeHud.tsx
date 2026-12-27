import React from 'react';
import { ControlInputs, SimMode, TelemetrySnapshot } from '../types';

interface BridgeHudProps {
  telemetry: TelemetrySnapshot;
  mode: SimMode;
  onSelectMode: (m: SimMode) => void;
  onTriggerSurge: () => void;
  onToggleAudio: () => void;
  onSetThrottle: (val: number) => void;
  controlsRef: React.MutableRefObject<ControlInputs>;
}

export const BridgeHud: React.FC<BridgeHudProps> = ({
  telemetry,
  mode,
  onSelectMode,
  onTriggerSurge,
  onToggleAudio,
  onSetThrottle,
  controlsRef,
}) => {
  const bindHold = (field: keyof ControlInputs) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      controlsRef.current[field] = true;
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation();
      controlsRef.current[field] = false;
    },
    onPointerLeave: () => {
      controlsRef.current[field] = false;
    },
  });

  const isOverdrive = telemetry.reactorPct > 100 || mode === 2;

  return (
    <div className="hud-overlay">
      {/* TOP BAR */}
      <header className="hud-topbar">
        <div className="vessel-brand">
          <div className="brand-kicker">
            <span className="status-dot" />
            NS-07 ARKTIKA // NUCLEAR POLAR ICEBREAKER
          </div>
          <h1 className="brand-title">
            ARCTIC BREAKER <span>// ICE FRACTURE &amp; AURORA SIM</span>
          </h1>
        </div>

        <div className="telemetry-cluster">
          <div className="tele-cell">
            <span className="tele-label">VESSEL SPD</span>
            <span className="tele-value">
              {telemetry.speedKnots.toFixed(1)} <small>KTS</small>
            </span>
          </div>

          <div className={`tele-cell ${isOverdrive ? 'tele-alert' : ''}`}>
            <span className="tele-label">REACTOR PWR</span>
            <span className="tele-value">
              {telemetry.reactorPct}
              <small>%</small>
            </span>
          </div>

          <div className={`tele-cell ${telemetry.ridgeActive ? 'tele-ridge' : ''}`}>
            <span className="tele-label">
              {telemetry.ridgeActive ? 'RIDGE IMPACT' : 'PACK ICE'}
            </span>
            <span className="tele-value">
              {telemetry.iceThicknessM.toFixed(2)} <small>M</small>
            </span>
          </div>

          <div className="tele-cell">
            <span className="tele-label">BOW PITCH</span>
            <span className="tele-value">
              {telemetry.pitchDeg >= 0 ? `+${telemetry.pitchDeg.toFixed(1)}` : telemetry.pitchDeg.toFixed(1)}
              <small>°</small>
            </span>
          </div>

          <div className="tele-cell">
            <span className="tele-label">SLABS SPLIT</span>
            <span className="tele-value">{telemetry.platesFractured}</span>
          </div>

          <div className="tele-cell">
            <span className="tele-label">HDG</span>
            <span className="tele-value">
              {String(telemetry.headingDeg).padStart(3, '0')}
              <small>°</small>
            </span>
          </div>

          <button
            type="button"
            className={`audio-btn ${telemetry.audioEnabled ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleAudio();
            }}
            title="Toggle Procedural Hull & Ice WebAudio (Key M)"
          >
            <span className="audio-wave" />
            {telemetry.audioEnabled ? 'AUDIO ON' : 'MUTED'}
          </button>
        </div>
      </header>

      {/* BOTTOM DOCK: HELM PAD + SYNCHRONIZED MODES */}
      <footer className="hud-bottom">
        <div className="bottom-row">
          {/* Compact Helm & Telegraph Control */}
          <div className="helm-panel">
            <div className="helm-header">
              <span>HELM &amp; TELEGRAPH</span>
              <span className="helm-sub">THR {telemetry.throttlePct}%</span>
            </div>
            <div className="helm-grid">
              <button
                type="button"
                className="helm-key"
                title="Turn Port (A / Left Arrow)"
                {...bindHold('left')}
              >
                ◀ A
              </button>
              <div className="helm-vert">
                <button
                  type="button"
                  className="helm-key"
                  title="Increase Reactor Throttle (W / Up Arrow)"
                  {...bindHold('forward')}
                >
                  ▲ W
                </button>
                <button
                  type="button"
                  className="helm-key"
                  title="Decrease / Reverse Throttle (S / Down Arrow)"
                  {...bindHold('backward')}
                >
                  ▼ S
                </button>
              </div>
              <button
                type="button"
                className="helm-key"
                title="Turn Starboard (D / Right Arrow)"
                {...bindHold('right')}
              >
                D ▶
              </button>
            </div>
            <div className="telegraph-presets">
              <button type="button" onClick={() => onSetThrottle(0)}>
                STOP
              </button>
              <button type="button" onClick={() => onSetThrottle(0.72)}>
                CRUISE
              </button>
              <button type="button" onClick={() => onSetThrottle(1.0)}>
                FLANK
              </button>
            </div>
          </div>

          {/* 3 Synchronized Interactive Camera & Environment Modes */}
          <div className="mode-deck" role="group" aria-label="Simulation Modes">
            <button
              type="button"
              className={`mode-card ${mode === 1 ? 'selected' : ''}`}
              onClick={() => onSelectMode(1)}
            >
              <div className="mode-top">
                <span className="keycap">1</span>
                <span className="mode-tag">TWILIGHT BOW CAM</span>
              </div>
              <div className="mode-name">Arctic Golden Dusk</div>
              <div className="mode-desc">Low ice-shelf quarter view &amp; golden sun</div>
            </button>

            <button
              type="button"
              className={`mode-card mode-surge ${mode === 2 ? 'selected' : ''}`}
              onClick={() => onTriggerSurge()}
            >
              <div className="mode-top">
                <span className="keycap">2 / SPACE</span>
                <span className="mode-tag">120% OVERDRIVE</span>
              </div>
              <div className="mode-name">Reactor Ramming Surge</div>
              <div className="mode-desc">Plow dense multi-meter pressure ridge</div>
            </button>

            <button
              type="button"
              className={`mode-card mode-aurora ${mode === 3 ? 'selected' : ''}`}
              onClick={() => onSelectMode(3)}
            >
              <div className="mode-top">
                <span className="keycap">3</span>
                <span className="mode-tag">VOLUMETRIC BEAMS</span>
              </div>
              <div className="mode-name">Polar Night &amp; Aurora</div>
              <div className="mode-desc">GLSL Aurora curtains &amp; sweeping searchlights</div>
            </button>
          </div>
        </div>

        <div className="controls-legend">
          <span><b>WASD / ARROWS</b> STEER &amp; THROTTLE</span>
          <span className="sep">•</span>
          <span><b>1 / 2 / 3</b> CAMERA &amp; SKY MODES</span>
          <span className="sep">•</span>
          <span><b>SPACE</b> RAM PRESSURE RIDGE</span>
          <span className="sep">•</span>
          <span><b>DRAG</b> ORBIT CAM</span>
          <span className="sep">•</span>
          <span><b>SCROLL</b> ZOOM</span>
        </div>
      </footer>
    </div>
  );
};
