import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import {
  CameraMechanicalRef,
  ShellMode,
  SHUTTER_SPEEDS,
} from '../types';
import {
  createCurvedEndCapGeometry,
  createFrontShellGeometry,
  createRearShellGeometry,
  createStadiumPlateGeometry,
  createStadiumRimGeometry,
  createWindLeverArmGeometry,
} from '../procedural/geometries';
import {
  createFrameCounterTexture,
  createShutterDialTexture,
} from '../procedural/textures';

interface TransparentBodyAndControlsProps {
  mechRef: React.MutableRefObject<CameraMechanicalRef>;
  shellMode: ShellMode;
  shutterSpeedIndex: number;
  frameCount: number;
  onManualLeverDelta: (deltaPull: number) => void;
  onManualLeverEnd: () => void;
  onTriggerAutoWind: () => void;
  onPressShutter: () => void;
  onCycleShutterSpeed: () => void;
  onSetOrbitEnabled: (enabled: boolean) => void;
}

const LEVER_PIVOT = new THREE.Vector3(0.78, 0.825, 0.02);
// Standby sticks cleanly out at right (+X, slight +Z); pulling swings smoothly around -Z clearing the shutter dial!
const LEVER_REST_ROT_Y = -0.18;
const LEVER_SWEEP_RAD = 1.85;

export const TransparentBodyAndControls: React.FC<TransparentBodyAndControlsProps> = ({
  mechRef,
  shellMode,
  shutterSpeedIndex,
  frameCount,
  onManualLeverDelta,
  onManualLeverEnd,
  onTriggerAutoWind,
  onPressShutter,
  onCycleShutterSpeed,
  onSetOrbitEnabled,
}) => {
  const { camera, gl } = useThree();

  const leverGroupRef = useRef<THREE.Group | null>(null);
  const shutterPlungerRef = useRef<THREE.Group | null>(null);
  const shutterDialRef = useRef<THREE.Group | null>(null);
  const rewindKnobRef = useRef<THREE.Group | null>(null);
  const counterDiscRef = useRef<THREE.Mesh | null>(null);
  const readyRingMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const [hoveredPart, setHoveredPart] = useState<'lever' | 'shutter' | 'dial' | null>(null);

  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    totalTravelPx: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    totalTravelPx: 0,
  });

  useEffect(() => {
    document.body.style.cursor = hoveredPart
      ? hoveredPart === 'lever'
        ? 'grab'
        : 'pointer'
      : 'default';
    return () => {
      document.body.style.cursor = 'default';
    };
  }, [hoveredPart]);

  // Global window pointermove / pointerup while dragging the 3D Wind Lever
  useEffect(() => {
    const pPivot = new THREE.Vector3();
    const pTip = new THREE.Vector3();
    const pTipNext = new THREE.Vector3();

    const handleMove = (ev: PointerEvent) => {
      const st = dragStateRef.current;
      if (!st.active) return;

      const dx = ev.clientX - st.lastX;
      const dy = ev.clientY - st.lastY;
      st.lastX = ev.clientX;
      st.lastY = ev.clientY;
      st.totalTravelPx += Math.hypot(dx, dy);

      // Compute exact 2D screen tangent direction of positive wind at current lever angle!
      const rect = gl.domElement.getBoundingClientRect();
      const curPull = mechRef.current.leverPull;
      const curRotY = LEVER_REST_ROT_Y + curPull * LEVER_SWEEP_RAD;
      const nextRotY = curRotY + 0.08;

      pPivot.copy(LEVER_PIVOT);
      pTip.set(
        LEVER_PIVOT.x + Math.cos(curRotY) * 0.52,
        LEVER_PIVOT.y,
        LEVER_PIVOT.z - Math.sin(curRotY) * 0.52
      );
      pTipNext.set(
        LEVER_PIVOT.x + Math.cos(nextRotY) * 0.52,
        LEVER_PIVOT.y,
        LEVER_PIVOT.z - Math.sin(nextRotY) * 0.52
      );

      pTip.project(camera);
      pTipNext.project(camera);

      let tx = ((pTipNext.x - pTip.x) * 0.5) * rect.width;
      let ty = (-(pTipNext.y - pTip.y) * 0.5) * rect.height;
      const tLen = Math.hypot(tx, ty);

      let deltaPull = 0;
      if (tLen > 0.5) {
        tx /= tLen;
        ty /= tLen;
        // ~145px drag along the projected arc completes 100% full wind stroke
        deltaPull = (dx * tx + dy * ty) / 145;
      } else {
        deltaPull = -dx / 150;
      }

      onManualLeverDelta(deltaPull);
    };

    const handleUp = () => {
      const st = dragStateRef.current;
      if (!st.active) return;
      st.active = false;
      mechRef.current.isDraggingLever = false;
      onSetOrbitEnabled(true);
      document.body.style.cursor = hoveredPart ? 'grab' : 'default';

      // Quick tap (< 7px movement) triggers smooth full auto-wind stroke!
      if (st.totalTravelPx < 7) {
        onTriggerAutoWind();
      } else {
        onManualLeverEnd();
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [
    camera,
    gl,
    hoveredPart,
    mechRef,
    onManualLeverDelta,
    onManualLeverEnd,
    onSetOrbitEnabled,
    onTriggerAutoWind,
  ]);

  const shutterDialTex = useMemo(() => createShutterDialTexture(), []);
  const counterTex = useMemo(() => createFrameCounterTexture(), []);

  const geometries = useMemo(() => {
    const topHoles = [
      { x: 0.78, z: 0.02, r: 0.088 }, // Wind lever / shutter coaxial shaft
      { x: 0.24, z: 0.02, r: 0.065 }, // Shutter speed dial shaft
      { x: -1.0, z: -0.02, r: 0.068 }, // Rewind crank shaft
      { x: 1.08, z: 0.14, r: 0.072 }, // Frame counter window
    ];
    return {
      frontShell: createFrontShellGeometry(2.04, 1.56, 0.032),
      rearShell: createRearShellGeometry(2.04, 1.56, 0.032),
      leftCap: createCurvedEndCapGeometry('left', 0.36, 0.032, 1.56),
      rightCap: createCurvedEndCapGeometry('right', 0.36, 0.032, 1.56),
      topPlate: createStadiumPlateGeometry(2.04, 0.36, 0.034, topHoles, 0.006),
      bottomPlate: createStadiumPlateGeometry(2.04, 0.36, 0.038, [], 0.006),
      perimeterRim: createStadiumRimGeometry(2.04, 0.365, 0.024, 0.022),
      leverArm: createWindLeverArmGeometry(),
    };
  }, []);

  const shellConfig = useMemo(() => {
    if (shellMode === 'smoked') {
      return { color: '#ecd5b4', opacity: 0.35, edgeOpacity: 0.55 };
    }
    if (shellMode === 'xray') {
      return { color: '#e4f6ff', opacity: 0.085, edgeOpacity: 0.26 };
    }
    return { color: '#edf6ff', opacity: 0.2, edgeOpacity: 0.42 };
  }, [shellMode]);

  const materials = useMemo(() => {
    const chrome = new THREE.MeshStandardMaterial({
      color: '#e5e9f0',
      metalness: 0.94,
      roughness: 0.17,
    });
    const champagneTrim = new THREE.MeshStandardMaterial({
      color: '#dcdad2',
      metalness: 0.88,
      roughness: 0.24,
    });
    const brass = new THREE.MeshStandardMaterial({
      color: '#ebc054',
      metalness: 0.92,
      roughness: 0.2,
    });
    const eboniteTip = new THREE.MeshStandardMaterial({
      color: '#17191f',
      metalness: 0.35,
      roughness: 0.42,
    });
    const redMedallion = new THREE.MeshPhysicalMaterial({
      color: '#cf1924',
      roughness: 0.18,
      metalness: 0.12,
      clearcoat: 1.0,
    });
    return { chrome, champagneTrim, brass, eboniteTip, redMedallion };
  }, []);

  useFrame(({ clock }, delta) => {
    const m = mechRef.current;
    const dt = Math.min(0.05, delta);

    // 1. Wind Lever angular sweep around Y axis
    if (leverGroupRef.current) {
      leverGroupRef.current.rotation.y = LEVER_REST_ROT_Y + m.leverPull * LEVER_SWEEP_RAD;
    }

    // 2. Shutter Release Button vertical depression
    if (shutterPlungerRef.current) {
      shutterPlungerRef.current.position.y = -m.shutterButtonPress * 0.044;
    }

    // 3. Shutter Speed Dial smooth rotation
    if (shutterDialRef.current) {
      const targetDial = SHUTTER_SPEEDS[shutterSpeedIndex]?.dialAngle ?? 0;
      shutterDialRef.current.rotation.y +=
        (targetDial - shutterDialRef.current.rotation.y) * Math.min(1, dt * 14);
    }

    // 4. Rewind Crank rotates coupled to 35mm film advance!
    if (rewindKnobRef.current) {
      rewindKnobRef.current.rotation.y = -m.filmAdvanceFrames * 1.85;
    }

    // 5. Frame Counter Disc rotation
    if (counterDiscRef.current) {
      const targetCounter = -((frameCount % 38) / 38) * Math.PI * 2;
      counterDiscRef.current.rotation.y +=
        (targetCounter - counterDiscRef.current.rotation.y) * Math.min(1, dt * 10);
    }

    // 6. Subtle interactive glow ring around collar
    if (readyRingMatRef.current) {
      const pulse = 0.55 + 0.45 * Math.sin(clock.elapsedTime * 4.2);
      if (m.isCocked) {
        readyRingMatRef.current.color.set('#38f2a6');
        readyRingMatRef.current.opacity = 0.35 + pulse * 0.45;
      } else {
        readyRingMatRef.current.color.set('#ffb844');
        readyRingMatRef.current.opacity = hoveredPart === 'lever' ? 0.65 : 0.18 + pulse * 0.22;
      }
    }
  });

  const handleLeverPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onSetOrbitEnabled(false);
    mechRef.current.isDraggingLever = true;
    mechRef.current.autoWinding = false;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      totalTravelPx: 0,
    };
    document.body.style.cursor = 'grabbing';
  };

  return (
    <group>
      {/* ===================================================================== */}
      {/* A. 6-PANEL PRECISION TRANSPARENT CRYSTAL POLYCARBONATE SHELL          */}
      {/* ===================================================================== */}
      <group>
        {/* Front Crystal Faceplate (z = +0.36) */}
        <mesh position={[0, 0, 0.36]} geometry={geometries.frontShell} renderOrder={8}>
          <meshPhysicalMaterial
            color={shellConfig.color}
            transparent
            opacity={shellConfig.opacity}
            roughness={0.05}
            metalness={0.04}
            ior={1.53}
            reflectivity={0.95}
            clearcoat={1}
            clearcoatRoughness={0.035}
            envMapIntensity={2.1}
            depthWrite={false}
          />
        </mesh>

        {/* Rear Crystal Plate (z = -0.36) */}
        <mesh position={[0, 0, -0.36]} geometry={geometries.rearShell} renderOrder={8}>
          <meshPhysicalMaterial
            color={shellConfig.color}
            transparent
            opacity={shellConfig.opacity}
            roughness={0.05}
            metalness={0.04}
            ior={1.53}
            reflectivity={0.95}
            clearcoat={1}
            clearcoatRoughness={0.035}
            envMapIntensity={2.0}
            depthWrite={false}
          />
        </mesh>

        {/* Left & Right Semicircular Curved Crystal End Caps */}
        <mesh position={[-1.02, 0, 0]} geometry={geometries.leftCap} renderOrder={8}>
          <meshPhysicalMaterial
            color={shellConfig.color}
            transparent
            opacity={shellConfig.opacity * 1.1}
            roughness={0.05}
            metalness={0.04}
            ior={1.53}
            clearcoat={1}
            envMapIntensity={2.1}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[1.02, 0, 0]} geometry={geometries.rightCap} renderOrder={8}>
          <meshPhysicalMaterial
            color={shellConfig.color}
            transparent
            opacity={shellConfig.opacity * 1.1}
            roughness={0.05}
            metalness={0.04}
            ior={1.53}
            clearcoat={1}
            envMapIntensity={2.1}
            depthWrite={false}
          />
        </mesh>

        {/* Top & Bottom Crystal Stadium Plates */}
        <mesh position={[0, 0.78, 0]} geometry={geometries.topPlate} renderOrder={9}>
          <meshPhysicalMaterial
            color={shellConfig.color}
            transparent
            opacity={shellConfig.opacity * 1.08}
            roughness={0.045}
            metalness={0.05}
            ior={1.53}
            clearcoat={1}
            envMapIntensity={2.2}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, -0.78, 0]} geometry={geometries.bottomPlate} renderOrder={9}>
          <meshPhysicalMaterial
            color={shellConfig.color}
            transparent
            opacity={shellConfig.opacity * 1.2}
            roughness={0.06}
            metalness={0.06}
            ior={1.53}
            clearcoat={1}
            envMapIntensity={1.9}
            depthWrite={false}
          />
        </mesh>

        {/* Satin Champagne-Chrome Perimeter Structural Bezels (Top & Bottom Stadium Seams) */}
        <mesh
          position={[0, 0.766, 0]}
          geometry={geometries.perimeterRim}
          material={materials.champagneTrim}
        />
        <mesh
          position={[0, -0.766, 0]}
          geometry={geometries.perimeterRim}
          material={materials.champagneTrim}
        />

        {/* Iconic Front Red Heritage Medallion Badge + Engraved "M-CHRONO" Rim */}
        <group position={[0.04, 0.54, 0.365]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.chrome}>
            <cylinderGeometry args={[0.068, 0.072, 0.012, 32]} />
          </mesh>
          <mesh position={[0, 0, 0.005]} rotation={[Math.PI / 2, 0, 0]} material={materials.redMedallion}>
            <cylinderGeometry args={[0.058, 0.058, 0.012, 32]} />
          </mesh>
        </group>

        {/* Front Self-Timer Lever / Rangefinder Preview Lever Accent (left front) */}
        <group position={[-0.68, -0.16, 0.368]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.chrome}>
            <cylinderGeometry args={[0.042, 0.045, 0.022, 24]} />
          </mesh>
          <mesh position={[0, -0.11, 0.008]} material={materials.chrome}>
            <boxGeometry args={[0.036, 0.21, 0.016]} />
          </mesh>
          <mesh position={[0, -0.19, 0.014]} rotation={[Math.PI / 2, 0, 0]} material={materials.eboniteTip}>
            <cylinderGeometry args={[0.024, 0.024, 0.014, 20]} />
          </mesh>
        </group>

        {/* Left & Right Brushed Steel Camera Strap Lugs */}
        {[-1.385, 1.385].map((lx, idx) => (
          <group key={idx} position={[lx, 0.28, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={materials.chrome}>
              <cylinderGeometry args={[0.038, 0.044, 0.04, 24]} />
            </mesh>
            <mesh position={[idx === 0 ? -0.028 : 0.028, 0, 0]} material={materials.chrome}>
              <torusGeometry args={[0.042, 0.011, 12, 28]} />
            </mesh>
          </group>
        ))}

        {/* Bottom Baseplate Twist-Lock D-Ring & Brass 1/4"-20 Tripod Thread Bushing */}
        <group position={[-0.98, -0.808, 0]}>
          <mesh material={materials.chrome}>
            <cylinderGeometry args={[0.145, 0.15, 0.022, 32]} />
          </mesh>
          <mesh position={[0.06, -0.014, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.chrome}>
            <torusGeometry args={[0.075, 0.012, 10, 24, Math.PI]} />
          </mesh>
        </group>
        <group position={[0.04, -0.806, 0]}>
          <mesh material={materials.brass}>
            <cylinderGeometry args={[0.095, 0.095, 0.022, 28]} />
          </mesh>
          <mesh position={[0, -0.004, 0]} material={materials.eboniteTip}>
            <cylinderGeometry args={[0.055, 0.055, 0.024, 24]} />
          </mesh>
        </group>
      </group>

      {/* ===================================================================== */}
      {/* B. TOP INTERACTIVE CONTROLS: WIND LEVER, SHUTTER, DIAL, REWIND        */}
      {/* ===================================================================== */}
      {/* 1. Coaxial Film Wind Lever + Shutter Release Button Assembly (x = 0.78, z = 0.02) */}
      <group position={[0.78, 0.805, 0.02]}>
        {/* Stepped Chrome Collar Turret */}
        <mesh material={materials.chrome}>
          <cylinderGeometry args={[0.122, 0.136, 0.036, 40]} />
        </mesh>

        {/* Subtle Readiness / Wind Status Halo Ring */}
        <mesh position={[0, 0.019, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.122, 0.144, 48]} />
          <meshBasicMaterial
            ref={readyRingMatRef}
            color="#ffb844"
            transparent
            opacity={0.35}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Rotating Swan-Neck Film Advance Lever (过片扳手) */}
        <group
          ref={leverGroupRef}
          position={[0, 0.026, 0]}
          onPointerDown={handleLeverPointerDown}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredPart('lever');
          }}
          onPointerOut={() => setHoveredPart(null)}
        >
          <mesh
            geometry={geometries.leverArm}
            material={hoveredPart === 'lever' ? materials.brass : materials.chrome}
          />
          {/* Articulated Ergonomic Ebonite & Brass Thumb Tip */}
          <group position={[0.48, 0.006, 0.005]} rotation={[0, -0.18, 0]}>
            <mesh material={materials.eboniteTip}>
              <boxGeometry args={[0.18, 0.044, 0.095]} />
            </mesh>
            {/* Brass Hinge Pin */}
            <mesh position={[-0.065, 0.004, 0]} material={materials.brass}>
              <cylinderGeometry args={[0.016, 0.016, 0.052, 18]} />
            </mesh>
          </group>
          {/* Generous Invisible Touch/Drag Hit Box around Lever Arm & Tip */}
          <mesh position={[0.35, 0.02, 0]}>
            <boxGeometry args={[0.56, 0.16, 0.24]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>

        {/* Threaded Shutter Guard Collar */}
        <mesh position={[0, 0.064, 0]} material={materials.chrome}>
          <cylinderGeometry args={[0.072, 0.078, 0.065, 36]} />
        </mesh>

        {/* Depressible Chrome Shutter Release Button (快门键) */}
        <group
          ref={shutterPlungerRef}
          onClick={(e) => {
            e.stopPropagation();
            onPressShutter();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredPart('shutter');
          }}
          onPointerOut={() => setHoveredPart(null)}
        >
          <mesh
            position={[0, 0.112, 0]}
            material={hoveredPart === 'shutter' ? materials.brass : materials.chrome}
          >
            <cylinderGeometry args={[0.054, 0.056, 0.052, 36]} />
          </mesh>
          {/* Soft-Release Domed Top Bevel + Cable Release Socket */}
          <mesh position={[0, 0.139, 0]} material={materials.eboniteTip}>
            <cylinderGeometry args={[0.018, 0.022, 0.008, 20]} />
          </mesh>
          {/* Generous Clickable Hit Cap above Shutter Plunger */}
          <mesh position={[0, 0.13, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.09, 20]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      </group>

      {/* 2. Frame Counter Dial & Magnifier Window (x = 1.08, z = 0.14) */}
      <group position={[1.08, 0.79, 0.14]}>
        <mesh ref={counterDiscRef} position={[0, -0.012, 0]}>
          <cylinderGeometry args={[0.068, 0.068, 0.016, 32]} />
          <meshStandardMaterial map={counterTex} roughness={0.3} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.008, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.chrome}>
          <torusGeometry args={[0.072, 0.009, 12, 32]} />
        </mesh>
        {/* Index Pointer */}
        <mesh position={[-0.055, 0.012, 0]} material={materials.brass}>
          <boxGeometry args={[0.024, 0.008, 0.012]} />
        </mesh>
      </group>

      {/* 3. Click-Stopped Shutter Speed Dial (x = 0.24, z = 0.02) */}
      <group
        position={[0.24, 0.835, 0.02]}
        onClick={(e) => {
          e.stopPropagation();
          onCycleShutterSpeed();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredPart('dial');
        }}
        onPointerOut={() => setHoveredPart(null)}
      >
        <group ref={shutterDialRef}>
          {/* Knurled Cylinder Drum */}
          <mesh material={materials.chrome}>
            <cylinderGeometry args={[0.158, 0.162, 0.076, 48]} />
          </mesh>
          {/* Engraved Top Dial Cap */}
          <mesh position={[0, 0.039, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.154, 48]} />
            <meshStandardMaterial map={shutterDialTex} roughness={0.28} metalness={0.55} />
          </mesh>
        </group>
        {/* Stationary Red Index Dot beside Shutter Speed Dial */}
        <mesh position={[0, -0.026, 0.178]}>
          <sphereGeometry args={[0.012, 14, 14]} />
          <meshStandardMaterial color="#e63928" />
        </mesh>
      </group>

      {/* 4. Brushed Steel Flash Hot-Shoe (x = -0.22, z = -0.01) */}
      <group position={[-0.22, 0.808, -0.01]}>
        <mesh material={materials.champagneTrim}>
          <boxGeometry args={[0.22, 0.014, 0.23]} />
        </mesh>
        <mesh position={[-0.098, 0.018, 0]} material={materials.chrome}>
          <boxGeometry args={[0.026, 0.022, 0.23]} />
        </mesh>
        <mesh position={[0.098, 0.018, 0]} material={materials.chrome}>
          <boxGeometry args={[0.026, 0.022, 0.23]} />
        </mesh>
        <mesh position={[0, 0.018, -0.105]} material={materials.chrome}>
          <boxGeometry args={[0.22, 0.022, 0.024]} />
        </mesh>
        {/* Central Brass X-Sync Flash Contact Pin */}
        <mesh position={[0, 0.009, 0.01]} material={materials.brass}>
          <cylinderGeometry args={[0.022, 0.022, 0.008, 20]} />
        </mesh>
      </group>

      {/* 5. Left Film Rewind Crank & Knurled Turret (x = -1.00, z = -0.02) */}
      <group position={[-1.0, 0.81, -0.02]}>
        {/* Outer Stationary Beveled Base Collar */}
        <mesh material={materials.chrome}>
          <cylinderGeometry args={[0.138, 0.152, 0.036, 36]} />
        </mesh>
        {/* Rotating Knurled Rewind Knob + Folded Cantilever Crank Arm */}
        <group ref={rewindKnobRef} position={[0, 0.052, 0]}>
          <mesh material={materials.chrome}>
            <cylinderGeometry args={[0.106, 0.112, 0.072, 36]} />
          </mesh>
          {/* Fold-out Crank Arm & Rotating Tip Pin */}
          <mesh position={[0.065, 0.042, 0]} rotation={[0, 0, -0.14]} material={materials.brass}>
            <boxGeometry args={[0.16, 0.02, 0.042]} />
          </mesh>
          <mesh position={[0.132, 0.064, 0]} material={materials.eboniteTip}>
            <cylinderGeometry args={[0.02, 0.024, 0.042, 18]} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
