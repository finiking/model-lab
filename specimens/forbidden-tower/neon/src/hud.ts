import * as THREE from 'three';
import type { CalloutSpec, ViewMode, WeatherMode } from './types';

export interface HudCallbacks {
  onSelectView: (view: ViewMode) => void;
  onSelectWeather: (weather: WeatherMode) => void;
  onToggleCycle: () => void;
  onToggleAudio: () => void;
}

export interface CalloutLayoutAudit {
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

const CLIMATE_LABELS: Record<WeatherMode, string> = {
  snow: '紫禁飞雪',
  sunset: '暮色金顶',
  rain: '宫灯夜雨',
};

export class MuseumHud {
  private container: HTMLElement;
  private calloutOverlay: HTMLDivElement;
  private svgLayer: SVGSVGElement;
  private cardElements = new Map<string, HTMLDivElement>();
  private svgLines = new Map<string, { path: SVGPathElement; dot: SVGCircleElement; ring: SVGCircleElement }>();
  private hudExclusionEls: HTMLElement[] = [];

  private elExplodePct!: HTMLElement;
  private elClimateText!: HTMLElement;
  private elAssemblyCount!: HTMLElement;
  private viewButtons = new Map<ViewMode, HTMLButtonElement>();
  private weatherButtons = new Map<WeatherMode, HTMLButtonElement>();
  private cycleBtn!: HTMLButtonElement;
  private audioBtn!: HTMLButtonElement;

  private callouts: CalloutSpec[];
  private calloutsVisible = false;

  constructor(
    mount: HTMLElement,
    callouts: CalloutSpec[],
    assemblyCount: number,
    callbacks: HudCallbacks
  ) {
    this.container = mount;
    this.callouts = callouts;

    // 1. Callout CAD Layer (SVG leader lines + 4 left / 4 right cards)
    this.calloutOverlay = document.createElement('div');
    this.calloutOverlay.className = 'callout-overlay';

    const svgNS = 'http://www.w3.org/2000/svg';
    this.svgLayer = document.createElementNS(svgNS, 'svg');
    this.svgLayer.setAttribute('class', 'callout-svg');
    this.calloutOverlay.appendChild(this.svgLayer);

    const leftCol = document.createElement('div');
    leftCol.className = 'callout-column left';
    const rightCol = document.createElement('div');
    rightCol.className = 'callout-column right';

    const sorted = [...callouts].sort((a, b) => a.slot - b.slot);
    for (const c of sorted) {
      const card = document.createElement('div');
      card.className = 'callout-card';
      card.dataset.calloutId = c.id;
      card.innerHTML = `
        <div class="callout-head">
          <span class="callout-code">${c.code}</span>
          <span class="callout-zh">${c.titleZh}</span>
        </div>
        <div class="callout-en">${c.titleEn}</div>
        <div class="callout-detail">${c.detail}</div>
      `;
      if (c.side === 'left') leftCol.appendChild(card);
      else rightCol.appendChild(card);
      this.cardElements.set(c.id, card);

      // SVG crisp golden leader line + joint target marker
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'rgba(238, 195, 104, 0.72)');
      path.setAttribute('stroke-width', '1.25');
      path.setAttribute('stroke-dasharray', '4 3');

      const ring = document.createElementNS(svgNS, 'circle');
      ring.setAttribute('r', '5.5');
      ring.setAttribute('fill', 'none');
      ring.setAttribute('stroke', 'rgba(242, 199, 108, 0.85)');
      ring.setAttribute('stroke-width', '1.2');

      const dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('r', '2.5');
      dot.setAttribute('fill', '#f6d179');

      this.svgLayer.appendChild(path);
      this.svgLayer.appendChild(ring);
      this.svgLayer.appendChild(dot);
      this.svgLines.set(c.id, { path, dot, ring });
    }

    this.calloutOverlay.appendChild(leftCol);
    this.calloutOverlay.appendChild(rightCol);
    this.container.appendChild(this.calloutOverlay);

    // 2. Main HUD Layer
    const hud = document.createElement('div');
    hud.className = 'hud-layer';

    // Top-left minimal museum header
    const header = document.createElement('header');
    header.className = 'museum-header';
    header.innerHTML = `
      <div class="header-kicker">FORBIDDEN CORNER TOWER · 1:80 TIMBER ARCHITECTURE</div>
      <div class="header-title">故宫角楼 · 榫卯斗拱解剖沙盘</div>
      <div class="header-telemetry">
        <span class="telemetry-item">木构组件<strong id="hud-parts">${assemblyCount}</strong></span>
        <span class="telemetry-item">榫卯拆解<strong id="hud-explode">0%</strong></span>
        <span class="telemetry-item">京华天色<strong id="hud-climate">紫禁飞雪</strong></span>
      </div>
    `;
    hud.appendChild(header);
    this.hudExclusionEls.push(header);

    this.elAssemblyCount = header.querySelector('#hud-parts')!;
    this.elExplodePct = header.querySelector('#hud-explode')!;
    this.elClimateText = header.querySelector('#hud-climate')!;
    this.elAssemblyCount.textContent = `${assemblyCount} 件`;

    // Top-right 3 Beijing Palace Atmosphere pills + [M] 宫阙原声
    const climateBar = document.createElement('div');
    climateBar.className = 'climate-bar';

    const pillGroup = document.createElement('div');
    pillGroup.className = 'pill-group';

    (['snow', 'sunset', 'rain'] as WeatherMode[]).forEach((mode) => {
      const btn = document.createElement('button');
      btn.className = 'pill-btn';
      btn.type = 'button';
      btn.textContent = CLIMATE_LABELS[mode];
      btn.addEventListener('click', () => callbacks.onSelectWeather(mode));
      pillGroup.appendChild(btn);
      this.weatherButtons.set(mode, btn);
    });
    climateBar.appendChild(pillGroup);

    this.audioBtn = document.createElement('button');
    this.audioBtn.className = 'audio-btn';
    this.audioBtn.type = 'button';
    this.audioBtn.textContent = '[M] 宫阙原声';
    this.audioBtn.addEventListener('click', () => callbacks.onToggleAudio());
    climateBar.appendChild(this.audioBtn);

    hud.appendChild(climateBar);
    this.hudExclusionEls.push(climateBar);

    // Bottom Control Dock
    const dock = document.createElement('nav');
    dock.className = 'control-dock';

    const dockItems: { view: ViewMode; key: string; label: string }[] = [
      { view: 'hero', key: '1', label: '角楼全景' },
      { view: 'detail', key: '2', label: '斗拱飞檐特写' },
      { view: 'explode', key: '4', label: '榫卯爆炸拆解' },
    ];
    for (const item of dockItems) {
      const btn = document.createElement('button');
      btn.className = 'dock-btn';
      btn.type = 'button';
      btn.innerHTML = `<span class="kbd">${item.key}</span><span>${item.label}</span>`;
      btn.addEventListener('click', () => callbacks.onSelectView(item.view));
      dock.appendChild(btn);
      this.viewButtons.set(item.view, btn);
    }

    const sep = document.createElement('div');
    sep.className = 'dock-sep';
    dock.appendChild(sep);

    this.cycleBtn = document.createElement('button');
    this.cycleBtn.className = 'dock-btn';
    this.cycleBtn.type = 'button';
    this.cycleBtn.innerHTML = `<span class="kbd">Space</span><span>榫卯组装演示</span>`;
    this.cycleBtn.addEventListener('click', () => callbacks.onToggleCycle());
    dock.appendChild(this.cycleBtn);

    hud.appendChild(dock);
    this.hudExclusionEls.push(dock);
    this.container.appendChild(hud);
  }

  public syncState(
    view: ViewMode,
    weather: WeatherMode,
    explodeProgress: number,
    animateCycle: boolean,
    audioOn: boolean
  ): void {
    this.elExplodePct.textContent = `${Math.round(explodeProgress * 100)}%`;
    this.elClimateText.textContent = CLIMATE_LABELS[weather];

    for (const [k, btn] of this.viewButtons) {
      btn.classList.toggle('active', k === view);
    }
    for (const [k, btn] of this.weatherButtons) {
      btn.classList.toggle('active', k === weather);
    }
    this.cycleBtn.classList.toggle('active', animateCycle);
    this.audioBtn.classList.toggle('active', audioOn);
    this.audioBtn.textContent = audioOn ? '[M] 宫阙原声 · 开' : '[M] 宫阙原声';

    // Show the 8 《营造法式》 CAD callout cards cleanly when exploded (>= 0.45)
    const shouldShow = explodeProgress >= 0.45;
    if (shouldShow !== this.calloutsVisible) {
      this.calloutsVisible = shouldShow;
      this.calloutOverlay.classList.toggle('visible', shouldShow);
    }
  }

  /**
   * Projects live 3D assembly anchor points onto screen coordinates and routes
   * clean bent-elbow SVG CAD leader lines from each card edge to its timber joint.
   */
  public updateCalloutLeaders(
    camera: THREE.PerspectiveCamera,
    layerGroups: Map<string, THREE.Object3D>
  ): void {
    if (!this.calloutsVisible) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const worldPt = new THREE.Vector3();

    for (const c of this.callouts) {
      const card = this.cardElements.get(c.id);
      const svg = this.svgLines.get(c.id);
      const layer = layerGroups.get(c.layerId);
      if (!card || !svg || !layer) continue;

      worldPt.set(c.anchorLocal[0], c.anchorLocal[1], c.anchorLocal[2]);
      layer.localToWorld(worldPt);
      worldPt.project(camera);

      const tx = (worldPt.x * 0.5 + 0.5) * vw;
      const ty = (-worldPt.y * 0.5 + 0.5) * vh;

      const rect = card.getBoundingClientRect();
      const sx = c.side === 'left' ? rect.right : rect.left;
      const sy = rect.top + rect.height * 0.5;
      const elbowX = c.side === 'left' ? sx + 34 : sx - 34;

      svg.path.setAttribute(
        'd',
        `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${elbowX.toFixed(1)} ${sy.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)}`
      );
      svg.dot.setAttribute('cx', tx.toFixed(1));
      svg.dot.setAttribute('cy', ty.toFixed(1));
      svg.ring.setAttribute('cx', tx.toFixed(1));
      svg.ring.setAttribute('cy', ty.toFixed(1));
    }
  }

  /**
   * Audits live DOM rectangles of all visible callout cards against each other,
   * against HUD bars, and against viewport bounds for deterministic QA reporting.
   */
  public auditCalloutLayout(): CalloutLayoutAudit {
    if (!this.calloutsVisible) {
      return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rects: DOMRect[] = [];
    let outOfBounds = 0;

    for (const el of this.cardElements.values()) {
      const r = el.getBoundingClientRect();
      rects.push(r);
      if (r.left < 0 || r.top < 0 || r.right > vw || r.bottom > vh) {
        outOfBounds++;
      }
    }

    const intersects = (a: DOMRect, b: DOMRect) =>
      !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);

    let overlaps = 0;
    // Pairwise card-vs-card overlap check
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        if (intersects(rects[i], rects[j])) overlaps++;
      }
    }
    // Card-vs-HUD bar overlap check
    const hudRects = this.hudExclusionEls.map((el) => el.getBoundingClientRect());
    for (const cr of rects) {
      for (const hr of hudRects) {
        if (intersects(cr, hr)) overlaps++;
      }
    }

    return {
      calloutCount: rects.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
    };
  }
}
