import * as THREE from 'three';
import { CalloutSpec, CosmicMood, DioramaView, MOOD_LABELS } from './types';

export interface HudController {
  setHudHidden: (hidden: boolean) => void;
  updateControlsUI: (state: {
    view: DioramaView;
    mood: CosmicMood;
    slingshotActive: boolean;
    audioEnabled: boolean;
    autoOrbit: boolean;
    spinRate: number;
    slingshotIntensity: number;
  }) => void;
  updateCallouts: (
    camera: THREE.Camera,
    explode: number,
    hudHidden: boolean,
    viewportW: number,
    viewportH: number
  ) => number;
}

interface CardRuntime {
  spec: CalloutSpec;
  el: HTMLDivElement;
  line: SVGPolylineElement;
  dot: SVGCircleElement;
  ring: SVGCircleElement;
  w: number;
  h: number;
  x: number;
  y: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createHudController(
  callouts: CalloutSpec[],
  callbacks: {
    onSelectView: (v: DioramaView) => void;
    onCycleMood: () => void;
    onTriggerSlingshot: () => void;
    onToggleAudio: () => void;
    onToggleOrbit: () => void;
    onToggleHud: () => void;
  }
): HudController {
  const hudRoot = document.getElementById('hud-root') as HTMLDivElement;
  const cadLayer = document.getElementById('cad-layer') as HTMLDivElement;
  const cadSvg = document.getElementById('cad-svg') as unknown as SVGSVGElement;

  const viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'));
  const btnMood = document.getElementById('btn-mood') as HTMLButtonElement;
  const btnMoodText = document.getElementById('btn-mood-text') as HTMLSpanElement;
  const btnSlingshot = document.getElementById('btn-slingshot') as HTMLButtonElement;
  const btnAudio = document.getElementById('btn-audio') as HTMLButtonElement;
  const audioLabel = document.getElementById('audio-label') as HTMLSpanElement;
  const btnOrbit = document.getElementById('btn-orbit') as HTMLButtonElement;
  const btnHud = document.getElementById('btn-hud') as HTMLButtonElement;

  const moodIndicator = document.getElementById('mood-indicator') as HTMLDivElement;
  const moodIndicatorName = document.getElementById('mood-indicator-name') as HTMLElement;
  const slingshotBanner = document.getElementById('slingshot-banner') as HTMLDivElement;
  const hudSpinRate = document.getElementById('hud-spin-rate') as HTMLElement;
  const hudDilation = document.getElementById('hud-dilation') as HTMLElement;

  for (const b of viewBtns) {
    b.addEventListener('click', () => {
      const v = b.dataset.view as DioramaView;
      callbacks.onSelectView(v);
    });
  }
  btnMood.addEventListener('click', callbacks.onCycleMood);
  btnSlingshot.addEventListener('click', callbacks.onTriggerSlingshot);
  btnAudio.addEventListener('click', callbacks.onToggleAudio);
  btnOrbit.addEventListener('click', callbacks.onToggleOrbit);
  btnHud.addEventListener('click', callbacks.onToggleHud);

  // Build 8 Bilingual CAD Callout Cards + SVG leader lines
  const cards: CardRuntime[] = [];
  const accentHex: Record<CalloutSpec['accent'], string> = {
    gold: '#f2a83b',
    ice: '#6bc6ff',
    coral: '#e0622d',
  };

  for (const spec of callouts) {
    const el = document.createElement('div');
    el.className = `cad-card ${spec.accent === 'ice' ? 'accent-ice' : spec.accent === 'coral' ? 'accent-coral' : ''}`;
    el.innerHTML = `
      <div class="cad-card-head">
        <span class="cad-idx">${spec.index}</span>
        <span class="cad-zh">${spec.zh}</span>
      </div>
      <div class="cad-en">${spec.en}</div>
      <div class="cad-spec">${spec.spec}</div>
    `;
    cadLayer.appendChild(el);

    const color = accentHex[spec.accent];
    const line = document.createElementNS(SVG_NS, 'polyline');
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', color);
    line.setAttribute('stroke-width', '1.15');
    line.setAttribute('stroke-opacity', '0.78');
    cadSvg.appendChild(line);

    const ring = document.createElementNS(SVG_NS, 'circle');
    ring.setAttribute('r', '5.5');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', color);
    ring.setAttribute('stroke-width', '1.15');
    ring.setAttribute('stroke-opacity', '0.88');
    cadSvg.appendChild(ring);

    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('r', '2.5');
    dot.setAttribute('fill', '#f4eee2');
    cadSvg.appendChild(dot);

    cards.push({
      spec,
      el,
      line,
      dot,
      ring,
      w: 244,
      h: 64,
      x: 0,
      y: 0,
    });
  }

  const tmpAnchor = new THREE.Vector3();

  return {
    setHudHidden(hidden) {
      hudRoot.classList.toggle('hud-hidden', hidden);
    },

    updateControlsUI({
      view,
      mood,
      slingshotActive,
      audioEnabled,
      autoOrbit,
      spinRate,
      slingshotIntensity,
    }) {
      for (const b of viewBtns) {
        b.classList.toggle('active', b.dataset.view === view);
      }

      const label = MOOD_LABELS[mood];
      btnMoodText.textContent = `氛围 · ${label.zh}`;
      moodIndicatorName.textContent = label.zh;
      moodIndicator.classList.remove('mode-gold', 'mode-blueshift', 'mode-night');
      moodIndicator.classList.add(`mode-${mood}`);

      btnSlingshot.classList.toggle('firing', slingshotActive || slingshotIntensity > 0.2);
      slingshotBanner.classList.toggle('visible', slingshotActive || slingshotIntensity > 0.25);

      btnAudio.classList.toggle('active', audioEnabled);
      audioLabel.textContent = audioEnabled ? '管风琴声景 ON' : '管风琴声景 OFF';

      btnOrbit.classList.toggle('active', autoOrbit);

      hudSpinRate.textContent = `${spinRate.toFixed(2)} rad/s`;
      const dilationYears = 7.0 + slingshotIntensity * 14.5 + (mood === 'blueshift' ? 3.2 : 0);
      hudDilation.textContent = `1h = ${dilationYears.toFixed(1)}y`;
    },

    updateCallouts(camera, explode, hudHidden, viewportW, viewportH) {
      const show = explode > 0.35 && !hudHidden;
      cadLayer.classList.toggle('visible', show);
      if (!show) {
        cadLayer.style.opacity = '0';
        cadLayer.style.display = 'none';
        return 0;
      }

      const cardOpacity = Math.min(1, (explode - 0.35) / 0.45);
      cadLayer.style.display = 'block';
      cadLayer.style.opacity = cardOpacity.toFixed(3);

      // Safe vertical rails avoiding Top-Left Title Plaque (height ~122px),
      // Top-Right Utility Controls (~66px), and Bottom Dock (~76px)
      const leftMargin = 20;
      const rightMargin = 20;
      const leftTopY = 152;
      const rightTopY = 82;
      const bottomLimit = viewportH - 84;
      const gapY = 12;

      type ProjectedItem = {
        card: CardRuntime;
        ax: number;
        ay: number;
        side: 'left' | 'right';
      };

      const leftItems: ProjectedItem[] = [];
      const rightItems: ProjectedItem[] = [];

      for (const c of cards) {
        const rectH = c.el.offsetHeight || 64;
        const rectW = c.el.offsetWidth || 244;
        c.w = rectW;
        c.h = rectH;

        c.spec.getAnchorWorld(tmpAnchor);
        tmpAnchor.project(camera);
        const ax = (tmpAnchor.x * 0.5 + 0.5) * viewportW;
        const ay = (-tmpAnchor.y * 0.5 + 0.5) * viewportH;

        const item: ProjectedItem = { card: c, ax, ay, side: c.spec.side };
        if (c.spec.side === 'left') leftItems.push(item);
        else rightItems.push(item);
      }

      // Sort each column by anchor vertical order (minimizes leader line crossings!)
      leftItems.sort((a, b) => a.ay - b.ay);
      rightItems.sort((a, b) => a.ay - b.ay);

      const layoutColumn = (items: ProjectedItem[], colX: number, topBound: number) => {
        if (items.length === 0) return;

        // First assign desired Y centered on anchor, clamped within safe band
        const ys = items.map((it) =>
          Math.max(topBound, Math.min(bottomLimit - it.card.h, it.ay - it.card.h * 0.5))
        );

        // Forward pass: push overlapping cards strictly downward
        for (let i = 1; i < items.length; i++) {
          const minY = ys[i - 1] + items[i - 1].card.h + gapY;
          if (ys[i] < minY) ys[i] = minY;
        }

        // Backward pass: if last card overflows bottomLimit, pull stack strictly upward
        const lastIdx = items.length - 1;
        const maxLastY = bottomLimit - items[lastIdx].card.h;
        if (ys[lastIdx] > maxLastY) {
          ys[lastIdx] = maxLastY;
          for (let i = lastIdx - 1; i >= 0; i--) {
            const maxY = ys[i + 1] - items[i].card.h - gapY;
            if (ys[i] > maxY) ys[i] = maxY;
          }
        }

        // Apply final screen coordinates + crisp elbow SVG leader lines
        for (let i = 0; i < items.length; i++) {
          const { card, ax, ay, side } = items[i];
          card.x = colX;
          card.y = Math.round(ys[i]);
          card.el.style.transform = `translate3d(${card.x}px, ${card.y}px, 0)`;

          const anchorX = Math.max(8, Math.min(viewportW - 8, ax));
          const anchorY = Math.max(8, Math.min(viewportH - 8, ay));
          const connectX = side === 'left' ? card.x + card.w : card.x;
          const connectY = card.y + card.h * 0.5;
          const elbowX =
            side === 'left'
              ? connectX + Math.min(34, Math.max(14, (anchorX - connectX) * 0.28))
              : connectX - Math.min(34, Math.max(14, (connectX - anchorX) * 0.28));

          card.line.setAttribute(
            'points',
            `${connectX.toFixed(1)},${connectY.toFixed(1)} ${elbowX.toFixed(1)},${connectY.toFixed(1)} ${anchorX.toFixed(1)},${anchorY.toFixed(1)}`
          );
          card.dot.setAttribute('cx', anchorX.toFixed(1));
          card.dot.setAttribute('cy', anchorY.toFixed(1));
          card.ring.setAttribute('cx', anchorX.toFixed(1));
          card.ring.setAttribute('cy', anchorY.toFixed(1));
        }
      };

      layoutColumn(leftItems, leftMargin, leftTopY);
      layoutColumn(rightItems, viewportW - rightMargin - 244, rightTopY);

      // Verify mathematically 0 AABB overlaps across all 8 cards
      let overlapCount = 0;
      for (let i = 0; i < cards.length; i++) {
        for (let j = i + 1; j < cards.length; j++) {
          const a = cards[i];
          const b = cards[j];
          const overlapX = a.x < b.x + b.w && a.x + a.w > b.x;
          const overlapY = a.y < b.y + b.h && a.y + a.h > b.y;
          if (overlapX && overlapY) overlapCount++;
        }
      }
      return overlapCount;
    },
  };
}
