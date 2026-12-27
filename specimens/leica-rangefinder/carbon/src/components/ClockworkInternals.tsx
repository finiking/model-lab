import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CameraMechanicalRef } from '../types';
import {
  computeMeshedGearAngle,
  createSpiralMainspringGeometry,
  createSpurGearGeometry,
} from '../procedural/geometries';
import {
  createFilmCassetteTexture,
  createFilmStripTextures,
  createShutterCurtainTexture,
} from '../procedural/textures';

interface ClockworkInternalsProps {
  mechRef: React.MutableRefObject<CameraMechanicalRef>;
}

const UPPER_MODULE = 0.0175;
// Exact 2D coordinates in upper horizontal gear plane (lx = wx, ly = -wz):
const G1_POS = { x: 0.78, y: -0.02, teeth: 22 }; // Main wind ratchet crown gear
const G2_POS = {
  x: 0.78 + 0.35 * Math.cos(0.08),
  y: -0.02 + 0.35 * Math.sin(0.08),
  teeth: 18,
}; // Take-up spool top gear (D12 = 0.350)
const G3_DX = -Math.sqrt(0.315 * 0.315 - 0.14 * 0.14);
const G3_POS = { x: 0.78 + G3_DX, y: 0.12, teeth: 14 }; // Sprocket shaft gear (D13 = 0.315, wz = -0.12)
const G4_DX = -Math.sqrt(0.28 * 0.28 - 0.062 * 0.062);
const G4_POS = { x: G3_POS.x + G4_DX, y: 0.058, teeth: 18 }; // Shutter cocking transfer (D34 = 0.280)
const G5_DX = -Math.sqrt(0.3675 * 0.3675 - 0.03 * 0.03);
const G5_POS = { x: G4_POS.x + G5_DX, y: 0.028, teeth: 24 }; // Mainspring barrel gear (D45 = 0.3675)
const G6_DX = -Math.sqrt(0.34125 * 0.34125 - 0.112 * 0.112);
const G6_POS = { x: G5_POS.x + G6_DX, y: 0.14, teeth: 15 }; // Left curtain drum pinion (D56 = 0.34125, wz = -0.14)

// Front-right vertical slow-speed escapement module (m = 0.015)
const ESC_MODULE = 0.015;
const E1_POS = { x: 0, y: 0, teeth: 20 };
const E2_POS = { x: 0.214, y: 0.108, teeth: 12 }; // hypot(0.214, 0.108) = 0.2397 ~ 0.240
const E3_POS = { x: 0.214, y: -0.087, teeth: 14 }; // distance from E2 = 0.195

export const ClockworkInternals: React.FC<ClockworkInternalsProps> = ({ mechRef }) => {
  // Upper gear refs
  const g1Ref = useRef<THREE.Mesh | null>(null);
  const g2Ref = useRef<THREE.Mesh | null>(null);
  const g3Ref = useRef<THREE.Mesh | null>(null);
  const g4Ref = useRef<THREE.Mesh | null>(null);
  const g5Ref = useRef<THREE.Mesh | null>(null);
  const g6Ref = useRef<THREE.Mesh | null>(null);
  const mainspringRef = useRef<THREE.Mesh | null>(null);
  const pawlRef = useRef<THREE.Group | null>(null);

  // Film transport refs
  const sprocketShaftRef = useRef<THREE.Group | null>(null);
  const takeupSpoolRef = useRef<THREE.Group | null>(null);
  const cassetteSpoolRef = useRef<THREE.Group | null>(null);

  // Focal-plane shutter curtain refs
  const curtain1GroupRef = useRef<THREE.Group | null>(null);
  const curtain1ClothRef = useRef<THREE.Mesh | null>(null);
  const curtain1EdgeRef = useRef<THREE.Mesh | null>(null);

  const curtain2GroupRef = useRef<THREE.Group | null>(null);
  const curtain2ClothRef = useRef<THREE.Mesh | null>(null);
  const curtain2EdgeRef = useRef<THREE.Mesh | null>(null);

  const leftRollerRef = useRef<THREE.Mesh | null>(null);
  const rightRollerRef = useRef<THREE.Mesh | null>(null);
  const gateExposureGlowRef = useRef<THREE.MeshBasicMaterial | null>(null);

  // Escapement governor refs
  const e1Ref = useRef<THREE.Mesh | null>(null);
  const e2Ref = useRef<THREE.Mesh | null>(null);
  const e3Ref = useRef<THREE.Mesh | null>(null);
  const palletForkRef = useRef<THREE.Group | null>(null);

  // Viewfinder flash refs
  const vfFlashLightRef = useRef<THREE.PointLight | null>(null);
  const vfGlowMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const vfBeamMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const { map: filmMap, alphaMap: filmAlpha } = useMemo(() => createFilmStripTextures(), []);
  const cassetteTex = useMemo(() => createFilmCassetteTexture(), []);
  const curtainTex = useMemo(() => createShutterCurtainTexture(), []);

  const geometries = useMemo(() => {
    return {
      g1: createSpurGearGeometry({
        teeth: G1_POS.teeth,
        module: UPPER_MODULE,
        thickness: 0.042,
        holeRadius: 0.036,
        spokes: 5,
        rimWidth: 0.034,
      }),
      g2: createSpurGearGeometry({
        teeth: G2_POS.teeth,
        module: UPPER_MODULE,
        thickness: 0.038,
        holeRadius: 0.034,
        spokes: 4,
        rimWidth: 0.03,
      }),
      g3: createSpurGearGeometry({
        teeth: G3_POS.teeth,
        module: UPPER_MODULE,
        thickness: 0.04,
        holeRadius: 0.028,
        spokes: 0,
      }),
      g4: createSpurGearGeometry({
        teeth: G4_POS.teeth,
        module: UPPER_MODULE,
        thickness: 0.036,
        holeRadius: 0.028,
        spokes: 4,
        rimWidth: 0.028,
      }),
      g5: createSpurGearGeometry({
        teeth: G5_POS.teeth,
        module: UPPER_MODULE,
        thickness: 0.034,
        holeRadius: 0.145, // Hollowed ring barrel so spiral mainspring inside is completely visible!
        spokes: 0,
        rimWidth: 0.038,
      }),
      g6: createSpurGearGeometry({
        teeth: G6_POS.teeth,
        module: UPPER_MODULE,
        thickness: 0.038,
        holeRadius: 0.026,
        spokes: 3,
        rimWidth: 0.026,
      }),
      sprocketWheel: createSpurGearGeometry({
        teeth: 8,
        module: 0.0255, // Pitch R = 0.102 -> matches film strip plane z = -0.222!
        thickness: 0.032,
        holeRadius: 0.038,
        spokes: 4,
        rimWidth: 0.022,
      }),
      e1: createSpurGearGeometry({
        teeth: E1_POS.teeth,
        module: ESC_MODULE,
        thickness: 0.026,
        holeRadius: 0.02,
        spokes: 5,
        rimWidth: 0.024,
      }),
      e2: createSpurGearGeometry({
        teeth: E2_POS.teeth,
        module: ESC_MODULE,
        thickness: 0.026,
        holeRadius: 0.018,
        spokes: 3,
        rimWidth: 0.02,
      }),
      e3: createSpurGearGeometry({
        teeth: E3_POS.teeth,
        module: ESC_MODULE,
        thickness: 0.024,
        holeRadius: 0.018,
        spokes: 4,
        rimWidth: 0.018,
      }),
      mainspring: createSpiralMainspringGeometry(4.4, 0.032, 0.136, 0.032, 0.006),
    };
  }, []);

  const materials = useMemo(() => {
    const polishedBrass = new THREE.MeshStandardMaterial({
      color: '#ebc054',
      metalness: 0.92,
      roughness: 0.19,
    });
    const warmCopperBrass = new THREE.MeshStandardMaterial({
      color: '#dfa344',
      metalness: 0.9,
      roughness: 0.24,
    });
    const brushedSteel = new THREE.MeshStandardMaterial({
      color: '#d4dae3',
      metalness: 0.93,
      roughness: 0.22,
    });
    const bluedSteel = new THREE.MeshStandardMaterial({
      color: '#284b8c',
      metalness: 0.9,
      roughness: 0.2,
    });
    const rubyJewel = new THREE.MeshPhysicalMaterial({
      color: '#e01148',
      emissive: '#450416',
      roughness: 0.08,
      metalness: 0.1,
      ior: 1.77,
      clearcoat: 1.0,
    });
    const skeletonChassis = new THREE.MeshStandardMaterial({
      color: '#1b1e25',
      metalness: 0.72,
      roughness: 0.44,
    });
    const curtainCloth = new THREE.MeshStandardMaterial({
      map: curtainTex,
      color: '#1b1d23',
      metalness: 0.12,
      roughness: 0.76,
      side: THREE.DoubleSide,
    });
    const prismGlass = new THREE.MeshPhysicalMaterial({
      color: '#dff6ff',
      emissive: '#102838',
      transparent: true,
      opacity: 0.55,
      roughness: 0.04,
      metalness: 0.15,
      ior: 1.62,
      reflectivity: 1.0,
      clearcoat: 1.0,
      depthWrite: false,
    });
    return {
      polishedBrass,
      warmCopperBrass,
      brushedSteel,
      bluedSteel,
      rubyJewel,
      skeletonChassis,
      curtainCloth,
      prismGlass,
    };
  }, [curtainTex]);

  useFrame(({ clock }, delta) => {
    const m = mechRef.current;
    const dt = Math.min(0.05, delta);

    // 1. Exact meshed gear angles for G1 -> G2 and G1 -> G3 -> G4 -> G5 -> G6
    const theta1 = m.driveGearAngle;
    const theta2 = computeMeshedGearAngle(
      theta1,
      G1_POS.teeth,
      G2_POS.teeth,
      G1_POS.x,
      G1_POS.y,
      G2_POS.x,
      G2_POS.y
    );
    const theta3 = computeMeshedGearAngle(
      theta1,
      G1_POS.teeth,
      G3_POS.teeth,
      G1_POS.x,
      G1_POS.y,
      G3_POS.x,
      G3_POS.y
    );
    const theta4 = computeMeshedGearAngle(
      theta3,
      G3_POS.teeth,
      G4_POS.teeth,
      G3_POS.x,
      G3_POS.y,
      G4_POS.x,
      G4_POS.y
    );
    const theta5 = computeMeshedGearAngle(
      theta4,
      G4_POS.teeth,
      G5_POS.teeth,
      G4_POS.x,
      G4_POS.y,
      G5_POS.x,
      G5_POS.y
    );
    const theta6 = computeMeshedGearAngle(
      theta5,
      G5_POS.teeth,
      G6_POS.teeth,
      G5_POS.x,
      G5_POS.y,
      G6_POS.x,
      G6_POS.y
    );

    if (g1Ref.current) g1Ref.current.rotation.z = theta1;
    if (g2Ref.current) g2Ref.current.rotation.z = theta2;
    if (g3Ref.current) g3Ref.current.rotation.z = theta3;
    if (g4Ref.current) g4Ref.current.rotation.z = theta4;
    if (g5Ref.current) g5Ref.current.rotation.z = theta5;
    if (g6Ref.current) g6Ref.current.rotation.z = theta6;

    // Ratchet pawl subtle tooth-riding flutter
    if (pawlRef.current) {
      const toothPhase = ((theta1 * G1_POS.teeth) / (Math.PI * 2)) % 1;
      pawlRef.current.rotation.z = -0.35 + Math.abs(Math.sin(toothPhase * Math.PI)) * 0.14;
    }

    // Coiled spiral mainspring tightens with cockProgress and uncoils on fire!
    if (mainspringRef.current) {
      const tight = m.cockProgress;
      const s = 1 - tight * 0.11;
      mainspringRef.current.scale.set(s, 1, s);
      mainspringRef.current.rotation.y = -theta5 + tight * 1.4;
    }

    // 2. Sprocket shaft, Take-up spool, Cassette spool & Perforated 35mm Film Strip UV scroll
    if (sprocketShaftRef.current) {
      // Note: parent gear plane is rotated X by -PI/2, so local +Z corresponds to world +Y!
      sprocketShaftRef.current.rotation.y = theta3;
    }
    if (takeupSpoolRef.current) {
      takeupSpoolRef.current.rotation.y = theta2;
    }
    if (cassetteSpoolRef.current) {
      cassetteSpoolRef.current.rotation.y = -m.filmAdvanceFrames * 1.85;
    }

    // 1 tile = 2 frames => 0.5 UV units per frame
    const uvOffset = -(m.filmAdvanceFrames * 0.5) % 1;
    filmMap.offset.x = uvOffset;
    filmAlpha.offset.x = uvOffset;

    // 3. Dual Horizontal Focal-Plane Cloth Shutter Curtains across gate [-0.35, +0.41] (width = 0.76)
    const gateLeft = -0.35;
    const gateRight = 0.41;
    const gateWidth = gateRight - gateLeft;

    // Curtain 1 spans from gateLeft to xEdge1 (covers gate when c1Pos = 1, retracts left when c1Pos = 0)
    const c1Width = Math.max(0.025, m.curtain1Pos * gateWidth);
    if (curtain1ClothRef.current && curtain1EdgeRef.current) {
      curtain1ClothRef.current.scale.x = c1Width;
      curtain1ClothRef.current.position.x = gateLeft + c1Width * 0.5;
      curtain1EdgeRef.current.position.x = gateLeft + c1Width;
    }

    // Curtain 2 spans from xEdge2 to gateRight (covers gate when c2Pos = 0, retracts right when c2Pos = 1)
    const c2Width = Math.max(0.025, (1 - m.curtain2Pos) * gateWidth);
    if (curtain2ClothRef.current && curtain2EdgeRef.current) {
      curtain2ClothRef.current.scale.x = c2Width;
      curtain2ClothRef.current.position.x = gateRight - c2Width * 0.5;
      curtain2EdgeRef.current.position.x = gateRight - c2Width;
    }

    // Roller drums spin with curtain position
    const rollerAngle = (m.curtain1Pos + m.curtain2Pos) * 4.5;
    if (leftRollerRef.current) leftRollerRef.current.rotation.y = rollerAngle;
    if (rightRollerRef.current) rightRollerRef.current.rotation.y = rollerAngle;

    // Subtle film emulsion light exposure shimmer when slit between curtain 1 and curtain 2 is open
    if (gateExposureGlowRef.current) {
      const openSlit = Math.max(0, m.curtain2Pos - m.curtain1Pos);
      gateExposureGlowRef.current.opacity =
        m.shutterPhase === 'firing' ? Math.min(0.55, openSlit * 0.52) : 0;
    }

    // 4. Front-right Watchmaker Slow-Speed Escapement Governor
    m.escapementSpinBoost = Math.max(0, m.escapementSpinBoost - dt * 2.8);
    const windVel = m.autoWinding || m.isDraggingLever ? 2.2 : 0.18;
    const fireSpin = m.shutterPhase === 'firing' ? 18.0 : m.escapementSpinBoost * 9.0;
    m.escapementAngle += dt * (windVel + fireSpin);

    const eTheta1 = m.escapementAngle;
    const eTheta2 = computeMeshedGearAngle(
      eTheta1,
      E1_POS.teeth,
      E2_POS.teeth,
      E1_POS.x,
      E1_POS.y,
      E2_POS.x,
      E2_POS.y
    );
    const eTheta3 = computeMeshedGearAngle(
      eTheta2,
      E2_POS.teeth,
      E3_POS.teeth,
      E2_POS.x,
      E2_POS.y,
      E3_POS.x,
      E3_POS.y
    );

    if (e1Ref.current) e1Ref.current.rotation.z = eTheta1;
    if (e2Ref.current) e2Ref.current.rotation.z = eTheta2;
    if (e3Ref.current) e3Ref.current.rotation.z = eTheta3;
    if (palletForkRef.current) {
      const oscAmp = m.shutterPhase === 'firing' || m.escapementSpinBoost > 0.1 ? 0.24 : 0.04;
      palletForkRef.current.rotation.z =
        Math.sin(clock.elapsedTime * 54 + eTheta3 * 7) * oscAmp;
    }

    // 5. Viewfinder & Rangefinder Optical Flash Feedback
    const flash = m.flashIntensity;
    if (vfFlashLightRef.current) {
      vfFlashLightRef.current.intensity = flash * 10.5;
    }
    if (vfGlowMatRef.current) {
      vfGlowMatRef.current.emissiveIntensity = 0.25 + flash * 8.5;
      vfGlowMatRef.current.opacity = 0.55 + flash * 0.42;
    }
    if (vfBeamMatRef.current) {
      vfBeamMatRef.current.opacity = 0.07 + flash * 0.78;
    }
  });

  const upperShafts = [G1_POS, G2_POS, G3_POS, G4_POS, G5_POS, G6_POS];

  return (
    <group>
      {/* ===================================================================== */}
      {/* A. INTERNAL DIE-CAST SKELETON CHASSIS & FILM GATE BAFFLE              */}
      {/* ===================================================================== */}
      {/* Upper Clockwork Bridge Deck with cutouts */}
      <mesh position={[0.18, 0.555, -0.05]} material={materials.skeletonChassis}>
        <boxGeometry args={[1.82, 0.022, 0.44]} />
      </mesh>
      {/* Lower Base Chassis Rail */}
      <mesh position={[0, -0.58, -0.04]} material={materials.skeletonChassis}>
        <boxGeometry args={[1.92, 0.036, 0.52]} />
      </mesh>

      {/* Precision 24x36mm Film Gate Frame behind Lens Mount */}
      <group position={[0.03, -0.1, -0.19]}>
        {/* Top & Bottom Gate Rails */}
        <mesh position={[0, 0.275, 0]} material={materials.skeletonChassis}>
          <boxGeometry args={[0.92, 0.07, 0.045]} />
        </mesh>
        <mesh position={[0, -0.275, 0]} material={materials.skeletonChassis}>
          <boxGeometry args={[0.92, 0.07, 0.045]} />
        </mesh>
        {/* Left & Right Gate Pillars */}
        <mesh position={[-0.415, 0, 0]} material={materials.skeletonChassis}>
          <boxGeometry args={[0.09, 0.62, 0.045]} />
        </mesh>
        <mesh position={[0.415, 0, 0]} material={materials.skeletonChassis}>
          <boxGeometry args={[0.09, 0.62, 0.045]} />
        </mesh>
        {/* Machined Silver Film Guide Rails */}
        <mesh position={[0, 0.252, -0.025]} material={materials.brushedSteel}>
          <boxGeometry args={[0.96, 0.014, 0.01]} />
        </mesh>
        <mesh position={[0, -0.252, -0.025]} material={materials.brushedSteel}>
          <boxGeometry args={[0.96, 0.014, 0.01]} />
        </mesh>
      </group>

      {/* ===================================================================== */}
      {/* B. UPPER HORIZONTAL MESHING BRASS GEAR TRAIN (G1..G6 + MAINSPRING)    */}
      {/* ===================================================================== */}
      <group position={[0, 0.615, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh
          ref={g1Ref}
          position={[G1_POS.x, G1_POS.y, 0]}
          geometry={geometries.g1}
          material={materials.polishedBrass}
        />
        <mesh
          ref={g2Ref}
          position={[G2_POS.x, G2_POS.y, 0]}
          geometry={geometries.g2}
          material={materials.warmCopperBrass}
        />
        <mesh
          ref={g3Ref}
          position={[G3_POS.x, G3_POS.y, 0]}
          geometry={geometries.g3}
          material={materials.polishedBrass}
        />
        <mesh
          ref={g4Ref}
          position={[G4_POS.x, G4_POS.y, 0]}
          geometry={geometries.g4}
          material={materials.warmCopperBrass}
        />
        <mesh
          ref={g5Ref}
          position={[G5_POS.x, G5_POS.y, 0]}
          geometry={geometries.g5}
          material={materials.polishedBrass}
        />
        <mesh
          ref={g6Ref}
          position={[G6_POS.x, G6_POS.y, 0]}
          geometry={geometries.g6}
          material={materials.warmCopperBrass}
        />

        {/* Spring-Loaded Blued-Steel Ratchet Pawl engaging G1 */}
        <group ref={pawlRef} position={[G1_POS.x - 0.08, G1_POS.y - 0.215, 0.028]}>
          <mesh position={[0.075, 0.018, 0]} material={materials.bluedSteel}>
            <boxGeometry args={[0.15, 0.024, 0.018]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.polishedBrass}>
            <cylinderGeometry args={[0.016, 0.016, 0.032, 16]} />
          </mesh>
        </group>

        {/* Steel Axles + Synthetic Ruby Watchmaker Jewel Bearings on all 6 Gear Centers */}
        {upperShafts.map((s, idx) => (
          <group key={idx} position={[s.x, s.y, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brushedSteel}>
              <cylinderGeometry args={[0.021, 0.021, 0.14, 20]} />
            </mesh>
            <mesh position={[0, 0, 0.032]} material={materials.rubyJewel}>
              <torusGeometry args={[0.027, 0.008, 12, 24]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Coiled Blued-Steel Spiral Mainspring inside Skeletonized Gear G5 */}
      <mesh
        ref={mainspringRef}
        position={[G5_POS.x, 0.615, -G5_POS.y]}
        geometry={geometries.mainspring}
        material={materials.bluedSteel}
      />

      {/* Shutter Release Vertical Plunger Linkage Rod descending from Shutter Button */}
      <mesh position={[G1_POS.x, 0.36, -G1_POS.y]} material={materials.brushedSteel}>
        <cylinderGeometry args={[0.016, 0.016, 0.68, 16]} />
      </mesh>

      {/* ===================================================================== */}
      {/* C. FRONT-RIGHT WATCHMAKER SLOW-SPEED ESCAPEMENT GOVERNOR              */}
      {/* ===================================================================== */}
      <group position={[0.68, -0.34, 0.215]}>
        {/* Brass Escapement Sub-plate */}
        <mesh position={[0.1, 0.01, -0.026]} material={materials.skeletonChassis}>
          <boxGeometry args={[0.42, 0.36, 0.018]} />
        </mesh>

        <mesh
          ref={e1Ref}
          position={[E1_POS.x, E1_POS.y, 0]}
          geometry={geometries.e1}
          material={materials.polishedBrass}
        />
        <mesh
          ref={e2Ref}
          position={[E2_POS.x, E2_POS.y, 0]}
          geometry={geometries.e2}
          material={materials.warmCopperBrass}
        />
        <mesh
          ref={e3Ref}
          position={[E3_POS.x, E3_POS.y, 0]}
          geometry={geometries.e3}
          material={materials.polishedBrass}
        />

        {/* Ruby Jewel Caps on Escapement Axles */}
        {[E1_POS, E2_POS, E3_POS].map((ep, idx) => (
          <group key={idx} position={[ep.x, ep.y, 0.016]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brushedSteel}>
              <cylinderGeometry args={[0.014, 0.014, 0.04, 16]} />
            </mesh>
            <mesh material={materials.rubyJewel}>
              <torusGeometry args={[0.02, 0.006, 10, 20]} />
            </mesh>
          </group>
        ))}

        {/* Oscillating Blued-Steel Anchor Pallet Fork */}
        <group ref={palletForkRef} position={[E3_POS.x - 0.11, E3_POS.y - 0.06, 0.014]}>
          <mesh position={[0.055, 0.025, 0]} rotation={[0, 0, 0.38]} material={materials.bluedSteel}>
            <boxGeometry args={[0.13, 0.018, 0.014]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.rubyJewel}>
            <cylinderGeometry args={[0.014, 0.014, 0.022, 14]} />
          </mesh>
        </group>
      </group>

      {/* ===================================================================== */}
      {/* D. 35MM FILM CASSETTE, PERFORATED STRIP, SPROCKETS & TAKE-UP SPOOL    */}
      {/* ===================================================================== */}
      {/* 1. Left Chamber: Vintage 35mm Film Cassette (x = -1.00, z = -0.02) */}
      <group position={[-1.0, -0.09, -0.02]}>
        {/* Outer Cutaway Metal Cartridge Shell (290 deg arc so inner wound film roll is visible!) */}
        <mesh rotation={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.235, 0.235, 0.86, 48, 1, false, 0, Math.PI * 1.62]} />
          <meshStandardMaterial
            map={cassetteTex}
            metalness={0.55}
            roughness={0.32}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Top & Bottom Crimped End Caps */}
        <mesh position={[0, 0.435, 0]} material={materials.skeletonChassis}>
          <cylinderGeometry args={[0.242, 0.242, 0.026, 40]} />
        </mesh>
        <mesh position={[0, -0.435, 0]} material={materials.skeletonChassis}>
          <cylinderGeometry args={[0.242, 0.242, 0.026, 40]} />
        </mesh>
        {/* Inner Rotating Film Spool & Wound Celluloid Roll */}
        <group ref={cassetteSpoolRef}>
          <mesh>
            <cylinderGeometry args={[0.188, 0.188, 0.72, 36]} />
            <meshStandardMaterial color="#472615" roughness={0.35} metalness={0.18} />
          </mesh>
          {/* Protruding Splined Spool Hub & Rewind Coupling Shaft up to Top Plate */}
          <mesh position={[0, 0.62, 0]} material={materials.brushedSteel}>
            <cylinderGeometry args={[0.048, 0.048, 0.56, 20]} />
          </mesh>
          {/* Crossbar pin so rotation inside cassette is visually unmistakable */}
          <mesh position={[0, 0.48, 0]} material={materials.polishedBrass}>
            <boxGeometry args={[0.13, 0.025, 0.025]} />
          </mesh>
        </group>
        {/* Velvet Light-Trap Exit Lip */}
        <mesh position={[0.18, 0, -0.17]} rotation={[0, 0.32, 0]} material={materials.skeletonChassis}>
          <boxGeometry args={[0.09, 0.82, 0.045]} />
        </mesh>
      </group>

      {/* 2. Vertical Brass Sprocket Drum Shaft (coaxial with G3 at x = 0.498, z = -0.12) */}
      <group ref={sprocketShaftRef} position={[G3_POS.x, -0.1, -G3_POS.y]}>
        <mesh material={materials.brushedSteel}>
          <cylinderGeometry args={[0.042, 0.042, 1.18, 24]} />
        </mesh>
        <mesh material={materials.skeletonChassis}>
          <cylinderGeometry args={[0.088, 0.088, 0.52, 28]} />
        </mesh>
        {/* Top & Bottom 8-Tooth Brass Sprocket Wheels engaging the 35mm Film Perforations! */}
        <mesh
          position={[0, 0.295, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={geometries.sprocketWheel}
          material={materials.polishedBrass}
        />
        <mesh
          position={[0, -0.295, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={geometries.sprocketWheel}
          material={materials.polishedBrass}
        />
      </group>

      {/* 3. Right Chamber: Slotted Brass & Celluloid Film Take-Up Spool (coaxial with G2) */}
      <group ref={takeupSpoolRef} position={[G2_POS.x, -0.09, -G2_POS.y]}>
        <mesh position={[0, 0.12, 0]} material={materials.brushedSteel}>
          <cylinderGeometry args={[0.038, 0.038, 1.24, 24]} />
        </mesh>
        {/* Wound Exposed Film Roll on Take-up Spool */}
        <mesh>
          <cylinderGeometry args={[0.155, 0.155, 0.7, 36]} />
          <meshStandardMaterial color="#4b2816" roughness={0.32} metalness={0.2} />
        </mesh>
        {/* Brass Take-up Flanges with Radial Slots */}
        <mesh position={[0, 0.365, 0]} material={materials.polishedBrass}>
          <cylinderGeometry args={[0.185, 0.185, 0.022, 32]} />
        </mesh>
        <mesh position={[0, -0.365, 0]} material={materials.polishedBrass}>
          <cylinderGeometry args={[0.185, 0.185, 0.022, 32]} />
        </mesh>
        <mesh position={[0, 0.38, 0]} material={materials.skeletonChassis}>
          <boxGeometry args={[0.32, 0.014, 0.032]} />
        </mesh>
      </group>

      {/* 4. Perforated 35mm Celluloid Film Strip spanning Cassette -> Gate -> Sprockets -> Take-up */}
      <mesh position={[0.06, -0.1, -0.224]}>
        <planeGeometry args={[1.92, 0.7, 24, 1]} />
        <meshPhysicalMaterial
          map={filmMap}
          alphaMap={filmAlpha}
          transparent
          alphaTest={0.35}
          roughness={0.22}
          metalness={0.08}
          clearcoat={0.9}
          clearcoatRoughness={0.12}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Film Emulsion Flash/Exposure Highlight Plane right inside 24x36mm Gate */}
      <mesh position={[0.03, -0.1, -0.218]}>
        <planeGeometry args={[0.72, 0.48]} />
        <meshBasicMaterial
          ref={gateExposureGlowRef}
          color="#ffe3a8"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* ===================================================================== */}
      {/* E. DUAL HORIZONTAL FOCAL-PLANE CLOTH SHUTTER CURTAINS                 */}
      {/* ===================================================================== */}
      <group position={[0, -0.1, -0.152]}>
        {/* Left & Right Brass/Steel Shutter Roller Drums */}
        <mesh ref={leftRollerRef} position={[-0.43, 0, -0.008]} material={materials.brushedSteel}>
          <cylinderGeometry args={[0.034, 0.034, 0.62, 24]} />
        </mesh>
        <mesh ref={rightRollerRef} position={[0.45, 0, -0.008]} material={materials.polishedBrass}>
          <cylinderGeometry args={[0.034, 0.034, 0.62, 24]} />
        </mesh>

        {/* First Curtain (Opening Curtain) */}
        <group ref={curtain1GroupRef} position={[0, 0, 0.004]}>
          <mesh ref={curtain1ClothRef} material={materials.curtainCloth}>
            <planeGeometry args={[1, 0.52]} />
          </mesh>
          {/* Brushed Aluminum Vertical Leading-Edge Lath */}
          <mesh ref={curtain1EdgeRef} material={materials.brushedSteel}>
            <boxGeometry args={[0.014, 0.53, 0.008]} />
          </mesh>
        </group>

        {/* Second Curtain (Closing Curtain) */}
        <group ref={curtain2GroupRef} position={[0, 0, -0.004]}>
          <mesh ref={curtain2ClothRef} material={materials.curtainCloth}>
            <planeGeometry args={[1, 0.52]} />
          </mesh>
          {/* Brass Vertical Trailing-Edge Lath */}
          <mesh ref={curtain2EdgeRef} material={materials.polishedBrass}>
            <boxGeometry args={[0.014, 0.53, 0.008]} />
          </mesh>
        </group>
      </group>

      {/* ===================================================================== */}
      {/* F. RANGEFINDER OPTICAL BENCH & VIEWFINDER XENON FLASH FEEDBACK        */}
      {/* ===================================================================== */}
      <group position={[0, 0.54, 0]}>
        {/* 1. Main Bright-Line Viewfinder Window & Eyepiece Optical Tunnel (x = -0.66) */}
        <group position={[-0.66, 0, 0]}>
          {/* Front Viewfinder Beveled Chrome Frame */}
          <mesh position={[0, 0, 0.352]} material={materials.brushedSteel}>
            <boxGeometry args={[0.315, 0.225, 0.024]} />
          </mesh>
          {/* Front Viewfinder Optical Flash/Glass Block */}
          <mesh position={[0, 0, 0.342]}>
            <boxGeometry args={[0.275, 0.185, 0.038]} />
            <meshStandardMaterial
              ref={vfGlowMatRef}
              color="#cceeff"
              emissive="#aef2ff"
              emissiveIntensity={0.25}
              transparent
              opacity={0.58}
              roughness={0.08}
              metalness={0.15}
            />
          </mesh>

          {/* Internal 45° Beam-Combiner Semi-Silvered Mirror */}
          <mesh position={[0, 0, 0.06]} rotation={[0, Math.PI / 4, 0]} material={materials.prismGlass}>
            <boxGeometry args={[0.21, 0.17, 0.018]} />
          </mesh>

          {/* Golden 50mm Bright-Line Reticle Mask inside Viewfinder */}
          <mesh position={[0, 0, 0.18]} material={materials.polishedBrass}>
            <ringGeometry args={[0.072, 0.082, 4]} />
          </mesh>

          {/* Rear Viewfinder Eyepiece Bezel & Ocular Lens */}
          <mesh
            position={[0, 0, -0.382]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.skeletonChassis}
          >
            <cylinderGeometry args={[0.115, 0.122, 0.048, 32]} />
          </mesh>
          <mesh position={[0, 0, -0.402]} rotation={[Math.PI / 2, 0, 0]} material={materials.prismGlass}>
            <cylinderGeometry args={[0.088, 0.088, 0.015, 28]} />
          </mesh>

          {/* Dynamic PointLight for Viewfinder Flash Feedback */}
          <pointLight
            ref={vfFlashLightRef}
            position={[0, 0, 0.38]}
            color="#d6f5ff"
            intensity={0}
            distance={2.8}
            decay={1.8}
          />
        </group>

        {/* 2. Center Frosted Frame-Line Illumination Window (x = -0.24) */}
        <group position={[-0.24, 0, 0.345]}>
          <mesh material={materials.brushedSteel}>
            <boxGeometry args={[0.165, 0.19, 0.022]} />
          </mesh>
          <mesh position={[0, 0, 0.004]}>
            <boxGeometry args={[0.135, 0.158, 0.026]} />
            <meshPhysicalMaterial
              color="#f2f6fa"
              roughness={0.45}
              transparent
              opacity={0.78}
              clearcoat={1}
            />
          </mesh>
        </group>

        {/* 3. Right Secondary Rangefinder Prism Window (x = +0.26) */}
        <group position={[0.26, 0, 0]}>
          <mesh position={[0, 0, 0.35]} material={materials.brushedSteel}>
            <boxGeometry args={[0.17, 0.175, 0.022]} />
          </mesh>
          <mesh position={[0, 0, 0.342]}>
            <boxGeometry args={[0.136, 0.14, 0.028]} />
            <meshPhysicalMaterial
              color="#ffd685"
              emissive="#332005"
              transparent
              opacity={0.62}
              roughness={0.06}
              clearcoat={1}
            />
          </mesh>
          {/* Internal 45° Rangefinder Prism & Brass Coupling Cam Arm */}
          <mesh position={[0, 0, 0.16]} rotation={[0, -Math.PI / 4, 0]} material={materials.prismGlass}>
            <boxGeometry args={[0.15, 0.14, 0.15]} />
          </mesh>
          <mesh position={[-0.12, -0.15, 0.16]} rotation={[0, 0, 0.35]} material={materials.polishedBrass}>
            <boxGeometry args={[0.032, 0.28, 0.022]} />
          </mesh>
        </group>

        {/* Horizontal Coincidence Rangefinder Optical Beam Path (flashes brightly on shutter release!) */}
        <mesh position={[-0.2, 0, 0.12]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.026, 0.026, 0.92, 16]} />
          <meshBasicMaterial
            ref={vfBeamMatRef}
            color="#9ceeff"
            transparent
            opacity={0.07}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
};
