import * as THREE from 'three';
import {
  MOOD_DEFINITIONS,
  type CalloutSpec,
  type CameraPreset,
  type CosmicMoodId,
} from './types';

export const CAD_CALLOUTS: readonly CalloutSpec[] = [
  {
    id: 'gargantua',
    code: 'SYS-01',
    titleEn: 'GARGANTUA GRAVITATIONAL LENS',
    titleZh: '卡冈图雅引力透镜 · 光子环',
    detailZh: '史瓦西光线偏折双弧吸积盘与多普勒蓝/红移',
    side: 'left',
  },
  {
    id: 'hull',
    code: 'SYS-02',
    titleEn: 'TITANIUM COMPOSITE HULL',
    titleZh: '钛合金复合装甲外筒',
    detailZh: '240° 剖面抗微陨石外壳与黄金 Kapton 隔热箔',
    side: 'left',
  },
  {
    id: 'gyro',
    code: 'SYS-03',
    titleEn: 'COUNTER-ROTATING GYRO RING',
    titleZh: '反旋转磁悬浮稳定环',
    detailZh: '反向角动量平衡飞轮与双色轨姿航标',
    side: 'left',
  },
  {
    id: 'valley',
    code: 'SYS-04',
    titleEn: 'INVERTED PASTORAL VALLEY',
    titleZh: '360° 翻转重力生态大地',
    detailZh: '离心人工重力田园、倒悬河谷与径向内指村落',
    side: 'left',
  },
  {
    id: 'mirrors',
    code: 'SYS-05',
    titleEn: 'SOLAR REFLECTOR SHUTTERS',
    titleZh: '铰接式聚光反射翼板',
    detailZh: '双翼 120° 采光反射镜阵与液压隔热铰链',
    side: 'right',
  },
  {
    id: 'docking',
    code: 'SYS-06',
    titleEn: 'ZERO-G AXIAL DOCKING HUB',
    titleZh: '零重力轴向对接枢纽',
    detailZh: '静止磁轴承隔离环与四向穿梭艇泊位气闸',
    side: 'right',
  },
  {
    id: 'solar',
    code: 'SYS-07',
    titleEn: 'AXIAL SOLAR PIPE & CLOUDS',
    titleZh: '轴心线性太阳光管与云带',
    detailZh: '零重力中央昼夜光源核心与半透明螺旋云幕',
    side: 'right',
  },
  {
    id: 'ranger',
    code: 'SYS-08',
    titleEn: 'RANGER ORBITAL SHUTTLE',
    titleZh: '游骑兵轨道穿梭艇',
    detailZh: '升力体复材机身与相对论弹弓等离子推力羽流',
    side: 'right',
  },
] as const;

export interface HudCallbacks {
  onSelectPreset: (preset: CameraPreset) => void;
  onSelectMood: (mood: CosmicMoodId) => void;
  onTriggerSlingshot: () => void;
  onToggleAudio: () => void;
  onToggleHud: () => void;
}

export interface HudController {
  setPreset: (preset: CameraPreset) => void;
  setMood: (mood: CosmicMoodId) => void;
  setAudioPlaying: (playing: boolean) => void;
  setSlingshotActive: (active: boolean, progress: number) => void;
  setHudVisible: (visible: boolean) => void;
  setInstantTransitions: (instant: boolean) => void;
  updateTelemetry: (drumRpm: number, dilationRatio: number) => void;
  updateCallouts: (
    visible: boolean,
    anchorWorldPositions: Record<string, THREE.Vector3>,
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number
  ) => { visibleCount: number; overlaps: number };
}

export function createHudController(callbacks: HudCallbacks): HudController {
  const hudRoot = document.getElementById('hud-root')!;
  const calloutLayer = document.getElementById('callout-layer')!;
  const calloutSvg = document.getElementById('callout-lines') as unknown as SVGSVGElement;

  hudRoot.innerHTML = `
    <div class="hud-plaque">
      <div class="plaque-kicker">
        <span class="plaque-dot"></span>
        <span>ENDURANCE ARCHIVE // UNIT 05</span>
      </div>
      <div class="plaque-title">GARGANTUA &amp; COOPER STATION</div>
      <div class="plaque-subtitle">卡冈图雅黑洞引力透镜 × 库珀旋转圆柱生态站</div>
    </div>

    <div class="slingshot-banner" id="slingshot-banner">
      RELATIVISTIC SLINGSHOT MANEUVER // 引力弹弓跃迁过载
    </div>

    <div class="hud-telemetry">
      <div class="telemetry-strip">
        <div class="tele-cell">
          <span class="tele-label">COSMIC MOOD</span>
          <span class="tele-val accent" id="tele-mood">卡冈图雅金环</span>
        </div>
        <div class="tele-sep"></div>
        <div class="tele-cell">
          <span class="tele-label">CYLINDER SPIN</span>
          <span class="tele-val" id="tele-rpm">0.52 RPM</span>
        </div>
        <div class="tele-sep"></div>
        <div class="tele-cell">
          <span class="tele-label">TIME DILATION</span>
          <span class="tele-val" id="tele-dilation">1 HR ≈ 7.0 YR</span>
        </div>
      </div>
      <button class="icon-btn" id="btn-audio" type="button" title="Toggle Cathedral Organ Synth">
        <span id="audio-label">ORGAN OFF</span>
      </button>
      <button class="icon-btn" id="btn-hud-hide" type="button" title="Hide / Show HUD (H)">
        <span>H</span>
      </button>
    </div>

    <div class="hud-dock">
      <div class="dock-group">
        <button class="dock-btn active" data-preset="hero" type="button">
          <span class="kbd">1</span><span>黑洞与圆柱全景</span>
        </button>
        <button class="dock-btn" data-preset="detail" type="button">
          <span class="kbd">2</span><span>翻转大地内壁特写</span>
        </button>
        <button class="dock-btn" data-preset="explode" type="button">
          <span class="kbd">4</span><span>空间站轴向拆解</span>
        </button>
      </div>
      <div class="dock-divider"></div>
      <div class="dock-group">
        <button class="dock-btn active" data-mood="0" type="button">
          <span class="kbd">3</span><span>卡冈图雅金环</span>
        </button>
        <button class="dock-btn" data-mood="1" type="button">
          <span>蓝移引力弹弓</span>
        </button>
        <button class="dock-btn" data-mood="2" type="button">
          <span>圆柱内壁星夜</span>
        </button>
      </div>
      <div class="dock-divider"></div>
      <div class="dock-group">
        <button class="dock-btn slingshot-btn" id="btn-slingshot" type="button">
          <span class="kbd">Space</span><span>引力弹弓跃迁</span>
        </button>
      </div>
    </div>

    <button class="icon-btn hud-restore-pill" id="btn-hud-restore" type="button">
      <span>SHOW HUD [H]</span>
    </button>
  `;

  // Wire buttons
  const presetBtns = Array.from(hudRoot.querySelectorAll<HTMLButtonElement>('[data-preset]'));
  const moodBtns = Array.from(hudRoot.querySelectorAll<HTMLButtonElement>('[data-mood]'));
  const btnSlingshot = hudRoot.querySelector<HTMLButtonElement>('#btn-slingshot')!;
  const btnAudio = hudRoot.querySelector<HTMLButtonElement>('#btn-audio')!;
  const audioLabel = hudRoot.querySelector<HTMLSpanElement>('#audio-label')!;
  const btnHudHide = hudRoot.querySelector<HTMLButtonElement>('#btn-hud-hide')!;
  const btnHudRestore = hudRoot.querySelector<HTMLButtonElement>('#btn-hud-restore')!;
  const teleMood = hudRoot.querySelector<HTMLSpanElement>('#tele-mood')!;
  const teleRpm = hudRoot.querySelector<HTMLSpanElement>('#tele-rpm')!;
  const teleDilation = hudRoot.querySelector<HTMLSpanElement>('#tele-dilation')!;
  const slingshotBanner = hudRoot.querySelector<HTMLDivElement>('#slingshot-banner')!;

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onSelectPreset(btn.dataset.preset as CameraPreset);
    });
  });

  moodBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onSelectMood(Number(btn.dataset.mood) as CosmicMoodId);
    });
  });

  btnSlingshot.addEventListener('click', () => callbacks.onTriggerSlingshot());
  btnAudio.addEventListener('click', () => callbacks.onToggleAudio());
  btnHudHide.addEventListener('click', () => callbacks.onToggleHud());
  btnHudRestore.addEventListener('click', () => callbacks.onToggleHud());

  // Build 8 Bilingual CAD Callout Cards + SVG Leader Lines
  const svgNS = 'http://www.w3.org/2000/svg';
  const cardEls = new Map<string, HTMLDivElement>();
  const lineEls = new Map<string, { poly: SVGPolylineElement; dot: SVGCircleElement; ring: SVGCircleElement }>();

  for (const spec of CAD_CALLOUTS) {
    const card = document.createElement('div');
    card.className = `cad-card side-${spec.side}`;
    card.innerHTML = `
      <div class="cad-card-head">
        <span class="cad-code">${spec.code}</span>
        <span class="cad-en">${spec.titleEn}</span>
      </div>
      <div class="cad-zh">${spec.titleZh}</div>
      <div class="cad-detail">${spec.detailZh}</div>
    `;
    calloutLayer.appendChild(card);
    cardEls.set(spec.id, card);

    const poly = document.createElementNS(svgNS, 'polyline');
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', '#f2a83b');
    poly.setAttribute('stroke-opacity', '0.68');
    poly.setAttribute('stroke-width', '1.15');

    const ring = document.createElementNS(svgNS, 'circle');
    ring.setAttribute('r', '5.5');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', '#f2a83b');
    ring.setAttribute('stroke-opacity', '0.78');
    ring.setAttribute('stroke-width', '1.1');

    const dot = document.createElementNS(svgNS, 'circle');
    dot.setAttribute('r', '2.5');
    dot.setAttribute('fill', '#f4eee2');

    calloutSvg.appendChild(poly);
    calloutSvg.appendChild(ring);
    calloutSvg.appendChild(dot);
    lineEls.set(spec.id, { poly, dot, ring });
  }

  let accentHex = MOOD_DEFINITIONS[0].accentHex;
  const projVec = new THREE.Vector3();

  const setPreset = (preset: CameraPreset) => {
    presetBtns.forEach((b) => b.classList.toggle('active', b.dataset.preset === preset));
  };

  const setMood = (mood: CosmicMoodId) => {
    const def = MOOD_DEFINITIONS[mood];
    accentHex = def.accentHex;
    document.documentElement.style.setProperty('--accent', accentHex);
    const softVar =
      mood === 1 ? 'var(--ice-soft)' : mood === 2 ? 'var(--coral-soft)' : 'var(--gold-soft)';
    document.documentElement.style.setProperty('--accent-soft', softVar);

    moodBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.mood) === mood));
    teleMood.textContent = def.titleZh;
    teleDilation.textContent = def.timeDilationLabel;

    lineEls.forEach(({ poly, ring }) => {
      poly.setAttribute('stroke', accentHex);
      ring.setAttribute('stroke', accentHex);
    });
  };

  const setAudioPlaying = (playing: boolean) => {
    btnAudio.classList.toggle('active', playing);
    audioLabel.textContent = playing ? 'ORGAN ON' : 'ORGAN OFF';
  };

  const setSlingshotActive = (active: boolean, _progress: number) => {
    btnSlingshot.classList.toggle('firing', active);
    slingshotBanner.classList.toggle('active', active);
  };

  const setHudVisible = (visible: boolean) => {
    hudRoot.classList.toggle('hud-hidden', !visible);
  };

  const setInstantTransitions = (instant: boolean) => {
    calloutLayer.classList.toggle('no-transition', instant);
    calloutSvg.classList.toggle('no-transition', instant);
    slingshotBanner.classList.toggle('no-transition', instant);
    hudRoot.classList.toggle('no-transition', instant);
  };

  const updateTelemetry = (drumRpm: number, dilationRatio: number) => {
    teleRpm.textContent = `${drumRpm.toFixed(2)} RPM`;
    teleDilation.textContent = `1 HR ≈ ${dilationRatio.toFixed(1)} YR`;
  };

  const updateCallouts = (
    visible: boolean,
    anchorWorldPositions: Record<string, THREE.Vector3>,
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number
  ): { visibleCount: number; overlaps: number } => {
    calloutLayer.classList.toggle('visible', visible);
    calloutSvg.classList.toggle('visible', visible);
    if (!visible) {
      return { visibleCount: 0, overlaps: 0 };
    }

    calloutSvg.setAttribute('viewBox', `0 0 ${viewportW} ${viewportH}`);

    // Project all 8 3D world anchors to 2D screen coordinates
    interface ProjectedItem {
      spec: CalloutSpec;
      ax: number;
      ay: number;
    }

    const leftItems: ProjectedItem[] = [];
    const rightItems: ProjectedItem[] = [];

    for (const spec of CAD_CALLOUTS) {
      const wp = anchorWorldPositions[spec.id];
      if (!wp) continue;
      projVec.copy(wp).project(camera);
      const ax = (projVec.x * 0.5 + 0.5) * viewportW;
      const ay = (-projVec.y * 0.5 + 0.5) * viewportH;
      const clampedX = Math.max(40, Math.min(viewportW - 40, ax));
      const clampedY = Math.max(96, Math.min(viewportH - 96, ay));
      const item = { spec, ax: clampedX, ay: clampedY };
      if (spec.side === 'left') leftItems.push(item);
      else rightItems.push(item);
    }

    // Sort each side by projected screen Y so leader lines NEVER cross & cards NEVER overlap!
    leftItems.sort((a, b) => a.ay - b.ay);
    rightItems.sort((a, b) => a.ay - b.ay);

    const cardW = 232;
    const cardH = 68;
    const safeTop = 118;
    const safeBottom = Math.max(safeTop + 280, viewportH - 96);
    const marginX = 24;

    const placedRects: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

    const layoutSide = (items: ProjectedItem[], side: 'left' | 'right') => {
      const count = items.length;
      const span = safeBottom - safeTop - cardH;
      const step = count > 1 ? span / (count - 1) : 0;

      items.forEach((item, idx) => {
        const cardX = side === 'left' ? marginX : viewportW - marginX - cardW;
        const cardY = Math.round(safeTop + idx * step);

        const el = cardEls.get(item.spec.id);
        if (el) {
          el.style.left = `${cardX}px`;
          el.style.top = `${cardY}px`;
        }

        placedRects.push({
          x1: cardX,
          y1: cardY,
          x2: cardX + cardW,
          y2: cardY + cardH,
        });

        const line = lineEls.get(item.spec.id);
        if (line) {
          const edgeX = side === 'left' ? cardX + cardW : cardX;
          const edgeY = cardY + cardH * 0.5;
          const elbowX = side === 'left' ? edgeX + 26 : edgeX - 26;
          line.poly.setAttribute(
            'points',
            `${edgeX.toFixed(1)},${edgeY.toFixed(1)} ${elbowX.toFixed(1)},${edgeY.toFixed(1)} ${item.ax.toFixed(1)},${item.ay.toFixed(1)}`
          );
          line.dot.setAttribute('cx', item.ax.toFixed(1));
          line.dot.setAttribute('cy', item.ay.toFixed(1));
          line.ring.setAttribute('cx', item.ax.toFixed(1));
          line.ring.setAttribute('cy', item.ay.toFixed(1));
        }
      });
    };

    layoutSide(leftItems, 'left');
    layoutSide(rightItems, 'right');

    // Measure exact pairwise overlaps (must be strictly 0)
    let overlaps = 0;
    for (let i = 0; i < placedRects.length; i++) {
      for (let j = i + 1; j < placedRects.length; j++) {
        const a = placedRects[i];
        const b = placedRects[j];
        if (a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1) {
          overlaps++;
        }
      }
    }

    return { visibleCount: placedRects.length, overlaps };
  };

  return {
    setPreset,
    setMood,
    setAudioPlaying,
    setSlingshotActive,
    setHudVisible,
    setInstantTransitions,
    updateTelemetry,
    updateCallouts,
  };
}
