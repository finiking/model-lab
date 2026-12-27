import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');
const outPath = process.argv[2]
  ? resolve(process.argv[2])
  : resolve(projectRoot, 'qa/chongqing-audio-24s.wav');

const SAMPLE_RATE = 48000;
const DURATION_SEC = 24.0;
const NUM_SAMPLES = Math.round(SAMPLE_RATE * DURATION_SEC);

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Allocate stereo dry + reverb send buffers
const dryL = new Float64Array(NUM_SAMPLES);
const dryR = new Float64Array(NUM_SAMPLES);
const revInL = new Float64Array(NUM_SAMPLES);
const revInR = new Float64Array(NUM_SAMPLES);

// =========================================================================
// 1. COZY SOFT RAIN-ON-TILES BED (Stereo Pink/Brown Noise + Tile Patter)
//    Dynamically shapes cleanly across 24s 5-Act Cinema arc:
//    - Act I & II (0..10.2s): Lush cozy rainy Chongqing night
//    - Act IIIa (10.2..13.5s): 江城晴午 sunlit mist (rain smoothly ducks to gentle breeze)
//    - Act IIIb (13.5..16.8s): 山城初雪 cozy soft snowfall whisper
//    - Act IV & V (16.8..24.0s): Explode cutaway & rainy night hero finale
// =========================================================================
{
  const randL = mulberry32(198601);
  const randR = mulberry32(198602);
  let b0L = 0, b1L = 0, b2L = 0, b3L = 0, b4L = 0, b5L = 0;
  let b0R = 0, b1R = 0, b2R = 0, b3R = 0, b4R = 0, b5R = 0;
  let lp1L = 0, lp2L = 0, hpL = 0;
  let lp1R = 0, lp2R = 0, hpR = 0;

  for (let i = 0; i < NUM_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;

    // Smooth climate envelope for rain intensity & warmth cutoff
    const dayDuck = smoothstep(9.8, 11.0, t) * (1 - smoothstep(13.2, 14.4, t));
    const snowSoft = smoothstep(13.2, 14.4, t) * (1 - smoothstep(16.6, 17.8, t));
    const rainAmp = 0.255 * (1 - dayDuck * 0.72 - snowSoft * 0.54);
    const cutoffHz = 910 - dayDuck * 320 - snowSoft * 380;
    const alpha = clamp((2 * Math.PI * cutoffHz) / (SAMPLE_RATE + 2 * Math.PI * cutoffHz), 0.01, 0.4);
    const hpAlpha = (2 * Math.PI * 125) / (SAMPLE_RATE + 2 * Math.PI * 125);

    const wL = randL() * 2 - 1;
    b0L = 0.99886 * b0L + wL * 0.0555179;
    b1L = 0.99332 * b1L + wL * 0.0750759;
    b2L = 0.96900 * b2L + wL * 0.1538520;
    b3L = 0.86650 * b3L + wL * 0.3104856;
    b4L = 0.55000 * b4L + wL * 0.5329522;
    b5L = -0.7616 * b5L - wL * 0.0168980;
    const pinkL = (b0L + b1L + b2L + b3L + b4L + b5L + wL * 0.1) * 0.14;
    hpL += hpAlpha * (pinkL - hpL);
    const bandL = pinkL - hpL;
    lp1L += alpha * (bandL - lp1L);
    lp2L += alpha * (lp1L - lp2L);

    const wR = randR() * 2 - 1;
    b0R = 0.99886 * b0R + wR * 0.0555179;
    b1R = 0.99332 * b1R + wR * 0.0750759;
    b2R = 0.96900 * b2R + wR * 0.1538520;
    b3R = 0.86650 * b3R + wR * 0.3104856;
    b4R = 0.55000 * b4R + wR * 0.5329522;
    b5R = -0.7616 * b5R - wR * 0.0168980;
    const pinkR = (b0R + b1R + b2R + b3R + b4R + b5R + wR * 0.1) * 0.14;
    hpR += hpAlpha * (pinkR - hpR);
    const bandR = pinkR - hpR;
    lp1R += alpha * (bandR - lp1R);
    lp2R += alpha * (lp1R - lp2R);

    // Gentle breeze swell modulation
    const swell = 0.88 + 0.12 * Math.sin(t * 0.55);
    dryL[i] += lp2L * rainAmp * swell;
    dryR[i] += lp2R * rainAmp * swell;
  }

  // Delicate rain-on-tiles water droplet patter (only during rain acts!)
  const dropRand = mulberry32(404404);
  for (let d = 0; d < 140; d++) {
    const dt = dropRand() * 23.4 + 0.2;
    if (dt > 10.2 && dt < 17.0) continue; // skip during daylight/snow
    const startIdx = Math.floor(dt * SAMPLE_RATE);
    const durSamples = Math.floor((0.025 + dropRand() * 0.035) * SAMPLE_RATE);
    const baseFreq = 680 + dropRand() * 640;
    const amp = 0.016 + dropRand() * 0.02;
    const pan = dropRand();
    for (let k = 0; k < durSamples && startIdx + k < NUM_SAMPLES; k++) {
      const u = k / durSamples;
      const env = Math.sin(Math.PI * Math.pow(u, 0.35)) * Math.exp(-u * 4.5);
      const f = baseFreq * (1 + u * 0.34);
      const sig = Math.sin(2 * Math.PI * f * (k / SAMPLE_RATE)) * env * amp;
      dryL[startIdx + k] += sig * (1 - pan * 0.65);
      dryR[startIdx + k] += sig * (0.35 + pan * 0.65);
    }
  }
}

// =========================================================================
// 2. WARM CHINESE PENTATONIC GUQIN + FELT-PIANO HYBRID (D Major / B Minor)
//    Peaceful, cinematic, resonant, ZERO harsh transients or metallic chimes
// =========================================================================
function addGuqinFeltNote(startSec, freq, durSec, vel, pan, isGuqin = false) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const totalSamples = Math.floor(durSec * SAMPLE_RATE);
  const gainL = Math.cos(pan * Math.PI * 0.5);
  const gainR = Math.sin(pan * Math.PI * 0.5);
  let phase1 = 0;
  let phase2 = 0;
  let phase3 = 0;

  for (let k = 0; k < totalSamples && startIdx + k < NUM_SAMPLES; k++) {
    const t = k / SAMPLE_RATE;
    const attackTime = isGuqin ? 0.016 : 0.042;
    const attack = t < attackTime ? t / attackTime : 1.0;
    const decayRate = isGuqin ? 1.85 / durSec : 2.35 / durSec;
    const env = attack * Math.exp(-t * decayRate) * (1 - smoothstep(durSec * 0.82, durSec, t));

    // Authentic subtle guqin pitch glide on onset + gentle vibrato
    const slide = isGuqin ? 1.0 - 0.032 * Math.exp(-t * 24.0) : 1.0;
    const vib = isGuqin && t > 0.25 ? 1.0 + 0.0025 * Math.sin((t - 0.25) * 28.0) : 1.0;
    const f = freq * slide * vib;

    phase1 += (2 * Math.PI * f) / SAMPLE_RATE;
    phase2 += (2 * Math.PI * f * 2.0) / SAMPLE_RATE;
    phase3 += (2 * Math.PI * f * 3.0) / SAMPLE_RATE;

    // Warm felt-damped harmonic decay (upper harmonics fade faster than fundamental)
    const h2 = Math.exp(-t * 3.2) * (isGuqin ? 0.28 : 0.14);
    const h3 = Math.exp(-t * 5.8) * (isGuqin ? 0.11 : 0.04);

    const sample = (Math.sin(phase1) * 0.84 + Math.sin(phase2) * h2 + Math.sin(phase3) * h3) * env * vel;
    const idx = startIdx + k;
    dryL[idx] += sample * gainL * 0.72;
    dryR[idx] += sample * gainR * 0.72;
    revInL[idx] += sample * gainL * 0.55;
    revInR[idx] += sample * gainR * 0.55;
  }
}

// Warm Felt-Piano Pad Chords across 24s (Dmaj9 -> Bm7 -> Gmaj9 -> Asus2 -> Bm7 -> Dmaj9)
const chords = [
  { t: 0.4, notes: [146.83, 220.0, 293.66, 369.99, 440.0], dur: 4.4, vel: 0.068 }, // Dmaj9
  { t: 4.4, notes: [123.47, 185.0, 246.94, 329.63, 440.0], dur: 4.4, vel: 0.064 }, // Bm7add11
  { t: 8.4, notes: [196.0, 246.94, 293.66, 369.99, 440.0], dur: 4.4, vel: 0.066 }, // Gmaj9 (Daylight bloom)
  { t: 12.4, notes: [164.81, 220.0, 293.66, 329.63, 493.88], dur: 4.4, vel: 0.064 }, // Asus2/E (Snow warmth)
  { t: 16.4, notes: [123.47, 185.0, 293.66, 369.99, 440.0], dur: 4.2, vel: 0.066 }, // Bm7 (Explode)
  { t: 20.0, notes: [146.83, 220.0, 293.66, 369.99, 587.33], dur: 4.0, vel: 0.070 }, // Dmaj9 Finale
];

for (const ch of chords) {
  ch.notes.forEach((f, idx) => {
    const pan = 0.25 + (idx / Math.max(1, ch.notes.length - 1)) * 0.5;
    addGuqinFeltNote(ch.t + idx * 0.07, f, ch.dur, ch.vel, pan, false);
  });
}

// Lyrical D-Major / B-Minor Pentatonic Guqin + Felt-Piano Melody across 24s
const melody = [
  [0.8, 587.33, 2.2, 0.145, 0.42, true],  // D5
  [2.1, 493.88, 1.8, 0.115, 0.56, false], // B4
  [3.1, 440.0, 2.3, 0.135, 0.46, true],   // A4
  [4.8, 369.99, 2.0, 0.125, 0.58, true],  // F#4
  [6.1, 329.63, 1.7, 0.11, 0.44, false],  // E4
  [7.2, 440.0, 2.1, 0.13, 0.52, true],    // A4
  [8.8, 587.33, 1.9, 0.135, 0.38, false], // D5
  [10.0, 659.25, 2.5, 0.145, 0.58, true], // E5 (Daylight lift)
  [11.7, 739.99, 2.2, 0.13, 0.45, true],  // F#5
  [13.3, 659.25, 1.8, 0.12, 0.54, false], // E5
  [14.5, 587.33, 2.4, 0.14, 0.42, true],  // D5 (Snow hush)
  [16.2, 493.88, 2.1, 0.125, 0.58, false],// B4
  [17.5, 440.0, 2.3, 0.135, 0.48, true],  // A4 (Explode reveal)
  [19.0, 587.33, 1.9, 0.13, 0.42, false], // D5
  [20.2, 659.25, 2.2, 0.135, 0.55, true], // E5
  [21.4, 587.33, 2.4, 0.145, 0.50, true], // D5 (Peaceful resolve)
];

for (const [t, f, dur, vel, pan, guqin] of melody) {
  addGuqinFeltNote(t, f, dur, vel, pan, guqin);
}

// =========================================================================
// 3. AUTHENTIC CHONGQING TRANSIT MOTIFS
//    - Subtle low monorail rubber-tire glide hum (~112 Hz)
//    - Warm distant bronze Yangtze cableway bell (~520 Hz)
//    - Gentle warm subway arrival marimba triad (E5 -> C#5 -> A4)
// =========================================================================
// 3A. Monorail glide swells (Act I pass & Act IV/V pass)
{
  const swells = [
    { center: 3.6, width: 2.8, amp: 0.036 },
    { center: 18.8, width: 3.2, amp: 0.032 },
  ];
  for (let i = 0; i < NUM_SAMPLES; i++) {
    const t = i / SAMPLE_RATE;
    let env = 0;
    for (const sw of swells) {
      const d = (t - sw.center) / sw.width;
      env += Math.exp(-d * d) * sw.amp;
    }
    if (env > 0.0002) {
      const hum = Math.sin(2 * Math.PI * 112 * t) * 0.72 + Math.sin(2 * Math.PI * 168 * t) * 0.28;
      dryL[i] += hum * env * 0.9;
      dryR[i] += hum * env * 1.05;
    }
  }
}

// 3B. Warm distant bronze Yangtze cableway bell (~520 Hz)
function addBronzeCablewayBell(startSec, amp = 0.072, pan = 0.62) {
  const startIdx = Math.floor(startSec * SAMPLE_RATE);
  const durSamples = Math.floor(2.6 * SAMPLE_RATE);
  const gL = Math.cos(pan * Math.PI * 0.5);
  const gR = Math.sin(pan * Math.PI * 0.5);
  const partials = [
    [520.0, 1.0, 1.35],
    [1044.0, 0.28, 2.4],
    [1562.0, 0.1, 4.2],
  ];
  for (let k = 0; k < durSamples && startIdx + k < NUM_SAMPLES; k++) {
    const t = k / SAMPLE_RATE;
    const attack = t < 0.012 ? t / 0.012 : 1.0;
    let s = 0;
    for (const [f, w, dec] of partials) {
      s += Math.sin(2 * Math.PI * f * t) * w * Math.exp(-t * dec);
    }
    const val = s * attack * amp;
    const idx = startIdx + k;
    dryL[idx] += val * gL * 0.55;
    dryR[idx] += val * gR * 0.55;
    revInL[idx] += val * gL * 0.65;
    revInR[idx] += val * gR * 0.65;
  }
}

addBronzeCablewayBell(2.55, 0.068, 0.64);
addBronzeCablewayBell(10.55, 0.056, 0.38);
addBronzeCablewayBell(21.1, 0.062, 0.54);

// 3C. Gentle warm subway arrival marimba triad (E5 -> C#5 -> A4)
function addSubwayArrivalTriad(startSec) {
  const freqs = [659.25, 554.37, 440.0];
  freqs.forEach((f, idx) => {
    addGuqinFeltNote(startSec + idx * 0.25, f, 1.15, 0.072, 0.34 + idx * 0.08, false);
  });
}

addSubwayArrivalTriad(5.35);
addSubwayArrivalTriad(17.9);

// =========================================================================
// 4. WARM ALLPASS-DIFFUSED DAMPED STEREO REVERB (Zero metallic comb artifacts)
// =========================================================================
function applyDampedComb(input, delaySamples, feedback, damp) {
  const out = new Float64Array(input.length);
  const buf = new Float64Array(delaySamples);
  let ptr = 0;
  let filterStore = 0;
  for (let i = 0; i < input.length; i++) {
    const delayed = buf[ptr];
    filterStore = delayed * (1 - damp) + filterStore * damp;
    buf[ptr] = input[i] + filterStore * feedback;
    out[i] = delayed;
    ptr++;
    if (ptr >= delaySamples) ptr = 0;
  }
  return out;
}

function applyAllpass(input, delaySamples, g) {
  const out = new Float64Array(input.length);
  const buf = new Float64Array(delaySamples);
  let ptr = 0;
  for (let i = 0; i < input.length; i++) {
    const bufOut = buf[ptr];
    const x = input[i];
    out[i] = -x * g + bufOut;
    buf[ptr] = x + bufOut * g;
    ptr++;
    if (ptr >= delaySamples) ptr = 0;
  }
  return out;
}

function processStereoReverb(inL, inR) {
  const combDelaysL = [1557, 1617, 1491, 1422];
  const combDelaysR = [1580, 1640, 1514, 1445];
  const wetL = new Float64Array(NUM_SAMPLES);
  const wetR = new Float64Array(NUM_SAMPLES);

  for (let c = 0; c < 4; c++) {
    const cL = applyDampedComb(inL, combDelaysL[c], 0.78, 0.42);
    const cR = applyDampedComb(inR, combDelaysR[c], 0.78, 0.42);
    for (let i = 0; i < NUM_SAMPLES; i++) {
      wetL[i] += cL[i] * 0.25;
      wetR[i] += cR[i] * 0.25;
    }
  }

  let diffL = applyAllpass(wetL, 225, 0.5);
  diffL = applyAllpass(diffL, 556, 0.5);
  let diffR = applyAllpass(wetR, 248, 0.5);
  diffR = applyAllpass(diffR, 579, 0.5);
  return [diffL, diffR];
}

const [wetL, wetR] = processStereoReverb(revInL, revInR);

// =========================================================================
// 5. MIX, WARM FADE IN/OUT & CALIBRATE TARGET RMS ~0.135, PEAK <= 0.85
// =========================================================================
const mixL = new Float64Array(NUM_SAMPLES);
const mixR = new Float64Array(NUM_SAMPLES);
let sumSq = 0;

for (let i = 0; i < NUM_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  const fadeIn = smoothstep(0.0, 0.45, t);
  const fadeOut = 1.0 - smoothstep(DURATION_SEC - 0.85, DURATION_SEC, t);
  const env = fadeIn * fadeOut;

  const sL = (dryL[i] + wetL[i] * 0.58) * env;
  const sR = (dryR[i] + wetR[i] * 0.58) * env;
  mixL[i] = sL;
  mixR[i] = sR;
  sumSq += sL * sL + sR * sR;
}

const rawRms = Math.sqrt(sumSq / (NUM_SAMPLES * 2));
const targetRms = 0.135;
const normGain = rawRms > 1e-6 ? targetRms / rawRms : 1.0;

// Soft-knee saturation + strict Peak <= 0.85 cap
let finalSumSq = 0;
let finalPeak = 0;
const pcm = Buffer.alloc(NUM_SAMPLES * 4); // 16-bit stereo

for (let i = 0; i < NUM_SAMPLES; i++) {
  let l = Math.tanh(mixL[i] * normGain * 1.15) * 0.84;
  let r = Math.tanh(mixR[i] * normGain * 1.15) * 0.84;
  l = clamp(l, -0.85, 0.85);
  r = clamp(r, -0.85, 0.85);

  finalSumSq += l * l + r * r;
  finalPeak = Math.max(finalPeak, Math.abs(l), Math.abs(r));

  pcm.writeInt16LE(Math.round(l * 32767), i * 4);
  pcm.writeInt16LE(Math.round(r * 32767), i * 4 + 2);
}

const finalRms = Math.sqrt(finalSumSq / (NUM_SAMPLES * 2));

// Write standard 44-byte RIFF/WAVE header + 16-bit stereo 48kHz PCM payload
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + pcm.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16); // PCM chunk size
header.writeUInt16LE(1, 20);  // PCM format
header.writeUInt16LE(2, 22);  // Stereo
header.writeUInt32LE(SAMPLE_RATE, 24);
header.writeUInt32LE(SAMPLE_RATE * 4, 28); // Byte rate
header.writeUInt16LE(4, 32);  // Block align
header.writeUInt16LE(16, 34); // Bits per sample
header.write('data', 36);
header.writeUInt32LE(pcm.length, 40);

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, Buffer.concat([header, pcm]));

console.log(
  `Rendered Chongqing 24.0s stereo audio: ${outPath} (${( (44 + pcm.length) / 1024 ).toFixed(1)} KB, RMS=${finalRms.toFixed(4)}, Peak=${finalPeak.toFixed(4)})`
);
