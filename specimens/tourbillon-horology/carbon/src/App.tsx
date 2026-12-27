import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { AnchorRegistry, TimeScale, WatchTelemetry } from './types';

type OrbitControlsHandle = React.ComponentRef<typeof OrbitControls>;
import { TourbillonWatch } from './components/TourbillonWatch';
import {
  CalloutDomRefs,
  CalloutOverlay,
  CalloutProjector,
} from './components/CalloutOverlay';
import { HudOverlay } from './components/HudOverlay';
import { horologyAudio } from './utils/audio';

interface CameraGlideState {
  active: boolean;
  goalPos: THREE.Vector3;
  goalTarget: THREE.Vector3;
}

const StudioLightingRig: React.FC<{ nocturnal: boolean }> = ({ nocturnal }) => {
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const rimLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const tourbGlowRef = useRef<THREE.PointLight>(null);
  const nightMix = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const target = nocturnal ? 1 : 0;
    nightMix.current += (target - nightMix.current) * (1 - Math.exp(-5.5 * dt));
    const n = nightMix.current;

    if (keyLightRef.current) keyLightRef.current.intensity = 2.65 * (1 - n * 0.94);
    if (rimLightRef.current) rimLightRef.current.intensity = 1.65 * (1 - n * 0.82);
    if (fillLightRef.current) fillLightRef.current.intensity = 0.95 * (1 - n * 0.88);
    if (ambientRef.current) ambientRef.current.intensity = 0.36 * (1 - n * 0.86);
    if (tourbGlowRef.current) tourbGlowRef.current.intensity = 0.12 + n * 1.15;
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.36} color="#dfe8ff" />
      <directionalLight
        ref={keyLightRef}
        position={[-4.5, 7.2, 5.2]}
        intensity={2.65}
        color="#fff3e4"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight
        ref={rimLightRef}
        position={[5.8, 4.2, -5.0]}
        intensity={1.65}
        color="#cce2ff"
      />
      <directionalLight
        ref={fillLightRef}
        position={[0.5, -5.5, 2.8]}
        intensity={0.95}
        color="#ffdcb8"
      />
      {/* Subtle nocturnal Super-LumiNova emerald/turquoise local radiance inside tourbillon */}
      <pointLight
        ref={tourbGlowRef}
        position={[0, 0.25, 0.92]}
        intensity={0.12}
        distance={2.6}
        color="#18ffd6"
      />
    </>
  );
};

const CameraRigController: React.FC<{
  controlsRef: React.RefObject<OrbitControlsHandle | null>;
  glideRef: React.MutableRefObject<CameraGlideState>;
}> = ({ controlsRef, glideRef }) => {
  useFrame(({ camera }, rawDelta) => {
    if (!glideRef.current.active) return;
    const dt = Math.min(rawDelta, 0.05);
    const step = 1 - Math.exp(-5.2 * dt);

    camera.position.lerp(glideRef.current.goalPos, step);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(glideRef.current.goalTarget, step);
      controlsRef.current.update();
    }

    if (camera.position.distanceTo(glideRef.current.goalPos) < 0.025) {
      glideRef.current.active = false;
    }
  });

  return null;
};

const WatchmakerReticleFloor: React.FC<{ nocturnal: boolean }> = ({ nocturnal }) => {
  return (
    <group position={[0, -3.15, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[2.55, 2.58, 128]} />
        <meshBasicMaterial
          color={nocturnal ? '#18ffd6' : '#c9976c'}
          transparent
          opacity={nocturnal ? 0.22 : 0.18}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.45, 3.47, 128]} />
        <meshBasicMaterial
          color={nocturnal ? '#0fb89f' : '#6d778a'}
          transparent
          opacity={nocturnal ? 0.14 : 0.12}
        />
      </mesh>
    </group>
  );
};

export const App: React.FC = () => {
  const [exploded, setExploded] = useState(false);
  const [nocturnal, setNocturnal] = useState(false);
  const [timeScale, setTimeScale] = useState<TimeScale>(1);
  const [windTriggerCount, setWindTriggerCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const controlsRef = useRef<OrbitControlsHandle | null>(null);
  const glideRef = useRef<CameraGlideState>({
    active: false,
    goalPos: new THREE.Vector3(3.15, 3.85, 4.35),
    goalTarget: new THREE.Vector3(0, 0.0, 0.08),
  });

  const anchorsRef = useRef<AnchorRegistry>({});
  const telemetryRef = useRef<WatchTelemetry>({
    beatCount: 0,
    powerReserveHours: 58.4,
    outerCageDeg: 0,
    middleCageDeg: 0,
    innerCageDeg: 0,
    balanceAngleDeg: 0,
    explodeProgress: 0,
  });

  const calloutDomRefs = useRef<CalloutDomRefs>({
    container: null,
    cards: {},
    lines: {},
    dots: {},
    rings: {},
  });

  const triggerHeroCamera = useCallback((forExploded: boolean) => {
    if (forExploded) {
      glideRef.current.goalPos.set(5.15, 2.45, 5.75);
      glideRef.current.goalTarget.set(0, 0.12, 0);
    } else {
      glideRef.current.goalPos.set(3.15, 3.85, 4.35);
      glideRef.current.goalTarget.set(0, 0.0, 0.08);
    }
    glideRef.current.active = true;
  }, []);

  const handleSelectAssembled = useCallback(() => {
    horologyAudio.unlock();
    setExploded((wasExploded) => {
      if (wasExploded) horologyAudio.triggerExplodeTransition(false);
      return false;
    });
    setNocturnal(false);
    triggerHeroCamera(false);
  }, [triggerHeroCamera]);

  const handleToggleExploded = useCallback(() => {
    horologyAudio.unlock();
    setExploded((prev) => {
      const next = !prev;
      horologyAudio.triggerExplodeTransition(next);
      triggerHeroCamera(next);
      return next;
    });
  }, [triggerHeroCamera]);

  const handleToggleNocturnal = useCallback(() => {
    horologyAudio.unlock();
    setNocturnal((prev) => !prev);
  }, []);

  const handleToggleTimeScale = useCallback(() => {
    horologyAudio.unlock();
    setTimeScale((prev) => (prev === 1 ? 0.15 : 1));
  }, []);

  const handleWindCrown = useCallback(() => {
    horologyAudio.unlock();
    setWindTriggerCount((c) => c + 1);
  }, []);

  const handleToggleSound = useCallback(() => {
    horologyAudio.unlock();
    setSoundEnabled((prev) => {
      const next = !prev;
      horologyAudio.setEnabled(next);
      return next;
    });
  }, []);

  // Global Keyboard Shortcuts (Keys 1, 2, 3, Space) + First-Gesture Audio Unlock
  useEffect(() => {
    const unlockOnce = () => {
      horologyAudio.unlock();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === '1' || e.code === 'Digit1') {
        e.preventDefault();
        handleSelectAssembled();
      } else if (
        e.key === '2' ||
        e.code === 'Digit2' ||
        e.code === 'Space' ||
        e.key === ' '
      ) {
        e.preventDefault();
        handleToggleExploded();
      } else if (e.key === '3' || e.code === 'Digit3') {
        e.preventDefault();
        handleToggleNocturnal();
      }
    };

    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleSelectAssembled, handleToggleExploded, handleToggleNocturnal]);

  return (
    <div className={`studio-shell ${nocturnal ? 'night-bg' : 'day-bg'}`}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [3.15, 3.85, 4.35], fov: 36, near: 0.1, far: 60 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: nocturnal ? 1.08 : 1.18,
        }}
      >
        <StudioLightingRig nocturnal={nocturnal} />

        <TourbillonWatch
          exploded={exploded}
          nocturnal={nocturnal}
          timeScale={timeScale}
          windTriggerCount={windTriggerCount}
          onManualCrownWind={handleWindCrown}
          anchorsRef={anchorsRef}
          telemetryRef={telemetryRef}
        />

        <WatchmakerReticleFloor nocturnal={nocturnal} />

        <CalloutProjector
          anchorsRef={anchorsRef}
          telemetryRef={telemetryRef}
          domRefs={calloutDomRefs}
        />

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.065}
          rotateSpeed={0.78}
          zoomSpeed={0.9}
          minDistance={1.55}
          maxDistance={11.8}
          target={[0, 0.0, 0.08]}
          onStart={() => {
            glideRef.current.active = false;
          }}
        />

        <CameraRigController controlsRef={controlsRef} glideRef={glideRef} />

        <EffectComposer multisampling={2}>
          <Bloom
            mipmapBlur
            luminanceThreshold={nocturnal ? 0.55 : 0.88}
            luminanceSmoothing={0.24}
            intensity={nocturnal ? 1.18 : 0.22}
          />
          <Vignette eskil={false} offset={0.18} darkness={nocturnal ? 0.72 : 0.52} />
        </EffectComposer>
      </Canvas>

      {/* Crisp Non-Overlapping SVG + HTML Horological CAD Callouts */}
      <CalloutOverlay domRefs={calloutDomRefs} nocturnal={nocturnal} />

      {/* Synchronized Studio HUD & Mechanical Telemetry */}
      <HudOverlay
        exploded={exploded}
        nocturnal={nocturnal}
        timeScale={timeScale}
        soundEnabled={soundEnabled}
        telemetryRef={telemetryRef}
        onSelectAssembled={handleSelectAssembled}
        onToggleExploded={handleToggleExploded}
        onToggleNocturnal={handleToggleNocturnal}
        onToggleTimeScale={handleToggleTimeScale}
        onWindCrown={handleWindCrown}
        onToggleSound={handleToggleSound}
      />
    </div>
  );
};

export default App;
