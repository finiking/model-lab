import React, { useEffect, useRef, useState } from 'react';
import { initial, startSimulation, type Mode, type Readout } from './simulation';

type Glyph =
  | 'sound'
  | 'mute'
  | 'expand'
  | 'collapse'
  | 'camera'
  | 'layers'
  | 'pulse'
  | 'sliders'
  | 'mouse'
  | 'zoom'
  | 'helm'
  | 'signal'
  | 'compass'
  | 'ship';
function Icon({ name, size = 18 }: { name: Glyph; size?: number }) {
  const paths: Record<Glyph, React.ReactNode> = {
    sound: (
      <>
        <path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M18.5 5a10 10 0 0 1 0 14" />
      </>
    ),
    mute: (
      <>
        <path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6" />
      </>
    ),
    expand: <path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5" />,
    collapse: <path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5" />,
    camera: (
      <>
        <path d="M3 7h4l2-3h6l2 3h4v13H3z" />
        <circle cx="12" cy="13" r="3.5" />
      </>
    ),
    layers: (
      <>
        <path d="m3 8 9-4 9 4-9 4zM3 12l9 4 9-4M3 16l9 4 9-4" />
      </>
    ),
    pulse: <path d="M2 13h4l3-7 4 13 3-9 2 3h4" />,
    sliders: (
      <>
        <path d="M4 7h8m4 0h4M4 17h3m4 0h9" />
        <circle cx="14" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
      </>
    ),
    mouse: (
      <>
        <rect x="6" y="2" width="12" height="20" rx="6" />
        <path d="M12 3v7M7 10h10" />
      </>
    ),
    zoom: (
      <>
        <circle cx="10" cy="10" r="6.5" />
        <path d="m15 15 5 5M7 10h6m-3-3v6" />
      </>
    ),
    helm: (
      <>
        <circle cx="12" cy="12" r="6.8" />
        <circle cx="12" cy="12" r="2" />
        <path d="M12 2v8m0 4v8M2 12h8m4 0h8M5 5l5 5m4 4 5 5M5 19l5-5m4-4 5-5" />
      </>
    ),
    signal: (
      <>
        <path d="M5 18v-3m4 3v-6m4 6V9m4 9V5" />
      </>
    ),
    compass: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m16 7-2.5 6.5L7 17l3-7z" />
      </>
    ),
    ship: (
      <>
        <path d="M2 15l5 4h10l5-6-10 2zM6 14V9h3V6h6v6m1-1h3v3" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
function Brand() {
  return (
    <svg viewBox="0 0 52 52" className="brandmark" aria-hidden="true">
      <path d="M9 1h34l8 8v34l-8 8H9l-8-8V9z" fill="#111e29" stroke="#3a5462" />
      <path d="m7 32 13-21 7 12 5-8 14 23H12l4-6h20l-5-8-5 8-7-11-7 11z" fill="#83d6ed" />
      <path d="m9 42 33-1M11 45h18" stroke="#526f7d" strokeWidth="1" />
    </svg>
  );
}
function ModeArt({ m }: { m: Mode }) {
  return (
    <svg className={'mode-art art' + m} viewBox="0 0 62 54" fill="none" aria-hidden="true">
      <defs>
        <pattern id={'grid' + m} width="9" height="9" patternUnits="userSpaceOnUse">
          <path d="M0 9V0h9" stroke="currentColor" opacity=".12" strokeWidth=".5" />
        </pattern>
      </defs>
      <rect width="62" height="54" fill={'url(#grid' + m + ')'} />
      {m === 1 ? (
        <>
          <circle cx="38" cy="20" r="8" stroke="#e8b571" fill="#c89655" fillOpacity=".18" />
          <path d="m0 38 12-10 7 4 8-10 10 11 7-7 18 12" fill="#284652" stroke="#a5c0c8" />
          <path
            d="m18 33 9-11 4 9 3-2M0 42l21-5 17 3 24-2m-58 8 18-2 15 2m9-2 11-1"
            stroke="#7595a5"
          />
          <path d="M4 19h17M9 16h17" stroke="#dfb878" opacity=".6" />
        </>
      ) : m === 2 ? (
        <>
          <path d="m6 38 11-8 7 5 6-10 6 9 12-5 11 9-22 4z" stroke="#c69575" fill="#483934" />
          <path
            d="m10 24 14-2-5 6 17-7-5 7 20-12M5 30l12-2m9-12 13-4m-1 12 16-8"
            stroke="#eeb48a"
            strokeWidth="1.7"
          />
          <path d="m5 44 17-4 14 5 15-3" stroke="currentColor" />
        </>
      ) : (
        <>
          <path
            d="M2 26C11 3 18 31 28 12S42 28 61 5M0 33C15 4 18 36 30 18S47 32 62 9"
            stroke="#68c9a5"
            strokeWidth="2"
          />
          <path d="M0 30C12 7 17 34 30 14S48 29 62 6" stroke="#9c94c4" />
          <path d="m0 46 15-11 7 6 13-12 11 11 6-5 12 9" stroke="#8aabc0" fill="#25394b" />
          <path d="m8 17 2-6m6 8 1-5m21 1 3-8m9 13 4-8" stroke="#72b3a2" opacity=".7" />
        </>
      )}
    </svg>
  );
}
const modes = [
  { id: 1, name: 'Golden Dusk', sub: 'Bow-quarter camera', view: 'Bow-quarter camera' },
  { id: 2, name: 'Reactor Surge', sub: 'Pressure ridge impact', view: 'Pressure ridge approach' },
  { id: 3, name: 'Polar Night', sub: 'Aurora & searchlights', view: 'Aurora observation' },
] as const;
function Compass({ heading }: { heading: number }) {
  return (
    <svg
      className="compass"
      viewBox="0 0 84 87"
      aria-label={'Heading ' + Math.round(heading) + ' degrees'}
    >
      <g transform="translate(42 42)" fill="none" stroke="#c9e2e9">
        <circle r="31" opacity=".36" />
        <circle r="25" strokeDasharray="1 6.75" opacity=".72" />
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => (
          <path key={a} d="M0-28v4" transform={'rotate(' + a + ')'} opacity=".6" />
        ))}
        <g transform={'rotate(' + heading + ')'}>
          <path d="M0-20 5 5 0 2-5 5z" stroke="none" fill="#a3e4f5" />
          <path d="M0 14 4 5 0 2-4 5z" stroke="none" fill="#7193a0" />
        </g>
      </g>
      <text x="42" y="9" textAnchor="middle" fill="#e8f9ff" fontSize="9">
        N
      </text>
      <text x="42" y="84" textAnchor="middle" fill="#dff2fa" fontSize="9">
        {String(Math.round(heading)).padStart(3, '0')}°
      </text>
    </svg>
  );
}
function ShipPlan({ rudder }: { rudder: number }) {
  return (
    <svg viewBox="0 0 250 76" className="ship-plan" aria-label="Vessel heading schematic">
      <defs>
        <pattern id="sonargrid" width="13" height="13" patternUnits="userSpaceOnUse">
          <path d="M0 13V0h13" fill="none" stroke="#253641" strokeWidth=".75" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="250" height="76" fill="url(#sonargrid)" />
      <g stroke="#324d5b" fill="none" strokeWidth=".7">
        <path d="M0 38h250" strokeDasharray="4 3" />
        <path d="M37 5v65m164-65v65" strokeDasharray="2 4" />
        <path d="m32 12 6-3v6m169-3-6-3v6M42 12h153" />
      </g>
      <g
        transform={'rotate(' + rudder * 6 + ' 124 38)'}
        stroke="#7eafbf"
        strokeWidth="1"
        fill="#203440"
      >
        <path d="m39 33 6-6 82-2 31 1 22 3 22 9-22 9-22 3-31 1-82-2-6-6z" />
        <path
          d="m43 33 6-4 83-2 31 2 17 3 16 6-16 6-17 3-31 2-83-2-6-4z"
          fill="none"
          stroke="#496d7e"
        />
        <g stroke="#91b7c0" fill="#304752">
          <rect x="86" y="28" width="59" height="20" rx="2" />
          <rect x="100" y="31" width="37" height="14" rx="2" />
          <rect x="124" y="29" width="8" height="18" />
          <rect x="92" y="31" width="6" height="4" />
          <rect x="92" y="41" width="6" height="4" />
          <circle cx="116" cy="38" r="3" />
          <path d="M113 38h6m-3-3v6" />
        </g>
        <circle cx="63" cy="38" r="7" fill="none" />
        <path d="M61 34v8m4-8v8m-4-4h4M151 32h12m-12 12h12m7-9 10 3-10 3z" fill="none" />
        <path d="M47 29v17m31-16v16" />
      </g>
      <text x="6" y="67">
        AFT
      </text>
      <text x="225" y="67">
        FWD
      </text>
    </svg>
  );
}
function Trace({ data, index }: { data: number[]; index: number }) {
  const points = data.map((x, i) => [
    (i * 100) / (data.length - 1),
    30 - Math.max(1, Math.min(28, x)),
  ]);
  const d = points
    .map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1))
    .join(' ');
  return (
    <svg className="trace" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={'trace' + index} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".23" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0 12h100M0 23h100"
        stroke="currentColor"
        strokeOpacity=".12"
        strokeDasharray="2 3"
      />
      <path d={d + ' L100 32H0Z'} fill={'url(#trace' + index + ')'} />
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
export default function App() {
  const mount = useRef<HTMLDivElement>(null),
    engine = useRef<ReturnType<typeof startSimulation> | null>(null);
  const [mode, setMode] = useState<Mode>(1),
    [data, setData] = useState(initial),
    [keys, setKeys] = useState(new Set<string>()),
    [audio, setAudio] = useState(false),
    [full, setFull] = useState(false),
    [error, setError] = useState('');
  const traces = useRef<number[][]>(Array.from({ length: 4 }, () => Array(36).fill(0)));
  const first = useRef(true);
  useEffect(() => {
    if (!mount.current) return;
    const update = (v: Readout) => {
      const values = [v.speed * 1.35, v.output * 0.26, v.thickness * 7, v.load * 0.39];
      values.forEach((n, i) => {
        if (first.current) traces.current[i].fill(n);
        traces.current[i].push(n);
        traces.current[i].shift();
      });
      first.current = false;
      setData(v);
    };
    try {
      engine.current = startSimulation(mount.current, update, setMode, setKeys);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The 3D renderer could not start.');
    }
    const restore = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFull(false);
    };
    window.addEventListener('keydown', restore);
    return () => {
      engine.current?.dispose();
      window.removeEventListener('keydown', restore);
    };
  }, []);
  const md = modes[mode - 1],
    hdg = String(Math.round(data.heading) % 360).padStart(3, '0');
  const control = (k: string, label: string) => (
    <button
      className={'key-button ' + (keys.has(k) ? 'pressed' : '')}
      aria-label={label}
      title={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        engine.current?.control(k, true);
      }}
      onPointerUp={() => engine.current?.control(k, false)}
      onPointerCancel={() => engine.current?.control(k, false)}
      onClick={(e) => {
        if (e.detail === 0) {
          engine.current?.control(k, true);
          window.setTimeout(() => engine.current?.control(k, false), 140);
        }
      }}
    >
      {k.toUpperCase()}
    </button>
  );
  const dms = (value: number, pad: number) => {
    const arc = Math.floor(Math.abs(value) * 3600);
    return (
      String(Math.floor(arc / 3600)).padStart(pad, '0') +
      '° ' +
      String(Math.floor(arc / 60) % 60).padStart(2, '0') +
      '′ ' +
      String(arc % 60).padStart(2, '0') +
      '″'
    );
  };
  const lat = dms(data.latitude, 2) + ' N',
    lon = dms(data.longitude, 3) + ' E';
  return (
    <div className={full ? 'app expanded' : 'app'}>
      <header className="masthead">
        <div className="identity">
          <Brand />
          <div>
            <h1>
              ARCTIC BREAKER<span className="brand-slash"> // </span>
            </h1>
            <p>Polar ice fracture &amp; aurora simulation</p>
          </div>
        </div>
        <div className="head-tools">
          <span className="online">
            <i className="status-dot" />
            System online
          </span>
          <span className="tool-divider" />
          <button
            className={'icon-button ' + (audio ? 'on' : '')}
            aria-label={audio ? 'Mute engine audio' : 'Enable engine audio'}
            title={audio ? 'Mute engine audio' : 'Enable engine audio'}
            aria-pressed={audio}
            onClick={() => {
              if (engine.current) setAudio(engine.current.audio());
            }}
          >
            <Icon name={audio ? 'sound' : 'mute'} />
          </button>
          <button
            className="icon-button"
            aria-label={full ? 'Restore console' : 'Expand viewport'}
            title={full ? 'Restore console' : 'Expand viewport'}
            onClick={() => setFull(!full)}
          >
            <Icon name={full ? 'collapse' : 'expand'} />
          </button>
        </div>
      </header>
      <main className="workspace">
        <section className="visual-panel panel" aria-label="Simulation viewport">
          <div className="panel-heading">
            <div>
              <Icon name="camera" />
              <h2>Exterior feed</h2>
            </div>
            {full && (
              <nav className="expanded-modes" aria-label="Simulation modes">
                {modes.map((m) => (
                  <button
                    key={m.id}
                    aria-pressed={mode === m.id}
                    onClick={() => engine.current?.select(m.id)}
                  >
                    {m.name}
                  </button>
                ))}
              </nav>
            )}
            <span className="feed-meta">
              <b />
              Live render
            </span>
          </div>
          <div className={'viewport mode-' + mode}>
            <div
              ref={mount}
              className="three-view"
              role="img"
              aria-label="Interactive 3D icebreaker sailing through Arctic pack ice"
            />
            {error && (
              <div className="error">
                3D viewport unavailable
                <br />
                {error}
              </div>
            )}
            <div className="overlay">
              <i className="corner tl" />
              <i className="corner tr" />
              <i className="corner bl" />
              <i className="corner br" />
              <div className="geo-tag">
                <span className="coord-cross">⌖</span>
                {lat}
                <span className="coord-div" /> {lon}
              </div>
              <div className="view-id">
                EXT <span>/</span> 0{mode}
              </div>
              <div className="scene-foot">
                <div className="scene-kicker">
                  <i />
                  CAM 0{mode}
                  <span>/</span>
                  {md.view}
                </div>
                <h3>{md.name}</h3>
              </div>
              <Compass heading={data.heading} />
            </div>
          </div>
        </section>
        <aside className="side">
          <section className="panel modes-panel">
            <div className="panel-heading">
              <div>
                <Icon name="layers" />
                <h2>Simulation modes</h2>
              </div>
            </div>
            <div className="mode-list">
              {modes.map((m) => (
                <button
                  key={m.id}
                  className={'mode-btn ' + (mode === m.id ? 'selected' : '')}
                  aria-pressed={mode === m.id}
                  onClick={() => engine.current?.select(m.id)}
                  title={
                    m.id === 2 ? 'Trigger ramming surge (2 or Space)' : m.name + ' (' + m.id + ')'
                  }
                >
                  <ModeArt m={m.id} />
                  <span className="mode-copy">
                    <strong>{m.name}</strong>
                    <small>
                      {m.id === 2 && mode === 2
                        ? 'Maximum thrust · ' + Math.ceil(data.surge) + 's'
                        : m.sub}
                    </small>
                  </span>
                  <kbd>{m.id}</kbd>
                </button>
              ))}
            </div>
          </section>
          <section className="panel vessel-panel">
            <div className="panel-heading">
              <div>
                <Icon name="sliders" />
                <h2>Vessel control</h2>
              </div>
            </div>
            <div className="vessel-content">
              <div className="vessel-name">
                <div>
                  <span className="tiny-label">Nuclear icebreaker</span>
                  <strong>NSV Polaris</strong>
                </div>
                <span className="id-plate">NSV–07</span>
              </div>
              <ShipPlan rudder={data.rudder} />
              <div className="control-line">
                <span>Reactor throttle</span>
                <strong>
                  {Math.round(data.power)}
                  <small>%</small>
                </strong>
              </div>
              <div
                className="throttle-meter"
                role="meter"
                aria-label="Reactor throttle"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(data.power)}
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <i key={i} className={i < Math.round(data.power * 0.24) ? 'hot' : ''} />
                ))}
              </div>
              <div className="rudder-display">
                <div className="rudder-caption">
                  <span>Rudder angle</span>
                  <b>
                    {data.rudder > 0.01 ? 'P ' : data.rudder < -0.01 ? 'S ' : ''}
                    {String(Math.round(Math.abs(data.rudder) * 35)).padStart(2, '0')}°
                  </b>
                </div>
                <div className="rudder-track">
                  <span className="zero-tick" />
                  <i style={{ left: 50 - data.rudder * 48 + '%' }} />
                </div>
              </div>
              <div className="key-rows">
                <div>
                  <span>Throttle</span>
                  <section>
                    {control('w', 'Increase throttle')}
                    {control('s', 'Decrease throttle')}
                  </section>
                </div>
                <div>
                  <span>Steering</span>
                  <section>
                    {control('a', 'Steer port')}
                    {control('d', 'Steer starboard')}
                  </section>
                </div>
                <div>
                  <span>Ramming surge</span>
                  <button
                    className={'space-key ' + (mode === 2 ? 'pressed' : '')}
                    onClick={() => engine.current?.select(2)}
                  >
                    Space
                  </button>
                </div>
              </div>
            </div>
          </section>
        </aside>
        <section className="panel telemetry">
          <div className="panel-heading">
            <div>
              <Icon name="pulse" />
              <h2>Vessel telemetry</h2>
            </div>
            <span className="light-meta">
              <i />
              Real-time
            </span>
          </div>
          <div className="metrics">
            {[
              ['Vessel speed', data.speed.toFixed(1), 'kn'],
              ['Reactor output', Math.round(data.output), '%'],
              ['Ice thickness', data.thickness.toFixed(1), 'm'],
              ['Hull load', Math.round(data.load), '%'],
            ].map(([label, value, unit], i) => (
              <div className={'metric metric-' + i} key={label}>
                <div className="metric-label">{label}</div>
                <div className="metric-data">
                  <strong>{value}</strong>
                  <small>{unit}</small>
                  <Trace data={traces.current[i]} index={i} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <div className="footer-left">
          <i className="status-dot" />
          Simulation running
          <span className="footer-rule" />
          <span className="fps">{data.fps} FPS</span>
        </div>
        <div className="footer-location">
          <Icon name="compass" size={13} />
          Svalbard sector<span>/</span> HDG {hdg}°
        </div>
        <div className="footer-help">
          <span>
            <Icon name="mouse" size={13} />
            Drag to orbit
          </span>
          <span>
            <Icon name="zoom" size={13} />
            Scroll to zoom
          </span>
        </div>
      </footer>
    </div>
  );
}
