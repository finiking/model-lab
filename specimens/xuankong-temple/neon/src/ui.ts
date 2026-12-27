import * as THREE from 'three';
import { CalloutDef, ViewMode, WEATHER_LABELS, WeatherMode } from './types';
import { getCliffFaceZ } from './cliffAndGorge';

export interface HudCallbacks {
  onSelectView: (view: ViewMode) => void;
  onSelectWeather: (weather: WeatherMode) => void;
  onToggleStressFlow: () => void;
  onToggleAudio: () => void;
}

export interface CalloutMetrics {
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

export class MuseumHud {
  private hudRoot: HTMLElement;
  private calloutLayer: HTMLElement;
  private calloutSvg: SVGSVGElement;
  private callbacks: HudCallbacks;

  private weatherButtons = new Map<WeatherMode, HTMLButtonElement>();
  private viewButtons = new Map<ViewMode, HTMLButtonElement>();
  private stressBtn!: HTMLButtonElement;
  private audioBtn!: HTMLButtonElement;
  private climateTelemetryEl!: HTMLElement;
  private explodeTelemetryEl!: HTMLElement;

  private headerEl!: HTMLElement;
  private topRightEl!: HTMLElement;
  private dockEl!: HTMLElement;

  private callouts: CalloutDef[] = [];
  private calloutCards: Array<{
    def: CalloutDef;
    el: HTMLDivElement;
    line: SVGPolylineElement;
    dotOuter: SVGCircleElement;
    dotInner: SVGCircleElement;
  }> = [];

  private lastCalloutMetrics: CalloutMetrics = {
    calloutCount: 0,
    calloutOverlaps: 0,
    calloutOutOfBounds: 0,
  };

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    this.hudRoot = document.getElementById('hud-root')!;
    this.calloutLayer = document.getElementById('callout-layer')!;
    this.calloutSvg = document.getElementById('callout-svg') as unknown as SVGSVGElement;

    this.buildHud();
    this.buildCallouts();
  }

  private buildHud(): void {
    // 1. Top-Left Museum Header
    const header = document.createElement('header');
    header.className = 'hud-header';
    header.innerHTML = `
      <div class="hud-eyebrow">XUANKONG HANGING TEMPLE · 1:100 CLIFF MECHANICS</div>
      <h1 class="hud-title">恒山悬空寺 · 绝壁插梁木构解剖</h1>
      <div class="hud-telemetry">
        <span class="telemetry-item"><span class="telemetry-dot"></span>悬崖高度 <span class="telemetry-val">50m</span></span>
        <span class="telemetry-item">半插飞梁 <span class="telemetry-val">27 根</span></span>
        <span class="telemetry-item">气候 <span class="telemetry-val" id="telemetry-climate">云海暮光</span></span>
        <span class="telemetry-item" id="telemetry-explode" style="display:none">拆解 <span class="telemetry-val">100%</span></span>
      </div>
    `;
    this.hudRoot.appendChild(header);
    this.headerEl = header;
    this.climateTelemetryEl = header.querySelector('#telemetry-climate')!;
    this.explodeTelemetryEl = header.querySelector('#telemetry-explode')!;

    // 2. Top-Right Climate Pills + Audio Toggle
    const topRight = document.createElement('div');
    topRight.className = 'hud-top-right';

    const pillGroup = document.createElement('div');
    pillGroup.className = 'pill-group';
    const weathers: WeatherMode[] = ['dusk', 'snow', 'night'];
    weathers.forEach((w) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-pill';
      btn.textContent = WEATHER_LABELS[w];
      btn.addEventListener('click', () => this.callbacks.onSelectWeather(w));
      pillGroup.appendChild(btn);
      this.weatherButtons.set(w, btn);
    });
    topRight.appendChild(pillGroup);

    const audioBtn = document.createElement('button');
    audioBtn.type = 'button';
    audioBtn.className = 'hud-pill audio-pill';
    audioBtn.innerHTML = `<span class="key-badge">M</span><span>峡谷原声</span>`;
    audioBtn.addEventListener('click', () => this.callbacks.onToggleAudio());
    topRight.appendChild(audioBtn);
    this.audioBtn = audioBtn;

    this.hudRoot.appendChild(topRight);
    this.topRightEl = topRight;

    // 3. Bottom Control Dock
    const dock = document.createElement('nav');
    dock.className = 'hud-dock';

    const addViewBtn = (view: ViewMode, keyLabel: string, label: string) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dock-btn';
      btn.innerHTML = `<span class="key-badge">${keyLabel}</span><span>${label}</span>`;
      btn.addEventListener('click', () => this.callbacks.onSelectView(view));
      dock.appendChild(btn);
      this.viewButtons.set(view, btn);
    };

    addViewBtn('hero', '1', '绝壁全景');
    addViewBtn('detail', '2', '飞梁栈道特写');
    addViewBtn('explode', '4', '悬臂力学拆解');

    const div = document.createElement('div');
    div.className = 'dock-divider';
    dock.appendChild(div);

    const stressBtn = document.createElement('button');
    stressBtn.type = 'button';
    stressBtn.className = 'dock-btn';
    stressBtn.innerHTML = `<span class="key-badge">Space</span><span>受力流线演示</span>`;
    stressBtn.addEventListener('click', () => this.callbacks.onToggleStressFlow());
    dock.appendChild(stressBtn);
    this.stressBtn = stressBtn;

    this.hudRoot.appendChild(dock);
    this.dockEl = dock;
  }

  private buildCallouts(): void {
    const ease = (p: number) => p * p * (3 - 2 * p);

    // 8 Crisp Chinese CAD Structural Callout Cards (4 Left + 4 Right)
    this.callouts = [
      // LEFT COLUMN (Slots 0..3 top-to-bottom — strictly non-crossing!)
      {
        id: 'rock-canopy',
        side: 'left',
        slot: 0,
        code: 'A-01',
        title: '天然岩檐遮蔽',
        subtitle: '上方外挑绝壁形成伞盖，遮雨挡落石护木构千年不腐',
        getAnchorWorld: () => new THREE.Vector3(-4.8, 17.1, 2.0),
      },
      {
        id: 'curved-roofs',
        side: 'left',
        slot: 1,
        code: 'A-02',
        title: '歇山飞檐与小青瓦',
        subtitle: '举折曲面屋盖配 GPU 实例化筒板瓦与翘角吻兽',
        getAnchorWorld: (ep) => {
          const p = ease(ep);
          return new THREE.Vector3(-3.6, 12.75 + p * 2.15, -0.35 + p * 4.25);
        },
      },
      {
        id: 'south-pavilion',
        side: 'left',
        slot: 2,
        code: 'A-03',
        title: '南楼三层叠构',
        subtitle: '顺应金龙峡凹弧逐层递退，重心内倾紧贴绝壁',
        getAnchorWorld: (ep) => {
          const p = ease(ep);
          return new THREE.Vector3(-4.5, 8.6 + p * 0.24, 0.35 + p * 4.25);
        },
      },
      {
        id: 'slender-stilts',
        side: 'left',
        slot: 3,
        code: 'A-04',
        title: '纤细立木辅撑',
        subtitle: '活载辅助顶撑与水平抗晃斜撑，不承担主静载',
        getAnchorWorld: (ep) => {
          const p = ease(ep);
          return new THREE.Vector3(-3.35, 3.1 - p * 0.48, 0.92 + p * 1.95);
        },
      },

      // RIGHT COLUMN (Slots 0..3 top-to-bottom — strictly monotonic non-crossing!)
      {
        id: 'sanjiao-dougong',
        side: 'right',
        slot: 0,
        code: 'B-01',
        title: '三教殿斗拱梁架',
        subtitle: '无钉抬梁榫卯木构，三踩斗拱出挑承托重檐',
        getAnchorWorld: (ep) => {
          const p = ease(ep);
          return new THREE.Vector3(3.8, 12.6 + p * 2.15, 0.35 + p * 4.25);
        },
      },
      {
        id: 'rock-sockets',
        side: 'right',
        slot: 1,
        code: 'B-02',
        title: '凿壁梁孔与木楔',
        subtitle: '绝壁深凿 27 处方形岩孔，尾端打入涨紧木楔抗拔',
        getAnchorWorld: () => new THREE.Vector3(5.65, 8.95, getCliffFaceZ(5.65, 8.95) + 0.1),
      },
      {
        id: 'plank-bridge',
        side: 'right',
        slot: 2,
        code: 'B-03',
        title: '长线凌空栈道',
        subtitle: '悬挑木廊桥跨空连接南北楼，轻量化分散荷载',
        getAnchorWorld: (ep) => {
          const p = ease(ep);
          return new THREE.Vector3(1.15, 6.85 + p * 0.24, -0.15 + p * 4.25);
        },
      },
      {
        id: 'cantilever-beams',
        side: 'right',
        slot: 3,
        code: 'B-04',
        title: '27 根铁杉半插飞梁',
        subtitle: '桐油浸泡铁杉水平悬臂深嵌岩体，核心力学支承',
        getAnchorWorld: (ep) => {
          const p = ease(ep);
          return new THREE.Vector3(5.05, 5.65, getCliffFaceZ(5.05, 5.65) + 0.65 + p * 2.95);
        },
      },
    ];

    const svgNS = 'http://www.w3.org/2000/svg';
    for (const def of this.callouts) {
      const card = document.createElement('div');
      card.className = `callout-card ${def.side}`;
      card.innerHTML = `
        <div class="callout-head">
          <span class="callout-title">${def.title}</span>
          <span class="callout-code">${def.code}</span>
        </div>
        <div class="callout-sub">${def.subtitle}</div>
      `;
      this.calloutLayer.appendChild(card);

      const line = document.createElementNS(svgNS, 'polyline');
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', '#e7ba6a');
      line.setAttribute('stroke-width', '1.35');
      line.setAttribute('stroke-dasharray', '4 3');
      line.setAttribute('opacity', '0');

      const dotOuter = document.createElementNS(svgNS, 'circle');
      dotOuter.setAttribute('r', '5.5');
      dotOuter.setAttribute('fill', 'rgba(244, 179, 76, 0.22)');
      dotOuter.setAttribute('stroke', '#f5c770');
      dotOuter.setAttribute('stroke-width', '1.4');
      dotOuter.setAttribute('opacity', '0');

      const dotInner = document.createElementNS(svgNS, 'circle');
      dotInner.setAttribute('r', '2.3');
      dotInner.setAttribute('fill', '#ffe2a6');
      dotInner.setAttribute('opacity', '0');

      this.calloutSvg.appendChild(line);
      this.calloutSvg.appendChild(dotOuter);
      this.calloutSvg.appendChild(dotInner);

      this.calloutCards.push({ def, el: card, line, dotOuter, dotInner });
    }
  }

  public syncState(
    view: ViewMode,
    weather: WeatherMode,
    explodeProgress: number,
    stressFlow: boolean,
    audioEnabled: boolean
  ): void {
    for (const [w, btn] of this.weatherButtons) {
      btn.classList.toggle('active', w === weather);
    }
    for (const [v, btn] of this.viewButtons) {
      btn.classList.toggle('active', v === view);
    }
    this.stressBtn.classList.toggle('stress-active', stressFlow);
    this.audioBtn.classList.toggle('active', audioEnabled);
    this.climateTelemetryEl.textContent = WEATHER_LABELS[weather];

    if (explodeProgress > 0.02) {
      this.explodeTelemetryEl.style.display = 'inline-flex';
      const valSpan = this.explodeTelemetryEl.querySelector('.telemetry-val');
      if (valSpan) valSpan.textContent = `${Math.round(explodeProgress * 100)}%`;
    } else {
      this.explodeTelemetryEl.style.display = 'none';
    }
  }

  public updateCallouts(camera: THREE.Camera, explodeProgress: number): void {
    const W = window.innerWidth;
    const H = window.innerHeight;
    this.calloutSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const showAlpha = Math.max(0, Math.min(1, (explodeProgress - 0.35) / 0.45));
    const visible = showAlpha > 0.02;

    if (!visible) {
      for (const c of this.calloutCards) {
        c.el.classList.remove('visible');
        c.el.style.opacity = '0';
        c.line.setAttribute('opacity', '0');
        c.dotOuter.setAttribute('opacity', '0');
        c.dotInner.setAttribute('opacity', '0');
      }
      this.lastCalloutMetrics = { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
      return;
    }

    // Compute guaranteed non-overlapping safe vertical lane between top HUD & bottom dock
    const headerRect = this.headerEl.getBoundingClientRect();
    const dockRect = this.dockEl.getBoundingClientRect();
    const safeTop = Math.max(122, Math.ceil(headerRect.bottom) + 14);
    const safeBottom = Math.min(H - 86, Math.floor(dockRect.top) - 16);
    const cardW = Math.min(232, Math.max(185, Math.floor(W * 0.165)));
    const marginX = 20;

    // Evenly distribute 4 slots vertically in [safeTop, safeBottom]
    const slotCount = 4;
    const estCardH = 74;
    const availH = Math.max(slotCount * (estCardH + 8), safeBottom - safeTop);
    const stepY = (availH - estCardH) / (slotCount - 1);

    const cardRects: DOMRect[] = [];
    const proj = new THREE.Vector3();

    for (const item of this.calloutCards) {
      const { def, el, line, dotOuter, dotInner } = item;
      el.classList.add('visible');
      el.style.width = `${cardW}px`;
      el.style.opacity = showAlpha.toFixed(3);

      const leftPx = def.side === 'left' ? marginX : W - marginX - cardW;
      const topPx = Math.round(safeTop + def.slot * stepY);
      el.style.left = `${leftPx}px`;
      el.style.top = `${topPx}px`;

      const rect = el.getBoundingClientRect();
      cardRects.push(rect);

      // Project 3D structural anchor point to 2D viewport pixel coordinates
      proj.copy(def.getAnchorWorld(explodeProgress)).project(camera);
      const ax = (proj.x * 0.5 + 0.5) * W;
      const ay = (-proj.y * 0.5 + 0.5) * H;

      const cardEdgeX = def.side === 'left' ? rect.right : rect.left;
      const cardMidY = rect.top + rect.height * 0.5;
      const elbowX = def.side === 'left' ? cardEdgeX + 26 : cardEdgeX - 26;

      line.setAttribute(
        'points',
        `${cardEdgeX.toFixed(1)},${cardMidY.toFixed(1)} ${elbowX.toFixed(1)},${cardMidY.toFixed(1)} ${ax.toFixed(1)},${ay.toFixed(1)}`
      );
      line.setAttribute('opacity', (showAlpha * 0.86).toFixed(3));

      dotOuter.setAttribute('cx', ax.toFixed(1));
      dotOuter.setAttribute('cy', ay.toFixed(1));
      dotOuter.setAttribute('opacity', (showAlpha * 0.92).toFixed(3));

      dotInner.setAttribute('cx', ax.toFixed(1));
      dotInner.setAttribute('cy', ay.toFixed(1));
      dotInner.setAttribute('opacity', (showAlpha * 0.98).toFixed(3));
    }

    // Exact overlap & out-of-bounds verification against all cards + HUD panels
    const hudRects = [
      this.headerEl.getBoundingClientRect(),
      this.topRightEl.getBoundingClientRect(),
      this.dockEl.getBoundingClientRect(),
    ];

    const rectsOverlap = (a: DOMRect, b: DOMRect) =>
      !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);

    let overlaps = 0;
    let outOfBounds = 0;
    for (let i = 0; i < cardRects.length; i++) {
      const r = cardRects[i];
      if (r.left < 0 || r.top < 0 || r.right > W + 0.5 || r.bottom > H + 0.5) {
        outOfBounds++;
      }
      for (let j = i + 1; j < cardRects.length; j++) {
        if (rectsOverlap(r, cardRects[j])) overlaps++;
      }
      for (const hr of hudRects) {
        if (rectsOverlap(r, hr)) overlaps++;
      }
    }

    this.lastCalloutMetrics = {
      calloutCount: this.calloutCards.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
    };
  }

  public getCalloutMetrics(): CalloutMetrics {
    return { ...this.lastCalloutMetrics };
  }
}
