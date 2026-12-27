import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from '/Users/fini/workspace/dsh-plugins/dsh-game-studio/node_modules/playwright-core/index.mjs';

const ROOT = '/Users/fini/workspace/codex/neon-chongqing-8d-diorama';
const DIST_DIR = path.join(ROOT, 'dist-wall');
const PASS = process.argv[2] || 'v1';
const OUT_DIR = path.join(ROOT, 'qa', PASS);
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

fs.mkdirSync(OUT_DIR, { recursive: true });

// Minimal local static server for dist-wall/
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': mime });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/index.html`;

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=metal',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--hide-scrollbars',
  ],
});

const context = await browser.newContext({
  viewport: { width: 1440, height: 810 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();

const pageErrors = [];
const consoleErrors = [];
const consoleWarnings = [];
const externalRequests = [];

page.on('pageerror', (err) => pageErrors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
  else if (msg.type() === 'warning') consoleWarnings.push(msg.text());
});
page.on('request', (req) => {
  const url = req.url();
  if (!url.startsWith(`http://127.0.0.1:${port}/`) && !url.startsWith('data:') && !url.startsWith('blob:')) {
    externalRequests.push(url);
  }
});

await page.goto(baseUrl, { waitUntil: 'load' });
await page.waitForTimeout(400);

// Measure real WebGL RAF FPS
const fpsStats = await page.evaluate(async () => {
  const times = [];
  let prev = performance.now();
  return new Promise((resolve) => {
    function tick(now) {
      times.push(now - prev);
      prev = now;
      if (times.length >= 45) {
        const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
        resolve({ frames: times.length, avgMs: Number(avgMs.toFixed(2)), fps: Number((1000 / avgMs).toFixed(1)) });
      } else {
        requestAnimationFrame(tick);
      }
    }
    requestAnimationFrame(tick);
  });
});

// Verify renderer GL info
const glInfo = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const gl = c?.getContext('webgl2') || c?.getContext('webgl');
  if (!gl) return null;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown',
    vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : 'unknown',
    width: c.width,
    height: c.height,
  };
});

async function capture(filename, statePatch, customCam) {
  await page.evaluate(
    ({ patch, cam }) => {
      window.__setDioramaState(patch);
      if (cam) window.__setCameraPose(cam.pos, cam.target);
      window.__advanceSimulation(0.016);
    },
    { patch: statePatch, cam: customCam ?? null }
  );
  await page.waitForTimeout(120);
  const metrics = await page.evaluate(() => window.__getDioramaMetrics());
  const outFile = path.join(OUT_DIR, filename);
  await page.screenshot({ path: outFile });
  console.log(`Captured ${filename}:`, JSON.stringify({
    view: metrics.view,
    weather: metrics.weather,
    exploded: metrics.exploded,
    monorailX: Number(metrics.monorailX?.toFixed?.(2) ?? metrics.monorailX),
    cablewayT: Number(metrics.cablewayT?.toFixed?.(2) ?? metrics.cablewayT),
    subwayX: Number(metrics.subwayX?.toFixed?.(2) ?? metrics.subwayX),
    drawCalls: metrics.drawCalls,
    triangles: metrics.triangles,
  }));
  return metrics;
}

await capture('rain-hero.png', { view: 'hero', weather: 'rain', exploded: false, convergence: true, time: 3.4, autoOrbit: false });
await capture('alley-closeup.png', { view: 'street', weather: 'rain', exploded: false, convergence: true, time: 3.4, autoOrbit: false });
await capture(
  'subway-cave-closeup.png',
  { view: 'hero', weather: 'rain', exploded: false, convergence: true, time: 3.4, autoOrbit: false },
  { pos: [17.5, -0.8, 19.5], target: [1.5, -3.4, 2.5] }
);
await capture(
  'cave-closeup.png',
  { view: 'hero', weather: 'rain', exploded: false, convergence: true, time: 3.4, autoOrbit: false },
  { pos: [23.2, -2.5, 1.2], target: [7.2, -3.9, -3.05] }
);
await capture('sunny-day.png', { view: 'hero', weather: 'day', exploded: false, convergence: true, time: 3.4, autoOrbit: false });
await capture('winter-snow.png', { view: 'hero', weather: 'snow', exploded: false, convergence: true, time: 3.4, autoOrbit: false });
const expMetrics = await capture('3tier-explode.png', { view: 'explode', weather: 'rain', exploded: true, convergence: true, time: 3.4, autoOrbit: false });

// Extra diagnostic close-up of Liziba Monorail + Cableway + Banyan for micro-craft audit
await capture(
  'detail-liziba-banyan.png',
  { view: 'hero', weather: 'rain', exploded: false, convergence: true, time: 3.7, autoOrbit: false },
  { pos: [14.0, 12.2, 11.5], target: [-1.5, 9.5, -4.5] }
);

// Check CAD callout overlap, HUD overlap & viewport bounds mathematically
const hudRects = await page.evaluate(() => {
  const selectors = ['.hud-header', '.hud-top-right', '.hud-dock', 'header', 'nav', '[class*="title"]', '[class*="dock"]'];
  const rects = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('body > *')) {
    if (el.tagName === 'CANVAS' || el.id === 'callout-layer' || el.classList.contains('callout-layer')) continue;
    for (const child of [el, ...el.querySelectorAll('*')]) {
      const style = getComputedStyle(child);
      if (style.position === 'fixed' || style.position === 'absolute') {
        if (child.classList.contains('callout-card') || child.closest('.callout-layer') || child.tagName === 'SVG') continue;
        const r = child.getBoundingClientRect();
        if (r.width > 40 && r.height > 20 && r.width < 1200) {
          const key = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`;
          if (!seen.has(key)) {
            seen.add(key);
            rects.push({ cls: child.className, x: r.x, y: r.y, width: r.width, height: r.height });
          }
        }
      }
    }
  }
  return rects;
});

const visCards = expMetrics.calloutBounds.filter((c) => c.visible);
let overlaps = 0;
let hudOverlaps = 0;
let outOfBounds = 0;
const overlapPairs = [];
const hudOverlapList = [];
const oobList = [];
for (let i = 0; i < visCards.length; i++) {
  const a = visCards[i];
  if (a.x < 0 || a.y < 0 || a.x + a.width > 1440 || a.y + a.height > 810) {
    outOfBounds++;
    oobList.push(a.id);
  }
  for (const h of hudRects) {
    const hitX = a.x < h.x + h.width && a.x + a.width > h.x;
    const hitY = a.y < h.y + h.height && a.y + a.height > h.y;
    if (hitX && hitY) {
      hudOverlaps++;
      hudOverlapList.push([a.id, h.cls]);
    }
  }
  for (let j = i + 1; j < visCards.length; j++) {
    const b = visCards[j];
    const hitX = a.x < b.x + b.width && a.x + a.width > b.x;
    const hitY = a.y < b.y + b.height && a.y + a.height > b.y;
    if (hitX && hitY) {
      overlaps++;
      overlapPairs.push([a.id, b.id]);
    }
  }
}

console.log('GL:', JSON.stringify(glInfo));
console.log('FPS:', JSON.stringify(fpsStats));
console.log('Callouts:', JSON.stringify({ total: visCards.length, overlaps, overlapPairs, hudOverlaps, hudOverlapList, outOfBounds, oobList }));
console.log('Errors:', JSON.stringify({
  pageErrors: pageErrors.length,
  consoleErrors: consoleErrors.length,
  consoleWarnings: consoleWarnings.length,
  externalRequests: externalRequests.length,
}));
if (pageErrors.length) console.log('pageErrors:', pageErrors);
if (consoleErrors.length) console.log('consoleErrors:', consoleErrors);
if (consoleWarnings.length) console.log('consoleWarnings:', consoleWarnings);
if (externalRequests.length) console.log('externalRequests:', externalRequests);

await browser.close();
server.close();

if (pageErrors.length || consoleErrors.length || consoleWarnings.length || externalRequests.length || overlaps || hudOverlaps || outOfBounds || visCards.length !== 8) {
  process.exit(1);
}
