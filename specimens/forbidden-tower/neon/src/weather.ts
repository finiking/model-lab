import * as THREE from 'three';
import type { WeatherMode } from './types';

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface WeatherSystem {
  group: THREE.Group;
  applyClimate: (mode: WeatherMode) => void;
  update: (time: number, dt: number, mode: WeatherMode) => void;
}

export function createWeatherSystem(sprite: THREE.Texture): WeatherSystem {
  const group = new THREE.Group();
  const rand = seeded(2026);

  // =========================================================================
  // 1. DRIFTING WINTER SNOWFLAKES (紫禁飞雪) — soft matte twilight flakes, zero bloom whiteout!
  // =========================================================================
  const snowCount = 1350;
  const snowPos = new Float32Array(snowCount * 3);
  const snowPhase = new Float32Array(snowCount);
  const snowSpeed = new Float32Array(snowCount);

  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (rand() - 0.5) * 34 + 1.4;
    snowPos[i * 3 + 1] = rand() * 24 - 1.5;
    snowPos[i * 3 + 2] = (rand() - 0.5) * 34 + 1.4;
    snowPhase[i] = rand() * Math.PI * 2;
    snowSpeed[i] = 0.85 + rand() * 1.15;
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    map: sprite,
    color: new THREE.Color('#b8cbe0'),
    size: 0.24,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  // =========================================================================
  // 2. IMPERIAL GOLDEN SUNSET DUST MOTES (暮色金顶)
  // =========================================================================
  const moteCount = 320;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);

  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rand() - 0.5) * 26 + 1.0;
    motePos[i * 3 + 1] = rand() * 16 + 0.2;
    motePos[i * 3 + 2] = (rand() - 0.5) * 26 + 1.0;
    motePhase[i] = rand() * Math.PI * 2;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: sprite,
    color: new THREE.Color('#eab363'),
    size: 0.16,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.visible = false;
  motePoints.frustumCulled = false;
  group.add(motePoints);

  // =========================================================================
  // 3. FINE SILVER PALACE RAIN STREAKS (宫灯夜雨)
  // =========================================================================
  const rainCount = 1500;
  const rainPos = new Float32Array(rainCount * 6);
  const rainBase = new Float32Array(rainCount * 3);
  const rainSpeed = new Float32Array(rainCount);

  const streakDx = -0.14;
  const streakDy = -0.92;
  const streakDz = -0.10;

  for (let i = 0; i < rainCount; i++) {
    const x = (rand() - 0.5) * 32 + 1.4;
    const y = rand() * 25 - 1.5;
    const z = (rand() - 0.5) * 32 + 1.4;
    rainBase[i * 3] = x;
    rainBase[i * 3 + 1] = y;
    rainBase[i * 3 + 2] = z;
    rainSpeed[i] = 16.5 + rand() * 7.5;

    rainPos[i * 6] = x;
    rainPos[i * 6 + 1] = y;
    rainPos[i * 6 + 2] = z;
    rainPos[i * 6 + 3] = x + streakDx;
    rainPos[i * 6 + 4] = y + streakDy;
    rainPos[i * 6 + 5] = z + streakDz;
  }

  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#9abbe0'),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  rainLines.frustumCulled = false;
  group.add(rainLines);

  const applyClimate = (mode: WeatherMode) => {
    snowPoints.visible = mode === 'snow';
    motePoints.visible = mode === 'sunset';
    rainLines.visible = mode === 'rain';
  };

  const update = (time: number, dt: number, mode: WeatherMode) => {
    const step = Math.min(Math.max(dt, 0), 0.1);

    if (mode === 'snow') {
      const attr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < snowCount; i++) {
        const idx = i * 3;
        const ph = snowPhase[i];
        arr[idx] += (Math.sin(time * 0.75 + ph) * 0.42 - 0.18) * step;
        arr[idx + 1] -= snowSpeed[i] * step;
        arr[idx + 2] += Math.cos(time * 0.62 + ph * 1.3) * 0.34 * step;
        if (arr[idx + 1] < -1.4) {
          arr[idx + 1] = 22.5;
        }
        if (arr[idx] < -15.6) arr[idx] += 34;
        if (arr[idx] > 18.4) arr[idx] -= 34;
      }
      attr.needsUpdate = true;
    } else if (mode === 'sunset') {
      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        const idx = i * 3;
        const ph = motePhase[i];
        arr[idx] += Math.sin(time * 0.35 + ph) * 0.18 * step;
        arr[idx + 1] += Math.cos(time * 0.28 + ph) * 0.12 * step;
        arr[idx + 2] += Math.cos(time * 0.31 + ph) * 0.16 * step;
      }
      attr.needsUpdate = true;
    } else if (mode === 'rain') {
      const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < rainCount; i++) {
        const bIdx = i * 3;
        let x = rainBase[bIdx];
        let y = rainBase[bIdx + 1];
        let z = rainBase[bIdx + 2];

        const spd = rainSpeed[i];
        x += streakDx * spd * step;
        y -= spd * step;
        z += streakDz * spd * step;

        if (y < -1.3) {
          y = 23.5;
          x = ((i * 1.6180339) % 1) * 32 - 14.6;
          z = ((i * 2.7182818) % 1) * 32 - 14.6;
        }
        rainBase[bIdx] = x;
        rainBase[bIdx + 1] = y;
        rainBase[bIdx + 2] = z;

        const pIdx = i * 6;
        arr[pIdx] = x;
        arr[pIdx + 1] = y;
        arr[pIdx + 2] = z;
        arr[pIdx + 3] = x + streakDx * 1.15;
        arr[pIdx + 4] = y + streakDy * 1.15;
        arr[pIdx + 5] = z + streakDz * 1.15;
      }
      attr.needsUpdate = true;
    }
  };

  return { group, applyClimate, update };
}
