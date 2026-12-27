import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ApertureStop, APERTURE_STOPS, CameraMechanicalRef } from '../types';
import {
  createIrisBladeGeometry,
  createSphericalLensElementGeometry,
} from '../procedural/geometries';
import {
  createApertureRingTexture,
  createFocusRingTexture,
  createLensFrontBezelTexture,
} from '../procedural/textures';
import { createMultiCoatingMaterial } from '../procedural/coatingShader';

interface SummiluxLensProps {
  mechRef: React.MutableRefObject<CameraMechanicalRef>;
  selectedAperture: ApertureStop;
  previewIris: boolean;
  onCycleAperture: () => void;
}

export const SummiluxLens: React.FC<SummiluxLensProps> = ({
  mechRef,
  selectedAperture,
  previewIris,
  onCycleAperture,
}) => {
  const bladeRefs = useRef<Array<THREE.Group | null>>([]);
  const apertureRingRef = useRef<THREE.Mesh | null>(null);
  const focusGroupRef = useRef<THREE.Group | null>(null);

  const bezelTex = useMemo(() => createLensFrontBezelTexture(), []);
  const apertureTex = useMemo(() => createApertureRingTexture(), []);
  const focusTex = useMemo(() => createFocusRingTexture(), []);

  const irisBladeGeom = useMemo(
    () => createIrisBladeGeometry(0.275, 0.244, 0.334, 1.24),
    []
  );

  // 5 true curved meniscus optical lens elements (convex & concave for real counter-moving reflections)
  const opticalElements = useMemo(() => {
    const specs = [
      {
        z: 0.565,
        r: 0.312,
        curveR: 0.62,
        concave: false,
        thicknessNm: 285,
        tintHex: '#00f2a9', // Emerald AR coating
        grazingHex: '#ff42b8',
        intensity: 1.08,
      },
      {
        z: 0.455,
        r: 0.292,
        curveR: 0.52,
        concave: false,
        thicknessNm: 388,
        tintHex: '#df3bff', // Deep Magenta-Violet coating
        grazingHex: '#33d9ff',
        intensity: 0.92,
      },
      {
        z: 0.345,
        r: 0.268,
        curveR: 0.46,
        concave: true, // Concave doublet inverts studio window parallax!
        thicknessNm: 232,
        tintHex: '#ffb02e', // Classic Leitz Amber coating
        grazingHex: '#00e5ff',
        intensity: 0.88,
      },
      {
        z: 0.165,
        r: 0.256,
        curveR: 0.48,
        concave: true,
        thicknessNm: 432,
        tintHex: '#4a78ff', // Sapphire-Violet rear doublet
        grazingHex: '#ff55aa',
        intensity: 0.78,
      },
      {
        z: 0.055,
        r: 0.262,
        curveR: 0.66,
        concave: false,
        thicknessNm: 315,
        tintHex: '#18f0c8', // Teal rear field element
        grazingHex: '#ffbe44',
        intensity: 0.72,
      },
    ];

    return specs.map((s) => ({
      ...s,
      geom: createSphericalLensElementGeometry(s.r, s.curveR, s.concave, 64, 18),
      coatingMat: createMultiCoatingMaterial({
        thicknessNm: s.thicknessNm,
        tintHex: s.tintHex,
        grazingHex: s.grazingHex,
        intensity: s.intensity,
      }),
    }));
  }, []);

  const materials = useMemo(() => {
    const chrome = new THREE.MeshStandardMaterial({
      color: '#e3e7ee',
      metalness: 0.94,
      roughness: 0.18,
    });
    const satinBlack = new THREE.MeshStandardMaterial({
      color: '#161920',
      metalness: 0.78,
      roughness: 0.34,
    });
    const matteBaffle = new THREE.MeshStandardMaterial({
      color: '#0a0c10',
      metalness: 0.25,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    const irisBlade = new THREE.MeshStandardMaterial({
      color: '#202530',
      metalness: 0.86,
      roughness: 0.36,
      side: THREE.DoubleSide,
    });
    const brassPin = new THREE.MeshStandardMaterial({
      color: '#e5b94c',
      metalness: 0.92,
      roughness: 0.2,
    });
    const opticalGlassBase = new THREE.MeshPhysicalMaterial({
      color: '#eef8ff',
      transparent: true,
      opacity: 0.11,
      roughness: 0.015,
      metalness: 0.02,
      ior: 1.72,
      reflectivity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      iridescence: 1.0,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [160, 490],
      envMapIntensity: 2.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    return {
      chrome,
      satinBlack,
      matteBaffle,
      irisBlade,
      brassPin,
      opticalGlassBase,
    };
  }, []);

  const apertureIndex = APERTURE_STOPS.indexOf(selectedAperture);
  const targetStopDown = useMemo(() => {
    // Map f/1.4 -> 0.08 (gentle blade visibility) up to f/16 -> 0.94 (tight pinhole)
    const norm = apertureIndex / (APERTURE_STOPS.length - 1);
    return 0.12 + norm * 0.82;
  }, [apertureIndex]);

  useFrame((_, delta) => {
    const m = mechRef.current;
    const dt = Math.min(0.05, delta);

    // Determine desired iris closure:
    // During shutter firing, snap down to selected aperture (minimum 0.74 so even at f/1.4..f/2.8
    // pressing the shutter visibly contracts the mechanical diaphragm blades as requested!).
    const firingCloseTarget = Math.max(0.74, targetStopDown);
    let desiredClose = previewIris ? targetStopDown : 0.07;

    if (m.shutterPhase === 'firing') {
      const closeHoldEnd = m.visualExposureDuration + 0.045;
      if (m.shutterTimer < closeHoldEnd) {
        desiredClose = firingCloseTarget;
      }
    }

    const speed = desiredClose > m.irisCloseCurrent ? 44 : 18;
    m.irisCloseCurrent += (desiredClose - m.irisCloseCurrent) * Math.min(1, dt * speed);

    // Rotate each of the 10 crescent blades inward around its perimeter pivot pin
    const bladeInwardRot = m.irisCloseCurrent * 0.64;
    for (let i = 0; i < 10; i++) {
      const grp = bladeRefs.current[i];
      if (grp) {
        grp.rotation.z = bladeInwardRot;
      }
    }

    // Smoothly rotate the exterior Aperture Ring to match selected f-stop
    if (apertureRingRef.current) {
      const targetRingRot = -0.55 + apertureIndex * 0.165;
      apertureRingRef.current.rotation.y +=
        (targetRingRot - apertureRingRef.current.rotation.y) * Math.min(1, dt * 14);
    }

    // Subtle helicoid extension when focusNorm changes
    if (focusGroupRef.current) {
      const ext = (1 - m.focusNorm) * 0.032;
      focusGroupRef.current.position.z +=
        (ext - focusGroupRef.current.position.z) * Math.min(1, dt * 12);
    }

    // Sync viewfinder flash light subtly into lens coating shimmer
    for (const el of opticalElements) {
      el.coatingMat.uniforms.uFlashBoost.value = m.flashIntensity;
    }
  });

  const bladeCount = 10;

  return (
    <group position={[0.04, -0.1, 0.36]}>
      {/* 1. Leica M-Bayonet Stainless Mount Flange on body front */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.018]} material={materials.chrome}>
        <cylinderGeometry args={[0.455, 0.462, 0.036, 64, 1, true]} />
      </mesh>
      {/* Flange front annular ring */}
      <mesh position={[0, 0, 0.036]} material={materials.chrome}>
        <ringGeometry args={[0.375, 0.456, 64]} />
      </mesh>
      {/* 5 Machined Bayonet Flange Screws + Red Alignment Ruby Dot */}
      {[0.4, 1.65, 2.85, 4.15, 5.35].map((ang, idx) => (
        <mesh
          key={idx}
          position={[Math.cos(ang) * 0.418, Math.sin(ang) * 0.418, 0.039]}
          rotation={[Math.PI / 2, 0, 0]}
          material={materials.satinBlack}
        >
          <cylinderGeometry args={[0.013, 0.013, 0.008, 16]} />
        </mesh>
      ))}
      {/* Red Bayonet Alignment Dot */}
      <mesh position={[-0.418, 0.02, 0.041]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.016, 0.016, 0.01, 20]} />
        <meshStandardMaterial color="#d92027" roughness={0.25} metalness={0.2} />
      </mesh>

      {/* Body Lens Release Guard & Knurled Button (left of mount) */}
      <group position={[-0.515, -0.12, 0.016]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.chrome}>
          <cylinderGeometry args={[0.048, 0.052, 0.034, 28]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.018]} material={materials.satinBlack}>
          <cylinderGeometry args={[0.034, 0.034, 0.018, 24]} />
        </mesh>
      </group>

      {/* 2. Silver-Chrome DOF & Focusing Helicoid Base Ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.145]}>
        <cylinderGeometry args={[0.412, 0.422, 0.22, 64, 1, true]} />
        <meshStandardMaterial
          map={focusTex}
          metalness={0.75}
          roughness={0.28}
        />
      </mesh>

      {/* Classic Leica Concave Finger Focusing Tab at bottom-left */}
      <group position={[-0.36, -0.26, 0.14]} rotation={[0, 0, 0.62]}>
        <mesh material={materials.satinBlack}>
          <boxGeometry args={[0.095, 0.14, 0.065]} />
        </mesh>
        <mesh position={[-0.042, -0.04, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.chrome}>
          <cylinderGeometry args={[0.038, 0.038, 0.068, 24]} />
        </mesh>
      </group>

      {/* 3. Extending Optical Barrel Unit */}
      <group ref={focusGroupRef}>
        {/* Inner Anti-Reflective Matte Black Optical Tube (open both ends so camera sees right through!) */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.305]} material={materials.matteBaffle}>
          <cylinderGeometry args={[0.335, 0.335, 0.56, 56, 1, true]} />
        </mesh>

        {/* Stepped Anti-Reflection Baffle Rings inside optical barrel */}
        {[0.09, 0.21, 0.41, 0.52].map((bz, idx) => (
          <mesh key={idx} position={[0, 0, bz]} material={materials.matteBaffle}>
            <ringGeometry args={[idx < 2 ? 0.262 : 0.296, 0.338, 56]} />
          </mesh>
        ))}

        {/* Click-Stopped Knurled Aperture Ring (clickable to cycle f-stop!) */}
        <mesh
          ref={apertureRingRef}
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, 0, 0.385]}
          onClick={(e) => {
            e.stopPropagation();
            onCycleAperture();
          }}
        >
          <cylinderGeometry args={[0.396, 0.402, 0.19, 64, 1, true]} />
          <meshStandardMaterial
            map={apertureTex}
            metalness={0.72}
            roughness={0.32}
          />
        </mesh>

        {/* 3D Machined Grip Ribs around front silver nose ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.525]} material={materials.chrome}>
          <cylinderGeometry args={[0.388, 0.394, 0.088, 64, 1, true]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.59]} material={materials.satinBlack}>
          <cylinderGeometry args={[0.382, 0.388, 0.055, 64, 1, true]} />
        </mesh>

        {/* Front Filter Thread Lip & Engraved Summilux Nameplate Bezel */}
        <mesh position={[0, 0, 0.616]}>
          <ringGeometry args={[0.296, 0.382, 64]} />
          <meshStandardMaterial
            map={bezelTex}
            metalness={0.62}
            roughness={0.34}
          />
        </mesh>
        {/* Inner Chrome Retaining Ring around Front Element */}
        <mesh position={[0, 0, 0.618]} material={materials.chrome}>
          <ringGeometry args={[0.293, 0.303, 64]} />
        </mesh>

        {/* 4. 10-Blade Overlapping Mechanical Iris Diaphragm at z = 0.258 */}
        <group position={[0, 0, 0.258]}>
          {/* Outer Iris Carrier Ring */}
          <mesh material={materials.matteBaffle}>
            <ringGeometry args={[0.252, 0.338, 48]} />
          </mesh>

          {Array.from({ length: bladeCount }).map((_, i) => {
            const sectorAngle = (i * Math.PI * 2) / bladeCount;
            // Helical micro-step in Z prevents any coplanar z-fighting across all 10 blades
            const zStep = (i - bladeCount / 2) * 0.0014;
            return (
              <group key={i} rotation={[0, 0, sectorAngle]} position={[0, 0, zStep]}>
                <group
                  position={[0.275, 0, 0]}
                  ref={(el) => {
                    bladeRefs.current[i] = el;
                  }}
                >
                  <mesh geometry={irisBladeGeom} material={materials.irisBlade} />
                  {/* Tiny Watchmaker Brass Pivot Pin visible on perimeter */}
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brassPin}>
                    <cylinderGeometry args={[0.009, 0.009, 0.018, 12]} />
                  </mesh>
                </group>
              </group>
            );
          })}
        </group>

        {/* 5. Five Multi-Coated Spherical Meniscus Glass Elements */}
        {opticalElements.map((el, idx) => (
          <group key={idx} position={[0, 0, el.z]}>
            {/* Physical Glass Meniscus Base with Thin-Film Iridescence */}
            <mesh
              geometry={el.geom}
              material={materials.opticalGlassBase}
              renderOrder={12 + idx}
            />
            {/* Multi-Layer Anti-Reflective Coating Interference & Studio Window Parallax Pass */}
            <mesh
              geometry={el.geom}
              material={el.coatingMat}
              position={[0, 0, 0.0015]}
              renderOrder={18 + idx}
            />
          </group>
        ))}
      </group>
    </group>
  );
};
