const paths: Record<string, string> = {
  sound: '<path d="M3 14v-4h4l4-4v12l-4-4zM15 9q3 3 0 6m3-9q5 6 0 12"/>',
  expand: '<path d="M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  moon: '<path d="M19.8 14.3A8.8 8.8 0 0 1 9.5 3.7a8.6 8.6 0 1 0 10.3 10.6zM17.5 3v4m-2-2h4"/>',
  snow: '<path d="M12 2v20M3.5 7l17 10M3.5 17l17-10M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-.5-1-4m13 8.5-4 .5 1 4M7 18.5l1-4-4-.5m16-4-4-.5 1-4"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7zm0 10L3 7m9 5 9-5m-9 5v10M8 4.3l9 5.1"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8zm-9 9 9 4.5 9-4.5M3 16l9 4.5 9-4.5"/>',
  detail: '<path d="M9 3H4v5m11-5h5v5M4 16v5h5m11-5v5h-5"/><circle cx="12" cy="11.5" r="3.5"/>',
  spark:
    '<path d="m10 3 1.8 5.2L17 10l-5.2 1.8L10 17l-1.8-5.2L3 10l5.2-1.8zM18 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>',
  arrow: '<path d="M2 12h19m-6-6 6 6-6 6"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z"/><circle cx="12" cy="10" r="2"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 3v5"/>',
}
export function icons() {
  document
    .querySelectorAll<HTMLElement>('[data-icon]')
    .forEach(
      (e) =>
        (e.innerHTML =
          '<svg aria-hidden="true" viewBox="0 0 24 24">' + paths[e.dataset.icon!] + '</svg>'),
    )
}
const vault = [
  [
    'TIMBER PAVILION',
    '九层楼木构',
    '九重飞檐依崖叠起，木构楼阁护持北大像。今日九层形制于民国时期重修而成。',
  ],
  [
    'MAITREYA BUDDHA',
    '弥勒北大像',
    '始塑于初唐，高 35.5 米。大佛倚坐于窟内，垂足安放，右手举于身前。',
  ],
  [
    'DESERT OASIS',
    '绿洲与胡杨',
    '胡杨与水面点缀沙地。此处借月牙泉作绿洲意象，展现河西走廊的荒漠生境。',
  ],
]
const inkStart =
  '<svg viewBox="0 0 80 76" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'
function etching(i: number) {
  if (i === 0) {
    let a = '<path d="M7 70h65M12 73h56M40 3v7m-2-4h4" stroke-width="1.25"/>'
    for (let k = 0; k < 9; k++) {
      const y = 11 + k * 6.1,
        w = 5.8 + k * 2.35
      a +=
        '<path d="M' +
        (40 - w) +
        ' ' +
        (y + 3) +
        ' Q' +
        (41 - w) +
        ' ' +
        (y + 7) +
        ' 40 ' +
        y +
        ' Q' +
        (39 + w) +
        ' ' +
        (y + 7) +
        ' ' +
        (40 + w) +
        ' ' +
        (y + 3) +
        ' Q40 ' +
        (y + 12) +
        ' ' +
        (40 - w) +
        ' ' +
        (y + 3) +
        'zM' +
        (42 - w) +
        ' ' +
        (y + 6) +
        'v3m' +
        (2 * w - 4) +
        '-3v3" stroke-width=".95"/>'
    }
    return inkStart + a + '<path d="M22 66v4m5-5v5m9-4v4m9-4v4m9-5v5m5-5v5"/></svg>'
  }
  if (i === 1)
    return (
      inkStart +
      '<path d="M18 59q-7-31 5-43T55 9q17 14 10 48M22 52q-5-21 2-34t29-4q13 15 6 36" opacity=".6"/><path d="M34 24q-3-16 7-17t9 18q-1 12-9 13t-7-14zm0-6q8-8 15 0m-14 7 4 1m4 0 4-1m-8 7 5 .1M32 34q-11 3-13 21l5 8 12-6m12-23q14 5 14 22l-7 7-8-6M29 40q10 14 20 2m-25 7q9 11 27 4M26 58l-4 11m31-10 4 10M15 70h52m-54 3h56"/></svg>'
    )
  return (
    inkStart +
    '<path d="M6 61q22-11 44-3T75 54M5 66q14-9 32-6t27-1M16 58q9-12 8-22l-1-13m-1 17-9-13m11 9 9-15m-8 11 4-15m-6 7-6-8m-4 10-5-5m4 4 2-8m16 6 5-8M50 56q5-9 5-25m-1 9-7-11m8 7 8-13m-8 7 2-13m5 9 5-5M8 47q10-4 18 0t18-1" /><g stroke-dasharray="1 3" stroke-width="3"><path d="M8 21q2-9 10-7t9-5q13 5 12 12M45 27q0-12 8-13t12 3l5 8"/></g></svg>'
  )
}
export function setNote(i: number) {
  const n = vault[i]
  document.querySelector('#note-index')!.textContent = '0' + (i + 1) + ' / 03'
  document.querySelector('#note-type')!.textContent = n[0]
  document.querySelector('#note-title')!.textContent = n[1]
  document.querySelector('#note-desc')!.textContent = n[2]
  document.querySelector('#drawing')!.innerHTML = etching(i)
  document
    .querySelectorAll('#note-dots button')
    .forEach((b, k) => b.setAttribute('aria-current', String(k === i)))
}
export function notes() {
  let i = 0
  const choose = (j: number) => {
    i = j
    setNote(j)
  }
  for (let k = 0; k < 3; k++) {
    const b = document.createElement('button')
    b.ariaLabel = vault[k][1]
    b.onclick = () => choose(k)
    document.querySelector('#note-dots')!.append(b)
  }
  document.querySelector<HTMLElement>('#next-note')!.onclick = () => choose((i + 1) % 3)
  choose(0)
  return choose
}
