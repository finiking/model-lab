import React, { useEffect, useRef, useState } from 'react';
import { ArcticSimulation } from './sim/ArcticSimulation';
import { SimMode, TelemetrySnapshot } from './sim/types';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  mode: 'dusk',
  speedKnots: 10.6,
  throttlePct: 68,
  reactorOutputPct: 64,
  headingDeg: 0,
  rudderDeg: 0,
  iceThicknessM: 1.4,
  brokenFloes: 0,
  ridgeDistanceM: null,
  pitchDeg: 0,
  rollDeg: 0,
  audioEnabled: false,
  rammingActive: false,
};

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<ArcticSimulation | null>(null);
  const [tel, setTel] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const sim = new ArcticSimulation(el, (snapshot) => {
      setTel(snapshot);
    });
    simRef.current = sim;

    return () => {
      sim.dispose();
      simRef.current = null;
    };
  }, []);

  const handleModeClick = (mode: SimMode) => {
    if (mode === 'ramming') {
      simRef.current?.triggerRammingSurge();
    } else {
      simRef.current?.setMode(mode);
    }
  };

  const handleAudioToggle = () => {
    simRef.current?.toggleAudio();
  };

  const pipClass =
    tel.mode === 'aurora' ? 'vessel-pip aurora' : tel.rammingActive ? 'vessel-pip ramming' : 'vessel-pip';

  return (
    <div className="sim-shell">
      <div ref={hostRef} className="sim-canvas-host" aria-label="Arctic Breaker 3D Simulation Viewport" />

      <div className="hud-layer">
        {/* TOP ROW: Title & Telemetry + Audio */}
        <div className="hud-top-row">
          <section className="glass-panel brand-card">
            <div className="brand-header">
              <span className={pipClass} />
              <h1 className="brand-title">ARCTIC BREAKER</h1>
            </div>
            <div className="brand-sub">Polar Ice Fracture &amp; Aurora Simulation</div>

            <div className="telemetry-grid">
              <div className="tel-cell">
                <span className="tel-label">Speed</span>
                <span className="tel-value">{tel.speedKnots.toFixed(1)} KTS</span>
              </div>
              <div className="tel-cell">
                <span className="tel-label">Reactor</span>
                <span className={tel.rammingActive ? 'tel-value hot' : 'tel-value'}>
                  {tel.reactorOutputPct}%
                </span>
              </div>
              <div className="tel-cell">
                <span className="tel-label">Ice Pack</span>
                <span className="tel-value ice">{tel.iceThicknessM.toFixed(1)} M</span>
              </div>
              <div className="tel-cell">
                <span className="tel-label">Heading</span>
                <span className="tel-value">{String(tel.headingDeg).padStart(3, '0')}°</span>
              </div>
              <div className="tel-cell">
                <span className="tel-label">Bow Pitch</span>
                <span className="tel-value">
                  {tel.pitchDeg >= 0 ? '+' : ''}
                  {tel.pitchDeg.toFixed(1)}°
                </span>
              </div>
              <div className="tel-cell">
                <span className="tel-label">Split Floes</span>
                <span className="tel-value ice">{tel.brokenFloes}</span>
              </div>
            </div>

            {tel.rammingActive && (
              <div className="ridge-banner">
                <span>REACTOR OVERDRIVE // RAMMING</span>
                <span>
                  {tel.ridgeDistanceM !== null ? `RIDGE ${tel.ridgeDistanceM}M` : 'BREACHING'}
                </span>
              </div>
            )}
          </section>

          <div className="top-right-controls">
            <button
              type="button"
              className={tel.audioEnabled ? 'audio-btn active' : 'audio-btn'}
              onClick={handleAudioToggle}
              title="Toggle procedural WebAudio hull rumble & ice cracking (Key M)"
            >
              <span>{tel.audioEnabled ? 'AUDIO ON' : 'AUDIO OFF'}</span>
              <span>[M]</span>
            </button>
          </div>
        </div>

        {/* BOTTOM ROW: Helm Controls + Synchronized Mode Bar */}
        <div className="hud-bottom-row">
          <div className="glass-panel helm-panel">
            <div className="helm-controls-row">
              <div className="helm-btn-group">
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => simRef.current?.adjustThrottle(-0.15)}
                  title="Decrease throttle (S)"
                >
                  −
                </button>
                <span className="helm-readout">THR {tel.throttlePct}%</span>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => simRef.current?.adjustThrottle(0.15)}
                  title="Increase throttle (W)"
                >
                  +
                </button>
              </div>

              <div className="helm-btn-group">
                <button
                  type="button"
                  className="mini-btn"
                  onPointerDown={() => simRef.current?.setHudSteer(1)}
                  onPointerUp={() => simRef.current?.setHudSteer(0)}
                  onPointerLeave={() => simRef.current?.setHudSteer(0)}
                  title="Steer Port (A / Left)"
                >
                  ◄
                </button>
                <span className="helm-readout">
                  RUD {tel.rudderDeg > 0 ? `P${tel.rudderDeg}°` : tel.rudderDeg < 0 ? `S${Math.abs(tel.rudderDeg)}°` : '0°'}
                </span>
                <button
                  type="button"
                  className="mini-btn"
                  onPointerDown={() => simRef.current?.setHudSteer(-1)}
                  onPointerUp={() => simRef.current?.setHudSteer(0)}
                  onPointerLeave={() => simRef.current?.setHudSteer(0)}
                  title="Steer Starboard (D / Right)"
                >
                  ►
                </button>
              </div>
            </div>

            <div className="controls-legend">
              <span>
                <kbd>W</kbd>/<kbd>S</kbd> Throttle
              </span>
              <span>
                <kbd>A</kbd>/<kbd>D</kbd> <kbd>←</kbd>/<kbd>→</kbd> Steer
              </span>
              <span>
                <kbd>Drag</kbd> Orbit · <kbd>Scroll</kbd> Zoom
              </span>
            </div>
          </div>

          <nav className="glass-panel mode-bar" aria-label="Simulation Camera and Environment Modes">
            <button
              type="button"
              className={`mode-btn ${tel.mode === 'dusk' ? 'active-dusk' : ''}`}
              onClick={() => handleModeClick('dusk')}
            >
              <span className="mode-key">1</span>
              <span className="mode-text">
                <span className="mode-name">Golden Dusk</span>
                <span className="mode-desc">Bow-Quarter Ice Cleave</span>
              </span>
            </button>

            <button
              type="button"
              className={`mode-btn ${tel.mode === 'ramming' ? 'active-ramming' : ''}`}
              onClick={() => handleModeClick('ramming')}
            >
              <span className="mode-key">2 / SPACE</span>
              <span className="mode-text">
                <span className="mode-name">Reactor Ram</span>
                <span className="mode-desc">Surge + Pressure Ridge</span>
              </span>
            </button>

            <button
              type="button"
              className={`mode-btn ${tel.mode === 'aurora' ? 'active-aurora' : ''}`}
              onClick={() => handleModeClick('aurora')}
            >
              <span className="mode-key">3</span>
              <span className="mode-text">
                <span className="mode-name">Polar Aurora</span>
                <span className="mode-desc">Night + Searchlights</span>
              </span>
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
};
