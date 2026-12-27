import React, { useEffect, useRef, useState } from 'react';
import { HorologyEngine } from './horology/HorologyEngine';
import { ProjectedCallout, TelemetrySnapshot } from './horology/types';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  exploded: false,
  explodeProgress: 0,
  nocturnal: false,
  timeScale: 1,
  audioEnabled: false,
  powerReserveHours: 56.4,
  beatsPerSecond: 8,
  beatIndex: 0,
  outerAngleDeg: 0,
  midAngleDeg: 0,
  innerAngleDeg: 0,
  balanceAngleDeg: 0,
  partCount: 61,
  hoveredPart: null,
  windingPulse: 0,
};

function accentStroke(accent: ProjectedCallout['accent'], nocturnal: boolean): string {
  if (accent === 'ruby') return '#f43f5e';
  if (accent === 'lume') return '#2ef2d5';
  if (accent === 'steel') return nocturnal ? '#93c5fd' : '#cbd5e1';
  return nocturnal ? '#2ef2d5' : '#dfb082';
}

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HorologyEngine | null>(null);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [callouts, setCallouts] = useState<ProjectedCallout[]>([]);
  const [calloutOpacity, setCalloutOpacity] = useState(0);
  const [hoveredCalloutId, setHoveredCalloutId] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new HorologyEngine(container, {
      onTelemetry: (snap) => setTelemetry(snap),
      onCallouts: (items, opacity) => {
        setCallouts(items);
        setCalloutOpacity(opacity);
      },
    });
    engineRef.current = engine;

    // Bind global window keyboard shortcuts: 1, 2, 3, Space (+ S slow-mo, W wind, M audio)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '1' || e.code === 'Digit1') {
        e.preventDefault();
        engine.setAssembledView();
      } else if (e.key === '2' || e.code === 'Digit2') {
        e.preventDefault();
        engine.setExplodedView(true);
      } else if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        engine.toggleExploded();
      } else if (e.key === '3' || e.code === 'Digit3') {
        e.preventDefault();
        engine.toggleNocturnal();
      } else if (e.key === 's' || e.key === 'S') {
        engine.toggleTimeScale();
      } else if (e.key === 'w' || e.key === 'W') {
        engine.windCrown();
      } else if (e.key === 'm' || e.key === 'M') {
        engine.toggleAudio();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleCalloutHover = (id: string | null) => {
    setHoveredCalloutId(id);
    engineRef.current?.setHoveredCallout(id);
  };

  const reservePct = Math.min(100, Math.max(0, (telemetry.powerReserveHours / 72) * 100));
  const isTick = telemetry.beatIndex % 2 === 0;
  const isSlowMo = telemetry.timeScale < 0.5;

  return (
    <div className={`studio-shell ${telemetry.nocturnal ? 'nocturnal' : ''}`}>
      {/* Three.js Horology Viewport */}
      <div ref={mountRef} className="viewport-canvas" />

      {/* Top Left Luxury Atelier Masthead */}
      <header className="masthead">
        <div className="brand-row">
          <h1 className="brand-title">CHRONO ASTRA</h1>
          <span className="brand-calibre">CAL. CA-01 · {telemetry.partCount} PARTS</span>
        </div>
        <div className="brand-subtitle">
          Tri-Axial Tourbillon Horology Studio // 28,800 VPH Swiss Lever Escapement
        </div>
        {telemetry.hoveredPart && (
          <div className="hover-pill">
            <span className="hover-dot" />
            <span>{telemetry.hoveredPart}</span>
          </div>
        )}
      </header>

      {/* Top Right Live Escapement & Power Reserve Telemetry */}
      <aside className="telemetry-panel" aria-label="Horology Movement Telemetry">
        <div className="tele-row">
          <span className="tele-label">ESCAPEMENT</span>
          <span className="tele-value">
            <span className={`beat-led ${isTick ? 'tick' : ''}`} />
            {isSlowMo ? '0.60 HZ · SLOW-MO' : '4.00 HZ · 28,800 VPH'}
          </span>
        </div>

        <div className="tele-row">
          <span className="tele-label">POWER RESERVE</span>
          <span className="tele-value">
            {telemetry.powerReserveHours.toFixed(1)}h / 72h
          </span>
        </div>
        <div className="reserve-bar-track">
          <div className="reserve-bar-fill" style={{ width: `${reservePct}%` }} />
        </div>

        <div className="axis-strip">
          <div className="axis-cell">
            <span className="axis-k">AXIS 1 · 60s</span>
            <span className="axis-v">{telemetry.outerAngleDeg.toFixed(0).padStart(3, '0')}°</span>
          </div>
          <div className="axis-cell">
            <span className="axis-k">AXIS 2 · 30s</span>
            <span className="axis-v">{telemetry.midAngleDeg.toFixed(0).padStart(3, '0')}°</span>
          </div>
          <div className="axis-cell">
            <span className="axis-k">AXIS 3 · 20s</span>
            <span className="axis-v">{telemetry.innerAngleDeg.toFixed(0).padStart(3, '0')}°</span>
          </div>
        </div>
      </aside>

      {/* Non-Overlapping SVG/HTML CAD Leader-Line Callouts (Exploded View) */}
      {calloutOpacity > 0.02 && callouts.length > 0 && (
        <div className="callout-layer" style={{ opacity: calloutOpacity }}>
          <svg className="callout-svg">
            {callouts.map((c) => {
              if (!c.visible) return null;
              const stroke = accentStroke(c.accent, telemetry.nocturnal);
              const isHovered = hoveredCalloutId === c.id;
              const shelfEdgeX =
                c.side === 'left'
                  ? c.labelX + (window.innerWidth < 960 ? 204 : 244)
                  : c.labelX - (window.innerWidth < 960 ? 204 : 244);

              return (
                <g key={c.id} opacity={isHovered ? 1 : 0.86}>
                  <polyline
                    points={`${c.anchorX},${c.anchorY} ${c.elbowX},${c.elbowY} ${shelfEdgeX},${c.labelY}`}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isHovered ? 2 : 1.2}
                    strokeDasharray={isHovered ? undefined : 'none'}
                  />
                  <circle
                    cx={c.anchorX}
                    cy={c.anchorY}
                    r={isHovered ? 5.5 : 3.8}
                    fill="#090c12"
                    stroke={stroke}
                    strokeWidth={1.8}
                  />
                  <circle cx={c.anchorX} cy={c.anchorY} r={1.6} fill={stroke} />
                </g>
              );
            })}
          </svg>

          {callouts.map((c) => {
            if (!c.visible) return null;
            return (
              <div
                key={c.id}
                className={`callout-card ${c.side} accent-${c.accent}`}
                style={{ left: `${c.labelX}px`, top: `${c.labelY}px` }}
                onMouseEnter={() => handleCalloutHover(c.id)}
                onMouseLeave={() => handleCalloutHover(null)}
              >
                <div className="callout-header">
                  <span className="callout-code">{c.code}</span>
                  <span>{c.title}</span>
                </div>
                <div className="callout-sub">{c.subtitle}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle Orbit & Crown Interaction Hint */}
      <div className="hint-bar">
        Drag to Orbit · Scroll to Zoom · Click 3H Crown to Wind Mainspring
      </div>

      {/* Bottom Synchronized Interactive Studio Control Dock */}
      <nav className="control-dock" aria-label="Horology Studio Modes">
        <button
          type="button"
          className={`dock-btn ${!telemetry.exploded && !telemetry.nocturnal ? 'active' : ''}`}
          onClick={() => engineRef.current?.setAssembledView()}
        >
          <span className="kbd">1</span>
          <span>ASSEMBLED</span>
        </button>

        <button
          type="button"
          className={`dock-btn ${telemetry.exploded ? 'active' : ''}`}
          onClick={() => engineRef.current?.toggleExploded()}
        >
          <span className="kbd">2 / SPACE</span>
          <span>EXPLODED CAD</span>
        </button>

        <button
          type="button"
          className={`dock-btn ${telemetry.nocturnal ? 'active-lume' : ''}`}
          onClick={() => engineRef.current?.toggleNocturnal()}
        >
          <span className="kbd">3</span>
          <span>SUPER-LUMINOVA</span>
        </button>

        <span className="dock-divider" />

        <button
          type="button"
          className={`dock-btn ${isSlowMo ? 'active-ruby' : ''}`}
          onClick={() => engineRef.current?.toggleTimeScale()}
          title="Toggle 1x Real-Time vs 0.15x Macro Slow-Mo"
        >
          <span>{isSlowMo ? '0.15x MACRO SLOW-MO' : '1x REAL-TIME'}</span>
        </button>

        <button
          type="button"
          className="dock-btn"
          onClick={() => engineRef.current?.focusTourbillonMacro()}
          title="Zoom macro lens onto 4 Hz Tri-Axial Tourbillon Escapement"
        >
          <span>TOURBILLON MACRO</span>
        </button>

        <button
          type="button"
          className={`dock-btn ${telemetry.windingPulse > 0.15 ? 'active' : ''}`}
          onClick={() => engineRef.current?.windCrown()}
          title="Wind Mainspring Barrel (+6.5h Reserve)"
        >
          <span>WIND CROWN</span>
        </button>

        <button
          type="button"
          className={`dock-btn ${telemetry.audioEnabled ? 'active-lume' : ''}`}
          onClick={() => engineRef.current?.toggleAudio()}
          title="Toggle Procedural WebAudio 4 Hz Mechanical Tick-Tock"
        >
          <span>{telemetry.audioEnabled ? '4 HZ AUDIO: ON' : '4 HZ AUDIO: OFF'}</span>
        </button>
      </nav>
    </div>
  );
};

export default App;
