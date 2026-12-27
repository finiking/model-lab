import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '/Users/fini/workspace/dsh-plugins/dsh-game-studio/node_modules/playwright-core/index.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const htmlPath = resolve(projectRoot, 'dist-wall/index.html');
const coverOutPath = resolve(projectRoot, 'dist-wall/cover.jpg');
const shot1Path = resolve(projectRoot, 'dist-wall/shot-1.png');
const shot2Path = resolve(projectRoot, 'dist-wall/shot-2.png');
const shot3Path = resolve(projectRoot, 'dist-wall/shot-3.png');
const videoOutPath = resolve('/Users/fini/workspace/codex/artifacts/hydrogen-impasto-cape.mp4');

const WIDTH = 1440;
const HEIGHT = 810;
const FPS = 60;
const DURATION_SEC = 16.0;
const TOTAL_FRAMES = Math.round(DURATION_SEC * FPS);
const DT_MS = 1000 / FPS;

console.log(
  `Launching headless Chrome GPU capture -> ${videoOutPath} (${WIDTH}x${HEIGHT} @ ${FPS}fps, ${DURATION_SEC}s)...`
);
await mkdir(dirname(videoOutPath), { recursive: true });

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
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
  viewport: { width: WIDTH, height: HEIGHT },
  deviceScaleFactor: 1,
});

const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (err) => {
  console.error('[PAGE ERROR]', err.message);
  pageErrors.push(err.message);
});
page.on('console', (msg) => {
  if (msg.type() === 'error') {
    console.error('[CONSOLE ERROR]', msg.text());
    pageErrors.push(msg.text());
  }
});

// Virtualize clock & requestAnimationFrame for locked 60.000fps zero-jitter capture
await page.addInitScript(() => {
  let virtualNow = 1000;
  const baseEpoch = 1794466000000;
  let rafId = 1;
  const rafCallbacks = new Map();

  performance.now = () => virtualNow;
  Date.now = () => baseEpoch + Math.round(virtualNow);

  window.requestAnimationFrame = (cb) => {
    const id = ++rafId;
    rafCallbacks.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    rafCallbacks.delete(id);
  };

  window.__stepVirtualFrame = (dtMs) => {
    virtualNow += dtMs;
    const batch = Array.from(rafCallbacks.values());
    rafCallbacks.clear();
    for (const cb of batch) {
      try {
        cb(virtualNow);
      } catch (err) {
        console.error(err);
      }
    }
  };
});

await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
await page.waitForTimeout(600);

// Warm up 15 frames so WebGL shaders & 146,500 instanced strokes compile cleanly
for (let i = 0; i < 15; i++) {
  await page.evaluate((dt) => window.__stepVirtualFrame(dt), DT_MS);
}

const ffmpeg = spawn(
  '/opt/homebrew/bin/ffmpeg',
  [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(FPS),
    '-i', '-',
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '18',
    '-vf', 'format=yuv420p',
    '-color_range', 'tv',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    videoOutPath,
  ],
  { stdio: ['pipe', 'ignore', 'pipe'] }
);

let ffmpegErr = '';
ffmpeg.stderr.on('data', (chunk) => {
  ffmpegErr += chunk.toString();
});

const writeFrameToFfmpeg = (buf) =>
  new Promise((resolveWrite, rejectWrite) => {
    const ok = ffmpeg.stdin.write(buf, (err) => {
      if (err) rejectWrite(err);
    });
    if (ok) resolveWrite();
    else ffmpeg.stdin.once('drain', resolveWrite);
  });

for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
  const sec = frame / FPS;

  await page.evaluate(
    ({ frameIdx, s, dtMs }) => {
      const dir = window.__impastoDirector;
      const store = window.__impastoStore;
      if (!dir || !store) return;

      // Beat 1 (0.0s - 4.5s): Monet Sunrise Cliff third-person sprint through parting golden wheat
      if (frameIdx === 0) {
        dir.setPalette('sunrise', true);
        dir.setBrushThickness(1.22);
        dir.setWipe(false, 0.0);
        dir.setPlayer(-13.8, 10.6, 2.22, true);
        store.cameraYaw = -0.95;
        dir.setBeam(-0.85, true);
      }

      if (s < 4.5) {
        const p = s / 4.5;
        if (s < 3.55) {
          dir.setForcedInput(1.0, 0.0, true, false);
        } else if (frameIdx === Math.round(3.6 * 60)) {
          dir.setForcedInput(1.0, 0.0, true, true);
        } else {
          dir.setForcedInput(0.75, 0.0, false, false);
        }
        store.cameraYaw = -0.95;
        const px = store.playerPos[0];
        const py = store.playerPos[1];
        const pz = store.playerPos[2];
        // Elevated over-shoulder view showing parting wheat around boots, full explorer, Windmill (left) & Lighthouse (right)
        const camX = px - 7.8;
        const camY = py + 4.25 + p * 0.25;
        const camZ = pz + 5.8;
        dir.setCamera([camX, camY, camZ], [px + 10.5, py + 2.55, pz - 8.5], 56);
      }

      // Beat 2 (4.5s - 9.5s): Starry Cobalt Nocturne transition + swirling sky & sweeping lighthouse beam across ocean
      if (frameIdx === Math.round(4.5 * 60)) {
        dir.setPalette('nocturne', false);
        dir.setForcedInput(0, 0, false, false);
        dir.setPlayer(8.2, -3.9, 2.05, false);
        dir.setBeam(-1.65, false);
      }
      if (s >= 4.5 && s < 9.5) {
        const p = (s - 4.5) / 5.0;
        // Sweep lighthouse beam prominently across foreground ocean swells & coastal cliffs
        const beamYaw = -1.75 + Math.sin(p * Math.PI * 1.15) * 0.95;
        dir.setBeam(beamYaw, false);

        // Open coastal cove vista with generous headroom above lighthouse dome, sweeping beam & starry sky
        const camX = -3.8 + p * 4.5;
        const camY = 12.2 + Math.sin(p * Math.PI) * 1.2;
        const camZ = 6.2 + p * 2.8;
        dir.setCamera([camX, camY, camZ], [18.5, 13.6, -10.5], 56);
      }

      // Beat 3 (9.5s - 13.0s): Crimson Tempest palette + 3D Wireframe-vs-Impasto split curtain proof
      if (frameIdx === Math.round(9.5 * 60)) {
        dir.setPalette('crimson', false);
        dir.setBrushThickness(1.38);
        dir.setPlayer(2.5, -1.8, 2.0, false);
        dir.setBeam(-2.15, true);
      }
      if (s >= 9.5 && s < 13.0) {
        const p = (s - 9.5) / 3.5;
        let split = 0.0;
        if (s < 10.8) {
          const wp = Math.max(0, (s - 9.65) / 1.15);
          split = 0.04 + (wp * wp * (3 - 2 * wp)) * 0.44;
          dir.setWipe(true, split);
        } else if (s < 11.75) {
          dir.setWipe(true, 0.48);
        } else if (s < 12.85) {
          const wp = (s - 11.75) / 1.1;
          split = 0.48 * (1 - wp * wp * (3 - 2 * wp));
          dir.setWipe(split > 0.03, Math.max(0.02, split));
        } else {
          dir.setWipe(false, 0.0);
        }

        // Wide coastal composition framing windmill, wheat meadow, lighthouse, ocean & crimson sky across split
        const camX = -15.5 + p * 4.0;
        const camY = 14.4 - p * 0.5;
        const camZ = 15.8 - p * 1.8;
        dir.setCamera([camX, camY, camZ], [6.5, 9.8, -7.2], 54);
      }

      // Beat 4 (13.0s - 16.0s): Dramatic cliff-edge vista orbit around lighthouse promontory
      if (frameIdx === Math.round(13.0 * 60)) {
        dir.setWipe(false, 0.0);
        dir.setBrushThickness(1.25);
        dir.setPlayer(20.2, -10.2, 1.35, false);
      }
      if (s >= 13.0) {
        const p = (s - 13.0) / 3.0;
        const ang = 0.48 + p * 0.72;
        const radius = 27.5;
        const cx = 20.0 + Math.cos(ang) * radius;
        const cz = -10.0 + Math.sin(ang) * radius;
        const cy = 14.5 - p * 1.8;
        dir.setCamera([cx, cy, cz], [16.5, 10.2, -10.5], 52);
      }

      window.__stepVirtualFrame(dtMs);
    },
    { frameIdx: frame, s: sec, dtMs: DT_MS }
  );

  const jpegBuf = await page.screenshot({ type: 'jpeg', quality: 92 });
  await writeFrameToFfmpeg(jpegBuf);

  if (frame === Math.round(2.4 * FPS)) {
    const png1 = await page.screenshot({ type: 'png' });
    await writeFile(shot1Path, png1);
    const coverBuf = await page.screenshot({ type: 'jpeg', quality: 88 });
    await writeFile(coverOutPath, coverBuf);
    console.log(`Saved shot-1.png & cover.jpg at s=${sec.toFixed(2)}s`);
  }
  if (frame === Math.round(7.2 * FPS)) {
    const png2 = await page.screenshot({ type: 'png' });
    await writeFile(shot2Path, png2);
    console.log(`Saved shot-2.png at s=${sec.toFixed(2)}s`);
  }
  if (frame === Math.round(11.2 * FPS)) {
    const png3 = await page.screenshot({ type: 'png' });
    await writeFile(shot3Path, png3);
    console.log(`Saved shot-3.png at s=${sec.toFixed(2)}s`);
  }

  if ((frame + 1) % 240 === 0 || frame === TOTAL_FRAMES - 1) {
    console.log(
      `Captured ${frame + 1}/${TOTAL_FRAMES} frames (${((frame + 1) / FPS).toFixed(1)}s)...`
    );
  }
}

ffmpeg.stdin.end();
const exitCode = await new Promise((res) => ffmpeg.on('close', res));
await browser.close();

if (exitCode !== 0) {
  throw new Error(`ffmpeg failed with exit code ${exitCode}:\n${ffmpegErr}`);
}
if (pageErrors.length > 0) {
  throw new Error(`Detected ${pageErrors.length} page/console errors:\n${pageErrors.join('\n')}`);
}
console.log(`Showcase video encoded successfully (0 page errors): ${videoOutPath}`);
