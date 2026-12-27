import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ShipState, SimMode } from '../types';
import {
  MAX_ICE_SHARDS,
  MAX_SPRAY_PARTICLES,
  VoronoiIceEngine,
} from '../sim/voronoiIceEngine';
import { createSoftParticleTexture } from '../utils/proceduralTextures';
import { clamp, lerp } from '../utils/math';

interface PackIceRendererProps {
  shipRef: React.MutableRefObject<ShipState>;
  engine: VoronoiIceEngine;
  mode: SimMode;
}

const ICE_VERT = /* glsl */ `
  attribute vec4 aMeta; // [edgeDist, faceType (0=top,1=side,2=bot), shadeSeed, ridgeOrWet]
  #ifndef IS_BROKEN
  attribute float aStress;
  #endif

  uniform float uTime;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec4 vMeta;
  varying float vStress;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);

    #ifndef IS_BROKEN
      float swell = sin(wp.x * 0.09 + wp.z * 0.06 + uTime * 1.35) * 0.09
                  + cos(wp.x * -0.05 + wp.z * 0.12 + uTime * 1.05) * 0.06;
      wp.y += swell;
      vStress = aStress;
    #else
      vStress = 0.0;
    #endif

    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vMeta = aMeta;

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const ICE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uNight;
  uniform float uSurge;
  uniform float uIsBroken;
  uniform vec3 uSunDir;
  uniform vec3 uCameraPos;
  uniform vec3 uShipPos;

  // Dual sweeping bow searchlight cones in world space
  uniform vec3 uSpotPos1;
  uniform vec3 uSpotDir1;
  uniform vec3 uSpotPos2;
  uniform vec3 uSpotDir2;
  uniform float uSpotPower;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec4 vMeta;
  varying float vStress;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  vec3 evalSearchlight(vec3 pos, vec3 N, vec3 V, vec3 sPos, vec3 sDir, float power) {
    vec3 toFrag = pos - sPos;
    float dist = length(toFrag);
    if (dist > 140.0 || dist < 0.5) return vec3(0.0);
    vec3 L = toFrag / dist;
    float cosTheta = dot(L, sDir);
    float cone = smoothstep(0.912, 0.988, cosTheta);
    if (cone <= 0.001) return vec3(0.0);

    float atten = 1.0 / (1.0 + dist * 0.020 + dist * dist * 0.00050);
    float ndl = max(dot(N, -L), 0.0);
    float sss = pow(max(dot(L, -V), 0.0), 2.2) * 0.45 + 0.25;
    vec3 H = normalize(-L + V);
    float spec = pow(max(dot(N, H), 0.0), 48.0) * 0.90;

    vec3 xenonCol = vec3(0.85, 0.97, 1.0);
    return xenonCol * cone * atten * power * (ndl * 0.95 + sss * 0.68 + spec);
  }

  void main() {
    float edgeDist = vMeta.x;
    float faceType = vMeta.y; // 0 = top, 1 = 3D crystalline side wall, 2 = wet bottom
    float seed     = vMeta.z;
    float fourth   = vMeta.w; // ridgeFactor for intact, wetness for broken

    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCameraPos - vWorldPos);
    vec3 L = normalize(uSunDir);

    float grain1 = noise2(vWorldPos.xz * 1.8 + seed * 13.0);
    float grain2 = noise2(vWorldPos.xz * 7.5 - seed * 5.0);
    float micro = grain1 * 0.65 + grain2 * 0.35;

    vec3 snowTop   = mix(vec3(0.84, 0.92, 0.98), vec3(0.96, 0.99, 1.0), micro);
    vec3 rimBlue   = vec3(0.45, 0.78, 0.95);
    vec3 sideTop   = vec3(0.50, 0.84, 0.97);
    vec3 sideDeep  = vec3(0.11, 0.47, 0.68);
    vec3 wetBottom = vec3(0.08, 0.27, 0.42);

    vec3 albedo;
    float wetness = 0.08;

    if (faceType < 0.5) {
      float rimMask = 1.0 - smoothstep(0.0, 0.17, edgeDist);
      albedo = mix(snowTop, rimBlue, rimMask * 0.74);

      float ridgeAmt = uIsBroken < 0.5 ? clamp(fourth, 0.0, 1.0) : 0.22;
      albedo = mix(albedo, vec3(0.52, 0.84, 0.97), ridgeAmt * 0.44 * (1.0 - grain1 * 0.45));
      wetness = uIsBroken > 0.5 ? clamp(fourth, 0.12, 0.88) * 0.48 : 0.08;
    } else if (faceType < 1.5) {
      albedo = mix(sideTop, sideDeep, clamp(edgeDist, 0.0, 1.0));
      wetness = 0.58;
    } else {
      albedo = wetBottom;
      wetness = 0.88;
    }

    albedo *= 0.93 + 0.11 * seed;

    float ndl = max(dot(N, L), 0.0);
    float wrap = max(dot(N, L) * 0.5 + 0.5, 0.0);

    vec3 duskSunCol = mix(vec3(1.0, 0.68, 0.36), vec3(0.92, 0.96, 1.0), uSurge * 0.65);
    vec3 duskAmbSky = mix(vec3(0.24, 0.40, 0.62), vec3(0.32, 0.46, 0.64), uSurge);
    vec3 nightAmb   = vec3(0.032, 0.082, 0.135);

    float auroraWave = 0.5 + 0.5 * sin(vWorldPos.x * 0.04 + vWorldPos.z * 0.03 + uTime * 0.65);
    vec3 auroraAmb = mix(vec3(0.05, 0.25, 0.18), vec3(0.13, 0.07, 0.23), auroraWave) * max(N.y * 0.6 + 0.4, 0.15);

    vec3 ambient = mix(duskAmbSky * (0.48 + 0.32 * max(N.y, -0.2)), nightAmb + auroraAmb, uNight);
    vec3 direct  = duskSunCol * (ndl * 0.92 + wrap * 0.22) * (1.0 - uNight * 0.94);

    float backLight = pow(max(dot(-L, V), 0.0), 3.0) * (1.0 - uNight * 0.85);
    float sideBoost = faceType > 0.5 ? 1.45 : (1.0 - smoothstep(0.0, 0.35, edgeDist));
    vec3 sss = vec3(0.18, 0.76, 0.96) * (backLight * 0.65 + wrap * 0.18) * sideBoost;

    vec3 H = normalize(L + V);
    float shininess = mix(28.0, 96.0, wetness);
    float spec = pow(max(dot(N, H), 0.0), shininess) * mix(0.18, 0.85, wetness) * (1.0 - uNight * 0.9);
    float sparkle = smoothstep(0.965, 0.998, hash12(floor(vWorldPos.xz * 18.0))) * ndl * (1.0 - uNight) * 0.75;

    vec3 color = albedo * (ambient + direct) + sss + duskSunCol * (spec + sparkle);

    if (uSpotPower > 0.01) {
      vec3 spot1 = evalSearchlight(vWorldPos, N, V, uSpotPos1, uSpotDir1, uSpotPower);
      vec3 spot2 = evalSearchlight(vWorldPos, N, V, uSpotPos2, uSpotDir2, uSpotPower);
      color += albedo * (spot1 + spot2) + vec3(0.22, 0.84, 1.0) * length(spot1 + spot2) * sideBoost * 0.25;
    }

    float shipDist = length(vWorldPos - (uShipPos + vec3(0.0, 4.5, 2.0)));
    if (shipDist < 26.0) {
      float hullGlow = pow(1.0 - shipDist / 26.0, 2.2);
      color += vec3(1.0, 0.58, 0.24) * hullGlow * (0.14 + uNight * 0.28);
    }

    if (vStress > 0.02) {
      float c1 = abs(noise2(vWorldPos.xz * 2.3 + seed * 9.0) - 0.5);
      float c2 = abs(noise2(vWorldPos.xz * 5.4 - seed * 4.0) - 0.5);
      float vein = smoothstep(0.085 * vStress, 0.005, min(c1, c2 * 1.15));
      float rimCrack = (1.0 - smoothstep(0.0, 0.14, edgeDist)) * vStress;
      vec3 crackCol = mix(vec3(0.35, 0.92, 1.0), vec3(1.0, 1.0, 1.0), vStress);
      color += crackCol * (vein * 1.35 + rimCrack * 0.85) * vStress;
    }

    float camDist = length(vWorldPos.xz - uCameraPos.xz);
    vec3 fogCol = mix(vec3(0.50, 0.48, 0.50), vec3(0.022, 0.062, 0.115), uNight);
    color = mix(color, fogCol, smoothstep(125.0, 285.0, camDist));

    gl_FragColor = vec4(color, 1.0);
  }
`;

const SNOW_COUNT = 700;

function makeIceUniforms(isBroken: number) {
  return {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uSurge: { value: 0 },
    uIsBroken: { value: isBroken },
    uSunDir: { value: new THREE.Vector3(0.65, 0.14, 0.74).normalize() },
    uCameraPos: { value: new THREE.Vector3() },
    uShipPos: { value: new THREE.Vector3() },
    uSpotPos1: { value: new THREE.Vector3() },
    uSpotDir1: { value: new THREE.Vector3(0, -0.2, 1) },
    uSpotPos2: { value: new THREE.Vector3() },
    uSpotDir2: { value: new THREE.Vector3(0, -0.2, 1) },
    uSpotPower: { value: 0.45 },
  };
}

export const PackIceRenderer: React.FC<PackIceRendererProps> = ({ shipRef, engine, mode }) => {
  const [, setChunkTick] = useState(0);
  const lastVersionRef = useRef(-1);

  const shardMeshRef = useRef<THREE.InstancedMesh>(null);
  const sprayMeshRef = useRef<THREE.InstancedMesh>(null);
  const snowGeoRef = useRef<THREE.BufferGeometry>(null);

  const softSpriteTex = useMemo(() => createSoftParticleTexture(), []);
  const shardGeo = useMemo(() => new THREE.DodecahedronGeometry(0.65, 0), []);
  const sprayPlaneGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);

  const snowPositions = useMemo(() => {
    const arr = new Float32Array(SNOW_COUNT * 3);
    for (let i = 0; i < SNOW_COUNT; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 110;
      arr[i * 3 + 1] = Math.random() * 34 + 0.5;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    return arr;
  }, []);

  const intactMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ICE_VERT,
        fragmentShader: ICE_FRAG,
        uniforms: makeIceUniforms(0.0),
      }),
    []
  );

  const brokenMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        defines: { IS_BROKEN: 1 },
        vertexShader: ICE_VERT,
        fragmentShader: ICE_FRAG,
        uniforms: makeIceUniforms(1.0),
      }),
    []
  );

  const dummyObj = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const shipMatrix = useMemo(() => new THREE.Matrix4(), []);
  const shipEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), []);
  const shipQuat = useMemo(() => new THREE.Quaternion(), []);
  const tmpVecA = useMemo(() => new THREE.Vector3(), []);
  const tmpVecB = useMemo(() => new THREE.Vector3(), []);

  useLayoutEffect(() => {
    if (sprayMeshRef.current) {
      const white = new THREE.Color(1, 1, 1);
      for (let i = 0; i < MAX_SPRAY_PARTICLES; i++) {
        sprayMeshRef.current.setColorAt(i, white);
      }
      if (sprayMeshRef.current.instanceColor) {
        sprayMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, []);

  useEffect(() => {
    setChunkTick(engine.chunksVersion);
  }, [engine]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const ship = shipRef.current;

    if (engine.chunksVersion !== lastVersionRef.current) {
      lastVersionRef.current = engine.chunksVersion;
      setChunkTick(engine.chunksVersion);
    }

    const rate = clamp(dt * 2.4, 0, 1);
    const nextNight = lerp(intactMaterial.uniforms.uNight.value, mode === 3 ? 1.0 : 0.0, rate);
    const nextSurge = lerp(intactMaterial.uniforms.uSurge.value, mode === 2 ? 1.0 : 0.0, rate);
    const nextSpotPow = lerp(
      intactMaterial.uniforms.uSpotPower.value,
      mode === 3 ? 2.85 : mode === 2 ? 0.65 : 0.35,
      rate
    );

    shipEuler.set(-ship.pitch, ship.heading, ship.roll, 'YXZ');
    shipQuat.setFromEuler(shipEuler);
    shipMatrix.compose(tmpVecA.set(ship.x, ship.heave, ship.z), shipQuat, tmpVecB.set(1, 1, 1));

    const sweepAmp = mode === 3 ? 0.62 : 0.32;
    const portYaw = Math.sin(t * 0.58) * sweepAmp - 0.14;
    const portPitch = -0.17 + Math.sin(t * 0.83 + 1.1) * 0.075;
    const stbdYaw = Math.sin(t * 0.51 + 2.2) * sweepAmp + 0.14;
    const stbdPitch = -0.16 + Math.cos(t * 0.76 + 0.4) * 0.075;

    for (const mat of [intactMaterial, brokenMaterial]) {
      const u = mat.uniforms;
      u.uTime.value = t;
      u.uNight.value = nextNight;
      u.uSurge.value = nextSurge;
      u.uSpotPower.value = nextSpotPow;
      u.uCameraPos.value.copy(state.camera.position);
      u.uShipPos.value.set(ship.x, ship.heave, ship.z);

      u.uSpotPos1.value.set(-2.35, 6.33, 17.6).applyMatrix4(shipMatrix);
      u.uSpotDir1.value
        .set(
          Math.sin(portYaw) * Math.cos(portPitch),
          Math.sin(portPitch),
          Math.cos(portYaw) * Math.cos(portPitch)
        )
        .transformDirection(shipMatrix)
        .normalize();

      u.uSpotPos2.value.set(2.35, 6.33, 17.6).applyMatrix4(shipMatrix);
      u.uSpotDir2.value
        .set(
          Math.sin(stbdYaw) * Math.cos(stbdPitch),
          Math.sin(stbdPitch),
          Math.cos(stbdYaw) * Math.cos(stbdPitch)
        )
        .transformDirection(shipMatrix)
        .normalize();
    }

    // Update Instanced 3D Tumbling Ice Shards
    if (shardMeshRef.current) {
      let count = 0;
      for (let i = 0; i < MAX_ICE_SHARDS; i++) {
        const s = engine.iceShards[i];
        if (!s.active) continue;
        const lifeFrac = 1 - s.age / s.maxAge;
        const fadeScale = clamp(lifeFrac * 1.4, 0.05, 1.0);

        dummyObj.position.set(s.x, s.y, s.z);
        dummyObj.rotation.set(s.rx, s.ry, s.rz);
        dummyObj.scale.set(s.scaleX * fadeScale, s.scaleY * fadeScale, s.scaleZ * fadeScale);
        dummyObj.updateMatrix();
        shardMeshRef.current.setMatrixAt(count, dummyObj.matrix);
        count++;
      }
      shardMeshRef.current.count = count;
      shardMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Update Billowing White Ice-Crush Spray & Stack Steam Billboards
    if (sprayMeshRef.current) {
      const camQuat = state.camera.quaternion;
      let count = 0;

      for (let i = 0; i < MAX_SPRAY_PARTICLES; i++) {
        const p = engine.sprayParticles[i];
        if (!p.active) continue;
        const u = p.age / p.maxAge;
        const env = Math.sin(u * Math.PI);

        dummyObj.position.set(p.x, p.y, p.z);
        dummyObj.quaternion.copy(camQuat);
        dummyObj.scale.setScalar(p.size * (0.45 + 0.65 * env));
        dummyObj.updateMatrix();
        sprayMeshRef.current.setMatrixAt(count, dummyObj.matrix);

        if (p.kind === 0) {
          const bright = (0.90 - nextNight * 0.42) * env;
          tmpColor.setRGB(bright * 0.92, bright * 0.97, bright * 1.04);
        } else {
          const bright = (0.50 - nextNight * 0.24) * env;
          tmpColor.setRGB(bright * 0.98, bright * 0.96, bright * 0.95);
        }
        sprayMeshRef.current.setColorAt(count, tmpColor);
        count++;
      }
      sprayMeshRef.current.count = count;
      sprayMeshRef.current.instanceMatrix.needsUpdate = true;
      if (sprayMeshRef.current.instanceColor) {
        sprayMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    // Drift Atmospheric Polar Snow / Diamond Dust around Ship
    if (snowGeoRef.current) {
      const posAttr = snowGeoRef.current.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const windSpeed = mode === 2 ? 12.0 : 5.5;
      for (let i = 0; i < SNOW_COUNT; i++) {
        const i3 = i * 3;
        arr[i3] += Math.sin(t * 0.7 + i) * 1.1 * dt;
        arr[i3 + 1] -= (1.8 + (i % 5) * 0.35) * dt;
        arr[i3 + 2] -= windSpeed * dt;

        const dx = arr[i3] - ship.x;
        const dz = arr[i3 + 2] - ship.z;
        if (dx > 55) arr[i3] -= 110;
        if (dx < -55) arr[i3] += 110;
        if (dz > 55) arr[i3 + 2] -= 110;
        if (dz < -55) arr[i3 + 2] += 110;
        if (arr[i3 + 1] < 0.4) arr[i3 + 1] += 34;
      }
      posAttr.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* 1. Seamless Intact Voronoi Pack-Ice Chunks */}
      {engine.chunkList.map((chunk) => (
        <mesh key={chunk.key} geometry={chunk.geometry} material={intactMaterial} />
      ))}

      {/* 2. Dynamic 3D Broken Ice Floes (Tilting on Hull & Bobbing in Open-Water Wake) */}
      <mesh geometry={engine.brokenGeometry} material={brokenMaterial} frustumCulled={false} />

      {/* 3. Instanced 3D Tumbling Crystalline Ice Shards */}
      <instancedMesh
        ref={shardMeshRef}
        args={[shardGeo, undefined, MAX_ICE_SHARDS]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#d8f3ff"
          emissive="#38bdf8"
          emissiveIntensity={mode === 3 ? 0.36 : 0.18}
          roughness={0.18}
          metalness={0.15}
        />
      </instancedMesh>

      {/* 4. White Ice-Crush Spray, Hull Mist & Twin Stack Steam */}
      <instancedMesh
        ref={sprayMeshRef}
        args={[sprayPlaneGeo, undefined, MAX_SPRAY_PARTICLES]}
        frustumCulled={false}
        renderOrder={10}
      >
        <meshBasicMaterial
          map={softSpriteTex}
          transparent
          opacity={0.72}
          depthWrite={false}
          blending={THREE.NormalBlending}
        />
      </instancedMesh>

      {/* 5. Drifting Polar Diamond-Dust / Snow Crystals */}
      <points frustumCulled={false} renderOrder={11}>
        <bufferGeometry ref={snowGeoRef}>
          <bufferAttribute attach="attributes-position" args={[snowPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={softSpriteTex}
          color={mode === 3 ? '#bfe8ff' : '#fff8f0'}
          size={mode === 2 ? 0.34 : 0.24}
          transparent
          opacity={mode === 3 ? 0.65 : 0.48}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
};
