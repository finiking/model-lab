import * as THREE from 'three';
import type { CalloutSpec, ViewMode, WeatherMode } from './types';

export interface HUDCallbacks {
  onSelectView: (view: ViewMode) => void;
  onSelectWeather: (weather: WeatherMode) => void;
  onCycleWeather: () => void;
  onIgnite: () => void;
  onToggleAudio: () => void;
  onToggleHud: () => void;
}

export interface CalloutMetrics {
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

interface CalloutDOMEntry {
  spec: CalloutSpec;
  card: HTMLDivElement;
  line: SVGPolylineElement;
  dot: SVGCircleElement;
  ring: SVGCircleElement;
}

const ACCENT_HEX: Record<CalloutSpec['accent'], string> = {
  vermilion: '#e8562a',
  cyan: '#4cc9ff',
  amber: '#f5a63c',
  ivory: '#dce4ef',
};

const WEATHER_INFO: Record<WeatherMode, { badge: string; orbit: string; cls: string }> = {
  jupiter: {
    badge: '木星洛希极限',
    orbit: '木星洛希极限 70,000km',
    cls: 'badge-jupiter',
  },
  earth: {
    badge: '领航低轨极光',
    orbit: '地球同步轨道 100,000km',
    cls: 'badge-earth',
  },
  flare: {
    badge: '太阳氦闪警报',
    orbit: '高能太阳风警戒状态',
    cls: 'badge-flare',
  },
};

export class StationHUDController {
  private hudRoot: HTMLElement;
  private restoreBtn: HTMLButtonElement;
  private plaque: HTMLElement;
  private topControls: HTMLElement;
  private bottomDock: HTMLElement;
  private atmosphereBadge: HTMLElement;
  private telemetryOrbit: HTMLElement;
  private ignitionBadge: HTMLElement;
  private btnAudio: HTMLButtonElement;
  private audioLabel: HTMLElement;
  private btnIgnite: HTMLButtonElement;
  private weatherButtons: NodeListOf<HTMLButtonElement>;
  private viewButtons: NodeListOf<HTMLButtonElement>;

  private svgLeaders: SVGSVGElement;
  private calloutsWrap: HTMLElement;
  private entries: CalloutDOMEntry[] = [];
  private calloutsActive = false;
  private hudHidden = false;

  private tmpWorld = new THREE.Vector3();
  private tmpProj = new THREE.Vector3();

  constructor(callouts: CalloutSpec[], callbacks: HUDCallbacks) {
    this.hudRoot = document.getElementById('hud-root')!;
    this.restoreBtn = document.getElementById('btn-hud-restore') as HTMLButtonElement;
    this.plaque = document.getElementById('plaque')!;
    this.topControls = document.getElementById('top-controls')!;
    this.bottomDock = document.getElementById('bottom-dock')!;
    this.atmosphereBadge = document.getElementById('atmosphere-badge')!;
    this.telemetryOrbit = document.getElementById('telemetry-orbit')!;
    this.ignitionBadge = document.getElementById('ignition-badge')!;
    this.btnAudio = document.getElementById('btn-audio') as HTMLButtonElement;
    this.audioLabel = document.getElementById('audio-label')!;
    this.btnIgnite = document.getElementById('btn-ignite') as HTMLButtonElement;
    this.weatherButtons = document.querySelectorAll('#top-controls [data-weather]');
    this.viewButtons = document.querySelectorAll('#bottom-dock [data-view]');
    this.svgLeaders = document.getElementById('cad-leaders') as unknown as SVGSVGElement;
    this.calloutsWrap = document.getElementById('cad-callouts')!;

    this.buildCalloutDOM(callouts);
    this.bindEvents(callbacks);
  }

  private buildCalloutDOM(callouts: CalloutSpec[]): void {
    const ns = 'http://www.w3.org/2000/svg';
    this.svgLeaders.innerHTML = '';
    this.calloutsWrap.innerHTML = '';
    this.entries = [];

    for (const spec of callouts) {
      const card = document.createElement('div');
      card.className = `cad-card accent-${spec.accent}`;
      card.dataset.id = spec.id;
      card.innerHTML = `
        <div class="cad-card-head">
          <span class="cad-code">${spec.code}</span>
          <span class="cad-en">${spec.titleEn}</span>
        </div>
        <div class="cad-title">${spec.titleZh}</div>
        <div class="cad-spec">${spec.spec}</div>
      `;
      this.calloutsWrap.appendChild(card);

      const stroke = ACCENT_HEX[spec.accent];

      const line = document.createElementNS(ns, 'polyline');
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', stroke);
      line.setAttribute('stroke-width', '1.25');
      line.setAttribute('stroke-opacity', '0.82');
      this.svgLeaders.appendChild(line);

      const ring = document.createElementNS(ns, 'circle');
      ring.setAttribute('r', '5.5');
      ring.setAttribute('fill', 'none');
      ring.setAttribute('stroke', stroke);
      ring.setAttribute('stroke-width', '1.2');
      ring.setAttribute('stroke-opacity', '0.85');
      this.svgLeaders.appendChild(ring);

      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('r', '2.4');
      dot.setAttribute('fill', stroke);
      this.svgLeaders.appendChild(dot);

      this.entries.push({ spec, card, line, dot, ring });
    }
  }

  private bindEvents(cb: HUDCallbacks): void {
    this.weatherButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = btn.dataset.weather as WeatherMode;
        if (w) cb.onSelectWeather(w);
      });
    });

    this.viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.view as ViewMode;
        if (v) cb.onSelectView(v);
      });
    });

    this.btnIgnite.addEventListener('click', () => cb.onIgnite());
    this.btnAudio.addEventListener('click', () => cb.onToggleAudio());
    document.getElementById('btn-hud')?.addEventListener('click', () => cb.onToggleHud());
    this.restoreBtn.addEventListener('click', () => cb.onToggleHud());

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Digit1') {
        cb.onSelectView('hero');
      } else if (e.code === 'Digit2') {
        cb.onSelectView('detail');
      } else if (e.code === 'Digit3') {
        cb.onCycleWeather();
      } else if (e.code === 'Digit4') {
        cb.onSelectView('explode');
      } else if (e.code === 'Space') {
        e.preventDefault();
        cb.onIgnite();
      } else if (e.code === 'KeyM') {
        cb.onToggleAudio();
      } else if (e.code === 'KeyH') {
        cb.onToggleHud();
      }
    });
  }

  public syncState(
    view: ViewMode,
    weather: WeatherMode,
    ignitionActive: boolean,
    audioOn: boolean,
    hudHidden: boolean
  ): void {
    this.hudHidden = hudHidden;
    this.hudRoot.classList.toggle('hidden', hudHidden);
    this.restoreBtn.classList.toggle('hidden', !hudHidden);

    this.viewButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    this.weatherButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.weather === weather);
    });

    const info = WEATHER_INFO[weather];
    this.atmosphereBadge.textContent = info.badge;
    this.atmosphereBadge.className = `status-badge ${info.cls}`;
    this.telemetryOrbit.textContent = info.orbit;

    this.ignitionBadge.classList.toggle('hidden', !ignitionActive);
    this.btnIgnite.classList.toggle('igniting', ignitionActive);

    this.btnAudio.classList.toggle('audio-on', audioOn);
    this.audioLabel.textContent = audioOn ? '原声开启' : '深空原声';
  }

  /**
   * Projects all 8 CAD callouts cleanly onto 4 Left + 4 Right collision-free rails
   * with orthogonal SVG leader lines, strictly avoiding plaque/pills/dock & viewport edges.
   */
  public updateCallouts(
    camera: THREE.Camera,
    explodeProgress: number,
    viewportW: number,
    viewportH: number
  ): void {
    const show = explodeProgress > 0.45 && !this.hudHidden;
    this.calloutsActive = show;
    this.svgLeaders.classList.toggle('visible', show);
    this.calloutsWrap.classList.toggle('visible', show);

    if (!show) return;

    this.svgLeaders.setAttribute('viewBox', `0 0 ${viewportW} ${viewportH}`);

    // Compute exact 2D screen anchor coordinates for all 8 exploded engineering modules
    const projected = this.entries.map((entry) => {
      entry.spec.anchorObject.updateWorldMatrix(true, false);
      this.tmpWorld
        .copy(entry.spec.localOffset)
        .applyMatrix4(entry.spec.anchorObject.matrixWorld);
      this.tmpProj.copy(this.tmpWorld).project(camera);

      const sx = THREE.MathUtils.clamp((this.tmpProj.x * 0.5 + 0.5) * viewportW, 12, viewportW - 12);
      const sy = THREE.MathUtils.clamp((-this.tmpProj.y * 0.5 + 0.5) * viewportH, 12, viewportH - 12);
      return { entry, sx, sy };
    });

    // Partition strictly into 4 Leftmost + 4 Rightmost by screen X, then sort top-to-bottom by screen Y
    const sortedByX = [...projected].sort((a, b) => a.sx - b.sx);
    const leftItems = sortedByX.slice(0, 4).sort((a, b) => a.sy - b.sy);
    const rightItems = sortedByX.slice(4, 8).sort((a, b) => a.sy - b.sy);

    const cardW = 234;
    const cardH = 72;
    const marginX = 20;

    // Safe vertical corridor strictly below top-left plaque / top-right pills and above bottom dock
    const plaqueRect = this.plaque.getBoundingClientRect();
    const topCtrlRect = this.topControls.getBoundingClientRect();
    const dockRect = this.bottomDock.getBoundingClientRect();

    const leftTopSafe = Math.max(152, Math.ceil(plaqueRect.bottom + 18));
    const rightTopSafe = Math.max(92, Math.ceil(topCtrlRect.bottom + 24));
    const bottomSafe = Math.min(viewportH - 96, Math.floor(dockRect.top - 18));

    const placeRail = (
      items: typeof projected,
      side: 'left' | 'right',
      topSafe: number
    ) => {
      const n = items.length;
      const availH = Math.max(n * cardH + (n - 1) * 10, bottomSafe - topSafe);
      const totalCardsH = n * cardH;
      const gap = Math.max(10, Math.min(34, (availH - totalCardsH) / Math.max(1, n - 1)));
      const blockH = totalCardsH + gap * (n - 1);
      const startY = topSafe + Math.max(0, (availH - blockH) * 0.5);

      const cardX = side === 'left' ? marginX : viewportW - marginX - cardW;

      items.forEach((item, idx) => {
        const cardY = Math.round(startY + idx * (cardH + gap));
        const { entry, sx, sy } = item;

        entry.card.classList.toggle('side-left', side === 'left');
        entry.card.classList.toggle('side-right', side === 'right');
        entry.card.style.left = `${cardX}px`;
        entry.card.style.top = `${cardY}px`;

        const portX = side === 'left' ? cardX + cardW : cardX;
        const portY = cardY + cardH * 0.5;
        const elbowX = side === 'left' ? portX + 26 : portX - 26;

        entry.line.setAttribute(
          'points',
          `${portX.toFixed(1)},${portY.toFixed(1)} ${elbowX.toFixed(1)},${portY.toFixed(
            1
          )} ${sx.toFixed(1)},${sy.toFixed(1)}`
        );
        entry.dot.setAttribute('cx', sx.toFixed(1));
        entry.dot.setAttribute('cy', sy.toFixed(1));
        entry.ring.setAttribute('cx', sx.toFixed(1));
        entry.ring.setAttribute('cy', sy.toFixed(1));
      });
    };

    placeRail(leftItems, 'left', leftTopSafe);
    placeRail(rightItems, 'right', rightTopSafe);
  }

  /**
   * Computes true DOM bounding-box overlap & out-of-bounds metrics for automated QA verification.
   */
  public getCalloutMetrics(): CalloutMetrics {
    if (!this.calloutsActive) {
      return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    const rects = this.entries.map((e) => e.card.getBoundingClientRect());
    const hudRects = [
      this.plaque.getBoundingClientRect(),
      this.topControls.getBoundingClientRect(),
      this.bottomDock.getBoundingClientRect(),
    ];

    const intersects = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right - 1 &&
      a.right > b.left + 1 &&
      a.top < b.bottom - 1 &&
      a.bottom > b.top + 1;

    let overlaps = 0;
    let outOfBounds = 0;

    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r.left < 0 || r.top < 0 || r.right > w || r.bottom > h) {
        outOfBounds++;
      }
      for (let j = i + 1; j < rects.length; j++) {
        if (intersects(r, rects[j])) overlaps++;
      }
      for (const hr of hudRects) {
        if (intersects(r, hr)) overlaps++;
      }
    }

    return {
      calloutCount: rects.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
    };
  }
}
