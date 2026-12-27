import * as THREE from 'three';
import type { CalloutSpec, TelemetrySnapshot, ViewMode, WeatherMode } from './types';
import { TOWER_CENTER_X, TOWER_CENTER_Z } from './geometry/tierTop';

export interface HudCallbacks {
  onSelectView: (view: ViewMode) => void;
  onSelectWeather: (weather: WeatherMode) => void;
  onToggleFestival: () => void;
  onToggleAudio: () => void;
}

export interface HudController {
  setState: (view: ViewMode, weather: WeatherMode, festival: boolean, audioOn: boolean) => void;
  updateTelemetry: (snap: TelemetrySnapshot) => void;
  updateCallouts: (
    visible: boolean,
    camera: THREE.Camera,
    tierGroups: { top: THREE.Object3D; mid: THREE.Object3D; sub: THREE.Object3D }
  ) => void;
  measureCalloutGeometry: () => {
    calloutCount: number;
    calloutOverlaps: number;
    calloutOutOfBounds: number;
  };
}

const CALLOUT_SPECS: CalloutSpec[] = [
  // LEFT COLUMN (4 crisp cards, top -> bottom)
  {
    id: 'armillary',
    side: 'left',
    slot: 0,
    tierLabel: 'TIER +1 · ASTRONOMICAL CROWN',
    title: '水运浑天仪',
    subtitle: '34.26°长安北极轴 · 赤道黄道青铜双环恒速联动',
    anchorGroup: 'top',
    localAnchor: new THREE.Vector3(TOWER_CENTER_X - 1.75, 17.1, TOWER_CENTER_Z + 0.4),
  },
  {
    id: 'carousel',
    side: 'left',
    slot: 1,
    tierLabel: 'TIER +1 · LANTERN PAVILION',
    title: '八角走马灯重檐楼',
    subtitle: '唐风出檐筒瓦飞翘 · 中层彩绘绢纱灯芯匀速旋转',
    anchorGroup: 'top',
    localAnchor: new THREE.Vector3(TOWER_CENTER_X - 3.3, 7.8, TOWER_CENTER_Z + 0.8),
  },
  {
    id: 'bridge',
    side: 'left',
    slot: 2,
    tierLabel: 'TIER 0 · QUJIANG CANAL',
    title: '青石虹桥与彩绘画舫',
    subtitle: '单孔石拱桥跨曲江 · 游舫挂灯穿桥激起涟漪',
    anchorGroup: 'mid',
    localAnchor: new THREE.Vector3(-1.35, 1.85, 5.0),
  },
  {
    id: 'waterwheel',
    side: 'left',
    slot: 3,
    tierLabel: 'TIER -1 · HYDRAULIC ENGINE',
    title: '暗渠飞瀑与巨型水车',
    subtitle: '高架木槽引暗渠水 · 驱动十六辐木铜上射水轮',
    anchorGroup: 'sub',
    localAnchor: new THREE.Vector3(-4.55, -4.95, 4.45),
  },

  // RIGHT COLUMN (4 crisp cards, top -> bottom)
  {
    id: 'skylanterns',
    side: 'right',
    slot: 0,
    tierLabel: 'TIER +1 · SKY LANTERNS',
    title: '漫天孔明灯阵',
    subtitle: '百余盏暖金纸灯乘风升空 · 上元放灯高潮齐飞',
    anchorGroup: 'top',
    localAnchor: new THREE.Vector3(TOWER_CENTER_X + 5.8, 15.8, TOWER_CENTER_Z - 0.8),
  },
  {
    id: 'market',
    side: 'right',
    slot: 1,
    tierLabel: 'TIER 0 · TANG MARKET',
    title: '东西市酒楼与茶肆',
    subtitle: '朱柱斗拱廊坊 · 悬灯酒旗与直棂暖窗映衬水街',
    anchorGroup: 'mid',
    localAnchor: new THREE.Vector3(7.45, 3.1, 0.85),
  },
  {
    id: 'canal',
    side: 'right',
    slot: 2,
    tierLabel: 'TIER 0 · LOTUS CANAL',
    title: '曲江水街与莲花河灯',
    subtitle: '暗玉水波倒映金红楼影 · 河灯顺水轻漂',
    anchorGroup: 'mid',
    localAnchor: new THREE.Vector3(4.2, -0.1, 5.4),
  },
  {
    id: 'gears',
    side: 'right',
    slot: 3,
    tierLabel: 'TIER -1 · GEAR TRAIN & SHAFT',
    title: '木铜齿轮组与垂直立轴',
    subtitle: '三级正齿轮啮合锥齿轮 · 垂直传动直抵浑天仪',
    anchorGroup: 'sub',
    localAnchor: new THREE.Vector3(0.25, -5.2, 5.55),
  },
];

function rectsOverlap(a: DOMRect, b: DOMRect, pad = 2): boolean {
  return !(
    a.right + pad <= b.left ||
    b.right + pad <= a.left ||
    a.bottom + pad <= b.top ||
    b.bottom + pad <= a.top
  );
}

export function createHud(root: HTMLElement, callbacks: HudCallbacks): HudController {
  const layer = document.createElement('div');
  layer.id = 'hud-layer';
  layer.innerHTML = `
    <header class="hud-header" id="hud-header">
      <div class="hud-kicker">CHANGAN LANTERN TOWER · 1:120 TANG HYDRAULIC DIORAMA</div>
      <h1 class="hud-title">大唐上元夜 · 巨型花灯楼与水运浑天仪</h1>
      <div class="hud-telemetry">
        <span>浑天仪<strong class="tel-val" id="tel-rpm">3.2 RPM</strong></span>
        <span>暗渠流量<strong class="tel-val" id="tel-flow">1.84 m³/s</strong></span>
        <span>升空花灯<strong class="tel-val" id="tel-lanterns">140 盏</strong></span>
      </div>
    </header>

    <div class="hud-top-right" id="hud-top-right">
      <div class="pill-group" role="group" aria-label="盛唐天时">
        <button class="hud-pill active" data-weather="lantern">上元灯夜</button>
        <button class="hud-pill" data-weather="day">盛唐晴日</button>
        <button class="hud-pill" data-weather="snow">长安瑞雪</button>
        <span class="kbd" style="margin: 0 6px 0 2px;">3</span>
      </div>
      <button class="hud-pill audio-pill" id="btn-audio"><span class="kbd">M</span> 盛唐原声</button>
    </div>

    <div id="cad-overlay" aria-hidden="true">
      <svg id="cad-svg"></svg>
    </div>

    <nav class="hud-dock" id="hud-dock" aria-label="镜头与机关控制">
      <button class="dock-btn active" data-view="hero"><span class="kbd">1</span> 盛唐全景</button>
      <button class="dock-btn" data-view="detail"><span class="kbd">2</span> 水街花灯特写</button>
      <button class="dock-btn" data-view="explode"><span class="kbd">4</span> 三层机关拆解</button>
      <div class="dock-divider"></div>
      <button class="dock-btn festival-btn" id="btn-festival"><span class="kbd">Space</span> 上元放灯高潮</button>
    </nav>
  `;
  root.appendChild(layer);

  const headerEl = layer.querySelector('#hud-header') as HTMLElement;
  const topRightEl = layer.querySelector('#hud-top-right') as HTMLElement;
  const dockEl = layer.querySelector('#hud-dock') as HTMLElement;
  const cadOverlay = layer.querySelector('#cad-overlay') as HTMLElement;
  const cadSvg = layer.querySelector('#cad-svg') as SVGSVGElement;

  const telRpm = layer.querySelector('#tel-rpm') as HTMLElement;
  const telFlow = layer.querySelector('#tel-flow') as HTMLElement;
  const telLanterns = layer.querySelector('#tel-lanterns') as HTMLElement;
  const btnAudio = layer.querySelector('#btn-audio') as HTMLButtonElement;
  const btnFestival = layer.querySelector('#btn-festival') as HTMLButtonElement;

  const viewButtons = Array.from(layer.querySelectorAll<HTMLButtonElement>('[data-view]'));
  const weatherButtons = Array.from(layer.querySelectorAll<HTMLButtonElement>('[data-weather]'));

  viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.view as ViewMode;
      callbacks.onSelectView(v);
    });
  });

  weatherButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const w = btn.dataset.weather as WeatherMode;
      callbacks.onSelectWeather(w);
    });
  });

  btnFestival.addEventListener('click', () => callbacks.onToggleFestival());
  btnAudio.addEventListener('click', () => callbacks.onToggleAudio());

  // Build 8 CAD Callout Card DOM elements + SVG polylines & anchor dots
  const svgNS = 'http://www.w3.org/2000/svg';
  interface CardRuntime {
    spec: CalloutSpec;
    el: HTMLDivElement;
    line: SVGPolylineElement;
    dotOuter: SVGCircleElement;
    dotInner: SVGCircleElement;
  }

  const cards: CardRuntime[] = CALLOUT_SPECS.map((spec) => {
    const el = document.createElement('div');
    el.className = `cad-card side-${spec.side}`;
    el.dataset.calloutId = spec.id;
    el.innerHTML = `
      <div class="cad-tier">${spec.tierLabel}</div>
      <div class="cad-title">${spec.title}</div>
      <div class="cad-sub">${spec.subtitle}</div>
    `;
    cadOverlay.appendChild(el);

    const line = document.createElementNS(svgNS, 'polyline');
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', 'rgba(236, 188, 96, 0.84)');
    line.setAttribute('stroke-width', '1.35');
    line.setAttribute('stroke-dasharray', '4 3');
    cadSvg.appendChild(line);

    const dotOuter = document.createElementNS(svgNS, 'circle');
    dotOuter.setAttribute('r', '5.5');
    dotOuter.setAttribute('fill', 'none');
    dotOuter.setAttribute('stroke', 'rgba(246, 206, 118, 0.85)');
    dotOuter.setAttribute('stroke-width', '1.2');
    cadSvg.appendChild(dotOuter);

    const dotInner = document.createElementNS(svgNS, 'circle');
    dotInner.setAttribute('r', '2.6');
    dotInner.setAttribute('fill', '#ffe092');
    cadSvg.appendChild(dotInner);

    return { spec, el, line, dotOuter, dotInner };
  });

  let calloutsVisible = false;
  const worldVec = new THREE.Vector3();

  function layoutCardSlots() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const headerRect = headerEl.getBoundingClientRect();
    const topRightRect = topRightEl.getBoundingClientRect();
    const dockRect = dockEl.getBoundingClientRect();

    const leftTopBound = Math.max(122, headerRect.bottom + 18);
    const rightTopBound = Math.max(108, topRightRect.bottom + 24);
    const bottomBound = Math.min(vh - 96, dockRect.top - 18);

    const cardWidth = Math.min(248, Math.max(204, Math.floor(vw * 0.175)));
    const marginX = 22;

    const placeSide = (side: 'left' | 'right', topBound: number) => {
      const sideCards = cards.filter((c) => c.spec.side === side);
      const count = sideCards.length;
      const availH = Math.max(260, bottomBound - topBound);
      const slotStep = availH / count;

      sideCards.forEach((c, idx) => {
        c.el.style.width = `${cardWidth}px`;
        const h = c.el.offsetHeight || 78;
        const slotTop = topBound + idx * slotStep + Math.max(0, (slotStep - h) * 0.35);
        const clampedTop = Math.min(bottomBound - h - 2, Math.max(topBound, slotTop));
        c.el.style.top = `${Math.round(clampedTop)}px`;
        if (side === 'left') {
          c.el.style.left = `${marginX}px`;
          c.el.style.right = '';
        } else {
          c.el.style.right = `${marginX}px`;
          c.el.style.left = '';
        }
      });
    };

    placeSide('left', leftTopBound);
    placeSide('right', rightTopBound);
  }

  function setState(view: ViewMode, weather: WeatherMode, festival: boolean, audioOn: boolean) {
    viewButtons.forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    weatherButtons.forEach((b) => b.classList.toggle('active', b.dataset.weather === weather));
    btnFestival.classList.toggle('active', festival);
    btnAudio.classList.toggle('active', audioOn);
    document.body.classList.toggle('theme-day', weather === 'day');
  }

  function updateTelemetry(snap: TelemetrySnapshot) {
    telRpm.textContent = `${snap.armillaryRpm.toFixed(1)} RPM`;
    telFlow.textContent = `${snap.waterFlow.toFixed(2)} m³/s`;
    telLanterns.textContent = `${snap.lanternsAloft} 盏`;
  }

  function updateCallouts(
    visible: boolean,
    camera: THREE.Camera,
    tierGroups: { top: THREE.Object3D; mid: THREE.Object3D; sub: THREE.Object3D }
  ) {
    calloutsVisible = visible;
    cadOverlay.classList.toggle('visible', visible);
    cadOverlay.style.display = visible ? 'block' : 'none';
    cadOverlay.setAttribute('aria-hidden', visible ? 'false' : 'true');
    if (!visible) return;

    layoutCardSlots();

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    for (const c of cards) {
      const parent = tierGroups[c.spec.anchorGroup];
      worldVec.copy(c.spec.localAnchor).applyMatrix4(parent.matrixWorld);
      worldVec.project(camera);

      const ax = THREE.MathUtils.clamp((worldVec.x * 0.5 + 0.5) * vw, 18, vw - 18);
      const ay = THREE.MathUtils.clamp((-worldVec.y * 0.5 + 0.5) * vh, 18, vh - 18);

      const rect = c.el.getBoundingClientRect();
      const startX = c.spec.side === 'left' ? rect.right : rect.left;
      const startY = rect.top + rect.height * 0.5;
      const elbowX =
        c.spec.side === 'left'
          ? Math.min(ax - 14, startX + 34)
          : Math.max(ax + 14, startX - 34);

      c.line.setAttribute(
        'points',
        `${startX.toFixed(1)},${startY.toFixed(1)} ${elbowX.toFixed(1)},${startY.toFixed(1)} ${ax.toFixed(1)},${ay.toFixed(1)}`
      );
      c.dotOuter.setAttribute('cx', ax.toFixed(1));
      c.dotOuter.setAttribute('cy', ay.toFixed(1));
      c.dotInner.setAttribute('cx', ax.toFixed(1));
      c.dotInner.setAttribute('cy', ay.toFixed(1));
    }
  }

  function measureCalloutGeometry() {
    if (!calloutsVisible) {
      return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const hudRects = [
      headerEl.getBoundingClientRect(),
      topRightEl.getBoundingClientRect(),
      dockEl.getBoundingClientRect(),
    ];
    const cardRects = cards.map((c) => c.el.getBoundingClientRect());

    let overlaps = 0;
    let outOfBounds = 0;

    for (let i = 0; i < cardRects.length; i++) {
      const r = cardRects[i];
      if (r.left < 0 || r.top < 0 || r.right > vw || r.bottom > vh) {
        outOfBounds++;
      }
      for (let j = i + 1; j < cardRects.length; j++) {
        if (rectsOverlap(r, cardRects[j], 2)) overlaps++;
      }
      for (const hr of hudRects) {
        if (rectsOverlap(r, hr, 2)) overlaps++;
      }
    }

    return {
      calloutCount: cardRects.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
    };
  }

  return { setState, updateTelemetry, updateCallouts, measureCalloutGeometry };
}
