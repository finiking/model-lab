import React, { useEffect, useRef, useState } from 'react';
import { mountWorld, type Runtime } from './engine';
import { ink, palettes } from './palettes';
import './style.css';

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    sound: (
      <>
        <path d='M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14' />
      </>
    ),
    mute: (
      <>
        <path d='M3 9h4l5-4v14l-5-4H3zM16.5 9l5 6m0-6-5 6' />
      </>
    ),
    full: <path d='M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5' />,
    exit: <path d='M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5' />,
    palette: (
      <>
        <path d='M20.8 11.1c0 2.5-2.1 3.6-4.3 3.4-2.6-.3-3.5.5-2.5 2.5.9 2-1.1 3.8-3.8 3.2a9 9 0 1 1 10.6-9.1Z' />
        <circle cx='7.4' cy='12' r='.8' />
        <circle cx='8.4' cy='7.6' r='.8' />
        <circle cx='12.9' cy='6.8' r='.8' />
        <circle cx='16.3' cy='9.1' r='.8' />
      </>
    ),
    split: (
      <>
        <rect x='3' y='5' width='18' height='14' rx='1.4' />
        <path d='M11 5v14M4 11l5-5m-5 10 6-6' />
      </>
    ),
    chevron: <path d='m6 14 6-6 6 6' />,
    mouse: (
      <>
        <rect x='6' y='2.5' width='12' height='19' rx='6' />
        <path d='M12 5v4' />
      </>
    ),
    zoom: (
      <>
        <path d='M12 3v18m-4-14 4-4 4 4m-8 10 4 4 4-4' />
      </>
    ),
    check: <path d='m5 12 4 4L19 6' />,
    grip: (
      <>
        <path d='m8 8-4 4 4 4m8-8 4 4-4 4M12 5v14' />
      </>
    ),
    layers: (
      <>
        <path d='m3 15 10-8 8 2-10 8-8-2Zm0 4 8 2 10-8M4 11l9-8 8 2' />
      </>
    ),
    location: (
      <>
        <path d='m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z' />
      </>
    ),
    brush: (
      <>
        <path d='m10.5 13.5 9.8-10.3c1.3-1.1 2-.4 1.2.9l-8.2 12M11 14c-4.5-.7-4.3 3.5-7.5 5.8 3.6.5 8.2.3 9-3.9Z' />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox='0 0 24 24'
      stroke='currentColor'
      strokeWidth='1.45'
      fill='none'
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden='true'
    >
      {paths[name]}
    </svg>
  );
}
function Seal() {
  return (
    <svg className='seal' viewBox='0 0 48 48' aria-hidden='true'>
      <path fill='#ae5139' d='M3 3 44 2l1 41-41 2Z' />
      <g fill='none' stroke='#f8ebd1' strokeLinecap='round'>
        <path
          d='M7 33c8 3 11-5 19-2s11 0 15-1M7 37c9 3 12-4 20-2s10 0 14-1M9 40c8 1 13-3 19-1'
          strokeWidth='1.4'
        />
        <path d='m8 29 8-3 6-7 7 4 12-1M9 31l9-4 5-4 6 2 11-1' strokeWidth='1.3' />
        <path d='M21 17a8.7 8.7 0 0 1 17 3m-15-3a6.6 6.6 0 0 1 13.2 2M9 13l6-2m-6 6 9-2m17-7 2-2m-8 1V5' />
        <circle cx='29.5' cy='18.6' r='4.5' fill='#f9dfaa' stroke='none' />
      </g>
    </svg>
  );
}
const roman = ['I', 'II', 'III', 'IV'];
function Swatch({ index }: { index: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = el.getContext('2d')!;
    const colors = palettes[index].colors;
    let seed = 124 + index;
    const r = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
    const W = 138, H = 80;
    c.clearRect(0, 0, W, H);
    c.save();
    c.beginPath();
    c.moveTo(6, 5);
    for (let x = 5; x <= 135; x += 2) c.lineTo(x, 4 + r() * 3);
    for (let y = 5; y < 76; y += 2) c.lineTo(132 + r() * 5, y);
    for (let x = 135; x > 3; x -= 2) c.lineTo(x, 76 - r() * 3);
    for (let y = 76; y >= 3; y -= 2) c.lineTo(3 + r() * 5, y);
    c.clip();
    const g = c.createLinearGradient(0, 0, 0, H * .65);
    g.addColorStop(0, colors[ink.sky]);
    g.addColorStop(.58, colors[ink.haze]);
    g.addColorStop(1, colors[ink.horizon]);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = colors[ink.sun];
    c.beginPath();
    c.arc(34, 29, 9, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = colors[ink.sea];
    c.fillRect(0, 45, W, 40);
    c.fillStyle = colors[ink.pine];
    c.beginPath();
    c.moveTo(20, 78);
    c.bezierCurveTo(65, 48, 66, 61, 88, 37);
    c.quadraticCurveTo(108, 35, 138, 23);
    c.lineTo(138, 80);
    c.fill();
    for (let i = 0; i < 770; i++) {
      const x = r() * W, y = r() * H, h = 81 - x * .41 + 3 * Math.sin(x * .12);
      let col = y > h
        ? (r() > .45 ? ink.wheat : ink.grass)
        : y > 45
        ? (r() > .5 ? ink.foam : ink.seaLight)
        : r() > .5
        ? ink.cloudLight
        : ink.cloud;
      c.strokeStyle = colors[col];
      c.globalAlpha = .14 + r() * .48;
      c.lineWidth = .55 + r() * 2.6;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 3, y - 1.3, x + 4 + r() * 11, y - r() * 3);
      c.stroke();
    }
    c.restore();
  }, [index]);
  return <canvas width='138' height='80' ref={ref} aria-hidden='true' />;
}
function Compass({ angle }: { angle: number }) {
  return (
    <div className='compass' aria-label='Heading compass'>
      <svg viewBox='0 0 80 80'>
        <g transform={`rotate(${angle} 40 40)`}>
          <circle
            cx='40'
            cy='40'
            r='24.2'
            stroke='currentColor'
            strokeOpacity='.43'
            fill='none'
            strokeWidth='.75'
          />
          {Array.from({ length: 32 }, (_, i) => (
            <path
              key={i}
              d={`M40 17v${i % 4 === 0 ? 4 : 1.8}`}
              stroke='currentColor'
              strokeWidth='.9'
              transform={`rotate(${i * 11.25} 40 40)`}
            />
          ))}
          <g fill='currentColor' fontFamily='Georgia,serif' textAnchor='middle' fontSize='9.5'>
            <text x='40' y='11.5'>N</text>
            <text x='40' y='75'>S</text>
            <text x='7' y='43.3'>W</text>
            <text x='73' y='43.3'>E</text>
          </g>
          <path
            d='m40 19 3.8 17.3L59 40l-15.2 3.7L40 61l-3.7-17.3L21 40l15.3-3.7Z'
            fill='#f9e8c8'
            stroke='currentColor'
            strokeWidth='.75'
          />
          <path d='m40 19 0 21-3.7-3.7Z' fill='#ab513c' />
          <path d='M40 40v21l3.8-17.3Zm0 0h19l-15.2-3.7Zm0 0H21l15.3 3.7Z' fill='currentColor' />
          <circle cx='40' cy='40' r='2.7' fill='#a95a43' />
        </g>
      </svg>
    </div>
  );
}
function useAmbience() {
  const ctx = useRef<AudioContext | null>(null);
  const [sound, setSound] = useState(false);
  useEffect(() =>
    () => {
      if (ctx.current) void ctx.current.close();
    }, []);
  async function toggle() {
    if (!ctx.current) {
      const ac = new AudioContext();
      ctx.current = ac;
      const b = ac.createBuffer(1, ac.sampleRate * 6, ac.sampleRate), a = b.getChannelData(0);
      let f = 0;
      for (let i = 0; i < a.length; i++) {
        f = (f + (Math.random() - .5) * .056) / 1.022;
        a[i] = f * 2.6;
      }
      const src = ac.createBufferSource(),
        lp = ac.createBiquadFilter(),
        vol = ac.createGain(),
        lfo = ac.createOscillator(),
        lfoGain = ac.createGain();
      src.buffer = b;
      src.loop = true;
      lp.type = 'lowpass';
      lp.frequency.value = 720;
      vol.gain.value = .24;
      lfo.frequency.value = .088;
      lfoGain.gain.value = .1;
      lfo.connect(lfoGain).connect(vol.gain);
      src.connect(lp).connect(vol).connect(ac.destination);
      src.start();
      lfo.start();
    }
    const ac = ctx.current;
    if (sound) await ac.suspend();
    else await ac.resume();
    setSound(!sound);
  }
  return { sound, toggle };
}
export default function App() {
  const host = useRef<HTMLDivElement>(null),
    runtime = useRef<Runtime | null>(null),
    viewport = useRef<HTMLDivElement>(null);
  const [palette, setPalette] = useState(1),
    [brush, setBrush] = useState(.64),
    [split, setSplit] = useState(false),
    [curtain, setCurtain] = useState(.5),
    [open, setOpen] = useState(() => window.innerWidth > 620),
    [strokes, setStrokes] = useState(0),
    [place, setPlace] = useState('The Western Cape'),
    [angle, setAngle] = useState(-2),
    [full, setFull] = useState(false),
    [err, setErr] = useState(''),
    [notice, setNotice] = useState('');
  const { sound, toggle } = useAmbience();
  const state = useRef({ palette, brush, split, curtain });
  state.current = { palette, brush, split, curtain };
  useEffect(() => {
    if (!host.current) return;
    try {
      const app = mountWorld(host.current, (n) => setStrokes(n), (name, a) => {
        setPlace(name);
        setAngle(Math.round(a));
      });
      runtime.current = app;
      app.settings(state.current);
      return () => app.dispose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'WebGL could not start.');
    }
  }, []);
  useEffect(() => {
    runtime.current?.settings({ palette, brush, split, curtain });
  }, [palette, brush, split, curtain]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (/^[1-4]$/.test(e.key)) {
        setPalette(Number(e.key) - 1);
        e.preventDefault();
      }
      if (e.code === 'KeyV' || e.key.toLowerCase() === 'v') {
        setSplit((v) => !v);
        e.preventDefault();
      }
    };
    const change = () => setFull(!!document.fullscreenElement);
    window.addEventListener('keydown', key);
    document.addEventListener('fullscreenchange', change);
    return () => {
      window.removeEventListener('keydown', key);
      document.removeEventListener('fullscreenchange', change);
    };
  }, []);
  const setCut = (e: React.PointerEvent) => {
    const r = viewport.current!.getBoundingClientRect();
    setCurtain(Math.min(.96, Math.max(.04, (e.clientX - r.left) / r.width)));
  };
  const format = new Intl.NumberFormat('en-US');
  const actual = strokes;
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setNotice('Fullscreen is unavailable in this browser view.');
    }
  };
  return (
    <div className='app'>
      <header>
        <div className='brand'>
          <Seal />
          <h1>Impasto Cape</h1>
          <span className='brand-divider' />
          <span className='tagline'>Walkable Oil-Painting World</span>
        </div>
        <div className='header-actions'>
          <span className='live'>
            <i />
            {strokes ? 'World live' : 'Loading'}
          </span>
          <span className='action-divider' />
          <button
            className='icon-btn'
            title={sound ? 'Mute ambience' : 'Enable coastal ambience'}
            aria-label={sound ? 'Mute ambience' : 'Enable coastal ambience'}
            aria-pressed={sound}
            onClick={() =>
              void toggle().catch(() => setNotice('Audio is unavailable in this browser view.'))}
          >
            <Icon name={sound ? 'sound' : 'mute'} />
          </button>
          <button
            className='icon-btn'
            title={full ? 'Exit fullscreen' : 'Enter fullscreen'}
            aria-label={full ? 'Exit fullscreen' : 'Enter fullscreen'}
            onClick={() => void toggleFull()}
          >
            <Icon name={full ? 'exit' : 'full'} />
          </button>
        </div>
      </header>
      <main ref={viewport} className={`view palette-${palette}`}>
        <div className='world' ref={host} />
        <div className='location'>
          <div className='plate'>
            <span className='tiny-diamond' /> Field study <b /> Plate {roman[palette]}
          </div>
          <h2>{place}</h2>
          <div className='coordinates'>
            50° 06′ N <i>·</i> 05° 42′ W
          </div>
        </div>
        <Compass angle={angle} />
        {split && (
          <>
            <div className='wipe-tags'>
              <span>Raw wireframe</span>
              <span>Painted impasto</span>
            </div>
            <div className='curtain' style={{ left: `${curtain * 100}%` }}>
              <button
                role='slider'
                aria-label='Wireframe curtain position'
                aria-valuemin={4}
                aria-valuemax={96}
                aria-valuenow={Math.round(curtain * 100)}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setCut(e);
                }}
                onPointerMove={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) setCut(e);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    e.preventDefault();
                    e.stopPropagation();
                    setCurtain((p) =>
                      Math.max(.04, Math.min(.96, p + (e.key === 'ArrowLeft' ? -.02 : .02)))
                    );
                  }
                }}
              >
                <Icon name='grip' size={21} />
              </button>
            </div>
          </>
        )}
        <section className={'paintbox ' + (open ? '' : 'closed')} aria-label='Painter’s palette'>
          <button className='panel-head' onClick={() => setOpen(!open)} aria-expanded={open}>
            <span className='panel-icon'>
              <Icon name='palette' size={20} />
            </span>
            <span>Painter’s palette</span>
            <span className={'expand ' + (open ? '' : 'flip')}>
              <Icon name='chevron' size={15} />
            </span>
          </button>
          {open && (
            <div className='panel-content'>
              <div className='field-label'>
                <span>Master palette</span>
                <span className='plate-count'>
                  0{palette + 1}
                  <i>/ 04</i>
                </span>
              </div>
              <div className='swatches'>
                {palettes.map((p, i) => (
                  <button
                    key={p.name}
                    aria-label={`${i + 1}. ${p.name}`}
                    title={`${i + 1} · ${p.name}`}
                    aria-pressed={i === palette}
                    className={'swatch ' + (i === palette ? 'chosen' : '')}
                    onClick={() => setPalette(i)}
                  >
                    <Swatch index={i} />
                    <span className='swatch-no'>{i + 1}</span>
                  </button>
                ))}
              </div>
              <div className='palette-name' aria-live='polite'>{palettes[palette].name}</div>
              <div className='brush-control'>
                <label htmlFor='brush'>Brush thickness</label>
                <output htmlFor='brush'>
                  {Math.round(brush * 100)}
                  <small>%</small>
                </output>
                <input
                  id='brush'
                  aria-label='Brush thickness / stroke density'
                  type='range'
                  min='10'
                  max='100'
                  value={Math.round(brush * 100)}
                  style={{ '--fill': `${(brush * 100 - 10) / .9}%` } as React.CSSProperties}
                  onChange={(e) => setBrush(+e.target.value / 100)}
                />
              </div>
              <div className='split-row'>
                <Icon name='split' size={16} />
                <span>Wireframe split</span>
                <kbd>V</kbd>
                <button
                  className={'switch ' + (split ? 'on' : '')}
                  role='switch'
                  aria-checked={split}
                  aria-label='Wireframe split'
                  onClick={() => setSplit((s) => !s)}
                >
                  <i />
                </button>
              </div>
              {split && (
                <input
                  type='range'
                  aria-label='Split curtain position'
                  min='4'
                  max='96'
                  value={Math.round(curtain * 100)}
                  style={{ '--fill': `${curtain * 100}%` } as React.CSSProperties}
                  onChange={(e) => setCurtain(+e.target.value / 100)}
                />
              )}
            </div>
          )}
        </section>
        <div className='touch-controls'>
          <div
            className='stick'
            aria-label='Movement joystick'
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const r = e.currentTarget.getBoundingClientRect();
              runtime.current?.motion(
                (e.clientX - r.left - r.width / 2) / 28,
                (e.clientY - r.top - r.height / 2) / 28,
              );
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const r = e.currentTarget.getBoundingClientRect();
              runtime.current?.motion(
                (e.clientX - r.left - r.width / 2) / 28,
                (e.clientY - r.top - r.height / 2) / 28,
              );
            }}
            onPointerUp={() => runtime.current?.motion(0, 0)}
            onPointerCancel={() => runtime.current?.motion(0, 0)}
          >
            ✥
          </div>
          <button onPointerDown={() => runtime.current?.jump()}>Jump</button>
        </div>
        {notice && (
          <button
            className='notice'
            role='status'
            aria-label='Dismiss message'
            onClick={() => setNotice('')}
          >
            {notice} ×
          </button>
        )}
        {(!strokes || err) && (
          <div className='loading'>
            {err ? `Unable to open the world. ${err}` : 'Preparing the cape…'}
          </div>
        )}
      </main>
      <footer>
        <span className='touch-hint'>Drag to orbit · Use joystick to walk</span>
        <div className='controls'>
          <span className='move-keys'>
            <span className='keyset'>{'WASD'.split('').map((s) => <kbd key={s}>{s}</kbd>)}</span>Move
          </span>
          <span>
            <kbd>Shift</kbd>Sprint
          </span>
          <span>
            <kbd>Space</kbd>Jump
          </span>
          <i />
          <span>
            <Icon name='mouse' size={15} />Drag to orbit
          </span>
          <span>
            <Icon name='zoom' size={14} />Scroll to zoom
          </span>
        </div>
        <div className='stroke-count'>
          <Icon name='layers' size={15} />
          <span>{format.format(actual)} strokes</span>
        </div>
      </footer>
    </div>
  );
}
