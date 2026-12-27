import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createBrassDomeGeometry,
  createCabRoofGeometry,
  createCabSideGeometry,
  createSmokeboxDoorGeometry,
  createSmokestackGeometry,
  createSuperheaterFlueGeometry,
} from '../cad/proceduralGeometry';
import { getLocomotiveMaterials } from '../cad/proceduralMaterials';
import { SubAssemblyNode } from './SubAssemblyNode';
import { useCad } from './CadContext';

function createVolumetricConeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color('#ffe09e') },
      uIntensity: { value: 0.48 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float edgeFade = pow(abs(dot(normalize(vNormalView), viewDir)), 1.45);
        float axialFade = smoothstep(0.0, 0.14, vUv.y) * pow(vUv.y, 1.35);
        float alpha = edgeFade * axialFade * uIntensity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

export const LocomotiveBoilerAndCab: React.FC = () => {
  const { preset, runtimeRef } = useCad();
  const materials = useMemo(() => getLocomotiveMaterials(), []);
  const smokeboxDoorGeo = useMemo(() => createSmokeboxDoorGeometry(0.92), []);
  const steamDomeGeo = useMemo(() => createBrassDomeGeometry(0.46, 0.82), []);
  const sandDomeGeo = useMemo(() => createBrassDomeGeometry(0.42, 0.72), []);
  const smokestackGeo = useMemo(() => createSmokestackGeometry(), []);
  const cabSideGeo = useMemo(() => createCabSideGeometry(), []);
  const cabRoofGeo = useMemo(() => createCabRoofGeometry(), []);
  const volumetricConeMat = useMemo(() => createVolumetricConeMaterial(), []);

  const superheaterGeos = useMemo(() => {
    const offsets: [number, number][] = [
      [0.34, -0.34],
      [0.34, 0.0],
      [0.34, 0.34],
      [0.14, -0.46],
      [0.14, -0.15],
      [0.14, 0.15],
      [0.14, 0.46],
    ];
    return offsets.map(([yo, zo]) => createSuperheaterFlueGeometry(yo, zo));
  }, []);

  // Hex-packed copper fire-tube coordinates inside lower-mid boiler (R <= 0.74)
  const fireTubeCoords = useMemo(() => {
    const coords: [number, number][] = [];
    for (let row = -5; row <= 3; row++) {
      const y = row * 0.135;
      const halfCols = Math.floor(Math.sqrt(Math.max(0, 0.74 * 0.74 - y * y)) / 0.145);
      for (let col = -halfCols; col <= halfCols; col++) {
        const z = (col + (row % 2 === 0 ? 0 : 0.5)) * 0.145;
        if (Math.hypot(y, z) <= 0.73) {
          coords.push([2.75 + y, z]);
        }
      }
    }
    return coords;
  }, []);

  const fireTubesInstRef = useRef<THREE.InstancedMesh>(null);
  const tubeFerrulesInstRef = useRef<THREE.InstancedMesh>(null);
  const bellRef = useRef<THREE.Group>(null);
  const fireboxLightRef = useRef<THREE.PointLight>(null);
  const spotTarget = useMemo(() => {
    const obj = new THREE.Object3D();
    obj.position.set(22, 0.5, 0);
    return obj;
  }, []);

  // Populate instanced copper fire-tubes & front tubeplate ferrules
  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (fireTubesInstRef.current) {
      fireTubeCoords.forEach(([y, z], idx) => {
        dummy.position.set(0.95, y, z);
        dummy.rotation.set(0, 0, Math.PI / 2);
        dummy.updateMatrix();
        fireTubesInstRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      fireTubesInstRef.current.instanceMatrix.needsUpdate = true;
    }
    if (tubeFerrulesInstRef.current) {
      fireTubeCoords.forEach(([y, z], idx) => {
        dummy.position.set(4.12, y, z);
        dummy.rotation.set(0, 0, Math.PI / 2);
        dummy.updateMatrix();
        tubeFerrulesInstRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      tubeFerrulesInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [fireTubeCoords]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const chuffPulse = Math.max(0, Math.sin(runtimeRef.current.theta * 2));
    materials.fireboxEmber.uniforms.uTime.value = t;
    materials.fireboxEmber.uniforms.uPulse.value = chuffPulse;

    if (fireboxLightRef.current) {
      fireboxLightRef.current.intensity =
        (preset === 'viaduct' ? 4.8 : 2.6) + Math.sin(t * 7.5) * 0.45 + chuffPulse * 0.8;
    }

    if (bellRef.current) {
      const whistleActive = runtimeRef.current.whistleTimer > 0;
      const swingSpeed = whistleActive ? 6.5 : 2.6;
      const swingAmp = whistleActive ? 0.34 : 0.09 * runtimeRef.current.speedScale;
      bellRef.current.rotation.x = Math.sin(t * swingSpeed) * swingAmp;
    }

    volumetricConeMat.uniforms.uIntensity.value = preset === 'viaduct' ? 0.55 : preset === 'xray' ? 0.08 : 0.07;
  });

  const boilerBandXs = [-1.8, -0.4, 1.0, 2.4, 3.8];

  return (
    <group>
      {/* ==================== 5. SMOKEBOX & FRONT END (8) ==================== */}

      {/* SMK-01: Riveted Matte-Black Smokebox Drum */}
      <SubAssemblyNode id="smokebox-shell">
        <group position={[5.3, 2.75, 0]}>
          {/* Open-ended drum so internal blastpipe & superheater show when door explodes! */}
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.smokeboxBlack} castShadow receiveShadow>
            <cylinderGeometry args={[0.94, 0.94, 2.32, 42, 1, true]} />
          </mesh>
          {/* Inner dark liner */}
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.castIron}>
            <cylinderGeometry args={[0.90, 0.90, 2.30, 36, 1, true]} />
          </mesh>
          {/* Front & Rear Riveted Ring Flanges */}
          {[-1.13, 1.13].map((rx, i) => (
            <mesh key={i} position={[rx, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.smokeboxBlack}>
              <torusGeometry args={[0.925, 0.036, 10, 42]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>

      {/* SMK-02: Dished Smokebox Door, Hinges, Dart & Numberplate */}
      <SubAssemblyNode id="smokebox-door">
        <group position={[6.46, 2.75, 0]}>
          <mesh geometry={smokeboxDoorGeo} material={materials.smokeboxBlack} castShadow />
          {/* Door Frame Rim Ring */}
          <mesh rotation={[0, Math.PI / 2, 0]} material={materials.castIron}>
            <torusGeometry args={[0.88, 0.035, 10, 36]} />
          </mesh>
          {/* Left-side Heavy Door Hinge Straps */}
          {[-0.28, 0.28].map((hy, i) => (
            <mesh key={i} position={[0.04, hy, -0.44]} material={materials.darkSteelFrame}>
              <boxGeometry args={[0.07, 0.08, 0.86]} />
            </mesh>
          ))}
          {/* Brass Central Locking Dart Handles */}
          <mesh position={[0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.065, 0.065, 0.09, 16]} />
          </mesh>
          <mesh position={[0.29, 0, 0]} rotation={[0.4, 0, 0]} material={materials.brassPolished}>
            <boxGeometry args={[0.03, 0.38, 0.035]} />
          </mesh>
          <mesh position={[0.26, 0, 0]} rotation={[-0.75, 0, 0]} material={materials.brassPolished}>
            <boxGeometry args={[0.03, 0.34, 0.03]} />
          </mesh>
          {/* Brass Builder's Numberplate */}
          <mesh position={[0.16, -0.44, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.numberplate}>
            <boxGeometry args={[0.56, 0.26, 0.035]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* SMK-03: Internal Exhaust Blastpipe & Petticoat Cone */}
      <SubAssemblyNode id="blastpipe-petticoat">
        <group position={[5.35, 2.75, 0]}>
          {/* Lower Blastpipe Column from Cylinder Exhaust */}
          <mesh position={[0, -0.42, 0]} material={materials.castIron} castShadow>
            <cylinderGeometry args={[0.15, 0.24, 0.72, 20]} />
          </mesh>
          {/* Tapered Brass Blast Nozzle Tip */}
          <mesh position={[0, 0.02, 0]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.11, 0.15, 0.18, 20]} />
          </mesh>
          {/* Overhead Flared Petticoat Draft Funnel */}
          <mesh position={[0, 0.62, 0]} material={materials.darkSteelFrame}>
            <cylinderGeometry args={[0.20, 0.34, 0.56, 22, 1, true]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* SMK-04: Schmidt Superheater Header Manifold */}
      <SubAssemblyNode id="superheater-header">
        <group position={[4.68, 3.16, 0]}>
          <mesh material={materials.castIron} castShadow>
            <boxGeometry args={[0.42, 0.34, 1.05]} />
          </mesh>
          {/* Main Steam Delivery Pipes curving down to cylinders */}
          {[0.48, -0.48].map((pz, side) => (
            <mesh
              key={side}
              position={[0.36, -0.58, pz * 1.35]}
              rotation={[side === 0 ? -0.38 : 0.38, 0, -0.34]}
              material={materials.copperTube}
              castShadow
            >
              <cylinderGeometry args={[0.075, 0.075, 1.38, 14]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>

      {/* SMK-05: Flared Cast Smokestack & Brass Crown Rim */}
      <SubAssemblyNode id="smokestack-chimney">
        <group position={[5.35, 3.62, 0]}>
          <mesh geometry={smokestackGeo} material={materials.smokeboxBlack} castShadow />
          {/* Polished Brass Chimney Crown Ring */}
          <mesh position={[0, 0.94, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.brassPolished}>
            <torusGeometry args={[0.28, 0.036, 12, 32]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* SMK-06: Brass Parabolic Headlamp & Volumetric Cone */}
      <SubAssemblyNode id="headlamp-assembly">
        <group position={[6.55, 3.74, 0]}>
          {/* Mounting Bracket */}
          <mesh position={[-0.14, -0.18, 0]} material={materials.brassPolished} castShadow>
            <boxGeometry args={[0.26, 0.14, 0.36]} />
          </mesh>
          {/* Brass Parabolic Lamp Drum */}
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished} castShadow>
            <cylinderGeometry args={[0.22, 0.24, 0.38, 24]} />
          </mesh>
          {/* Bevelled Hood Visor */}
          <mesh position={[0.22, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.235, 0.22, 0.14, 24, 1, true]} />
          </mesh>
          {/* Glowing Glass Lens */}
          <mesh position={[0.19, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.headlampGlass}>
            <cylinderGeometry args={[0.195, 0.195, 0.02, 24]} />
          </mesh>

          {/* Real SpotLight + Volumetric Shader Cone (excluded from X-Ray material override) */}
          <primitive object={spotTarget} />
          <spotLight
            position={[0.25, 0, 0]}
            target={spotTarget}
            angle={0.44}
            penumbra={0.65}
            intensity={preset === 'viaduct' ? 38 : 10}
            distance={30}
            color="#ffe5a3"
          />
          <mesh
            position={[6.2, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            material={volumetricConeMat}
            userData={{ __skipMaterialOverride: true }}
            raycast={() => {}}
          >
            <cylinderGeometry args={[0.20, 2.65, 12.2, 28, 1, true]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* SMK-07 / SMK-08: Witte Smoke Deflectors */}
      <SubAssemblyNode id="smoke-deflector-right">
        <group position={[5.45, 2.86, 1.24]}>
          <mesh material={materials.smokeboxBlack} castShadow>
            <boxGeometry args={[1.95, 1.38, 0.045]} />
          </mesh>
          <mesh position={[0, 0.69, 0]} material={materials.brassPolished}>
            <boxGeometry args={[1.96, 0.04, 0.06]} />
          </mesh>
          <mesh position={[0.97, 0, 0]} material={materials.brassPolished}>
            <boxGeometry args={[0.04, 1.4, 0.06]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      <SubAssemblyNode id="smoke-deflector-left">
        <group position={[5.45, 2.86, -1.24]}>
          <mesh material={materials.smokeboxBlack} castShadow>
            <boxGeometry args={[1.95, 1.38, 0.045]} />
          </mesh>
          <mesh position={[0, 0.69, 0]} material={materials.brassPolished}>
            <boxGeometry args={[1.96, 0.04, 0.06]} />
          </mesh>
          <mesh position={[0.97, 0, 0]} material={materials.brassPolished}>
            <boxGeometry args={[0.04, 1.4, 0.06]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* ==================== 6. BOILER BARREL & COPPER FIRE-TUBES (12) ==================== */}

      {/* BLR-01: Upper Boiler Cladding & Brass Bands */}
      <SubAssemblyNode id="boiler-cladding-top">
        <group position={[1.0, 2.75, 0]}>
          {/* Top sector centered at theta = PI/2 (+Y world) */}
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.boilerIron} castShadow receiveShadow>
            <cylinderGeometry args={[0.96, 0.96, 6.32, 32, 1, true, Math.PI * 0.10, Math.PI * 0.80]} />
          </mesh>
          {boilerBandXs.map((bx, i) => (
            <mesh key={i} position={[bx - 1.0, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.975, 0.975, 0.055, 32, 1, true, Math.PI * 0.10, Math.PI * 0.80]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>

      {/* BLR-02: Starboard Boiler Cladding Jacket (+Z side, theta = 0 centered) */}
      <SubAssemblyNode id="boiler-cladding-right">
        <group position={[1.0, 2.75, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.boilerIron} castShadow receiveShadow>
            <cylinderGeometry args={[0.955, 0.955, 6.32, 28, 1, true, -Math.PI * 0.45, Math.PI * 0.55]} />
          </mesh>
          {boilerBandXs.map((bx, i) => (
            <mesh key={i} position={[bx - 1.0, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.97, 0.97, 0.052, 28, 1, true, -Math.PI * 0.45, Math.PI * 0.55]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>

      {/* BLR-03: Port Boiler Cladding Jacket (-Z side, theta = PI centered) */}
      <SubAssemblyNode id="boiler-cladding-left">
        <group position={[1.0, 2.75, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.boilerIron} castShadow receiveShadow>
            <cylinderGeometry args={[0.955, 0.955, 6.32, 28, 1, true, Math.PI * 0.90, Math.PI * 0.55]} />
          </mesh>
          {boilerBandXs.map((bx, i) => (
            <mesh key={i} position={[bx - 1.0, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.97, 0.97, 0.052, 28, 1, true, Math.PI * 0.90, Math.PI * 0.55]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>

      {/* BLR-04: Inner Riveted Boiler Pressure Drum (cutaway upper-starboard sector [0..PI/2] open) */}
      <SubAssemblyNode id="boiler-pressure-shell">
        <group position={[1.0, 2.75, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.castIron} castShadow receiveShadow>
            <cylinderGeometry args={[0.88, 0.88, 6.26, 36, 1, true, Math.PI * 0.50, Math.PI * 1.48]} />
          </mesh>
          {/* Rear Throatplate Ring */}
          <mesh position={[-3.1, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.brassPolished}>
            <torusGeometry args={[0.87, 0.04, 10, 36]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* BLR-05: 54x Drawn Copper Fire-Tube Core Bundle */}
      <SubAssemblyNode id="fire-tubes-bundle">
        <instancedMesh
          ref={fireTubesInstRef}
          args={[undefined, undefined, fireTubeCoords.length]}
          material={materials.copperTube}
          castShadow
        >
          <cylinderGeometry args={[0.036, 0.036, 6.28, 10]} />
        </instancedMesh>
      </SubAssemblyNode>

      {/* BLR-06: U-Bend Copper Superheater Flues */}
      <SubAssemblyNode id="superheater-flues">
        <group>
          {superheaterGeos.map((geo, i) => (
            <mesh key={i} geometry={geo} material={materials.copperTube} castShadow />
          ))}
        </group>
      </SubAssemblyNode>

      {/* BLR-07: Front Brass Tubeplate & Tube Ferrules */}
      <SubAssemblyNode id="tubeplate-front">
        <group>
          <mesh position={[4.12, 2.75, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished} castShadow>
            <cylinderGeometry args={[0.86, 0.86, 0.06, 36]} />
          </mesh>
          <instancedMesh
            ref={tubeFerrulesInstRef}
            args={[undefined, undefined, fireTubeCoords.length]}
            material={materials.copperFirebox}
          >
            <cylinderGeometry args={[0.046, 0.046, 0.09, 10]} />
          </instancedMesh>
        </group>
      </SubAssemblyNode>

      {/* BLR-08: Polished Brass Steam Dome & Internal Throttle Standpipe */}
      <SubAssemblyNode id="steam-dome-brass">
        <group position={[0.45, 3.60, 0]}>
          <mesh geometry={steamDomeGeo} material={materials.brassPolished} castShadow />
          {/* Internal Regulator Standpipe descending into boiler */}
          <mesh position={[0, -0.45, 0]} material={materials.copperTube}>
            <cylinderGeometry args={[0.14, 0.14, 0.92, 18]} />
          </mesh>
          <mesh position={[0, 0.25, 0]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.20, 0.20, 0.22, 18]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* BLR-09: Forward Sand Dome & Gravity Pipes */}
      <SubAssemblyNode id="sandbox-dome">
        <group position={[2.55, 3.60, 0]}>
          <mesh geometry={sandDomeGeo} material={materials.boilerIron} castShadow />
          <mesh position={[0, 0.68, 0]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.22, 0.26, 0.08, 20]} />
          </mesh>
          {[0.68, -0.68].map((sz, i) => (
            <mesh key={i} position={[0, -1.35, sz]} rotation={[0, 0, 0.14]} material={materials.copperTube}>
              <cylinderGeometry args={[0.022, 0.022, 2.55, 8]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>

      {/* BLR-10: 5-Chime Brass Whistle & Pop Safety Valves */}
      <SubAssemblyNode id="brass-whistle-safety">
        <group position={[-1.45, 3.74, 0]}>
          {/* Twin Ross Pop Safety Valves */}
          {[-0.14, 0.14].map((sz, i) => (
            <group key={i} position={[0.28, 0, sz]}>
              <mesh material={materials.brassPolished} castShadow>
                <cylinderGeometry args={[0.072, 0.088, 0.42, 16]} />
              </mesh>
              <mesh position={[0, 0.22, 0]} material={materials.brassPolished}>
                <cylinderGeometry args={[0.095, 0.072, 0.06, 16]} />
              </mesh>
            </group>
          ))}
          {/* 5-Chime Brass Steam Whistle */}
          <group position={[-0.25, 0, 0]}>
            <mesh material={materials.brassPolished} castShadow>
              <cylinderGeometry args={[0.055, 0.065, 0.18, 16]} />
            </mesh>
            <mesh position={[0, 0.26, 0]} material={materials.brassPolished} castShadow>
              <cylinderGeometry args={[0.082, 0.078, 0.42, 20]} />
            </mesh>
            <mesh position={[0, 0.48, 0]} material={materials.brassPolished}>
              <sphereGeometry args={[0.082, 16, 12]} />
            </mesh>
          </group>
        </group>
      </SubAssemblyNode>

      {/* BLR-11: Swinging Bronze Locomotive Bell */}
      <SubAssemblyNode id="bell-cradle-brass">
        <group position={[3.65, 3.72, 0]}>
          {/* Yoke Frame */}
          {[-0.20, 0.20].map((bz, i) => (
            <mesh key={i} position={[0, 0.16, bz]} material={materials.brassPolished}>
              <boxGeometry args={[0.06, 0.36, 0.05]} />
            </mesh>
          ))}
          <group ref={bellRef} position={[0, 0.28, 0]}>
            <mesh position={[0, -0.14, 0]} material={materials.bronzeBell} castShadow>
              <cylinderGeometry args={[0.09, 0.18, 0.26, 22]} />
            </mesh>
            <mesh position={[0, -0.26, 0]} material={materials.brassPolished}>
              <sphereGeometry args={[0.045, 10, 10]} />
            </mesh>
          </group>
        </group>
      </SubAssemblyNode>

      {/* BLR-12: Brass Boiler Handrails & Injector Copper Lines */}
      <SubAssemblyNode id="handrails-piping">
        <group>
          {[0.99, -0.99].map((hz, side) => (
            <group key={side}>
              <mesh position={[1.15, 3.22, hz]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished} castShadow>
                <cylinderGeometry args={[0.022, 0.022, 6.9, 10]} />
              </mesh>
              <mesh position={[0.85, 2.56, hz * 0.97]} rotation={[0, 0, Math.PI / 2]} material={materials.copperTube}>
                <cylinderGeometry args={[0.028, 0.028, 5.4, 10]} />
              </mesh>
              {[-1.6, 0.0, 1.6, 3.2, 4.4].map((px, pi) => (
                <mesh key={pi} position={[px, 3.22, hz * 0.94]} rotation={[Math.PI / 2, 0, 0]} material={materials.brassPolished}>
                  <cylinderGeometry args={[0.016, 0.016, 0.14, 8]} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      </SubAssemblyNode>

      {/* ==================== 7. FIREBOX & ENGINEER'S CAB (8) ==================== */}

      {/* CAB-01: Inner Copper Firebox & Animated Ember Grate */}
      <SubAssemblyNode id="firebox-inner-copper">
        <group position={[-3.15, 2.45, 0]}>
          {/* Staybolted Copper Firebox Crown & Side Walls (open bottom/rear glow) */}
          <mesh position={[0, 0.28, 0]} material={materials.copperFirebox} castShadow>
            <boxGeometry args={[1.92, 0.95, 1.56]} />
          </mesh>
          {/* Glowing Animated Coal Bed */}
          <mesh
            position={[0, -0.35, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            material={materials.fireboxEmber}
            userData={{ __skipMaterialOverride: true }}
          >
            <planeGeometry args={[1.78, 1.38, 12, 12]} />
          </mesh>
          <pointLight
            ref={fireboxLightRef}
            position={[-0.95, -0.15, 0]}
            color="#ff741c"
            intensity={3.0}
            distance={6.5}
          />
        </group>
      </SubAssemblyNode>

      {/* CAB-02: Belpaire Outer Firebox Wrapper */}
      <SubAssemblyNode id="firebox-outer-wrapper">
        <group position={[-3.15, 2.86, 0]}>
          <mesh material={materials.boilerIron} castShadow receiveShadow>
            <boxGeometry args={[2.02, 1.92, 1.88]} />
          </mesh>
          {/* Brass Seam Trim */}
          <mesh position={[0.98, 0, 0]} material={materials.brassPolished}>
            <boxGeometry args={[0.06, 1.96, 1.92]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* CAB-03: Cab Front Spectacle Plate & Brass Lookouts */}
      <SubAssemblyNode id="cab-front-bulkhead">
        <group position={[-4.16, 2.86, 0]}>
          <mesh material={materials.cabLacquer} castShadow>
            <boxGeometry args={[0.08, 2.55, 2.86]} />
          </mesh>
          {/* Twin Brass Spectacle Windows */}
          {[-0.95, 0.95].map((wz, i) => (
            <group key={i} position={[0.05, 0.56, wz]}>
              <mesh rotation={[0, Math.PI / 2, 0]} material={materials.brassPolished}>
                <torusGeometry args={[0.24, 0.032, 10, 24]} />
              </mesh>
              <mesh rotation={[0, 0, Math.PI / 2]} material={materials.cabGlass}>
                <cylinderGeometry args={[0.23, 0.23, 0.02, 20]} />
              </mesh>
            </group>
          ))}
        </group>
      </SubAssemblyNode>

      {/* CAB-04: Starboard Cab Side Plate */}
      <SubAssemblyNode id="cab-side-right">
        <group position={[-5.18, 1.54, 1.40]}>
          <mesh geometry={cabSideGeo} material={materials.cabLacquer} castShadow receiveShadow />
          {/* Brass Builder Numberplate */}
          <mesh position={[0.1, 0.72, 0.05]} material={materials.numberplate}>
            <boxGeometry args={[0.72, 0.34, 0.02]} />
          </mesh>
          {/* Brass Grab Iron */}
          <mesh position={[-0.92, 1.1, 0.08]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.018, 0.018, 1.55, 8]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* CAB-05: Port Cab Side Plate */}
      <SubAssemblyNode id="cab-side-left">
        <group position={[-5.18, 1.54, -1.40]}>
          <mesh geometry={cabSideGeo} material={materials.cabLacquer} castShadow receiveShadow />
          <mesh position={[0.1, 0.72, -0.05]} rotation={[0, Math.PI, 0]} material={materials.numberplate}>
            <boxGeometry args={[0.72, 0.34, 0.02]} />
          </mesh>
          <mesh position={[-0.92, 1.1, -0.08]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.018, 0.018, 1.55, 8]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* CAB-06: Arched Cab Roof & Ventilator Hatch */}
      <SubAssemblyNode id="cab-roof-clerestory">
        <group position={[-5.22, 3.98, 0]}>
          <mesh geometry={cabRoofGeo} material={materials.smokeboxBlack} castShadow />
          {/* Raised Ventilator Hatch */}
          <mesh position={[-0.1, 0.44, 0]} material={materials.boilerIron} castShadow>
            <boxGeometry args={[0.85, 0.14, 0.95]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* CAB-07: Backhead Pressure Gauges, Throttle & Johnson Bar */}
      <SubAssemblyNode id="cab-backhead-controls">
        <group position={[-4.32, 2.38, 0]}>
          {/* Backhead Wall */}
          <mesh material={materials.castIron} castShadow>
            <boxGeometry args={[0.24, 1.45, 1.48]} />
          </mesh>
          {/* Twin Illuminated Brass Bourdon Pressure Gauges */}
          {[-0.36, 0.36].map((gz, i) => (
            <group key={i} position={[-0.14, 0.52, gz]}>
              <mesh rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
                <cylinderGeometry args={[0.15, 0.16, 0.08, 22]} />
              </mesh>
              <mesh position={[-0.045, 0, 0]} rotation={[0, -Math.PI / 2, 0]} material={materials.gaugeDial}>
                <circleGeometry args={[0.132, 22]} />
              </mesh>
            </group>
          ))}
          {/* Firebox Butterfly Door Ring (open ember glow slot) */}
          <mesh position={[-0.14, -0.34, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.brassPolished}>
            <torusGeometry args={[0.24, 0.036, 10, 22]} />
          </mesh>
          <mesh position={[-0.13, -0.34, 0]} rotation={[0, -Math.PI / 2, 0]} material={materials.fireboxEmber}>
            <circleGeometry args={[0.21, 18]} />
          </mesh>
          {/* Brass Throttle Quadrant & Lever */}
          <mesh position={[-0.22, 0.25, 0.12]} rotation={[0, 0, -0.35]} material={materials.brassPolished}>
            <boxGeometry args={[0.04, 0.56, 0.04]} />
          </mesh>
          {/* Reversing Johnson Bar on Starboard */}
          <mesh position={[-0.38, -0.15, 0.78]} rotation={[0, 0, 0.22]} material={materials.machinedSteel}>
            <boxGeometry args={[0.04, 0.92, 0.035]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* CAB-08: Footplate Deck, Crew Seats & Rear Buffer Beam */}
      <SubAssemblyNode id="cab-floor-deck">
        <group position={[-5.22, 1.48, 0]}>
          <mesh material={materials.darkSteelFrame} castShadow receiveShadow>
            <boxGeometry args={[2.18, 0.14, 2.86]} />
          </mesh>
          {/* Engineer & Fireman Padded Iron Seats */}
          {[1.02, -1.02].map((sz, i) => (
            <group key={i} position={[-0.35, 0.34, sz]}>
              <mesh material={materials.wheelCrimson} castShadow>
                <boxGeometry args={[0.42, 0.12, 0.42]} />
              </mesh>
              <mesh position={[0, -0.18, 0]} material={materials.darkSteelFrame}>
                <cylinderGeometry args={[0.04, 0.06, 0.32, 10]} />
              </mesh>
            </group>
          ))}
          {/* Rear Buffer Beam */}
          <mesh position={[-1.08, -0.32, 0]} material={materials.wheelCrimson} castShadow>
            <boxGeometry args={[0.22, 0.46, 2.62]} />
          </mesh>
        </group>
      </SubAssemblyNode>
    </group>
  );
};
