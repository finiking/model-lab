import * as THREE from 'three';
import { CALLOUT_ANCHORS } from './scene/diorama';
import type { DioramaMetrics, ViewPreset, WeatherMode } from './types';

export interface HudActions {
  onSelectView: (v: ViewPreset) => void;
  onSelectWeather: (w: WeatherMode) => void;
  onToggleConvergence: () => void;
  onToggleAudio: () => void;
}

interface CardRecord {
  anchor: (typeof CALLOUT_ANCHORS)[number];
  el: HTMLDivElement;
  pathEl: SVGPolylineElement;
  dotEl: SVGCircleElement;
  ringEl: SVGCircleElement;
  bounds: { id: string; x: number; y: number; width: number; height: number; visible: boolean };
}

export class MuseumHudController {
  private readonly weatherBtns = new Map<WeatherMode, HTMLButtonElement>();
  private readonly viewBtns = new Map<ViewPreset, HTMLButtonElement>();
  private readonly convergenceBtn: HTMLButtonElement;
  private readonly audioBtn: HTMLButtonElement;
  private readonly calloutLayer: HTMLDivElement;
  private readonly cards: CardRecord[] = [];
  private readonly projVec = new THREE.Vector3();

  constructor(root: HTMLElement, actions: HudActions) {
    // 1. CAD Callouts Layer (behind controls, above canvas)
    this.calloutLayer = document.createElement('div');
    this.calloutLayer.className = 'callout-layer';
    this.calloutLayer.style.opacity = '0';

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'callout-svg');
    this.calloutLayer.appendChild(svg);

    for (const anchor of CALLOUT_ANCHORS) {
      const card = document.createElement('div');
      card.className = 'callout-card';
      card.innerHTML = `
        <div class="callout-top">
          <span class="callout-tier">TIER ${anchor.tier}</span>
          <span class="callout-elev">${anchor.elevation}</span>
        </div>
        <div class="callout-title">${anchor.title}</div>
        <div class="callout-sub">${anchor.subtitle}</div>
      `;
      this.calloutLayer.appendChild(card);

      const pathEl = document.createElementNS(svgNS, 'polyline');
      pathEl.setAttribute('fill', 'none');
      pathEl.setAttribute('stroke', 'rgba(238, 194, 114, 0.78)');
      pathEl.setAttribute('stroke-width', '1.35');
      svg.appendChild(pathEl);

      const ringEl = document.createElementNS(svgNS, 'circle');
      ringEl.setAttribute('r', '5.5');
      ringEl.setAttribute('fill', 'rgba(220, 74, 44, 0.25)');
      ringEl.setAttribute('stroke', '#f2c164');
      ringEl.setAttribute('stroke-width', '1.2');
      svg.appendChild(ringEl);

      const dotEl = document.createElementNS(svgNS, 'circle');
      dotEl.setAttribute('r', '2.5');
      dotEl.setAttribute('fill', '#ffe2a6');
      svg.appendChild(dotEl);

      this.cards.push({
        anchor,
        el: card,
        pathEl,
        dotEl,
        ringEl,
        bounds: { id: anchor.id, x: 0, y: 0, width: 222, height: 64, visible: false },
      });
    }
    root.appendChild(this.calloutLayer);

    // 2. Museum HUD Overlay
    const hud = document.createElement('div');
    hud.className = 'hud-layer';

    // Top-left minimal museum header + live 3-tier telemetry
    const header = document.createElement('div');
    header.className = 'museum-header';
    header.innerHTML = `
      <div class="museum-eyebrow">CHONGQING 8D RAIN BOX · 1:150 ARCHITECTURAL DIORAMA</div>
      <div class="museum-title">重庆 8D 山城雨夜沙盘</div>
      <div class="telemetry-strip">
        <span class="telemetry-item"><span class="telemetry-dot sky"></span>+16m 单轨穿楼</span>
        <span class="telemetry-item"><span class="telemetry-dot street"></span>0m 梯坎老街</span>
        <span class="telemetry-item"><span class="telemetry-dot under"></span>-10m 穿山地铁</span>
      </div>
    `;
    hud.appendChild(header);

    // Top-right 3 Climates + Sound toggle
    const topRight = document.createElement('div');
    topRight.className = 'top-right-controls';

    const climateGroup = document.createElement('div');
    climateGroup.className = 'pill-group';
    const climates: Array<{ id: WeatherMode; label: string }> = [
      { id: 'rain', label: '巴山夜雨' },
      { id: 'day', label: '江城晴午' },
      { id: 'snow', label: '山城初雪' },
    ];
    for (const c of climates) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-btn';
      btn.textContent = c.label;
      btn.title = '快捷键 3 切换气候';
      btn.addEventListener('click', () => actions.onSelectWeather(c.id));
      this.weatherBtns.set(c.id, btn);
      climateGroup.appendChild(btn);
    }
    topRight.appendChild(climateGroup);

    this.audioBtn = document.createElement('button');
    this.audioBtn.type = 'button';
    this.audioBtn.className = 'pill-btn audio-btn';
    this.audioBtn.innerHTML = `<span class="key-badge">M</span> 山城原声`;
    this.audioBtn.addEventListener('click', () => actions.onToggleAudio());
    topRight.appendChild(this.audioBtn);

    hud.appendChild(topRight);

    // Bottom Control Dock
    const dock = document.createElement('div');
    dock.className = 'bottom-dock';

    const viewConfigs: Array<{ id: ViewPreset; key: string; label: string }> = [
      { id: 'hero', key: '1', label: '微缩全景沙盘' },
      { id: 'street', key: '2', label: '梯坎街景追踪' },
      { id: 'explode', key: '4', label: '三层剖面拆解' },
    ];
    for (const vc of viewConfigs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dock-btn';
      btn.innerHTML = `<span class="key-badge">${vc.key}</span> ${vc.label}`;
      btn.addEventListener('click', () => actions.onSelectView(vc.id));
      this.viewBtns.set(vc.id, btn);
      dock.appendChild(btn);
    }

    const div = document.createElement('div');
    div.className = 'dock-divider';
    dock.appendChild(div);

    this.convergenceBtn = document.createElement('button');
    this.convergenceBtn.type = 'button';
    this.convergenceBtn.className = 'dock-btn';
    this.convergenceBtn.innerHTML = `<span class="key-badge">Space</span> 魔幻三层交汇`;
    this.convergenceBtn.addEventListener('click', () => actions.onToggleConvergence());
    dock.appendChild(this.convergenceBtn);

    hud.appendChild(dock);
    root.appendChild(hud);
  }

  public syncState(
    view: ViewPreset,
    weather: WeatherMode,
    convergence: boolean,
    audioEnabled: boolean
  ): void {
    for (const [id, btn] of this.weatherBtns) {
      btn.classList.toggle('active', id === weather);
    }
    for (const [id, btn] of this.viewBtns) {
      btn.classList.toggle('active', id === view);
    }
    this.convergenceBtn.classList.toggle('active', convergence);
    this.audioBtn.classList.toggle('active', audioEnabled);
  }

  /**
   * Projects all 8 CAD callouts to 2D screen coordinates and runs a deterministic
   * left/right vertical collision solver so 0 cards overlap and 0 clip out of bounds!
   */
  public updateCallouts(
    camera: THREE.PerspectiveCamera,
    tierOffsets: { sky: number; street: number; underground: number },
    explodeProgress: number
  ): void {
    const visible = explodeProgress > 0.25;
    const opacity = visible ? Math.min(1, (explodeProgress - 0.25) / 0.55) : 0;
    this.calloutLayer.style.display = visible ? 'block' : 'none';
    this.calloutLayer.style.opacity = opacity.toFixed(3);

    if (!visible) {
      for (const c of this.cards) {
        c.bounds.visible = false;
      }
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = vw < 900 ? 174 : 222;
    // Left column starts cleanly below the top-left museum header (~128px bottom + 24px gap = 152px)
    const leftMinY = 152;
    // Right column starts cleanly below the top-right climate pills (~62px bottom + 30px gap = 92px)
    const rightMinY = 92;
    const maxY = vh - 96;
    const minGap = 12;

    type Projected = {
      rec: CardRecord;
      ax: number;
      ay: number;
      cardY: number;
      cardH: number;
    };

    const leftList: Projected[] = [];
    const rightList: Projected[] = [];

    for (const rec of this.cards) {
      const tierY =
        rec.anchor.tierGroup === 'sky'
          ? tierOffsets.sky
          : rec.anchor.tierGroup === 'street'
            ? tierOffsets.street
            : tierOffsets.underground;

      this.projVec.set(
        rec.anchor.localPos.x,
        rec.anchor.localPos.y + tierY,
        rec.anchor.localPos.z
      );
      this.projVec.project(camera);

      const ax = (this.projVec.x * 0.5 + 0.5) * vw;
      const ay = (-this.projVec.y * 0.5 + 0.5) * vh;
      const cardH = rec.el.offsetHeight || 66;
      const colMinY = rec.anchor.side === 'left' ? leftMinY : rightMinY;

      const entry: Projected = {
        rec,
        ax,
        ay,
        cardY: Math.max(colMinY, Math.min(maxY - cardH, ay - cardH * 0.5)),
        cardH,
      };
      if (rec.anchor.side === 'left') leftList.push(entry);
      else rightList.push(entry);
    }

    const solveColumn = (items: Projected[], cardX: number, isLeft: boolean, colMinY: number) => {
      // Sort top-to-bottom by target anchor Y
      items.sort((a, b) => a.ay - b.ay);

      // Forward pass: push overlapping cards downward
      for (let i = 1; i < items.length; i++) {
        const prev = items[i - 1];
        const curr = items[i];
        const minAllowed = prev.cardY + prev.cardH + minGap;
        if (curr.cardY < minAllowed) {
          curr.cardY = minAllowed;
        }
      }

      // Backward pass: clamp bottom card inside safe margin and push upward if needed
      if (items.length > 0) {
        const last = items[items.length - 1];
        const maxBottom = maxY - last.cardH;
        if (last.cardY > maxBottom) {
          last.cardY = maxBottom;
        }
        for (let i = items.length - 2; i >= 0; i--) {
          const curr = items[i];
          const next = items[i + 1];
          const maxAllowed = next.cardY - curr.cardH - minGap;
          if (curr.cardY > maxAllowed) {
            curr.cardY = maxAllowed;
          }
        }
        // Final top safety clamp strictly below HUD chrome
        if (items[0].cardY < colMinY) {
          let yCursor = colMinY;
          for (const it of items) {
            it.cardY = yCursor;
            yCursor += it.cardH + minGap;
          }
        }
      }

      // Apply DOM positions & clean elbow SVG leader polylines
      for (const it of items) {
        const { rec, ax, ay, cardY, cardH } = it;
        rec.el.style.left = `${cardX.toFixed(1)}px`;
        rec.el.style.top = `${cardY.toFixed(1)}px`;

        const startX = isLeft ? cardX + cardW : cardX;
        const startY = cardY + cardH * 0.5;
        const elbowX = isLeft ? startX + 26 : startX - 26;

        rec.pathEl.setAttribute(
          'points',
          `${startX.toFixed(1)},${startY.toFixed(1)} ${elbowX.toFixed(1)},${startY.toFixed(1)} ${ax.toFixed(1)},${ay.toFixed(1)}`
        );
        rec.dotEl.setAttribute('cx', ax.toFixed(1));
        rec.dotEl.setAttribute('cy', ay.toFixed(1));
        rec.ringEl.setAttribute('cx', ax.toFixed(1));
        rec.ringEl.setAttribute('cy', ay.toFixed(1));

        rec.bounds = {
          id: rec.anchor.id,
          x: Math.round(cardX),
          y: Math.round(cardY),
          width: Math.round(cardW),
          height: Math.round(cardH),
          visible: true,
        };
      }
    };

    solveColumn(leftList, 24, true, leftMinY);
    solveColumn(rightList, vw - cardW - 24, false, rightMinY);
  }

  public getCalloutBounds(): DioramaMetrics['calloutBounds'] {
    return this.cards.map((c) => ({ ...c.bounds }));
  }
}
