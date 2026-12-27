import { Weather } from './atmosphere';
export type View = 'hero' | 'detail' | 'explode';
export const weatherData: Record<Weather, {
    cn: string;
    en: string;
    icon: string;
}> = { terminator: { cn: '晨昏同步轨道', en: 'Solar terminator', icon: 'sun' }, aurora: { cn: '电离层极光磁暴', en: 'Geomagnetic storm', icon: 'aurora' }, dyson: { cn: '戴森聚能过载', en: 'Dyson overdrive', icon: 'energy' } };
const paths: Record<string, string> = {
    sun: '<path d="M3 16h18M5 20h14M6 14a6 6 0 0 1 12 0M12 2v3M3.7 6.2l2 2m14.6-2-2 2M1.8 12h2.7m15 0h2.7"/>',
    aurora: '<path d="m2 17 4-10 1.4 9L13 4l-.5 13 6-10-1.2 11 4.7-6"/>',
    energy: '<path d="m13.5 2-9 12h6l-1 8 10-13h-6z"/>',
    sound: '<path d="M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4"/>',
    eye: '<path d="M2 12s3.8-6.3 10-6.3S22 12 22 12s-3.8 6.3-10 6.3S2 12 2 12Z"/><circle cx="12" cy="12" r="2.7"/>',
    arrow: '<path d="m8 10 4 4 4-4"/>', mouse: '<rect x="6.5" y="2" width="11" height="19" rx="5.5"/><path d="M12 2v7"/>',
    ignite: '<path d="M9 16 6 18l1-4m3 3 1 3 2-4M8 13c1-4 5-8 12-10-1 7-4 12-9 14z"/><circle cx="15.5" cy="8" r="1.6"/><path d="m6 17-3 4m5-2-1 2"/>',
    overview: '<ellipse cx="12" cy="12" rx="9.6" ry="4.2" transform="rotate(-28 12 12)"/><path d="M12 2v20"/><circle cx="12" cy="12" r="2.4"/>',
    detail: '<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M8 12h8m-4-4v8"/>',
    explode: '<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
    check: '<path d="m4 12 5 5L21 5"/>'
};
const icon = (name: string, cls = '') => '<svg class="icon ' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
const parts = [
    ['dyson', '01', '戴森蜂群镜阵', 'Dyson collector arc'], ['ark', '03', '星际方舟主舰', 'Generation ark hull'], ['hub', '04', '云端中继环', 'Atmospheric transfer ring'], ['anchor', '07', '赤道海上锚城', 'Equatorial anchor city'],
    ['gantry', '02', '同步轨道龙门船坞', 'Orbital drydock gantry'], ['tether', '05', '碳纳米管天梯与轿厢', 'CNT tether & climbers'], ['cloud', '06', '平流层云层', 'Stratospheric cloud deck'], ['breakwater', '08', '防波堤与发射栈桥', 'Breakwaters & launch piers']
];
const ns = 'http://www.w3.org/2000/svg';
type XY = {
    x: number;
    y: number;
};

export class HUD {
    private el = document.querySelector<HTMLDivElement>('#interface')!;
    private svg!: SVGSVGElement;
    private cards: HTMLElement[] = [];
    private labels: HTMLElement[] = [];
    private guides: {
        path: SVGPathElement;
        end: SVGCircleElement;
    }[] = [];
    private state = { weather: 'terminator' as Weather, view: 'hero' as View, hidden: false, on: false };
    private phase = '';
    private layoutKey = '';
    private boxes: DOMRect[] = [];
    private menuOpen = false;
    constructor(actions: {
        view: (v: View) => void;
        weather: (w: Weather) => void;
        audio: () => void;
        hide: () => void;
        fire: () => void;
    }) {
        const modeButtons = (Object.entries(weatherData) as [
            Weather,
            typeof weatherData.terminator
        ][]).map(([id, w]) => '<button class="menu-option" data-mode="' + id + '" role="menuitemradio">' + icon(w.icon) + '<span>' + w.cn + '<small>' + w.en + '</small></span>' + icon('check', 'check') + '</button>').join('');
        const views = [['hero', '1', 'overview', 'Overview', '天梯纵览全景'], ['detail', '2', 'detail', 'Drydock', '同步轨道船坞特写'], ['explode', '4', 'explode', 'Exploded', '天梯轨道系统拆解']];
        this.el.innerHTML = `
    <div class="readability"></div>
    <header class="mast"><div class="brand"><svg width="34" height="35" viewBox="0 0 36 38" fill="none" aria-hidden="true"><path d="m18 2 2.5 13L33 19l-12.5 3.7L18 36l-2.6-13.3L3 19l12.4-4z" stroke="currentColor" stroke-width="1.3"/><path d="M18 3v31m-6-15h12" stroke="currentColor" stroke-width=".8"/><ellipse cx="18" cy="19" rx="17" ry="6.5" transform="rotate(-38 18 19)" stroke="currentColor" stroke-width="1.05"/></svg><b>MERIDIAN</b><i></i><span>Engineering Archive</span></div>
    <div class="tools"><div class="weather-control"><button id="atmo" class="pill atmosphere" aria-haspopup="menu" aria-expanded="false"></button><div class="mode-menu" role="menu" aria-label="Atmosphere" hidden>${modeButtons}</div></div><button id="audio" class="pill" aria-label="Toggle sound · 天梯原声 [M]">${icon('sound')}<span>天梯原声</span><kbd>M</kbd></button><button id="hide" class="pill" aria-label="Hide interface · 隐界 [H]">${icon('eye')}<span>隐界</span><kbd>H</kbd></button></div></header>
    <section class="title-block" aria-label="ORBITAL ELEVATOR & DYSON DRYDOCK // 36,000 KM"><p class="kicker"><i></i><span id="classification">GEOSYNCHRONOUS SYSTEM</span></p>
      <h1><span id="title-one">Orbital</span><em id="title-two">Elevator</em></h1><div id="deck-title">&amp; Dyson Drydock</div>
      <p class="chinese-title">戴森环 · 赤道太空电梯<br>与同步轨道星舰干船坞</p>
      <p class="weather-badge"><i></i><span id="weather-en"></span></p>
    </section>
    <section class="telemetry"><div class="tele-head"><span>ASSEMBLY TELEMETRY</span><svg viewBox="0 0 74 15" aria-hidden="true"><path d="M0 9h11l2-2 3 3 4-7 3 9 3-5 3 2h8l2-2 3 3 4-8 4 11 3-6 3 2h18" fill="none" stroke="currentColor" stroke-width="1.1"/></svg></div>
      <div class="values"><div><strong>1.8<small> km</small></strong><span>ARK LENGTH</span></div><i></i><div><strong>06</strong><span>FUSION DRIVES</span></div></div>
      <div id="mission"><i></i><span>星际方舟总装中</span></div><div class="ascent-route">赤道锚城 <i>→</i> 平流层中继 <i>→</i> 同步轨道船坞</div>
    </section>
    <div class="anatomy-title"><span>SYSTEM ANATOMY</span><i></i> 天梯轨道系统拆解</div>
    <svg id="leaders" aria-hidden="true"></svg>
    <div class="alt-scale" aria-hidden="true"><span>ALTITUDE &nbsp;/&nbsp; KM</span><div></div></div>
    <div class="alt-labels">${[['36,000', '同步轨道船坞', 'GEO'], ['32', '平流层中继', 'STRAT.'], ['0', '赤道锚城', 'MSL']].map(([n, c, code]) => '<div class="alt-label"><small>' + code + '</small><b>' + n + ' <em>KM</em></b><span>' + c + '</span></div>').join('')}</div>
    <div class="cards">${parts.map(([id, n, cn, en], i) => '<article class="cad-card ' + (i < 4 ? 'left' : 'right') + '" data-part="' + id + '" style="--row:' + (i % 4) + '"><span class="part-index">' + n + '</span><div><strong>' + cn + '</strong><small>' + en + '</small></div></article>').join('')}</div>
    <footer class="dock"><nav aria-label="Camera views">${views.map(([id, k, ic, en, cn]) => '<button class="view-btn" data-view="' + id + '">' + icon(ic) + '<span><b>' + en + '</b><small>' + cn + '</small></span><kbd>' + k + '</kbd></button>').join('')}</nav><div class="orbit-help">${icon('mouse')}<span>Drag to orbit<em>Scroll to zoom</em></span></div><button class="launch" id="ignite">${icon('ignite')}<span><b>Ignite Ark</b><small>星舰点火出坞</small></span><kbd>SPACE</kbd></button></footer>
    <button id="restore" aria-label="Restore interface [H]">${icon('eye')}</button>`;
        const one = <E extends HTMLElement = HTMLElement>(selector: string) => this.el.querySelector<E>(selector)!;
        this.svg = this.el.querySelector('#leaders')!;
        this.cards = Array.from(this.el.querySelectorAll('.cad-card'));
        this.labels = Array.from(this.el.querySelectorAll('.alt-label'));
        for (let i = 0; i < 8; i++) {
            const path = document.createElementNS(ns, 'path'), end = document.createElementNS(ns, 'circle');
            end.setAttribute('r', '2.15');
            this.svg.append(path, end);
            this.guides.push({ path, end });
        }
        one('#atmo').onclick = () => this.menu(!this.menuOpen);
        this.el.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.onclick = () => { actions.weather(b.dataset.mode as Weather); this.menu(false); });
        this.el.querySelectorAll<HTMLButtonElement>('button[data-view]').forEach(b => b.onclick = () => actions.view(b.dataset.view as View));
        one('#audio').onclick = actions.audio;
        one('#hide').onclick = actions.hide;
        one('#restore').onclick = actions.hide;
        one('#ignite').onclick = actions.fire;
        document.addEventListener('pointerdown', e => { if (this.menuOpen && !(e.target as HTMLElement).closest('.weather-control'))
            this.menu(false); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape')
            this.menu(false); });
    }
    private menu(open: boolean) { this.menuOpen = open; this.el.querySelector<HTMLElement>('.mode-menu')!.hidden = !open; this.el.querySelector('#atmo')!.setAttribute('aria-expanded', String(open)); }
    set(view: View, weather: Weather, hidden: boolean, on: boolean) {
        const w = weatherData[weather];
        this.state = { view, weather, hidden, on };
        this.el.dataset.view = view;
        this.el.dataset.weather = weather;
        this.el.classList.toggle('is-hidden', hidden);
        this.el.querySelector('#atmo')!.innerHTML = icon(w.icon) + '<span>' + w.cn + '</span><kbd>3</kbd>' + icon('arrow', 'arrow');
        this.el.querySelector('#weather-en')!.textContent = w.en;
        this.el.querySelector('#audio')!.setAttribute('aria-pressed', String(on));
        this.el.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.mode === weather)));
        this.el.querySelectorAll<HTMLButtonElement>('button[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
        const detail = view === 'detail';
        this.el.querySelector('#classification')!.textContent = detail ? 'GENERATION ARK  /  1.8 KM' : 'GEOSYNCHRONOUS  /  36,000 KM';
        this.el.querySelector('#title-one')!.textContent = 'Orbital';
        this.el.querySelector('#title-two')!.textContent = detail ? 'Drydock' : 'Elevator';
        this.el.querySelector('#deck-title')!.textContent = detail ? 'Generation Ark' : '& Dyson Drydock';
        if (hidden)
            this.menu(false);
        this.layoutKey = '';
    }
    signal(seq: number) {
        const phase = seq < 0 ? '' : seq < 1.18 ? 'Releasing clamps' : seq < 2.31 ? 'Energizing tether' : seq < 5.95 ? 'Fusion ignition' : 'Recovering ark';
        if (phase === this.phase)
            return;
        this.phase = phase;
        const button = this.el.querySelector<HTMLButtonElement>('#ignite')!;
        button.classList.toggle('firing', !!phase);
        button.querySelector('b')!.textContent = phase || 'Ignite Ark';
        this.el.querySelector('#mission span')!.textContent = !phase ? '星际方舟总装中' : seq < 1.18 ? '船坞锁止夹已释放' : seq < 2.31 ? '天梯主干脉冲上行' : seq < 5.95 ? '六联聚变引擎点火' : '星际方舟归位中';
    }
    layout(anchors: Record<string, XY>, hero: XY[], width: number, height: number) {
        const { view, hidden } = this.state, cards = view === 'explode', useHero = view === 'hero' && width > 900;
        if (hidden || (!cards && !useHero)) {
            this.svg.style.display = 'none';
            return;
        }
        this.svg.style.display = 'block';
        this.svg.classList.toggle('engineering', cards);
        const key = [width, height, view].join('/');
        if (key !== this.layoutKey) {
            this.layoutKey = key;
            this.boxes = this.cards.map(c => c.getBoundingClientRect());
        }
        this.guides.forEach(({ path, end }, i) => {
            const show = cards || i < 3;
            path.style.display = end.style.display = show ? '' : 'none';
            if (!show)
                return;
            const target = cards ? anchors[parts[i][0]] : hero[i];
            let startX: number, startY: number, pathData: string;
            if (cards) {
                const rect = this.boxes[i], left = i < 4;
                startX = left ? rect.right : rect.left;
                startY = rect.top + rect.height * .5;
                const elbow = startX + (left ? 1 : -1) * Math.min(52, width * .035), near = target.x + (left ? -1 : 1) * 16;
                pathData = 'M' + startX + ' ' + startY + ' H' + elbow + ' L' + near + ' ' + target.y + ' H' + target.x;
            }
            else {
                const label = this.labels[i];
                const y = Math.min(height * .824, Math.max(height * .206, target.y));
                label.style.top = y + 'px';
                startX = width - (width > 1150 ? 80 : 60);
                startY = y;
                const endX = Math.max(target.x + 13, startX - Math.min(121, width * .095));
                pathData = 'M' + (startX - 4) + ' ' + startY + ' H' + endX;
                end.setAttribute('cx', String(endX));
                end.setAttribute('cy', String(startY));
            }
            path.setAttribute('d', pathData);
            if (cards) {
                end.setAttribute('cx', String(target.x));
                end.setAttribute('cy', String(target.y));
            }
        });
    }
    counts() {
        if (this.state.hidden || this.state.view !== 'explode')
            return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 };
        const boxes = this.cards.map(c => c.getBoundingClientRect()), hud = ['.mast', '.dock', '.anatomy-title', ...(this.menuOpen ? ['.mode-menu'] : [])].map(s => this.el.querySelector(s)!.getBoundingClientRect());
        const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        let n = 0, o = 0;
        boxes.forEach((b, i) => { if (b.left < 0 || b.right > innerWidth + .1 || b.top < 0 || b.bottom > innerHeight + .1)
            o++; n += boxes.slice(0, i).filter(a => overlaps(b, a)).length + hud.filter(a => overlaps(b, a)).length; });
        return { calloutCount: boxes.length, calloutOverlaps: n, calloutOutOfBounds: o };
    }
}
