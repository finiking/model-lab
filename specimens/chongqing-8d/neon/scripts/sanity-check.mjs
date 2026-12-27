import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '/Users/fini/workspace/dsh-plugins/dsh-game-studio/node_modules/playwright-core/index.mjs';

const ROOT = '/Users/fini/workspace/codex/neon-chongqing-8d-diorama';
const DIST_HTML = path.join(ROOT, 'dist-wall/index.html');
const OUT_DIR = path.join(ROOT, 'qa/builder-sanity');
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

fs.mkdirSync(OUT_DIR, { recursive: true });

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
  if (!url.startsWith('file://') && !url.startsWith('data:') && !url.startsWith('blob:')) {
    externalRequests.push(url);
  }
});

await page.goto(pathToFileURL(DIST_HTML).href, { waitUntil: 'load' });
await page.waitForTimeout(350);

// Verify all 4 window hooks exist
const hookCheck = await page.evaluate(() => ({
  hasSetState: typeof window.__setDioramaState === 'function',
  hasAdvance: typeof window.__advanceSimulation === 'function',
  hasSetCamera: typeof window.__setCameraPose === 'function',
  hasMetrics: typeof window.__getDioramaMetrics === 'function',
}));
console.log('Hooks:', JSON.stringify(hookCheck));

async function capture(name, statePatch, customCam) {
  await page.evaluate(
    ({ patch, cam }) => {
      window.__setDioramaState(patch);
      if (cam) window.__setCameraPose(cam.pos, cam.target);
      window.__advanceSimulation(0.016);
    },
    { patch: statePatch, cam: customCam ?? null }
  );
  await page.waitForTimeout(80);
  const metrics = await page.evaluate(() => window.__getDioramaMetrics());
  const outFile = path.join(OUT_DIR, `${name}.png`);
  await page.screenshot({ path: outFile });
  console.log(`Captured ${name}:`, JSON.stringify({
    view: metrics.view,
    weather: metrics.weather,
    exploded: metrics.exploded,
    monorailX: metrics.monorailX,
    cablewayT: metrics.cablewayT,
    subwayX: metrics.subwayX,
    banyanLeaves: metrics.banyanLeafInstances,
    fallenLeaves: metrics.fallenLeafInstances,
    roofTiles: metrics.roofTileInstances,
    drawCalls: metrics.drawCalls,
    triangles: metrics.triangles,
  }));
  return metrics;
}

await capture('01-hero-rain', { view: 'hero', weather: 'rain', exploded: false, convergence: true, time: 3.4, autoOrbit: false });
await capture('02-street-rain', { view: 'street', weather: 'rain', exploded: false, convergence: true, time: 3.4, autoOrbit: false });
await capture('03-hero-day', { view: 'hero', weather: 'day', exploded: false, convergence: true, time: 3.4, autoOrbit: false });
await capture('04-hero-snow', { view: 'hero', weather: 'snow', exploded: false, convergence: true, time: 3.4, autoOrbit: false });
const expMetrics = await capture('05-explode-cad', { view: 'explode', weather: 'rain', exploded: true, convergence: true, time: 3.4, autoOrbit: false });
await capture(
  '06-closeup-liziba-cableway',
  { view: 'hero', weather: 'rain', exploded: false, convergence: true, time: 3.4, autoOrbit: false },
  { pos: [14.5, 14.2, 11.2], target: [1.2, 12.2, -4.8] }
);
await capture(
  '07-closeup-underground-cave',
  { view: 'hero', weather: 'rain', exploded: false, convergence: true, time: 3.4, autoOrbit: false },
  { pos: [15.5, -1.8, 17.5], target: [2.2, -3.8, 3.2] }
);

// Check CAD callout overlap against BOTH sibling cards AND HUD chrome!
const hudRects = await page.evaluate(() => {
  const sels = ['.museum-header', '.top-right-controls', '.bottom-dock'];
  return sels.map((s) => {
    const r = document.querySelector(s).getBoundingClientRect();
    return { name: s, x: r.left, y: r.top, width: r.width, height: r.height };
  });
});

const visCards = expMetrics.calloutBounds.filter((c) => c.visible);
let overlaps = 0;
let hudOverlaps = 0;
let outOfBounds = 0;
for (let i = 0; i < visCards.length; i++) {
  const a = visCards[i];
  if (a.x < 0 || a.y < 0 || a.x + a.width > 1440 || a.y + a.height > 810) outOfBounds++;
  for (let j = i + 1; j < visCards.length; j++) {
    const b = visCards[j];
    const hitX = a.x < b.x + b.width && a.x + a.width > b.x;
    const hitY = a.y < b.y + b.height && a.y + a.height > b.y;
    if (hitX && hitY) overlaps++;
  }
  for (const h of hudRects) {
    const hitX = a.x < h.x + h.width && a.x + a.width > h.x;
    const hitY = a.y < h.y + h.height && a.y + a.height > h.y;
    if (hitX && hitY) hudOverlaps++;
  }
}

console.log('Callouts:', { total: visCards.length, overlaps, hudOverlaps, outOfBounds });
console.log('Errors:', {
  pageErrors: pageErrors.length,
  consoleErrors: consoleErrors.length,
  consoleWarnings: consoleWarnings.length,
  externalRequests: externalRequests.length,
});
if (pageErrors.length) console.log('pageErrors:', pageErrors);
if (consoleErrors.length) console.log('consoleErrors:', consoleErrors);
if (consoleWarnings.length) console.log('consoleWarnings:', consoleWarnings);
if (externalRequests.length) console.log('externalRequests:', externalRequests);

await browser.close();
if (pageErrors.length || consoleErrors.length || consoleWarnings.length || externalRequests.length || overlaps || hudOverlaps || outOfBounds || visCards.length !== 8) {
  process.exit(1);
}
