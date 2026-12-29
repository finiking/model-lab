import './ui.css'
const glyph = (path: string, cls = '') =>
  '<svg aria-hidden="true" class="' +
  cls +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">' +
  path +
  '</svg>'
const icons = [
  glyph(
    '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  ),
  glyph('<path d="M2 16h20M5 20h14M7 16a5 5 0 0 1 10 0M12 3v4m-8 1 2 2m14-2-2 2"/>'),
  glyph('<path d="M20.5 14.6A9 9 0 0 1 9.4 3.5a9 9 0 1 0 11.1 11.1Z"/><path d="M17 3v5m-2.5-2.5h5"/>'),
]
const muted = glyph('<path d="M2 9h4l5-4v14l-5-4H2zM16 10l5 5m0-5-5 5"/>')
const sounding = glyph('<path d="M2 9h4l5-4v14l-5-4H2zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>')
const cloud = glyph(
  '<path d="M3 16h12a5 5 0 1 0-5-5 2.5 2.5 0 1 0 5 0m-6 0a3 3 0 1 0-3 5M8 19h11a3 3 0 0 0 2.4-4.9"/>',
)
export function hud(
  pick: (i: number) => void,
  setMood: (i: number) => void,
  play: () => void,
  sound: () => void,
) {
  let layer = document.createElement('div')
  layer.id = 'hud'
  layer.innerHTML = `<header><div class="title"><h1>醉翁亭<span>·</span>琅琊落龙</h1><b>皖</b></div>
 <div class="subtitle"><i></i>MOUNT LANGYA &nbsp; / &nbsp; CHUZHOU</div></header>
 <aside><div class="glass moods" role="group" aria-label="山中时景">${['琅琊秋雾落龙', '暮霞醉枫晚照', '月下仙雾龙吟'].map((x, i) => '<button data-mood="' + i + '" aria-label="' + x + '" title="' + x + '  (M)">' + icons[i] + '<span>' + x + '</span></button>').join('')}</div>
 <button class="glass sound" aria-label="开启山水声景" title="开启山水声景">${muted}</button></aside>
 <footer><nav class="glass" aria-label="镜头">${['醉翁亭落龙全景', '酿泉石桥仰望', '亭檐神龙近景', '环滁群山俯瞰'].map((x, i) => '<button data-view="' + (i + 1) + '" aria-label="' + x + '"><kbd>' + (i + 1) + '</kbd><span>' + x + '</span></button>').join('')}</nav>
 <button class="action">${cloud}<span>神龙破雾落亭</span><kbd>SPACE</kbd><i></i></button></footer>`
  document.body.append(layer)
  const select = (q: string) => layer.querySelector<HTMLElement>(q)!
  const moods = layer.querySelectorAll<HTMLButtonElement>('[data-mood]'),
    views = layer.querySelectorAll<HTMLButtonElement>('[data-view]')
  let n = 0
  moods.forEach((b, i) => (b.onclick = () => setMood(i)))
  views.forEach((b, i) => (b.onclick = () => pick(i + 1)))
  const button = select('.action'),
    bar = select('.action i')
  button.onclick = play
  let speaker = select('.sound')
  function speakerUI(on: boolean) {
    speaker.innerHTML = on ? sounding : muted
    speaker.title = on ? '关闭山水声景' : '开启山水声景'
    speaker.setAttribute('aria-label', speaker.title)
    speaker.classList.toggle('on', on)
  }
  speaker.onclick = sound
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return
    if (e.code === 'Space') {
      e.preventDefault()
      play()
    }
    if (e.code === 'KeyM') setMood((n + 1) % 3)
    if (/^[1-4]$/.test(e.key)) pick(+e.key)
  })
  let last = -1
  return {
    speakerUI,
    paint: (v: number, m: number, active: boolean, f: number) => {
      if (v * 3 + m !== last) {
        moods.forEach((b, i) => b.setAttribute('aria-pressed', String(i === m)))
        views.forEach((b, i) => b.setAttribute('aria-pressed', String(i === v - 1)))
        n = m
        last = v * 3 + m
      }
      bar.style.transform = 'scaleX(' + (active ? f : 0) + ')'
      button.classList.toggle('playing', active)
    },
  }
}
