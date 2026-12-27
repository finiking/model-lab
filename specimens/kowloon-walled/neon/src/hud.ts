import * as THREE from 'three';
import { CAD_CALLOUTS, WEATHER_LABELS, type ViewMode, type WeatherMode } from './types';

export interface HudCallbacks {
  onViewChange: (view: ViewMode) => void;
  onWeatherChange: (weather: WeatherMode) => void;
  onToggleAudio: () => void;
  onTriggerFlyover: () => void;
}

export interface CalloutMeasureResult {
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

export class DioramaHud {
  private root: HTMLElement;
  private headerEl!: HTMLElement;
  private weatherPillsEl!: HTMLElement;
  private dockEl!: HTMLElement;
  private weatherTelemetryEl!: HTMLElement;
  private altTelemetryEl!: HTMLElement;
  private audioBtn!: HTMLButtonElement;
  private flyoverBtn!: HTMLButtonElement;
  private weatherButtons = new Map<WeatherMode, HTMLButtonElement>();
  private viewButtons = new Map<ViewMode, HTMLButtonElement>();

  // CAD Callout overlay elements
  private cadLayer!: HTMLElement;
  private cadSvg!: SVGSVGElement;
  private calloutCards: Array<{
    spec: (typeof CAD_CALLOUTS)[number];
    el: HTMLElement;
    line: SVGLineElement;
    dot: SVGCircleElement;
  }> = [];

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.injectStyles();
    this.buildDom(callbacks);
  }

  private injectStyles(): void {
    const style = document.createElement('style');
    style.textContent = `
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body, #app {
        width: 100%; height: 100%; overflow: hidden;
        background: #070c14;
        font-family: "PingFang HK", "PingFang TC", "Hiragino Sans GB", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #f0ece2;
        user-select: none;
        -webkit-font-smoothing: antialiased;
      }
      #scene-canvas {
        position: fixed; inset: 0; width: 100%; height: 100%; display: block;
      }
      #hud-root {
        position: fixed; inset: 0; pointer-events: none; z-index: 10;
      }

      /* Top-left museum header */
      .hud-header {
        position: fixed; top: 18px; left: 20px;
        padding: 11px 16px 10px;
        background: linear-gradient(135deg, rgba(11, 16, 24, 0.80), rgba(14, 19, 28, 0.64));
        border: 1px solid rgba(224, 184, 112, 0.28);
        border-left: 3px solid #e0a64b;
        border-radius: 6px;
        backdrop-filter: blur(10px);
        max-width: 410px;
      }
      .hud-kicker {
        font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase;
        color: #d9a95b; font-weight: 600; margin-bottom: 3px;
      }
      .hud-title {
        font-size: 17px; font-weight: 700; letter-spacing: 0.04em; color: #f6f2e9;
        line-height: 1.25;
      }
      .hud-telemetry {
        display: flex; align-items: center; gap: 10px; margin-top: 6px;
        font-size: 11px; color: rgba(232, 226, 214, 0.78);
        font-variant-numeric: tabular-nums;
      }
      .hud-telemetry .sep { color: rgba(224, 184, 112, 0.42); }
      .hud-telemetry .val { color: #7ee2c8; font-weight: 600; }

      /* Top-right atmosphere pills + audio toggle */
      .hud-top-right {
        position: fixed; top: 18px; right: 20px;
        display: flex; align-items: center; gap: 8px;
        pointer-events: auto;
      }
      .pill-group {
        display: flex; gap: 4px; padding: 4px;
        background: rgba(11, 16, 24, 0.76);
        border: 1px solid rgba(224, 184, 112, 0.24);
        border-radius: 999px;
        backdrop-filter: blur(10px);
      }
      .hud-pill {
        appearance: none; border: none; background: transparent;
        color: rgba(240, 236, 226, 0.76);
        font-size: 12px; font-weight: 600; letter-spacing: 0.03em;
        padding: 6px 12px; border-radius: 999px; cursor: pointer;
        transition: background 0.2s, color 0.2s, box-shadow 0.2s;
        font-family: inherit;
      }
      .hud-pill:hover { color: #ffffff; background: rgba(255, 255, 255, 0.08); }
      .hud-pill.active {
        background: linear-gradient(135deg, rgba(224, 152, 68, 0.92), rgba(196, 102, 54, 0.92));
        color: #120d08;
        box-shadow: 0 0 12px rgba(232, 148, 68, 0.35);
      }
      .audio-pill {
        background: rgba(11, 16, 24, 0.76);
        border: 1px solid rgba(110, 218, 194, 0.32);
        color: #9be8d6;
        padding: 7px 13px; border-radius: 999px;
        font-size: 12px; font-weight: 600; cursor: pointer;
        backdrop-filter: blur(10px);
        font-family: inherit;
        transition: all 0.2s;
      }
      .audio-pill:hover { background: rgba(24, 42, 46, 0.85); color: #d4fff5; }
      .audio-pill.active {
        background: rgba(54, 184, 152, 0.28);
        border-color: #5ee2c4;
        color: #dcfff6;
      }

      /* Bottom sleek museum control dock */
      .hud-dock {
        position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%);
        display: flex; align-items: center; gap: 6px; padding: 6px 8px;
        background: rgba(10, 15, 23, 0.82);
        border: 1px solid rgba(224, 184, 112, 0.28);
        border-radius: 12px;
        backdrop-filter: blur(12px);
        pointer-events: auto;
        box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
      }
      .dock-btn {
        appearance: none; border: 1px solid transparent; background: transparent;
        color: rgba(240, 236, 226, 0.84);
        font-size: 12.5px; font-weight: 600;
        padding: 7px 13px; border-radius: 8px; cursor: pointer;
        display: inline-flex; align-items: center; gap: 6px;
        font-family: inherit; white-space: nowrap;
        transition: all 0.2s;
      }
      .dock-btn .kbd {
        font-size: 10px; padding: 1px 5px; border-radius: 4px;
        background: rgba(255, 255, 255, 0.10);
        border: 1px solid rgba(255, 255, 255, 0.16);
        color: #e4ba70; font-weight: 700;
      }
      .dock-btn:hover { background: rgba(255, 255, 255, 0.08); color: #ffffff; }
      .dock-btn.active {
        background: rgba(224, 166, 75, 0.22);
        border-color: rgba(224, 166, 75, 0.65);
        color: #fff6e2;
      }
      .dock-btn.flyover-btn {
        border-color: rgba(94, 226, 196, 0.36);
        color: #a8f0de;
      }
      .dock-btn.flyover-btn.active {
        background: rgba(72, 206, 174, 0.24);
        border-color: #62e4c4;
        color: #e6fff9;
      }
      .dock-divider {
        width: 1px; height: 22px; background: rgba(224, 184, 112, 0.24); margin: 0 2px;
      }

      /* CAD Explode Callout Overlay */
      .cad-layer {
        position: fixed; inset: 0; pointer-events: none;
        display: none;
      }
      .cad-layer.visible { display: block; }
      .cad-svg {
        position: fixed; inset: 0; width: 100%; height: 100%; overflow: visible;
      }
      .cad-card {
        position: fixed;
        width: 244px;
        padding: 9px 12px 9px 13px;
        background: linear-gradient(135deg, rgba(9, 14, 22, 0.88), rgba(14, 21, 32, 0.80));
        border: 1px solid rgba(224, 184, 112, 0.34);
        border-radius: 6px;
        backdrop-filter: blur(8px);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42);
      }
      .cad-card-code {
        font-size: 9.5px; letter-spacing: 0.12em; font-weight: 700;
        text-transform: uppercase; margin-bottom: 2px;
      }
      .cad-card-title {
        font-size: 13.5px; font-weight: 700; color: #f6f2e8; line-height: 1.25;
      }
      .cad-card-sub {
        font-size: 11px; color: rgba(225, 220, 210, 0.78); margin-top: 2px; line-height: 1.3;
      }
    `;
    document.head.appendChild(style);
  }

  private buildDom(cb: HudCallbacks): void {
    // 1. Top-left minimal museum header
    this.headerEl = document.createElement('div');
    this.headerEl.className = 'hud-header';
    this.headerEl.innerHTML = `
      <div class="hud-kicker">KOWLOON WALLED CITY · 1:150 URBAN LABYRINTH CUTAWAY</div>
      <div class="hud-title">九龙城寨 · 立体迷宫与启德客机</div>
      <div class="hud-telemetry">
        <span>密度 <span class="val">125 万/km²</span></span>
        <span class="sep">|</span>
        <span>进近高度 <span class="val" id="tel-alt">18m</span></span>
        <span class="sep">|</span>
        <span id="tel-weather">霓虹雨夜 · 27°C</span>
      </div>
    `;
    this.root.appendChild(this.headerEl);
    this.weatherTelemetryEl = this.headerEl.querySelector('#tel-weather')!;
    this.altTelemetryEl = this.headerEl.querySelector('#tel-alt')!;

    // 2. Top-right weather pills + audio toggle
    this.weatherPillsEl = document.createElement('div');
    this.weatherPillsEl.className = 'hud-top-right';

    const pillGroup = document.createElement('div');
    pillGroup.className = 'pill-group';

    (['rain', 'dusk', 'typhoon'] as WeatherMode[]).forEach((mode) => {
      const btn = document.createElement('button');
      btn.className = 'hud-pill';
      btn.textContent = WEATHER_LABELS[mode].zh;
      btn.addEventListener('click', () => cb.onWeatherChange(mode));
      pillGroup.appendChild(btn);
      this.weatherButtons.set(mode, btn);
    });

    this.audioBtn = document.createElement('button');
    this.audioBtn.className = 'audio-pill';
    this.audioBtn.textContent = '[M] 城寨原声 · 关';
    this.audioBtn.addEventListener('click', () => cb.onToggleAudio());

    this.weatherPillsEl.append(pillGroup, this.audioBtn);
    this.root.appendChild(this.weatherPillsEl);

    // 3. Bottom control dock
    this.dockEl = document.createElement('div');
    this.dockEl.className = 'hud-dock';

    const views: Array<{ mode: ViewMode; key: string; label: string }> = [
      { mode: 'hero', key: '1', label: '城寨全景' },
      { mode: 'detail', key: '2', label: '暗巷与客机特写' },
      { mode: 'explode', key: '4', label: '立体迷宫拆解' },
    ];
    for (const v of views) {
      const btn = document.createElement('button');
      btn.className = 'dock-btn';
      btn.innerHTML = `<span class="kbd">${v.key}</span><span>${v.label}</span>`;
      btn.addEventListener('click', () => cb.onViewChange(v.mode));
      this.dockEl.appendChild(btn);
      this.viewButtons.set(v.mode, btn);
    }

    const div = document.createElement('div');
    div.className = 'dock-divider';
    this.dockEl.appendChild(div);

    this.flyoverBtn = document.createElement('button');
    this.flyoverBtn.className = 'dock-btn flyover-btn';
    this.flyoverBtn.innerHTML = `<span class="kbd">Space</span><span>启德客机掠顶</span>`;
    this.flyoverBtn.addEventListener('click', () => cb.onTriggerFlyover());
    this.dockEl.appendChild(this.flyoverBtn);

    this.root.appendChild(this.dockEl);

    // 4. CAD Explode Callouts Overlay (8 crisp Chinese architectural cards + SVG leaders)
    this.cadLayer = document.createElement('div');
    this.cadLayer.className = 'cad-layer';

    this.cadSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.cadSvg.setAttribute('class', 'cad-svg');
    this.cadLayer.appendChild(this.cadSvg);

    for (const spec of CAD_CALLOUTS) {
      const card = document.createElement('div');
      card.className = 'cad-card';
      card.id = spec.id;
      card.style.borderLeft = spec.side === 'left' ? `3px solid ${spec.accent}` : '1px solid rgba(224,184,112,0.34)';
      card.style.borderRight = spec.side === 'right' ? `3px solid ${spec.accent}` : '1px solid rgba(224,184,112,0.34)';
      card.innerHTML = `
        <div class="cad-card-code" style="color:${spec.accent}">${spec.code}</div>
        <div class="cad-card-title">${spec.title}</div>
        <div class="cad-card-sub">${spec.subtitle}</div>
      `;
      this.cadLayer.appendChild(card);

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('stroke', spec.accent);
      line.setAttribute('stroke-width', '1.35');
      line.setAttribute('stroke-opacity', '0.82');
      line.setAttribute('stroke-dasharray', '4 3');
      this.cadSvg.appendChild(line);

      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', '3.6');
      dot.setAttribute('fill', spec.accent);
      dot.setAttribute('stroke', '#090e16');
      dot.setAttribute('stroke-width', '1.4');
      this.cadSvg.appendChild(dot);

      this.calloutCards.push({ spec, el: card, line, dot });
    }

    this.root.appendChild(this.cadLayer);
  }

  public syncState(view: ViewMode, weather: WeatherMode, audioOn: boolean, flyoverActive: boolean, approachAltMeters: number): void {
    this.weatherButtons.forEach((btn, mode) => btn.classList.toggle('active', mode === weather));
    this.viewButtons.forEach((btn, mode) => btn.classList.toggle('active', mode === view));
    this.audioBtn.classList.toggle('active', audioOn);
    this.audioBtn.textContent = audioOn ? '[M] 城寨原声 · 开' : '[M] 城寨原声 · 关';
    this.flyoverBtn.classList.toggle('active', flyoverActive);

    const wInfo = WEATHER_LABELS[weather];
    this.weatherTelemetryEl.textContent = `${wInfo.zh} · ${wInfo.temp}`;
    this.altTelemetryEl.textContent = `${Math.round(approachAltMeters)}m`;
  }

  /**
   * Projects 3D anchors for all 8 CAD callout cards and places them in guaranteed
   * non-overlapping left/right columns cleanly clear of top/bottom HUD elements.
   */
  public updateCadCallouts(
    explodeProgress: number,
    camera: THREE.Camera,
    anchorResolvers: Record<(typeof CAD_CALLOUTS)[number]['anchorGroup'], THREE.Object3D>
  ): void {
    const visible = explodeProgress >= 0.35;
    this.cadLayer.classList.toggle('visible', visible);
    if (!visible) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Safe vertical corridor below top-left header (~112px) and above bottom dock (~84px)
    const topSafe = 122;
    const bottomSafe = vh - 100;
    const usableH = Math.max(320, bottomSafe - topSafe);
    const cardW = 244;
    const cardH = 74;
    const sideMargin = 20;

    const slotStep = (usableH - cardH) / 3;
    const worldPos = new THREE.Vector3();

    for (const item of this.calloutCards) {
      const { spec, el, line, dot } = item;
      const groupObj = anchorResolvers[spec.anchorGroup];
      worldPos.copy(spec.localAnchor);
      groupObj.localToWorld(worldPos);
      worldPos.project(camera);

      const ax = Math.max(sideMargin + cardW + 8, Math.min(vw - sideMargin - cardW - 8, (worldPos.x * 0.5 + 0.5) * vw));
      const ay = Math.max(topSafe - 24, Math.min(bottomSafe + 10, (-worldPos.y * 0.5 + 0.5) * vh));

      const cardLeft = spec.side === 'left' ? sideMargin : vw - sideMargin - cardW;
      const cardTop = Math.round(topSafe + spec.slot * slotStep);

      el.style.left = `${cardLeft}px`;
      el.style.top = `${cardTop}px`;

      const anchorEdgeX = spec.side === 'left' ? cardLeft + cardW : cardLeft;
      const anchorEdgeY = cardTop + cardH * 0.5;

      line.setAttribute('x1', String(anchorEdgeX));
      line.setAttribute('y1', String(anchorEdgeY));
      line.setAttribute('x2', String(ax));
      line.setAttribute('y2', String(ay));

      dot.setAttribute('cx', String(ax));
      dot.setAttribute('cy', String(ay));
    }
  }

  /**
   * Computes exact DOM overlap & viewport-bounds telemetry for window.__getDioramaMetrics().
   */
  public measureCallouts(explodeProgress: number): CalloutMeasureResult {
    if (explodeProgress < 0.35) {
      return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rects = this.calloutCards.map((c) => c.el.getBoundingClientRect());
    const hudRects = [
      this.headerEl.getBoundingClientRect(),
      this.weatherPillsEl.getBoundingClientRect(),
      this.dockEl.getBoundingClientRect(),
    ];

    const intersects = (a: DOMRect, b: DOMRect) =>
      !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);

    let overlaps = 0;
    let outOfBounds = 0;

    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r.left < 0 || r.top < 0 || r.right > vw + 0.5 || r.bottom > vh + 0.5) {
        outOfBounds++;
      }
      for (let j = i + 1; j < rects.length; j++) {
        if (intersects(r, rects[j])) overlaps++;
      }
      for (const h of hudRects) {
        if (intersects(r, h)) overlaps++;
      }
    }

    return {
      calloutCount: rects.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
    };
  }
}
