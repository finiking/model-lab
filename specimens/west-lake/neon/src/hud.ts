import * as THREE from 'three';
import type { CalloutSpec, ViewMode, WeatherMode } from './types';
import { BRIDGE_CENTER_Z } from './bridge';

export interface HudCallbacks {
  onSelectView: (view: ViewMode) => void;
  onSelectWeather: (weather: WeatherMode) => void;
  onTriggerBoatPass: () => void;
  onToggleAudio: () => void;
}

export interface CalloutLayoutMetrics {
  calloutCount: number;
  calloutOverlaps: number;
  calloutOutOfBounds: number;
}

const WEATHER_LABELS: Record<WeatherMode, string> = {
  rain: '西湖烟雨',
  morning: '清明晴光',
  snow: '断桥残雪',
};

/**
 * 8 Authentic Song-Dynasty Architecture & Structural-Mechanics Callouts
 * (4 Left + 4 Right) mapped directly to real 3D exploded assemblies.
 */
export const SONG_CALLOUTS: CalloutSpec[] = [
  // Left 4
  {
    id: 'deck',
    side: 'left',
    code: '01',
    zh: '桥面木板与鹅颈栏杆',
    en: 'CURVED DECK & GOOSE-NECK RAILING',
    note: '纵梁铺板顺拱起势，朱漆鹅颈望柱护桥',
    getAnchor: (e) => [-3.1, 5.95 + e * 4.05, BRIDGE_CENTER_Z + 1.8],
  },
  {
    id: 'sysB',
    side: 'left',
    code: '02',
    zh: '五节苗 · 副拱编织',
    en: 'SYSTEM-B 5-SEGMENT INTERLOCK ARCH',
    note: '五段深胡桃木折线副拱，穿插压锁横梁',
    getAnchor: (e) => [-4.9, 4.45 + e * 2.05, BRIDGE_CENTER_Z + 2.4],
  },
  {
    id: 'crossBeam',
    side: 'left',
    code: '03',
    zh: '横穿木（牛头锁梁）',
    en: 'TRANSVERSE LOCK CROSS-BEAMS',
    note: '六道通长圆木横穿互咬，锁固双拱体系',
    getAnchor: (e) => [-3.6, 5.18 + e * 1.05, BRIDGE_CENTER_Z + 2.85],
  },
  {
    id: 'sysA',
    side: 'left',
    code: '04',
    zh: '三节苗 · 主拱骨架',
    en: 'SYSTEM-A 3-SEGMENT MAIN ARCH',
    note: '三段原木斜苗与平苗，承重直传两岸桥台',
    getAnchor: () => [-6.6, 3.35, BRIDGE_CENTER_Z + 2.15],
  },
  // Right 4
  {
    id: 'mortise',
    side: 'right',
    code: '05',
    zh: '燕尾搭口 · 无钉卯榫',
    en: 'NAIL-FREE MORTISE INTERLOCK',
    note: '全桥零铁钉，荷载愈重则木拱咬合愈紧',
    getAnchor: (e) => [1.8, 5.52 + e * 1.05, BRIDGE_CENTER_Z + 2.4],
  },
  {
    id: 'ship',
    side: 'right',
    code: '06',
    zh: '倒桅过桥客船',
    en: 'HINGED-MAST SONG VESSEL',
    note: '活轴夹桅木倾倒主桅，穿跨无墩虹桥拱洞',
    getAnchor: (_e, boatZ) => [0.55, 1.85, boatZ - 0.6],
  },
  {
    id: 'abutment',
    side: 'right',
    code: '07',
    zh: '石砌桥台 · 拱脚抗推',
    en: 'STEPPED GRANITE THRUST ABUTMENT',
    note: '阶梯条石桥台稳承二十米编木拱斜向推力',
    getAnchor: () => [11.2, 0.95, 4.4],
  },
  {
    id: 'pilings',
    side: 'right',
    code: '08',
    zh: '水下松木桩基础',
    en: 'SUBMERGED PINE TIMBER PILINGS',
    note: '卧木排架配深打松木桩，固结西湖淤泥地基',
    getAnchor: () => [11.8, -1.85, 7.6],
  },
];

export class SongHud {
  private container: HTMLElement;
  private weatherBadgeEl!: HTMLElement;
  private boatBtnEl!: HTMLButtonElement;
  private audioBtnEl!: HTMLButtonElement;
  private viewButtons = new Map<ViewMode, HTMLButtonElement>();
  private weatherButtons = new Map<WeatherMode, HTMLButtonElement>();
  private calloutOverlayEl!: HTMLElement;
  private svgLayerEl!: SVGSVGElement;
  private cardEls = new Map<string, HTMLElement>();
  private headerEl!: HTMLElement;
  private topRightEl!: HTMLElement;
  private dockEl!: HTMLElement;
  private calloutsVisible = false;

  constructor(rootEl: HTMLElement, callbacks: HudCallbacks) {
    this.container = rootEl;
    this.injectStyles();
    this.buildDom(callbacks);
  }

  private injectStyles(): void {
    const style = document.createElement('style');
    style.textContent = /* css */ `
      * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
      html, body, #app {
        width: 100%; height: 100%; overflow: hidden;
        background: #1a2830;
        font-family: "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", -apple-system, BlinkMacSystemFont, serif;
        color: #f0e8d6;
      }
      canvas { display: block; width: 100%; height: 100%; }

      /* Minimal Song-Scroll Museum Header (Top-Left) */
      .hud-header {
        position: fixed; top: 18px; left: 20px; z-index: 20;
        background: rgba(18, 28, 34, 0.72);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(214, 190, 140, 0.28);
        border-left: 3px solid #c9a769;
        border-radius: 4px;
        padding: 11px 16px 10px 14px;
        pointer-events: auto;
        box-shadow: 0 8px 28px rgba(0,0,0,0.28);
      }
      .hud-kicker {
        font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
        font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase;
        color: #c9b07c; margin-bottom: 3px;
      }
      .hud-title {
        font-size: 18px; font-weight: 600; letter-spacing: 0.08em;
        color: #f4ecdc; line-height: 1.25;
      }
      .hud-telemetry {
        margin-top: 6px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
        font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
        font-size: 11px; color: #b9c8c8;
      }
      .hud-telemetry span strong { color: #e8cfa0; font-weight: 600; }
      .hud-dot { opacity: 0.38; }

      /* Top-Right Weather & Audio Pills */
      .hud-topright {
        position: fixed; top: 18px; right: 20px; z-index: 20;
        display: flex; gap: 8px; align-items: center;
        pointer-events: auto;
      }
      .hud-pill-group {
        display: flex; gap: 4px; padding: 4px;
        background: rgba(18, 28, 34, 0.74);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(214, 190, 140, 0.26);
        border-radius: 999px;
        box-shadow: 0 6px 22px rgba(0,0,0,0.25);
      }
      .hud-pill {
        background: transparent; border: none; cursor: pointer;
        color: #c9d4d4; padding: 6px 13px; border-radius: 999px;
        font-family: "PingFang SC", "Songti SC", sans-serif;
        font-size: 12px; letter-spacing: 0.06em;
        transition: all 0.2s ease;
      }
      .hud-pill:hover { color: #fff7e6; background: rgba(201, 167, 105, 0.16); }
      .hud-pill.active {
        background: rgba(201, 167, 105, 0.28);
        color: #f8ecd2;
        box-shadow: inset 0 0 0 1px rgba(226, 195, 132, 0.55);
      }
      .hud-audio-btn {
        background: rgba(18, 28, 34, 0.74);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(214, 190, 140, 0.28);
        border-radius: 999px;
        color: #c9d4d4; padding: 8px 13px; cursor: pointer;
        font-family: "PingFang SC", sans-serif; font-size: 12px;
        letter-spacing: 0.05em; transition: all 0.2s ease;
      }
      .hud-audio-btn:hover { color: #fff6e0; border-color: rgba(226, 195, 132, 0.55); }
      .hud-audio-btn.active {
        background: rgba(190, 148, 82, 0.28);
        color: #f8ecd2;
        border-color: rgba(232, 200, 135, 0.65);
      }

      /* Bottom Control Dock */
      .hud-dock {
        position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); z-index: 20;
        display: flex; gap: 6px; padding: 6px 8px;
        background: rgba(16, 25, 31, 0.78);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(214, 190, 140, 0.30);
        border-radius: 999px;
        box-shadow: 0 10px 32px rgba(0,0,0,0.34);
        pointer-events: auto;
      }
      .dock-btn {
        background: transparent; border: 1px solid transparent; cursor: pointer;
        color: #ced8d8; padding: 8px 15px; border-radius: 999px;
        font-family: "PingFang SC", "Songti SC", sans-serif;
        font-size: 12.5px; letter-spacing: 0.05em;
        display: flex; align-items: center; gap: 7px;
        transition: all 0.2s ease; white-space: nowrap;
      }
      .dock-btn:hover { color: #fff7e6; background: rgba(201, 167, 105, 0.14); }
      .dock-btn.active {
        background: rgba(201, 167, 105, 0.28);
        color: #fdf3dc;
        border-color: rgba(226, 195, 132, 0.58);
      }
      .dock-btn.action-btn {
        border-color: rgba(214, 165, 92, 0.42);
        color: #f0d7a6;
      }
      .dock-btn.action-btn.pulse {
        background: rgba(214, 152, 72, 0.34);
        border-color: rgba(242, 204, 120, 0.8);
        color: #fff6df;
      }
      .dock-key {
        font-family: -apple-system, BlinkMacSystemFont, monospace;
        font-size: 10px; padding: 1px 5px; border-radius: 3px;
        background: rgba(255,255,255,0.10); color: #e2c896;
      }

      /* 100% Explode CAD Callouts Overlay (4 Left + 4 Right Marginalia) */
      .cad-overlay {
        position: fixed; inset: 0; z-index: 15;
        pointer-events: none;
        opacity: 0; transition: opacity 0.25s ease;
      }
      .cad-overlay.visible { opacity: 1; }
      .cad-svg {
        position: absolute; inset: 0; width: 100%; height: 100%;
        overflow: visible;
      }
      .cad-card {
        position: absolute;
        width: 242px;
        background: rgba(15, 24, 30, 0.84);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border: 1px solid rgba(222, 193, 134, 0.42);
        border-radius: 4px;
        padding: 9px 12px;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.32);
      }
      .cad-card.side-left { border-right: 3px solid #dcb872; }
      .cad-card.side-right { border-left: 3px solid #dcb872; }
      .cad-head {
        display: flex; align-items: baseline; gap: 6px; margin-bottom: 2px;
      }
      .cad-code {
        font-family: -apple-system, BlinkMacSystemFont, monospace;
        font-size: 10px; font-weight: 700; color: #e4c17a;
        letter-spacing: 0.08em;
      }
      .cad-zh {
        font-size: 13.5px; font-weight: 600; color: #f6eedc;
        letter-spacing: 0.04em;
      }
      .cad-en {
        font-family: -apple-system, BlinkMacSystemFont, sans-serif;
        font-size: 9px; letter-spacing: 0.11em; color: #bfa87c;
        margin-bottom: 3px; text-transform: uppercase;
      }
      .cad-note {
        font-family: "PingFang SC", sans-serif;
        font-size: 11px; color: #c4d1d0; line-height: 1.35;
      }
    `;
    document.head.appendChild(style);
  }

  private buildDom(cb: HudCallbacks): void {
    // Top-left header
    const header = document.createElement('div');
    header.className = 'hud-header';
    header.innerHTML = `
      <div class="hud-kicker">SONG RAINBOW BRIDGE · 1:100 TIMBER ARCH MECHANICS</div>
      <div class="hud-title">汴京虹桥与西湖烟雨 · 宋式贯木拱桥</div>
      <div class="hud-telemetry">
        <span>跨度 <strong>20m</strong></span>
        <span class="hud-dot">·</span>
        <span>铁钉 <strong>0</strong></span>
        <span class="hud-dot">·</span>
        <span>拱系 <strong>三节苗 × 五节苗</strong></span>
        <span class="hud-dot">·</span>
        <span>天时 <strong id="hud-weather-label">西湖烟雨</strong></span>
      </div>
    `;
    this.headerEl = header;
    this.container.appendChild(header);
    this.weatherBadgeEl = header.querySelector('#hud-weather-label')!;

    // Top-right climate pills + audio toggle
    const topRight = document.createElement('div');
    topRight.className = 'hud-topright';
    const pillGroup = document.createElement('div');
    pillGroup.className = 'hud-pill-group';

    (['rain', 'morning', 'snow'] as WeatherMode[]).forEach((w) => {
      const btn = document.createElement('button');
      btn.className = 'hud-pill' + (w === 'rain' ? ' active' : '');
      btn.textContent = WEATHER_LABELS[w];
      btn.title = `切换天时: ${WEATHER_LABELS[w]} (Key 3)`;
      btn.addEventListener('click', () => cb.onSelectWeather(w));
      pillGroup.appendChild(btn);
      this.weatherButtons.set(w, btn);
    });
    topRight.appendChild(pillGroup);

    const audioBtn = document.createElement('button');
    audioBtn.className = 'hud-audio-btn';
    audioBtn.textContent = '[M] 宋韵原声';
    audioBtn.addEventListener('click', () => cb.onToggleAudio());
    topRight.appendChild(audioBtn);
    this.audioBtnEl = audioBtn;
    this.topRightEl = topRight;
    this.container.appendChild(topRight);

    // Bottom control dock
    const dock = document.createElement('div');
    dock.className = 'hud-dock';

    const viewSpecs: Array<{ view: ViewMode; key: string; label: string }> = [
      { view: 'hero', key: '1', label: '虹桥全景' },
      { view: 'detail', key: '2', label: '编木拱与过桥特写' },
      { view: 'explode', key: '4', label: '贯木拱力学拆解' },
    ];
    for (const vs of viewSpecs) {
      const btn = document.createElement('button');
      btn.className = 'dock-btn' + (vs.view === 'hero' ? ' active' : '');
      btn.innerHTML = `<span class="dock-key">${vs.key}</span>${vs.label}`;
      btn.addEventListener('click', () => cb.onSelectView(vs.view));
      dock.appendChild(btn);
      this.viewButtons.set(vs.view, btn);
    }

    const boatBtn = document.createElement('button');
    boatBtn.className = 'dock-btn action-btn';
    boatBtn.innerHTML = `<span class="dock-key">Space</span>倒桅过桥演示`;
    boatBtn.addEventListener('click', () => cb.onTriggerBoatPass());
    dock.appendChild(boatBtn);
    this.boatBtnEl = boatBtn;
    this.dockEl = dock;
    this.container.appendChild(dock);

    // CAD Explode Callouts Overlay (SVG leader lines + 8 Chinese cards)
    const overlay = document.createElement('div');
    overlay.className = 'cad-overlay';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'cad-svg');
    overlay.appendChild(svg);

    for (const spec of SONG_CALLOUTS) {
      const card = document.createElement('div');
      card.className = `cad-card side-${spec.side}`;
      card.dataset.id = spec.id;
      card.innerHTML = `
        <div class="cad-head">
          <span class="cad-code">${spec.code}</span>
          <span class="cad-zh">${spec.zh}</span>
        </div>
        <div class="cad-en">${spec.en}</div>
        <div class="cad-note">${spec.note}</div>
      `;
      overlay.appendChild(card);
      this.cardEls.set(spec.id, card);
    }

    this.calloutOverlayEl = overlay;
    this.svgLayerEl = svg;
    this.container.appendChild(overlay);
  }

  public syncState(view: ViewMode, weather: WeatherMode, audioOn: boolean, boatPassActive: boolean): void {
    this.weatherBadgeEl.textContent = WEATHER_LABELS[weather];
    this.viewButtons.forEach((btn, v) => btn.classList.toggle('active', v === view));
    this.weatherButtons.forEach((btn, w) => btn.classList.toggle('active', w === weather));
    this.audioBtnEl.classList.toggle('active', audioOn);
    this.audioBtnEl.textContent = audioOn ? '[M] 宋韵原声 · 鸣' : '[M] 宋韵原声';
    this.boatBtnEl.classList.toggle('pulse', boatPassActive);
  }

  /**
   * Projects the 8 3D structural anchors, sorts Left 4 and Right 4 vertically by projected screen Y
   * so SVG leader lines never cross, and places cards strictly within safe non-overlapping marginalia slots!
   */
  public updateCallouts(
    visible: boolean,
    camera: THREE.Camera,
    explodeProgress: number,
    boatZ: number
  ): void {
    this.calloutsVisible = visible;
    this.calloutOverlayEl.classList.toggle('visible', visible);
    if (!visible) {
      this.svgLayerEl.innerHTML = '';
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const marginX = 20;
    const cardW = 242;
    const cardH = 84;

    // Guaranteed safe vertical band strictly below top HUD (122px) and above bottom dock (vh - 90px)
    const topSafe = 128;
    const bottomSafe = Math.max(topSafe + cardH * 4 + 36, vh - 96);
    const spanY = bottomSafe - topSafe - cardH;
    const slotYs = [0, 1, 2, 3].map((idx) => Math.round(topSafe + (idx / 3) * spanY));

    const vTmp = new THREE.Vector3();
    const projected = SONG_CALLOUTS.map((spec) => {
      const [ax, ay, az] = spec.getAnchor(explodeProgress, boatZ);
      vTmp.set(ax, ay, az).project(camera);
      const sx = (vTmp.x * 0.5 + 0.5) * vw;
      const sy = (-vTmp.y * 0.5 + 0.5) * vh;
      return { spec, sx, sy };
    });

    const leftItems = projected.filter((p) => p.spec.side === 'left').sort((a, b) => a.sy - b.sy);
    const rightItems = projected.filter((p) => p.spec.side === 'right').sort((a, b) => a.sy - b.sy);

    let svgMarkup = '';

    const placeColumn = (items: typeof projected, isLeft: boolean) => {
      items.forEach((item, idx) => {
        const el = this.cardEls.get(item.spec.id)!;
        const cardX = isLeft ? marginX : vw - marginX - cardW;
        const cardY = slotYs[idx];
        el.style.left = `${cardX}px`;
        el.style.top = `${cardY}px`;

        // Leader line from card inner midpoint -> clean horizontal elbow -> 3D anchor dot
        const portX = isLeft ? cardX + cardW : cardX;
        const portY = cardY + cardH * 0.48;
        const elbowX = isLeft ? portX + 26 : portX - 26;

        // Clamp target reticle gracefully inside viewport
        const tx = Math.max(marginX + 10, Math.min(vw - marginX - 10, item.sx));
        const ty = Math.max(70, Math.min(vh - 76, item.sy));

        svgMarkup += `
          <polyline
            points="${portX.toFixed(1)},${portY.toFixed(1)} ${elbowX.toFixed(1)},${portY.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}"
            fill="none" stroke="rgba(232, 200, 132, 0.78)" stroke-width="1.4"
          />
          <circle cx="${portX.toFixed(1)}" cy="${portY.toFixed(1)}" r="2.6" fill="#e6c47a" />
          <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="5.5" fill="none" stroke="#f0d394" stroke-width="1.3" opacity="0.88" />
          <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="2.4" fill="#fff0c8" />
        `;
      });
    };

    placeColumn(leftItems, true);
    placeColumn(rightItems, false);
    this.svgLayerEl.innerHTML = svgMarkup;
  }

  /**
   * Computes real DOM bounding-box overlap & out-of-bounds checks for automated verification
   */
  public measureCallouts(): CalloutLayoutMetrics {
    if (!this.calloutsVisible) {
      return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rects: DOMRect[] = [];
    this.cardEls.forEach((el) => {
      rects.push(el.getBoundingClientRect());
    });

    const hudRects = [
      this.headerEl.getBoundingClientRect(),
      this.topRightEl.getBoundingClientRect(),
      this.dockEl.getBoundingClientRect(),
    ];

    const intersects = (a: DOMRect, b: DOMRect): boolean =>
      a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;

    let overlaps = 0;
    let outOfBounds = 0;

    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (r.left < 0 || r.top < 0 || r.right > vw + 0.5 || r.bottom > vh + 0.5) {
        outOfBounds++;
      }
      // Card-vs-card overlap
      for (let j = i + 1; j < rects.length; j++) {
        if (intersects(r, rects[j])) overlaps++;
      }
      // Card-vs-HUD overlap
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
