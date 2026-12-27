import { canvas, seeded, TAU, pi, painted } from './craft'
type C = CanvasRenderingContext2D
function shape(c: C, d: string, fill: string, stroke = '#64472f', w = 1.6) {
  const p = new Path2D(d)
  c.fillStyle = fill
  c.fill(p)
  if (w) {
    c.strokeStyle = stroke
    c.lineWidth = w
    c.stroke(p)
  }
}
function ellipse(c: C, x: number, y: number, rx: number, ry: number, fill: string) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, TAU)
  c.fillStyle = fill
  c.fill()
}
function line(c: C, d: string, color: string, w: number) {
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke(new Path2D(d))
}
function ring(c: C, r: number, col: string, w: number) {
  c.beginPath()
  c.arc(0, 0, r, 0, TAU)
  c.strokeStyle = col
  c.lineWidth = w
  c.stroke()
}
const az = '#2D5873',
  mal = '#668a78',
  och = '#d4ad68',
  cin = '#a5573e',
  iv = '#ddc597',
  ink = '#694833'
export function lotus(c: C, x: number, y: number, r: number, count = 16) {
  c.save()
  c.translate(x, y)
  for (const [size, n, cl, offset] of [
    [1, count, mal, 0],
    [0.77, count, cin, 0.5],
    [0.51, Math.max(8, count / 2), och, 0],
  ] as const) {
    c.save()
    c.rotate((offset * TAU) / n)
    for (let i = 0; i < n; i++) {
      c.rotate(TAU / n)
      c.save()
      c.scale(r * size, r * size)
      shape(c, 'M0 0 Q-.31 -.48 0 -1 Q.33 -.5 0 0', cl, '#dfbd7d', 0.014)
      line(c, 'M0 -.08 Q-.055 -.5 0 -.91', '#c9ab76', 0.01)
      c.restore()
    }
    c.restore()
  }
  ellipse(c, 0, 0, r * 0.18, r * 0.18, '#b39555')
  ring(c, r * 0.18, '#665739', 1.7)
  c.restore()
}
function apsara(c: C, x: number, y: number, s: number, flip = false) {
  c.save()
  c.translate(x, y)
  c.scale(flip ? -s : s, s)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  shape(
    c,
    'M4 7 C-36 -32 -87 19 -148 -28 S-195 -19 -214 -4 C-186 -15 -181 -26 -151 -9 C-73 41 -45 -4 3 18Z',
    '#78a497',
    ink,
    1.6,
  )
  shape(
    c,
    'M5 17 C-24 36 -42 91 -92 72 S-179 18 -192 51 C-167 35 -128 99 -77 89 S-25 41 12 31Z',
    cin,
  )
  shape(
    c,
    'M-26 25 C-64 16 -85 -3 -108 9 C-124 17 -116 24 -145 18 C-112 58 -97 26 -78 41 Q-44 71 -18 46Z',
    az,
  )
  shape(
    c,
    'M-14 20 Q-35 42 -73 34 Q-96 23 -115 38 Q-99 51 -122 62 Q-84 58 -76 47 Q-46 69 -10 39Z',
    cin,
  )
  for (let i = 0; i < 5; i++) {
    c.save()
    c.translate(i * 1.6, -i * 2.1)
    line(c, 'M-22 39 Q-45 54 -69 43 Q-91 32 -105 45', '#d3a362', 1.7)
    c.restore()
  }
  shape(c, 'M-16 24 Q-5 9 10 0 Q21 -6 26 2 Q31 14 16 18 Q4 25 -2 38 Q-10 44 -26 33Z', '#dfb682')
  shape(c, 'M-23 28 Q-11 30 -6 16 L4 21 Q1 35 -13 40Z', '#477668')
  shape(
    c,
    'M12 6 Q2 -6 -13 -14 Q-24 -17 -42 -9 L-49 -6 L-48 -10 Q-67 -6 -48 -17 Q-26 -31 -12 -27 Q5 -20 23 -2Z',
    '#dbb080',
  )
  shape(
    c,
    'M15 11 Q35 27 54 7 L70 -9 Q70 -14 76 -17 L77 -9 L83 -14 Q83 -8 76 -3 Q55 30 38 33 Q24 32 8 18Z',
    '#e7c493',
  )
  ellipse(c, 27, -12, 13, 16, '#ddb98a')
  shape(c, 'M13 -13 Q10 -29 25 -33 Q43 -33 42 -18 Q33 -27 26 -23 Q28 -16 17 -12Z', '#3c423c')
  ellipse(c, 17, -32, 8, 7, '#39443d')
  ellipse(c, 18, -39, 5, 4, '#47534c')
  line(c, 'M14 -22 Q21 -30 34 -27', och, 3)
  line(c, 'M30 -16 Q34 -18 38 -16 M32 -10 L36 -10 M31 -6 Q34 -4 37 -7', ink, 1.4)
  line(c, 'M20 0 Q26 8 31 0 M50 12 L54 16', och, 3)
  ellipse(c, 19, -7, 2.5, 4, och)
  shape(
    c,
    'M-17 23 C-56 -10 -53 -57 -13 -51 S70 -24 103 -57 Q69 -12 16 -35 C-48 -61 -54 -25 -9 15Z',
    '#bfa473',
    '#6f7055',
    1.2,
  )
  c.restore()
}
function patina(c: C, w: number, h: number, seed: number) {
  const r = seeded(seed)
  for (let i = 0; i < (w * h) / 55; i++) {
    const x = r() * w,
      y = r() * h
    c.fillStyle = r() > 0.52 ? 'rgba(239,214,164,.16)' : 'rgba(40,32,29,.13)'
    c.fillRect(x, y, r() * 3 + 0.4, r() * 2 + 0.4)
  }
  for (let i = 0; i < 180; i++) {
    const x = r() * w,
      y = r() * h
    c.beginPath()
    c.moveTo(x, y)
    let xx = x,
      yy = y
    for (let k = 0; k < 4; k++) {
      xx += (r() - 0.45) * 8
      yy += r() * 6
      c.lineTo(xx, yy)
    }
    c.strokeStyle = 'rgba(86,65,44,.2)'
    c.lineWidth = r() + 0.4
    c.stroke()
  }
}
function border(c: C, w: number, y: number, h: number) {
  c.save()
  c.translate(0, y)
  c.fillStyle = az
  c.fillRect(0, 0, w, h)
  for (let i = -h; i < w; i += h) {
    c.save()
    c.translate(i + h / 2, h / 2)
    c.rotate(pi / 4)
    c.fillStyle = cin
    c.fillRect(-h * 0.28, -h * 0.28, h * 0.56, h * 0.56)
    c.strokeStyle = och
    c.lineWidth = 1.6
    c.strokeRect(-h * 0.28, -h * 0.28, h * 0.56, h * 0.56)
    c.restore()
    ellipse(c, i + h / 2, h * 0.5, h * 0.09, h * 0.09, iv)
  }
  c.fillStyle = och
  c.fillRect(0, 0, w, 2)
  c.fillRect(0, h - 2, w, 2)
  c.restore()
}
function halo(c: C, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  ellipse(c, 0, 0, r, r, '#ac8650')
  for (let i = 0; i < 64; i++) {
    c.rotate(TAU / 64)
    c.beginPath()
    c.moveTo(-r * 0.012, -r * 0.75)
    c.quadraticCurveTo(-r * 0.036, -r, 0, -r * 1.085)
    c.quadraticCurveTo(r * 0.04, -r * 0.99, r * 0.02, -r * 0.75)
    c.fillStyle = i % 2 ? '#d6b471' : '#c0995b'
    c.fill()
  }
  for (const [a, col, w] of [
    [0.99, az, 2],
    [0.95, och, 5],
    [0.91, cin, 7],
    [0.87, iv, 2],
    [0.77, mal, 12],
    [0.68, och, 4],
  ] as const)
    ring(c, a * r, col, w)
  c.restore()
}
export function mural() {
  const w = 1056,
    h = 1536,
    cv = canvas(w, h),
    c = cv.getContext('2d')!
  c.fillStyle = '#947951'
  c.fillRect(0, 0, w, h)
  // A repeated Thousand Buddha register, each niche painted in mineral colours.
  for (let j = 0; j < 11; j++)
    for (let i = -1; i < 10; i++) {
      const x = i * 125 + (j % 2) * 56,
        y = j * 132 + 48
      c.save()
      c.translate(x, y)
      shape(
        c,
        'M-51 60 L-51 9 Q-51 -37 0 -57 Q51 -39 51 9 L51 60Z',
        j % 2 ? '#648071' : '#637c77',
        '#c3a36d',
        3,
      )
      ellipse(c, 0, -7, 24, 31, '#ba9c62')
      ellipse(c, 0, -9, 17, 20, '#9f6948')
      shape(
        c,
        'M-30 40 Q-25 17 -12 5 Q0 0 12 4 Q25 15 28 39 Q45 54 0 54 Q-44 52 -30 40Z',
        i % 2 ? '#a96447' : '#576e72',
        '#d1af77',
        2,
      )
      ellipse(c, 0, -7, 9, 12, '#d5b483')
      ellipse(c, 0, -15, 8, 5, '#424c45')
      line(c, 'M-20 38 Q0 48 18 30', '#d2b075', 2)
      c.restore()
    }
  c.fillStyle = '#a8895b'
  c.beginPath()
  c.ellipse(w * 0.5, h * 0.55, w * 0.36, h * 0.41, 0, 0, TAU)
  c.fill()
  c.lineWidth = 7
  c.strokeStyle = az
  c.stroke()
  halo(c, w * 0.426, h * 0.157, 217)
  for (const y of [200, 660, 1090]) {
    apsara(c, 280, y, 1.0)
    apsara(c, 776, y + 18, 1.0, true)
  }
  for (const y of [14, 435, 875, 1400]) border(c, w, y, 26)
  for (let i = 0; i < 9; i++) lotus(c, 60 + i * 120, 1480, 43, 10)
  const pr = seeded(1996)
  for (let k = 0; k < 12500; k++) {
    const x = pr() * w,
      y = pr() * h,
      sz = pr() ** 3 * 4 + 0.4
    c.globalAlpha = 0.13 + pr() * 0.26
    c.fillStyle = pr() > 0.36 ? '#a99b7c' : '#39483e'
    c.fillRect(x, y, sz * 1.8, sz)
  }
  c.globalAlpha = 1
  const dusk = c.createRadialGradient(w * 0.44, h * 0.34, 20, w * 0.49, h * 0.51, h * 0.71)
  dusk.addColorStop(0, '#4b453520')
  dusk.addColorStop(0.52, '#3e423b33')
  dusk.addColorStop(1, '#32291fd1')
  c.fillStyle = dusk
  c.fillRect(0, 0, w, h)
  patina(c, w, h, 96)
  return painted(cv, 0.045)
}
export function ceiling() {
  const w = 1024,
    cv = canvas(w, w),
    c = cv.getContext('2d')!
  c.fillStyle = '#966747'
  c.fillRect(0, 0, w, w)
  for (let k = 0; k < 4; k++) {
    c.save()
    c.translate(512, 512)
    c.rotate((k * pi) / 2)
    c.translate(-512, -512)
    border(c, w, 12, 46)
    apsara(c, 420, 140, 1.02)
    apsara(c, 780, 155, 0.83)
    for (let i = 0; i < 6; i++) lotus(c, 90 + 175 * i, 220, 27, 8)
    c.restore()
  }
  c.save()
  c.translate(512, 512)
  c.rotate(pi / 4)
  c.fillStyle = az
  c.fillRect(-250, -250, 500, 500)
  c.lineWidth = 10
  c.strokeStyle = och
  c.strokeRect(-248, -248, 496, 496)
  c.restore()
  halo(c, 512, 512, 220)
  lotus(c, 512, 512, 196, 18)
  patina(c, w, w, 188)
  return painted(cv, 0.24)
}
export function beamPaint() {
  const cv = canvas(1024, 96),
    c = cv.getContext('2d')!
  border(c, 1024, 0, 96)
  for (let k = 0; k < 12; k++) lotus(c, 43 + k * 86, 48, 27, 8)
  patina(c, 1024, 96, 2)
  return painted(cv, 0.13)
}
export function backdrop(weather: string) {
  const cv = document.querySelector<HTMLCanvasElement>('#landscape')!,
    w = (cv.width = innerWidth),
    h = (cv.height = innerHeight),
    c = cv.getContext('2d')!,
    r = seeded(9626),
    night = weather === 'night',
    snow = weather === 'snow'
  const sky = c.createLinearGradient(0, 0, 0, h)
  const cols = night
    ? ['#10151d', '#263246', '#454754', '#1f242b']
    : snow
      ? ['#353f42', '#738080', '#aaa594', '#303839']
      : ['#282a29', '#7a5c4d', '#bd9070', '#46463a']
  ;[0, 0.36, 0.67, 1].forEach((n, i) => sky.addColorStop(n, cols[i]))
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)
  const sx = w * 0.921,
    sy = h * 0.28,
    gl = c.createRadialGradient(sx, sy, 0, sx, sy, h * 0.56)
  gl.addColorStop(0, night ? '#c2bfa118' : snow ? '#ddd6b822' : '#ffc48550')
  gl.addColorStop(1, '#b4a08300')
  c.fillStyle = gl
  c.fillRect(0, 0, w, h)
  if (!night && !snow) {
    for (let k = 0; k < 27; k++) {
      const x = r() * w,
        y = h * (0.185 + r() * 0.26),
        l = w * (0.048 + r() * 0.144)
      c.save()
      c.translate(x, y)
      c.scale(l, h * (0.002 + r() * 0.005))
      const streak = c.createRadialGradient(0, 0, 0.01, 0, 0, 1)
      streak.addColorStop(0, '#e7ba9320')
      streak.addColorStop(1, '#e7ba9300')
      c.fillStyle = streak
      c.fillRect(-1, -1, 2, 2)
      c.restore()
    }
  }
  if (!snow) {
    c.save()
    c.fillStyle = night ? '#e1d7a9' : '#efc493'
    c.globalAlpha = night ? 0.9 : 0.66
    c.beginPath()
    const rad = night ? 16 : 21
    c.arc(sx, sy, rad, 0, TAU)
    if (night) {
      c.clip()
      c.beginPath()
      c.arc(sx, sy, rad, 0, TAU)
      c.moveTo(sx + rad * 1.5, sy - rad * 0.29)
      c.arc(sx + rad * 0.5, sy - rad * 0.29, rad, 0, TAU, true)
    }
    c.fill('evenodd')
    c.restore()
  }
  if (night)
    for (let i = 0; i < 220; i++) {
      c.fillStyle = 'rgba(224,218,190,' + (r() * 0.55 + 0.08) + ')'
      c.fillRect(r() * w, r() * h * 0.56, 0.5 + r() * 1.1, 0.5 + r())
    }
  for (let k = 0; k < 6; k++) {
    const points: number[][] = []
    const base = 0.54 + k * 0.051
    for (let i = 0; i <= 400; i++) {
      const u = i / 400
      let y =
        base + Math.sin(u * (8 + k * 0.64) + k * 2.5) * 0.034 + Math.sin(u * 18 + k * 1.25) * 0.014
      if (k < 2) y += Math.sin(u * 115 + k) * 0.003 + Math.sin(u * 311) * 0.0012
      points.push([u * w, y * h])
    }
    c.beginPath()
    c.moveTo(0, h)
    points.forEach(([x, y]) => c.lineTo(x, y))
    c.lineTo(w, h)
    c.closePath()
    c.fillStyle = (
      night
        ? ['#353d4b', '#363b46', '#303641', '#292f37', '#232a2f', '#1f2528']
        : snow
          ? ['#90928c', '#838780', '#737b76', '#596764', '#475450', '#333d3c']
          : ['#99816b', '#8b735e', '#786652', '#645947', '#504c3e', '#373a32']
    )[k]
    c.fill()
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.strokeStyle = night ? '#d5cb9f15' : '#ecce9b29'
    c.lineWidth = 1
    c.stroke()
  }
  const vignette = c.createLinearGradient(0, 0, w, 0)
  vignette.addColorStop(0, '#131712cf')
  vignette.addColorStop(0.24, '#191c16a6')
  vignette.addColorStop(0.54, '#17191617')
  vignette.addColorStop(1, '#12161338')
  c.fillStyle = vignette
  c.fillRect(0, 0, w, h)
  const base = c.createLinearGradient(0, h * 0.62, 0, h)
  base.addColorStop(0, '#15171300')
  base.addColorStop(1, '#171a16ee')
  c.fillStyle = base
  c.fillRect(0, 0, w, h)
  const noise = canvas(160, 160),
    n = noise.getContext('2d')!,
    d = n.createImageData(160, 160)
  for (let i = 0; i < d.data.length; i += 4) {
    const val = r() > 0.5 ? 240 : 20
    d.data[i] = d.data[i + 1] = d.data[i + 2] = val
    d.data[i + 3] = Math.floor(r() * 6)
  }
  n.putImageData(d, 0, 0)
  c.fillStyle = c.createPattern(noise, 'repeat')!
  c.fillRect(0, 0, w, h)
}
