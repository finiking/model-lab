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
const videoOutPath = resolve('/Users/fini/workspace/codex/artifacts/hydrogen-brass-locomotive.mp4');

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
    `--window-size=${WIDTH},${HEIGHT}`,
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
await page.setViewportSize({ width: WIDTH, height: HEIGHT });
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
await page.waitForTimeout(500);

// Warm up 18 frames so Environment Lightformers, textures & shaders compile cleanly
for (let i = 0; i < 18; i++) {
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
      const dir = window.__locomotiveDirector;
      if (!dir) return;

      const lerp = (a, b, t) => a + (b - a) * t;
      const smooth = (t) => {
        const c = Math.max(0, Math.min(1, t));
        return c * c * (3 - 2 * c);
      };

      // Beat 1 (0.0s - 4.0s): Rainy Night Viaduct Sprint + Wheel Linkage Macro
      if (frameIdx === 0) {
        dir.setPreset('viaduct');
        dir.setExplode(0, true);
        dir.setSpeedScale(1.0);
        dir.setTheta(0.2);
        dir.setCameraPose([12.8, 3.15, 7.2], [1.8, 2.35, 0], true);
      }
      if (s > 0 && s < 2.1) {
        const p = smooth(s / 2.1);
        dir.setCameraPose(
          [lerp(12.8, 9.8, p), lerp(3.15, 2.55, p), lerp(7.2, 6.8, p)],
          [lerp(1.8, 1.4, p), lerp(2.35, 2.05, p), 0],
          false
        );
      }
      if (frameIdx === Math.round(2.1 * 60)) {
        // Glide down into Wheel-Linkage Macro along running gear
        dir.setPreset('macro');
        dir.setSpeedScale(0.65);
      }
      if (s >= 2.1 && s < 4.0) {
        const p = smooth((s - 2.1) / 1.9);
        dir.setCameraPose(
          [lerp(4.4, 2.35, p), lerp(1.52, 1.28, p), lerp(4.85, 4.45, p)],
          [lerp(2.4, 1.45, p), 1.04, 0.92],
          frameIdx === Math.round(2.1 * 60)
        );
      }

      // Beat 2 (4.0s - 9.5s): Studio Turntable Smooth Bullet-Time CAD Explode 0% -> 100%
      if (frameIdx === Math.round(4.0 * 60)) {
        dir.setPreset('studio');
        dir.setSpeedScale(1.0);
        dir.setExplode(0, true);
        dir.setCameraPose([10.4, 4.8, 11.2], [1.2, 2.05, 0], true);
      }
      if (s >= 4.0 && s < 9.5) {
        const expT = smooth((s - 4.25) / 3.85);
        dir.setExplode(expT, true);

        const orbitT = (s - 4.0) / 5.5;
        const yaw = 0.88 - orbitT * 0.42;
        const dist = lerp(15.2, 21.0, expT);
        dir.setCameraPose(
          [1.45 + Math.cos(yaw) * dist, lerp(4.8, 6.2, expT), Math.sin(yaw) * dist],
          [1.45, lerp(2.05, 2.45, expT), 0],
          false
        );
      }

      // Beat 3 (9.5s - 13.0s): X-Ray / Fire-Tube Macro Orbit
      if (frameIdx === Math.round(9.5 * 60)) {
        dir.setPreset('xray');
        dir.setSpeedScale(0.85);
      }
      if (s >= 9.5 && s < 13.0) {
        const p = smooth((s - 9.5) / 3.5);
        // Settle cleanly from 1.0 -> 0.24 so shell opens slightly & X-Ray shows gleaming copper fire-tubes
        dir.setExplode(lerp(1.0, 0.24, Math.min(1, p * 1.45)), true);
        const yaw = lerp(0.58, 1.18, p);
        const radius = lerp(11.4, 8.8, p);
        dir.setCameraPose(
          [1.2 + Math.cos(yaw) * radius, lerp(4.0, 3.35, p), Math.sin(yaw) * radius],
          [1.15, 2.55, 0],
          frameIdx === Math.round(9.5 * 60)
        );
      }

      // Beat 4 (13.0s - 16.0s): Magnetic Snap Reassembly & Full-Steam Sprint
      if (frameIdx === Math.round(13.0 * 60)) {
        dir.setPreset('studio');
        dir.setExplode(0, false); // Smooth snappy magnetic collapse!
        dir.setSpeedScale(1.0);
        dir.triggerWhistle(1800);
      }
      if (s >= 13.0) {
        const p = smooth((s - 13.0) / 3.0);
        const yaw = lerp(0.88, 0.42, p);
        const dist = lerp(12.8, 14.2, p);
        dir.setCameraPose(
          [1.4 + Math.cos(yaw) * dist, lerp(3.4, 3.8, p), Math.sin(yaw) * dist],
          [1.6, 2.1, 0],
          false
        );
      }

      window.__stepVirtualFrame(dtMs);
    },
    { frameIdx: frame, s: sec, dtMs: DT_MS }
  );

  const jpegBuf = await page.screenshot({ type: 'jpeg', quality: 92 });
  await writeFrameToFfmpeg(jpegBuf);

  if (frame === Math.round(2.9 * FPS)) {
    const png1 = await page.screenshot({ type: 'png' });
    await writeFile(shot1Path, png1);
    console.log(`Saved shot-1.png at s=${sec.toFixed(2)}s`);
  }
  if (frame === Math.round(8.6 * FPS)) {
    const png2 = await page.screenshot({ type: 'png' });
    await writeFile(shot2Path, png2);
    const coverBuf = await page.screenshot({ type: 'jpeg', quality: 88 });
    await writeFile(coverOutPath, coverBuf);
    console.log(`Saved shot-2.png & cover.jpg at s=${sec.toFixed(2)}s`);
  }
  if (frame === Math.round(11.6 * FPS)) {
    const png3 = await page.screenshot({ type: 'png' });
    await writeFile(shot3Path, png3);
    console.log(`Saved shot-3.png at s=${sec.toFixed(2)}s`);
  }

  if ((frame + 1) % 240 === 0 || frame === TOTAL_FRAMES - 1) {
    console.log(`Captured ${frame + 1}/${TOTAL_FRAMES} frames (${((frame + 1) / FPS).toFixed(1)}s)...`);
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
