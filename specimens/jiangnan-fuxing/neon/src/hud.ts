import * as THREE from 'three';
import type { CalloutSpec, ViewMode, WeatherMode } from './types';

export const CAD_CALLOUTS: CalloutSpec[] = [
  // Left Column (4 cards: top -> bottom matching Tier +1, Tier +1, Tier 0, Tier -1)
  {
    id: 'hsr-fuxing',
    side: 'left',
    tierTag: 'TIER +1 · +13m',
    title: '复兴号 CR400AF 动车组',
    subtitle: '350 km/h 流线海豚鼻 · 红金飘带与受电弓',
    tier: 'upper',
    anchor: [-4.2, 10.6, -7.1],
  },
  {
    id: 'hsr-barrier',
    side: 'left',
    tierTag: 'TIER +1 · 声屏障',
    title: '磨砂蓝声屏障与接触网',
    subtitle: '吸声磨砂玻璃屏 · 铜接触线与陶瓷绝缘子',
    tier: 'upper',
    anchor: [-9.8, 10.2, -5.5],
  },
  {
    id: 'canal-teahouse',
    side: 'left',
    tierTag: 'TIER 0 · 平江路',
    title: '平江评弹茶楼 · 白墙黛瓦',
    subtitle: '马头墙与小青瓦 · 实景茶轩与青布茶旗',
    tier: 'middle',
    anchor: [-3.5, 3.6, -1.6],
  },
  {
    id: 'metro-station',
    side: 'left',
    tierTag: 'TIER -1 · -10m',
    title: '穿湖地铁 · 平江路站',
    subtitle: '苏式花窗站厅 · 盲道与绿白轨交列车',
    tier: 'lower',
    anchor: [-5.6, -3.5, 1.8],
  },

  // Right Column (4 cards: top -> bottom matching Tier +1, Tier 0, Tier 0, Tier -1)
  {
    id: 'hsr-viaduct',
    side: 'right',
    tierTag: 'TIER +1 · 高架箱梁',
    title: '无砟轨道箱梁与圆端桥墩',
    subtitle: '预制混凝土箱梁 · 避让古街独立落墩',
    tier: 'upper',
    anchor: [6.8, 8.8, -7.1],
  },
  {
    id: 'canal-noodle',
    side: 'right',
    tierTag: 'TIER 0 · 烟火雨巷',
    title: '姑苏苏式面馆与油纸伞巷',
    subtitle: '实景内构面档热气 · 青石板路油纸伞行人',
    tier: 'middle',
    anchor: [4.2, 3.0, -1.6],
  },
  {
    id: 'canal-bridge',
    side: 'right',
    tierTag: 'TIER 0 · 江南水巷',
    title: '青石拱桥 · 摇橹乌篷船',
    subtitle: '单孔拱券石桥 · 垂柳桃花与涟漪倒影',
    tier: 'middle',
    anchor: [2.2, 1.3, 2.6],
  },
  {
    id: 'sub-pilings',
    side: 'right',
    tierTag: 'TIER -1 · 古今地基',
    title: '古松木桩 × 现代盾构管片',
    subtitle: '宋明松木桩条石驳岸 · 盾构环片与太湖黏土层',
    tier: 'lower',
    anchor: [9.4, -3.1, 4.8],
  },
];

export interface HudCallbacks {
  onSelectView: (view: ViewMode) => void;
  onSelectWeather: (weather: WeatherMode) => void;
  onToggleExplode: () => void;
  onTriggerConvergence: () => void;
  onToggleAudio: () => void;
}

export interface HudController {
  syncState: (opts: {
    view: ViewMode;
    weather: WeatherMode;
    exploded: boolean;
    convergence: boolean;
    audioOn: boolean;
    fuxingKmh: number;
    metroStatus: string;
  }) => void;
  updateCallouts: (
    explodedFactor: number,
    camera: THREE.Camera,
    tierGroups: { upper: THREE.Group; middle: THREE.Group; lower: THREE.Group }
  ) => void;
  measureCalloutMetrics: () => {
    calloutCount: number;
    calloutOverlaps: number;
    calloutOutOfBounds: number;
    hudOverlaps: number;
  };
}

function rectsOverlap(a: DOMRect, b: DOMRect, margin = 2): boolean {
  return !(
    a.right + margin <= b.left ||
    b.right + margin <= a.left ||
    a.bottom + margin <= b.top ||
    b.bottom + margin <= a.top
  );
}

export function createHud(rootEl: HTMLElement, cb: HudCallbacks): HudController {
  // Top-Left Minimal Museum Header
  const header = document.createElement('header');
  header.className = 'hud-header';
  header.innerHTML = `
    <div class="hud-eyebrow">JIANGNAN FUXING RAIL · 1:150 INK-WASH CUTAWAY</div>
    <div class="hud-title">复兴号穿江南 · 姑苏雨巷与穿湖地铁</div>
    <div class="hud-telemetry">
      <span class="tele-pill"><span class="tele-dot hsr"></span><span id="tele-hsr">+13m 复兴号 350 km/h</span></span>
      <span class="tele-pill"><span class="tele-dot canal"></span><span id="tele-canal">0m 平江水巷</span></span>
      <span class="tele-pill"><span class="tele-dot metro"></span><span id="tele-metro">-10m 穿湖地铁</span></span>
    </div>
  `;
  rootEl.appendChild(header);

  // Top-Right Climate Pills + Audio Toggle
  const topRight = document.createElement('div');
  topRight.className = 'hud-top-right';
  topRight.innerHTML = `
    <div class="pill-group" role="group" aria-label="江南天色">
      <button class="hud-btn active" data-weather="rain"><span class="key-badge">3</span>江南烟雨</button>
      <button class="hud-btn" data-weather="spring">春水晴昼</button>
      <button class="hud-btn" data-weather="snow">姑苏瑞雪</button>
    </div>
    <button class="hud-btn audio-btn" id="btn-audio"><span class="key-badge">M</span>江南原声</button>
  `;
  rootEl.appendChild(topRight);

  // Bottom Control Dock
  const dock = document.createElement('nav');
  dock.className = 'hud-dock';
  dock.innerHTML = `
    <button class="hud-btn active" data-view="hero"><span class="key-badge">1</span>姑苏全景</button>
    <button class="hud-btn" data-view="detail"><span class="key-badge">2</span>雨巷拱桥特写</button>
    <button class="hud-btn" data-view="explode"><span class="key-badge">4</span>三层剖面拆解</button>
    <span class="dock-divider"></span>
    <button class="hud-btn convergence-btn" id="btn-convergence"><span class="key-badge">Space</span>古今三层交汇</button>
  `;
  rootEl.appendChild(dock);

  // 3-Tier Explode CAD Overlay (SVG leader lines + 8 Chinese CAD cards)
  const cadLayer = document.createElement('div');
  cadLayer.className = 'cad-layer';
  const svgNS = 'http://www.w3.org/2000/svg';
  const cadSvg = document.createElementNS(svgNS, 'svg');
  cadSvg.setAttribute('class', 'cad-svg');
  cadLayer.appendChild(cadSvg);

  const cardEls = new Map<string, HTMLDivElement>();
  const lineEls = new Map<string, { path: SVGPathElement; dot: SVGCircleElement; ring: SVGCircleElement }>();

  for (const spec of CAD_CALLOUTS) {
    const card = document.createElement('div');
    card.className = `cad-card side-${spec.side}`;
    card.dataset.calloutId = spec.id;
    card.innerHTML = `
      <div class="cad-tier">${spec.tierTag}</div>
      <div class="cad-title">${spec.title}</div>
      <div class="cad-sub">${spec.subtitle}</div>
    `;
    cadLayer.appendChild(card);
    cardEls.set(spec.id, card);

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'rgba(223, 196, 142, 0.72)');
    path.setAttribute('stroke-width', '1.25');
    cadSvg.appendChild(path);

    const ring = document.createElementNS(svgNS, 'circle');
    ring.setAttribute('r', '5.5');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', 'rgba(223, 196, 142, 0.62)');
    ring.setAttribute('stroke-width', '1.2');
    cadSvg.appendChild(ring);

    const dot = document.createElementNS(svgNS, 'circle');
    dot.setAttribute('r', '2.8');
    dot.setAttribute('fill', '#f0d7a2');
    cadSvg.appendChild(dot);

    lineEls.set(spec.id, { path, dot, ring });
  }
  rootEl.appendChild(cadLayer);

  // Wire click listeners
  topRight.querySelectorAll<HTMLButtonElement>('[data-weather]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cb.onSelectWeather(btn.dataset.weather as WeatherMode);
    });
  });

  dock.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.view as ViewMode;
      if (v === 'explode') cb.onToggleExplode();
      else cb.onSelectView(v);
    });
  });

  const audioBtn = topRight.querySelector<HTMLButtonElement>('#btn-audio')!;
  audioBtn.addEventListener('click', () => cb.onToggleAudio());

  const convBtn = dock.querySelector<HTMLButtonElement>('#btn-convergence')!;
  convBtn.addEventListener('click', () => cb.onTriggerConvergence());

  const teleHsr = header.querySelector<HTMLSpanElement>('#tele-hsr')!;
  const teleMetro = header.querySelector<HTMLSpanElement>('#tele-metro')!;

  const tmpVec = new THREE.Vector3();
  let calloutsVisible = false;

  return {
    syncState({ view, weather, exploded, convergence, audioOn, fuxingKmh, metroStatus }) {
      topRight.querySelectorAll<HTMLButtonElement>('[data-weather]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.weather === weather);
      });
      dock.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((btn) => {
        const v = btn.dataset.view as ViewMode;
        const isActive = v === 'explode' ? exploded : !exploded && view === v;
        btn.classList.toggle('active', isActive);
      });
      audioBtn.classList.toggle('active', audioOn);
      convBtn.classList.toggle('active', convergence);

      teleHsr.textContent = `+13m 复兴号 ${fuxingKmh} km/h`;
      teleMetro.textContent = `-10m ${metroStatus}`;
    },

    updateCallouts(explodedFactor, camera, tierGroups) {
      calloutsVisible = explodedFactor > 0.35;
      cadLayer.classList.toggle('visible', calloutsVisible);
      if (!calloutsVisible) return;

      const W = window.innerWidth;
      const H = window.innerHeight;
      const headerRect = header.getBoundingClientRect();
      const topRightRect = topRight.getBoundingClientRect();
      const dockRect = dock.getBoundingClientRect();

      const cardW = 248;
      const marginX = 20;
      const safeTopLeft = Math.max(headerRect.bottom + 20, 128);
      const safeTopRight = Math.max(topRightRect.bottom + 26, 98);
      const safeBottom = Math.min(dockRect.top - 20, H - 86);

      // Project all 8 3D world anchor positions to viewport pixels
      const projected = CAD_CALLOUTS.map((spec) => {
        const parent =
          spec.tier === 'upper'
            ? tierGroups.upper
            : spec.tier === 'middle'
            ? tierGroups.middle
            : tierGroups.lower;
        tmpVec.set(spec.anchor[0], spec.anchor[1], spec.anchor[2]);
        parent.localToWorld(tmpVec);
        tmpVec.project(camera);
        const sx = (tmpVec.x * 0.5 + 0.5) * W;
        const sy = (-tmpVec.y * 0.5 + 0.5) * H;
        return { spec, sx, sy };
      });

      // Lay out left column (4 cards) & right column (4 cards) strictly without overlaps or bounds violations!
      for (const side of ['left', 'right'] as const) {
        const group = projected
          .filter((p) => p.spec.side === side)
          .sort((a, b) => a.sy - b.sy);

        const topBound = side === 'left' ? safeTopLeft : safeTopRight;
        const availH = Math.max(safeBottom - topBound, 280);
        const count = group.length;
        const cardHeights = group.map((g) => Math.max(cardEls.get(g.spec.id)!.offsetHeight || 66, 62));
        const totalCardH = cardHeights.reduce((a, b) => a + b, 0);
        const gap = Math.max(14, Math.min(34, (availH - totalCardH) / Math.max(count - 1, 1)));

        // Compute ideal centered vertical stack bounded cleanly inside [topBound, safeBottom]
        const stackH = totalCardH + gap * (count - 1);
        let curY = topBound + Math.max(0, (availH - stackH) * 0.42);

        const colX = side === 'left' ? marginX : W - marginX - cardW;

        group.forEach((item, idx) => {
          const el = cardEls.get(item.spec.id)!;
          const ch = cardHeights[idx];
          const clampedY = Math.min(Math.max(curY, topBound), safeBottom - ch);
          el.style.left = `${Math.round(colX)}px`;
          el.style.top = `${Math.round(clampedY)}px`;

          const cardAttachX = side === 'left' ? colX + cardW : colX;
          const cardAttachY = clampedY + ch * 0.5;
          const elbowX = side === 'left' ? cardAttachX + 26 : cardAttachX - 26;

          // Clamp SVG anchor neatly inside viewport
          const ax = Math.min(Math.max(item.sx, 40), W - 40);
          const ay = Math.min(Math.max(item.sy, 40), H - 40);

          const svgObj = lineEls.get(item.spec.id)!;
          svgObj.path.setAttribute(
            'd',
            `M ${cardAttachX.toFixed(1)} ${cardAttachY.toFixed(1)} L ${elbowX.toFixed(1)} ${cardAttachY.toFixed(1)} L ${ax.toFixed(1)} ${ay.toFixed(1)}`
          );
          svgObj.dot.setAttribute('cx', ax.toFixed(1));
          svgObj.dot.setAttribute('cy', ay.toFixed(1));
          svgObj.ring.setAttribute('cx', ax.toFixed(1));
          svgObj.ring.setAttribute('cy', ay.toFixed(1));

          curY = clampedY + ch + gap;
        });
      }
    },

    measureCalloutMetrics() {
      if (!calloutsVisible) {
        return {
          calloutCount: 0,
          calloutOverlaps: 0,
          calloutOutOfBounds: 0,
          hudOverlaps: 0,
        };
      }
      const W = window.innerWidth;
      const H = window.innerHeight;
      const hudRects = [
        header.getBoundingClientRect(),
        topRight.getBoundingClientRect(),
        dock.getBoundingClientRect(),
      ];

      const rects: DOMRect[] = [];
      let outOfBounds = 0;
      let hudOverlaps = 0;

      for (const el of cardEls.values()) {
        const r = el.getBoundingClientRect();
        rects.push(r);
        if (r.left < 0 || r.top < 0 || r.right > W || r.bottom > H) {
          outOfBounds++;
        }
        for (const hr of hudRects) {
          if (rectsOverlap(r, hr, 4)) hudOverlaps++;
        }
      }

      let overlaps = 0;
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          if (rectsOverlap(rects[i], rects[j], 2)) overlaps++;
        }
      }

      return {
        calloutCount: rects.length,
        calloutOverlaps: overlaps,
        calloutOutOfBounds: outOfBounds,
        hudOverlaps,
      };
    },
  };
}
