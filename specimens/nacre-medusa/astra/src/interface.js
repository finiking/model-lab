import GUI from 'three/addons/libs/lil-gui.module.min.js';
const icons = {
  sliders:
    '<path d="M3 7h6m4 0h8M3 17h10m4 0h4"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  home: '<path d="M3.5 10a8.5 8.5 0 1 1 1.7 7.8M3.5 4v6h6"/>',
  play: '<path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="2.8"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
};
const icon = (key) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" aria-hidden="true">${icons[key]}</svg>`;
const emblem = `<svg width="33" height="33" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M4 22C4 12 12 7 20 7s16 5 16 15c-4 2-6-2-10 0s-5-2-9 0-8-1-13 0Z"/><path d="M9 21C11 13 14 9 20 7c5 4 7 8 10 14M14 21c1-7 3-10 6-14 2 4 3 8 4 14M10 23c0 5 5 4 2 10m5-11c-2 6 5 6 3 13m4-13c-1 6 4 7 3 11m3-11c-1 4 3 5 2 8"/></svg>`;
const layers = [
  ['伞体母体', 'Bell'],
  ['伞缘褶边', 'Margin'],
  ['管口与内腔', 'Anatomy'],
  ['口腕与触手', 'Appendages'],
  ['细丝与微珠', 'Filaments'],
  ['胶质材质', 'Material'],
  ['脉动动画', 'Motion'],
];
export function makeUI(state, actions) {
  const root = document.querySelector('#interface');
  root.innerHTML = `<header><div class="brand">${emblem}<span>浮游形态志</span><i></i><small>PELAGIC ATLAS</small></div><div class="actions"><button class="home icon" title="复位视角" aria-label="复位视角">${icon('home')}</button><button class="settings" aria-expanded="false">${icon('sliders')}<span>参数</span></button></div></header>
 <aside class="plate"><div class="specimen-id"><b></b> SPECIMEN <span>／</span> <span id="seedTag"></span></div><h1>绮缘水母</h1><div class="latin">Plicate medusa</div><div class="layers"><div class="section-heading">形态分层 <em>Morphology</em></div><nav aria-label="逐层查看形态">${layers.map(([cn, en], i) => `<button class="layer" data-layer="${i}" aria-label="${i + 1}. ${cn}"><span class="num">0${i + 1}</span><strong>${cn}</strong><i>${en}</i><b></b></button>`).join('')}</nav></div></aside>
 <label class="mobile-layer">形态分层<select aria-label="形态分层">${layers.map(([cn], i) => `<option value="${i}">0${i + 1}　${cn}</option>`).join('')}</select>${icon('chevron')}</label>
 <div class="panel" hidden><div class="panel-title">观察参数<button class="icon close" title="关闭参数" aria-label="关闭参数">${icon('close')}</button></div><div id="gui"></div><p class="stats"></p></div>
 <footer><div class="playback"><button class="toggle" aria-label="暂停动画"></button><div class="pulse-info"><div class="footer-head">脉动周期 <span>3.9 s</span></div><div class="scrub"><input type="range" aria-label="脉动相位" min="0" max="1000" value="0"></div></div></div><div class="legend"><span><i style="--ink:#e6d7c7"></i>伞体</span><span><i style="--ink:#d5785f"></i>内腔</span><span><i style="--ink:#9361a3"></i>末梢</span></div><div class="help">拖动旋转 <b>·</b> 滚轮缩放</div></footer>`;
  const $ = (s) => root.querySelector(s),
    buttons = [...root.querySelectorAll('[data-layer]')],
    panel = $('.panel'),
    setting = $('.settings'),
    mobile = $('select'),
    play = $('.toggle'),
    scrub = $('.scrub input');
  function open(on) {
    panel.hidden = !on;
    setting.setAttribute('aria-expanded', String(on));
    if (!on) setting.focus({ preventScroll: true });
  }
  function sync() {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === state.stage)));
    mobile.value = String(state.stage);
    $('#seedTag').textContent = String(state.seed).padStart(6, '0');
    play.innerHTML = icon(state.playing && state.stage === 6 ? 'pause' : 'play');
    play.setAttribute('aria-label', state.playing && state.stage === 6 ? '暂停动画' : '播放动画');
    play.title = play.getAttribute('aria-label');
  }
  function stage(i) {
    actions.stage(i);
    sync();
  }
  buttons.forEach((b, i) => (b.onclick = () => stage(i)));
  mobile.onchange = () => stage(Number(mobile.value));
  $('.home').onclick = actions.home;
  setting.onclick = () => open(panel.hidden);
  $('.close').onclick = () => open(false);
  play.onclick = () => {
    if (state.stage !== 6) {
      stage(6);
      state.playing = true;
    } else state.playing = !state.playing;
    sync();
  };
  scrub.oninput = () => {
    stage(6);
    state.playing = false;
    state.time = (Number(scrub.value) * 3.9) / 1000;
    sync();
  };
  const gui = new GUI({ container: $('#gui'), title: '参数' });
  const params = {
    seed: state.seed,
    filaments: state.filaments,
    tentacles: state.tentacles,
    speed: state.speed,
    orbit: state.orbit,
    ao: state.ao,
    dof: state.dof,
  };
  gui
    .add(params, 'seed', 0, 999999, 1)
    .name('形态种子')
    .onFinishChange((v) => {
      state.seed = v;
      actions.rebuild();
      sync();
    });
  gui
    .add(params, 'tentacles', 16, 32, 1)
    .name('触手数')
    .onFinishChange((v) => {
      state.tentacles = v;
      actions.rebuild();
    });
  gui
    .add(params, 'filaments', 10000, 30000, 100)
    .name('细丝数')
    .onFinishChange((v) => {
      state.filaments = v;
      actions.rebuild();
    });
  gui
    .add(params, 'speed', 0.2, 2, 0.05)
    .name('脉动速度')
    .onChange((v) => {
      state.speed = v;
    });
  gui
    .add(params, 'orbit')
    .name('环绕推近')
    .onChange((v) => {
      state.orbit = v;
    });
  gui
    .add(params, 'ao')
    .name('环境光遮蔽')
    .onChange((v) => {
      state.ao = v;
    });
  gui
    .add(params, 'dof')
    .name('景深')
    .onChange((v) => {
      state.dof = v;
    });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) open(false);
  });
  let tick = -1;
  sync();
  return {
    sync,
    update(fps, count, solver) {
      const n = Math.floor(((state.time % 3.9) / 3.9) * 1000);
      if (n !== tick) {
        scrub.value = n;
        scrub.style.setProperty('--phase', n / 10 + '%');
        tick = n;
      }
      if (!panel.hidden)
        $('.stats').textContent = `${solver}　·　${fps} fps　·　${count.toLocaleString()} 实例`;
    },
  };
}
