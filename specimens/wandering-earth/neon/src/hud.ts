import * as THREE from 'three';
import type { CalloutBound, CalloutSpec, DioramaState, ViewMode, WeatherMode } from './types';

export interface HudCallbacks {
  onSelectView: (view: ViewMode) => void;
  onSelectWeather: (weather: WeatherMode) => void;
  onToggleIgnition: () => void;
  onToggleAudio: () => void;
}

interface CardRuntime {
  spec: CalloutSpec;
  el: HTMLDivElement;
  path: SVGPathElement;
  dot: SVGCircleElement;
  ring: SVGCircleElement;
  bound: CalloutBound;
}

export class DioramaHud {
  private root: HTMLElement;
  private headerEl!: HTMLDivElement;
  private teleThrustEl!: HTMLSpanElement;
  private teleSurfEl!: HTMLSpanElement;
  private teleCityEl!: HTMLSpanElement;
  private teleCoreEl!: HTMLSpanElement;
  private weatherBtns = new Map<WeatherMode, HTMLButtonElement>();
  private viewBtns = new Map<ViewMode, HTMLButtonElement>();
  private ignitionBtn!: HTMLButtonElement;
  private audioBtn!: HTMLButtonElement;

  private calloutLayer!: HTMLDivElement;
  private calloutSvg!: SVGSVGElement;
  private cards: CardRuntime[] = [];

  private tmpVec = new THREE.Vector3();

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    this.root = container;
    this.buildDom(callbacks);
  }

  private buildDom(cb: HudCallbacks): void {
    // 1. Top-Left Minimal Museum Header + Live UEG Telemetry
    const header = document.createElement('div');
    header.className = 'hud-header';
    header.innerHTML = `
      <div class="hud-kicker">WANDERING EARTH // PLANETARY ENGINE &amp; UNDERGROUND CITY</div>
      <div class="hud-title">流浪地球 · 行星发动机与地下城剖面</div>
      <div class="hud-telemetry">
        <span class="tele-item"><span class="tele-dot"></span>推力 <span class="tele-val" data-role="thrust">150 亿吨</span></span>
        <span class="tele-item"><span class="tele-dot"></span>地表 <span class="tele-val" data-role="surf">-84°C</span></span>
        <span class="tele-item"><span class="tele-dot amber"></span>地下城 <span class="tele-val" data-role="city">+22°C</span></span>
        <span class="tele-item"><span class="tele-dot amber"></span>炉芯 <span class="tele-val" data-role="core">重核稳态</span></span>
      </div>
    `;
    this.headerEl = header;
    this.teleThrustEl = header.querySelector('[data-role="thrust"]')!;
    this.teleSurfEl = header.querySelector('[data-role="surf"]')!;
    this.teleCityEl = header.querySelector('[data-role="city"]')!;
    this.teleCoreEl = header.querySelector('[data-role="core"]')!;
    this.root.appendChild(header);

    // 2. Top-Right 3 Climate Pills + [M] Audio Toggle
    const topRight = document.createElement('div');
    topRight.className = 'hud-top-right';

    const pillGroup = document.createElement('div');
    pillGroup.className = 'pill-group';
    const modes: Array<{ id: WeatherMode; label: string }> = [
      { id: 'thrust', label: '全功率推进' },
      { id: 'day', label: '极寒白昼' },
      { id: 'festival', label: '春节十二响' },
    ];
    for (const m of modes) {
      const btn = document.createElement('button');
      btn.className = `pill-btn ${m.id}`;
      btn.type = 'button';
      btn.textContent = m.label;
      btn.addEventListener('click', () => cb.onSelectWeather(m.id));
      this.weatherBtns.set(m.id, btn);
      pillGroup.appendChild(btn);
    }

    const audioBtn = document.createElement('button');
    audioBtn.className = 'audio-btn';
    audioBtn.type = 'button';
    audioBtn.innerHTML = `<span class="kbd-badge">M</span> 引擎原声`;
    audioBtn.addEventListener('click', () => cb.onToggleAudio());
    this.audioBtn = audioBtn;

    topRight.appendChild(pillGroup);
    topRight.appendChild(audioBtn);
    this.root.appendChild(topRight);

    // 3. Bottom Control Dock
    const dock = document.createElement('div');
    dock.className = 'hud-dock';

    const viewDefs: Array<{ id: ViewMode; kbd: string; label: string }> = [
      { id: 'hero', kbd: '1', label: '冰原全景剖面' },
      { id: 'detail', kbd: '2', label: '地下城与炉芯特写' },
      { id: 'explode', kbd: '4', label: '三层工程拆解' },
    ];
    for (const v of viewDefs) {
      const btn = document.createElement('button');
      btn.className = 'dock-btn';
      btn.type = 'button';
      btn.innerHTML = `<span class="kbd-badge">${v.kbd}</span> ${v.label}`;
      btn.addEventListener('click', () => cb.onSelectView(v.id));
      this.viewBtns.set(v.id, btn);
      dock.appendChild(btn);
    }

    const divider = document.createElement('div');
    divider.className = 'dock-divider';
    dock.appendChild(divider);

    const ignBtn = document.createElement('button');
    ignBtn.className = 'dock-btn ignition-btn';
    ignBtn.type = 'button';
    ignBtn.innerHTML = `<span class="kbd-badge">Space</span> 重核点火推力`;
    ignBtn.addEventListener('click', () => cb.onToggleIgnition());
    this.ignitionBtn = ignBtn;
    dock.appendChild(ignBtn);

    this.root.appendChild(dock);

    // 4. Explode CAD Callout Layer (SVG leader lines + 8 non-overlapping cards)
    const layer = document.createElement('div');
    layer.className = 'callout-layer';
    layer.id = 'callout-layer';

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'callout-svg');
    layer.appendChild(svg);

    this.calloutLayer = layer;
    this.calloutSvg = svg;
    this.root.appendChild(layer);
  }

  public setCallouts(specs: CalloutSpec[]): void {
    // Clear existing
    this.calloutSvg.innerHTML = '';
    for (const c of this.cards) {
      c.el.remove();
    }
    this.cards = [];

    const svgNS = 'http://www.w3.org/2000/svg';
    const tierNames: Record<CalloutSpec['tier'], string> = {
      surface: 'TIER +1 · 地表',
      crust: 'TIER 0 · 岩层',
      underground: 'TIER -1 · -5000M',
    };

    for (const spec of specs) {
      const card = document.createElement('div');
      card.className = `callout-card accent-${spec.accent}`;
      card.innerHTML = `
        <div class="callout-head">
          <span class="callout-code">${spec.code}</span>
          <span class="callout-tier">${tierNames[spec.tier]}</span>
        </div>
        <div class="callout-title">${spec.title}</div>
        <div class="callout-sub">${spec.subtitle}</div>
      `;
      this.calloutLayer.appendChild(card);

      const stroke =
        spec.accent === 'amber' ? '#ffae4a' : spec.accent === 'crimson' ? '#ff695c' : '#58d8ff';

      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', stroke);
      path.setAttribute('stroke-width', '1.4');
      path.setAttribute('stroke-opacity', '0.82');
      this.calloutSvg.appendChild(path);

      const ring = document.createElementNS(svgNS, 'circle');
      ring.setAttribute('r', '5.5');
      ring.setAttribute('fill', 'none');
      ring.setAttribute('stroke', stroke);
      ring.setAttribute('stroke-width', '1.2');
      ring.setAttribute('stroke-opacity', '0.68');
      this.calloutSvg.appendChild(ring);

      const dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('r', '2.8');
      dot.setAttribute('fill', stroke);
      this.calloutSvg.appendChild(dot);

      this.cards.push({
        spec,
        el: card,
        path,
        dot,
        ring,
        bound: { id: spec.id, visible: false, x: 0, y: 0, width: 248, height: 80 },
      });
    }
  }

  public syncState(state: DioramaState): void {
    this.headerEl.classList.toggle('mode-festival', state.weather === 'festival');
    this.headerEl.classList.toggle('mode-day', state.weather === 'day');

    // Dynamic UEG telemetry
    const thrustVal = state.ignition
      ? '185 亿吨 (超载)'
      : state.weather === 'festival'
      ? '168 亿吨 (礼炮)'
      : state.weather === 'day'
      ? '142 亿吨'
      : '150 亿吨';
    const surfTemp = state.weather === 'day' ? '-68°C' : state.weather === 'festival' ? '-79°C' : '-84°C';
    const cityTemp = state.weather === 'festival' ? '+23°C 暖春' : '+22°C';
    const coreStatus = state.ignition
      ? '重核超频点火'
      : state.weather === 'festival'
      ? '春节十二响同步'
      : '重核稳态';

    this.teleThrustEl.textContent = thrustVal;
    this.teleSurfEl.textContent = surfTemp;
    this.teleCityEl.textContent = cityTemp;
    this.teleCoreEl.textContent = coreStatus;

    for (const [id, btn] of this.weatherBtns) {
      btn.classList.toggle('active', id === state.weather);
    }
    for (const [id, btn] of this.viewBtns) {
      btn.classList.toggle('active', id === state.view || (id === 'explode' && state.exploded));
    }
    this.ignitionBtn.classList.toggle('active', state.ignition);
    this.audioBtn.classList.toggle('active', state.audioEnabled);

    this.calloutLayer.classList.toggle('visible', state.exploded);
  }

  /**
   * Projects 3D anchors and docks 4 left + 4 right CAD cards into deterministic
   * non-overlapping viewport rails, sorted by projected Y so leader lines never cross.
   */
  public updateCallouts(camera: THREE.Camera, viewportW: number, viewportH: number, exploded: boolean): void {
    if (!exploded) {
      for (const c of this.cards) {
        c.bound.visible = false;
      }
      return;
    }

    const leftGroup: Array<{ card: CardRuntime; ax: number; ay: number }> = [];
    const rightGroup: Array<{ card: CardRuntime; ax: number; ay: number }> = [];

    for (const card of this.cards) {
      this.tmpVec.copy(card.spec.localOffset);
      card.spec.anchorObject.localToWorld(this.tmpVec);
      this.tmpVec.project(camera);

      const ax = (this.tmpVec.x * 0.5 + 0.5) * viewportW;
      const ay = (-this.tmpVec.y * 0.5 + 0.5) * viewportH;
      if (card.spec.side === 'left') {
        leftGroup.push({ card, ax, ay });
      } else {
        rightGroup.push({ card, ax, ay });
      }
    }

    // Sort top-to-bottom by 3D projected anchor Y so SVG leader elbows stay crisp and uncrossed
    leftGroup.sort((a, b) => a.ay - b.ay);
    rightGroup.sort((a, b) => a.ay - b.ay);

    const cardW = Math.min(248, Math.floor(viewportW * 0.2));
    const marginX = 22;
    const topSafe = 148; // Well below top-left museum header & top-right pills
    const bottomSafe = viewportH - 104; // Well above bottom control dock

    const layoutRail = (items: Array<{ card: CardRuntime; ax: number; ay: number }>, isLeft: boolean) => {
      const count = items.length;
      if (count === 0) return;
      const cardH = 82;
      const available = Math.max(bottomSafe - topSafe - cardH, 100);
      const step = count > 1 ? available / (count - 1) : 0;

      items.forEach((item, idx) => {
        const x = isLeft ? marginX : viewportW - marginX - cardW;
        const y = Math.round(topSafe + idx * step);

        const el = item.card.el;
        el.style.width = `${cardW}px`;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;

        const rect = el.getBoundingClientRect();
        const actualW = rect.width || cardW;
        const actualH = rect.height || cardH;

        item.card.bound = {
          id: item.card.spec.id,
          visible: true,
          x,
          y,
          width: actualW,
          height: actualH,
        };

        // Crisp elbow SVG leader from card inner edge to projected 3D anchor
        const portX = isLeft ? x + actualW : x;
        const portY = y + actualH * 0.5;
        const elbowX = isLeft ? portX + 28 : portX - 28;
        const clampedAx = Math.max(20, Math.min(viewportW - 20, item.ax));
        const clampedAy = Math.max(20, Math.min(viewportH - 20, item.ay));

        item.card.path.setAttribute(
          'd',
          `M ${portX.toFixed(1)} ${portY.toFixed(1)} L ${elbowX.toFixed(1)} ${portY.toFixed(1)} L ${clampedAx.toFixed(1)} ${clampedAy.toFixed(1)}`
        );
        item.card.dot.setAttribute('cx', clampedAx.toFixed(1));
        item.card.dot.setAttribute('cy', clampedAy.toFixed(1));
        item.card.ring.setAttribute('cx', clampedAx.toFixed(1));
        item.card.ring.setAttribute('cy', clampedAy.toFixed(1));
      });
    };

    layoutRail(leftGroup, true);
    layoutRail(rightGroup, false);
  }

  public getCalloutStats(viewportW: number, viewportH: number): {
    calloutCount: number;
    calloutOverlaps: number;
    calloutOutOfBounds: number;
    calloutBounds: CalloutBound[];
  } {
    const bounds = this.cards.map((c) => ({ ...c.bound }));
    const vis = bounds.filter((b) => b.visible);
    let overlaps = 0;
    let outOfBounds = 0;

    for (let i = 0; i < vis.length; i++) {
      const a = vis[i];
      if (a.x < 0 || a.y < 0 || a.x + a.width > viewportW || a.y + a.height > viewportH) {
        outOfBounds++;
      }
      for (let j = i + 1; j < vis.length; j++) {
        const b = vis[j];
        if (a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y) {
          overlaps++;
        }
      }
    }

    return {
      calloutCount: vis.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
      calloutBounds: bounds,
    };
  }
}
