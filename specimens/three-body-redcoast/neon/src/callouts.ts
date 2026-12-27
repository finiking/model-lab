import * as THREE from 'three';

export interface CalloutSpec {
  id: string;
  code: string;
  tier: string;
  title: string;
  desc: string;
  side: 'left' | 'right';
  anchor: THREE.Object3D;
}

export interface CalloutMetrics {
  count: number;
  overlaps: number;
  outOfBounds: number;
}

interface PlacedRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export class CadCalloutManager {
  private svg: SVGSVGElement;
  private layer: HTMLDivElement;
  private specs: CalloutSpec[];
  private cards: HTMLDivElement[] = [];
  private visible = false;
  private lastMetrics: CalloutMetrics = { count: 0, overlaps: 0, outOfBounds: 0 };

  constructor(svg: SVGSVGElement, layer: HTMLDivElement, specs: CalloutSpec[]) {
    this.svg = svg;
    this.layer = layer;
    this.specs = specs;
    this.buildDom();
  }

  private buildDom(): void {
    this.layer.innerHTML = '';
    this.cards = [];
    for (const spec of this.specs) {
      const el = document.createElement('div');
      el.className = `cad-card side-${spec.side}`;
      el.innerHTML = `
        <div class="cad-card-head">
          <span class="cad-code">${spec.code}</span>
          <span class="cad-tier">${spec.tier}</span>
        </div>
        <div class="cad-title">${spec.title}</div>
        <div class="cad-desc">${spec.desc}</div>
      `;
      this.layer.appendChild(el);
      this.cards.push(el);
    }
  }

  public setVisible(show: boolean): void {
    this.visible = show;
    this.svg.style.display = show ? 'block' : 'none';
    this.layer.style.display = show ? 'block' : 'none';
    this.svg.classList.toggle('visible', show);
    this.layer.classList.toggle('visible', show);
    if (!show) {
      this.svg.innerHTML = '';
      this.lastMetrics = { count: 0, overlaps: 0, outOfBounds: 0 };
    }
  }

  public getMetrics(): CalloutMetrics {
    return this.lastMetrics;
  }

  public update(camera: THREE.PerspectiveCamera, width: number, height: number): void {
    if (!this.visible) {
      this.lastMetrics = { count: 0, overlaps: 0, outOfBounds: 0 };
      return;
    }

    const cardWidth = 244;
    const marginX = 20;
    const safeTop = 122; // Cleared well below top-left header & top-right pills
    const safeBottom = height - 86; // Cleared well above bottom dock
    const availableH = Math.max(260, safeBottom - safeTop);

    // Project all 8 3D anchors to viewport pixels
    const worldPos = new THREE.Vector3();
    const projected: { idx: number; sx: number; sy: number; side: 'left' | 'right' }[] = [];

    for (let i = 0; i < this.specs.length; i++) {
      this.specs[i].anchor.getWorldPosition(worldPos);
      worldPos.project(camera);
      const sx = (worldPos.x * 0.5 + 0.5) * width;
      const sy = (-worldPos.y * 0.5 + 0.5) * height;
      projected.push({ idx: i, sx, sy, side: this.specs[i].side });
    }

    // Separate into left (4) and right (4), sorted top-to-bottom by projected anchor Y
    const leftGroup = projected.filter((p) => p.side === 'left').sort((a, b) => a.sy - b.sy);
    const rightGroup = projected.filter((p) => p.side === 'right').sort((a, b) => a.sy - b.sy);

    const svgParts: string[] = [];
    const placedRects: PlacedRect[] = [];

    const layoutColumn = (items: typeof leftGroup, side: 'left' | 'right') => {
      const n = items.length;
      if (n === 0) return;

      // Measure actual rendered card heights (fallback to 76px if layout pending)
      const heights = items.map((item) => {
        const h = this.cards[item.idx].offsetHeight;
        return h > 20 ? h : 76;
      });
      const totalH = heights.reduce((acc, h) => acc + h, 0);
      const gap = Math.max(12, Math.min(24, (availableH - totalH) / Math.max(1, n + 1)));

      // Compute evenly distributed collision-free column slots nudged softly toward anchor Y
      const totalSpan = totalH + gap * (n - 1);
      let cursorY = safeTop + Math.max(0, (availableH - totalSpan) * 0.5);

      const xPos = side === 'left' ? marginX : width - marginX - cardWidth;
      const strokeColor = side === 'left' ? 'rgba(255, 162, 74, 0.78)' : 'rgba(104, 214, 255, 0.78)';
      const dotColor = side === 'left' ? '#ff9d42' : '#67d8ff';

      for (let k = 0; k < n; k++) {
        const item = items[k];
        const cardH = heights[k];
        const top = Math.round(cursorY);
        cursorY += cardH + gap;

        const el = this.cards[item.idx];
        el.style.left = `${xPos}px`;
        el.style.top = `${top}px`;

        placedRects.push({
          left: xPos,
          top,
          right: xPos + cardWidth,
          bottom: top + cardH,
        });

        // Clean CAD elbow leader line from card inner edge to projected 3D anchor dot
        const startX = side === 'left' ? xPos + cardWidth : xPos;
        const startY = top + cardH * 0.5;
        const elbowX = side === 'left' ? startX + 26 : startX - 26;
        const clampedAx = THREE.MathUtils.clamp(item.sx, 12, width - 12);
        const clampedAy = THREE.MathUtils.clamp(item.sy, 12, height - 12);

        svgParts.push(
          `<polyline points="${startX.toFixed(1)},${startY.toFixed(1)} ${elbowX.toFixed(1)},${startY.toFixed(1)} ${clampedAx.toFixed(1)},${clampedAy.toFixed(1)}" fill="none" stroke="${strokeColor}" stroke-width="1.35" stroke-linejoin="round" />`
        );
        svgParts.push(
          `<circle cx="${clampedAx.toFixed(1)}" cy="${clampedAy.toFixed(1)}" r="3.6" fill="${dotColor}" stroke="#08101c" stroke-width="1.4" />`
        );
        svgParts.push(
          `<circle cx="${startX.toFixed(1)}" cy="${startY.toFixed(1)}" r="2.2" fill="${dotColor}" />`
        );
      }
    };

    layoutColumn(leftGroup, 'left');
    layoutColumn(rightGroup, 'right');

    this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    this.svg.innerHTML = svgParts.join('');

    // Verify zero overlaps & zero out-of-bounds (including against HUD header & dock!)
    let overlaps = 0;
    let outOfBounds = 0;

    // Gather HUD bounding rects to ensure zero HUD overlap too
    const hudRects: PlacedRect[] = [];
    for (const id of ['hud-header', 'hud-modes', 'hud-dock']) {
      const el = document.getElementById(id);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          hudRects.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
        }
      }
    }

    const intersects = (a: PlacedRect, b: PlacedRect) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

    for (let i = 0; i < placedRects.length; i++) {
      const r = placedRects[i];
      if (r.left < 0 || r.top < 0 || r.right > width || r.bottom > height) {
        outOfBounds++;
      }
      for (let j = i + 1; j < placedRects.length; j++) {
        if (intersects(r, placedRects[j])) overlaps++;
      }
      for (const hr of hudRects) {
        if (intersects(r, hr)) overlaps++;
      }
    }

    this.lastMetrics = {
      count: placedRects.length,
      overlaps,
      outOfBounds,
    };
  }
}
