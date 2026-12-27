import * as T from 'three';
import type { V } from './model';
import type { Weather } from './effects';
export type View = 'hero' | 'detail' | 'explode';
const shapes: Record<string, string> = {
  thrust: '<path d="m12 2 5 9h-3l4 9-6-4-6 4 4-9H7z"/><path d="m11 10 1-2 1 2"/>',
  day: '<circle cx="12" cy="12" r="4"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3M20 4l-3 3M7 17l-3 3"/>',
  festival:
    '<path d="M12 1v5m0 9v3M2 10h5m10 0h5M4 3l4 4m8 6 4 4M20 3l-4 4M8 13l-4 4m7-6-2 10"/><circle cx="12" cy="10" r="1.5"/>',
  section:
    '<path d="m2 16 5-3 5 2 5-2 5 3-10 5zM2 19l10 5 10-5M5 13l3-2 2-4 1-4h2l1 4 2 4 3 2M9 10l3 1 3-1M8 13l4 2 4-2"/>',
  city: '<path d="M2 21h20M3 20v-8h5v8m1 0V5h7v15m1 0v-9h4v9M11 8h3m-3 3h3m-3 3h3m-3 3h3M5 14v1m0 2v1m14-5v2"/>',
  layers: '<path d="m2 7 10-5 10 5-10 5zM3 11l9 4.5 9-4.5M3 15l9 4.5 9-4.5M3 19l9 4.5 9-4.5"/>',
  ignite: '<path d="M13.8 1 4.5 13h6.3l-1.1 10 10-14h-6.8z"/>',
  mouse: '<rect x="5" y="2" width="14" height="20" rx="6"/><path d="M12 3v7M6 11h12"/>',
};
export function icons() {
  document
    .querySelectorAll<HTMLElement>('[data-icon]')
    .forEach(
      (el) =>
        (el.innerHTML =
          '<svg viewBox="0 0 24 25" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">' +
          shapes[el.dataset.icon!] +
          '</svg>')
    );
}
type Note = { tier: number; p: V; name: string; en: string; code: string; gold?: boolean };
const mainNotes: Note[] = [
  { tier: 1, p: [4.05, 1.2, 0.5], code: '+01', name: '冰封地表', en: 'FROZEN SURFACE' },
  { tier: 0, p: [-0.98, 1.35, 4.41], code: '00', name: '聚变炉芯', en: 'FUSION CHAMBER' },
  {
    tier: -1,
    p: [7.35, 1.85, 4],
    code: '−01',
    name: '地下城',
    en: 'SUBTERRANEAN CITY',
    gold: true,
  },
];
const detailNotes: Note[] = [
  { tier: 0, p: [0.4, 1.9, 3.1], code: 'R01', name: '重核聚变主炉芯', en: 'HEAVY FUSION CORE' },
  { tier: -1, p: [7.8, 2.24, 2.8], code: 'E07', name: '地表高速电梯', en: 'SURFACE ELEVATOR' },
  {
    tier: -1,
    p: [-0.8, 1.63, 5],
    code: 'L02',
    name: '地下城环线轻轨',
    en: 'ORBITAL METRO',
    gold: true,
  },
];
const cad: Note[] = [
  { tier: 1, p: [-1.65, 6.9, -0.72], code: '01', name: '重核聚变喷口', en: 'MAGNETIC NOZZLE' },
  { tier: 1, p: [-7.4, 2.4, -0.5], code: '02', name: '运石传送桥', en: 'ORE TRANSFER GANTRY' },
  { tier: 0, p: [-1.9, 1.55, 3.1], code: '03', name: '重核聚变主炉芯', en: 'FUSION CORE' },
  {
    tier: -1,
    p: [-5.9, 1.42, 5.0],
    code: '04',
    name: '地下城环线轻轨',
    en: 'RING METRO',
    gold: true,
  },
  { tier: 1, p: [1.9, 1.8, 1.25], code: '05', name: '巨型支撑斜臂', en: 'RADIAL BUTTRESS' },
  { tier: 0, p: [8.15, 1.6, 2.6], code: '06', name: '地表高速电梯井', en: 'EXPRESS LIFT SHAFT' },
  { tier: 0, p: [5.4, 1.25, 1.1], code: '07', name: '液态金属冷却管', en: 'COOLANT MANIFOLD' },
  {
    tier: -1,
    p: [3.4, 2.15, 2.3],
    code: '08',
    name: '地下城商业街',
    en: 'MARKET DISTRICT',
    gold: true,
  },
];
const levels: Record<number, string> = {
  1: '±0 M  /  SURFACE',
  0: '−1,250 M  /  CRUST',
  '-1': '−5,000 M  /  CITY',
};
const svgNS = 'http://www.w3.org/2000/svg';
function svg<K extends keyof SVGElementTagNameMap>(name: K) {
  return document.createElementNS(svgNS, name);
}
export class AnnotationLayer {
  private entries: {
    note: Note;
    box: HTMLElement;
    path: SVGPathElement;
    point: SVGCircleElement;
    ring: SVGCircleElement;
  }[] = [];
  private w = 0;
  private h = 0;
  private active: View = 'hero';
  private starts: { x: number; y: number; left: boolean }[] = [];
  private el = document.getElementById('annotations')!;
  private lines = document.getElementById('leaders')!;
  private project = new T.Vector3();
  set(view: View, w: number, h: number) {
    this.active = view;
    this.w = w;
    this.h = h;
    this.el.replaceChildren();
    this.lines.replaceChildren();
    this.entries = [];
    this.starts = [];
    const exploded = view === 'explode';
    let list = exploded ? cad : view === 'detail' ? detailNotes : mainNotes;
    const inset = parseFloat(getComputedStyle(document.querySelector('.mast')!).paddingLeft);
    list.forEach((note, i) => {
      const left = exploded && i < 4;
      const el = document.createElement('div');
      el.className = 'callout' + (exploded ? ' cad-card' : '') + (note.gold ? ' gold' : '');
      el.innerHTML =
        '<span class="tag">' +
        note.code +
        '</span><div class="cd"><em>' +
        (exploded
          ? 'UEG / ' + (note.tier === 1 ? 'SURFACE' : note.tier === 0 ? 'MID-CRUST' : 'HABITAT')
          : levels[note.tier]) +
        '</em><strong>' +
        note.name +
        '</strong><small>' +
        note.en +
        '</small></div>';
      this.el.appendChild(el);
      const bw = exploded ? Math.min(186, w * 0.215) : Math.min(150, w * 0.13);
      let x = left ? inset : w - inset - bw,
        y = 0;
      if (exploded) {
        const small = w <= 760;
        const compact = h < 350;
        const top = compact ? 73 : Math.max(small ? 115 : 145, h * 0.256);
        const room = h - top - (compact ? 31 : small ? 42 : 65);
        const spacing = Math.max(1, room / 4);
        y = top + (i % 4) * spacing;
        el.style.width = bw + 'px';
      } else {
        y = h * [0.37, 0.59, 0.773][i];
        if (w <= 760) {
          x = w - inset - Math.min(106, w * 0.23);
          y = h * [0.29, 0.7, 0.84][i];
        } else if (w > 1150) x = w - inset - 132;
      }
      if (!exploded) el.style.width = w - inset - x + 'px';
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      const point = svg('circle'),
        r = svg('circle'),
        path = svg('path');
      const tone = note.gold ? '#e0a772' : '#a0c6d4';
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', tone);
      path.setAttribute('stroke-width', '.8');
      path.setAttribute('opacity', exploded ? '.62' : '.55');
      point.setAttribute('r', '2.15');
      point.setAttribute('fill', tone);
      r.setAttribute('r', '4.5');
      r.setAttribute('fill', 'none');
      r.setAttribute('stroke', tone);
      r.setAttribute('stroke-width', '.7');
      r.setAttribute('opacity', '.69');
      this.lines.append(path, r, point);
      this.starts.push({
        x: left ? x + bw : x - 6,
        y: y + (exploded ? el.offsetHeight / 2 : 11),
        left,
      });
      this.entries.push({ note, box: el, path, point, ring: r });
    });
  }
  update(camera: T.Camera, heights: Record<number, number>) {
    this.entries.forEach(({ note, path, point, ring }, i) => {
      const p = this.project.fromArray(note.p);
      p.y += heights[note.tier];
      p.project(camera);
      const x = (p.x * 0.5 + 0.5) * this.w,
        y = (0.5 - p.y * 0.5) * this.h;
      const start = this.starts[i],
        offset = start.left ? 1 : -1;
      const elbow = start.x + offset * Math.min(58, Math.max(20, Math.abs(start.x - x) * 0.25));
      path.setAttribute(
        'd',
        'M' +
          start.x.toFixed(1) +
          ' ' +
          start.y.toFixed(1) +
          ' H' +
          elbow.toFixed(1) +
          ' L' +
          x.toFixed(1) +
          ' ' +
          y.toFixed(1)
      );
      for (const e of [point, ring]) {
        e.setAttribute('cx', x.toFixed(1));
        e.setAttribute('cy', y.toFixed(1));
      }
    });
  }
  metrics() {
    const bounds = document.getElementById('stage')!.getBoundingClientRect();
    const cards = this.entries.map((e) => e.box.getBoundingClientRect());
    const hud = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.title-block,.climate,.telemetry,.stage-meta,.orientation,#ignition-note'
      )
    )
      .filter((e) => e.offsetWidth && +getComputedStyle(e).opacity > 0.1)
      .map((e) => e.getBoundingClientRect());
    const intersects = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    let overlaps = 0,
      oob = 0;
    cards.forEach((a, i) => {
      cards.slice(i + 1).forEach((b) => {
        if (intersects(a, b)) overlaps++;
      });
      hud.forEach((b) => {
        if (intersects(a, b)) overlaps++;
      });
      if (
        a.left < bounds.left - 0.5 ||
        a.right > bounds.right + 0.5 ||
        a.top < bounds.top - 0.5 ||
        a.bottom > bounds.bottom + 0.5
      )
        oob++;
    });
    return { calloutCount: cards.length, calloutOverlaps: overlaps, calloutOutOfBounds: oob };
  }
}
export function displayState(view: View, weather: Weather, ignition: boolean) {
  document.body.dataset.view = view;
  document.body.dataset.weather = weather;
  const title = document.querySelector('h1')!;
  const heading =
    view === 'detail'
      ? 'UNDERGROUND<br>CITY'
      : view === 'explode'
        ? 'WANDERING EARTH'
        : 'WANDERING<br>EARTH';
  if (title.dataset.mode !== view) {
    title.innerHTML = heading + '<span class="title-dot">.</span>';
    title.dataset.mode = view;
    document.querySelector('.cn-title')!.textContent =
      view === 'detail' ? '地下城生活区 · 环线轻轨与聚变炉芯' : '流浪地球 · 行星发动机与地下城剖面';
  }
  document.body.classList.toggle('surging', ignition);
  document
    .querySelectorAll<HTMLElement>('[data-mode]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === view)));
  document
    .querySelectorAll<HTMLElement>('[data-climate]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.climate === weather)));
  document.getElementById('core-state')!.textContent = ignition ? 'SURGING' : 'STABLE';
  document.getElementById('thrust-num')!.textContent = ignition ? '186' : '150';
  document.getElementById('surface-temp')!.innerHTML =
    (weather === 'day' ? '−72' : '−84') + '<span>°C</span>';
  document.getElementById('ignite')!.setAttribute('aria-pressed', String(ignition));
}
export function sparkline(t: number) {
  let d = '';
  for (let k = 0; k <= 44; k++) {
    const x = k * 2,
      phase = k * 0.72 + t * 0.62;
    const y =
      21 -
      k * 0.13 -
      2.3 * Math.sin(phase) -
      2 * Math.sin(phase * 2.3) -
      5 * Math.max(0, Math.sin(phase * 0.73)) ** 12;
    d += (k ? 'L' : 'M') + x + ' ' + y.toFixed(1);
  }
  document.getElementById('graph-line')!.setAttribute('d', d);
  document.getElementById('graph-fill')!.setAttribute('d', d + 'L88 30H0Z');
}
