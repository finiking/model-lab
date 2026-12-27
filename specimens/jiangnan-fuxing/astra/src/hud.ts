import { T } from './model'
export type View = 'hero' | 'detail' | 'explode'
export type Weather = 'rain' | 'spring' | 'snow'
export const $ = <E extends Element = HTMLElement>(s: string) => document.querySelector<E>(s)!
const icons: Record<string, string> = {
  rain: '<path d="M6 14a4 4 0 0 1-.4-8 5.1 5.1 0 0 1 9.5-1.4A4.6 4.6 0 1 1 18 14H6Z"/><path d="m7 17-1 2m6-2-1 2m6-2-1 2"/>',
  spring:
    '<circle cx="12" cy="12" r="4"/><path d="M12 1.5v3m0 15v3M1.5 12h3m15 0h3M4.5 4.5l2 2m11 11 2 2m0-15-2 2m-11 11-2 2"/>',
  snow: '<path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M4.5 10.5l4-.5-1-4m9 12-1-4 4-.5M4.5 13.5l4 .5-1 4m9-12-1 4 4 .5"/>',
  sound: '<path d="M3 10h4l5-4v12l-5-4H3zM15 9a5 5 0 0 1 0 6m2-8a8 8 0 0 1 0 10"/>',
  mute: '<path d="M3 10h4l5-4v12l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  hero: '<path d="m1.5 15 10.5 5 10.5-5L12 10zM2 17.8 12 22l10-4.2M4.7 14.2l.1-5.3 4.4 2v5.2m-5.5-8 3.6-2 4.2 2-2.3 2.8m1.6 4.4v-3.5l4-2.1 4.3 2-.1 4.3M3 5.5l4-2 14 6.1-3.3 1.6z"/>',
  detail:
    '<path d="M2 15.5c3.4-1.6 5.4-6 10-6s7.4 4.7 10 5.6v2H18a6.2 6.2 0 0 0-12 0H2zM3 13v-2.7m4.3-1V6.9M12 8V5.6m4.6 4.1V7.2m4.4 6v-2.8M2 10c3.7-1.8 6.1-5 10-5s6.7 3.5 10 4.8M2 20c2-1 3.2 1 5.2 0s3.3 1 5.3 0 3.4 1 5.5 0 2.8.4 4 .1"/>',
  explode:
    '<path d="m2 6 10-4.3L22 6 12 10.3zM2 12l10 4.3L22 12l-4-1.7M6 10.3 2 12m0 6 10 4.3L22 18l-4-1.7M6 16.3 2 18"/>',
  convergence: '<path d="M2 4h4.2c3.4 0 4.5 8 7.6 8H22M2 20h4.2c3.4 0 4.5-8 7.6-8M2 12h20m-4-4 4 4-4 4"/>',
  orbit:
    '<ellipse cx="12" cy="13" rx="9" ry="4.5" transform="rotate(-25 12 13)"/><path d="m14 5 3.4-.2-.5 3.4"/><circle cx="12" cy="12" r="1.7"/>',
}
const icon = (k: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  icons[k] +
  '</svg>'
export const weathers: Weather[] = ['rain', 'spring', 'snow']
export function hud(
  changeView: (v: View) => void,
  weather: (w: Weather) => void,
  tier: (i: number) => void,
  sound: () => void,
  converge: () => void,
) {
  const climates = ['江南烟雨', '春水晴昼', '姑苏瑞雪']
  weathers.forEach((id, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.weather = id
    b.innerHTML = icon(id) + climates[i]
    b.onclick = () => weather(id)
    $('#weather-options').append(b)
  })
  const views: View[] = ['hero', 'detail', 'explode']
  views.forEach((id, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.view = id
    b.innerHTML =
      icon(id) +
      '<span><b>' +
      ['姑苏全景', '雨巷拱桥特写', '三层剖面拆解'][i] +
      '</b><small>' +
      ['PANORAMA', 'CANAL DETAIL', 'EXPLODED VIEW'][i] +
      '</small></span><kbd>' +
      ['1', '2', '4'][i] +
      '</kbd>'
    b.onclick = () => changeView(id)
    $('#views').append(b)
  })
  ;[
    ['+13', '复兴号', '350 km/h'],
    ['0', '平江水巷', 'CANAL TOWN'],
    ['−10', '穿湖地铁', 'CROSS-LAKE METRO'],
  ].forEach(([alt, zh, en], i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.innerHTML =
      '<span class="elev">' +
      alt +
      '<small>m</small></span><span class="ename">' +
      zh +
      '<em>' +
      en +
      '</em></span>'
    b.title = '查看' + zh
    b.onclick = () => tier(i)
    $('#levels').append(b)
  })
  $('#orbit-icon').innerHTML = icon('orbit')
  $('#converge').innerHTML =
    icon('convergence') + '<span><b>古今三层交汇</b><small>CONVERGENCE</small></span><kbd>SPACE</kbd>'
  $('#converge').onclick = converge
  $('#sound').onclick = sound
  setSound(false)
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.code === 'Space') {
      e.preventDefault()
      converge()
    } else if (e.key === '1') changeView('hero')
    else if (e.key === '2') changeView('detail')
    else if (e.key === '4') changeView('explode')
    else if (e.key === '3')
      weather(weathers[(weathers.indexOf($('#exhibit').dataset.weather as Weather) + 1) % 3])
    else if (e.key.toLowerCase() === 'm') sound()
  })
}
export function setSound(on: boolean) {
  $('#sound').setAttribute('aria-pressed', String(on))
  $('#sound').innerHTML = icon(on ? 'sound' : 'mute') + '江南原声 <kbd>M</kbd>'
}
export function selected(view: View, w: Weather, c: boolean) {
  const ex = $('#exhibit')
  ex.dataset.view = view
  ex.dataset.weather = w
  document
    .querySelectorAll<HTMLButtonElement>('#views button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)))
  document
    .querySelectorAll<HTMLButtonElement>('#weather-options button')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.weather === w)))
  $('#converge').classList.toggle('active', c)
  $('#converge').setAttribute('aria-pressed', String(c))
}
const names = [
  ['复兴号动车组', 'CR400AF EMU'],
  ['预制箱梁高架桥', 'CONCRETE VIADUCT'],
  ['白墙黛瓦马头墙', 'STEPPED GABLE'],
  ['穿湖地铁站台', 'METRO PLATFORM'],
  ['接触网与受电弓', 'PANTOGRAPH'],
  ['青石单孔拱桥', 'STONE ARCH'],
  ['传统松木桩基础', 'TIMBER PILING'],
  ['盾构隧道管片', 'SHIELD SEGMENT'],
]
const cards = names.map(([n, en], i) => {
  const d = document.createElement('div')
  d.className = 'callout'
  d.innerHTML =
    '<strong>' +
    String(i + 1).padStart(2, '0') +
    '</strong><div><b>' +
    n +
    '</b><small>' +
    en +
    '</small></div>'
  $('#cad').append(d)
  return d
})
export function callouts(cam: T.Camera, targets: T.Vector3[]) {
  const w = innerWidth,
    h = innerHeight,
    top =
      Math.max($('.identity').getBoundingClientRect().bottom, $('.climate').getBoundingClientRect().bottom) +
      14,
    bottom = $('.scene-notes').getBoundingClientRect().top - 16
  let html = ''
  cards.forEach((d, i) => {
    const r = i > 3,
      j = i % 4,
      width = d.offsetWidth,
      height = d.offsetHeight,
      x = r ? w - w * 0.0285 - width : w * 0.0285,
      y = top + ((bottom - top - height) * j) / 3
    d.style.left = x + 'px'
    d.style.top = y + 'px'
    const v = targets[i].clone().project(cam),
      xx = (v.x * 0.5 + 0.5) * w,
      yy = (0.5 - v.y * 0.5) * h,
      edge = r ? x : x + width,
      cy = y + height / 2,
      elbow = edge + (r ? -1 : 1) * (12 + j * 4)
    html +=
      '<path d="M' +
      edge +
      ' ' +
      cy +
      ' H' +
      elbow +
      ' L' +
      xx +
      ' ' +
      yy +
      '"/><circle cx="' +
      xx +
      '" cy="' +
      yy +
      '" r="2.7"/>'
  })
  $('#leads').innerHTML = '<g fill="none" stroke="#a18c62" stroke-width=".85">' + html + '</g>'
}
export function cardMetrics() {
  if ($('#exhibit').dataset.view !== 'explode')
    return { calloutCount: 0, calloutOverlaps: 0, calloutOutOfBounds: 0 }
  const boxes = cards.map((d) => d.getBoundingClientRect()),
    hud = ['.identity', '.climate', '.mast', '.dock', '.scene-notes'].map((s) =>
      $(s).getBoundingClientRect(),
    ),
    over = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  return {
    calloutCount: boxes.length,
    calloutOverlaps: boxes.reduce(
      (n, a, i) => n + [...boxes.slice(i + 1), ...hud].filter((b) => over(a, b)).length,
      0,
    ),
    calloutOutOfBounds: boxes.filter(
      (a) => a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight,
    ).length,
  }
}
