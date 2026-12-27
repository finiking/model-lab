import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { CityKit, facadeMaterial, lampMaterial } from "./modelKit";
import type { ShowUniforms } from "./lightShow";
import { urbanDetail } from "./urbanDetail";
import { landmarks } from "./landmarks";
import { makeBase, streets, shipPosition } from "./districts";
export function City({
  night,
  show,
  speed,
  boat,
}: {
  night: boolean;
  show: ShowUniforms;
  speed: number;
  boat: T.Vector4;
}) {
  const root = useRef<T.Group>(null!),
    ferry = useRef<T.Group>(null!),
    timer = useRef(0);
  const city = useMemo(() => {
    const k = new CityKit();
    streets(k);
    urbanDetail(k);
    landmarks(k);
    return k.finish();
  }, []);
  const base = useMemo(() => {
    const k = new CityKit();
    makeBase(k);
    return k.finish();
  }, []);
  const mats = useMemo(() => {
    const u = { value: 1 };
    return {
      u,
      body: new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.62,
        metalness: 0.15,
        side: T.DoubleSide,
      }),
      glass: facadeMaterial(u, show),
      lamp: lampMaterial(show),
      pearl: new T.MeshPhysicalMaterial({
        vertexColors: true,
        roughness: 0.24,
        metalness: 0.46,
        clearcoat: 0.55,
        emissive: "#c32b54",
        emissiveIntensity: 0.55,
      }),
    };
  }, [show]);
  useLayoutEffect(() => {
    root.current.traverse((o) => o.layers.enable(1));
  }, []);
  useEffect(
    () => () => {
      [...Object.values(city), ...Object.values(base)].forEach((g) =>
        g.dispose(),
      );
      for (const m of [mats.body, mats.glass, mats.pearl, mats.lamp])
        m.dispose();
    },
    [city, base, mats],
  );
  useFrame(({ gl }, dt) => {
    const n = night ? 1 : 0;
    mats.u.value = n;
    mats.body.color.setScalar(show.enabled.value ? 0.4 : 1);
    mats.lamp.color.setScalar(n ? 1.38 : 0.73);
    if (show.enabled.value) {
      mats.pearl.emissive
        .setRGB(0.93, 0.028, 0.22)
        .lerp(
          show.accent.value,
          0.2 + 0.16 * Math.cos((show.time.value * Math.PI) / 10),
        );
      mats.pearl.emissiveIntensity = 1.08;
    } else {
      mats.pearl.emissive.set("#c32b54");
      mats.pearl.emissiveIntensity = n ? 0.78 : 0.15;
    }
    timer.current += Math.min(dt, 0.065) * speed;
    const p = shipPosition(timer.current, boat);
    const yaw = -Math.atan2(p.w, p.z);
    ferry.current.position.set(
      p.x,
      0.02 + Math.sin(timer.current * 1.8) * 0.002,
      p.y,
    );
    ferry.current.rotation.set(0, yaw, 0);
    if (
      Math.floor(timer.current * 4) !== Number(gl.domElement.dataset.shipTick)
    ) {
      gl.domElement.dataset.shipTick = String(Math.floor(timer.current * 4));
      gl.domElement.dataset.shipX = p.x.toFixed(3);
    }
  }, -3);
  const hull = useMemo(() => {
    const s = new T.Shape();
    s.moveTo(-0.16, -0.041);
    s.quadraticCurveTo(-0.19, 0, -0.16, 0.041);
    s.lineTo(0.085, 0.054);
    s.quadraticCurveTo(0.166, 0.043, 0.197, 0);
    s.quadraticCurveTo(0.166, -0.043, 0.085, -0.054);
    s.closePath();
    const g = new T.ExtrudeGeometry(s, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  return (
    <>
      <group>
        {(["body", "lamp"] as const).map(
          (k) =>
            base[k] && (
              <mesh
                key={k}
                geometry={base[k]}
                material={mats[k]}
                receiveShadow
              />
            ),
        )}
      </group>
      <group ref={root}>
        {(["body", "glass", "pearl", "lamp"] as const).map(
          (k) =>
            city[k] && (
              <mesh
                key={k}
                geometry={city[k]}
                material={mats[k]}
                castShadow={k !== "lamp"}
                receiveShadow={k === "body"}
              />
            ),
        )}
        <group ref={ferry}>
          <mesh geometry={hull}>
            <meshStandardMaterial color="#9b412e" roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.039, 0]}>
            <boxGeometry args={[0.274, 0.014, 0.095]} />
            <meshStandardMaterial color="#e5c9a3" />
          </mesh>
          <mesh position={[-0.009, 0.066, 0]}>
            <boxGeometry args={[0.226, 0.046, 0.073]} />
            <meshStandardMaterial
              color="#376775"
              emissive="#d79957"
              emissiveIntensity={night ? 0.62 : 0.1}
            />
          </mesh>
          <mesh position={[-0.009, 0.094, 0]}>
            <boxGeometry args={[0.254, 0.013, 0.09]} />
            <meshStandardMaterial color="#e8e1cf" />
          </mesh>
          <mesh position={[0.032, 0.109, 0]}>
            <boxGeometry args={[0.116, 0.021, 0.056]} />
            <meshStandardMaterial color="#698589" />
          </mesh>
          {[-0.094, -0.056, -0.018, 0.02, 0.058, 0.095].map((x) => (
            <mesh key={x} position={[x, 0.066, 0]}>
              <boxGeometry args={[0.005, 0.043, 0.076]} />
              <meshStandardMaterial color="#eee7cd" />
            </mesh>
          ))}
          <mesh position={[0.15, 0.054, 0]}>
            <sphereGeometry args={[0.008, 8, 6]} />
            <meshBasicMaterial color="#ffd594" />
          </mesh>
        </group>
      </group>
    </>
  );
}
