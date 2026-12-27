import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApertureStop,
  APERTURE_STOPS,
  CameraMechanicalRef,
  CameraViewPreset,
  ShellMode,
  SHUTTER_SPEEDS,
} from './types';
import { DRIVE_RAD_PER_FRAME, RangefinderScene } from './components/RangefinderScene';
import { soundEngine } from './audio/soundEngine';

const TOOTH_PITCH_RAD = (Math.PI * 2) / 22;

export const App: React.FC = () => {
  const mechRef = useRef<CameraMechanicalRef>({
    leverPull: 0,
    isDraggingLever: false,
    autoWinding: false,
    queuedFireAfterWind: false,
    cockProgress: 0,
    isCocked: false,
    driveGearAngle: 0,
    lastRatchetTooth: 0,
    filmAdvanceFrames: 0,
    shutterButtonPress: 0,
    shutterPhase: 'idle',
    shutterTimer: 0,
    visualExposureDuration: 0.085,
    curtain1Pos: 0,
    curtain2Pos: 0,
    irisCloseCurrent: 0.07,
    flashIntensity: 0,
    escapementAngle: 0,
    escapementSpinBoost: 0,
    focusNorm: 0.65,
  });

  const [selectedAperture, setSelectedAperture] = useState<ApertureStop>(8);
  // Default 1/30s (index 5) so curtain slit, 10-blade iris contraction & escapement buzz are crisp and dramatic
  const [shutterSpeedIndex, setShutterSpeedIndex] = useState<number>(5);
  const [shellMode, setShellMode] = useState<ShellMode>('crystal');
  const [previewIris, setPreviewIris] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<CameraViewPreset | null>(null);
  const [presetBadge, setPresetBadge] = useState<CameraViewPreset>('hero');

  const [isCockedUI, setIsCockedUI] = useState<boolean>(false);
  const [cockProgressPct, setCockProgressPct] = useState<number>(0);
  const [frameCount, setFrameCount] = useState<number>(12);
  const [vfFlashUI, setVfFlashUI] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(
    '提示：鼠标拖动或点击顶部右侧【过片扳手】上弦，再按下【快门键】拍摄'
  );

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string, durationMs = 2600) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, durationMs);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setToastMsg(null), 4500);
    return () => window.clearTimeout(t);
  }, []);

  const handleManualLeverDelta = useCallback((deltaPull: number) => {
    soundEngine.unlock();
    const m = mechRef.current;
    if (m.shutterPhase !== 'idle') return;

    const prevPull = m.leverPull;
    const nextPull = Math.max(0, Math.min(1, prevPull + deltaPull));
    m.leverPull = nextPull;

    const positiveDelta = Math.max(0, nextPull - prevPull);
    if (!m.isCocked && positiveDelta > 0) {
      const prevCock = m.cockProgress;
      const nextCock = Math.min(1, prevCock + positiveDelta * 1.06);
      const dCock = nextCock - prevCock;
      m.cockProgress = nextCock;
      m.driveGearAngle += dCock * DRIVE_RAD_PER_FRAME;
      m.filmAdvanceFrames += dCock;
      m.curtain1Pos = nextCock;
      m.curtain2Pos = nextCock;

      const toothIdx = Math.floor(m.driveGearAngle / TOOTH_PITCH_RAD);
      if (toothIdx > m.lastRatchetTooth) {
        m.lastRatchetTooth = toothIdx;
        soundEngine.playRatchetTick(Math.min(1.2, positiveDelta * 26), nextCock);
      }

      if (nextCock >= 0.995 && !m.isCocked) {
        m.cockProgress = 1;
        m.curtain1Pos = 1;
        m.curtain2Pos = 1;
        m.isCocked = true;
        soundEngine.playCockedLatch();
      }
    }
  }, []);

  const handleManualLeverEnd = useCallback(() => {
    const m = mechRef.current;
    // Forgiving snap-to-cocked if user dragged past 78%
    if (!m.isCocked && m.cockProgress >= 0.78) {
      const rem = 1 - m.cockProgress;
      m.cockProgress = 1;
      m.curtain1Pos = 1;
      m.curtain2Pos = 1;
      m.driveGearAngle += rem * DRIVE_RAD_PER_FRAME;
      m.filmAdvanceFrames += rem;
      m.isCocked = true;
      soundEngine.playCockedLatch();
    }
    if (m.leverPull > 0.12) {
      soundEngine.playLeverReturnZip();
    }
  }, []);

  const handleTriggerAutoWind = useCallback(() => {
    soundEngine.unlock();
    const m = mechRef.current;
    if (m.shutterPhase !== 'idle') return;
    if (m.isCocked) {
      showToast('已上弦就绪：请按下顶部【快门键】或按空格键释放快门', 2200);
      m.leverPull = Math.max(m.leverPull, 0.24);
      soundEngine.playUncockedStop();
      return;
    }
    m.autoWinding = true;
  }, [showToast]);

  const handlePressShutter = useCallback(() => {
    soundEngine.unlock();
    const m = mechRef.current;
    if (m.shutterPhase !== 'idle') return;

    if (!m.isCocked) {
      m.shutterButtonPress = 0.42;
      soundEngine.playUncockedStop();
      showToast('机械互锁：请先扳动顶部【过片扳手】带动黄铜齿轮卷片上弦', 2600);
      return;
    }

    const speedObj = SHUTTER_SPEEDS[shutterSpeedIndex] ?? SHUTTER_SPEEDS[5];
    m.shutterButtonPress = 1;
    m.shutterPhase = 'firing';
    m.shutterTimer = 0;
    // Ensure ultra-fast speeds (1/1000..1/250) remain visually perceptible while slower speeds hold accurately
    m.visualExposureDuration = Math.max(0.055, Math.min(0.55, speedObj.seconds * 1.6));
    m.flashIntensity = 1;
    m.escapementSpinBoost = 1;

    soundEngine.playShutterRelease(speedObj.seconds);
    setFrameCount((c) => (c >= 36 ? 1 : c + 1));
  }, [shutterSpeedIndex, showToast]);

  const handleComboWindAndFire = useCallback(() => {
    soundEngine.unlock();
    const m = mechRef.current;
    if (m.shutterPhase !== 'idle') return;
    if (m.isCocked) {
      handlePressShutter();
    } else {
      m.queuedFireAfterWind = true;
      m.autoWinding = true;
    }
  }, [handlePressShutter]);

  const handleCycleAperture = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playDetentClick(2750);
    setSelectedAperture((prev) => {
      const idx = APERTURE_STOPS.indexOf(prev);
      return APERTURE_STOPS[(idx + 1) % APERTURE_STOPS.length];
    });
  }, []);

  const handleCycleShutterSpeed = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playDetentClick(2350);
    setShutterSpeedIndex((prev) => (prev + 1) % SHUTTER_SPEEDS.length);
  }, []);

  const handleSelectView = (preset: CameraViewPreset) => {
    setPresetBadge(preset);
    setActivePreset(preset);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyW' || e.code === 'ArrowRight') {
        e.preventDefault();
        handleTriggerAutoWind();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handlePressShutter();
      } else if (e.code === 'KeyA') {
        e.preventDefault();
        handleComboWindAndFire();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleComboWindAndFire, handlePressShutter, handleTriggerAutoWind]);

  const currentSpeed = SHUTTER_SPEEDS[shutterSpeedIndex];

  return (
    <div className="app-shell">
      <div className="canvas-layer">
        <RangefinderScene
          mechRef={mechRef}
          selectedAperture={selectedAperture}
          shutterSpeedIndex={shutterSpeedIndex}
          shellMode={shellMode}
          previewIris={previewIris}
          frameCount={frameCount}
          activePreset={activePreset}
          onClearPreset={() => setActivePreset(null)}
          onCockedStateChange={(cocked, pct) => {
            setIsCockedUI(cocked);
            setCockProgressPct(pct);
          }}
          onShutterFlashUI={(val) => setVfFlashUI(val)}
          onManualLeverDelta={handleManualLeverDelta}
          onManualLeverEnd={handleManualLeverEnd}
          onTriggerAutoWind={handleTriggerAutoWind}
          onPressShutter={handlePressShutter}
          onCycleAperture={handleCycleAperture}
          onCycleShutterSpeed={handleCycleShutterSpeed}
        />
      </div>

      {/* Screen-space subtle optical flash aura synced with 3D viewfinder prism */}
      <div
        className="screen-flash-overlay"
        style={{ opacity: Math.min(1, vfFlashUI * 0.85) }}
      />

      {/* Top-Left Precision Rangefinder Telemetry */}
      <header className="hud-top-left">
        <div className="brand-kicker">
          <span className="red-dot-badge" />
          <span>WETZLAR OPTIK · M-CHRONO CUTAWAY</span>
        </div>
        <h1 className="hud-title">半透明复古旁轴胶片相机</h1>
        <p className="hud-subtitle">
          360° 拖拽近距离赏玩 7 层光学镀膜反光 · 扳动顶部过片扳手观察黄铜齿轮组咬合输片，按下快门体验 10 片光圈收缩与双帘横走快门
        </p>
        <div className="telemetry-strip">
          <span
            className={`telemetry-pill ${
              isCockedUI ? 'status-armed' : 'status-uncocked'
            }`}
          >
            {isCockedUI
              ? '● 已上弦 · 快门待发'
              : `○ 待过片上弦 (${cockProgressPct}%)`}
          </span>
          <span className="telemetry-pill">
            EXP #{String(frameCount).padStart(2, '0')} / 36
          </span>
          <span className="telemetry-pill">f/{selectedAperture}</span>
          <span className="telemetry-pill">{currentSpeed.label}s</span>
        </div>
      </header>

      {/* Top-Right Live Bright-Line Viewfinder Window with Flash Feedback */}
      <aside className="viewfinder-card" aria-label="旁轴亮线取景器">
        <div className="vf-header">
          <span>BRIGHT-LINE VF · 50mm</span>
          <span style={{ color: vfFlashUI > 0.15 ? '#7ef4ff' : '#eab955' }}>
            {vfFlashUI > 0.15 ? '⚡ FLASH SYNC' : 'RF COUPLED'}
          </span>
        </div>
        <div className="vf-window">
          <div className={`vf-framelines ${vfFlashUI > 0.2 ? 'flashing' : ''}`}>
            <div className="vf-rf-patch">
              <div className="vf-crosshair" />
            </div>
          </div>
          <div
            className="vf-flash-burst"
            style={{ opacity: Math.min(1, vfFlashUI * 1.15) }}
          />
        </div>
        <div className="vf-footer">
          <span>TRI-X 400</span>
          <span>FRAME {String(frameCount).padStart(2, '0')}</span>
        </div>
      </aside>

      {toastMsg && <div className="hint-toast">{toastMsg}</div>}

      {/* Bottom Interactive Control & Inspection Bar */}
      <section className="hud-bottom-dock">
        <div className="dock-row">
          <button
            type="button"
            className={`action-btn ${!isCockedUI ? 'wind-highlight' : ''}`}
            onClick={handleTriggerAutoWind}
            title="也可直接在 3D 画面中按住拖动顶部过片扳手"
          >
            <span>{isCockedUI ? '✓ 已完成卷片上弦' : '① 扳动过片扳手'}</span>
            <span className="kbd-tag">W</span>
            <span
              className="btn-progress-fill"
              style={{ width: `${cockProgressPct}%` }}
            />
          </button>

          <button
            type="button"
            className={`action-btn ${isCockedUI ? 'shutter-armed' : ''}`}
            onClick={handlePressShutter}
            title="也可直接点击机身顶部快门释放钮"
          >
            <span>② 按下快门键</span>
            <span className="kbd-tag">Space</span>
          </button>

          <button
            type="button"
            className="action-btn combo-btn"
            onClick={handleComboWindAndFire}
            title="自动执行完整【扳动过片扳手 → 按下快门】机械联动"
          >
            <span>⚡ 连贯过片+快门</span>
            <span className="kbd-tag">A</span>
          </button>

          <button
            type="button"
            className="action-btn"
            onClick={toggleMute}
            title="切换 WebAudio 机械音效开关"
          >
            <span>{muted ? '🔇 静音' : '🔊 机械声'}</span>
          </button>
        </div>

        <div className="dock-row">
          <div className="control-group">
            <span className="group-label">机位</span>
            {(
              [
                ['hero', '3/4 全景'],
                ['lens', '镀膜镜头'],
                ['gears', '俯视齿轮'],
                ['back', '暗盒与帘幕'],
                ['side', '右侧卷片轴'],
              ] as Array<[CameraViewPreset, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`chip-btn ${presetBadge === id ? 'active' : ''}`}
                onClick={() => handleSelectView(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="control-group">
            <span className="group-label">光圈</span>
            {([1.4, 2.8, 5.6, 8, 16] as ApertureStop[]).map((f) => (
              <button
                key={f}
                type="button"
                className={`chip-btn ${selectedAperture === f ? 'active' : ''}`}
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playDetentClick(2750);
                  setSelectedAperture(f);
                }}
              >
                f/{f}
              </button>
            ))}
            <button
              type="button"
              className={`chip-btn ${previewIris ? 'active' : ''}`}
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playDetentClick(3100);
                setPreviewIris((v) => !v);
              }}
              title="长按或切换景深光圈收缩常驻预览"
            >
              景深预览
            </button>
          </div>

          <div className="control-group">
            <span className="group-label">快门</span>
            {[
              { idx: 0, text: '1/1000' },
              { idx: 3, text: '1/125' },
              { idx: 5, text: '1/30' },
              { idx: 7, text: '1/8' },
            ].map((item) => (
              <button
                key={item.idx}
                type="button"
                className={`chip-btn ${shutterSpeedIndex === item.idx ? 'active' : ''}`}
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playDetentClick(2350);
                  setShutterSpeedIndex(item.idx);
                }}
              >
                {item.text}
              </button>
            ))}
          </div>

          <div className="control-group">
            <span className="group-label">外壳</span>
            {(
              [
                ['crystal', '高透水晶'],
                ['smoked', '复古茶珀'],
                ['xray', '极透骨架'],
              ] as Array<[ShellMode, string]>
            ).map(([mId, mLabel]) => (
              <button
                key={mId}
                type="button"
                className={`chip-btn ${shellMode === mId ? 'active' : ''}`}
                onClick={() => setShellMode(mId)}
              >
                {mLabel}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default App;
