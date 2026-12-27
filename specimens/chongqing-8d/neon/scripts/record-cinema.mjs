import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from '/Users/fini/workspace/dsh-plugins/dsh-game-studio/node_modules/playwright-core/index.mjs';

const ROOT = '/Users/fini/workspace/codex/neon-chongqing-8d-diorama';
const DIST_DIR = path.join(ROOT, 'dist-wall');
const AUDIO_WAV = path.join(ROOT, 'qa/chongqing-audio-24s.wav');
const OUT_ARTIFACT = '/Users/fini/workspace/codex/artifacts/neon-chongqing-8d-diorama.mp4';
const OUT_DOWNLOADS = '/Users/fini/Downloads/neon-chongqing-8d-diorama.mp4';
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const FPS = 60;
const DURATION_SEC = 24.0;
const TOTAL_FRAMES = Math.round(FPS * DURATION_SEC); // 1440
const DT = 1 / FPS;

fs.mkdirSync(path.dirname(OUT_ARTIFACT), { recursive: true });
fs.mkdirSync(path.dirname(OUT_DOWNLOADS), { recursive: true });

if (!fs.existsSync(AUDIO_WAV)) {
  throw new Error(`Missing audio WAV: ${AUDIO_WAV}`);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerp3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function orbitAround(basePos, target, yawDeg, dY = 0, radiusScale = 1.0) {
  const dx = (basePos[0] - target[0]) * radiusScale;
  const dy = basePos[1] - target[1] + dY;
  const dz = (basePos[2] - target[2]) * radiusScale;
  const rad = (yawDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [
    target[0] + dx * c + dz * s,
    target[1] + dy,
    target[2] - dx * s + dz * c,
  ];
}

// V2 Camera Anchor Presets (matching src/scene/diorama.ts)
const HERO_POS = [31.2, 18.2, 37.2];
const HERO_TGT = [-0.2, 3.2, -0.4];

const STREET_POS = [5.6, 4.5, 22.4];
const STREET_TGT = [-0.2, 6.45, -3.2];

const EXPLODE_POS = [36.8, 17.6, 44.8];
const EXPLODE_TGT = [-0.2, 5.1, -0.6];

function computeCameraPose(t) {
  // Act 1 (0.0 - 5.5s): Hero orbit + Peak 8D Convergence (sweeps front taxis/curved subway to glowing 防空洞 cave)
  if (t < 5.5) {
    const u = t / 5.5;
    const yaw = lerp(-9.5, 12.5, smootherstep(0, 1, u));
    const dY = Math.sin(u * Math.PI) * -1.4;
    const rScale = lerp(1.01, 0.965, smootherstep(0, 1, u));
    return {
      pos: orbitAround(HERO_POS, HERO_TGT, yaw, dY, rScale),
      target: HERO_TGT,
    };
  }

  // Act 2 (5.5 - 10.5s): Smooth dive into Key 2 Street Close-up, intimate dolly, smooth return to Hero
  if (t < 10.5) {
    const startHeroPos = orbitAround(HERO_POS, HERO_TGT, 12.5, 0, 0.965);
    const endHeroPos = orbitAround(HERO_POS, HERO_TGT, 7.5, 0.3, 1.0);

    // Subtle dreamy lateral dolly during intimate close-up (showcases sculpted taxis, Diaojiaolou timber & Liziba)
    const alleyU = clamp((t - 6.6) / 2.8, 0, 1);
    const alleyEase = smootherstep(0, 1, alleyU);
    const alleyPos = [
      lerp(STREET_POS[0] + 0.9, STREET_POS[0] - 1.35, alleyEase),
      lerp(STREET_POS[1] + 0.05, STREET_POS[1] + 0.3, alleyEase),
      lerp(STREET_POS[2] + 0.35, STREET_POS[2] - 0.55, alleyEase),
    ];
    const alleyTgt = [
      lerp(STREET_TGT[0] + 0.25, STREET_TGT[0] - 0.45, alleyEase),
      lerp(STREET_TGT[1] - 0.15, STREET_TGT[1] + 0.12, alleyEase),
      STREET_TGT[2],
    ];

    if (t < 6.8) {
      const k = smootherstep(5.5, 6.8, t);
      return {
        pos: lerp3(startHeroPos, alleyPos, k),
        target: lerp3(HERO_TGT, alleyTgt, k),
      };
    }
    if (t < 9.4) {
      return { pos: alleyPos, target: alleyTgt };
    }
    const kOut = smootherstep(9.4, 10.5, t);
    return {
      pos: lerp3(alleyPos, endHeroPos, kOut),
      target: lerp3(alleyTgt, HERO_TGT, kOut),
    };
  }

  // Act 3 (10.5 - 13.5s): 江城晴午 Warm Mountain Sunlight Hero Orbit
  if (t < 13.5) {
    const u = (t - 10.5) / 3.0;
    const yaw = lerp(7.5, -5.5, smootherstep(0, 1, u));
    const dY = lerp(0.3, -0.35, smootherstep(0, 1, u));
    return {
      pos: orbitAround(HERO_POS, HERO_TGT, yaw, dY, 1.0),
      target: HERO_TGT,
    };
  }

  // Act 4 (13.5 - 16.5s): 山城初雪 Cozy Lantern Snow Hero Orbit
  if (t < 16.5) {
    const u = (t - 13.5) / 3.0;
    const yaw = lerp(-5.5, 2.5, smootherstep(0, 1, u));
    const dY = lerp(-0.35, 0.2, smootherstep(0, 1, u));
    return {
      pos: orbitAround(HERO_POS, HERO_TGT, yaw, dY, 1.0),
      target: HERO_TGT,
    };
  }

  // Act 5 (16.5 - 20.8s): Key 4 Three-Tier CAD Explode Showcase in 巴山夜雨
  if (t < 20.8) {
    const startPos = orbitAround(HERO_POS, HERO_TGT, 2.5, 0.2, 1.0);
    const holdU = clamp((t - 17.5) / 3.3, 0, 1);
    const expYaw = lerp(-1.8, 2.2, smootherstep(0, 1, holdU));
    const expPos = orbitAround(EXPLODE_POS, EXPLODE_TGT, expYaw, 0, 1.0);
    if (t < 17.65) {
      const k = smootherstep(16.5, 17.65, t);
      return {
        pos: lerp3(startPos, expPos, k),
        target: lerp3(HERO_TGT, EXPLODE_TGT, k),
      };
    }
    return { pos: expPos, target: EXPLODE_TGT };
  }

  // Act 6 (20.8 - 24.0s): Smooth Re-assembly & Hero Settle Finale
  const expEndPos = orbitAround(EXPLODE_POS, EXPLODE_TGT, 2.2, 0, 1.0);
  const finalYaw = lerp(3.0, -1.5, smootherstep(21.8, 24.0, t));
  const settlePos = orbitAround(HERO_POS, HERO_TGT, finalYaw, 0.0, 0.995);
  if (t < 22.1) {
    const k = smootherstep(20.8, 22.1, t);
    return {
      pos: lerp3(expEndPos, settlePos, k),
      target: lerp3(EXPLODE_TGT, HERO_TGT, k),
    };
  }
  return { pos: settlePos, target: HERO_TGT };
}

// Local static server for dist-wall/
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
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

// Freeze live RAF so simulation advances ONLY via our deterministic 60fps __advanceSimulation(1/60)
await page.addInitScript(() => {
  window.requestAnimationFrame = () => 0;
  window.cancelAnimationFrame = () => {};
});

const runtimeErrors = [];
page.on('pageerror', (e) => runtimeErrors.push(`pageerror: ${e}`));
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') {
    runtimeErrors.push(`${msg.type()}: ${msg.text()}`);
  }
});

await page.goto(baseUrl, { waitUntil: 'load' });
await page.waitForTimeout(250);

// Initial state: Act 1 Rain Hero + Convergence
await page.evaluate(() => {
  window.__setDioramaState({
    view: 'hero',
    weather: 'rain',
    exploded: false,
    convergence: true,
    time: 0.4,
    autoOrbit: false,
  });
});

// Spawn ffmpeg H.264 High yuv420p crf 17 +faststart + stereo AAC 192k 48kHz
const ffmpegArgs = [
  '-y',
  '-f', 'image2pipe',
  '-vcodec', 'png',
  '-framerate', String(FPS),
  '-i', '-',
  '-i', AUDIO_WAV,
  '-map', '0:v:0',
  '-map', '1:a:0',
  '-c:v', 'libx264',
  '-profile:v', 'high',
  '-level', '4.1',
  '-pix_fmt', 'yuv420p',
  '-crf', '17',
  '-preset', 'medium',
  '-r', String(FPS),
  '-c:a', 'aac',
  '-b:a', '192k',
  '-ar', '48000',
  '-ac', '2',
  '-movflags', '+faststart',
  '-shortest',
  OUT_ARTIFACT,
];

const ffmpeg = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
let ffmpegErr = '';
ffmpeg.stderr.on('data', (chunk) => {
  ffmpegErr += chunk.toString();
});
const ffmpegDone = new Promise((resolve, reject) => {
  ffmpeg.on('close', (code) => {
    if (code === 0) resolve();
    else reject(new Error(`ffmpeg exited with code ${code}:\n${ffmpegErr.slice(-1500)}`));
  });
  ffmpeg.on('error', reject);
});

const tStart = Date.now();
let triggeredAct2 = false;
let triggeredAct3 = false;
let triggeredAct4 = false;
let triggeredAct5 = false;
let triggeredAct6 = false;

for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
  const t = frame * DT;
  const pose = computeCameraPose(t);

  // Trigger state / HUD transitions cleanly at exact Act boundaries
  let action = null;
  if (!triggeredAct2 && t >= 5.5) {
    triggeredAct2 = true;
    action = 'act2';
  } else if (!triggeredAct3 && t >= 10.5) {
    triggeredAct3 = true;
    action = 'act3';
  } else if (!triggeredAct4 && t >= 13.5) {
    triggeredAct4 = true;
    action = 'act4';
  } else if (!triggeredAct5 && t >= 16.5) {
    triggeredAct5 = true;
    action = 'act5';
  } else if (!triggeredAct6 && t >= 20.8) {
    triggeredAct6 = true;
    action = 'act6';
  }

  await page.evaluate(
    ({ dt, act, cam }) => {
      if (act === 'act2') {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2' }));
      } else if (act === 'act3') {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1' }));
        window.__setDioramaState({ weather: 'day' });
      } else if (act === 'act4') {
        window.__setDioramaState({ weather: 'snow' });
      } else if (act === 'act5') {
        window.__setDioramaState({ weather: 'rain' });
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit4' }));
      } else if (act === 'act6') {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1' }));
      }
      window.__advanceSimulation(dt);
      window.__setCameraPose(cam.pos, cam.target);
    },
    { dt: frame === 0 ? 0 : DT, act: action, cam: pose }
  );

  const pngBuf = await page.screenshot({ type: 'png', animations: 'allow' });
  if (!ffmpeg.stdin.write(pngBuf)) {
    await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
  }

  if ((frame + 1) % 120 === 0 || frame === TOTAL_FRAMES - 1) {
    const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
    const fpsAvg = ((frame + 1) / Math.max(0.01, (Date.now() - tStart) / 1000)).toFixed(1);
    console.log(`Frame ${frame + 1}/${TOTAL_FRAMES} (t=${t.toFixed(2)}s) | elapsed=${elapsed}s | capture=${fpsAvg} fps`);
  }
}

ffmpeg.stdin.end();
await ffmpegDone;

await browser.close();
server.close();

if (runtimeErrors.length > 0) {
  console.error('Runtime errors during recording:', runtimeErrors);
  process.exit(1);
}

// Copy identically to ~/Downloads
fs.copyFileSync(OUT_ARTIFACT, OUT_DOWNLOADS);
console.log(`Saved Cinema Master to:\n - ${OUT_ARTIFACT}\n - ${OUT_DOWNLOADS}`);
