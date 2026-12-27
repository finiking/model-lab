import * as THREE from 'three';

export interface AtmosphereSystem {
  rainGroup: THREE.Group;
  steamGroup: THREE.Group;
  cadAxisGroup: THREE.Group;
  update: (dt: number, elapsed: number, rainStrength: number, windSlant: number, explodeProgress: number) => void;
}

export function buildAtmosphere(): AtmosphereSystem {
  // --- 1. Slanted Subtropical Rain Streaks (GPU LineSegments, zero GC) ---
  const rainGroup = new THREE.Group();
  rainGroup.name = 'SubtropicalRain';

  const DROP_COUNT = 1600;
  const positions = new Float32Array(DROP_COUNT * 2 * 3);
  const speeds = new Float32Array(DROP_COUNT);
  const baseX = new Float32Array(DROP_COUNT);
  const baseY = new Float32Array(DROP_COUNT);
  const baseZ = new Float32Array(DROP_COUNT);

  let s = 4291;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < DROP_COUNT; i++) {
    baseX[i] = (rand() - 0.5) * 32;
    baseY[i] = rand() * 25;
    baseZ[i] = (rand() - 0.5) * 32;
    speeds[i] = 15.0 + rand() * 11.0;
  }

  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: '#9ec4d8',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainGroup.add(rainLines);

  // --- 2. Rising Noodle-Cart Steam & Humid Alley Mist Wisps ---
  const steamGroup = new THREE.Group();
  steamGroup.name = 'NoodleSteamAndMist';

  const steamCanvas = document.createElement('canvas');
  steamCanvas.width = 64;
  steamCanvas.height = 64;
  const sCtx = steamCanvas.getContext('2d')!;
  const sg = sCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  sg.addColorStop(0, 'rgba(235, 224, 205, 0.55)');
  sg.addColorStop(0.5, 'rgba(210, 215, 220, 0.20)');
  sg.addColorStop(1, 'rgba(200, 210, 220, 0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 64, 64);
  const steamTex = new THREE.CanvasTexture(steamCanvas);

  const steamSprites: Array<{ sprite: THREE.Sprite; origin: THREE.Vector3; phase: number; speed: number; maxRise: number }> = [];
  const steamMatBase = new THREE.SpriteMaterial({
    map: steamTex,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });

  // 10 warm noodle cart steam wisps rising from (-1.56, 1.25, 7.25) + 6 temple incense wisps from (0, 0.9, -0.1)
  for (let i = 0; i < 16; i++) {
    const isTemple = i >= 10;
    const sp = new THREE.Sprite(steamMatBase.clone());
    const origin = isTemple
      ? new THREE.Vector3((rand() - 0.5) * 0.4, 0.92, -0.12 + (rand() - 0.5) * 0.3)
      : new THREE.Vector3(-1.55 + (rand() - 0.5) * 0.28, 1.22, 7.25 + (rand() - 0.5) * 0.28);
    sp.position.copy(origin);
    sp.scale.setScalar(0.55);
    steamGroup.add(sp);
    steamSprites.push({
      sprite: sp,
      origin,
      phase: rand(),
      speed: isTemple ? 0.22 + rand() * 0.12 : 0.34 + rand() * 0.18,
      maxRise: isTemple ? 2.4 : 2.1,
    });
  }

  // --- 3. Amber-Cyan Technical CAD Explode Guide Axes & Elevation Rings ---
  const cadAxisGroup = new THREE.Group();
  cadAxisGroup.name = 'CadExplodeAxes';
  cadAxisGroup.visible = false;

  const amberLineMat = new THREE.LineDashedMaterial({
    color: '#e8b054',
    dashSize: 0.35,
    gapSize: 0.22,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const cyanLineMat = new THREE.LineDashedMaterial({
    color: '#5ad2cc',
    dashSize: 0.30,
    gapSize: 0.20,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  // 4 vertical corner datum rails spanning from subterranean cutaway up through Kai Tak flight corridor
  const corners: Array<[number, number]> = [
    [-10.4, 10.4], [10.4, 10.4], [10.4, -10.4], [-10.4, -10.4],
  ];
  for (const [cx, cz] of corners) {
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(cx, -5.8, cz),
      new THREE.Vector3(cx, 22.8, cz),
    ]);
    const line = new THREE.Line(g, amberLineMat);
    line.computeLineDistances();
    cadAxisGroup.add(line);
  }

  // Horizontal tier datum frames (Flight Corridor, Rooftops, Ground Datum, Sub-Utility)
  const tierHeights = [-5.4, 0.0, 15.8, 22.0];
  for (let i = 0; i < tierHeights.length; i++) {
    const y = tierHeights[i];
    const r = i === 3 ? 11.4 : 10.8;
    const pts = [
      new THREE.Vector3(-r, y, -r),
      new THREE.Vector3(r, y, -r),
      new THREE.Vector3(r, y, r),
      new THREE.Vector3(-r, y, r),
      new THREE.Vector3(-r, y, -r),
    ];
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const frame = new THREE.Line(g, i % 2 === 0 ? cyanLineMat : amberLineMat);
    frame.computeLineDistances();
    cadAxisGroup.add(frame);
  }

  const update = (dt: number, elapsed: number, rainStrength: number, windSlant: number, explodeProgress: number) => {
    // Rain streaks (subtly softened in CAD explode view so architectural lines & callouts stay razor-clean)
    const effectiveRain = rainStrength * (1.0 - explodeProgress * 0.72);
    rainGroup.visible = effectiveRain > 0.02;
    if (rainGroup.visible) {
      rainMat.opacity = Math.min(0.36, 0.21 * effectiveRain);
      const streakLen = 0.52 + rainStrength * 0.36;
      const slantX = windSlant * streakLen;
      const slantZ = windSlant * 0.35 * streakLen;

      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;

      for (let i = 0; i < DROP_COUNT; i++) {
        baseY[i] -= speeds[i] * (0.75 + rainStrength * 0.55) * dt;
        baseX[i] -= speeds[i] * windSlant * 0.55 * dt;
        if (baseY[i] < -1.0) {
          baseY[i] += 25.5;
          baseX[i] = ((baseX[i] + 16) % 32 + 32) % 32 - 16;
        }
        const idx = i * 6;
        arr[idx] = baseX[i];
        arr[idx + 1] = baseY[i];
        arr[idx + 2] = baseZ[i];
        arr[idx + 3] = baseX[i] + slantX;
        arr[idx + 4] = baseY[i] + streakLen;
        arr[idx + 5] = baseZ[i] + slantZ;
      }
      posAttr.needsUpdate = true;
    }

    // Rising steam & temple incense wisps
    for (const sItem of steamSprites) {
      const life = (elapsed * sItem.speed + sItem.phase) % 1.0;
      const sway = Math.sin(elapsed * 1.8 + sItem.phase * 12.0) * (0.14 + windSlant * 0.4);
      sItem.sprite.position.set(
        sItem.origin.x + sway * life,
        sItem.origin.y + life * sItem.maxRise,
        sItem.origin.z + Math.cos(elapsed * 1.4 + sItem.phase * 8.0) * 0.08 * life
      );
      const scale = 0.32 + life * 0.85;
      sItem.sprite.scale.set(scale, scale, 1);
      (sItem.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(life * Math.PI) * 0.24;
    }

    // CAD explode guide axes
    cadAxisGroup.visible = explodeProgress > 0.03;
    if (cadAxisGroup.visible) {
      const op = Math.min(0.62, explodeProgress * 0.65);
      amberLineMat.opacity = op;
      cyanLineMat.opacity = op * 0.85;
    }
  };

  return { rainGroup, steamGroup, cadAxisGroup, update };
}
