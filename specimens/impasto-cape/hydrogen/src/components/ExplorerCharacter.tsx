import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ImpastoRuntimeStore } from '../types';
import {
  createTriplanarImpastoMaterial,
  ImpastoSharedUniforms,
} from '../shaders/impastoShaders';
import { prepareWireframeGeometry } from '../world/geometryHelpers';
import {
  PLAYER_SPAWN,
  getNearestSafeLand,
  resolveSolidCollisions,
  sampleIslandHeight,
  sampleWalkableHeight,
} from '../world/terrain';

interface ExplorerCharacterProps {
  store: ImpastoRuntimeStore;
  sharedUniforms: ImpastoSharedUniforms;
}

const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _lanternWorld = new THREE.Vector3();

export const ExplorerCharacter: React.FC<ExplorerCharacterProps> = ({
  store,
  sharedUniforms,
}) => {
  const { camera, gl } = useThree();

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const lanternBulbRef = useRef<THREE.Mesh>(null);
  const lanternGlowRef = useRef<THREE.Mesh>(null);

  const keysRef = useRef<Record<string, boolean>>({});
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const physRef = useRef({
    vy: 0,
    coyote: 0,
    jumpBuffer: 0,
    stridePhase: 0,
    trailTimer: 0,
    initializedCam: false,
  });

  // Materials
  const charMat = useMemo(
    () => createTriplanarImpastoMaterial(sharedUniforms, { role: 'character' }),
    [sharedUniforms]
  );
  const capeMat = useMemo(
    () => createTriplanarImpastoMaterial(sharedUniforms, { role: 'cape' }),
    [sharedUniforms]
  );

  // Character sculpted painter geometries with barycentric wireframe support
  const geoms = useMemo(() => {
    const tunic = prepareWireframeGeometry(new THREE.CylinderGeometry(0.24, 0.34, 0.84, 12), () => 0);
    const head = prepareWireframeGeometry(new THREE.SphereGeometry(0.19, 12, 10), () => 2);
    const hatBrim = prepareWireframeGeometry(new THREE.CylinderGeometry(0.46, 0.48, 0.045, 16), () => 1);
    const hatCrown = prepareWireframeGeometry(new THREE.CylinderGeometry(0.2, 0.25, 0.24, 14), () => 1);
    const limb = prepareWireframeGeometry(new THREE.CapsuleGeometry(0.085, 0.42, 6, 10), () => 0);
    const boot = prepareWireframeGeometry(new THREE.CapsuleGeometry(0.09, 0.44, 6, 10), () => 1);
    const capePlane = new THREE.PlaneGeometry(0.96, 1.18, 10, 14);
    // Anchor cape top at y=0 (shoulder collar) extending downward to y=-1.18
    capePlane.translate(0, -0.59, 0);
    const cape = prepareWireframeGeometry(capePlane, () => 0);
    const lanternFrame = prepareWireframeGeometry(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 8), () => 3);
    return { tunic, head, hatBrim, hatCrown, limb, boot, cape, lanternFrame };
  }, []);

  // Input listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      keysRef.current[code] = true;
      if (code === 'Space') {
        physRef.current.jumpBuffer = 0.14;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const dom = gl.domElement;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 2) return;
      dragRef.current.active = true;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      store.cameraYaw -= dx * 0.0055;
      store.cameraPitch = Math.max(0.08, Math.min(1.08, store.cameraPitch + dy * 0.0045));
    };
    const onPointerUp = () => {
      dragRef.current.active = false;
    };
    const onWheel = (e: WheelEvent) => {
      store.cameraDistance = Math.max(
        4.6,
        Math.min(24.0, store.cameraDistance + e.deltaY * 0.008)
      );
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
    };
  }, [gl.domElement, store]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const p = physRef.current;
    const k = keysRef.current;

    if (k['KeyQ']) store.cameraYaw += dt * 1.6;
    if (k['KeyE']) store.cameraYaw -= dt * 1.6;

    // Input axes (user keyboard OR showcase forced input)
    let moveForward =
      (k['KeyW'] || k['ArrowUp'] ? 1 : 0) - (k['KeyS'] || k['ArrowDown'] ? 1 : 0);
    let moveRight =
      (k['KeyD'] || k['ArrowRight'] ? 1 : 0) - (k['KeyA'] || k['ArrowLeft'] ? 1 : 0);
    let sprinting = !!(k['ShiftLeft'] || k['ShiftRight']);

    if (Math.abs(store.forcedInput.forward) > 0.01 || Math.abs(store.forcedInput.right) > 0.01) {
      moveForward = store.forcedInput.forward;
      moveRight = store.forcedInput.right;
      sprinting = store.forcedInput.sprint;
    }
    if (store.forcedInput.jump) {
      p.jumpBuffer = 0.14;
      store.forcedInput.jump = false;
    }

    const inputLen = Math.hypot(moveForward, moveRight);
    if (inputLen > 1) {
      moveForward /= inputLen;
      moveRight /= inputLen;
    }
    store.playerSprinting = sprinting && inputLen > 0.1;

    // Camera-relative movement direction on XZ
    const forwardX = -Math.sin(store.cameraYaw);
    const forwardZ = -Math.cos(store.cameraYaw);
    const rightX = Math.cos(store.cameraYaw);
    const rightZ = -Math.sin(store.cameraYaw);

    const wishX = forwardX * moveForward + rightX * moveRight;
    const wishZ = forwardZ * moveForward + rightZ * moveRight;
    const speed = store.playerSprinting ? 8.5 : 5.1;

    const targetVx = wishX * speed;
    const targetVz = wishZ * speed;
    const accel = store.playerGrounded ? 13.0 : 6.5;
    const blend = 1 - Math.exp(-accel * dt);

    store.playerVel[0] += (targetVx - store.playerVel[0]) * blend;
    store.playerVel[2] += (targetVz - store.playerVel[2]) * blend;

    let nx = store.playerPos[0] + store.playerVel[0] * dt;
    let nz = store.playerPos[2] + store.playerVel[2] * dt;
    [nx, nz] = resolveSolidCollisions(nx, nz, 0.45);

    const { y: groundY } = sampleWalkableHeight(nx, nz);

    // Coyote & Jump buffering
    if (store.playerGrounded) {
      p.coyote = 0.12;
    } else {
      p.coyote = Math.max(0, p.coyote - dt);
    }
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

    if (p.jumpBuffer > 0 && p.coyote > 0) {
      p.vy = 8.8;
      store.playerGrounded = false;
      p.coyote = 0;
      p.jumpBuffer = 0;
    }

    p.vy -= 21.5 * dt;
    let ny = store.playerPos[1] + p.vy * dt;

    if (ny <= groundY) {
      ny = groundY;
      p.vy = 0;
      store.playerGrounded = true;
    } else if (ny - groundY > 0.14) {
      store.playerGrounded = false;
    }

    // Safety sea splash rescue if explorer jumps off cliff into deep ocean
    if (ny < 0.25 && groundY < 0.25) {
      const [safeX, safeZ] = getNearestSafeLand(nx, nz);
      const { y: safeY } = sampleWalkableHeight(safeX, safeZ);
      nx = safeX;
      nz = safeZ;
      ny = safeY + 0.4;
      p.vy = 0;
      store.playerVel[0] = 0;
      store.playerVel[2] = 0;
    }

    store.playerPos[0] = nx;
    store.playerPos[1] = ny;
    store.playerPos[2] = nz;
    store.playerVel[1] = p.vy;

    // Smoothly lag footstep wake trail for wheat parting wake
    const trailLerp = 1 - Math.exp(-4.2 * dt);
    store.playerTrail[0] += (nx - store.playerTrail[0]) * trailLerp;
    store.playerTrail[1] += (ny - store.playerTrail[1]) * trailLerp;
    store.playerTrail[2] += (nz - store.playerTrail[2]) * trailLerp;

    // Turn explorer toward movement direction
    const horizSpeed = Math.hypot(store.playerVel[0], store.playerVel[2]);
    if (horizSpeed > 0.25) {
      const desiredYaw = Math.atan2(store.playerVel[0], store.playerVel[2]);
      let diff = desiredYaw - store.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      store.playerYaw += diff * (1 - Math.exp(-12.0 * dt));
    }

    // Update character transform & articulated walk/sprint animation
    if (rootRef.current) {
      rootRef.current.position.set(nx, ny, nz);
      rootRef.current.rotation.y = store.playerYaw;
    }

    if (horizSpeed > 0.3 && store.playerGrounded) {
      p.stridePhase += dt * (store.playerSprinting ? 11.5 : 7.8);
    } else if (!store.playerGrounded) {
      p.stridePhase += dt * 3.0;
    }

    const swingAmp = store.playerGrounded
      ? Math.min(0.82, horizSpeed * 0.105)
      : 0.42;
    const s = Math.sin(p.stridePhase) * swingAmp;
    const bounce = store.playerGrounded ? Math.abs(Math.cos(p.stridePhase)) * swingAmp * 0.08 : 0.05;

    if (bodyRef.current) {
      bodyRef.current.position.y = bounce;
      bodyRef.current.rotation.x = Math.min(0.24, horizSpeed * 0.025);
    }
    if (leftLegRef.current) leftLegRef.current.rotation.x = s;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -s;
    if (leftArmRef.current) leftArmRef.current.rotation.x = -s * 0.75;
    if (rightArmRef.current) {
      // Right arm holds glowing lantern forward & up slightly
      rightArmRef.current.rotation.x = -0.68 + s * 0.16;
    }

    // Compute exact lantern world position for dynamic oil-paint lighting
    if (lanternBulbRef.current) {
      lanternBulbRef.current.getWorldPosition(_lanternWorld);
      store.lanternWorldPos[0] = _lanternWorld.x;
      store.lanternWorldPos[1] = _lanternWorld.y;
      store.lanternWorldPos[2] = _lanternWorld.z;
    } else {
      store.lanternWorldPos[0] = nx + Math.sin(store.playerYaw) * 0.55;
      store.lanternWorldPos[1] = ny + 1.15;
      store.lanternWorldPos[2] = nz + Math.cos(store.playerYaw) * 0.55;
    }

    // Subtle lantern pulse
    if (lanternGlowRef.current) {
      const pulse = 1.0 + Math.sin(store.elapsedTime * 7.5) * 0.08;
      lanternGlowRef.current.scale.setScalar(pulse);
    }

    // Camera Rig (Director override OR responsive third-person orbit follow)
    const persp = camera as THREE.PerspectiveCamera;
    if (store.director.active) {
      camera.position.set(
        store.director.camPos[0],
        store.director.camPos[1],
        store.director.camPos[2]
      );
      _camTarget.set(
        store.director.camTarget[0],
        store.director.camTarget[1],
        store.director.camTarget[2]
      );
      camera.lookAt(_camTarget);
      if (Math.abs(persp.fov - store.director.fov) > 0.05) {
        persp.fov = store.director.fov;
        persp.updateProjectionMatrix();
      }
    } else {
      if (Math.abs(persp.fov - 50) > 0.05) {
        persp.fov = 50;
        persp.updateProjectionMatrix();
      }
      const dist = store.cameraDistance;
      const cosP = Math.cos(store.cameraPitch);
      const sinP = Math.sin(store.cameraPitch);
      const camX = nx + Math.sin(store.cameraYaw) * cosP * dist;
      let camY = ny + 1.55 + sinP * dist;
      const camZ = nz + Math.cos(store.cameraYaw) * cosP * dist;

      const groundUnderCam = sampleIslandHeight(camX, camZ);
      camY = Math.max(camY, Math.max(1.2, groundUnderCam + 1.15));

      _camDesired.set(camX, camY, camZ);
      _camTarget.set(nx, ny + 1.38, nz);

      if (!p.initializedCam) {
        camera.position.copy(_camDesired);
        p.initializedCam = true;
      } else {
        const camSmooth = 1 - Math.exp(-10.0 * dt);
        camera.position.lerp(_camDesired, camSmooth);
      }
      camera.lookAt(_camTarget);
    }
  });

  // Initial transform at PLAYER_SPAWN
  const initY = useMemo(() => sampleWalkableHeight(PLAYER_SPAWN[0], PLAYER_SPAWN[1]).y, []);

  return (
    <group ref={rootRef} position={[PLAYER_SPAWN[0], initY, PLAYER_SPAWN[1]]}>
      <group ref={bodyRef}>
        {/* Torso Tunic */}
        <mesh geometry={geoms.tunic} material={charMat} position={[0, 0.92, 0]} />

        {/* Head & Wide-Brimmed Coastal Painter Hat */}
        <mesh geometry={geoms.head} material={charMat} position={[0, 1.52, 0]} />
        <mesh
          geometry={geoms.hatBrim}
          material={charMat}
          position={[0, 1.64, 0]}
          rotation={[-0.08, 0, 0]}
        />
        <mesh
          geometry={geoms.hatCrown}
          material={charMat}
          position={[0, 1.74, -0.02]}
          rotation={[-0.08, 0, 0]}
        />

        {/* Wind-Billowing Impasto Cape (anchored at shoulders, trailing -Z) */}
        <mesh
          geometry={geoms.cape}
          material={capeMat}
          position={[0, 1.34, -0.22]}
          rotation={[0.08, 0, 0]}
        />

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.31, 1.24, 0]}>
          <mesh geometry={geoms.limb} material={charMat} position={[0, -0.24, 0]} />
        </group>

        {/* Right Arm + Hand Brass Lantern */}
        <group ref={rightArmRef} position={[0.31, 1.24, 0]}>
          <mesh geometry={geoms.limb} material={charMat} position={[0, -0.24, 0]} />
          {/* Lantern Hanging Forward */}
          <group position={[0.04, -0.54, 0.16]}>
            <mesh geometry={geoms.lanternFrame} material={charMat} />
            <mesh ref={lanternBulbRef}>
              <sphereGeometry args={[0.085, 10, 8]} />
              <meshBasicMaterial color="#ffe08a" />
            </mesh>
            <mesh ref={lanternGlowRef}>
              <sphereGeometry args={[0.26, 12, 10]} />
              <meshBasicMaterial
                color="#ff9f38"
                transparent
                opacity={0.28}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          </group>
        </group>

        {/* Left & Right Articulated Legs / Boots */}
        <group ref={leftLegRef} position={[-0.14, 0.56, 0]}>
          <mesh geometry={geoms.boot} material={charMat} position={[0, -0.26, 0]} />
        </group>
        <group ref={rightLegRef} position={[0.14, 0.56, 0]}>
          <mesh geometry={geoms.boot} material={charMat} position={[0, -0.26, 0]} />
        </group>
      </group>
    </group>
  );
};
