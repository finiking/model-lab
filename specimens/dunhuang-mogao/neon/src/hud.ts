import * as THREE from 'three';
import type { CalloutSpec, ViewMode, WeatherMode } from './types';

export interface HudCallbacks {
  onSelectWeather: (w: WeatherMode) => void;
  onSelectView: (v: ViewMode) => void;
  onToggleCeremony: () => void;
  onToggleAudio: () => void;
}

export interface CalloutMetrics {
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

const CLIMATE_LABELS: Record<WeatherMode, string> = {
  sunset: '大漠落日',
  night: '沙暴月夜',
  snow: '敦煌飞雪',
};

export class MuseumHud {
  private readonly weatherBtns: HTMLButtonElement[];
  private readonly viewBtns: HTMLButtonElement[];
  private readonly ceremonyBtn: HTMLButtonElement;
  private readonly audioBtn: HTMLButtonElement;
  private readonly climateLabelEl: HTMLElement;
  private readonly ceremonyToastEl: HTMLElement;
  private readonly calloutLayer: HTMLElement;
  private readonly calloutSvg: SVGSVGElement;
  private readonly calloutCardsRoot: HTMLElement;

  private readonly cards: { spec: CalloutSpec; el: HTMLDivElement }[] = [];
  private readonly tmpVec = new THREE.Vector3();
  private lastCalloutMetrics: CalloutMetrics = {
    calloutCount: 0,
    calloutOverlaps: 0,
    calloutOutOfBounds: 0,
  };

  constructor(specs: CalloutSpec[], callbacks: HudCallbacks) {
    this.weatherBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-weather]'));
    this.viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'));
    this.ceremonyBtn = document.getElementById('btn-ceremony') as HTMLButtonElement;
    this.audioBtn = document.getElementById('btn-audio') as HTMLButtonElement;
    this.climateLabelEl = document.getElementById('telemetry-climate') as HTMLElement;
    this.ceremonyToastEl = document.getElementById('ceremony-toast') as HTMLElement;
    this.calloutLayer = document.getElementById('callout-layer') as HTMLElement;
    this.calloutSvg = document.getElementById('callout-svg') as unknown as SVGSVGElement;
    this.calloutCardsRoot = document.getElementById('callout-cards') as HTMLElement;

    this.weatherBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = btn.dataset.weather as WeatherMode;
        callbacks.onSelectWeather(w);
      });
    });

    this.viewBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.view as ViewMode;
        callbacks.onSelectView(v);
      });
    });

    this.ceremonyBtn.addEventListener('click', () => callbacks.onToggleCeremony());
    this.audioBtn.addEventListener('click', () => callbacks.onToggleAudio());

    // Build 8 crisp Chinese CAD callout cards (4 left + 4 right)
    this.calloutCardsRoot.innerHTML = '';
    for (const spec of specs) {
      const card = document.createElement('div');
      card.className = `cad-card side-${spec.side}`;
      card.innerHTML = `
        <div class="cad-card-head">
          <span class="cad-idx">${spec.indexLabel}</span>
          <span class="cad-title">${spec.title}</span>
        </div>
        <div class="cad-desc">${spec.desc}</div>
      `;
      this.calloutCardsRoot.appendChild(card);
      this.cards.push({ spec, el: card });
    }
  }

  public syncState(
    weather: WeatherMode,
    view: ViewMode,
    ceremonyActive: boolean,
    audioEnabled: boolean
  ): void {
    this.climateLabelEl.textContent = CLIMATE_LABELS[weather];

    for (const b of this.weatherBtns) {
      b.classList.toggle('active', b.dataset.weather === weather);
    }
    for (const b of this.viewBtns) {
      b.classList.toggle('active', b.dataset.view === view);
    }
    this.ceremonyBtn.classList.toggle('active', ceremonyActive);
    this.ceremonyToastEl.classList.toggle('visible', ceremonyActive);
    this.audioBtn.classList.toggle('active', audioEnabled);
  }

  public updateCallouts(camera: THREE.Camera, explodeProgress: number): void {
    const visible = explodeProgress >= 0.35;
    this.calloutLayer.classList.toggle('visible', visible);
    this.calloutLayer.setAttribute('aria-hidden', visible ? 'false' : 'true');

    if (!visible) {
      this.calloutSvg.innerHTML = '';
      this.lastCalloutMetrics = { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = 242;
    const marginX = 20;

    // Safe vertical corridor avoiding top header/pills (top >= 116px) and bottom dock (bottom <= vh - 96px)
    const topSafe = 116;
    const bottomSafe = vh - 98;
    const corridorH = Math.max(280, bottomSafe - topSafe);

    type ProjectedCard = {
      spec: CalloutSpec;
      el: HTMLDivElement;
      ax: number;
      ay: number;
    };

    const leftItems: ProjectedCard[] = [];
    const rightItems: ProjectedCard[] = [];

    for (const item of this.cards) {
      const worldPt = this.tmpVec.copy(item.spec.localOffset);
      if (item.spec.anchorObject) {
        item.spec.anchorObject.updateWorldMatrix(true, false);
        worldPt.applyMatrix4(item.spec.anchorObject.matrixWorld);
      }
      worldPt.project(camera);
      const ax = THREE.MathUtils.clamp((worldPt.x * 0.5 + 0.5) * vw, cardW + marginX + 24, vw - cardW - marginX - 24);
      const ay = THREE.MathUtils.clamp((-worldPt.y * 0.5 + 0.5) * vh, 60, vh - 60);

      const projected: ProjectedCard = { spec: item.spec, el: item.el, ax, ay };
      if (item.spec.side === 'left') leftItems.push(projected);
      else rightItems.push(projected);
    }

    // Sort vertically by anchor screen Y to minimize leader-line crossings
    leftItems.sort((a, b) => a.ay - b.ay);
    rightItems.sort((a, b) => a.ay - b.ay);

    const svgParts: string[] = [];

    const layoutColumn = (items: ProjectedCard[], side: 'left' | 'right') => {
      const n = items.length;
      if (n === 0) return;
      const slotH = corridorH / n;
      const xPos = side === 'left' ? marginX : vw - marginX - cardW;

      items.forEach((item, idx) => {
        const cardH = Math.max(58, item.el.offsetHeight || 62);
        const slotCenterY = topSafe + slotH * (idx + 0.5);
        const yPos = Math.round(THREE.MathUtils.clamp(slotCenterY - cardH * 0.5, topSafe, bottomSafe - cardH));

        item.el.style.left = `${Math.round(xPos)}px`;
        item.el.style.top = `${yPos}px`;

        // Crisp elbow SVG leader line from card edge -> elbow -> 3D anchor
        const edgeX = side === 'left' ? xPos + cardW : xPos;
        const edgeY = yPos + cardH * 0.5;
        const elbowX = side === 'left' ? edgeX + 28 : edgeX - 28;

        svgParts.push(
          `<polyline points="${edgeX.toFixed(1)},${edgeY.toFixed(1)} ${elbowX.toFixed(1)},${edgeY.toFixed(1)} ${item.ax.toFixed(1)},${item.ay.toFixed(1)}" fill="none" stroke="rgba(232,189,114,0.78)" stroke-width="1.35" stroke-dasharray="4 3" />`,
          `<circle cx="${edgeX.toFixed(1)}" cy="${edgeY.toFixed(1)}" r="3.2" fill="#e6bd72" />`,
          `<circle cx="${item.ax.toFixed(1)}" cy="${item.ay.toFixed(1)}" r="4.6" fill="rgba(230,189,114,0.28)" stroke="#f5d283" stroke-width="1.5" />`
        );
      });
    };

    layoutColumn(leftItems, 'left');
    layoutColumn(rightItems, 'right');

    this.calloutSvg.innerHTML = svgParts.join('');

    // Measure actual DOM bounding rects for accurate telemetry (0 overlaps, 0 HUD overlaps, 0 OOB)
    const rects = this.cards.map((c) => c.el.getBoundingClientRect());
    const hudEls = [
      document.getElementById('hud-header'),
      document.getElementById('hud-top-right'),
      document.getElementById('hud-dock'),
    ].filter(Boolean) as HTMLElement[];
    const hudRects = hudEls.map((el) => el.getBoundingClientRect());

    let overlaps = 0;
    let outOfBounds = 0;

    const intersects = (a: DOMRect, b: DOMRect) =>
      a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;

    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r.left < 0 || r.top < 0 || r.right > vw + 0.5 || r.bottom > vh + 0.5) {
        outOfBounds++;
      }
      for (let j = i + 1; j < rects.length; j++) {
        if (intersects(r, rects[j])) overlaps++;
      }
      for (const hr of hudRects) {
        if (intersects(r, hr)) overlaps++;
      }
    }

    this.lastCalloutMetrics = {
      calloutCount: rects.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
    };
  }

  public getCalloutMetrics(): CalloutMetrics {
    return this.lastCalloutMetrics;
  }
}
