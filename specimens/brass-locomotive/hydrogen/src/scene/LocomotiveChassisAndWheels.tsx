import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LOCO_DIMS } from '../cad/kinematics';
import {
  createBarFrameGeometry,
  createCounterweightGeometry,
  createWheelTyreGeometry,
} from '../cad/proceduralGeometry';
import { getLocomotiveMaterials } from '../cad/proceduralMaterials';
import { SubAssemblyNode } from './SubAssemblyNode';
import { useCad } from './CadContext';

interface SpokedWheelProps {
  radius: number;
  numSpokes: number;
  zPos: number;
  crankPhase?: number;
  isMainDriver?: boolean;
  hasCrankpin?: boolean;
}

const SpokedWheel: React.FC<SpokedWheelProps> = ({
  radius,
  numSpokes,
  zPos,
  crankPhase = 0,
  isMainDriver = false,
  hasCrankpin = false,
}) => {
  const materials = useMemo(() => getLocomotiveMaterials(), []);
  const tyreGeo = useMemo(() => createWheelTyreGeometry(radius, 0.13), [radius]);
  const counterGeo = useMemo(() => {
    if (!hasCrankpin) return null;
    const span = isMainDriver ? Math.PI * 0.68 : Math.PI * 0.56;
    return createCounterweightGeometry(radius - 0.08, radius * 0.52, span, crankPhase + Math.PI, 0.092);
  }, [radius, hasCrankpin, isMainDriver, crankPhase]);

  // Flange faces inward (toward Z = 0)
  const isRight = zPos > 0;
  const spokeAngles = useMemo(
    () => Array.from({ length: numSpokes }, (_, i) => (i / numSpokes) * Math.PI * 2),
    [numSpokes]
  );

  const crankX = hasCrankpin ? Math.cos(crankPhase) * LOCO_DIMS.crankR : 0;
  const crankY = hasCrankpin ? Math.sin(crankPhase) * LOCO_DIMS.crankR : 0;

  return (
    <group position={[0, 0, zPos]} rotation={[0, isRight ? 0 : Math.PI, 0]}>
      {/* Machined Steel Tyre + Inner Flange (in local frame where -Z faces inward when isRight) */}
      <mesh geometry={tyreGeo} material={materials.machinedSteel} castShadow receiveShadow />

      {/* Crimson-Oxide Inner Wheel Rim */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.wheelCrimson} castShadow>
        <cylinderGeometry args={[radius - 0.058, radius - 0.058, 0.105, 36, 1, true]} />
      </mesh>

      {/* Central Axle Hub */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.wheelCrimson} castShadow>
        <cylinderGeometry args={[radius * 0.24, radius * 0.24, 0.135, 24]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.02]} material={materials.machinedSteel}>
        <cylinderGeometry args={[radius * 0.11, radius * 0.11, 0.135, 18]} />
      </mesh>

      {/* Tapered Oval Spokes */}
      {spokeAngles.map((a, idx) => (
        <mesh
          key={idx}
          position={[Math.cos(a) * (radius * 0.52), Math.sin(a) * (radius * 0.52), 0]}
          rotation={[0, 0, a - Math.PI / 2]}
          material={materials.wheelCrimson}
          castShadow
        >
          <boxGeometry args={[radius > 0.6 ? 0.046 : 0.032, radius * 0.72, 0.055]} />
        </mesh>
      ))}

      {/* Crescent Counterweight & Crankpin Boss */}
      {hasCrankpin && counterGeo && (
        <group rotation={[0, isRight ? 0 : Math.PI, 0]}>
          {/* Wait: crankPhase is in global X-Y plane, so counteract Y-flip on left wheel */}
          <mesh geometry={counterGeo} material={materials.wheelCrimson} castShadow />
          {/* Brass & Steel Crankpin Boss */}
          <mesh
            position={[crankX, crankY, (isRight ? 1 : -1) * 0.04]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.wheelCrimson}
          >
            <cylinderGeometry args={[0.145, 0.155, 0.09, 20]} />
          </mesh>
          {/* Steel Crankpin Journal extending to Coupling Rod & Main Rod */}
          <mesh
            position={[crankX, crankY, (isRight ? 1 : -1) * (isMainDriver ? 0.22 : 0.13)]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.machinedSteel}
            castShadow
          >
            <cylinderGeometry args={[0.056, 0.056, isMainDriver ? 0.36 : 0.18, 18]} />
          </mesh>
          {/* Brass Crankpin Collar Cap */}
          <mesh
            position={[crankX, crankY, (isRight ? 1 : -1) * (isMainDriver ? 0.395 : 0.22)]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.brassPolished}
          >
            <cylinderGeometry args={[0.072, 0.072, 0.025, 16]} />
          </mesh>
        </group>
      )}
    </group>
  );
};

export const LocomotiveChassisAndWheels: React.FC = () => {
  const { runtimeRef } = useCad();
  const materials = useMemo(() => getLocomotiveMaterials(), []);
  const barFrameGeo = useMemo(() => createBarFrameGeometry(), []);

  const lead1Ref = useRef<THREE.Group>(null);
  const lead2Ref = useRef<THREE.Group>(null);
  const drive1Ref = useRef<THREE.Group>(null);
  const drive2Ref = useRef<THREE.Group>(null);
  const drive3Ref = useRef<THREE.Group>(null);
  const trailRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const k = runtimeRef.current.kinematics;
    if (lead1Ref.current) lead1Ref.current.rotation.z = k.leadWheelRotZ;
    if (lead2Ref.current) lead2Ref.current.rotation.z = k.leadWheelRotZ;
    if (drive1Ref.current) drive1Ref.current.rotation.z = k.wheelRotZ;
    if (drive2Ref.current) drive2Ref.current.rotation.z = k.wheelRotZ;
    if (drive3Ref.current) drive3Ref.current.rotation.z = k.wheelRotZ;
    if (trailRef.current) trailRef.current.rotation.z = k.trailWheelRotZ;
  });

  const cowcatcherSlats = useMemo(() => Array.from({ length: 11 }, (_, i) => (i - 5) * 0.145), []);
  const stanchionXs = useMemo(() => [-2.8, -1.3, 0.2, 1.7, 3.2, 4.6, 5.8], []);

  return (
    <group>
      {/* 6. CHS-01: Starboard Bar Frame */}
      <SubAssemblyNode id="chassis-frame-right">
        <mesh
          geometry={barFrameGeo}
          material={materials.darkSteelFrame}
          position={[0, 0, 0.52]}
          castShadow
          receiveShadow
        />
      </SubAssemblyNode>

      {/* 7. CHS-02: Port Bar Frame */}
      <SubAssemblyNode id="chassis-frame-left">
        <mesh
          geometry={barFrameGeo}
          material={materials.darkSteelFrame}
          position={[0, 0, -0.52]}
          castShadow
          receiveShadow
        />
      </SubAssemblyNode>

      {/* 8. CHS-03: Frame Stretchers, Saddle Cradle & Buffer Beam */}
      <SubAssemblyNode id="chassis-cross-braces">
        <group>
          {/* Smokebox Saddle */}
          <mesh position={[5.3, 1.56, 0]} material={materials.castIron} castShadow receiveShadow>
            <boxGeometry args={[1.65, 0.72, 1.08]} />
          </mesh>
          {/* Cross stretchers */}
          {[3.5, 1.05, -0.95, -3.2, -5.4].map((cx, i) => (
            <mesh key={i} position={[cx, 1.15, 0]} material={materials.darkSteelFrame} castShadow>
              <boxGeometry args={[0.32, 0.44, 0.98]} />
            </mesh>
          ))}
          {/* Front Buffer Beam */}
          <mesh position={[7.25, 1.02, 0]} material={materials.wheelCrimson} castShadow>
            <boxGeometry args={[0.26, 0.44, 2.52]} />
          </mesh>
          {/* Brass Buffer Plunger Housings */}
          {[-0.86, 0.86].map((bz, bi) => (
            <group key={bi} position={[7.46, 1.02, bz]}>
              <mesh rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
                <cylinderGeometry args={[0.10, 0.13, 0.24, 18]} />
              </mesh>
              <mesh position={[0.15, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.machinedSteel}>
                <cylinderGeometry args={[0.17, 0.17, 0.05, 20]} />
              </mesh>
            </group>
          ))}
        </group>
      </SubAssemblyNode>

      {/* 9. CHS-04: Slatted Steel Cowcatcher Pilot */}
      <SubAssemblyNode id="cowcatcher-pilot">
        <group position={[7.32, 0.82, 0]}>
          {/* Top Pilot Frame Bar */}
          <mesh position={[0, 0, 0]} material={materials.darkSteelFrame} castShadow>
            <boxGeometry args={[0.24, 0.12, 2.24]} />
          </mesh>
          {/* Bottom Nose Beam (V-shaped) */}
          <mesh position={[0.42, -0.62, 0.54]} rotation={[0, -0.44, 0]} material={materials.darkSteelFrame} castShadow>
            <boxGeometry args={[1.22, 0.09, 0.11]} />
          </mesh>
          <mesh position={[0.42, -0.62, -0.54]} rotation={[0, 0.44, 0]} material={materials.darkSteelFrame} castShadow>
            <boxGeometry args={[1.22, 0.09, 0.11]} />
          </mesh>
          {/* Angled Slats */}
          {cowcatcherSlats.map((sz, i) => {
            const centerFactor = 1 - Math.abs(sz) / 0.9;
            return (
              <mesh
                key={i}
                position={[0.38 * centerFactor + 0.12, -0.32, sz]}
                rotation={[0, 0, 0.62]}
                material={materials.castIron}
                castShadow
              >
                <boxGeometry args={[0.045, 0.82, 0.045]} />
              </mesh>
            );
          })}
        </group>
      </SubAssemblyNode>

      {/* 10. CHS-05: Front Knuckle Coupler & Air Hoses */}
      <SubAssemblyNode id="buffer-coupler-front">
        <group position={[7.55, 0.98, 0]}>
          <mesh material={materials.castIron} castShadow>
            <boxGeometry args={[0.46, 0.16, 0.22]} />
          </mesh>
          <mesh position={[0.26, 0, 0.05]} material={materials.machinedSteel}>
            <boxGeometry args={[0.18, 0.24, 0.20]} />
          </mesh>
          {/* Twin Pneumatic Brake Hoses */}
          {[-0.35, 0.35].map((hz, i) => (
            <mesh
              key={i}
              position={[-0.08, -0.22, hz]}
              rotation={[0.22, 0, -0.28]}
              material={materials.smokeboxBlack}
            >
              <cylinderGeometry args={[0.025, 0.025, 0.48, 10]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>

      {/* 11. CHS-06: Twin Westinghouse Air Brake Reservoirs */}
      <SubAssemblyNode id="air-brake-reservoirs">
        <group>
          {[0.68, -0.68].map((rz, side) => (
            <group key={side} position={[-0.35, 1.66, rz]}>
              <mesh rotation={[0, 0, Math.PI / 2]} material={materials.boilerIron} castShadow>
                <cylinderGeometry args={[0.145, 0.145, 1.48, 22]} />
              </mesh>
              {[-0.5, 0.5].map((bx, i) => (
                <mesh key={i} position={[bx, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
                  <cylinderGeometry args={[0.152, 0.152, 0.036, 22]} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      </SubAssemblyNode>

      {/* 12. CHS-07: Laminated Leaf Springs & Equalizers */}
      <SubAssemblyNode id="leaf-springs-drive">
        <group>
          {[LOCO_DIMS.driveAxle1X, LOCO_DIMS.driveAxle2X, LOCO_DIMS.driveAxle3X].map((dx, i) =>
            [0.54, -0.54].map((sz, si) => (
              <group key={`${i}-${si}`} position={[dx, 1.48, sz]}>
                <mesh material={materials.castIron} castShadow>
                  <boxGeometry args={[0.82, 0.11, 0.11]} />
                </mesh>
                <mesh position={[0, 0.07, 0]} material={materials.brassPolished}>
                  <boxGeometry args={[0.18, 0.09, 0.13]} />
                </mesh>
              </group>
            ))
          )}
        </group>
      </SubAssemblyNode>

      {/* 13. CHS-08: Starboard Running Board & Stanchions */}
      <SubAssemblyNode id="running-board-right">
        <group>
          <mesh position={[1.1, 1.94, 1.15]} material={materials.darkSteelFrame} castShadow receiveShadow>
            <boxGeometry args={[9.4, 0.055, 0.52]} />
          </mesh>
          <mesh position={[1.1, 1.94, 1.41]} material={materials.brassPolished}>
            <boxGeometry args={[9.4, 0.055, 0.025]} />
          </mesh>
          {/* Brass Handrail along running board edge */}
          <mesh position={[1.1, 2.42, 1.38]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.02, 0.02, 9.2, 10]} />
          </mesh>
          {stanchionXs.map((sx, i) => (
            <mesh key={i} position={[sx, 2.18, 1.38]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.018, 0.022, 0.48, 8]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>

      {/* 14. CHS-09: Port Running Board & Stanchions */}
      <SubAssemblyNode id="running-board-left">
        <group>
          <mesh position={[1.1, 1.94, -1.15]} material={materials.darkSteelFrame} castShadow receiveShadow>
            <boxGeometry args={[9.4, 0.055, 0.52]} />
          </mesh>
          <mesh position={[1.1, 1.94, -1.41]} material={materials.brassPolished}>
            <boxGeometry args={[9.4, 0.055, 0.025]} />
          </mesh>
          <mesh position={[1.1, 2.42, -1.38]} rotation={[0, 0, Math.PI / 2]} material={materials.brassPolished}>
            <cylinderGeometry args={[0.02, 0.02, 9.2, 10]} />
          </mesh>
          {stanchionXs.map((sx, i) => (
            <mesh key={i} position={[sx, 2.18, -1.38]} material={materials.brassPolished}>
              <cylinderGeometry args={[0.018, 0.022, 0.48, 8]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>

      {/* 15. CHS-10: Under-Firebox Ashpan Hopper */}
      <SubAssemblyNode id="ashpan-hopper">
        <group position={[-3.15, 1.15, 0]}>
          <mesh material={materials.smokeboxBlack} castShadow>
            <boxGeometry args={[1.85, 0.56, 1.02]} />
          </mesh>
          <mesh position={[0, -0.35, 0]} material={materials.castIron}>
            <boxGeometry args={[1.35, 0.22, 0.72]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* 16. WHL-01: 4-Wheel Leading Bogie Frame */}
      <SubAssemblyNode id="bogie-frame-front">
        <group position={[5.4, 0.48, 0]}>
          {[0.88, -0.88].map((bz, i) => (
            <mesh key={i} position={[0, 0, bz]} material={materials.castIron} castShadow>
              <boxGeometry args={[2.18, 0.24, 0.11]} />
            </mesh>
          ))}
          <mesh material={materials.darkSteelFrame} castShadow>
            <boxGeometry args={[0.92, 0.26, 1.72]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* 17. WHL-02: Leading Bogie Wheelset #1 */}
      <SubAssemblyNode id="bogie-axle-1">
        <group ref={lead1Ref} position={[LOCO_DIMS.leadAxle1X, LOCO_DIMS.leadWheelR, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.machinedSteel} castShadow>
            <cylinderGeometry args={[0.078, 0.078, 1.62, 18]} />
          </mesh>
          <SpokedWheel radius={LOCO_DIMS.leadWheelR} numSpokes={10} zPos={LOCO_DIMS.railZ} />
          <SpokedWheel radius={LOCO_DIMS.leadWheelR} numSpokes={10} zPos={-LOCO_DIMS.railZ} />
        </group>
      </SubAssemblyNode>

      {/* 18. WHL-03: Leading Bogie Wheelset #2 */}
      <SubAssemblyNode id="bogie-axle-2">
        <group ref={lead2Ref} position={[LOCO_DIMS.leadAxle2X, LOCO_DIMS.leadWheelR, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.machinedSteel} castShadow>
            <cylinderGeometry args={[0.078, 0.078, 1.62, 18]} />
          </mesh>
          <SpokedWheel radius={LOCO_DIMS.leadWheelR} numSpokes={10} zPos={LOCO_DIMS.railZ} />
          <SpokedWheel radius={LOCO_DIMS.leadWheelR} numSpokes={10} zPos={-LOCO_DIMS.railZ} />
        </group>
      </SubAssemblyNode>

      {/* 19. WHL-04: Coupled Driving Wheelset #1 */}
      <SubAssemblyNode id="drive-axle-1">
        <group ref={drive1Ref} position={[LOCO_DIMS.driveAxle1X, LOCO_DIMS.driveAxleY, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.machinedSteel} castShadow>
            <cylinderGeometry args={[0.115, 0.115, 1.62, 22]} />
          </mesh>
          <SpokedWheel
            radius={LOCO_DIMS.driveWheelR}
            numSpokes={18}
            zPos={LOCO_DIMS.railZ}
            crankPhase={0}
            hasCrankpin
          />
          <SpokedWheel
            radius={LOCO_DIMS.driveWheelR}
            numSpokes={18}
            zPos={-LOCO_DIMS.railZ}
            crankPhase={Math.PI / 2}
            hasCrankpin
          />
        </group>
      </SubAssemblyNode>

      {/* 20. WHL-05: Main Driving Wheelset #2 */}
      <SubAssemblyNode id="drive-axle-2">
        <group ref={drive2Ref} position={[LOCO_DIMS.driveAxle2X, LOCO_DIMS.driveAxleY, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.machinedSteel} castShadow>
            <cylinderGeometry args={[0.125, 0.125, 1.62, 24]} />
          </mesh>
          <SpokedWheel
            radius={LOCO_DIMS.driveWheelR}
            numSpokes={18}
            zPos={LOCO_DIMS.railZ}
            crankPhase={0}
            isMainDriver
            hasCrankpin
          />
          <SpokedWheel
            radius={LOCO_DIMS.driveWheelR}
            numSpokes={18}
            zPos={-LOCO_DIMS.railZ}
            crankPhase={Math.PI / 2}
            isMainDriver
            hasCrankpin
          />
        </group>
      </SubAssemblyNode>

      {/* 21. WHL-06: Coupled Driving Wheelset #3 */}
      <SubAssemblyNode id="drive-axle-3">
        <group ref={drive3Ref} position={[LOCO_DIMS.driveAxle3X, LOCO_DIMS.driveAxleY, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.machinedSteel} castShadow>
            <cylinderGeometry args={[0.115, 0.115, 1.62, 22]} />
          </mesh>
          <SpokedWheel
            radius={LOCO_DIMS.driveWheelR}
            numSpokes={18}
            zPos={LOCO_DIMS.railZ}
            crankPhase={0}
            hasCrankpin
          />
          <SpokedWheel
            radius={LOCO_DIMS.driveWheelR}
            numSpokes={18}
            zPos={-LOCO_DIMS.railZ}
            crankPhase={Math.PI / 2}
            hasCrankpin
          />
        </group>
      </SubAssemblyNode>

      {/* 22. WHL-07: Delta Trailing Truck Cradle */}
      <SubAssemblyNode id="trailing-truck-frame">
        <group position={[-4.55, 0.58, 0]}>
          {[0.92, -0.92].map((tz, i) => (
            <group key={i} position={[0, 0, tz]}>
              <mesh material={materials.castIron} castShadow>
                <boxGeometry args={[1.38, 0.24, 0.14]} />
              </mesh>
              <mesh position={[0, -0.02, 0.08]} material={materials.brassPolished}>
                <boxGeometry args={[0.32, 0.28, 0.08]} />
              </mesh>
            </group>
          ))}
          <mesh position={[0.4, 0.1, 0]} material={materials.darkSteelFrame}>
            <boxGeometry args={[0.78, 0.22, 1.78]} />
          </mesh>
        </group>
      </SubAssemblyNode>

      {/* 23. WHL-08: Trailing Radial Wheelset */}
      <SubAssemblyNode id="trailing-axle">
        <group ref={trailRef} position={[LOCO_DIMS.trailAxleX, LOCO_DIMS.trailWheelR, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.machinedSteel} castShadow>
            <cylinderGeometry args={[0.09, 0.09, 1.72, 18]} />
          </mesh>
          <SpokedWheel radius={LOCO_DIMS.trailWheelR} numSpokes={12} zPos={LOCO_DIMS.railZ} />
          <SpokedWheel radius={LOCO_DIMS.trailWheelR} numSpokes={12} zPos={-LOCO_DIMS.railZ} />
        </group>
      </SubAssemblyNode>

      {/* 24. WHL-09: Driver Brake Shoes & Rigging */}
      <SubAssemblyNode id="brake-rigging-shoes">
        <group>
          {[LOCO_DIMS.driveAxle1X, LOCO_DIMS.driveAxle2X, LOCO_DIMS.driveAxle3X].map((bx, i) =>
            [LOCO_DIMS.railZ, -LOCO_DIMS.railZ].map((bz, side) => (
              <group key={`${i}-${side}`} position={[bx - 0.94, 0.78, bz]}>
                <mesh rotation={[0, 0, -0.18]} material={materials.castIron} castShadow>
                  <boxGeometry args={[0.11, 0.44, 0.14]} />
                </mesh>
                <mesh position={[0, 0.38, 0]} material={materials.darkSteelFrame}>
                  <cylinderGeometry args={[0.022, 0.022, 0.44, 8]} />
                </mesh>
              </group>
            ))
          )}
          {/* Horizontal brake pull beam */}
          {[0.66, -0.66].map((pz, si) => (
            <mesh key={si} position={[0.05, 0.68, pz]} material={materials.darkSteelFrame}>
              <boxGeometry args={[4.4, 0.045, 0.045]} />
            </mesh>
          ))}
        </group>
      </SubAssemblyNode>
    </group>
  );
};
