import React from 'react';
import { CameraPresetId, LIGHTING_PALETTES, LightingMode } from '../sim/constants';
import { EngineHudSnapshot } from '../scene/AbyssSceneEngine';

interface AbyssHudProps {
  snapshot: EngineHudSnapshot;
  onSelectPreset: (preset: CameraPresetId) => void;
  onSelectLighting: (mode: LightingMode) => void;
  onTriggerSonar: () => void;
  onToggleMute: () => void;
}

const CAMERA_MODES: Array<{ id: CameraPresetId; label: string }> = [
  { id: 1, label: '悬浮海缸全景' },
  { id: 2, label: '潜入水下伴游' },
  { id: 3, label: '午夜深渊荧光' },
  { id: 4, label: '四层剖面拆解' },
];

const LIGHTING_MODES: LightingMode[] = ['sunlit', 'twilight', 'abyss'];

export const AbyssHud: React.FC<AbyssHudProps> = ({
  snapshot,
  onSelectPreset,
  onSelectLighting,
  onTriggerSonar,
  onToggleMute,
}) => {
  const palette = LIGHTING_PALETTES[snapshot.lightingMode];

  return (
    <div className="hud-layer">
      {/* Top-Left Compact Museum Title & Live Ocean Telemetry */}
      <div className="hud-top-left">
        <div className="hud-brand-row">
          <span className="hud-pulse-dot" />
          <span className="hud-title-en">BIOLUME ABYSS</span>
        </div>
        <div className="hud-title-zh">悬浮深海海洋生态立方体 · {palette.label}</div>
        <div className="hud-telemetry">
          <span>
            DEPTH <strong>-{snapshot.whaleDepthMeters}m</strong>
          </span>
          <span>·</span>
          <span>
            BOIDS <strong>360</strong>
          </span>
          <span>·</span>
          <span>
            JELLY <strong>10</strong>
          </span>
        </div>
      </div>

      {/* Top-Right Lighting Mood Selector & Deep-Sea Audio Toggle */}
      <div className="hud-top-right">
        <div className="hud-pill-group" role="group" aria-label="水体光照模式">
          {LIGHTING_MODES.map((m) => (
            <button
              key={m}
              type="button"
              className={`hud-mood-btn ${m} ${snapshot.lightingMode === m ? 'active' : ''}`}
              onClick={() => onSelectLighting(m)}
            >
              {LIGHTING_PALETTES[m].label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`hud-audio-btn ${!snapshot.muted ? 'unmuted' : ''}`}
          onClick={onToggleMute}
          title="切换深海声景 [M]"
        >
          <span>{snapshot.muted ? '声景静音' : '深海声景'}</span>
          <span className="hud-key-cap">M</span>
        </button>
      </div>

      {/* Bottom-Center Camera Mode & 3D Sonar Resonance Dock */}
      <div className="hud-bottom-dock">
        {CAMERA_MODES.map((cm) => (
          <button
            key={cm.id}
            type="button"
            className={`hud-cam-btn ${snapshot.preset === cm.id ? 'active' : ''}`}
            onClick={() => onSelectPreset(cm.id)}
          >
            <span className="hud-key-cap">{cm.id}</span>
            <span>{cm.label}</span>
          </button>
        ))}

        <div className="hud-dock-divider" />

        <button
          type="button"
          className={`hud-sonar-btn ${snapshot.activeSonars > 0 ? 'pulsing' : ''}`}
          onClick={onTriggerSonar}
        >
          <span>声呐脉冲</span>
          <span className="hud-key-cap">SPACE</span>
        </button>
      </div>

      <div className="hud-hint-corner">拖拽旋转 · 滚轮缩放 · 点击缸体激发声呐</div>
    </div>
  );
};
