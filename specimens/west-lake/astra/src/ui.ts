export type View = 'hero' | 'detail' | 'explode'
const stroke = (inside: string) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true">' + inside + '</svg>'
export const climates = [
  [
    'rain',
    '西湖烟雨',
    stroke(
      '<path d="M6 14.2a3.8 3.8 0 0 1-.4-7.5 5.5 5.5 0 0 1 10.3-1.1 4.4 4.4 0 1 1 1.4 8.6H6Z"/><path d="m8 17-1.5 3m6-3-1.5 3m6-3-1.5 3"/>',
    ),
  ],
  [
    'morning',
    '清明晴光',
    stroke(
      '<circle cx="12" cy="12" r="4.4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.6 1.6m10.8 10.8L19 19M5 19l1.6-1.6M17.4 6.6 19 5"/>',
    ),
  ],
  [
    'snow',
    '断桥残雪',
    stroke(
      '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4.5l3 2 3-2m-6 15 3-2 3 2M4.2 10l.5-3 3-1m8.6 12 3-1 .5-3M4.2 14l.5 3 3 1m8.6-12 3 1 .5 3"/>',
    ),
  ],
]
const arch =
  '<path d="M2 30c8-2 13-12 23-13 9-1 15 9 24 11M2 26c8-2 14-11 23-12 9-1 16 9 24 10M5 28l9-7 9-3 9 1 13 7M6 30l9-6 7-3 10 .5 13 7M5 27v5m40-6v5M9 23v-4m6 0v-4m6 2v-4m6 3v-4m6 6v-4m6 7v-4m6 7v-4M5 21q19-16 40 0"/>'
const detail =
  '<path d="M2 15q20-17 47-4M3 18q20-17 46-5M5 21l12-10 12-3 16 3M9 30q14 5 30-2l-4 5q-14 5-23 1zM16 29v-5q5-5 12-1l2 6m-10-6v6m5-6v6m4-7 10-9m-14 8 11-7M3 37q5 1 10 0m15 0q8-2 15-2"/>'
const exploded =
  '<path d="m4 12 28-8 15 5-29 9zM7 10l14 5m-9-7 14 5m-8-7 14 5m-8-7 14 5M4 24l10-7 12-2 19 4-13 3-13-2-11 6zM5 31l11-8 13-1 16 3-13 3-13-2-11 7zM9 16v4m31-7v3M8 27v2m33-7v2"/>'
export const viewInfo: [View, string, string, string, string, string][] = [
  ['hero', '虹桥全景', 'DIORAMA', '1', arch, '单跨虹桥 · 水陆合景'],
  [
    'detail',
    '编木拱与过桥特写',
    'UNDER THE ARCH',
    '2',
    detail,
    '舟行拱下 · 倒桅让梁',
  ],
  [
    'explode',
    '贯木拱力学拆解',
    'STRUCTURAL ANATOMY',
    '4',
    exploded,
    '双拱编织 · 构件分解',
  ],
]
export const cadLabels = [
  ['01', '鹅颈靠背栏杆', '临水护栏与望柱'],
  ['02', '三节苗主拱', '三段纵木接续传压'],
  ['03', '石砌桥台', '阶砌承座抵住拱脚'],
  ['04', '松木桩基础', '密桩将荷载传入土层'],
  ['05', '桥面木板', '密铺横板分散活荷载'],
  ['06', '五节苗副拱', '五段折线与主拱交织'],
  ['07', '牛头横穿木', '横向贯连，锁住两拱'],
  ['08', '榫卯承口', '木肩咬合，限制滑移'],
]
export function makeUI() {
  const wx = document.querySelector('#weather')!,
    views = document.querySelector('#views')!
  wx.innerHTML = climates
    .map(
      ([id, title, icon]) =>
        '<button type="button" class="climate" data-weather="' +
        id +
        '" aria-pressed="false">' +
        icon +
        title +
        '</button>',
    )
    .join('')
  views.innerHTML = viewInfo
    .map(
      ([id, cn, en, key, icon]) =>
        '<button type="button" class="view" data-view="' +
        id +
        '" aria-pressed="false"><svg aria-hidden="true" class="view-icon" viewBox="0 0 52 40">' +
        icon +
        '</svg><span><strong>' +
        cn +
        '</strong><small>' +
        en +
        '</small></span><kbd>' +
        key +
        '</kbd></button>',
    )
    .join('')
}
