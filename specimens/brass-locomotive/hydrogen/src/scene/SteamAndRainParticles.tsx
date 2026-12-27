import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { computeStaggeredExplode, SUB_ASSEMBLY_MAP } from '../cad/subAssemblies';
import { getLocomotiveMaterials } from '../cad/proceduralMaterials';
import { audioEngine } from '../audio/audioEngine';
import { useCad } from './CadContext';

const MAX_STEAM = 220;
const MAX_RAIN = 550;

interface SteamParticle {
  alive: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size0: number;
  size1: number;
  alpha0: number;
  warmth: number;
}

export const SteamAndRainParticles: React.FC = () => {
  const { preset, runtimeRef } = useCad();
  const materials = useMemo(() => getLocomotiveMaterials(), []);

  const particles = useMemo<SteamParticle[]>(
    () =>
      Array.from({ length: MAX_STEAM }, () => ({
        alive: false,
        age: 0,
        maxAge: 1,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size0: 0.3,
        size1: 2.0,
        alpha0: 0.6,
        warmth: 0,
      })),
    []
  );
  const cursorRef = useRef(0);

  const steamGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_STEAM * 3), 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(MAX_STEAM), 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(MAX_STEAM), 1));
    g.setAttribute('aWarmth', new THREE.BufferAttribute(new Float32Array(MAX_STEAM), 1));
    return g;
  }, []);

  const steamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uMap: { value: materials.steamSpriteTexture },
          uPixelRatio: { value: 1 },
          uTint: { value: new THREE.Color('#eef4fb') },
        },
        vertexShader: /* glsl */ `
          attribute float aSize;
          attribute float aAlpha;
          attribute float aWarmth;
          varying float vAlpha;
          varying float vWarmth;
          uniform float uPixelRatio;
          void main() {
            vAlpha = aAlpha;
            vWarmth = aWarmth;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = aSize * uPixelRatio * (340.0 / max(1.0, -mvPos.z));
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap;
          uniform vec3 uTint;
          varying float vAlpha;
          varying float vWarmth;
          void main() {
            vec4 tex = texture2D(uMap, gl_PointCoord);
            float alpha = tex.a * vAlpha;
            if (alpha < 0.005) discard;
            vec3 warmGlow = vec3(1.15, 0.62, 0.25);
            vec3 col = mix(uTint * tex.rgb, warmGlow, vWarmth);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    [materials]
  );

  // Rain line segments for Rainy Night Viaduct
  const rainState = useMemo(() => {
    const pos = new Float32Array(MAX_RAIN * 6);
    const seeds = new Float32Array(MAX_RAIN * 3);
    for (let i = 0; i < MAX_RAIN; i++) {
      seeds[i * 3] = (Math.random() - 0.5) * 24;
      seeds[i * 3 + 1] = Math.random() * 12;
      seeds[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { g, pos, seeds };
  }, []);

  const spawnSteam = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxAge: number,
    size0: number,
    size1: number,
    alpha0: number,
    warmth = 0
  ) => {
    const p = particles[cursorRef.current];
    cursorRef.current = (cursorRef.current + 1) % MAX_STEAM;
    p.alive = true;
    p.age = 0;
    p.maxAge = maxAge;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.size0 = size0;
    p.size1 = size1;
    p.alpha0 = alpha0;
    p.warmth = warmth;
  };

  const safetySimmerAcc = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const rt = runtimeRef.current;
    const e = rt.explodeCurrent;

    // Exploded stack & cylinder positions so steam stays attached to brass fittings
    const stackMeta = SUB_ASSEMBLY_MAP.get('smokestack-chimney')!;
    const stackE = computeStaggeredExplode(e, stackMeta.explodeWindow);
    const stackX = 5.35 + stackMeta.explodeOffset[0] * stackE;
    const stackY = 4.60 + stackMeta.explodeOffset[1] * stackE;

    const whistleMeta = SUB_ASSEMBLY_MAP.get('brass-whistle-safety')!;
    const whistleE = computeStaggeredExplode(e, whistleMeta.explodeWindow);
    const whistleX = -1.70 + whistleMeta.explodeOffset[0] * whistleE;
    const whistleY = 4.25 + whistleMeta.explodeOffset[1] * whistleE;

    const cylRMeta = SUB_ASSEMBLY_MAP.get('cylinder-heads-right')!;
    const cylRE = computeStaggeredExplode(e, cylRMeta.explodeWindow);
    const cylLMeta = SUB_ASSEMBLY_MAP.get('cylinder-heads-left')!;
    const cylLE = computeStaggeredExplode(e, cylLMeta.explodeWindow);

    // Trigger 4 synchronized chuffs per wheel revolution (at each PI/2 crossing)
    const chuffIndex = Math.floor(rt.theta / (Math.PI / 2));
    if (chuffIndex !== rt.lastChuffIndex && rt.speedScale > 0.01) {
      rt.lastChuffIndex = chuffIndex;
      rt.chuffCount += 1;
      audioEngine.triggerChuff(e > 0.4 ? 0.45 : 1.0, rt.speedScale);

      // Billowing chuff burst from smokestack
      const puffCount = preset === 'viaduct' ? 7 : 5;
      for (let i = 0; i < puffCount; i++) {
        spawnSteam(
          stackX + (Math.random() - 0.5) * 0.18,
          stackY + Math.random() * 0.14,
          (Math.random() - 0.5) * 0.16,
          -2.4 - rt.speedScale * 3.8 + (Math.random() - 0.5) * 0.6,
          3.4 + Math.random() * 1.6,
          (Math.random() - 0.5) * 0.7,
          1.35 + Math.random() * 0.55,
          0.42,
          2.15 + Math.random() * 0.65,
          preset === 'viaduct' ? 0.78 : 0.62,
          preset === 'viaduct' ? 0.36 : 0.08
        );
      }

      // Cylinder drain cock hiss alternating sides on power strokes
      const emitRight = chuffIndex % 2 === 0;
      const sideSign = emitRight ? 1 : -1;
      const cylMeta = emitRight ? cylRMeta : cylLMeta;
      const cylE = emitRight ? cylRE : cylLE;
      const cx = 5.35 + cylMeta.explodeOffset[0] * cylE;
      const cy = 0.52 + cylMeta.explodeOffset[1] * cylE;
      const cz = sideSign * 1.12 + cylMeta.explodeOffset[2] * cylE;
      for (let j = 0; j < 6; j++) {
        spawnSteam(
          cx + (Math.random() - 0.5) * 0.45,
          cy,
          cz,
          -2.4 - rt.speedScale * 2.8,
          0.35 + Math.random() * 0.45,
          sideSign * (2.4 + Math.random() * 1.2),
          0.72 + Math.random() * 0.25,
          0.28,
          1.35,
          0.68,
          0
        );
      }
    }

    // Continuous subtle safety valve simmer + whistle plume
    safetySimmerAcc.current += dt;
    if (safetySimmerAcc.current > 0.04) {
      safetySimmerAcc.current = 0;
      if (rt.whistleTimer > 0) {
        spawnSteam(
          whistleX,
          whistleY,
          (Math.random() - 0.5) * 0.06,
          -2.5 - rt.speedScale * 3.2,
          5.2 + Math.random() * 1.1,
          (Math.random() - 0.5) * 0.3,
          0.85,
          0.18,
          1.15,
          0.72,
          0
        );
      } else if (e < 0.35) {
        spawnSteam(
          stackX,
          stackY,
          0,
          -1.8 - rt.speedScale * 2.8,
          1.6 + Math.random() * 0.6,
          (Math.random() - 0.5) * 0.25,
          1.1,
          0.24,
          1.25,
          0.22,
          preset === 'viaduct' ? 0.18 : 0
        );
      }
    }

    // Integrate particles into GPU buffer
    const posAttr = steamGeo.getAttribute('position') as THREE.BufferAttribute;
    const sizeAttr = steamGeo.getAttribute('aSize') as THREE.BufferAttribute;
    const alphaAttr = steamGeo.getAttribute('aAlpha') as THREE.BufferAttribute;
    const warmthAttr = steamGeo.getAttribute('aWarmth') as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const sizeArr = sizeAttr.array as Float32Array;
    const alphaArr = alphaAttr.array as Float32Array;
    const warmthArr = warmthAttr.array as Float32Array;

    const simDt = dt * Math.max(0.25, 0.35 + 0.65 * rt.speedScale);
    for (let i = 0; i < MAX_STEAM; i++) {
      const p = particles[i];
      if (!p.alive) {
        alphaArr[i] = 0;
        sizeArr[i] = 0;
        continue;
      }
      p.age += simDt;
      if (p.age >= p.maxAge) {
        p.alive = false;
        alphaArr[i] = 0;
        continue;
      }
      const life = p.age / p.maxAge;
      p.x += p.vx * simDt;
      p.y += p.vy * simDt;
      p.z += p.vz * simDt;
      // Buoyant drift & air drag
      p.vy *= 1 - 0.75 * simDt;
      p.vy += 0.42 * simDt;
      p.vx -= 0.45 * simDt;

      posArr[i * 3] = p.x;
      posArr[i * 3 + 1] = p.y;
      posArr[i * 3 + 2] = p.z;
      sizeArr[i] = THREE.MathUtils.lerp(p.size0, p.size1, Math.sqrt(life));
      alphaArr[i] = p.alpha0 * Math.sin(Math.min(1, life * 4.5) * (Math.PI / 2)) * Math.pow(1 - life, 1.35);
      warmthArr[i] = p.warmth * Math.max(0, 1 - life * 2.2);
    }
    posAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    warmthAttr.needsUpdate = true;

    steamMat.uniforms.uPixelRatio.value = state.gl.getPixelRatio();
    steamMat.uniforms.uTint.value.set(
      preset === 'viaduct' ? '#c8daf0' : preset === 'xray' ? '#92d8ff' : '#f2f5fa'
    );

    // Rainy Night Viaduct diagonal rain streaks
    if (preset === 'viaduct') {
      const rAttr = rainState.g.getAttribute('position') as THREE.BufferAttribute;
      const rArr = rainState.pos;
      const speedMul = 1.0 + rt.speedScale * 1.4;
      for (let i = 0; i < MAX_RAIN; i++) {
        let rx = rainState.seeds[i * 3] - state.clock.elapsedTime * 7.2 * speedMul;
        let ry = rainState.seeds[i * 3 + 1] - state.clock.elapsedTime * 15.5;
        const rz = rainState.seeds[i * 3 + 2];
        rx = ((rx % 24) + 24) % 24 - 11;
        ry = ((ry % 11) + 11) % 11 - 0.5;
        rArr[i * 6] = rx;
        rArr[i * 6 + 1] = ry;
        rArr[i * 6 + 2] = rz;
        rArr[i * 6 + 3] = rx - 0.28 * speedMul;
        rArr[i * 6 + 4] = ry - 0.65;
        rArr[i * 6 + 5] = rz;
      }
      rAttr.needsUpdate = true;
    }
  });

  return (
    <group>
      <points geometry={steamGeo} material={steamMat} frustumCulled={false} renderOrder={4} />
      {preset === 'viaduct' && (
        <lineSegments geometry={rainState.g} frustumCulled={false}>
          <lineBasicMaterial color="#9bc7ff" transparent opacity={0.34} />
        </lineSegments>
      )}
    </group>
  );
};
