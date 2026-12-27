import { useEffect, useRef, useState } from 'react';
import { createScene, type SceneReadout, type Mode, type Light } from './scene';
import { OceanAudio } from './audio';
import { Icon, Logo, WhalePlate } from './icons';
import './style.css';

interface Showcase {
  setCameraPreset: (m: Mode) => void;
  setLightingMode: (l: Light) => void;
  triggerSonar: () => void;
  setMuted: (value: boolean) => void;
}
declare global {
  interface Window {
    __biolumeAbyss?: Showcase;
  }
}
const modes = [
  { name: '悬浮海缸全景', en: 'Gallery overview', icon: 'cube' },
  { name: '潜入水下伴游', en: 'Underwater dive', icon: 'dive' },
  { name: '午夜深渊荧光', en: 'Midnight abyss', icon: 'moon' },
  { name: '四层深海剖面拆解', en: 'Ecosystem strata', icon: 'strata' },
];
const moods: { id: Light; cn: string; full: string; icon: string }[] = [
  { id: 'sunlit', cn: '日光', full: '日光透光带', icon: 'sun' },
  { id: 'twilight', cn: '黄昏', full: '黄昏海面', icon: 'dusk' },
  { id: 'abyss', cn: '午夜', full: '午夜深渊', icon: 'moon' },
];
const cad = [
  ['0 M', '表层波浪与丁达尔光'],
  ['OPTICS', '水面折射'],
  ['−120 M', '透光带座头鲸与鱼群'],
  ['SCHOOL', '沙丁鱼群'],
  ['−600 M', '暮光带发光水母群'],
  ['MEDUSAE', '水母辐射管'],
  ['−2000 M', '深渊热液与科考潜艇'],
  ['VENT', '热液喷口'],
];
function Readouts({ data }: { data: SceneReadout | null }) {
  if (!data || data.points.length !== 8) return null;
  const width = window.innerWidth,
    height = window.innerHeight,
    mini = width < 760;
  const left = mini ? 10 : width * 0.23,
    right = mini ? width - 10 : Math.min(width * 0.788, width - 240),
    space = mini ? 32 : 48;
  const adjusted = data.points.map((p) => p.y);
  for (let side = 0; side < 2; side++) {
    for (let i = side; i < 8; i += 2)
      adjusted[i] = Math.max(i < 2 ? (mini ? 140 : 116) : adjusted[i - 2] + space, adjusted[i]);
    const overflow = Math.max(0, adjusted[6 + side] - (height - (mini ? 224 : 89)));
    for (let i = side; i < 8; i += 2) adjusted[i] -= overflow;
  }
  return (
    <svg className="cad" style={{ opacity: data.split }} aria-hidden="true">
      {data.points.map((p, i) => {
        const a = i % 2 === 0,
          anchor = a ? left : right,
          y = adjusted[i],
          edge = anchor + (a ? 1 : -1) * (mini ? 73 : 96);
        return (
          <g key={i}>
            <path d={`M${p.x} ${p.y} L${edge} ${y} H${anchor}`} />
            <circle cx={p.x} cy={p.y} r="2.3" />
            <text x={anchor} y={y - 17} textAnchor={a ? 'start' : 'end'}>
              {cad[i][0]}
            </text>
            <text className="cad-cn" x={anchor} y={y - 4} textAnchor={a ? 'start' : 'end'}>
              {cad[i][1]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
export default function App() {
  const host = useRef<HTMLDivElement>(null),
    api = useRef<Showcase | null>(null),
    currentMode = useRef<Mode>(1),
    mutedRef = useRef(false),
    lastPulse = useRef(0),
    readout = useRef<HTMLSpanElement>(null),
    tag = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>(1),
    [light, setLight] = useState<Light>('sunlit'),
    [muted, setMute] = useState(false),
    [full, setFull] = useState(false),
    [pulsing, setPulsing] = useState(false),
    [data, setData] = useState<SceneReadout | null>(null),
    [error, setError] = useState('');
  useEffect(() => {
    const audio = new OceanAudio();
    let timer = 0;
    function notify(seconds: number) {
      lastPulse.current++;
      if (readout.current) readout.current.textContent = String(lastPulse.current).padStart(2, '0');
      audio.ping();
      setPulsing(true);
      clearTimeout(timer);
      timer = window.setTimeout(() => setPulsing(false), seconds * 1000);
    }
    let scene: ReturnType<typeof createScene>;
    try {
      scene = createScene(host.current!, notify, (d) => {
        if (currentMode.current === 4) setData(d);
        if (tag.current) {
          tag.current.style.left = d.whaleX + 'px';
          tag.current.style.top = d.whaleY + 'px';
        }
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      throw e;
    }
    const helper: Showcase = {
      setCameraPreset: (m) => {
        if (![1, 2, 3, 4].includes(m)) return;
        currentMode.current = m;
        setMode(m);
        setData(null);
        scene.preset(m);
        const l = m === 3 ? 'abyss' : 'sunlit';
        setLight(l);
        scene.light(l);
      },
      setLightingMode: (l) => {
        if (!moods.some((m) => m.id === l)) return;
        setLight(l);
        scene.light(l);
      },
      triggerSonar: scene.pulse,
      setMuted: (v) => {
        mutedRef.current = v;
        setMute(v);
        audio.setMuted(v);
      },
    };
    window.__biolumeAbyss = api.current = helper;
    function unlock() {
      if (!mutedRef.current) audio.setMuted(false);
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    }
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    function key(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
      const digit = e.key || e.code.replace(/^(?:Digit|Numpad)/, '');
      if (/^[1-4]$/.test(digit)) {
        helper.setCameraPreset(Number(digit) as Mode);
        e.preventDefault();
      } else if (e.code === 'Space' || e.key === ' ') {
        helper.triggerSonar();
        e.preventDefault();
      } else if (e.code === 'KeyM' || e.key.toLowerCase() === 'm') {
        helper.setMuted(!mutedRef.current);
        e.preventDefault();
      }
    }
    const fullscreenChange = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fullscreenChange);
    window.addEventListener('keydown', key);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('keydown', key);
      document.removeEventListener('fullscreenchange', fullscreenChange);
      delete window.__biolumeAbyss;
      scene.dispose();
      audio.dispose();
    };
  }, []);
  function toggleFull() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  }
  return (
    <main className={`app mode-${mode} light-${light}`}>
      <div className="atmosphere" />
      <div ref={host} className="viewport" />
      <div className="grain" />
      <header className="topbar">
        <div className="brand">
          <Logo />
          <div>
            <strong>PELAGIC</strong>
            <small>OBSERVATORY</small>
          </div>
        </div>
        <span className="header-divider" />
        <div className="station">深海生态观测站</div>
        <div className="header-end">
          <span className="online">
            <i /> SYSTEM ONLINE
          </span>
          <span className="header-divider" />
          <button
            className="icon-button"
            title={muted ? '开启声景 (M)' : '静音 (M)'}
            aria-label={muted ? '开启声景' : '静音'}
            aria-pressed={!muted}
            onClick={() => api.current?.setMuted(!muted)}
          >
            <Icon name={muted ? 'mute' : 'audio'} size={18} />
          </button>
          <button
            className="icon-button"
            aria-label={full ? '退出全屏' : '全屏'}
            title={full ? '退出全屏' : '全屏'}
            onClick={toggleFull}
          >
            <Icon name={full ? 'collapse' : 'expand'} size={17} />
          </button>
        </div>
      </header>
      <section className="exhibit">
        <div className="eyebrow">
          <b /> INTERACTIVE EXHIBIT <i>/</i> 001
        </div>
        <h1>
          BIOLUME
          <br />
          <em>ABYSS</em>
          <span className="title-stop">.</span>
        </h1>
        <h2>悬浮深海海洋生态立方体</h2>
        <div className="depth-range">
          <span /> 0 — 2,000 M <span />
        </div>
      </section>
      <section className="specimen">
        <div className="section-label">
          <b /> 焦点物种 <span>SPECIMEN</span>
        </div>
        <WhalePlate />
        <div className="specimen-title">
          <strong>座头鲸</strong>
          <span>CETACEA</span>
        </div>
        <p>Megaptera novaeangliae</p>
      </section>
      <div className="tracking-tag" ref={tag}>
        <i />
        <span>H–01</span>
      </div>
      <aside className="controls">
        <section className="observation">
          <div className="section-label">
            <b /> 观测模式 <span>VIEW MODE</span>
          </div>
          <div className="modes">
            {modes.map((m, i) => (
              <button
                key={m.en}
                className={'mode-button ' + (mode === i + 1 ? 'selected' : '')}
                onClick={() => api.current?.setCameraPreset((i + 1) as Mode)}
                aria-pressed={mode === i + 1}
              >
                <span className="mode-num">{String(i + 1).padStart(2, '0')}</span>
                <span className="mode-text">
                  <strong>{m.name}</strong>
                  <small>{m.en}</small>
                </span>
                <Icon name={m.icon} size={20} />
              </button>
            ))}
          </div>
        </section>
        <section className="lighting">
          <div className="section-label">
            <b /> 光照环境 <span>LIGHTING</span>
          </div>
          <div className="moods">
            {moods.map((m) => (
              <button
                title={m.full}
                aria-label={m.full}
                aria-pressed={light === m.id}
                className={light === m.id ? 'chosen' : ''}
                key={m.id}
                onClick={() => api.current?.setLightingMode(m.id)}
              >
                <Icon name={m.icon} size={16} />
                <span>{m.cn}</span>
              </button>
            ))}
          </div>
        </section>
        <section className="pulse-section">
          <button
            className={'sonar ' + (pulsing ? 'firing' : '')}
            onClick={() => api.current?.triggerSonar()}
          >
            <Icon name="sonar" size={22} />
            <span>
              <strong>{pulsing ? '声呐扩散中' : '释放声呐脉冲'}</strong>
              <small>SONAR PULSE</small>
            </span>
            <kbd>SPACE</kbd>
          </button>
        </section>
      </aside>
      <div className="telemetry">
        <span className="tele-label">
          <i /> 水域遥测
        </span>
        <div>
          <Icon name="temp" size={15} />
          <strong>
            {light === 'abyss' ? '2.8' : light === 'twilight' ? '16.4' : '18.6'}
            <small> °C</small>
          </strong>
        </div>
        <div>
          <Icon name="drop" size={15} />
          <strong>
            34.8<small> ‰</small>
          </strong>
        </div>
      </div>
      <div className="figure">
        <span /> FIG. 0{mode}
        <i>/</i>
        {['HABITAT OVERVIEW', 'UNDERWATER DIVE', 'MIDNIGHT ABYSS', 'DEPTH STRATA'][mode - 1]}
        <span />
      </div>
      {mode === 4 && <Readouts data={data} />}
      <footer>
        <button
          className={'hydrophone ' + (!muted ? 'listening' : '')}
          onClick={() => api.current?.setMuted(!muted)}
          aria-label="切换水听器"
        >
          <span className="bars">
            {[4, 8, 12, 6, 16, 10, 20, 13, 7, 17, 10, 5, 12, 8, 4].map((h, i) => (
              <i key={i} style={{ height: h, animationDelay: i * -0.17 + 's' }} />
            ))}
          </span>
          <span>
            水听器 <small>{muted ? 'OFF' : 'ON'}</small>
          </span>
          <kbd>M</kbd>
        </button>
        <div className="gestures">
          <span>
            <Icon name="mouse" size={15} /> 拖拽旋转
          </span>
          <i />
          <span>
            <Icon name="wheel" size={14} /> 滚动缩放
          </span>
          <i />
          <span>
            <kbd>1–4</kbd> 切换视角
          </span>
        </div>
        <div className="channel">
          <span className="signal-bars">
            <b />
            <b />
            <b />
            <b />
          </span>{' '}
          <span>
            SONAR <i>/</i> <span ref={readout}>00</span>
          </span>
        </div>
      </footer>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </main>
  );
}
