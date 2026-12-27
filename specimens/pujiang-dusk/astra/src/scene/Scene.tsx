import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useFrame, useThree, useLoader } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import * as T from "three";
import studio from "../assets/studio.hdr?url&inline";
import { Water } from "../water/Water";
import { Plaque, StudioBackdrop } from "./Presentation";
import { useLightShow, type LightingMode } from "./lightShow";
import { PearlSearchlights } from "./PearlSearchlights";
import { City } from "./City";
import type { Settings } from "../settings";
import { BOTTOM } from "./coast";
function StudioLight({ night }: { night: boolean }) {
  const map = useLoader(HDRLoader, studio);
  useMemo(() => {
    map.mapping = T.EquirectangularReflectionMapping;
  }, [map]);
  return (
    <Environment
      map={map}
      environmentIntensity={night ? 0.34 : 0.65}
      environmentRotation={[0, 1.22, 0]}
    />
  );
}
function enableMirror(light: T.Light | null) {
  light?.layers.enable(1);
}
export function Scene({ s, mode }: { s: Settings; mode: LightingMode }) {
  const night = mode !== "sun",
    showing = mode === "show",
    show = useLightShow(showing);
  const { gl, size, camera, setDpr } = useThree(),
    small = size.width < 700 || matchMedia("(pointer:coarse)").matches;
  const [quality, changeQuality] = useState(0);
  const low = small || quality > 0;
  const perf = useRef({ age: 0, t: 0, frames: 0, slow: 0 }),
    boat = useMemo(() => new T.Vector4(), []);
  useEffect(() => {
    setDpr(
      Math.min(
        devicePixelRatio,
        small ? [1.5, 1.2, 1][quality] : [1.5, 1.15, 0.9][quality],
      ),
    );
    gl.domElement.dataset.quality = (small ? "mobile-" : "desktop-") + quality;
  }, [small, gl, quality, setDpr]);
  useFrame((_, dt) => {
    if (document.hidden) return;
    const p = perf.current;
    p.age += dt;
    if (p.age < 3) return;
    p.t += dt;
    p.frames++;
    if (p.t >= 1.2) {
      const fps = p.frames / p.t;
      gl.domElement.dataset.fps = fps.toFixed(1);
      p.slow = fps < (small ? 33 : 53) ? p.slow + 1 : 0;
      p.t = 0;
      p.frames = 0;
      if (p.slow >= 2 && quality < 2) {
        p.slow = 0;
        p.age = 0;
        changeQuality(quality + 1);
      }
    }
  });
  const aspect = size.width / size.height;
  const distance =
    Math.max(5.1, 7.4 / aspect) / (2 * Math.tan(T.MathUtils.degToRad(11)));
  useLayoutEffect(() => {
    if (!(camera instanceof T.PerspectiveCamera)) return;
    camera.fov = 22;
    camera.position.set(2.35, 4.6, 9.2).normalize().multiplyScalar(distance);
    camera.position.y += 0.65;
    camera.lookAt(0, 0.65, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }, [distance, camera]);
  return (
    <>
      <color
        attach="background"
        args={[showing ? "#111c32" : night ? "#263849" : "#eae3d8"]}
      />
      <hemisphereLight
        ref={enableMirror}
        args={[
          night ? "#cbdff8" : "#fff5e1",
          night ? "#667a83" : "#9bada6",
          showing ? 0.3 : night ? 0.53 : 0.69,
        ]}
      />
      <directionalLight
        ref={enableMirror}
        color={night ? "#becfe9" : "#ffdbaf"}
        intensity={showing ? 0.44 : night ? 0.77 : 1.72}
        position={[-3, 5, 4.5]}
        castShadow
        shadow-mapSize-width={low ? 768 : 1536}
        shadow-mapSize-height={low ? 768 : 1536}
        shadow-normalBias={0.006}
        shadow-bias={-0.00025}
        shadow-camera-left={-3.9}
        shadow-camera-right={3.9}
        shadow-camera-top={3.4}
        shadow-camera-bottom={-3.4}
        shadow-camera-near={0.2}
        shadow-camera-far={16}
      />
      <directionalLight
        ref={enableMirror}
        color={night ? "#8cd2f7" : "#b7d6e7"}
        intensity={night ? 0.67 : 0.55}
        position={[3.6, 2, -4.6]}
      />
      <Suspense fallback={null}>
        <StudioLight night={night} />
      </Suspense>
      <StudioBackdrop mode={mode} />
      <Plaque />
      <City show={show} night={night} speed={s.speed} boat={boat} />
      {showing && <PearlSearchlights show={show} />}
      <Water show={show} s={s} night={night} low={low} boat={boat} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BOTTOM - 0.015, 0]}>
        <planeGeometry args={[18, 16]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          vertexShader={
            "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          }
          fragmentShader={
            "varying vec2 p;void main(){vec2 q=abs(p-vec2(.11,-.09))-vec2(2.84,1.77);float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.13;float a=.31*exp(-5.*max(d,0.))+.22*exp(-2.4*max(0.,d));gl_FragColor=vec4(.018,.024,.032,a);}"
          }
        />
      </mesh>
      {!low && (
        <EffectComposer multisampling={2} enableNormalPass={false}>
          <Bloom
            luminanceThreshold={0.94}
            intensity={showing ? 0.32 : night ? 0.15 : 0.04}
            mipmapBlur
            levels={3}
          />
          <Vignette eskil={false} offset={0.25} darkness={0.19} />
        </EffectComposer>
      )}
    </>
  );
}
