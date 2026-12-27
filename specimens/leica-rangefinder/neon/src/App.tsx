import { useEffect, useRef, useState } from 'react';
import { RangefinderCameraScene } from './scene/RangefinderCameraScene';
import {
  APERTURE_STOPS,
  SHUTTER_SPEEDS,
  type CameraSnapshot,
  type ShellMode,
  type ViewPreset,
} from './types';

const INITIAL_STATE: CameraSnapshot = {
  cocked: false,
  winding: false,
  firing: false,
  windProgress: 0,
  frameCount: 1,
  maxFrames: 36,
  shutterSpeed: '1/60',
  aperture: 1.4,
  shellMode: 'smoked',
  viewPreset: 'hero',
  hoveredPart: null,
  statusHint: '鼠标拖拽或点击顶部过片扳手，再按下快门键',
  flashPulse: 0,
  muted: false,
  shotSequence: 0,
};

const HOVER_LABELS: Record<Exclude<CameraSnapshot['hoveredPart'], null>, string> = {
  lever: '顶部过片扳手 · 鼠标拖拽或点击卷片上弦',
  shutter: '机械快门键 · 点击释放快门与光圈',
  aperture: '50mm f/1.4 光圈环 · 点击切换光圈叶片',
  speedDial: '快门速度转盘 · 点击切换曝光时间',
};

const VIEW_LABELS: { id: ViewPreset; label: string }[] = [
  { id: 'hero', label: '全景把玩' },
  { id: 'lens', label: '镜头镀膜' },
  { id: 'gears', label: '齿轮透视' },
  { id: 'back', label: '快门暗盒' },
];

const SHELL_LABELS: { id: ShellMode; label: string }[] = [
  { id: 'smoked', label: '半透明壳' },
  { id: 'crystal', label: '高透水晶' },
  { id: 'naked', label: '裸机骨架' },
];

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<RangefinderCameraScene | null>(null);
  const [snap, setSnap] = useState<CameraSnapshot>(INITIAL_STATE);
  const [flashActive, setFlashActive] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new RangefinderCameraScene(el, (next) => {
      setSnap(next);
    });
    sceneRef.current = controller;

    return () => {
      controller.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Trigger brief crisp viewfinder brightline flash visual feedback on every shot
  useEffect(() => {
    if (snap.shotSequence === 0) return;
    setFlashActive(true);
    const t = window.setTimeout(() => setFlashActive(false), 180);
    return () => window.clearTimeout(t);
  }, [snap.shotSequence]);

  // Tactile keyboard shortcuts (W = wind lever, Space = shutter, 1-4 = view angles, M = mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const ctrl = sceneRef.current;
      if (!ctrl) return;
      if (e.code === 'KeyW') {
        e.preventDefault();
        ctrl.triggerWindLever();
      } else if (e.code === 'Space') {
        e.preventDefault();
        ctrl.triggerShutter();
      } else if (e.code === 'Digit1') {
        ctrl.setViewPreset('hero');
      } else if (e.code === 'Digit2') {
        ctrl.setViewPreset('lens');
      } else if (e.code === 'Digit3') {
        ctrl.setViewPreset('gears');
      } else if (e.code === 'Digit4') {
        ctrl.setViewPreset('back');
      } else if (e.code === 'KeyM') {
        ctrl.toggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toastText = snap.hoveredPart ? HOVER_LABELS[snap.hoveredPart] : snap.statusHint;

  return (
    <div className="studio-shell">
      <div className="canvas-stage" ref={mountRef} />

      {/* Viewfinder brightline flash optical screen pulse */}
      <div className={`flash-overlay ${flashActive ? 'active' : ''}`} aria-hidden="true" />
      <div className={`frameline-reticle ${flashActive ? 'active' : ''}`} aria-hidden="true">
        <span className="tl" />
        <span className="tr" />
        <span className="bl" />
        <span className="br" />
      </div>

      {/* Top Editorial HUD */}
      <header className="hud-top">
        <div className="brand-card">
          <div className="brand-row">
            <span className="red-dot" />
            <span className="brand-title">M-36 // 透明机械旁轴胶片机</span>
          </div>
          <p className="brand-sub">
            纯代码 3D 透明机身 · 黄铜卷片齿轮 · 35mm 胶片暗盒与布帘快门 · 360° 拖动近距把玩多层镀膜镜头
          </p>
          <div className="telemetry-strip">
            <span
              className={`status-pill ${snap.cocked ? 'ready' : 'need-wind'}`}
              data-testid="camera-status"
            >
              <span className="status-dot" />
              {snap.firing
                ? '快门曝光中'
                : snap.winding
                  ? '齿轮卷片上弦中...'
                  : snap.cocked
                    ? '已上弦 · 快门就绪'
                    : '未上弦 · 请扳动过片'}
            </span>
            <span className="exp-counter" data-testid="frame-counter">
              EXP {String(snap.frameCount).padStart(2, '0')} / {snap.maxFrames}
            </span>
          </div>
        </div>

        <div className="hud-top-right">
          <div className="pill-group" role="group" aria-label="视角预设">
            {VIEW_LABELS.map((v) => (
              <button
                key={v.id}
                type="button"
                id={`btn-view-${v.id}`}
                className={`pill-btn ${snap.viewPreset === v.id ? 'active' : ''}`}
                onClick={() => sceneRef.current?.setViewPreset(v.id)}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="pill-group" role="group" aria-label="外壳透度与音效">
            {SHELL_LABELS.map((s) => (
              <button
                key={s.id}
                type="button"
                id={`btn-shell-${s.id}`}
                className={`pill-btn ${snap.shellMode === s.id ? 'active' : ''}`}
                onClick={() => sceneRef.current?.setShellMode(s.id)}
              >
                {s.label}
              </button>
            ))}
            <button
              type="button"
              id="btn-mute"
              className="pill-btn icon-only"
              onClick={() => sceneRef.current?.toggleMute()}
              title={snap.muted ? '开启机械音效' : '静音'}
            >
              {snap.muted ? '静音' : '音效开'}
            </button>
          </div>
        </div>
      </header>

      {/* Contextual Hover / Mechanical Status Toast */}
      {toastText && (
        <div className="status-toast" role="status" aria-live="polite">
          {toastText}
        </div>
      )}

      {/* Bottom Mechanical Control Dock */}
      <footer className="hud-dock" aria-label="相机机械操作栏">
        <div className="action-pair">
          <button
            type="button"
            id="btn-wind-lever"
            data-testid="wind-lever-btn"
            className={`mech-btn ${!snap.cocked ? 'wind-primary' : ''}`}
            onClick={() => sceneRef.current?.triggerWindLever()}
          >
            <span>{snap.cocked ? '已上弦' : '扳动过片扳手'}</span>
            <span className="kbd">W</span>
          </button>

          <button
            type="button"
            id="btn-shutter"
            data-testid="shutter-btn"
            className={`mech-btn ${snap.cocked ? 'shutter-ready' : 'shutter-locked'}`}
            onClick={() => sceneRef.current?.triggerShutter()}
          >
            <span>按下快门</span>
            <span className="kbd">SPACE</span>
          </button>
        </div>

        <span className="dock-divider" />

        <div className="dial-section">
          <span className="dial-label">光圈</span>
          <div className="dial-pills" role="group" aria-label="光圈选择">
            {APERTURE_STOPS.map((stop) => (
              <button
                key={stop}
                type="button"
                className={`dial-pill ${snap.aperture === stop ? 'active' : ''}`}
                onClick={() => sceneRef.current?.setAperture(stop)}
              >
                f/{stop}
              </button>
            ))}
          </div>
        </div>

        <span className="dock-divider" />

        <div className="dial-section">
          <span className="dial-label">快门</span>
          <div className="dial-pills" role="group" aria-label="快门速度选择">
            {SHUTTER_SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                className={`dial-pill ${snap.shutterSpeed === spd ? 'active' : ''}`}
                onClick={() => sceneRef.current?.setShutterSpeed(spd)}
              >
                {spd}
              </button>
            ))}
          </div>
        </div>

        <span className="dock-divider" />

        <button
          type="button"
          id="btn-rewind"
          className="rewind-btn"
          onClick={() => sceneRef.current?.rewindRoll()}
          title="倒片复位胶卷"
        >
          倒片
        </button>
      </footer>
    </div>
  );
}
export default App;
