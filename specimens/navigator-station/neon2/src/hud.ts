import * as THREE from 'three';
import type { CalloutSpec, ViewMode, WeatherMode } from './types';

export interface HudCallbacks {
  onSelectView: (view: ViewMode) => void;
  onSelectWeather: (weather: WeatherMode) => void;
  onTriggerIgnite: () => void;
  onToggleAudio: () => void;
  onToggleHud: () => void;
}

export interface CalloutValidation {
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

export const CALLOUT_SPECS: CalloutSpec[] = [
  // Left Column (4 Aft & Lower-Left Assemblies)
  {
    id: 'radiatorBank',
    side: 'left',
    order: 0,
    code: 'SYS-01',
    titleZh: '熔盐散热翼阵',
    titleEn: 'RADIATOR FIN BANK',
    detail: '6 组熔盐循环辐射翼 · 实时排出堆芯余热',
    accent: 'vermilion',
  },
  {
    id: 'fusionCluster',
    side: 'left',
    order: 1,
    code: 'SYS-02',
    titleZh: '尾部聚变推进群',
    titleEn: 'AFT FUSION THRUSTERS',
    detail: '双三联磁约束重核聚变引擎 · 主变轨推进',
    accent: 'cyan',
  },
  {
    id: 'centralSpine',
    side: 'left',
    order: 2,
    code: 'SYS-03',
    titleZh: '中央桁架与燃料脊柱',
    titleEn: 'CENTRAL TRUSS SPINE',
    detail: '钛合金空间桁架 · 惠普尔护盾与金箔低温球罐',
    accent: 'ivory',
  },
  {
    id: 'outerRing',
    side: 'left',
    order: 3,
    code: 'SYS-04',
    titleZh: '外层居住离心大环',
    titleEn: 'OUTER HABITATION RING',
    detail: '36 弧段承压舱 · 6 径向电梯辐条与全景长廊',
    accent: 'amber',
  },
  // Right Column (4 Forward & Upper-Right Assemblies)
  {
    id: 'solarWings',
    side: 'right',
    order: 0,
    code: 'SYS-05',
    titleZh: '巨型光伏帆板阵',
    titleEn: 'SOLAR ARRAY WINGS',
    detail: '4 对单晶硅光伏帆板 · 铜汇流栅格自主追日',
    accent: 'cyan',
  },
  {
    id: 'commandCore',
    side: 'right',
    order: 1,
    code: 'SYS-06',
    titleZh: '领航指令舱与 MOSS',
    titleEn: 'COMMAND & MOSS 550W',
    detail: '六边形装甲指令塔 · 550W 量子光学红眼核心',
    accent: 'vermilion',
  },
  {
    id: 'dockingHub',
    side: 'right',
    order: 2,
    code: 'SYS-07',
    titleZh: '四向重型停泊十字舱',
    titleEn: '4-WAY DOCKING HUB',
    detail: '四向发光对接环 · 旋转信标、脐带廊桥与货柜架',
    accent: 'amber',
  },
  {
    id: 'innerRing',
    side: 'right',
    order: 3,
    code: 'SYS-08',
    titleZh: '内层火种休眠离心环',
    titleEn: 'INNER CRYO ARK RING',
    detail: '反向对转平衡角动量 · 30 万火种休眠舱段',
    accent: 'cyan',
  },
];

const WEATHER_LABELS: Record<WeatherMode, { zh: string; badge: string }> = {
  jupiter: { zh: '木星洛希极限', badge: 'ROCHE LIMIT · 木星洛希极限' },
  earth: { zh: '领航低轨极光', badge: 'LOW ORBIT · 领航低轨极光' },
  flare: { zh: '太阳氦闪警报', badge: 'HELIUM FLASH · 太阳氦闪警报' },
};

const ACCENT_HEX: Record<CalloutSpec['accent'], string> = {
  vermilion: '#e8562a',
  cyan: '#4cc9ff',
  amber: '#f5b656',
  ivory: '#dce5f0',
};

export class AerospaceHUD {
  private hudRoot: HTMLElement;
  private calloutLayer: HTMLElement;
  private calloutSvg: SVGSVGElement;
  private restoreBtn: HTMLButtonElement;
  private plaqueEl!: HTMLElement;
  private topRightEl!: HTMLElement;
  private dockEl!: HTMLElement;
  private moodBadgeEl!: HTMLElement;
  private moodBadgeTextEl!: HTMLElement;
  private audioBtn!: HTMLButtonElement;
  private igniteBtn!: HTMLButtonElement;
  private igniteBanner!: HTMLElement;
  private viewButtons = new Map<ViewMode, HTMLButtonElement>();
  private weatherButtons = new Map<WeatherMode, HTMLButtonElement>();
  private cardMap = new Map<string, HTMLElement>();
  private lineMap = new Map<
    string,
    { path: SVGPathElement; dot: SVGCircleElement; ring: SVGCircleElement }
  >();

  private hudHidden = false;
  private calloutsVisible = false;
  private tempVec = new THREE.Vector3();

  constructor(callbacks: HudCallbacks) {
    this.hudRoot = document.getElementById('hud-root')!;
    this.calloutLayer = document.getElementById('callout-layer')!;
    this.calloutSvg = document.getElementById('callout-svg') as unknown as SVGSVGElement;

    this.restoreBtn = document.createElement('button');
    this.restoreBtn.className = 'hud-restore-btn';
    this.restoreBtn.innerHTML = `<span class="pill-key">H</span> 显界`;
    this.restoreBtn.addEventListener('click', () => callbacks.onToggleHud());
    document.getElementById('app')!.appendChild(this.restoreBtn);

    this.buildHUD(callbacks);
    this.buildCallouts();
  }

  private buildHUD(cb: HudCallbacks): void {
    // 1. Top-left aerospace plaque
    const plaque = document.createElement('section');
    plaque.className = 'hud-plaque';
    plaque.innerHTML = `
      <div class="plaque-kicker-row">
        <span class="plaque-kicker">UEGC · NAVIGATOR SPACE STATION</span>
        <span class="plaque-badge" data-mood="jupiter">
          <span class="plaque-badge-dot"></span>
          <span class="plaque-badge-text">ROCHE LIMIT · 木星洛希极限</span>
        </span>
      </div>
      <h1 class="plaque-title">流浪地球 · 领航员号国际空间站</h1>
      <p class="plaque-telemetry">全长 2.5km · 双对转离心重力环 · 550W 领航核心 · 轨道高度 100,000km</p>
    `;
    this.plaqueEl = plaque;
    this.moodBadgeEl = plaque.querySelector('.plaque-badge') as HTMLElement;
    this.moodBadgeTextEl = plaque.querySelector('.plaque-badge-text') as HTMLElement;
    this.hudRoot.appendChild(plaque);

    // 2. Top-right atmosphere pills & utility controls
    const topRight = document.createElement('div');
    topRight.className = 'hud-top-right';

    const row = document.createElement('div');
    row.className = 'pill-group';

    const weathers: WeatherMode[] = ['jupiter', 'earth', 'flare'];
    weathers.forEach((w, idx) => {
      const btn = document.createElement('button');
      btn.className = 'hud-pill';
      btn.dataset.weather = w;
      btn.innerHTML =
        idx === 0
          ? `<span class="pill-key">3</span>${WEATHER_LABELS[w].zh}`
          : WEATHER_LABELS[w].zh;
      btn.addEventListener('click', () => cb.onSelectWeather(w));
      this.weatherButtons.set(w, btn);
      row.appendChild(btn);
    });

    const div = document.createElement('span');
    div.className = 'pill-divider';
    row.appendChild(div);

    const audioBtn = document.createElement('button');
    audioBtn.className = 'hud-pill utility';
    audioBtn.innerHTML = `<span class="pill-key">M</span>深空原声`;
    audioBtn.addEventListener('click', () => cb.onToggleAudio());
    this.audioBtn = audioBtn;
    row.appendChild(audioBtn);

    const hideBtn = document.createElement('button');
    hideBtn.className = 'hud-pill utility';
    hideBtn.innerHTML = `<span class="pill-key">H</span>隐界`;
    hideBtn.addEventListener('click', () => cb.onToggleHud());
    row.appendChild(hideBtn);

    topRight.appendChild(row);
    this.topRightEl = topRight;
    this.hudRoot.appendChild(topRight);

    // 3. Ignition Telemetry Strip (above dock, only visible during ignition sequence)
    const banner = document.createElement('div');
    banner.className = 'ignite-status';
    banner.textContent = '550W MOSS OVERDRIVE // 领航员号主推进满载 · 引燃木星洛希极限氢氧气流';
    this.igniteBanner = banner;
    this.hudRoot.appendChild(banner);

    // 4. Bottom control dock
    const dock = document.createElement('nav');
    dock.className = 'hud-dock';

    const viewDefs: Array<{ mode: ViewMode; key: string; label: string }> = [
      { mode: 'hero', key: '1', label: '巨构全景' },
      { mode: 'detail', key: '2', label: '离心环与 MOSS 特写' },
      { mode: 'explode', key: '4', label: '空间站轴向拆解' },
    ];

    for (const def of viewDefs) {
      const btn = document.createElement('button');
      btn.className = 'dock-btn';
      btn.innerHTML = `<span class="pill-key">${def.key}</span>${def.label}`;
      btn.addEventListener('click', () => cb.onSelectView(def.mode));
      this.viewButtons.set(def.mode, btn);
      dock.appendChild(btn);
    }

    const dockDiv = document.createElement('span');
    dockDiv.className = 'pill-divider';
    dock.appendChild(dockDiv);

    const igniteBtn = document.createElement('button');
    igniteBtn.className = 'dock-btn ignite-btn';
    igniteBtn.innerHTML = `<span class="pill-key">Space</span>点燃木星`;
    igniteBtn.addEventListener('click', () => cb.onTriggerIgnite());
    this.igniteBtn = igniteBtn;
    dock.appendChild(igniteBtn);

    this.dockEl = dock;
    this.hudRoot.appendChild(dock);
  }

  private buildCallouts(): void {
    const svgNS = 'http://www.w3.org/2000/svg';

    for (const spec of CALLOUT_SPECS) {
      const card = document.createElement('div');
      card.className = 'callout-card';
      card.dataset.side = spec.side;
      card.dataset.accent = spec.accent;
      card.innerHTML = `
        <div class="callout-head">
          <span class="callout-code">${spec.code}</span>
          <span class="callout-en">${spec.titleEn}</span>
        </div>
        <div class="callout-title">${spec.titleZh}</div>
        <div class="callout-detail">${spec.detail}</div>
      `;
      this.calloutLayer.appendChild(card);
      this.cardMap.set(spec.id, card);

      const strokeColor = ACCENT_HEX[spec.accent];

      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', strokeColor);
      path.setAttribute('stroke-width', '1.35');
      path.setAttribute('stroke-opacity', '0.82');
      this.calloutSvg.appendChild(path);

      const ring = document.createElementNS(svgNS, 'circle');
      ring.setAttribute('r', '5.2');
      ring.setAttribute('fill', 'none');
      ring.setAttribute('stroke', strokeColor);
      ring.setAttribute('stroke-width', '1.2');
      ring.setAttribute('stroke-opacity', '0.75');
      this.calloutSvg.appendChild(ring);

      const dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('r', '2.5');
      dot.setAttribute('fill', strokeColor);
      this.calloutSvg.appendChild(dot);

      this.lineMap.set(spec.id, { path, dot, ring });
    }
  }

  public syncState(
    view: ViewMode,
    weather: WeatherMode,
    audioOn: boolean,
    hudHidden: boolean,
    igniting: boolean
  ): void {
    this.hudHidden = hudHidden;
    this.hudRoot.classList.toggle('hud-hidden', hudHidden);
    this.restoreBtn.classList.toggle('visible', hudHidden);

    this.viewButtons.forEach((btn, mode) => {
      btn.classList.toggle('active', mode === view);
    });
    this.weatherButtons.forEach((btn, w) => {
      btn.classList.toggle('active', w === weather);
    });

    this.moodBadgeEl.dataset.mood = weather;
    this.moodBadgeTextEl.textContent = WEATHER_LABELS[weather].badge;

    this.audioBtn.classList.toggle('active', audioOn);
    this.igniteBtn.classList.toggle('igniting', igniting);
    this.igniteBanner.classList.toggle('visible', igniting && !hudHidden);
  }

  public updateCallouts(
    explodeProgress: number,
    anchors: Record<string, THREE.Object3D>,
    camera: THREE.Camera
  ): void {
    const show = explodeProgress > 0.45 && !this.hudHidden;
    this.calloutsVisible = show;
    this.calloutLayer.classList.toggle('visible', show);
    this.calloutSvg.classList.toggle('visible', show);

    if (!show) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.calloutSvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);

    // Measure HUD exclusion corridors strictly so cards NEVER overlap top plaque, top pills, or bottom dock
    const plaqueRect = this.plaqueEl.getBoundingClientRect();
    const topRightRect = this.topRightEl.getBoundingClientRect();
    const dockRect = this.dockEl.getBoundingClientRect();

    const safeTopLeft = Math.max(134, Math.ceil(plaqueRect.bottom + 18));
    const safeTopRight = Math.max(118, Math.ceil(topRightRect.bottom + 24));
    const safeBottom = Math.min(vh - 96, Math.floor(dockRect.top - 22));

    const marginX = 24;
    const cardW = 248;
    const minGap = 14;

    const projectAnchor = (id: string): { x: number; y: number } => {
      const obj = anchors[id];
      if (!obj) return { x: vw * 0.5, y: vh * 0.5 };
      obj.getWorldPosition(this.tempVec);
      this.tempVec.project(camera);
      const sx = (this.tempVec.x * 0.5 + 0.5) * vw;
      const sy = (-this.tempVec.y * 0.5 + 0.5) * vh;
      return {
        x: THREE.MathUtils.clamp(sx, cardW + marginX + 18, vw - cardW - marginX - 18),
        y: THREE.MathUtils.clamp(sy, 40, vh - 40),
      };
    };

    const layoutColumn = (side: 'left' | 'right', safeTop: number) => {
      const specs = CALLOUT_SPECS.filter((s) => s.side === side);
      const items = specs.map((spec) => {
        const card = this.cardMap.get(spec.id)!;
        const h = card.offsetHeight || 76;
        const anchor = projectAnchor(spec.id);
        return { spec, card, h, anchor, top: anchor.y - h * 0.5 };
      });

      // Sort by projected anchor Y so SVG leader lines never cross each other!
      items.sort((a, b) => a.anchor.y - b.anchor.y);

      const totalH =
        items.reduce((acc, it) => acc + it.h, 0) + minGap * (items.length - 1);
      const availH = Math.max(totalH, safeBottom - safeTop);

      // Distribute cleanly within [safeTop, safeBottom] while hugging natural anchor Y
      const slotStep = availH / items.length;
      for (let i = 0; i < items.length; i++) {
        const slotCenter = safeTop + slotStep * (i + 0.5);
        // Blend projected Y softly toward clean museum CAD slot so layout looks crisp & architectural
        const targetY = THREE.MathUtils.lerp(slotCenter, items[i].anchor.y, 0.35);
        items[i].top = targetY - items[i].h * 0.5;
      }

      // Forward push pass to guarantee zero vertical overlap
      items[0].top = Math.max(safeTop, items[0].top);
      for (let i = 1; i < items.length; i++) {
        const prevBottom = items[i - 1].top + items[i - 1].h + minGap;
        if (items[i].top < prevBottom) {
          items[i].top = prevBottom;
        }
      }

      // Backward clamp pass so bottom card never enters dock safe zone
      const last = items[items.length - 1];
      if (last.top + last.h > safeBottom) {
        last.top = safeBottom - last.h;
        for (let i = items.length - 2; i >= 0; i--) {
          const maxTop = items[i + 1].top - minGap - items[i].h;
          if (items[i].top > maxTop) {
            items[i].top = maxTop;
          }
        }
      }

      // Apply card positions & crisp SVG CAD elbow leader lines
      for (const it of items) {
        const leftX = side === 'left' ? marginX : vw - marginX - cardW;
        it.card.style.left = `${Math.round(leftX)}px`;
        it.card.style.top = `${Math.round(it.top)}px`;

        const svgEl = this.lineMap.get(it.spec.id)!;
        const startX = side === 'left' ? leftX + cardW : leftX;
        const startY = it.top + it.h * 0.5;
        const elbowX =
          side === 'left'
            ? startX + Math.min(34, Math.max(16, (it.anchor.x - startX) * 0.25))
            : startX - Math.min(34, Math.max(16, (startX - it.anchor.x) * 0.25));

        const d = `M ${startX.toFixed(1)} ${startY.toFixed(1)} L ${elbowX.toFixed(
          1
        )} ${startY.toFixed(1)} L ${it.anchor.x.toFixed(1)} ${it.anchor.y.toFixed(1)}`;
        svgEl.path.setAttribute('d', d);
        svgEl.dot.setAttribute('cx', it.anchor.x.toFixed(1));
        svgEl.dot.setAttribute('cy', it.anchor.y.toFixed(1));
        svgEl.ring.setAttribute('cx', it.anchor.x.toFixed(1));
        svgEl.ring.setAttribute('cy', it.anchor.y.toFixed(1));
      }
    };

    layoutColumn('left', safeTopLeft);
    layoutColumn('right', safeTopRight);
  }

  public validateCallouts(): CalloutValidation {
    if (!this.calloutsVisible) {
      return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardRects: DOMRect[] = [];
    this.cardMap.forEach((el) => cardRects.push(el.getBoundingClientRect()));

    const hudRects = this.hudHidden
      ? []
      : [
          this.plaqueEl.getBoundingClientRect(),
          this.topRightEl.getBoundingClientRect(),
          this.dockEl.getBoundingClientRect(),
        ];

    const intersects = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right - 1 &&
      a.right > b.left + 1 &&
      a.top < b.bottom - 1 &&
      a.bottom > b.top + 1;

    let overlaps = 0;
    let outOfBounds = 0;

    for (let i = 0; i < cardRects.length; i++) {
      const r = cardRects[i];
      if (r.left < 0 || r.top < 0 || r.right > vw + 0.5 || r.bottom > vh + 0.5) {
        outOfBounds++;
      }
      for (let j = i + 1; j < cardRects.length; j++) {
        if (intersects(r, cardRects[j])) overlaps++;
      }
      for (const hr of hudRects) {
        if (intersects(r, hr)) overlaps++;
      }
    }

    return {
      calloutCount: cardRects.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
    };
  }
}
