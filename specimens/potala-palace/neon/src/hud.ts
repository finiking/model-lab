import * as THREE from 'three';
import { CalloutAnchorDef, PotalaRig } from './potala';
import { WeatherMode } from './environment';

export type ViewPreset = 'hero' | 'detail' | 'explode';

export interface HudCallbacks {
  onSelectView: (view: ViewPreset) => void;
  onSelectWeather: (weather: WeatherMode) => void;
  onCycleWeather: () => void;
  onToggleAlpenglow: () => void;
  onToggleAudio: () => boolean;
}

export interface CalloutMetrics {
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

interface CardItem {
  def: CalloutAnchorDef;
  el: HTMLDivElement;
  pathEl: SVGPathElement;
  dotEl: SVGCircleElement;
  ringEl: SVGCircleElement;
}

const WEATHER_LABELS: Record<WeatherMode, string> = {
  sunrise: '日照金山',
  night: '酥油灯夜',
  snow: '雪域飞雪',
};

export class MuseumHUD {
  private cards: CardItem[] = [];
  private cadOverlay: HTMLElement;
  private cadSvg: SVGSVGElement;
  private cadCardsLayer: HTMLElement;
  private telemetryClimate: HTMLElement;
  private sweepBanner: HTMLElement;
  private btnAudio: HTMLButtonElement;
  private audioLabel: HTMLElement;
  private btnAlpenglow: HTMLButtonElement;
  private weatherButtons: NodeListOf<HTMLButtonElement>;
  private viewButtons: NodeListOf<HTMLButtonElement>;
  private cadVisible = false;
  private tempVec = new THREE.Vector3();

  constructor(anchors: CalloutAnchorDef[], callbacks: HudCallbacks) {
    this.cadOverlay = document.getElementById('cad-overlay')!;
    this.cadSvg = document.getElementById('cad-svg') as unknown as SVGSVGElement;
    this.cadCardsLayer = document.getElementById('cad-cards-layer')!;
    this.telemetryClimate = document.getElementById('telemetry-climate')!;
    this.sweepBanner = document.getElementById('sweep-banner')!;
    this.btnAudio = document.getElementById('btn-audio') as HTMLButtonElement;
    this.audioLabel = document.getElementById('audio-label')!;
    this.btnAlpenglow = document.getElementById('btn-alpenglow') as HTMLButtonElement;
    this.weatherButtons = document.querySelectorAll<HTMLButtonElement>('[data-weather]');
    this.viewButtons = document.querySelectorAll<HTMLButtonElement>('[data-view]');

    this.buildCalloutDOM(anchors);
    this.bindEvents(callbacks);
  }

  private buildCalloutDOM(anchors: CalloutAnchorDef[]): void {
    const ns = 'http://www.w3.org/2000/svg';
    this.cadSvg.innerHTML = '';
    this.cadCardsLayer.innerHTML = '';

    for (const def of anchors) {
      const el = document.createElement('div');
      el.className = `cad-card side-${def.side}`;
      el.dataset.id = def.id;
      el.innerHTML = `
        <div class="cad-card-head">
          <span class="cad-title">${def.title}</span>
          <span class="cad-code">${def.code}</span>
        </div>
        <div class="cad-desc">${def.desc}</div>
      `;
      this.cadCardsLayer.appendChild(el);

      const pathEl = document.createElementNS(ns, 'path');
      pathEl.setAttribute('fill', 'none');
      pathEl.setAttribute('stroke', 'rgba(234, 185, 103, 0.82)');
      pathEl.setAttribute('stroke-width', '1.35');
      pathEl.setAttribute('stroke-dasharray', '4 2.5');
      this.cadSvg.appendChild(pathEl);

      const ringEl = document.createElementNS(ns, 'circle');
      ringEl.setAttribute('r', '5.5');
      ringEl.setAttribute('fill', 'rgba(234, 185, 103, 0.22)');
      ringEl.setAttribute('stroke', 'rgba(244, 206, 132, 0.92)');
      ringEl.setAttribute('stroke-width', '1.2');
      this.cadSvg.appendChild(ringEl);

      const dotEl = document.createElementNS(ns, 'circle');
      dotEl.setAttribute('r', '2.5');
      dotEl.setAttribute('fill', '#ffe3a3');
      this.cadSvg.appendChild(dotEl);

      this.cards.push({ def, el, pathEl, dotEl, ringEl });
    }
  }

  private bindEvents(callbacks: HudCallbacks): void {
    this.weatherButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = btn.dataset.weather as WeatherMode;
        if (w) callbacks.onSelectWeather(w);
      });
    });

    this.viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.view as ViewPreset;
        if (v) callbacks.onSelectView(v);
      });
    });

    this.btnAlpenglow.addEventListener('click', () => {
      callbacks.onToggleAlpenglow();
    });

    this.btnAudio.addEventListener('click', () => {
      const enabled = callbacks.onToggleAudio();
      this.setAudioActive(enabled);
    });

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '1') {
        callbacks.onSelectView('hero');
      } else if (e.key === '2') {
        callbacks.onSelectView('detail');
      } else if (e.key === '3') {
        callbacks.onCycleWeather();
      } else if (e.key === '4') {
        callbacks.onSelectView('explode');
      } else if (e.code === 'Space') {
        e.preventDefault();
        callbacks.onToggleAlpenglow();
      } else if (e.key === 'm' || e.key === 'M') {
        const enabled = callbacks.onToggleAudio();
        this.setAudioActive(enabled);
      }
    });
  }

  public setWeather(weather: WeatherMode): void {
    this.telemetryClimate.textContent = WEATHER_LABELS[weather];
    this.weatherButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.weather === weather);
    });
  }

  public setView(view: ViewPreset): void {
    this.viewButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
  }

  public setAlpenglowActive(active: boolean): void {
    this.btnAlpenglow.classList.toggle('alpenglow-active', active);
    this.sweepBanner.classList.toggle('visible', active);
  }

  public setAudioActive(active: boolean): void {
    this.btnAudio.classList.toggle('active', active);
    this.audioLabel.textContent = active ? '雪域原声 · 鸣' : '雪域原声';
  }

  public updateCallouts(
    camera: THREE.Camera,
    potala: PotalaRig,
    explodeProgress: number
  ): void {
    const shouldShow = explodeProgress >= 0.45;
    if (shouldShow !== this.cadVisible) {
      this.cadVisible = shouldShow;
      this.cadOverlay.classList.toggle('visible', shouldShow);
      this.cadOverlay.setAttribute('aria-hidden', String(!shouldShow));
    }
    if (!shouldShow) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.cadSvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);

    const layerGroupMap: Record<CalloutAnchorDef['layer'], THREE.Group> = {
      bedrock: potala.bedrockGroup,
      white: potala.whitePalaceGroup,
      red: potala.redPalaceGroup,
      roof: potala.roofCrownGroup,
    };

    const projected: Array<{ item: CardItem; ax: number; ay: number }> = [];

    for (const item of this.cards) {
      const grp = layerGroupMap[item.def.layer];
      this.tempVec.copy(item.def.localPos);
      grp.localToWorld(this.tempVec);
      this.tempVec.project(camera);

      const ax = (this.tempVec.x * 0.5 + 0.5) * vw;
      const ay = (-this.tempVec.y * 0.5 + 0.5) * vh;
      projected.push({
        item,
        ax: THREE.MathUtils.clamp(ax, 12, vw - 12),
        ay: THREE.MathUtils.clamp(ay, 12, vh - 12),
      });
    }

    const leftItems = projected
      .filter((p) => p.item.def.side === 'left')
      .sort((a, b) => a.ay - b.ay);
    const rightItems = projected
      .filter((p) => p.item.def.side === 'right')
      .sort((a, b) => a.ay - b.ay);

    // Safe vertical layout band strictly clear of top header/pills (<= 112px) and bottom dock (>= vh - 86px)
    const cardW = 224;
    const cardH = 68;
    const marginX = 22;
    const bandTop = Math.max(122, Math.round(vh * 0.165));
    const bandBottom = Math.min(vh - 96, Math.round(vh * 0.875));
    const usableH = Math.max(cardH * 4 + 36, bandBottom - bandTop);

    const placeColumn = (
      col: Array<{ item: CardItem; ax: number; ay: number }>,
      isLeft: boolean
    ) => {
      const n = col.length;
      const slotSpan = (usableH - cardH) / Math.max(1, n - 1);

      for (let i = 0; i < n; i++) {
        const entry = col[i];
        const cardX = isLeft ? marginX : vw - marginX - cardW;
        const cardY = Math.round(bandTop + i * slotSpan);

        entry.item.el.style.left = `${cardX}px`;
        entry.item.el.style.top = `${cardY}px`;
        entry.item.el.style.width = `${cardW}px`;

        const attachX = isLeft ? cardX + cardW : cardX;
        const attachY = cardY + cardH * 0.5;
        const elbowX = isLeft
          ? Math.min(entry.ax - 12, attachX + 34)
          : Math.max(entry.ax + 12, attachX - 34);

        const d = `M ${attachX.toFixed(1)} ${attachY.toFixed(1)} L ${elbowX.toFixed(1)} ${attachY.toFixed(1)} L ${entry.ax.toFixed(1)} ${entry.ay.toFixed(1)}`;
        entry.item.pathEl.setAttribute('d', d);
        entry.item.dotEl.setAttribute('cx', entry.ax.toFixed(1));
        entry.item.dotEl.setAttribute('cy', entry.ay.toFixed(1));
        entry.item.ringEl.setAttribute('cx', entry.ax.toFixed(1));
        entry.item.ringEl.setAttribute('cy', entry.ay.toFixed(1));
      }
    };

    placeColumn(leftItems, true);
    placeColumn(rightItems, false);
  }

  public computeCalloutMetrics(): CalloutMetrics {
    if (!this.cadVisible) {
      return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rects = this.cards.map((c) => c.el.getBoundingClientRect());
    const hudEls = [
      document.getElementById('hud-header'),
      document.getElementById('hud-top-right'),
      document.getElementById('hud-bottom-dock'),
    ].filter((x): x is HTMLElement => Boolean(x));
    const hudRects = hudEls.map((el) => el.getBoundingClientRect());

    let overlaps = 0;
    let outOfBounds = 0;

    const intersects = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r.left < 0 || r.top < 0 || r.right > vw || r.bottom > vh) {
        outOfBounds++;
      }
      for (let j = i + 1; j < rects.length; j++) {
        if (intersects(r, rects[j])) {
          overlaps++;
        }
      }
      for (const hr of hudRects) {
        if (intersects(r, hr)) {
          overlaps++;
        }
      }
    }

    return {
      calloutCount: rects.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
    };
  }
}
