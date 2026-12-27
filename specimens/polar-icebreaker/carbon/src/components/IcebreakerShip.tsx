import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ShipState, SimMode } from '../types';
import {
  createHelipadTexture,
  createHullTextures,
  createSuperstructureTextures,
} from '../utils/proceduralTextures';
import { clamp, lerp } from '../utils/math';

interface IcebreakerShipProps {
  shipRef: React.MutableRefObject<ShipState>;
  mode: SimMode;
}

interface HullStation {
  z: number;
  halfBeam: number;
  keelY: number;
  sheerY: number;
  flare: number;
}

const HULL_STATIONS: HullStation[] = [
  { z: -20.5, halfBeam: 2.9, keelY: -1.8, sheerY: 4.35, flare: 0.08 },
  { z: -18.5, halfBeam: 3.95, keelY: -2.6, sheerY: 4.30, flare: 0.10 },
  { z: -15.0, halfBeam: 4.65, keelY: -3.4, sheerY: 4.22, flare: 0.08 },
  { z: -11.0, halfBeam: 4.95, keelY: -3.75, sheerY: 4.18, flare: 0.06 },
  { z: -6.0, halfBeam: 5.02, keelY: -3.8, sheerY: 4.18, flare: 0.05 },
  { z: 0.0, halfBeam: 5.02, keelY: -3.8, sheerY: 4.20, flare: 0.05 },
  { z: 6.0, halfBeam: 5.00, keelY: -3.8, sheerY: 4.28, flare: 0.07 },
  { z: 10.5, halfBeam: 4.88, keelY: -3.65, sheerY: 4.42, flare: 0.12 },
  { z: 13.5, halfBeam: 4.42, keelY: -3.05, sheerY: 4.65, flare: 0.18 },
  { z: 16.0, halfBeam: 3.65, keelY: -2.10, sheerY: 4.90, flare: 0.24 },
  { z: 18.2, halfBeam: 2.58, keelY: -1.05, sheerY: 5.15, flare: 0.28 },
  { z: 19.8, halfBeam: 1.48, keelY: -0.22, sheerY: 5.34, flare: 0.30 },
  { z: 21.0, halfBeam: 0.58, keelY: 0.55, sheerY: 5.48, flare: 0.25 },
  { z: 21.55, halfBeam: 0.06, keelY: 1.45, sheerY: 5.56, flare: 0.10 },
];

/**
 * Builds the smooth lofted spoon-bow heavy icebreaker hull + main deck geometry.
 * Starboard uses UV v in [0.5, 1.0], Port uses UV v in [0.0, 0.5] so hull markings read cleanly on both sides!
 */
function buildLoftedHullAndDeck(): {
  hullGeo: THREE.BufferGeometry;
  deckGeo: THREE.BufferGeometry;
  bulwarkGeo: THREE.BufferGeometry;
} {
  const profileSteps = 9; // keel (0) -> bilge -> waterline -> topside -> sheer rail (8)
  const numStations = HULL_STATIONS.length;
  const zMin = HULL_STATIONS[0].z;
  const zMax = HULL_STATIONS[numStations - 1].z;

  const samplePoint = (st: HullStation, sIdx: number, side: 1 | -1): [number, number, number] => {
    const t = sIdx / (profileSteps - 1); // 0 = keel centerline, 1 = sheer rail
    let xFrac: number;
    let yFrac: number;

    if (t < 0.25) {
      // Flat/rounded ice-strengthened keel to bilge turn
      const u = t / 0.25;
      xFrac = u * 0.78;
      yFrac = u * u * 0.14;
    } else if (t < 0.62) {
      // Rounded ice-belt hull wall
      const u = (t - 0.25) / 0.37;
      xFrac = 0.78 + Math.sin(u * Math.PI * 0.5) * 0.22;
      yFrac = 0.14 + u * 0.46;
    } else {
      // Flared spoon bow / upper topside
      const u = (t - 0.62) / 0.38;
      xFrac = 1.0 + u * st.flare;
      yFrac = 0.60 + u * 0.40;
    }

    const x = side * st.halfBeam * xFrac;
    const y = lerp(st.keelY, st.sheerY, yFrac);
    return [x, y, st.z];
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Build Starboard (side = +1, v in [0.5, 1.0]) and Port (side = -1, v in [0.0, 0.5])
  for (const side of [1, -1] as const) {
    const baseVertex = positions.length / 3;

    for (let i = 0; i < numStations; i++) {
      const st = HULL_STATIONS[i];
      const normZ = (st.z - zMin) / (zMax - zMin); // 0 stern -> 1 bow
      // From -X (Starboard when facing +Z), bow (+Z) is on viewer's right -> u = normZ, v in [0.5..1.0]
      // From +X (Port when facing +Z), bow (+Z) is on viewer's left -> u = 1 - normZ, v in [0.0..0.5]
      const uCoord = side === -1 ? normZ : 1 - normZ;

      for (let j = 0; j < profileSteps; j++) {
        const [px, py, pz] = samplePoint(st, j, side);
        positions.push(px, py, pz);

        const vFrac = j / (profileSteps - 1); // 0 keel -> 1 sheer
        const vCoord = side === -1 ? 0.502 + vFrac * 0.496 : 0.002 + vFrac * 0.496;
        uvs.push(uCoord, vCoord);
      }
    }

    for (let i = 0; i < numStations - 1; i++) {
      for (let j = 0; j < profileSteps - 1; j++) {
        const a = baseVertex + i * profileSteps + j;
        const b = baseVertex + (i + 1) * profileSteps + j;
        const c = baseVertex + (i + 1) * profileSteps + (j + 1);
        const d = baseVertex + i * profileSteps + (j + 1);

        if (side === 1) {
          indices.push(a, d, c, a, c, b);
        } else {
          indices.push(a, b, c, a, c, d);
        }
      }
    }
  }

  // Close Stern Transom with classic polar icebreaker towing notch at z = -20.5!
  const sternSt = HULL_STATIONS[0];
  const transomBase = positions.length / 3;
  for (let j = 0; j < profileSteps; j++) {
    const [rx, ry, rz] = samplePoint(sternSt, j, 1);
    const [lx, ly, lz] = samplePoint(sternSt, j, -1);
    // Indent central towing notch slightly forward (+0.75m)
    positions.push(rx, ry, rz, 0, ry, rz + 0.75, lx, ly, lz);
    uvs.push(0.02, 0.75, 0.01, 0.75, 0.98, 0.25);
  }
  for (let j = 0; j < profileSteps - 1; j++) {
    const r0 = transomBase + j * 3;
    const c0 = r0 + 1;
    const l0 = r0 + 2;
    const r1 = r0 + 3;
    const c1 = r1 + 1;
    const l1 = r1 + 2;
    indices.push(r0, c1, r1, r0, c0, c1);
    indices.push(c0, l1, c1, c0, l0, l1);
  }

  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setIndex(indices);
  hullGeo.computeVertexNormals();

  // Build sealed Main Weather Deck matching exact sheer rail contour
  const deckPos: number[] = [];
  const deckIdx: number[] = [];
  for (let i = 0; i < numStations; i++) {
    const st = HULL_STATIONS[i];
    const [rx, ry, rz] = samplePoint(st, profileSteps - 1, 1);
    const [lx, ly, lz] = samplePoint(st, profileSteps - 1, -1);
    const cz = i === 0 ? rz + 0.75 : rz;
    deckPos.push(lx, ly - 0.05, lz, 0, ry + 0.06, cz, rx, ry - 0.05, rz);
  }
  for (let i = 0; i < numStations - 1; i++) {
    const l0 = i * 3;
    const c0 = l0 + 1;
    const r0 = l0 + 2;
    const l1 = l0 + 3;
    const c1 = l1 + 1;
    const r1 = l1 + 2;
    // +Y upward winding
    deckIdx.push(l0, l1, c1, l0, c1, c0);
    deckIdx.push(c0, c1, r1, c0, r1, r0);
  }
  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
  deckGeo.setIndex(deckIdx);
  deckGeo.computeVertexNormals();

  // Build raised Forecastle Bow Bulwark Shield (stations 7..13)
  const bulPos: number[] = [];
  const bulIdx: number[] = [];
  const startBul = 7;
  const bulCount = numStations - startBul;
  for (let k = 0; k < bulCount; k++) {
    const st = HULL_STATIONS[startBul + k];
    const [rx, ry, rz] = samplePoint(st, profileSteps - 1, 1);
    const [lx, ly, lz] = samplePoint(st, profileSteps - 1, -1);
    const h = 0.45 + (k / (bulCount - 1)) * 0.55;
    bulPos.push(rx, ry - 0.05, rz, rx * 0.97, ry + h, rz);
    bulPos.push(lx, ly - 0.05, lz, lx * 0.97, ly + h, lz);
  }
  for (let k = 0; k < bulCount - 1; k++) {
    const b0 = k * 4;
    const b1 = (k + 1) * 4;
    // Starboard outer + inner double-sided via DoubleSide material
    bulIdx.push(b0, b0 + 1, b1 + 1, b0, b1 + 1, b1);
    // Port bulwark
    bulIdx.push(b0 + 2, b1 + 3, b0 + 3, b0 + 2, b1 + 2, b1 + 3);
  }
  const bulwarkGeo = new THREE.BufferGeometry();
  bulwarkGeo.setAttribute('position', new THREE.Float32BufferAttribute(bulPos, 3));
  bulwarkGeo.setIndex(bulIdx);
  bulwarkGeo.computeVertexNormals();

  return { hullGeo, deckGeo, bulwarkGeo };
}

const VOLUMETRIC_BEAM_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const VOLUMETRIC_BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColor;

  varying vec3 vLocalPos;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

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

  void main() {
    // Cone generated along -Y (tip at y=0, mouth at y=-1) before rotation, or cylinder along +Z:
    // Here cylinder/cone runs along local Y in [-0.5 .. +0.5], where +0.5 is projector tip and -0.5 is far end!
    float distAlong = clamp(0.5 - vLocalPos.y, 0.0, 1.0);
    float axialFade = pow(1.0 - distAlong, 1.55) * smoothstep(0.0, 0.04, distAlong);

    // Soft grazing-angle Fresnel fade so cone edges never look hard
    float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.75);

    // Subtle polar ice-fog shaft striations & drifting crystal motes inside beam
    float angle = atan(vLocalPos.x, vLocalPos.z);
    float shafts = 0.72 + 0.28 * noise2(vec2(angle * 5.0 + uTime * 0.25, distAlong * 6.0 - uTime * 0.9));
    float motes = smoothstep(0.76, 0.98, noise2(vec2(angle * 16.0 - uTime * 0.6, distAlong * 22.0 + uTime * 1.4)));

    float alpha = axialFade * fresnel * shafts * uIntensity + motes * axialFade * fresnel * uIntensity * 0.45;
    gl_FragColor = vec4(uColor * (1.0 + (1.0 - distAlong) * 0.8), clamp(alpha, 0.0, 0.85));
  }
`;

export const IcebreakerShip: React.FC<IcebreakerShipProps> = ({ shipRef, mode }) => {
  const rootRef = useRef<THREE.Group>(null);
  const radarSRef = useRef<THREE.Group>(null);
  const radarXRef = useRef<THREE.Group>(null);
  const strobeMatRef = useRef<THREE.MeshBasicMaterial>(null);

  // Twin bow-mounted gimballing searchlight yokes & heads
  const portYawRef = useRef<THREE.Group>(null);
  const portPitchRef = useRef<THREE.Group>(null);
  const stbdYawRef = useRef<THREE.Group>(null);
  const stbdPitchRef = useRef<THREE.Group>(null);

  const portSpotRef = useRef<THREE.SpotLight>(null);
  const stbdSpotRef = useRef<THREE.SpotLight>(null);
  const portTarget = useMemo(() => new THREE.Object3D(), []);
  const stbdTarget = useMemo(() => new THREE.Object3D(), []);

  const { hullGeo, deckGeo, bulwarkGeo } = useMemo(() => buildLoftedHullAndDeck(), []);
  const hullTex = useMemo(() => createHullTextures(), []);
  const superTex = useMemo(() => createSuperstructureTextures(), []);
  const helipadTex = useMemo(() => createHelipadTexture(), []);

  const beamMatPort = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VOLUMETRIC_BEAM_VERT,
        fragmentShader: VOLUMETRIC_BEAM_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0.2 },
          uColor: { value: new THREE.Color('#d8f3ff') },
        },
      }),
    []
  );
  const beamMatStbd = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VOLUMETRIC_BEAM_VERT,
        fragmentShader: VOLUMETRIC_BEAM_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0.2 },
          uColor: { value: new THREE.Color('#e0f6ff') },
        },
      }),
    []
  );

  // Cone geometry normalized to height=1 (y in [-0.5..+0.5], apex near +0.5, wide base at -0.5)
  const outerConeGeo = useMemo(() => new THREE.CylinderGeometry(0.18, 9.2, 1.0, 32, 1, true), []);
  const innerConeGeo = useMemo(() => new THREE.CylinderGeometry(0.10, 4.4, 1.0, 24, 1, true), []);

  // Superstructure material ref for smooth night cabin glow intensification
  const superMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const ship = shipRef.current;

    if (rootRef.current) {
      rootRef.current.position.set(ship.x, ship.heave, ship.z);
      rootRef.current.rotation.order = 'YXZ';
      rootRef.current.rotation.y = ship.heading;
      // Note: around ship's local X axis (+X = starboard when facing +Z? Wait:
      // At heading=0, local +Z is world +Z, local +X is world +X!
      // Right-hand rule around +X rotates +Y toward +Z (bow DOWN), so bow UP is NEGATIVE rotation.x!)
      rootRef.current.rotation.x = -ship.pitch;
      rootRef.current.rotation.z = ship.roll;
    }

    // Spin marine radar arrays at authentic S-band and X-band RPMs
    if (radarSRef.current) radarSRef.current.rotation.y += dt * 2.5;
    if (radarXRef.current) radarXRef.current.rotation.y -= dt * 4.1;

    // Masthead anti-collision strobe pulse
    if (strobeMatRef.current) {
      const pulse = Math.pow(Math.max(0, Math.sin(t * 4.2)), 12);
      strobeMatRef.current.color.setRGB(1.0, 0.12 + pulse * 0.5, 0.08 + pulse * 0.3);
    }

    // Warm cabin window emissive intensity scales naturally with twilight vs polar night
    if (superMatRef.current) {
      const targetEmissive = mode === 3 ? 2.15 : mode === 1 ? 1.25 : 1.05;
      superMatRef.current.emissiveIntensity = lerp(
        superMatRef.current.emissiveIntensity,
        targetEmissive,
        clamp(dt * 3, 0, 1)
      );
    }

    // Gimballing twin bow searchlights sweeping across floating floes & jagged icebergs!
    const sweepAmp = mode === 3 ? 0.62 : 0.32;
    const portYaw = Math.sin(t * 0.58) * sweepAmp - 0.14;
    const portPitch = -0.17 + Math.sin(t * 0.83 + 1.1) * 0.075;

    const stbdYaw = Math.sin(t * 0.51 + 2.2) * sweepAmp + 0.14;
    const stbdPitch = -0.16 + Math.cos(t * 0.76 + 0.4) * 0.075;

    if (portYawRef.current) portYawRef.current.rotation.y = portYaw;
    if (portPitchRef.current) portPitchRef.current.rotation.x = -portPitch;
    if (stbdYawRef.current) stbdYawRef.current.rotation.y = stbdYaw;
    if (stbdPitchRef.current) stbdPitchRef.current.rotation.x = -stbdPitch;

    // Update SpotLight intensities & targets in local ship space
    const targetBeamVis = mode === 3 ? 0.44 : mode === 2 ? 0.15 : 0.11;
    const targetSpotPow = mode === 3 ? 620 : mode === 2 ? 150 : 95;

    beamMatPort.uniforms.uTime.value = t;
    beamMatStbd.uniforms.uTime.value = t + 7.3;
    beamMatPort.uniforms.uIntensity.value = lerp(beamMatPort.uniforms.uIntensity.value, targetBeamVis, clamp(dt * 3, 0, 1));
    beamMatStbd.uniforms.uIntensity.value = lerp(beamMatStbd.uniforms.uIntensity.value, targetBeamVis, clamp(dt * 3, 0, 1));

    const reach = 78;
    portTarget.position.set(
      -2.35 + Math.sin(portYaw) * reach,
      5.85 + Math.sin(portPitch) * reach,
      17.2 + Math.cos(portYaw) * reach
    );
    stbdTarget.position.set(
      2.35 + Math.sin(stbdYaw) * reach,
      5.85 + Math.sin(stbdPitch) * reach,
      17.2 + Math.cos(stbdYaw) * reach
    );

    if (portSpotRef.current) {
      portSpotRef.current.intensity = lerp(portSpotRef.current.intensity, targetSpotPow, clamp(dt * 3, 0, 1));
    }
    if (stbdSpotRef.current) {
      stbdSpotRef.current.intensity = lerp(stbdSpotRef.current.intensity, targetSpotPow, clamp(dt * 3, 0, 1));
    }
  });

  const craneAngles = { slew: -0.38, luff: 0.42 };

  return (
    <group ref={rootRef}>
      {/* SpotLight target anchors inside ship group */}
      <primitive object={portTarget} />
      <primitive object={stbdTarget} />

      {/* 1. LOFTED HEAVY RED & BLACK POLAR HULL + SPOON ICE-KNIFE BOW */}
      <mesh geometry={hullGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={hullTex.map}
          roughnessMap={hullTex.roughnessMap}
          metalness={0.28}
          roughness={0.65}
        />
      </mesh>

      {/* Main Anti-Skid Weather Deck */}
      <mesh geometry={deckGeo} receiveShadow>
        <meshStandardMaterial color="#2a3541" roughness={0.82} metalness={0.18} />
      </mesh>

      {/* Raised Red Forecastle Bulwark */}
      <mesh geometry={bulwarkGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#c9231b" roughness={0.5} metalness={0.25} side={THREE.DoubleSide} />
      </mesh>

      {/* Reinforced Submerged Steel Ice-Knife Stem Wedge under Spoon Bow */}
      <mesh position={[0, -1.15, 18.2]} rotation={[0.42, 0, 0]} castShadow>
        <boxGeometry args={[0.48, 1.65, 6.2]} />
        <meshStandardMaterial color="#151b23" metalness={0.65} roughness={0.35} />
      </mesh>

      {/* Twin Ice-Protected Stern Propeller Ducts & Rudder Skegs */}
      {[-2.15, 2.15].map((px, idx) => (
        <group key={`prop-${idx}`} position={[px, -2.35, -19.2]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.92, 0.98, 1.35, 18, 1, true]} />
            <meshStandardMaterial color="#182028" metalness={0.6} roughness={0.4} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.1, -0.95]}>
            <boxGeometry args={[0.24, 1.75, 1.25]} />
            <meshStandardMaterial color="#8f1914" metalness={0.4} roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Recessed Heavy Bower Anchors on Port & Starboard Bow */}
      {[-3.15, 3.15].map((ax, idx) => (
        <group
          key={`anchor-${idx}`}
          position={[ax, 3.55, 16.4]}
          rotation={[0.18, ax > 0 ? 0.42 : -0.42, ax > 0 ? -0.22 : 0.22]}
        >
          <mesh>
            <boxGeometry args={[0.28, 1.25, 0.28]} />
            <meshStandardMaterial color="#181f28" metalness={0.72} roughness={0.38} />
          </mesh>
          <mesh position={[0, -0.52, 0]}>
            <boxGeometry args={[0.95, 0.34, 0.36]} />
            <meshStandardMaterial color="#181f28" metalness={0.72} roughness={0.38} />
          </mesh>
        </group>
      ))}

      {/* Foredeck Breakwater Shield, Anchor Windlasses, Bollards & Forward Hatch */}
      <group position={[0, 4.32, 0]}>
        {/* V-shaped Ice/Wave Breakwater on Forecastle */}
        <mesh position={[-1.65, 0.42, 12.8]} rotation={[0, 0.38, 0]} castShadow>
          <boxGeometry args={[3.6, 0.85, 0.24]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.5} metalness={0.25} />
        </mesh>
        <mesh position={[1.65, 0.42, 12.8]} rotation={[0, -0.38, 0]} castShadow>
          <boxGeometry args={[3.6, 0.85, 0.24]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.5} metalness={0.25} />
        </mesh>

        {/* Twin Anchor Windlass Machinery */}
        {[-1.25, 1.25].map((wx, idx) => (
          <group key={`windlass-${idx}`} position={[wx, 0.38, 15.2]}>
            <mesh castShadow>
              <boxGeometry args={[1.05, 0.72, 1.35]} />
              <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.15, 0.4]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.36, 0.36, 1.28, 14]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
            </mesh>
          </group>
        ))}

        {/* Forward Cargo Coaming Hatch */}
        <mesh position={[0, 0.34, 9.6]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 0.68, 3.6]} />
          <meshStandardMaterial color="#991b1b" roughness={0.58} metalness={0.25} />
        </mesh>

        {/* Foremast with Forward Ice Spotter Nest */}
        <group position={[0, 0, 13.6]}>
          <mesh position={[0, 2.8, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.26, 5.6, 12]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.45} metalness={0.3} />
          </mesh>
          <mesh position={[0, 4.3, 0]}>
            <boxGeometry args={[1.8, 0.12, 0.55]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
          </mesh>
          {/* Forward white masthead light */}
          <mesh position={[0, 5.7, 0.12]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshBasicMaterial color="#fff7ed" />
          </mesh>
        </group>

        {/* Perimeter Deck Bollards */}
        {[-17.5, -13.5, -8.5, 8.5, 12.0, 15.8].map((bz, i) => (
          <React.Fragment key={`bollard-${i}`}>
            {[-4.3, 4.3].map((bx, j) => {
              const scaleX = Math.abs(bz) > 14 ? bx * 0.76 : bx;
              return (
                <mesh key={`b-${i}-${j}`} position={[scaleX, 0.24, bz]}>
                  <cylinderGeometry args={[0.12, 0.14, 0.48, 8]} />
                  <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.4} />
                </mesh>
              );
            })}
          </React.Fragment>
        ))}
      </group>

      {/* 2. TWIN BOW-MOUNTED GIMBALLING VOLUMETRIC SEARCHLIGHTS */}
      {[
        { x: -2.35, yawRef: portYawRef, pitchRef: portPitchRef, spotRef: portSpotRef, target: portTarget, mat: beamMatPort },
        { x: 2.35, yawRef: stbdYawRef, pitchRef: stbdPitchRef, spotRef: stbdSpotRef, target: stbdTarget, mat: beamMatStbd },
      ].map((light, idx) => (
        <group key={`bow-searchlight-${idx}`} position={[light.x, 5.05, 17.2]}>
          {/* Steel Forecastle Pedestal Tower */}
          <mesh position={[0, 0.42, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.34, 0.84, 12]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.42} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.86, 0]}>
            <cylinderGeometry args={[0.36, 0.36, 0.08, 14]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.35} />
          </mesh>

          {/* Azimuth Gimbal Yoke */}
          <group ref={light.yawRef} position={[0, 0.92, 0]}>
            <mesh position={[-0.28, 0.26, 0]}>
              <boxGeometry args={[0.08, 0.52, 0.16]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0.28, 0.26, 0]}>
              <boxGeometry args={[0.08, 0.52, 0.16]} />
              <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
            </mesh>

            {/* Elevation Gimbal Xenon Searchlight Drum */}
            <group ref={light.pitchRef} position={[0, 0.36, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.25, 0.28, 0.72, 18]} />
                <meshStandardMaterial color="#0f172a" metalness={0.65} roughness={0.32} />
              </mesh>
              {/* Silver Bezel Ring */}
              <mesh position={[0, 0, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.27, 0.27, 0.08, 18]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
              </mesh>
              {/* Blazing Xenon Arc Lens */}
              <mesh position={[0, 0, 0.405]}>
                <circleGeometry args={[0.23, 20]} />
                <meshBasicMaterial color="#effbff" />
              </mesh>

              {/* Outer & Inner Volumetric GLSL Searchlight Cones extending +82m along +Z */}
              <mesh
                geometry={outerConeGeo}
                material={light.mat}
                position={[0, 0, 41.4]}
                rotation={[-Math.PI / 2, 0, 0]}
                scale={[1, 82, 1]}
                renderOrder={12}
              />
              <mesh
                geometry={innerConeGeo}
                material={light.mat}
                position={[0, 0, 32.4]}
                rotation={[-Math.PI / 2, 0, 0]}
                scale={[1, 64, 1]}
                renderOrder={13}
              />
            </group>
          </group>

          {/* Real Dynamic SpotLight raking across 3D ice floes & icebergs */}
          <spotLight
            ref={light.spotRef}
            position={[0, 1.28, 0.45]}
            target={light.target}
            color="#d8f3ff"
            intensity={mode === 3 ? 620 : 110}
            distance={145}
            angle={0.34}
            penumbra={0.68}
            decay={1.45}
          />
        </group>
      ))}

      {/* 3. TIERED WHITE SUPERSTRUCTURE BRIDGE WITH WARM CABIN WINDOWS */}
      <group position={[0, 4.2, 0.8]}>
        {/* Tier 1: Main Accommodation Deckhouse */}
        <mesh position={[0, 1.15, -1.2]} castShadow receiveShadow>
          <boxGeometry args={[8.4, 2.3, 13.4]} />
          <meshStandardMaterial
            ref={superMatRef}
            map={superTex.map}
            emissiveMap={superTex.emissiveMap}
            emissive="#ff9e38"
            emissiveIntensity={1.25}
            roughness={0.48}
            metalness={0.15}
          />
        </mesh>

        {/* Tier 2: Officers' & Reactor Control Deck */}
        <mesh position={[0, 3.35, -0.8]} castShadow receiveShadow>
          <boxGeometry args={[7.5, 2.1, 10.8]} />
          <meshStandardMaterial
            map={superTex.map}
            emissiveMap={superTex.emissiveMap}
            emissive="#ff9e38"
            emissiveIntensity={mode === 3 ? 2.1 : 1.2}
            roughness={0.48}
            metalness={0.15}
          />
        </mesh>

        {/* Tier 3: Upper Command Deck */}
        <mesh position={[0, 5.3, -0.2]} castShadow receiveShadow>
          <boxGeometry args={[6.6, 1.85, 8.2]} />
          <meshStandardMaterial
            map={superTex.map}
            emissiveMap={superTex.emissiveMap}
            emissive="#ffa94d"
            emissiveIntensity={mode === 3 ? 2.1 : 1.2}
            roughness={0.46}
            metalness={0.15}
          />
        </mesh>

        {/* Tier 4: Full-Beam Enclosed Arctic Navigation Bridge + Overhanging Bridge Wings! */}
        <group position={[0, 7.1, 1.55]}>
          {/* Lower Bridge Apron (Polar Red Trim Band) */}
          <mesh position={[0, -0.48, 0]} castShadow>
            <boxGeometry args={[10.9, 0.72, 3.8]} />
            <meshStandardMaterial color="#cc241d" roughness={0.42} metalness={0.25} />
          </mesh>
          {/* White Bridge Bulkhead Core */}
          <mesh position={[0, 0.35, -0.25]} castShadow>
            <boxGeometry args={[10.7, 1.05, 3.2]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.4} metalness={0.2} />
          </mesh>
          {/* Slanted Panoramic Bridge Windows with Warm/Cyan Console Glow */}
          <mesh position={[0, 0.36, 1.42]} rotation={[-0.18, 0, 0]}>
            <boxGeometry args={[10.45, 0.86, 0.16]} />
            <meshStandardMaterial
              color="#0d2638"
              emissive={mode === 3 ? '#38bdf8' : '#f59e0b'}
              emissiveIntensity={mode === 3 ? 0.65 : 0.45}
              metalness={0.85}
              roughness={0.12}
            />
          </mesh>
          {/* Bridge Roof Visor Brow */}
          <mesh position={[0, 0.96, 0.15]} castShadow>
            <boxGeometry args={[11.1, 0.26, 4.2]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} metalness={0.2} />
          </mesh>

          {/* Port (+X, Red) and Starboard (-X, Green) Navigation Wing Lights */}
          <mesh position={[5.52, -0.15, 1.2]}>
            <sphereGeometry args={[0.16, 10, 10]} />
            <meshBasicMaterial color="#ff2a2a" />
          </mesh>
          <mesh position={[-5.52, -0.15, 1.2]}>
            <sphereGeometry args={[0.16, 10, 10]} />
            <meshBasicMaterial color="#10ff68" />
          </mesh>
        </group>

        {/* Warm Ambient Deck Spill Light from Lit Cabins */}
        <pointLight
          position={[0, 4.2, 5.2]}
          color="#ffaa44"
          intensity={mode === 3 ? 18 : 6}
          distance={22}
          decay={1.8}
        />

        {/* Enclosed International Orange Arctic Lifeboats on Davits (Port & Starboard) */}
        {[-4.35, 4.35].map((lx, idx) => (
          <group key={`lifeboat-${idx}`} position={[lx, 2.55, -2.6]}>
            <mesh castShadow>
              <capsuleGeometry args={[0.58, 2.4, 8, 14]} />
              <meshStandardMaterial color="#f95700" roughness={0.35} metalness={0.2} />
            </mesh>
            {/* White canopy stripe */}
            <mesh position={[0, 0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.42, 0.52, 2.1, 12]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.4} />
            </mesh>
            {/* Steel Davit Arms */}
            {[-1.1, 1.1].map((dz, j) => (
              <mesh key={`davit-${j}`} position={[lx > 0 ? -0.45 : 0.45, 0.4, dz]}>
                <boxGeometry args={[0.9, 1.35, 0.16]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.4} />
              </mesh>
            ))}
          </group>
        ))}

        {/* White Liferaft Canisters */}
        {[-4.05, 4.05].map((rx, idx) =>
          [2.2, 3.3].map((rz, j) => (
            <mesh
              key={`raft-${idx}-${j}`}
              position={[rx, 2.45, rz]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
            >
              <cylinderGeometry args={[0.28, 0.28, 0.82, 12]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.4} />
            </mesh>
          ))
        )}

        {/* Twin White Satcom Radome Spheres on Compass Deck */}
        {[-2.3, 2.3].map((sx, idx) => (
          <group key={`satcom-${idx}`} position={[sx, 8.65, 1.2]}>
            <mesh position={[0, -0.35, 0]}>
              <cylinderGeometry args={[0.22, 0.32, 0.5, 12]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
            </mesh>
            <mesh castShadow>
              <sphereGeometry args={[0.68, 18, 16]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.1} />
            </mesh>
          </group>
        ))}

        {/* 4. TWIN SMOKESTACKS / NUCLEAR REACTOR VENTS */}
        {[-2.0, 2.0].map((fx, idx) => (
          <group key={`funnel-${idx}`} position={[fx, 7.6, -5.1]} rotation={[-0.14, 0, 0]}>
            {/* Signal Red Lower Funnel Casing */}
            <mesh castShadow>
              <boxGeometry args={[1.45, 3.6, 2.5]} />
              <meshStandardMaterial color="#c9231b" roughness={0.44} metalness={0.25} />
            </mesh>
            {/* White Polar Band */}
            <mesh position={[0, 0.85, 0]}>
              <boxGeometry args={[1.5, 0.42, 2.55]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.4} />
            </mesh>
            {/* Matte Black Top Exhaust Cowl */}
            <mesh position={[0, 2.15, 0]} castShadow>
              <boxGeometry args={[1.48, 1.05, 2.52]} />
              <meshStandardMaterial color="#141a23" roughness={0.5} metalness={0.4} />
            </mesh>
            {/* Twin Reactor Vent / Auxiliary Uptake Pipes */}
            {[-0.45, 0.45].map((pz, pIdx) => (
              <mesh key={`pipe-${pIdx}`} position={[0, 2.85, pz]}>
                <cylinderGeometry args={[0.24, 0.26, 0.65, 12]} />
                <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.3} />
              </mesh>
            ))}
          </group>
        ))}

        {/* 5. MAIN LATTICE MAST & DUAL SPINNING MARINE RADAR ARRAYS */}
        <group position={[0, 8.2, 0.4]}>
          {/* Tapered Polar Mast Tower */}
          <mesh position={[0, 3.4, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.55, 6.8, 12]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.4} metalness={0.3} />
          </mesh>
          {/* Red Top Mast Section */}
          <mesh position={[0, 7.4, 0]} castShadow>
            <cylinderGeometry args={[0.10, 0.22, 1.8, 10]} />
            <meshStandardMaterial color="#dc2626" roughness={0.4} metalness={0.3} />
          </mesh>

          {/* Lower Yardarm + Platform */}
          <mesh position={[0, 4.2, 0.35]}>
            <boxGeometry args={[4.6, 0.14, 0.35]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
          </mesh>

          {/* Spinning S-Band Slotted Waveguide Radar Array */}
          <group position={[0, 4.65, 0.65]} ref={radarSRef}>
            <mesh>
              <cylinderGeometry args={[0.22, 0.26, 0.32, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.22, 0]} castShadow>
              <boxGeometry args={[3.35, 0.24, 0.32]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.2} />
            </mesh>
          </group>

          {/* Spinning X-Band Ice Navigation Radar Array */}
          <group position={[0, 6.35, 0.42]} ref={radarXRef}>
            <mesh>
              <cylinderGeometry args={[0.16, 0.20, 0.26, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.18, 0]} castShadow>
              <boxGeometry args={[2.15, 0.18, 0.24]} />
              <meshStandardMaterial color="#fb923c" roughness={0.35} metalness={0.2} />
            </mesh>
          </group>

          {/* Blinking Red Masthead Strobe */}
          <mesh position={[0, 8.45, 0]}>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshBasicMaterial ref={strobeMatRef} color="#ff2a1a" />
          </mesh>
        </group>
      </group>

      {/* 6. STERN HELICOPTER HANGAR, ARTICULATED DECK CRANE & LIT HELIPAD */}
      <group position={[0, 4.2, 0]}>
        {/* Helicopter Hangar Aft of Superstructure */}
        <mesh position={[0, 1.45, -9.2]} castShadow receiveShadow>
          <boxGeometry args={[5.8, 2.9, 5.2]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.48} metalness={0.2} />
        </mesh>
        {/* Ribbed Hangar Shutter Door + Warm Interior Strip Glow */}
        <mesh position={[0, 1.25, -11.82]}>
          <boxGeometry args={[3.8, 2.3, 0.12]} />
          <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.45} />
        </mesh>
        <mesh position={[0, 2.52, -11.86]}>
          <boxGeometry args={[3.6, 0.14, 0.12]} />
          <meshBasicMaterial color="#ffbb55" />
        </mesh>

        {/* Starboard Heavy Articulated Arctic Deck Crane */}
        <group position={[3.15, 0, -11.4]} rotation={[0, craneAngles.slew, 0]}>
          {/* Pedestal */}
          <mesh position={[0, 1.05, 0]} castShadow>
            <cylinderGeometry args={[0.48, 0.62, 2.1, 14]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.42} metalness={0.35} />
          </mesh>
          {/* Crane Operator Cab & Turret */}
          <mesh position={[0, 2.35, 0]} castShadow>
            <boxGeometry args={[1.25, 1.15, 1.35]} />
            <meshStandardMaterial color="#d97706" roughness={0.42} metalness={0.35} />
          </mesh>
          {/* Luffing Boom */}
          <group position={[0, 2.65, 0.2]} rotation={[-craneAngles.luff, 0, 0]}>
            <mesh position={[0, 0, -3.6]} castShadow>
              <boxGeometry args={[0.44, 0.52, 7.6]} />
              <meshStandardMaterial color="#fbbf24" roughness={0.4} metalness={0.35} />
            </mesh>
            {/* Hanging Steel Cable & Crane Hook */}
            <mesh position={[0, -1.55, -7.1]} rotation={[craneAngles.luff, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 2.8, 6]} />
              <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[0, -2.95, -7.1]} rotation={[craneAngles.luff, 0, 0]}>
              <boxGeometry args={[0.28, 0.36, 0.22]} />
              <meshStandardMaterial color="#dc2626" metalness={0.5} roughness={0.4} />
            </mesh>
          </group>
        </group>

        {/* Elevated Octagonal Stern Helipad + Perimeter Lights */}
        <group position={[0, 0.95, -16.0]}>
          {/* Steel Support Struts */}
          {[
            [-3.0, -2.4],
            [3.0, -2.4],
            [-3.2, 2.4],
            [3.2, 2.4],
          ].map(([sx, sz], idx) => (
            <mesh key={`hstrut-${idx}`} position={[sx, -0.5, sz]} castShadow>
              <cylinderGeometry args={[0.16, 0.20, 1.05, 8]} />
              <meshStandardMaterial color="#991b1b" metalness={0.45} roughness={0.5} />
            </mesh>
          ))}

          {/* Helipad Octagon / Beveled Platform */}
          <mesh rotation={[0, Math.PI / 8, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[4.65, 4.45, 0.28, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.65} />
          </mesh>

          {/* Crisp Top Helipad 'H' Deck Surface */}
          <mesh position={[0, 0.145, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[4.35, 8]} />
            <meshStandardMaterial map={helipadTex} roughness={0.78} metalness={0.12} />
          </mesh>

          {/* 8 Glowing Green/Amber Helipad Perimeter Deck Lights */}
          {Array.from({ length: 8 }).map((_, i) => {
            const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
            const lx = Math.cos(ang) * 4.35;
            const lz = Math.sin(ang) * 4.35;
            return (
              <mesh key={`hlight-${i}`} position={[lx, 0.2, lz]}>
                <sphereGeometry args={[0.09, 8, 8]} />
                <meshBasicMaterial color={i % 2 === 0 ? '#22c55e' : '#facc15'} />
              </mesh>
            );
          })}
        </group>
      </group>
    </group>
  );
};
