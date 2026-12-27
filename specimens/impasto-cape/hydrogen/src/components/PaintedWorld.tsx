import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTES, lerpHexToColor, lerpScalar, lerpVec3Array } from '../palettes';
import { ImpastoRuntimeStore } from '../types';
import {
  createImpastoOceanMaterial,
  createImpastoStrokeMaterial,
  createLighthouseBeamMaterial,
  createSkyDomeMaterial,
  createTriplanarImpastoMaterial,
  ImpastoSharedUniforms,
} from '../shaders/impastoShaders';
import {
  createBeamConeGeometry,
  createBowedStrokeGeometry,
  createWheatStalkGeometry,
  prepareWireframeGeometry,
} from '../world/geometryHelpers';
import {
  applyBatchToInstancedMesh,
  buildWorldStrokes,
  WorldStrokeBatches,
} from '../world/strokeBuilder';
import {
  CYPRESS_TREES,
  LIGHTHOUSE_POS,
  STEPPING_STONES,
  WINDMILL_POS,
  distanceToPath,
  sampleIslandHeight,
} from '../world/terrain';

interface PaintedWorldProps {
  store: ImpastoRuntimeStore;
  sharedUniforms: ImpastoSharedUniforms;
  onStrokesReady: (total: number) => void;
}

const _sizeVec = new THREE.Vector2();
const _beamDir = new THREE.Vector3();

function buildTerrainBaseGeometry(): THREE.BufferGeometry {
  const segs = 92;
  const size = 94;
  const plane = new THREE.PlaneGeometry(size, size, segs, segs);
  plane.rotateX(-Math.PI / 2);

  const pos = plane.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, sampleIslandHeight(x, z));
  }
  plane.computeVertexNormals();

  return prepareWireframeGeometry(plane, (x, _y, z) => {
    const d = distanceToPath(x, z);
    return d < 1.5 ? Math.max(0, 1 - d / 1.5) : 0;
  });
}

function buildOceanBaseGeometry(): THREE.BufferGeometry {
  const plane = new THREE.PlaneGeometry(340, 340, 116, 116);
  plane.rotateX(-Math.PI / 2);
  return prepareWireframeGeometry(plane);
}

export const PaintedWorld: React.FC<PaintedWorldProps> = ({
  store,
  sharedUniforms,
  onStrokesReady,
}) => {
  const { gl } = useThree();

  const terrainMeshRef = useRef<THREE.InstancedMesh>(null);
  const wheatMeshRef = useRef<THREE.InstancedMesh>(null);
  const cypressMeshRef = useRef<THREE.InstancedMesh>(null);
  const structuresMeshRef = useRef<THREE.InstancedMesh>(null);
  const sailsMeshRef = useRef<THREE.InstancedMesh>(null);
  const oceanMeshRef = useRef<THREE.InstancedMesh>(null);
  const skyMeshRef = useRef<THREE.InstancedMesh>(null);

  const sailGroupRef = useRef<THREE.Group>(null);
  const beamGroupRef = useRef<THREE.Group>(null);
  const fresnelCoreRef = useRef<THREE.Mesh>(null);

  // Worldstroke generation (~146,500 instanced 3D cards)
  const batches: WorldStrokeBatches = useMemo(() => buildWorldStrokes(), []);

  useEffect(() => {
    store.totalStrokes = batches.totalCount;
    onStrokesReady(batches.totalCount);
  }, [batches.totalCount, onStrokesReady, store]);

  // Geometries
  const bowedCardGeom = useMemo(() => createBowedStrokeGeometry(), []);
  const wheatStalkGeom = useMemo(() => createWheatStalkGeometry(), []);

  // Clone per-batch geometry instances so InstancedBufferAttributes stay cleanly isolated
  const terrainStrokeGeom = useMemo(() => bowedCardGeom.clone(), [bowedCardGeom]);
  const wheatStrokeGeom = useMemo(() => wheatStalkGeom.clone(), [wheatStalkGeom]);
  const cypressStrokeGeom = useMemo(() => bowedCardGeom.clone(), [bowedCardGeom]);
  const structureStrokeGeom = useMemo(() => bowedCardGeom.clone(), [bowedCardGeom]);
  const sailStrokeGeom = useMemo(() => bowedCardGeom.clone(), [bowedCardGeom]);
  const oceanStrokeGeom = useMemo(() => bowedCardGeom.clone(), [bowedCardGeom]);
  const skyStrokeGeom = useMemo(() => bowedCardGeom.clone(), [bowedCardGeom]);

  const terrainBaseGeom = useMemo(() => buildTerrainBaseGeometry(), []);
  const oceanBaseGeom = useMemo(() => buildOceanBaseGeometry(), []);
  const skyDomeGeom = useMemo(
    () => prepareWireframeGeometry(new THREE.SphereGeometry(196, 36, 22)),
    []
  );

  // Lighthouse & Windmill structural geometries
  const lhBaseY = useMemo(() => sampleIslandHeight(LIGHTHOUSE_POS[0], LIGHTHOUSE_POS[1]), []);
  const wmBaseY = useMemo(() => sampleIslandHeight(WINDMILL_POS[0], WINDMILL_POS[1]), []);

  const lhPlinthGeom = useMemo(
    () => prepareWireframeGeometry(new THREE.CylinderGeometry(3.15, 3.35, 2.8, 24), () => 0),
    []
  );
  const lhTowerGeom = useMemo(
    () => prepareWireframeGeometry(new THREE.CylinderGeometry(1.85, 2.7, 12.2, 24), () => 0),
    []
  );
  const lhBalconyGeom = useMemo(
    () => prepareWireframeGeometry(new THREE.CylinderGeometry(2.35, 2.05, 0.45, 24), () => 1.0),
    []
  );
  const lhDomeGeom = useMemo(
    () => prepareWireframeGeometry(new THREE.ConeGeometry(2.12, 2.2, 24), () => 2.0),
    []
  );
  const beamInnerGeom = useMemo(() => createBeamConeGeometry(0.42, 13.5, 118, 28), []);
  const beamOuterGeom = useMemo(() => createBeamConeGeometry(0.65, 22.0, 118, 28), []);

  const wmBodyGeom = useMemo(
    () => prepareWireframeGeometry(new THREE.CylinderGeometry(2.12, 2.88, 6.8, 20), () => 0),
    []
  );
  const wmRoofGeom = useMemo(
    () => prepareWireframeGeometry(new THREE.ConeGeometry(2.35, 2.5, 20), () => 1.0),
    []
  );
  const wmSparGeom = useMemo(
    () => prepareWireframeGeometry(new THREE.BoxGeometry(0.18, 6.5, 0.18), () => 1.0),
    []
  );

  const stoneGeom = useMemo(
    () => prepareWireframeGeometry(new THREE.CylinderGeometry(1.0, 1.12, 2.0, 16)),
    []
  );
  const trunkGeom = useMemo(
    () => prepareWireframeGeometry(new THREE.CylinderGeometry(0.12, 0.34, 1.0, 10), () => 1.0),
    []
  );

  // Materials
  const materials = useMemo(() => {
    return {
      strokeSurface: createImpastoStrokeMaterial(sharedUniforms),
      strokeWheat: createImpastoStrokeMaterial(sharedUniforms, { isWheatBatch: true }),
      strokeOcean: createImpastoStrokeMaterial(sharedUniforms, { isOceanBatch: true }),
      strokeSky: createImpastoStrokeMaterial(sharedUniforms, { isSkyBatch: true }),
      terrainBase: createTriplanarImpastoMaterial(sharedUniforms, { role: 'terrain' }),
      stoneBase: createTriplanarImpastoMaterial(sharedUniforms, { role: 'stone' }),
      lighthouseBase: createTriplanarImpastoMaterial(sharedUniforms, { role: 'lighthouse' }),
      windmillBase: createTriplanarImpastoMaterial(sharedUniforms, { role: 'windmill' }),
      oceanBase: createImpastoOceanMaterial(sharedUniforms),
      skyDome: createSkyDomeMaterial(sharedUniforms),
      beamCone: createLighthouseBeamMaterial(sharedUniforms),
    };
  }, [sharedUniforms]);

  // Upload instanced matrices & attributes once mounted
  useEffect(() => {
    if (terrainMeshRef.current) applyBatchToInstancedMesh(terrainMeshRef.current, batches.terrain);
    if (wheatMeshRef.current) applyBatchToInstancedMesh(wheatMeshRef.current, batches.wheat);
    if (cypressMeshRef.current) applyBatchToInstancedMesh(cypressMeshRef.current, batches.cypress);
    if (structuresMeshRef.current)
      applyBatchToInstancedMesh(structuresMeshRef.current, batches.structures);
    if (sailsMeshRef.current)
      applyBatchToInstancedMesh(sailsMeshRef.current, batches.windmillSails);
    if (oceanMeshRef.current) applyBatchToInstancedMesh(oceanMeshRef.current, batches.ocean);
    if (skyMeshRef.current) applyBatchToInstancedMesh(skyMeshRef.current, batches.sky);
  }, [batches]);

  // Windmill facing angle toward the coast & explorer
  const windmillYaw = useMemo(() => {
    return Math.atan2(12 - WINDMILL_POS[0], 4 - WINDMILL_POS[1]);
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    store.elapsedTime += dt;

    // Resolution for crisp DPR-accurate Wireframe vs Impasto split curtain
    gl.getDrawingBufferSize(_sizeVec);
    sharedUniforms.uResolution.value.copy(_sizeVec);
    sharedUniforms.uTime.value = store.elapsedTime;
    sharedUniforms.uBrushThickness.value = store.brushThickness;
    sharedUniforms.uWipeEnabled.value = store.wipeEnabled ? 1.0 : 0.0;
    sharedUniforms.uWipePos.value = store.wipePosition;

    // Smooth palette cross-fade
    if (store.paletteBlend < 1.0) {
      store.paletteBlend = Math.min(1.0, store.paletteBlend + dt * 1.15);
    }
    const pA = PALETTES[store.paletteBlendFrom];
    const pB = PALETTES[store.paletteBlendTo];
    const t = store.paletteBlend;
    const smoothT = t * t * (3 - 2 * t);

    lerpVec3Array(pA.sunDir, pB.sunDir, smoothT, sharedUniforms.uSunDir.value);
    lerpHexToColor(pA.sunColor, pB.sunColor, smoothT, sharedUniforms.uSunColor.value);
    lerpHexToColor(pA.sunCoreColor, pB.sunCoreColor, smoothT, sharedUniforms.uSunCoreColor.value);
    lerpHexToColor(pA.skyTop, pB.skyTop, smoothT, sharedUniforms.uSkyTop.value);
    lerpHexToColor(pA.skyMid, pB.skyMid, smoothT, sharedUniforms.uSkyMid.value);
    lerpHexToColor(pA.skyHorizon, pB.skyHorizon, smoothT, sharedUniforms.uSkyHorizon.value);
    lerpHexToColor(pA.skyAccent, pB.skyAccent, smoothT, sharedUniforms.uSkyAccent.value);
    lerpHexToColor(pA.starGlow, pB.starGlow, smoothT, sharedUniforms.uStarGlow.value);
    sharedUniforms.uStarIntensity.value = lerpScalar(pA.starIntensity, pB.starIntensity, smoothT);
    lerpHexToColor(pA.ambientSky, pB.ambientSky, smoothT, sharedUniforms.uAmbientSky.value);
    lerpHexToColor(pA.ambientGround, pB.ambientGround, smoothT, sharedUniforms.uAmbientGround.value);
    lerpHexToColor(pA.shadowTint, pB.shadowTint, smoothT, sharedUniforms.uShadowTint.value);
    lerpHexToColor(pA.fogColor, pB.fogColor, smoothT, sharedUniforms.uFogColor.value);
    sharedUniforms.uFogDensity.value = lerpScalar(pA.fogDensity, pB.fogDensity, smoothT);

    lerpHexToColor(pA.terrainA, pB.terrainA, smoothT, sharedUniforms.uTerrainA.value);
    lerpHexToColor(pA.terrainB, pB.terrainB, smoothT, sharedUniforms.uTerrainB.value);
    lerpHexToColor(pA.cliffA, pB.cliffA, smoothT, sharedUniforms.uCliffA.value);
    lerpHexToColor(pA.cliffB, pB.cliffB, smoothT, sharedUniforms.uCliffB.value);
    lerpHexToColor(pA.pathColor, pB.pathColor, smoothT, sharedUniforms.uPathColor.value);
    lerpHexToColor(pA.wheatA, pB.wheatA, smoothT, sharedUniforms.uWheatA.value);
    lerpHexToColor(pA.wheatB, pB.wheatB, smoothT, sharedUniforms.uWheatB.value);
    lerpHexToColor(pA.flowerA, pB.flowerA, smoothT, sharedUniforms.uFlowerA.value);
    lerpHexToColor(pA.flowerB, pB.flowerB, smoothT, sharedUniforms.uFlowerB.value);
    lerpHexToColor(pA.cypressA, pB.cypressA, smoothT, sharedUniforms.uCypressA.value);
    lerpHexToColor(pA.cypressB, pB.cypressB, smoothT, sharedUniforms.uCypressB.value);
    lerpHexToColor(pA.oceanDeep, pB.oceanDeep, smoothT, sharedUniforms.uOceanDeep.value);
    lerpHexToColor(pA.oceanShallow, pB.oceanShallow, smoothT, sharedUniforms.uOceanShallow.value);
    lerpHexToColor(pA.foamColor, pB.foamColor, smoothT, sharedUniforms.uFoamColor.value);
    lerpHexToColor(pA.lighthouseRed, pB.lighthouseRed, smoothT, sharedUniforms.uLighthouseRed.value);
    lerpHexToColor(pA.lighthouseCream, pB.lighthouseCream, smoothT, sharedUniforms.uLighthouseCream.value);
    lerpHexToColor(pA.windmillWall, pB.windmillWall, smoothT, sharedUniforms.uWindmillWall.value);
    lerpHexToColor(pA.windmillWood, pB.windmillWood, smoothT, sharedUniforms.uWindmillWood.value);
    lerpHexToColor(pA.beamColor, pB.beamColor, smoothT, sharedUniforms.uBeamColor.value);
    sharedUniforms.uBeamStrength.value = lerpScalar(pA.beamStrength, pB.beamStrength, smoothT);
    lerpHexToColor(pA.lanternColor, pB.lanternColor, smoothT, sharedUniforms.uLanternColor.value);
    sharedUniforms.uLanternStrength.value = lerpScalar(pA.lanternStrength, pB.lanternStrength, smoothT);
    lerpHexToColor(pA.capeColor, pB.capeColor, smoothT, sharedUniforms.uCapeColor.value);

    // Windmill sail rotation
    store.windmillAngle += dt * 0.85;
    if (sailGroupRef.current) {
      sailGroupRef.current.rotation.z = store.windmillAngle;
    }

    // Lighthouse sweeping beam rotation + world spot uniform
    if (store.beamAutoSweep) {
      store.beamAngle += dt * store.beamSpeed;
    }
    const pitch = -0.145;
    const yaw = store.beamAngle;
    _beamDir.set(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch)
    ).normalize();

    const lanternY = lhBaseY + 16.3;
    sharedUniforms.uBeamOrigin.value.set(LIGHTHOUSE_POS[0], lanternY, LIGHTHOUSE_POS[1]);
    sharedUniforms.uBeamDir.value.copy(_beamDir);

    if (beamGroupRef.current) {
      beamGroupRef.current.rotation.set(0, yaw, 0);
      beamGroupRef.current.children.forEach((child) => {
        child.rotation.x = -pitch;
      });
    }
    if (fresnelCoreRef.current) {
      fresnelCoreRef.current.rotation.y = yaw;
    }

    // Player & lantern uniforms for wheat parting and local warm oil illumination
    sharedUniforms.uPlayerPos.value.set(
      store.playerPos[0],
      store.playerPos[1],
      store.playerPos[2]
    );
    sharedUniforms.uPlayerTrail.value.set(
      store.playerTrail[0],
      store.playerTrail[1],
      store.playerTrail[2]
    );
    sharedUniforms.uPlayerVel.value.set(
      store.playerVel[0],
      store.playerVel[1],
      store.playerVel[2]
    );
    sharedUniforms.uLanternPos.value.set(
      store.lanternWorldPos[0],
      store.lanternWorldPos[1],
      store.lanternWorldPos[2]
    );
  });

  const lanternY = lhBaseY + 16.3;

  return (
    <group>
      {/* 1. Painted Sky Dome & Ocean & Terrain Surface-Anchored Impasto Bases */}
      <mesh geometry={skyDomeGeom} material={materials.skyDome} frustumCulled={false} />
      <mesh geometry={terrainBaseGeom} material={materials.terrainBase} receiveShadow />
      <mesh geometry={oceanBaseGeom} material={materials.oceanBase} />

      {/* 2. Walkable Cliff Stepping Stones */}
      {STEPPING_STONES.map((s, idx) => (
        <mesh
          key={idx}
          geometry={stoneGeom}
          material={materials.stoneBase}
          position={[s.x, s.y - 1.0, s.z]}
          scale={[s.radius, 1.0, s.radius]}
        />
      ))}

      {/* 3. Gnarled Cypress Trunks */}
      {CYPRESS_TREES.map((t, idx) => {
        const ty = sampleIslandHeight(t.x, t.z);
        return (
          <mesh
            key={idx}
            geometry={trunkGeom}
            material={materials.windmillBase}
            position={[t.x + t.leanX * 0.4, ty + t.height * 0.28, t.z + t.leanZ * 0.4]}
            rotation={[t.leanZ * 0.25, t.seed, -t.leanX * 0.25]}
            scale={[1.0, t.height * 0.58, 1.0]}
          />
        );
      })}

      {/* 4. Cliff-Edge Red-and-Cream Lighthouse */}
      <group position={[LIGHTHOUSE_POS[0], lhBaseY, LIGHTHOUSE_POS[1]]}>
        <mesh geometry={lhPlinthGeom} material={materials.lighthouseBase} position={[0, 1.4, 0]} />
        <mesh geometry={lhTowerGeom} material={materials.lighthouseBase} position={[0, 8.6, 0]} />
        <mesh geometry={lhBalconyGeom} material={materials.lighthouseBase} position={[0, 14.8, 0]} />
        <mesh geometry={lhDomeGeom} material={materials.lighthouseBase} position={[0, 18.6, 0]} />

        {/* Glowing Fresnel Lantern Room Core */}
        <mesh ref={fresnelCoreRef} position={[0, 16.3, 0]}>
          <cylinderGeometry args={[1.38, 1.38, 2.2, 16]} />
          <meshBasicMaterial color="#ffe494" />
        </mesh>

        {/* Sweeping Volumetric Lighthouse Beam Cones */}
        <group ref={beamGroupRef} position={[0, 16.3, 0]}>
          <mesh geometry={beamInnerGeom} material={materials.beamCone} />
          <mesh geometry={beamOuterGeom} material={materials.beamCone} />
        </group>
      </group>

      {/* 5. Rotating Wooden Windmill */}
      <group position={[WINDMILL_POS[0], wmBaseY, WINDMILL_POS[1]]} rotation={[0, windmillYaw, 0]}>
        <mesh geometry={wmBodyGeom} material={materials.windmillBase} position={[0, 3.4, 0]} />
        <mesh geometry={wmRoofGeom} material={materials.windmillBase} position={[0, 8.0, 0]} />

        {/* Rotating Sails Hub + 1,800 GPU-instanced sail brushstrokes */}
        <group ref={sailGroupRef} position={[0, 6.6, 2.25]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.38, 0.38, 0.9, 12]} />
            <meshBasicMaterial color="#4a3122" />
          </mesh>
          <mesh geometry={wmSparGeom} material={materials.windmillBase} rotation={[0, 0, 0]} position={[0, 3.25, 0]} />
          <mesh geometry={wmSparGeom} material={materials.windmillBase} rotation={[0, 0, Math.PI / 2]} position={[-3.25, 0, 0]} />
          <mesh geometry={wmSparGeom} material={materials.windmillBase} rotation={[0, 0, Math.PI]} position={[0, -3.25, 0]} />
          <mesh geometry={wmSparGeom} material={materials.windmillBase} rotation={[0, 0, -Math.PI / 2]} position={[3.25, 0, 0]} />

          <instancedMesh
            ref={sailsMeshRef}
            args={[sailStrokeGeom, materials.strokeSurface, batches.windmillSails.count]}
            frustumCulled={false}
          />
        </group>
      </group>

      {/* 6. Remaining World-Space GPU-Instanced Impasto Brushstroke Layers (144,700 + 1,800 = 146,500) */}
      <instancedMesh
        ref={terrainMeshRef}
        args={[terrainStrokeGeom, materials.strokeSurface, batches.terrain.count]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={wheatMeshRef}
        args={[wheatStrokeGeom, materials.strokeWheat, batches.wheat.count]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={cypressMeshRef}
        args={[cypressStrokeGeom, materials.strokeSurface, batches.cypress.count]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={structuresMeshRef}
        args={[structureStrokeGeom, materials.strokeSurface, batches.structures.count]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={oceanMeshRef}
        args={[oceanStrokeGeom, materials.strokeOcean, batches.ocean.count]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={skyMeshRef}
        args={[skyStrokeGeom, materials.strokeSky, batches.sky.count]}
        frustumCulled={false}
      />

      {/* Hidden reference marker keeping lanternY constant in JSX */}
      <group position={[LIGHTHOUSE_POS[0], lanternY, LIGHTHOUSE_POS[1]]} />
    </group>
  );
};
