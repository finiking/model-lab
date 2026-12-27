import * as THREE from 'three';
import type { CalloutAnchorMap } from './engineGeometry';

interface CalloutSpec {
  id: keyof CalloutAnchorMap;
  code: string;
  tag: string;
  title: string;
  desc: string;
  side: 'left' | 'right';
  accent: 'lox' | 'ch4' | 'hot' | 'mach';
  lineColor: string;
}

const CALLOUT_SPECS: CalloutSpec[] = [
  // 4 Left Column Cards
  {
    id: 'gimbal',
    code: 'CAD-01',
    tag: 'TVC ±12°',
    title: '万向节推力架与液压作动筒',
    desc: '锻造钛合金球铰承力架配双路伺服液压作动筒，实现推力矢量精准摆动。',
    side: 'left',
    accent: 'lox',
    lineColor: '#56c2ff',
  },
  {
    id: 'loxPump',
    code: 'CAD-02',
    tag: '36,000 RPM',
    title: '富氧预燃室与液氧涡轮泵',
    desc: '低温液氧经高速离心叶轮增压进入富氧预燃室，驱动同轴燃气涡轮闭式循环。',
    side: 'left',
    accent: 'lox',
    lineColor: '#38d6ff',
  },
  {
    id: 'injector',
    code: 'CAD-03',
    tag: 'GAS-GAS FFSC',
    title: '同轴旋流主喷注盘',
    desc: '96组精密同轴旋流喷嘴与中心点火器，实现气-气全流量瞬时高效雾化混合。',
    side: 'left',
    accent: 'hot',
    lineColor: '#ffa242',
  },
  {
    id: 'nozzle',
    code: 'CAD-04',
    tag: 'RAO BELL',
    title: '微通道再生冷却钟形喷管',
    desc: '液甲烷沿纵向微槽道下行至出口集流环再折返吸热，外覆7道环向加强箍抗压。',
    side: 'left',
    accent: 'ch4',
    lineColor: '#24e6a8',
  },
  // 4 Right Column Cards
  {
    id: 'ch4Pump',
    code: 'CAD-05',
    tag: '36,000 RPM',
    title: '富燃预燃室与甲烷涡轮泵',
    desc: '翠青液甲烷经再生冷却升温后进入富燃预燃室，与富氧端构成双轴全流量循环。',
    side: 'right',
    accent: 'ch4',
    lineColor: '#24e6a8',
  },
  {
    id: 'hotGasManifold',
    code: 'CAD-06',
    tag: 'HIGH-P DUCT',
    title: '高温燃气输送总管',
    desc: '镍基高温合金绝热弯管配波纹膨胀节，将双预燃室高压富氧/富燃燃气汇入主室。',
    side: 'right',
    accent: 'hot',
    lineColor: '#ff8c38',
  },
  {
    id: 'copperLiner',
    code: 'CAD-07',
    tag: '300 BAR CuCrZr',
    title: '铜合金主燃烧室衬套',
    desc: '高导热铬锆铜铣削内壁与90°精密剖面，承受300 bar极端室压与超音速喉部热流。',
    side: 'right',
    accent: 'hot',
    lineColor: '#ff7a33',
  },
  {
    id: 'plume',
    code: 'CAD-08',
    tag: '6 MACH RINGS',
    title: '蓝紫马赫环激波尾焰',
    desc: '清洁液氧甲烷超音速射流形成6阶清晰驻波膨胀-压缩马赫环激波节点。',
    side: 'right',
    accent: 'mach',
    lineColor: '#8e7bff',
  },
];

export interface CalloutController {
  update: (camera: THREE.Camera, anchors: CalloutAnchorMap, visible: boolean) => void;
  getLayoutMetrics: () => {
    calloutCount: number;
    calloutOverlaps: number;
    calloutOutOfBounds: number;
  };
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function rectsOverlap(a: Rect, b: Rect, pad = 2): boolean {
  return !(
    a.right + pad <= b.left ||
    b.right + pad <= a.left ||
    a.bottom + pad <= b.top ||
    b.bottom + pad <= a.top
  );
}

export function createCalloutController(
  layerEl: HTMLElement,
  svgEl: SVGSVGElement
): CalloutController {
  const cardMap = new Map<keyof CalloutAnchorMap, HTMLDivElement>();
  const lineMap = new Map<keyof CalloutAnchorMap, SVGPolylineElement>();
  const dotMap = new Map<keyof CalloutAnchorMap, SVGCircleElement>();
  const ringMap = new Map<keyof CalloutAnchorMap, SVGCircleElement>();

  const SVG_NS = 'http://www.w3.org/2000/svg';
  layerEl.innerHTML = '';
  svgEl.innerHTML = '';

  for (const spec of CALLOUT_SPECS) {
    const card = document.createElement('div');
    card.className = `cad-card side-${spec.side} accent-${spec.accent}`;
    card.dataset.calloutId = spec.id;
    card.innerHTML = `
      <div class="cad-header">
        <span class="cad-code">${spec.code}</span>
        <span class="cad-tag">${spec.tag}</span>
      </div>
      <div class="cad-title">${spec.title}</div>
      <div class="cad-desc">${spec.desc}</div>
    `;
    layerEl.appendChild(card);
    cardMap.set(spec.id, card);

    const line = document.createElementNS(SVG_NS, 'polyline');
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', spec.lineColor);
    line.setAttribute('stroke-width', '1.4');
    line.setAttribute('stroke-opacity', '0.82');
    svgEl.appendChild(line);
    lineMap.set(spec.id, line);

    const ring = document.createElementNS(SVG_NS, 'circle');
    ring.setAttribute('r', '5.5');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', spec.lineColor);
    ring.setAttribute('stroke-width', '1.2');
    ring.setAttribute('stroke-opacity', '0.68');
    svgEl.appendChild(ring);
    ringMap.set(spec.id, ring);

    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('r', '2.8');
    dot.setAttribute('fill', spec.lineColor);
    svgEl.appendChild(dot);
    dotMap.set(spec.id, dot);
  }

  let currentlyVisible = false;
  const worldVec = new THREE.Vector3();

  const update: CalloutController['update'] = (camera, anchors, visible) => {
    currentlyVisible = visible;
    layerEl.classList.toggle('visible', visible);
    svgEl.classList.toggle('visible', visible);
    if (!visible) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    svgEl.setAttribute('viewBox', `0 0 ${vw} ${vh}`);

    // Measure live HUD elements so callouts stay strictly clear of header, mode pills, and bottom dock
    const headerRect = document.getElementById('hud-header')?.getBoundingClientRect();
    const modesRect = document.getElementById('hud-modes')?.getBoundingClientRect();
    const dockRect = document.getElementById('hud-dock')?.getBoundingClientRect();

    const marginX = 20;
    const cardWidth = Math.min(248, Math.max(204, Math.floor(vw * 0.178)));
    const topSafeLeft = Math.max(138, Math.ceil((headerRect?.bottom ?? 126) + 14));
    const topSafeRight = Math.max(96, Math.ceil((modesRect?.bottom ?? 64) + 22));
    const bottomSafe = Math.min(vh - 82, Math.floor((dockRect?.top ?? vh - 68) - 16));

    // Project all 8 3D anchors to viewport pixels
    const projected: Array<{
      spec: CalloutSpec;
      ax: number;
      ay: number;
      cardH: number;
    }> = [];

    for (const spec of CALLOUT_SPECS) {
      const obj = anchors[spec.id];
      obj.getWorldPosition(worldVec);
      worldVec.project(camera);
      const ax = (worldVec.x * 0.5 + 0.5) * vw;
      const ay = (-worldVec.y * 0.5 + 0.5) * vh;

      const card = cardMap.get(spec.id)!;
      card.style.width = `${cardWidth}px`;
      const cardH = Math.max(card.offsetHeight, 74);
      projected.push({ spec, ax, ay, cardH });
    }

    const layoutSide = (side: 'left' | 'right', topSafe: number) => {
      const items = projected
        .filter((p) => p.spec.side === side)
        .sort((a, b) => a.ay - b.ay);

      const n = items.length;
      if (n === 0) return;

      const availH = Math.max(bottomSafe - topSafe, 260);
      const totalCardH = items.reduce((s, it) => s + it.cardH, 0);
      const gap = Math.max(12, Math.min(34, (availH - totalCardH) / Math.max(n - 1, 1)));
      const blockH = totalCardH + gap * (n - 1);
      const startY = topSafe + Math.max(0, (availH - blockH) * 0.42);

      let cursorY = startY;
      for (const it of items) {
        const card = cardMap.get(it.spec.id)!;
        const leftX = side === 'left' ? marginX : vw - marginX - cardWidth;
        const topY = Math.round(
          THREE.MathUtils.clamp(cursorY, topSafe, bottomSafe - it.cardH)
        );
        card.style.left = `${leftX}px`;
        card.style.top = `${topY}px`;

        const cardCenterY = topY + it.cardH * 0.5;
        const edgeX = side === 'left' ? leftX + cardWidth : leftX;
        const elbowX = side === 'left' ? edgeX + 26 : edgeX - 26;

        const clampedAx = THREE.MathUtils.clamp(it.ax, 40, vw - 40);
        const clampedAy = THREE.MathUtils.clamp(it.ay, 40, vh - 40);

        const line = lineMap.get(it.spec.id)!;
        line.setAttribute(
          'points',
          `${edgeX.toFixed(1)},${cardCenterY.toFixed(1)} ${elbowX.toFixed(1)},${cardCenterY.toFixed(1)} ${clampedAx.toFixed(1)},${clampedAy.toFixed(1)}`
        );

        const dot = dotMap.get(it.spec.id)!;
        dot.setAttribute('cx', clampedAx.toFixed(1));
        dot.setAttribute('cy', clampedAy.toFixed(1));

        const ring = ringMap.get(it.spec.id)!;
        ring.setAttribute('cx', clampedAx.toFixed(1));
        ring.setAttribute('cy', clampedAy.toFixed(1));

        cursorY = topY + it.cardH + gap;
      }
    };

    layoutSide('left', topSafeLeft);
    layoutSide('right', topSafeRight);
  };

  const getLayoutMetrics: CalloutController['getLayoutMetrics'] = () => {
    if (!currentlyVisible) {
      return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rects: Rect[] = [];
    let outOfBounds = 0;

    for (const card of cardMap.values()) {
      const r = card.getBoundingClientRect();
      rects.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
      if (r.left < 0 || r.top < 0 || r.right > vw || r.bottom > vh) {
        outOfBounds++;
      }
    }

    let overlaps = 0;
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        if (rectsOverlap(rects[i], rects[j], 1)) overlaps++;
      }
    }

    // Also verify 0 overlap against HUD panels
    const hudIds = ['hud-header', 'hud-modes', 'hud-dock'];
    for (const id of hudIds) {
      const el = document.getElementById(id);
      if (!el) continue;
      const hr = el.getBoundingClientRect();
      for (const r of rects) {
        if (rectsOverlap(r, { left: hr.left, top: hr.top, right: hr.right, bottom: hr.bottom }, 0)) {
          overlaps++;
        }
      }
    }

    return {
      calloutCount: rects.length,
      calloutOverlaps: overlaps,
      calloutOutOfBounds: outOfBounds,
    };
  };

  return { update, getLayoutMetrics };
}
