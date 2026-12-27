import { useLayoutEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { riverCenter } from "./coast";

export type LightingMode = "sun" | "blue" | "show";
export const showDuration = 20;
const cues = [
  [0, "#3b9bff", "#81f3f6"],
  [5, "#3848ff", "#dc7fff"],
  [10, "#f05a98", "#ffac6b"],
  [15, "#ffab46", "#ffedaf"],
  [20, "#3b9bff", "#81f3f6"],
] as const;
const palette = cues.map(([at, body, edge]) => ({
  at,
  body: new T.Color(body),
  edge: new T.Color(edge),
}));
export function useLightShow(active: boolean) {
  const u = useMemo(
    () => ({
      enabled: { value: 0 },
      pools: { value: Array.from({ length: 5 }, () => new T.Vector2()) },
      time: { value: 0 },
      body: { value: new T.Color() },
      accent: { value: new T.Color() },
    }),
    [],
  );
  useLayoutEffect(() => {
    u.enabled.value = Number(active);
    u.time.value = 0;
    u.body.value.copy(palette[0].body);
    u.accent.value.copy(palette[0].edge);
  }, [active, u]);
  useFrame((_, dt) => {
    if (!active) return;
    const t = (u.time.value + Math.min(dt, 0.12)) % showDuration;
    u.time.value = t;
    const aster = (t * Math.PI * 2) / showDuration;
    u.pools.value.forEach((pos, j) => {
      const lane = j / 2 - 1,
        x =
          -1.15 +
          lane * (0.91 + 0.28 * Math.cos(aster * 2)) +
          0.42 * Math.sin(aster);
      pos.set(x, riverCenter(x) + 0.21 * Math.sin(aster + lane * 1.2));
    });
    const i = Math.min(3, Math.floor(t / 5)),
      a = palette[i],
      b = palette[i + 1];
    const f = T.MathUtils.smoothstep(t, a.at + 2.6, b.at);
    u.body.value.lerpColors(a.body, b.body, f);
    u.accent.value.lerpColors(a.edge, b.edge, f);
  }, -5);
  return u;
}
export type ShowUniforms = ReturnType<typeof useLightShow>;

export const showGLSL = `
uniform float uShow,uShowTime;
uniform vec3 uShowBody,uShowAccent;
const float showTau=6.28318530718;
`;
export function bindShow(u: ShowUniforms) {
  return {
    uShow: u.enabled,
    uShowTime: u.time,
    uShowBody: u.body,
    uShowAccent: u.accent,
  };
}

export const poolGLSL = "uniform vec2 uPools[5];";
