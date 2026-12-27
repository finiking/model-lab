import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { LOCO_DIMS } from '../cad/kinematics';
import { createRailGeometry } from '../cad/proceduralGeometry';
import { getLocomotiveMaterials } from '../cad/proceduralMaterials';
import { SubAssemblyNode } from './SubAssemblyNode';
import { useCad } from './CadContext';
import type { PresetId } from '../types/cad';

const SLEEPER_COUNT = 44;
const SLEEPER_PITCH = 0.62;
const TRACK_LEN = SLEEPER_COUNT * SLEEPER_PITCH; // ~27.28m

const PRESET_LIGHTING: Record<
  PresetId,
  {
    bg: string;
    fogColor: string;
    fogNear: number;
    fogFar: number;
    envIntensity: number;
    keyColor: string;
    keyIntensity: number;
    rimColor: string;
    rimIntensity: number;
    fillIntensity: number;
    underIntensity: number;
  }
> = {
  studio: {
    bg: '#232a35',
    fogColor: '#232a35',
    fogNear: 24,
    fogFar: 62,
    envIntensity: 1.45,
    keyColor: '#fff5e4',
    keyIntensity: 2.8,
    rimColor: '#9fd6ff',
    rimIntensity: 2.3,
    fillIntensity: 1.15,
    underIntensity: 1.05,
  },
  macro: {
    bg: '#1c222d',
    fogColor: '#1c222d',
    fogNear: 18,
    fogFar: 46,
    envIntensity: 1.55,
    keyColor: '#ffeed4',
    keyIntensity: 3.1,
    rimColor: '#8ecbff',
    rimIntensity: 2.6,
    fillIntensity: 1.1,
    underIntensity: 1.25,
  },
  viaduct: {
    bg: '#101b2e',
    fogColor: '#132138',
    fogNear: 14,
    fogFar: 44,
    envIntensity: 0.95,
    keyColor: '#b7d4ff',
    keyIntensity: 1.9,
    rimColor: '#7ec2ff',
    rimIntensity: 2.6,
    fillIntensity: 0.85,
    underIntensity: 0.9,
  },
  xray: {
    bg: '#09182b',
    fogColor: '#09182b',
    fogNear: 24,
    fogFar: 65,
    envIntensity: 1.1,
    keyColor: '#b8e7ff',
    keyIntensity: 2.1,
    rimColor: '#48c6ff',
    rimIntensity: 2.5,
    fillIntensity: 1.0,
    underIntensity: 0.95,
  },
};

export const TrackAndEnvironment: React.FC = () => {
  const { preset, runtimeRef } = useCad();
  const materials = useMemo(() => getLocomotiveMaterials(), []);
  const railGeo = useMemo(() => createRailGeometry(TRACK_LEN), []);
  const sleepersGroupRef = useRef<THREE.Group>(null);
  const fishplatesGroupRef = useRef<THREE.Group>(null);
  const viaductArchesRef = useRef<THREE.Group>(null);
  const sleeperRefs = useRef<(THREE.Group | null)[]>([]);
  const plateRefs = useRef<(THREE.Group | null)[]>([]);
  const archRefs = useRef<(THREE.Group | null)[]>([]);

  const cfg = PRESET_LIGHTING[preset];

  const ballastGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.42, -0.34);
    s.lineTo(1.42, -0.34);
    s.lineTo(1.06, -0.15);
    s.lineTo(-1.06, -0.15);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: TRACK_LEN,
      bevelEnabled: false,
      steps: 1,
    });
    g.translate(0, 0, -TRACK_LEN / 2);
    g.rotateY(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }, []);

  const turntableRings = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r0 = 8.4;
      const r1 = i % 3 === 0 ? 8.95 : 8.7;
      pts.push(new THREE.Vector3(Math.cos(a) * r0, -0.335, Math.sin(a) * r0));
      pts.push(new THREE.Vector3(Math.cos(a) * r1, -0.335, Math.sin(a) * r1));
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    return g;
  }, []);

  useFrame(() => {
    const dist = runtimeRef.current.theta * LOCO_DIMS.driveWheelR;

    // Scroll sleepers backwards at exact wheel tangential velocity
    const sleeperShift = ((dist % SLEEPER_PITCH) + SLEEPER_PITCH) % SLEEPER_PITCH;
    for (let i = 0; i < SLEEPER_COUNT; i++) {
      const grp = sleeperRefs.current[i];
      if (!grp) continue;
      const baseX = (i - SLEEPER_COUNT / 2) * SLEEPER_PITCH + 0.5;
      grp.position.x = baseX - sleeperShift;
    }

    // Scroll fishplates every 6.2m rail joint
    const jointPitch = 6.2;
    const jointShift = ((dist % jointPitch) + jointPitch) % jointPitch;
    for (let j = 0; j < 5; j++) {
      const pGrp = plateRefs.current[j];
      if (!pGrp) continue;
      pGrp.position.x = (j - 2) * jointPitch - jointShift + 1.2;
    }

    // Scroll viaduct arches & ballast texture in viaduct sprint
    const archPitch = 7.4;
    const archShift = ((dist % archPitch) + archPitch) % archPitch;
    for (let k = 0; k < 6; k++) {
      const aGrp = archRefs.current[k];
      if (!aGrp) continue;
      aGrp.position.x = (k - 2.5) * archPitch - archShift;
    }

    if (materials.ballastStone.map) {
      materials.ballastStone.map.offset.x = dist * 0.25;
    }
  });

  const isViaduct = preset === 'viaduct';
  const isXray = preset === 'xray';

  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fog attach="fog" args={[cfg.fogColor, cfg.fogNear, cfg.fogFar]} />

      {/* Offline Procedural Studio Lightformers (Zero network HDR fetches) */}
      <Environment resolution={256} frames={1} environmentIntensity={cfg.envIntensity}>
        {/* Primary Overhead Warm Softbox */}
        <Lightformer
          form="rect"
          intensity={3.4}
          color="#fff4e0"
          position={[2, 10, 4]}
          rotation={[Math.PI / 2.3, 0, 0]}
          scale={[18, 6, 1]}
        />
        {/* Cool Architectural Rim Strip */}
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#9ad4ff"
          position={[-4, 7, -9]}
          rotation={[Math.PI / 3, 0, 0]}
          scale={[20, 4, 1]}
        />
        {/* Starboard Brass Specular Strip */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#ffe2ad"
          position={[6, 3.2, 9]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[14, 3, 1]}
        />
        {/* Ground Bounce Soft Fill */}
        <Lightformer
          form="ring"
          intensity={1.35}
          color="#a8bdd4"
          position={[0, -4, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={18}
        />
      </Environment>

      {/* Studio & Atmospheric Light Rig */}
      <hemisphereLight args={['#cfe4ff', '#6a5b4a', cfg.fillIntensity]} />
      <directionalLight
        position={[11, 14, 10]}
        intensity={cfg.keyIntensity}
        color={cfg.keyColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={8}
        shadow-camera-bottom={-4}
        shadow-camera-near={2}
        shadow-camera-far={38}
        shadow-bias={-0.0004}
      />
      {/* Cool Back-Left Rim Light for Metal Edge Separation */}
      <directionalLight position={[-10, 8, -11]} intensity={cfg.rimIntensity} color={cfg.rimColor} />
      {/* Low Undercarriage Fill Light so Rods, Spokes & Frames Never Muddy */}
      <directionalLight position={[3, -1.5, 9]} intensity={cfg.underIntensity} color="#ffd8ad" />
      <directionalLight position={[1, 0.8, -8]} intensity={cfg.underIntensity * 0.75} color="#b7d8ff" />

      {/* Studio Turntable Base / Blueprint Grid */}
      {!isViaduct && (
        <group position={[0.4, 0, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.35, 0]} receiveShadow>
            <circleGeometry args={[14, 72]} />
            <meshStandardMaterial
              color={isXray ? '#0b1e36' : '#2a323e'}
              roughness={0.78}
              metalness={0.2}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.342, 0]}>
            <ringGeometry args={[8.28, 8.38, 96]} />
            <meshBasicMaterial color={isXray ? '#3fb8ff' : '#d4a34a'} transparent opacity={0.55} />
          </mesh>
          <lineSegments geometry={turntableRings}>
            <lineBasicMaterial color={isXray ? '#45bfff' : '#d4a34a'} transparent opacity={0.45} />
          </lineSegments>
          <gridHelper
            args={[34, 34, isXray ? '#2570a8' : '#4a5568', isXray ? '#143b5c' : '#353e4c']}
            position={[0, -0.346, 0]}
          />
        </group>
      )}

      {/* Rainy Night Viaduct Stone Arches & Parapet */}
      {isViaduct && (
        <group ref={viaductArchesRef}>
          <mesh position={[0.5, -0.58, 0]} receiveShadow>
            <boxGeometry args={[48, 0.48, 4.2]} />
            <meshStandardMaterial color="#3b4048" roughness={0.84} metalness={0.1} />
          </mesh>
          {/* Side Stone Parapet Walls */}
          <mesh position={[0.5, -0.18, 1.98]}>
            <boxGeometry args={[48, 0.36, 0.24]} />
            <meshStandardMaterial color="#454b54" roughness={0.85} />
          </mesh>
          <mesh position={[0.5, -0.18, -1.98]}>
            <boxGeometry args={[48, 0.36, 0.24]} />
            <meshStandardMaterial color="#454b54" roughness={0.85} />
          </mesh>
          {Array.from({ length: 6 }).map((_, idx) => (
            <group
              key={idx}
              ref={(el) => {
                archRefs.current[idx] = el;
              }}
              position={[(idx - 2.5) * 7.4, -4.2, 0]}
            >
              {/* Masonry Pier */}
              <mesh position={[-3.7, 0.2, 0]} material={materials.viaductStone}>
                <boxGeometry args={[1.65, 6.8, 3.85]} />
              </mesh>
              {/* Arch Ring */}
              <mesh position={[0, 2.75, 0]} material={materials.viaductStone}>
                <boxGeometry args={[5.8, 1.35, 3.75]} />
              </mesh>
              {/* Warm Viaduct Signal Lantern on every other pier */}
              {idx % 2 === 0 && (
                <group position={[-3.7, 4.45, 2.05]}>
                  <mesh material={materials.darkSteelFrame}>
                    <cylinderGeometry args={[0.04, 0.05, 0.85, 8]} />
                  </mesh>
                  <mesh position={[0, 0.48, 0]}>
                    <sphereGeometry args={[0.11, 12, 12]} />
                    <meshStandardMaterial
                      color="#ffcf70"
                      emissive="#ff9f2e"
                      emissiveIntensity={2.8}
                    />
                  </mesh>
                  <pointLight position={[0, 0.5, 0.25]} intensity={1.8} distance={7} color="#ffaa44" />
                </group>
              )}
            </group>
          ))}
        </group>
      )}

      {/* 1. TRK-01: Granite Ballast Bed */}
      <SubAssemblyNode id="track-ballast-bed">
        <mesh geometry={ballastGeo} material={materials.ballastStone} position={[0.5, 0, 0]} receiveShadow />
      </SubAssemblyNode>

      {/* 2. TRK-02: Scrolling Oak Sleepers & Tie Plates */}
      <SubAssemblyNode id="track-sleepers">
        <group ref={sleepersGroupRef}>
          {Array.from({ length: SLEEPER_COUNT }).map((_, idx) => (
            <group
              key={idx}
              ref={(el) => {
                sleeperRefs.current[idx] = el;
              }}
              position={[(idx - SLEEPER_COUNT / 2) * SLEEPER_PITCH + 0.5, -0.19, 0]}
            >
              <mesh material={materials.sleeperWood} castShadow receiveShadow>
                <boxGeometry args={[0.21, 0.11, 2.28]} />
              </mesh>
              <mesh position={[0, 0.06, LOCO_DIMS.railZ]} material={materials.castIron}>
                <boxGeometry args={[0.23, 0.016, 0.22]} />
              </mesh>
              <mesh position={[0, 0.06, -LOCO_DIMS.railZ]} material={materials.castIron}>
                <boxGeometry args={[0.23, 0.016, 0.22]} />
              </mesh>
            </group>
          ))}
        </group>
      </SubAssemblyNode>

      {/* 3. TRK-03: Right Steel Rail */}
      <SubAssemblyNode id="track-rail-right">
        <mesh
          geometry={railGeo}
          material={materials.machinedSteel}
          position={[0.5, 0, LOCO_DIMS.railZ]}
          castShadow
          receiveShadow
        />
      </SubAssemblyNode>

      {/* 4. TRK-04: Left Steel Rail */}
      <SubAssemblyNode id="track-rail-left">
        <mesh
          geometry={railGeo}
          material={materials.machinedSteel}
          position={[0.5, 0, -LOCO_DIMS.railZ]}
          castShadow
          receiveShadow
        />
      </SubAssemblyNode>

      {/* 5. TRK-05: Rail Joint Fishplates & Bolts */}
      <SubAssemblyNode id="track-spikes-fishplates">
        <group ref={fishplatesGroupRef}>
          {Array.from({ length: 5 }).map((_, j) => (
            <group
              key={j}
              ref={(el) => {
                plateRefs.current[j] = el;
              }}
              position={[(j - 2) * 6.2, -0.07, 0]}
            >
              {[LOCO_DIMS.railZ, -LOCO_DIMS.railZ].map((rz, side) => (
                <group key={side} position={[0, 0, rz]}>
                  <mesh position={[0, 0, 0.032]} material={materials.castIron}>
                    <boxGeometry args={[0.42, 0.068, 0.02]} />
                  </mesh>
                  <mesh position={[0, 0, -0.032]} material={materials.castIron}>
                    <boxGeometry args={[0.42, 0.068, 0.02]} />
                  </mesh>
                  {[-0.14, -0.05, 0.05, 0.14].map((bx, bi) => (
                    <mesh
                      key={bi}
                      position={[bx, 0, 0]}
                      rotation={[Math.PI / 2, 0, 0]}
                      material={materials.brassPolished}
                    >
                      <cylinderGeometry args={[0.011, 0.011, 0.095, 6]} />
                    </mesh>
                  ))}
                </group>
              ))}
            </group>
          ))}
        </group>
      </SubAssemblyNode>
    </>
  );
};
