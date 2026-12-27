import * as THREE from 'three';
import type { CalloutAnchor, CuratorialMode, ViewMode } from './types';

export interface HudCallbacks {
  onSelectMode: (mode: CuratorialMode) => void;
  onSelectView: (view: ViewMode) => void;
  onToggleAudio: () => void;
  onTriggerAwaken: () => void;
}

export interface CalloutStats {
  count: number;
  overlaps: number;
  outOfBounds: number;
}

const MODE_META: Record<CuratorialMode, { label: string; bronzeState: string }> = {
  museum: { label: '古蜀秘境', bronzeState: '三千年绿锈' },
  gilded: { label: '三千年初铸', bronzeState: '初铸鎏金原色' },
  excavation: { label: '探方考古夜', bronzeState: '激光探方扫描' },
};

export class MuseumHUD {
  private readonly root: HTMLDivElement;
  private readonly bronzeStateEl: HTMLElement;
  private readonly modeButtons: Map<CuratorialMode, HTMLButtonElement> = new Map();
  private readonly viewButtons: Map<ViewMode, HTMLButtonElement> = new Map();
  private readonly audioBtn: HTMLButtonElement;
  private readonly awakenBtn: HTMLButtonElement;
  private readonly calloutLayer: HTMLDivElement;
  private readonly calloutSvg: SVGSVGElement;
  private readonly cardEls: Map<string, HTMLDivElement> = new Map();
  private readonly anchors: CalloutAnchor[];

  private lastCalloutStats: CalloutStats = {
    count: 0,
    overlaps: 0,
    outOfBounds: 0,
  };

  constructor(
    container: HTMLElement,
    anchors: CalloutAnchor[],
    callbacks: HudCallbacks
  ) {
    this.anchors = anchors;
    this.injectStyles();

    this.root = document.createElement('div');
    this.root.className = 'sxd-hud';

    // Top-left minimal museum header + telemetry
    const header = document.createElement('header');
    header.className = 'sxd-header';
    header.innerHTML = `
      <div class="sxd-eyebrow">SANXINGDUI SACRED TREE · 1200 BCE ANCIENT SHU</div>
      <h1 class="sxd-title">三星堆 · 青铜神树与祭祀坑剖面</h1>
      <div class="sxd-telemetry">
        <span>残高 <b>3.96m</b></span>
        <span class="sxd-sep">·</span>
        <span>神枝 <b>9</b></span>
        <span class="sxd-sep">·</span>
        <span>太阳神鸟 <b>9</b></span>
        <span class="sxd-sep">·</span>
        <span>青铜状态 <b id="sxd-bronze-state">三千年绿锈</b></span>
      </div>
    `;
    this.root.appendChild(header);
    this.bronzeStateEl = header.querySelector('#sxd-bronze-state') as HTMLElement;

    // Top-right curatorial era pills + [M] Audio toggle
    const topRight = document.createElement('div');
    topRight.className = 'sxd-top-right';

    const modeGroup = document.createElement('div');
    modeGroup.className = 'sxd-pill-group';
    (['museum', 'gilded', 'excavation'] as CuratorialMode[]).forEach((mode) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sxd-pill';
      btn.textContent = MODE_META[mode].label;
      btn.title = '切换策展光影状态 (Key 3)';
      btn.addEventListener('click', () => callbacks.onSelectMode(mode));
      modeGroup.appendChild(btn);
      this.modeButtons.set(mode, btn);
    });
    topRight.appendChild(modeGroup);

    this.audioBtn = document.createElement('button');
    this.audioBtn.type = 'button';
    this.audioBtn.className = 'sxd-pill sxd-audio-btn';
    this.audioBtn.innerHTML = `<span class="sxd-key">M</span> 古蜀原声`;
    this.audioBtn.addEventListener('click', () => callbacks.onToggleAudio());
    topRight.appendChild(this.audioBtn);

    this.root.appendChild(topRight);

    // Bottom control dock
    const dock = document.createElement('nav');
    dock.className = 'sxd-dock';

    const viewSpecs: { view: ViewMode; key: string; label: string }[] = [
      { view: 'hero', key: '1', label: '神树全景' },
      { view: 'detail', key: '2', label: '金鸟纵目特写' },
      { view: 'explode', key: '4', label: '分铸榫接拆解' },
    ];
    viewSpecs.forEach(({ view, key, label }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sxd-dock-btn';
      btn.innerHTML = `<span class="sxd-key">${key}</span> ${label}`;
      btn.addEventListener('click', () => callbacks.onSelectView(view));
      dock.appendChild(btn);
      this.viewButtons.set(view, btn);
    });

    const divider = document.createElement('span');
    divider.className = 'sxd-dock-divider';
    dock.appendChild(divider);

    this.awakenBtn = document.createElement('button');
    this.awakenBtn.type = 'button';
    this.awakenBtn.className = 'sxd-dock-btn sxd-awaken-btn';
    this.awakenBtn.innerHTML = `<span class="sxd-key">Space</span> 太阳神鸟唤醒`;
    this.awakenBtn.addEventListener('click', () => callbacks.onTriggerAwaken());
    dock.appendChild(this.awakenBtn);

    this.root.appendChild(dock);

    // CAD Explode Callout overlay layer (SVG leader lines + 8 HTML cards)
    this.calloutLayer = document.createElement('div');
    this.calloutLayer.className = 'sxd-callout-layer';
    this.calloutLayer.style.opacity = '0';

    this.calloutSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.calloutSvg.setAttribute('class', 'sxd-callout-svg');
    this.calloutLayer.appendChild(this.calloutSvg);

    for (const anchor of anchors) {
      const card = document.createElement('div');
      card.className = `sxd-cad-card sxd-cad-${anchor.side}`;
      card.innerHTML = `
        <div class="sxd-cad-code">${anchor.code}</div>
        <div class="sxd-cad-title">${anchor.title}</div>
        <div class="sxd-cad-sub">${anchor.subtitle}</div>
      `;
      this.calloutLayer.appendChild(card);
      this.cardEls.set(anchor.id, card);
    }

    container.appendChild(this.calloutLayer);
    container.appendChild(this.root);
  }

  public syncState(
    mode: CuratorialMode,
    view: ViewMode,
    audioOn: boolean,
    awakening: boolean
  ): void {
    this.bronzeStateEl.textContent = MODE_META[mode].bronzeState;
    this.modeButtons.forEach((btn, key) => {
      btn.classList.toggle('is-active', key === mode);
    });
    this.viewButtons.forEach((btn, key) => {
      btn.classList.toggle('is-active', key === view);
    });
    this.audioBtn.classList.toggle('is-active', audioOn);
    this.awakenBtn.classList.toggle('is-active', awakening);
  }

  public getCalloutStats(): CalloutStats {
    return this.lastCalloutStats;
  }

  public updateCallouts(
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number,
    explodeProgress: number
  ): void {
    const visibleFactor = THREE.MathUtils.clamp((explodeProgress - 0.22) / 0.45, 0, 1);
    if (visibleFactor <= 0.01) {
      this.calloutLayer.style.opacity = '0';
      this.calloutLayer.style.pointerEvents = 'none';
      this.lastCalloutStats = { count: 0, overlaps: 0, outOfBounds: 0 };
      return;
    }

    this.calloutLayer.style.opacity = visibleFactor.toFixed(3);
    this.calloutSvg.setAttribute('viewBox', `0 0 ${viewportW} ${viewportH}`);

    const cardW = Math.min(232, Math.max(182, Math.floor(viewportW * 0.162)));
    const cardH = 66;
    const marginX = 22;
    const topSafe = 116; // safely below top-left header & top-right pills
    const bottomSafe = viewportH - 96; // safely above bottom dock

    interface ProjectedAnchor {
      anchor: CalloutAnchor;
      sx: number;
      sy: number;
    }

    const leftList: ProjectedAnchor[] = [];
    const rightList: ProjectedAnchor[] = [];
    const wp = new THREE.Vector3();

    for (const anchor of this.anchors) {
      anchor.targetObject.updateWorldMatrix(true, false);
      wp.copy(anchor.localOffset).applyMatrix4(anchor.targetObject.matrixWorld);
      wp.project(camera);

      const sx = (wp.x * 0.5 + 0.5) * viewportW;
      const sy = (-wp.y * 0.5 + 0.5) * viewportH;
      const entry = { anchor, sx, sy };
      if (anchor.side === 'left') leftList.push(entry);
      else rightList.push(entry);
    }

    // Sort top-to-bottom by projected screen Y so leader lines never cross
    leftList.sort((a, b) => a.sy - b.sy);
    rightList.sort((a, b) => a.sy - b.sy);

    const placedRects: { x: number; y: number; w: number; h: number }[] = [];
    const svgParts: string[] = [];

    const layoutColumn = (list: ProjectedAnchor[], side: 'left' | 'right') => {
      const count = list.length;
      const availH = Math.max(bottomSafe - topSafe, count * (cardH + 10));
      const gap = Math.max(12, Math.floor((availH - count * cardH) / Math.max(count - 1, 1)));
      const totalStackH = count * cardH + (count - 1) * gap;
      const startY = Math.round(topSafe + Math.max(0, (availH - totalStackH) * 0.5));
      const x = side === 'left' ? marginX : viewportW - marginX - cardW;

      list.forEach((item, idx) => {
        const y = startY + idx * (cardH + gap);
        const card = this.cardEls.get(item.anchor.id);
        if (card) {
          card.style.width = `${cardW}px`;
          card.style.minHeight = `${cardH}px`;
          card.style.left = `${x}px`;
          card.style.top = `${y}px`;
        }

        placedRects.push({ x, y, w: cardW, h: cardH });

        // Clamp anchor screen coords slightly inside viewport for tidy SVG line
        const ax = THREE.MathUtils.clamp(item.sx, 40, viewportW - 40);
        const ay = THREE.MathUtils.clamp(item.sy, 40, viewportH - 40);
        const cardEdgeX = side === 'left' ? x + cardW : x;
        const cardMidY = y + cardH * 0.5;
        const elbowX = side === 'left' ? cardEdgeX + 26 : cardEdgeX - 26;

        svgParts.push(
          `<polyline points="${cardEdgeX.toFixed(1)},${cardMidY.toFixed(1)} ${elbowX.toFixed(1)},${cardMidY.toFixed(1)} ${ax.toFixed(1)},${ay.toFixed(1)}" fill="none" stroke="rgba(232,193,104,0.72)" stroke-width="1.35" stroke-dasharray="3 2" />`,
          `<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="4.2" fill="#f3cb6c" stroke="#161411" stroke-width="1.5" />`,
          `<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="8.5" fill="none" stroke="rgba(243,203,108,0.38)" stroke-width="1" />`
        );
      });
    };

    layoutColumn(leftList, 'left');
    layoutColumn(rightList, 'right');
    this.calloutSvg.innerHTML = svgParts.join('');

    // Verify 0 overlaps & 0 out-of-bounds using real bounding boxes
    let overlaps = 0;
    let outOfBounds = 0;

    // Reserve HUD header, top-right pills, and bottom dock rects to verify 0 HUD overlap too
    const hudRects = [
      { x: 0, y: 0, w: 460, h: 102 }, // top-left header
      { x: viewportW - 490, y: 0, w: 490, h: 72 }, // top-right pills
      { x: viewportW * 0.5 - 320, y: viewportH - 80, w: 640, h: 80 }, // bottom dock
    ];

    for (let i = 0; i < placedRects.length; i++) {
      const a = placedRects[i];
      if (a.x < 0 || a.y < 0 || a.x + a.w > viewportW || a.y + a.h > viewportH) {
        outOfBounds++;
      }
      for (let j = i + 1; j < placedRects.length; j++) {
        const b = placedRects[j];
        if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) {
          overlaps++;
        }
      }
      for (const h of hudRects) {
        if (a.x < h.x + h.w && a.x + a.w > h.x && a.y < h.y + h.h && a.y + a.h > h.y) {
          overlaps++;
        }
      }
    }

    this.lastCalloutStats = {
      count: placedRects.length,
      overlaps,
      outOfBounds,
    };
  }

  private injectStyles(): void {
    if (document.getElementById('sxd-hud-styles')) return;
    const style = document.createElement('style');
    style.id = 'sxd-hud-styles';
    style.textContent = `
      * { box-sizing: border-box; }
      html, body, #app {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: #080a0c;
        font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif;
        color: #ebe4d4;
        user-select: none;
      }
      canvas {
        display: block;
        width: 100%;
        height: 100%;
      }
      .sxd-hud {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 20;
      }
      .sxd-header {
        position: absolute;
        top: 20px;
        left: 24px;
        pointer-events: auto;
        padding: 10px 16px 12px;
        background: linear-gradient(135deg, rgba(14, 16, 19, 0.78), rgba(10, 12, 15, 0.52));
        border: 1px solid rgba(212, 174, 96, 0.24);
        border-left: 3px solid #d9af57;
        border-radius: 6px;
        backdrop-filter: blur(10px);
      }
      .sxd-eyebrow {
        font-size: 10px;
        letter-spacing: 0.16em;
        color: #cba65c;
        font-weight: 600;
        margin-bottom: 4px;
      }
      .sxd-title {
        margin: 0;
        font-size: 19px;
        font-weight: 600;
        letter-spacing: 0.06em;
        color: #f4ecdb;
        line-height: 1.25;
      }
      .sxd-telemetry {
        margin-top: 6px;
        font-size: 11.5px;
        color: rgba(226, 218, 200, 0.74);
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: nowrap;
        white-space: nowrap;
      }
      .sxd-telemetry b {
        color: #edd08c;
        font-weight: 600;
      }
      .sxd-sep {
        color: rgba(212, 174, 96, 0.45);
      }
      .sxd-top-right {
        position: absolute;
        top: 20px;
        right: 24px;
        display: flex;
        align-items: center;
        gap: 10px;
        pointer-events: auto;
      }
      .sxd-pill-group {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 4px;
        background: rgba(14, 16, 19, 0.78);
        border: 1px solid rgba(212, 174, 96, 0.26);
        border-radius: 999px;
        backdrop-filter: blur(10px);
      }
      .sxd-pill {
        appearance: none;
        border: 1px solid transparent;
        background: transparent;
        color: rgba(235, 228, 212, 0.78);
        font-size: 12.5px;
        font-weight: 500;
        letter-spacing: 0.04em;
        padding: 6px 13px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.2s ease;
        white-space: nowrap;
      }
      .sxd-pill:hover {
        color: #fff6e0;
        background: rgba(217, 175, 87, 0.14);
      }
      .sxd-pill.is-active {
        color: #16130e;
        background: linear-gradient(135deg, #ecc974, #c9963b);
        border-color: rgba(255, 232, 170, 0.6);
        font-weight: 600;
      }
      .sxd-audio-btn {
        background: rgba(14, 16, 19, 0.78);
        border: 1px solid rgba(212, 174, 96, 0.28);
        padding: 8px 14px;
        backdrop-filter: blur(10px);
      }
      .sxd-audio-btn.is-active {
        color: #12211d;
        background: linear-gradient(135deg, #7bc4b0, #4e9684);
        border-color: rgba(154, 224, 206, 0.6);
      }
      .sxd-dock {
        position: absolute;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px;
        background: rgba(13, 15, 18, 0.82);
        border: 1px solid rgba(212, 174, 96, 0.28);
        border-radius: 12px;
        backdrop-filter: blur(12px);
        pointer-events: auto;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
      }
      .sxd-dock-btn {
        appearance: none;
        border: 1px solid transparent;
        background: transparent;
        color: rgba(235, 228, 212, 0.84);
        font-size: 13px;
        font-weight: 500;
        padding: 7px 14px;
        border-radius: 8px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        transition: all 0.2s ease;
        white-space: nowrap;
      }
      .sxd-dock-btn:hover {
        background: rgba(217, 175, 87, 0.14);
        color: #fff6e0;
      }
      .sxd-dock-btn.is-active {
        background: rgba(217, 175, 87, 0.22);
        border-color: rgba(235, 195, 106, 0.58);
        color: #f6dc9b;
      }
      .sxd-awaken-btn {
        border-color: rgba(217, 175, 87, 0.34);
        color: #f0d084;
      }
      .sxd-awaken-btn.is-active {
        background: linear-gradient(135deg, rgba(236, 195, 98, 0.35), rgba(188, 134, 42, 0.35));
        border-color: #f3ce74;
        color: #fff3d1;
      }
      .sxd-key {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 10.5px;
        font-weight: 700;
        padding: 1px 6px;
        border-radius: 4px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(212, 174, 96, 0.32);
        color: #e4c273;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      }
      .sxd-pill.is-active .sxd-key,
      .sxd-audio-btn.is-active .sxd-key {
        background: rgba(0, 0, 0, 0.18);
        border-color: rgba(0, 0, 0, 0.28);
        color: inherit;
      }
      .sxd-dock-divider {
        width: 1px;
        height: 20px;
        background: rgba(212, 174, 96, 0.25);
        margin: 0 4px;
      }
      .sxd-callout-layer {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 15;
        transition: opacity 0.2s ease;
      }
      .sxd-callout-svg {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }
      .sxd-cad-card {
        position: absolute;
        padding: 8px 12px 9px;
        background: linear-gradient(135deg, rgba(14, 17, 20, 0.88), rgba(11, 13, 16, 0.78));
        border: 1px solid rgba(218, 178, 96, 0.42);
        border-radius: 5px;
        backdrop-filter: blur(8px);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42);
      }
      .sxd-cad-left {
        border-right: 3px solid #ddb155;
      }
      .sxd-cad-right {
        border-left: 3px solid #ddb155;
      }
      .sxd-cad-code {
        font-size: 9.5px;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        letter-spacing: 0.14em;
        color: #caa457;
        margin-bottom: 2px;
      }
      .sxd-cad-title {
        font-size: 13px;
        font-weight: 600;
        color: #f4ebda;
        line-height: 1.25;
      }
      .sxd-cad-sub {
        font-size: 10.5px;
        color: rgba(216, 208, 192, 0.76);
        margin-top: 2px;
        line-height: 1.3;
      }
    `;
    document.head.appendChild(style);
  }
}
