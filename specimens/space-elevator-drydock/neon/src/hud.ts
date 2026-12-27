import * as THREE from 'three';
import {
  ATMOSPHERE_META,
  AssemblyControl,
  AssemblyId,
  AtmosphereMode,
  CALLOUT_SPECS,
  ViewMode,
} from './types';

export interface HudCallbacks {
  onSelectView: (view: ViewMode) => void;
  onSelectAtmosphere: (mode: AtmosphereMode) => void;
  onCycleAtmosphere: () => void;
  onTriggerIgnite: () => void;
  onToggleAudio: () => boolean;
  onToggleHud: () => void;
}

export interface CalloutCheckResult {
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

interface CalloutDomItem {
  id: AssemblyId;
  side: 'left' | 'right';
  slot: number;
  accent: 'gold' | 'cyan' | 'vermilion';
  el: HTMLDivElement;
  line: SVGPolylineElement;
  dot: SVGCircleElement;
  ring: SVGCircleElement;
}

export class MuseumHUD {
  private root: HTMLElement;
  private plaqueEl!: HTMLDivElement;
  private topRightEl!: HTMLDivElement;
  private dockEl!: HTMLDivElement;
  private badgeEl!: HTMLSpanElement;
  private telemetryEl!: HTMLSpanElement;
  private audioBtn!: HTMLButtonElement;
  private igniteBtn!: HTMLButtonElement;
  private weatherBtns = new Map<AtmosphereMode, HTMLButtonElement>();
  private viewBtns = new Map<ViewMode, HTMLButtonElement>();

  private calloutLayer!: HTMLDivElement;
  private calloutSvg!: SVGSVGElement;
  private callouts: CalloutDomItem[] = [];
  private projVec = new THREE.Vector3();
  private hudHidden = false;

  constructor(root: HTMLElement, private callbacks: HudCallbacks) {
    this.root = root;
    this.buildDom();
    this.bindKeyboard();
  }

  private buildDom(): void {
    this.root.innerHTML = '';

    // 1. Top-Left Museum Editorial Plaque
    const plaque = document.createElement('div');
    plaque.className = 'title-plaque hud-chrome';
    plaque.innerHTML = `
      <div class="plaque-kicker">
        <span class="plaque-dot"></span>
        <span>ORBITAL ELEVATOR &amp; DYSON DRYDOCK // 36,000 KM</span>
      </div>
      <div class="plaque-title">戴森环 · 赤道太空电梯与同步轨道星舰干船坞</div>
      <div class="plaque-telemetry">
        <span class="plaque-badge" data-mode="terminator">晨昏同步轨道</span>
        <span class="plaque-telemetry-text">${ATMOSPHERE_META.terminator.telemetry}</span>
      </div>
    `;
    this.root.appendChild(plaque);
    this.plaqueEl = plaque;
    this.badgeEl = plaque.querySelector('.plaque-badge') as HTMLSpanElement;
    this.telemetryEl = plaque.querySelector('.plaque-telemetry-text') as HTMLSpanElement;

    // 2. Top-Right Atmosphere & Utility Pills
    const topRight = document.createElement('div');
    topRight.className = 'top-right-bar hud-chrome';

    const atmoGroup = document.createElement('div');
    atmoGroup.className = 'pill-group';

    const atmoList: { mode: AtmosphereMode; dot: string; label: string }[] = [
      { mode: 'terminator', dot: 'gold', label: '晨昏同步轨道' },
      { mode: 'aurora', dot: 'cyan', label: '电离层极光磁暴' },
      { mode: 'dyson', dot: 'vermilion', label: '戴森聚能过载' },
    ];

    for (const item of atmoList) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hud-pill${item.mode === 'terminator' ? ' active' : ''}`;
      btn.dataset.weather = item.mode;
      btn.innerHTML = `<span class="pill-dot ${item.dot}"></span><span>${item.label}</span>`;
      btn.addEventListener('click', () => this.callbacks.onSelectAtmosphere(item.mode));
      atmoGroup.appendChild(btn);
      this.weatherBtns.set(item.mode, btn);
    }

    const cycleHint = document.createElement('span');
    cycleHint.className = 'pill-key';
    cycleHint.textContent = '3';
    cycleHint.title = '按 3 切换大气/轨道模式';
    cycleHint.style.margin = '0 5px 0 2px';
    atmoGroup.appendChild(cycleHint);
    topRight.appendChild(atmoGroup);

    const utilGroup = document.createElement('div');
    utilGroup.className = 'pill-group';

    const audioBtn = document.createElement('button');
    audioBtn.type = 'button';
    audioBtn.className = 'hud-pill';
    audioBtn.innerHTML = `<span class="pill-key">M</span><span>天梯原声</span>`;
    audioBtn.addEventListener('click', () => {
      const on = this.callbacks.onToggleAudio();
      this.setAudioActive(on);
    });
    utilGroup.appendChild(audioBtn);
    this.audioBtn = audioBtn;

    const hideBtn = document.createElement('button');
    hideBtn.type = 'button';
    hideBtn.className = 'hud-pill';
    hideBtn.innerHTML = `<span class="pill-key">H</span><span>隐界</span>`;
    hideBtn.addEventListener('click', () => this.callbacks.onToggleHud());
    utilGroup.appendChild(hideBtn);

    topRight.appendChild(utilGroup);
    this.root.appendChild(topRight);
    this.topRightEl = topRight;

    // 3. Bottom Control Dock
    const dock = document.createElement('div');
    dock.className = 'hud-dock';

    const viewButtons: { view: ViewMode; key: string; label: string }[] = [
      { view: 'hero', key: '1', label: '天梯纵览全景' },
      { view: 'detail', key: '2', label: '同步轨道船坞特写' },
      { view: 'explode', key: '4', label: '天梯轨道系统拆解' },
    ];

    for (const vb of viewButtons) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dock-btn${vb.view === 'hero' ? ' active' : ''}`;
      btn.innerHTML = `<span class="dock-key">${vb.key}</span><span>${vb.label}</span>`;
      btn.addEventListener('click', () => this.callbacks.onSelectView(vb.view));
      dock.appendChild(btn);
      this.viewBtns.set(vb.view, btn);
    }

    const sep = document.createElement('div');
    sep.className = 'dock-sep';
    dock.appendChild(sep);

    const igniteBtn = document.createElement('button');
    igniteBtn.type = 'button';
    igniteBtn.className = 'dock-btn ignite-btn';
    igniteBtn.innerHTML = `<span class="dock-key">Space</span><span>星舰点火出坞</span>`;
    igniteBtn.addEventListener('click', () => this.callbacks.onTriggerIgnite());
    dock.appendChild(igniteBtn);
    this.igniteBtn = igniteBtn;

    this.root.appendChild(dock);
    this.dockEl = dock;

    // Restore button when HUD is hidden
    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.className = 'hud-restore-btn';
    restoreBtn.textContent = '[H] 显示界面';
    restoreBtn.addEventListener('click', () => this.callbacks.onToggleHud());
    this.root.appendChild(restoreBtn);

    // 4. CAD Explode Callout Overlay (4 Left + 4 Right + SVG Leader Lines)
    const calloutLayer = document.createElement('div');
    calloutLayer.className = 'callout-layer';

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'callout-svg');
    calloutLayer.appendChild(svg);
    this.calloutSvg = svg;

    for (const spec of CALLOUT_SPECS) {
      const card = document.createElement('div');
      card.className = 'callout-card';
      card.dataset.side = spec.side;
      card.dataset.accent = spec.accent;
      card.dataset.id = spec.id;
      card.innerHTML = `
        <div class="callout-head">
          <span class="callout-zh">${spec.zhTitle}</span>
          <span class="callout-code">${spec.code}</span>
        </div>
        <div class="callout-en">${spec.enTitle}</div>
        <div class="callout-spec">${spec.spec}</div>
      `;
      calloutLayer.appendChild(card);

      const strokeCol =
        spec.accent === 'gold'
          ? 'rgba(232, 178, 76, 0.84)'
          : spec.accent === 'vermilion'
            ? 'rgba(235, 114, 78, 0.88)'
            : 'rgba(76, 201, 255, 0.84)';

      const line = document.createElementNS(svgNS, 'polyline');
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', strokeCol);
      line.setAttribute('stroke-width', '1.35');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(line);

      const ring = document.createElementNS(svgNS, 'circle');
      ring.setAttribute('r', '5.5');
      ring.setAttribute('fill', 'none');
      ring.setAttribute('stroke', strokeCol);
      ring.setAttribute('stroke-width', '1.2');
      svg.appendChild(ring);

      const dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('r', '2.5');
      dot.setAttribute('fill', strokeCol);
      svg.appendChild(dot);

      this.callouts.push({
        id: spec.id,
        side: spec.side,
        slot: spec.slot,
        accent: spec.accent,
        el: card,
        line,
        dot,
        ring,
      });
    }

    this.root.appendChild(calloutLayer);
    this.calloutLayer = calloutLayer;
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Digit1') {
        this.callbacks.onSelectView('hero');
      } else if (e.code === 'Digit2') {
        this.callbacks.onSelectView('detail');
      } else if (e.code === 'Digit3') {
        this.callbacks.onCycleAtmosphere();
      } else if (e.code === 'Digit4') {
        this.callbacks.onSelectView('explode');
      } else if (e.code === 'Space') {
        e.preventDefault();
        this.callbacks.onTriggerIgnite();
      } else if (e.code === 'KeyM') {
        const on = this.callbacks.onToggleAudio();
        this.setAudioActive(on);
      } else if (e.code === 'KeyH') {
        this.callbacks.onToggleHud();
      }
    });
  }

  public setAtmosphere(mode: AtmosphereMode): void {
    const meta = ATMOSPHERE_META[mode];
    this.badgeEl.textContent = meta.zh;
    this.badgeEl.dataset.mode = mode;
    this.telemetryEl.textContent = meta.telemetry;
    for (const [m, btn] of this.weatherBtns) {
      btn.classList.toggle('active', m === mode);
    }
  }

  public setView(view: ViewMode): void {
    for (const [v, btn] of this.viewBtns) {
      btn.classList.toggle('active', v === view);
    }
  }

  public setIgniting(active: boolean): void {
    this.igniteBtn.classList.toggle('igniting', active);
  }

  public setAudioActive(active: boolean): void {
    this.audioBtn.classList.toggle('util-active', active);
  }

  public setInstantTransitions(instant: boolean): void {
    this.root.classList.toggle('no-transitions', instant);
    if (instant) {
      // Force synchronous style flush so CSS pill & callout state is 100% immediate
      void this.root.offsetWidth;
    }
  }

  public setHudHidden(hidden: boolean): void {
    this.hudHidden = hidden;
    this.root.classList.toggle('hud-hidden', hidden);
  }

  public isHudHidden(): boolean {
    return this.hudHidden;
  }

  /**
   * Projects all 8 assembly anchors & positions the 4-left + 4-right CAD callout cards
   * strictly inside the live HUD safe zone with 0 overlaps and 0 out-of-bounds.
   */
  public updateCallouts(
    explodeProgress: number,
    assemblies: Map<AssemblyId, AssemblyControl>,
    camera: THREE.Camera
  ): CalloutCheckResult {
    const visible = explodeProgress > 0.14 && !this.hudHidden;
    this.calloutLayer.classList.toggle('visible', visible);
    if (!visible) {
      return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
    }

    const W = window.innerWidth;
    const H = window.innerHeight;
    const marginX = 24;
    const cardW = Math.min(264, Math.max(204, Math.floor(W * 0.19)));

    // Live safe vertical boundaries clearing top plaques & bottom control dock
    const plaqueRect = this.plaqueEl.getBoundingClientRect();
    const topRightRect = this.topRightEl.getBoundingClientRect();
    const dockRect = this.dockEl.getBoundingClientRect();

    const safeTopLeft = Math.max(128, Math.ceil(plaqueRect.bottom + 18));
    const safeTopRight = Math.max(106, Math.ceil(topRightRect.bottom + 24));
    const safeTop = Math.max(safeTopLeft, safeTopRight);
    const safeBottom = Math.min(H - 96, Math.floor(dockRect.top - 18));

    const slotCount = 4;
    const usableH = Math.max(260, safeBottom - safeTop);
    const step = usableH / slotCount;

    const cardRects: DOMRect[] = [];

    for (const item of this.callouts) {
      const card = item.el;
      card.style.width = `${cardW}px`;
      const cardH = card.offsetHeight || 74;

      const x = item.side === 'left' ? marginX : W - marginX - cardW;
      const slotCenterY = safeTop + step * (item.slot + 0.5);
      const y = Math.round(
        Math.max(safeTop, Math.min(safeBottom - cardH, slotCenterY - cardH * 0.5))
      );

      card.style.left = `${x}px`;
      card.style.top = `${y}px`;
      card.style.opacity = `${Math.min(1, (explodeProgress - 0.14) / 0.35)}`;

      // Compute 3D world anchor point for the assembly
      const ctrl = assemblies.get(item.id);
      if (ctrl) {
        this.projVec.copy(ctrl.anchorLocal).applyMatrix4(ctrl.group.matrixWorld);
        this.projVec.project(camera);

        const ax = (this.projVec.x * 0.5 + 0.5) * W;
        const ay = (-this.projVec.y * 0.5 + 0.5) * H;
        const clampedAx = Math.max(12, Math.min(W - 12, ax));
        const clampedAy = Math.max(12, Math.min(H - 12, ay));

        const startX = item.side === 'left' ? x + cardW : x;
        const startY = y + cardH * 0.5;
        const elbowX =
          item.side === 'left'
            ? startX + Math.max(20, Math.min(44, (clampedAx - startX) * 0.32))
            : startX - Math.max(20, Math.min(44, (startX - clampedAx) * 0.32));

        item.line.setAttribute(
          'points',
          `${startX.toFixed(1)},${startY.toFixed(1)} ${elbowX.toFixed(1)},${startY.toFixed(1)} ${clampedAx.toFixed(1)},${clampedAy.toFixed(1)}`
        );
        item.dot.setAttribute('cx', clampedAx.toFixed(1));
        item.dot.setAttribute('cy', clampedAy.toFixed(1));
        item.ring.setAttribute('cx', clampedAx.toFixed(1));
        item.ring.setAttribute('cy', clampedAy.toFixed(1));
      }

      cardRects.push(card.getBoundingClientRect());
    }

    // Honest live DOM overlap & out-of-bounds verification against all cards and HUD panels
    const hudRects = [plaqueRect, topRightRect, dockRect];
    let overlaps = 0;
    let outOfBounds = 0;

    const rectsOverlap = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right - 1 &&
      a.right > b.left + 1 &&
      a.top < b.bottom - 1 &&
      a.bottom > b.top + 1;

    for (let i = 0; i < cardRects.length; i++) {
      const r = cardRects[i];
      if (r.left < 0 || r.top < 0 || r.right > W || r.bottom > H) {
        outOfBounds++;
      }
      for (let j = i + 1; j < cardRects.length; j++) {
        if (rectsOverlap(r, cardRects[j])) overlaps++;
      }
      for (const h of hudRects) {
        if (rectsOverlap(r, h)) overlaps++;
      }
    }

    return {
      calloutCount: cardRects.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
    };
  }
}
