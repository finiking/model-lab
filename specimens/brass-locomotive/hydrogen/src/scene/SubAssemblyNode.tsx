import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { computeStaggeredExplode, SUB_ASSEMBLY_MAP } from '../cad/subAssemblies';
import { getLocomotiveMaterials } from '../cad/proceduralMaterials';
import { useCad } from './CadContext';

interface SubAssemblyNodeProps {
  id: string;
  children: React.ReactNode;
  /** Optional dynamic centroid provider relative to this group's local space */
  dynamicLocalCentroid?: React.MutableRefObject<THREE.Vector3 | null>;
}

const NOOP_RAYCAST = () => {};

export const SubAssemblyNode: React.FC<SubAssemblyNodeProps> = ({
  id,
  children,
  dynamicLocalCentroid,
}) => {
  const { preset, isolatedId, hoveredId, onSelectPart, onHoverPart, runtimeRef } = useCad();
  const groupRef = useRef<THREE.Group>(null);
  const meta = useMemo(() => {
    const found = SUB_ASSEMBLY_MAP.get(id);
    if (!found) {
      throw new Error(`Unknown sub-assembly id: ${id}`);
    }
    return found;
  }, [id]);

  const materials = useMemo(() => getLocomotiveMaterials(), []);
  const isSelected = isolatedId === id;
  const isDimmed = isolatedId !== null && isolatedId !== id;
  const isHovered = hoveredId === id && !isDimmed;
  const xrayGhost = preset === 'xray' && !meta.xrayCore;

  const tempVec = useMemo(() => new THREE.Vector3(), []);

  // Apply X-Ray wireframe / isolation dimming without mutating geometry
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData.__isWireOverlay || obj.userData.__skipMaterialOverride) return;

      if (!obj.userData.__origMaterial) {
        obj.userData.__origMaterial = obj.material;
        obj.userData.__origCastShadow = obj.castShadow;
      }

      const origMat = obj.userData.__origMaterial as THREE.Material | THREE.Material[];
      const origCast = Boolean(obj.userData.__origCastShadow);

      if (isDimmed) {
        obj.material = materials.ghostDimmed;
        obj.castShadow = false;
        if (obj.userData.__wireChild) {
          (obj.userData.__wireChild as THREE.Mesh).visible = false;
        }
      } else if (xrayGhost) {
        obj.material = materials.xrayShell;
        obj.castShadow = false;

        let wire = obj.userData.__wireChild as THREE.Mesh | undefined;
        if (!wire) {
          wire = new THREE.Mesh(obj.geometry, materials.xrayWireframe);
          wire.userData.__isWireOverlay = true;
          wire.raycast = NOOP_RAYCAST;
          wire.renderOrder = 2;
          obj.add(wire);
          obj.userData.__wireChild = wire;
        }
        wire.visible = true;
      } else {
        obj.material = origMat;
        obj.castShadow = origCast;
        if (obj.userData.__wireChild) {
          (obj.userData.__wireChild as THREE.Mesh).visible = false;
        }
      }
    });
  }, [isDimmed, xrayGhost, materials]);

  // Hover/selection cursor hint
  useEffect(() => {
    if (isHovered) {
      document.body.style.cursor = 'pointer';
      return () => {
        document.body.style.cursor = 'auto';
      };
    }
  }, [isHovered]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const e = computeStaggeredExplode(runtimeRef.current.explodeCurrent, meta.explodeWindow);
    group.position.set(
      meta.explodeOffset[0] * e,
      meta.explodeOffset[1] * e,
      meta.explodeOffset[2] * e
    );

    if (dynamicLocalCentroid?.current) {
      tempVec.copy(dynamicLocalCentroid.current).add(group.position);
    } else {
      tempVec.set(meta.centroid[0], meta.centroid[1], meta.centroid[2]).add(group.position);
    }

    let stored = runtimeRef.current.partWorldPositions.get(id);
    if (!stored) {
      stored = new THREE.Vector3();
      runtimeRef.current.partWorldPositions.set(id, stored);
    }
    stored.copy(tempVec);
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelectPart(isSelected ? null : id);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onHoverPart(id);
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (hoveredId === id) onHoverPart(null);
  };

  return (
    <group
      ref={groupRef}
      name={id}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {children}
    </group>
  );
};
