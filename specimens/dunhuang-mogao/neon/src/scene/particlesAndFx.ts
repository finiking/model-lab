import * as THREE from 'three';
import type { WeatherMode } from '../types';

export interface ParticlesAndFx {
  root: THREE.Group;
  explodeGuidesGroup: THREE.Group;
  update: (t: number, dt: number, weather: WeatherMode, ceremonyIntensity: number, explodeProgress: number) => void;
}

function createSoftDotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function buildParticlesAndFx(incenseOrigin: THREE.Vector3): ParticlesAndFx {
  const root = new THREE.Group();
  root.name = 'ParticlesAndFxRoot';
  const dotTex = createSoftDotTexture();

  // =========================================================================
  // 1. GOLDEN GROTTO DUST MOTES (佛窟光柱微尘)
  // =========================================================================
  const moteCount = 240;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3 + 0] = -10.5 + Math.random() * 14.5;
    motePositions[i * 3 + 1] = 2.0 + Math.random() * 34.0;
    motePositions[i * 3 + 2] = -13.5 + Math.random() * 19.0;
    moteSeeds[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: dotTex,
    color: new THREE.Color('#f7cc78'),
    size: 0.42,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motesPoints = new THREE.Points(moteGeo, moteMat);
  root.add(motesPoints);

  // =========================================================================
  // 2. DRIFTING GOBI SAND WISPS (沙暴月夜流沙粒子)
  // =========================================================================
  const sandCount = 520;
  const sandPositions = new Float32Array(sandCount * 3);
  const sandSpeeds = new Float32Array(sandCount);
  for (let i = 0; i < sandCount; i++) {
    sandPositions[i * 3 + 0] = -36 + Math.random() * 72;
    sandPositions[i * 3 + 1] = 1.0 + Math.random() * 44;
    sandPositions[i * 3 + 2] = -24 + Math.random() * 50;
    sandSpeeds[i] = 4.5 + Math.random() * 6.5;
  }
  const sandGeo = new THREE.BufferGeometry();
  sandGeo.setAttribute('position', new THREE.BufferAttribute(sandPositions, 3));
  const sandMat = new THREE.PointsMaterial({
    map: dotTex,
    color: new THREE.Color('#c89c6a'),
    size: 0.46,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const sandPoints = new THREE.Points(sandGeo, sandMat);
  root.add(sandPoints);

  // =========================================================================
  // 3. DELICATE DESERT SNOWFLAKES (敦煌飞雪)
  // =========================================================================
  const snowCount = 720;
  const snowPositions = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3 + 0] = -36 + Math.random() * 72;
    snowPositions[i * 3 + 1] = 1.0 + Math.random() * 52;
    snowPositions[i * 3 + 2] = -26 + Math.random() * 54;
    snowSpeeds[i] = 1.6 + Math.random() * 2.2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = new THREE.PointsMaterial({
    map: dotTex,
    color: new THREE.Color('#dce6f0'),
    size: 0.42,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  root.add(snowPoints);

  // =========================================================================
  // 4. COURTYARD INCENSE SMOKE WISPS (香炉袅袅青烟)
  // =========================================================================
  const smokeCount = 32;
  const smokePositions = new Float32Array(smokeCount * 3);
  const smokePhase = new Float32Array(smokeCount);
  for (let i = 0; i < smokeCount; i++) {
    smokePhase[i] = i / smokeCount;
    smokePositions[i * 3 + 0] = incenseOrigin.x;
    smokePositions[i * 3 + 1] = incenseOrigin.y;
    smokePositions[i * 3 + 2] = incenseOrigin.z;
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
  const smokeMat = new THREE.PointsMaterial({
    map: dotTex,
    color: new THREE.Color('#d8cfc2'),
    size: 0.95,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  root.add(smokePoints);

  // =========================================================================
  // 5. WARM GOLD TECHNICAL EXPLODE AXES & GUIDE LINES (崖窟工程拆解金轴线)
  // =========================================================================
  const explodeGuidesGroup = new THREE.Group();
  explodeGuidesGroup.name = 'TechnicalExplodeAxes';
  explodeGuidesGroup.visible = false;

  const axisLineMat = new THREE.LineDashedMaterial({
    color: new THREE.Color('#e6bd72'),
    dashSize: 0.85,
    gapSize: 0.55,
    transparent: true,
    opacity: 0.82,
  });

  const addAxisLine = (p0: THREE.Vector3, p1: THREE.Vector3) => {
    const g = new THREE.BufferGeometry().setFromPoints([p0, p1]);
    const line = new THREE.Line(g, axisLineMat);
    line.computeLineDistances();
    explodeGuidesGroup.add(line);

    const dotGeo = new THREE.SphereGeometry(0.24, 8, 6);
    const dotMat = new THREE.MeshBasicMaterial({ color: '#f0ca7d' });
    const d0 = new THREE.Mesh(dotGeo, dotMat);
    d0.position.copy(p0);
    explodeGuidesGroup.add(d0);
    const d1 = new THREE.Mesh(dotGeo, dotMat);
    d1.position.copy(p1);
    explodeGuidesGroup.add(d1);
  };

  // Horizontal axes tying cliff anchors -> exploded Nine-Story Pavilion (+Z)
  addAxisLine(new THREE.Vector3(-9.8, 8.4, 2.0), new THREE.Vector3(-9.8, 8.4, 23.0));
  addAxisLine(new THREE.Vector3(2.2, 8.4, 2.0), new THREE.Vector3(2.2, 8.4, 23.0));
  addAxisLine(new THREE.Vector3(-7.8, 24.0, 2.0), new THREE.Vector3(-7.8, 24.0, 22.0));
  addAxisLine(new THREE.Vector3(0.2, 24.0, 2.0), new THREE.Vector3(0.2, 24.0, 22.0));

  // Vertical axes lifting stepped Flying Apsaras Caisson Ceiling & Cliff Roof (+Y)
  addAxisLine(new THREE.Vector3(-12.2, 38.4, -16.0), new THREE.Vector3(-12.2, 47.4, -16.0));
  addAxisLine(new THREE.Vector3(5.6, 38.4, -16.0), new THREE.Vector3(5.6, 47.4, -16.0));
  addAxisLine(new THREE.Vector3(5.6, 38.4, 1.5), new THREE.Vector3(5.6, 47.4, 1.5));

  // West walkways separation guide
  addAxisLine(new THREE.Vector3(-21.0, 13.4, 4.5), new THREE.Vector3(-25.5, 13.4, 12.2));

  root.add(explodeGuidesGroup);

  const update = (
    t: number,
    dt: number,
    weather: WeatherMode,
    ceremonyIntensity: number,
    explodeProgress: number
  ) => {
    // Update golden dust motes
    const mp = moteGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < moteCount; i++) {
      let y = mp.getY(i) + dt * (0.28 + ceremonyIntensity * 0.45);
      if (y > 36.5) y = 2.0;
      const x = mp.getX(i) + Math.sin(t * 0.7 + moteSeeds[i]) * dt * 0.25;
      mp.setXY(i, x, y);
    }
    mp.needsUpdate = true;
    moteMat.opacity =
      weather === 'sunset'
        ? 0.56 + ceremonyIntensity * 0.24
        : weather === 'night'
          ? 0.42 + ceremonyIntensity * 0.28
          : 0.34 + ceremonyIntensity * 0.22;

    // Update drifting Gobi sand wisps (night mode)
    const targetSandOp = weather === 'night' ? 0.36 : 0.0;
    sandMat.opacity = THREE.MathUtils.lerp(sandMat.opacity, targetSandOp, Math.min(1, dt * 4 + 0.12));
    if (sandMat.opacity > 0.01) {
      const sp = sandGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sandCount; i++) {
        let sx = sp.getX(i) + sandSpeeds[i] * dt;
        let sy = sp.getY(i) + Math.sin(t * 1.4 + i) * dt * 0.6;
        if (sx > 36) sx = -36;
        if (sy < 0.8) sy = 42;
        if (sy > 45) sy = 1.5;
        sp.setXY(i, sx, sy);
      }
      sp.needsUpdate = true;
    }

    // Update desert snowflakes (snow mode)
    const targetSnowOp = weather === 'snow' ? 0.68 : 0.0;
    snowMat.opacity = THREE.MathUtils.lerp(snowMat.opacity, targetSnowOp, Math.min(1, dt * 4 + 0.12));
    if (snowMat.opacity > 0.01) {
      const np = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let nx = np.getX(i) + Math.sin(t * 0.9 + i * 0.37) * dt * 0.9 + dt * 0.55;
        let ny = np.getY(i) - snowSpeeds[i] * dt;
        if (ny < 0.4) ny = 52;
        if (nx > 36) nx = -36;
        np.setXY(i, nx, ny);
      }
      np.needsUpdate = true;
    }

    // Update incense smoke wisps
    const sm = smokeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < smokeCount; i++) {
      const p = (smokePhase[i] + t * 0.14) % 1.0;
      const sx = incenseOrigin.x + Math.sin(t * 1.3 + p * 6.0) * (0.2 + p * 0.95);
      const sy = incenseOrigin.y + p * 6.8;
      const sz = incenseOrigin.z + Math.cos(t * 1.1 + p * 5.0) * (0.15 + p * 0.65);
      sm.setXYZ(i, sx, sy, sz);
    }
    sm.needsUpdate = true;

    // Update CAD explode guide axes visibility
    explodeGuidesGroup.visible = explodeProgress > 0.05;
    axisLineMat.opacity = Math.min(0.82, explodeProgress * 0.95);
  };

  return {
    root,
    explodeGuidesGroup,
    update,
  };
}
