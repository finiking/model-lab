// A seeded ink landscape printed into the exhibition paper.
export function printLandscape(c: HTMLCanvasElement, weather: string) {
  const w = innerWidth,
    h = innerHeight,
    dpr = Math.min(devicePixelRatio, 1.6)
  c.width = w * dpr
  c.height = h * dpr
  const ctx = c.getContext('2d')!
  ctx.scale(dpr, dpr)
  let s = 6719
  const random = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
  const ink = weather === 'snow' ? '109,128,123' : weather === 'spring' ? '121,141,110' : '114,133,120'
  function ridge(layer: number, x: number) {
    const u = x / w
    return (
      h *
      (0.5 +
        layer * 0.055 +
        0.025 * Math.sin(13 * u + layer * 1.7) +
        0.034 * Math.sin(27 * u + 0.7 * layer) +
        0.009 * Math.cos(77 * u + layer) +
        0.003 * Math.sin(218 * u) +
        0.12 * Math.sin(Math.PI * u))
    )
  }
  for (let k = 0; k < 4; k++) {
    const g = ctx.createLinearGradient(0, h * 0.38, 0, h * 0.83)
    g.addColorStop(0, 'rgba(' + ink + ',.12)')
    g.addColorStop(0.58, 'rgba(' + ink + ',.075)')
    g.addColorStop(1, 'rgba(' + ink + ',0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(-1, h * 0.84)
    for (let x = -1; x <= w + 4; x += 3) ctx.lineTo(x, ridge(k, x) + random() * 1.5)
    ctx.lineTo(w + 1, h * 0.84)
    ctx.fill()
    for (let i = 0; i < 330; i++) {
      const x = random() * w,
        y = ridge(k, x),
        len = h * (0.006 + random() * 0.03)
      ctx.strokeStyle = 'rgba(' + ink + ',' + (0.018 + random() * 0.036) + ')'
      ctx.lineWidth = 0.45 + random() * 0.5
      ctx.beginPath()
      ctx.moveTo(x, y + 1)
      ctx.quadraticCurveTo(x - len * 0.35, y + len * 0.7, x - len * 0.6, y + len)
      ctx.stroke()
    }
  }
  // Thin paper fibres and subtle colour variation remain legible behind the model.
  for (let i = 0; i < (w * h) / 23; i++) {
    const x = random() * w,
      y = random() * h
    ctx.fillStyle = i % 3 ? 'rgba(52,58,38,.037)' : 'rgba(255,254,235,.17)'
    ctx.fillRect(x, y, random() * 1.6 + 0.35, random() * 0.8 + 0.4)
  }
}
