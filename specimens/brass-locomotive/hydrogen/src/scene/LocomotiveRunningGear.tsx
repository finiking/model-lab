import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LOCO_DIMS } from '../cad/kinematics';
import {
  createExpansionLinkGeometry,
  createFlutedRodGeometry,
} from '../cad/proceduralGeometry';
import { getLocomotiveMaterials } from '../cad/proceduralMaterials';
import { SubAssemblyNode } from './SubAssemblyNode';
import { useCad } from './CadContext';

interface SideRunningGearProps {
  side: 'right' | 'left';
}

const SideRunningGear: React.FC<SideRunningGearProps> = ({ side }) => {
  const { runtimeRef } = useCad();
  const isRight = side === 'right';
  const s = isRight ? 1 : -1;
  const suffix = isRight ? 'right' : 'left';

  const materials = useMemo(() => getLocomotiveMaterials(), []);
  const mainRodGeo = useMemo(
    () => createFlutedRodGeometry(LOCO_DIMS.mainRodLen, 0.145, 0.056, 0.125, 0.092),
    []
  );
  const couplingHalfLen = LOCO_DIMS.driveAxle1X - LOCO_DIMS.driveAxle2X; // 2.05
  const couplingFrontGeo = useMemo(
    () => createFlutedRodGeometry(couplingHalfLen, 0.115, 0.048, 0.105, 0.095),
    [couplingHalfLen]
  );
  const couplingRearGeo = useMemo(
    () => createFlutedRodGeometry(couplingHalfLen, 0.115, 0.048, 0.105, 0.095),
    [couplingHalfLen]
  );
  const eccRodGeo = useMemo(
    () => createFlutedRodGeometry(LOCO_DIMS.eccRodLen, 0.068, 0.032, 0.062, 0.052),
    []
  );
  const radiusRodGeo = useMemo(
    () => createFlutedRodGeometry(LOCO_DIMS.radiusRodLen, 0.062, 0.03, 0.052, 0.052),
    []
  );
  const unionRodGeo = useMemo(
    () => createFlutedRodGeometry(LOCO_DIMS.unionRodLen, 0.055, 0.028, 0.046, 0.046),
    []
  );
  const expLinkGeo = useMemo(() => createExpansionLinkGeometry(), []);

  const crossheadGroupRef = useRef<THREE.Group>(null);
  const mainRodGroupRef = useRef<THREE.Group>(null);
  const couplingRodGroupRef = useRef<THREE.Group>(null);
  const returnCrankRef = useRef<THREE.Group>(null);
  const eccRodRef = useRef<THREE.Group>(null);
  const expLinkRef = useRef<THREE.Group>(null);
  const radiusRodRef = useRef<THREE.Group>(null);
  const comboLeverRef = useRef<THREE.Group>(null);
  const unionLinkRef = useRef<THREE.Group>(null);
  const valveSpoolRef = useRef<THREE.Group>(null);

  const mainRodCentroid = useRef<THREE.Vector3 | null>(new THREE.Vector3(1.55, 0.92, s * 1.04));

  const zCyl = s * LOCO_DIMS.cylZ;
  const zCoup = s * LOCO_DIMS.couplingRodZ;
  const zValve = s * LOCO_DIMS.valveGearZ;

  useFrame(() => {
    const g = isRight
      ? runtimeRef.current.kinematics.right
      : runtimeRef.current.kinematics.left;

    if (crossheadGroupRef.current) {
      crossheadGroupRef.current.position.set(g.crosshead.x, g.crosshead.y, zCyl);
    }
    if (mainRodGroupRef.current) {
      mainRodGroupRef.current.position.set(g.pin2.x, g.pin2.y, zCyl);
      mainRodGroupRef.current.rotation.z = g.mainRodAngle;
    }
    if (mainRodCentroid.current) {
      mainRodCentroid.current.set(
        0.5 * (g.pin2.x + g.crosshead.x),
        0.5 * (g.pin2.y + g.crosshead.y),
        zCyl
      );
    }
    if (couplingRodGroupRef.current) {
      couplingRodGroupRef.current.position.set(g.pin2.x, g.pin2.y, zCoup);
      couplingRodGroupRef.current.rotation.z = 0;
    }
    if (returnCrankRef.current) {
      returnCrankRef.current.position.set(g.pin2.x, g.pin2.y, zValve);
      returnCrankRef.current.rotation.z = g.returnCrankAngle;
    }
    if (eccRodRef.current) {
      eccRodRef.current.position.set(g.eccPin.x, g.eccPin.y, zValve);
      eccRodRef.current.rotation.z = g.eccRodAngle;
    }
    if (expLinkRef.current) {
      expLinkRef.current.position.set(LOCO_DIMS.linkPivotX, LOCO_DIMS.linkPivotY, zValve);
      expLinkRef.current.rotation.z = g.linkAngle + Math.PI / 2;
    }
    if (radiusRodRef.current) {
      radiusRodRef.current.position.set(g.diePin.x, g.diePin.y, zValve);
      radiusRodRef.current.rotation.z = g.radiusRodAngle;
    }
    if (comboLeverRef.current) {
      comboLeverRef.current.position.set(g.comboBot.x, g.comboBot.y, zValve);
      comboLeverRef.current.rotation.z = -g.comboAngle;
    }
    if (unionLinkRef.current) {
      unionLinkRef.current.position.set(g.crossheadDrop.x, g.crossheadDrop.y, zValve);
      unionLinkRef.current.rotation.z = g.unionAngle;
    }
    if (valveSpoolRef.current) {
      valveSpoolRef.current.position.set(g.valvePin.x, g.valvePin.y, zCyl);
    }
  });

  const returnCrankGeo = useMemo(
    () => createFlutedRodGeometry(0.3758, 0.085, 0.036, 0.072, 0.052),
    []
  );

  return (
    <group>
      {/* VAL-01 / VAL-09: HP Steam Cylinder & Piston Valve Chest */}
      <SubAssemblyNode id={`cylinder-block-${suffix}`}>
        <group position={[LOCO_DIMS.cylX, LOCO_DIMS.cylY, zCyl]}>
          {/* Main Lagged Cylinder Barrel */}
          <mesh rotation={[0, 0, Math.PI / 2]} material={materials.smokeboxBlack} castShadow receiveShadow>
            <cylinderGeometry args={[0.31, 0.31, 1.24, 28]} />
          </mesh>
          {/* Brass Cladding Bands */}
          {[-0.45, 0, 0.45].map((bx, i) => (
            <mesh key={i} position={[bx, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.318, 0.318, 0.045, 28]} />
            </mesh>
          ))}
          {/* Upper Piston Valve Chest */}
          <mesh position={[0, LOCO_DIMS.valveY - LOCO_DIMS.cylY, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.boilerIron} castShadow>
            <cylinderGeometry args={[0.165, 0.165, 1.14, 22]} />
          </mesh>
          {/* Steam Passage Saddle Web */}
          <mesh position={[0, 0.24, -s * 0.24]} material={materials.castIron} castShadow>
            <boxGeometry args={[1.05, 0.48, 0.56]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* VAL-02 / VAL-10: Cylinder Covers & Brass Drain Cocks */}
      <SubAssemblyNode id={`cylinder-heads-${suffix}`}>
        <group position={[LOCO_DIMS.cylX, LOCO_DIMS.cylY, zCyl]}>
          {/* Front Cover & Brass Rim */}
          <mesh position={[0.64, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.machinedSteel} castShadow>
            <cylinderGeometry args={[0.32, 0.335, 0.07, 26]} />
          </mesh>
          <mesh position={[0.68, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.16, 0.22, 0.04, 22]} />
          </mesh>
          {/* Rear Cover + Stuffing Box Gland */}
          <mesh position={[-0.64, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.machinedSteel}>
            <cylinderGeometry args={[0.32, 0.32, 0.06, 26]} />
          </mesh>
          <mesh position={[-0.72, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.095, 0.11, 0.14, 16]} />
          </mesh>
          {/* Valve Chest Front/Rear Brass Covers */}
          <mesh position={[0.59, LOCO_DIMS.valveY - LOCO_DIMS.cylY, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.175, 0.175, 0.055, 20]} />
          </mesh>
          <mesh position={[-0.59, LOCO_DIMS.valveY - LOCO_DIMS.cylY, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.175, 0.175, 0.055, 20]} />
          </mesh>
          {/* Twin Brass Cylinder Drain Cocks underneath */}
          {[-0.36, 0.36].map((dx, i) => (
            <mesh key={i} position={[dx, -0.35, 0]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.025, 0.018, 0.14, 10]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>

      {/* VAL-03 / VAL-11: Reciprocating Piston Head, Rod & Crosshead */}
      <SubAssemblyNode id={`piston-crosshead-${suffix}`}>
        <group ref={crossheadGroupRef} position={[3.0, LOCO_DIMS.cylY, zCyl]}>
          {/* Alligator Crosshead Body */}
          <mesh material={materials.machinedSteel} castShadow>
            <boxGeometry args={[0.42, 0.17, 0.14]} />
          </mesh>
          {/* Upper & Lower Bronze Guide Slippers */}
          <mesh position={[0, 0.105, 0]} material={materials.brassPolished}>
            <boxGeometry args={[0.46, 0.045, 0.13]} />
          </mesh>
          <mesh position={[0, -0.105, 0]} material={materials.brassPolished}>
            <boxGeometry args={[0.46, 0.045, 0.13]} />
          </mesh>
          {/* Crosshead Wrist Pin */}
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.052, 0.052, 0.18, 16]} />
          </mesh>
          {/* Union-Link Drop Arm */}
          <mesh position={[0, -LOCO_DIMS.crossheadDropY / 2, s * 0.095]} material={materials.machinedSteel}>
            <boxGeometry args={[0.075, LOCO_DIMS.crossheadDropY + 0.06, 0.035]} />
          </mesh>
          {/* Piston Rod extending +X into cylinder */}
          <mesh
            position={[LOCO_DIMS.pistonRodLen / 2, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            material={materials.machinedSteel}
            castShadow
          >
            <cylinderGeometry args={[0.048, 0.048, LOCO_DIMS.pistonRodLen, 18]} />
          </mesh>
          {/* Machined Piston Head with Bronze Compression Rings */}
          <group position={[LOCO_DIMS.pistonRodLen, 0, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={materials.machinedSteel}>
              <cylinderGeometry args={[0.245, 0.245, 0.16, 24]} />
            </mesh>
            {[-0.045, 0.045].map((rx, ri) => (
              <mesh key={ri} position={[rx, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
                <cylinderGeometry args={[0.252, 0.252, 0.022, 24]} />
              </mesh>
            ))}
          </group>
        </group>
      </SubAssemblyNode>

      {/* VAL-04 / VAL-12: Twin Hardened Slidebars & Motion Bracket */}
      <SubAssemblyNode id={`slidebar-guides-${suffix}`}>
        <group>
          {/* Upper & Lower Slidebars spanning X = 2.40 to 4.68 */}
          {[0.148, -0.148].map((dy, bi) => (
            <mesh key={bi} position={[3.54, LOCO_DIMS.cylY + dy, zCyl]} material={materials.machinedSteel} castShadow>
              <boxGeometry args={[2.28, 0.048, 0.115]} />
            </mesh>
          ))}
          {/* Cast Motion Bracket anchoring slidebars & Expansion Link Pivot */}
          <mesh position={[2.4, 1.24, zCyl]} material={materials.castIron} castShadow>
            <boxGeometry args={[0.18, 0.72, 0.24]} />
          </mesh>
          <mesh position={[LOCO_DIMS.linkPivotX, LOCO_DIMS.linkPivotY, zValve]} rotation={[Math.PI / 2, 0, 0]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.055, 0.055, 0.08, 14]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* VAL-05 / VAL-13: Fluted Main Connecting Rod */}
      <SubAssemblyNode id={`main-rod-${suffix}`} dynamicLocalCentroid={isRight ? mainRodCentroid : undefined}>
        <group ref={mainRodGroupRef} position={[LOCO_DIMS.driveAxle2X, LOCO_DIMS.driveAxleY, zCyl]}>
          <mesh geometry={mainRodGeo} material={materials.machinedSteel} castShadow receiveShadow />
          {/* Big-End Brass Bearing Block */}
          <mesh position={[0, 0, 0]} material={materials.brassPolished}>
            <boxGeometry args={[0.22, 0.21, 0.072]} />
          </mesh>
          {/* Oil Cup */}
          <mesh position={[0, 0.13, 0]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.028, 0.022, 0.055, 10]} />
          </mesh>
          {/* Fluted Central Web Accent */}
          <mesh position={[LOCO_DIMS.mainRodLen * 0.5, 0, s * 0.022]} material={materials.darkSteelFrame}>
            <boxGeometry args={[LOCO_DIMS.mainRodLen * 0.72, 0.068, 0.02]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* VAL-06 / VAL-14: 3-Axle Side Coupling Rod */}
      <SubAssemblyNode id={`coupling-rod-${suffix}`}>
        <group ref={couplingRodGroupRef} position={[LOCO_DIMS.driveAxle2X, LOCO_DIMS.driveAxleY, zCoup]}>
          {/* Front Segment: Axle 2 -> Axle 1 (+2.05) */}
          <mesh geometry={couplingFrontGeo} material={materials.machinedSteel} castShadow />
          {/* Rear Segment: Axle 2 -> Axle 3 (-2.05) */}
          <mesh
            geometry={couplingRearGeo}
            rotation={[0, Math.PI, 0]}
            material={materials.machinedSteel}
            castShadow
          />
          {/* Brass Oil Cups on all 3 crankpin bosses */}
          {[-couplingHalfLen, 0, couplingHalfLen].map((ox, oi) => (
            <group key={oi} position={[ox, 0, 0]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brassPolished}>
                <cylinderGeometry args={[0.072, 0.072, 0.062, 16]} />
              </mesh>
              <mesh position={[0, 0.115, 0]} material={materials.brassPolished}>
                <cylinderGeometry args={[0.024, 0.018, 0.05, 10]} />
              </mesh>
            </group>
          ))}
        </group>
      </SubAssemblyNode>

      {/* VAL-07 / VAL-15: Return Crank & Eccentric Rod */}
      <SubAssemblyNode id={`eccentric-crank-${suffix}`}>
        <group>
          <group ref={returnCrankRef} position={[LOCO_DIMS.driveAxle2X, LOCO_DIMS.driveAxleY, zValve]}>
            <mesh geometry={returnCrankGeo} material={materials.machinedSteel} castShadow />
            <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.048, 0.048, 0.052, 14]} />
            </mesh>
          </group>
          <group ref={eccRodRef} position={[LOCO_DIMS.driveAxle2X, LOCO_DIMS.driveAxleY, zValve]}>
            <mesh geometry={eccRodGeo} material={materials.machinedSteel} castShadow />
            <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.038, 0.038, 0.046, 12]} />
            </mesh>
          </group>
        </group>
      </SubAssemblyNode>

      {/* VAL-08 / VAL-16: Expansion Link, Radius Rod, Combination Lever, Union Link & Valve Spool */}
      <SubAssemblyNode id={`walschaerts-link-${suffix}`}>
        <group>
          {/* Curved Expansion Link */}
          <group ref={expLinkRef} position={[LOCO_DIMS.linkPivotX, LOCO_DIMS.linkPivotY, zValve]}>
            <mesh geometry={expLinkGeo} material={materials.machinedSteel} castShadow />
          </group>
          {/* Radius Rod */}
          <group ref={radiusRodRef} position={[LOCO_DIMS.linkPivotX, LOCO_DIMS.linkPivotY, zValve]}>
            <mesh geometry={radiusRodGeo} material={materials.machinedSteel} castShadow />
            <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.036, 0.036, 0.06, 12]} />
            </mesh>
          </group>
          {/* Combination Lever (vertical along +Y from comboBot to comboTop) */}
          <group ref={comboLeverRef} position={[4.2, 0.8, zValve]}>
            <mesh position={[0, 0.34, 0]} material={materials.machinedSteel} castShadow>
              <boxGeometry args={[0.056, 0.72, 0.034]} />
            </mesh>
            {[0, LOCO_DIMS.comboBotOffset, LOCO_DIMS.comboBotOffset + LOCO_DIMS.comboTopOffset].map((py, pi) => (
              <mesh key={pi} position={[0, py, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.brassPolished}>
                <cylinderGeometry args={[0.034, 0.034, 0.05, 12]} />
              </mesh>
            ))}
          </group>
          {/* Union Link */}
          <group ref={unionLinkRef} position={[3.6, 0.73, zValve]}>
            <mesh geometry={unionRodGeo} material={materials.machinedSteel} castShadow />
          </group>
          {/* Reciprocating Piston Valve Stem & Dual Spool Heads inside Valve Chest */}
          <group ref={valveSpoolRef} position={[3.56, LOCO_DIMS.valveY, zCyl]}>
            {/* Link cross-pin connecting comboLever to valve stem */}
            <mesh position={[0, 0, s * 0.05]} rotation={[Math.PI / 2, 0, 0]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.03, 0.03, 0.14, 12]} />
            </mesh>
            <mesh position={[1.02, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.machinedSteel}>
              <cylinderGeometry args={[0.028, 0.028, 2.04, 12]} />
            </mesh>
            {/* Front & Rear Spool Pistons inside chest */}
            {[1.58, 1.98].map((vx, vi) => (
              <mesh key={vi} position={[vx, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
                <cylinderGeometry args={[0.125, 0.125, 0.13, 18]} />
              </mesh>
            ))}
          </group>
        </group>
      </SubAssemblyNode>
    </group>
  );
};

export const LocomotiveRunningGear: React.FC = () => {
  return (
    <group>
      <SideRunningGear side="right" />
      <SideRunningGear side="left" />
    </group>
  );
};
