import type { LightingMode } from "./lightShow";
import { useEffect, useMemo } from "react";
import * as T from "three";
import { DEPTH, random } from "./coast";

export function Plaque() {
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 150;
    const ctx = c.getContext("2d")!,
      g = ctx.createLinearGradient(0, 0, 1024, 150);
    g.addColorStop(0, "#9d865d");
    g.addColorStop(0.36, "#dac89d");
    g.addColorStop(0.72, "#bcaa83");
    g.addColorStop(1, "#a18d65");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    const rng = random(1932);
    for (let i = 0; i < 480; i++) {
      ctx.fillStyle = i % 2 ? "rgba(255,250,230,.07)" : "rgba(49,39,25,.045)";
      ctx.fillRect(rng() * 1024, rng() * 150, rng() * 460, 1);
    }
    ctx.fillStyle = "#342f28";
    ctx.textAlign = "center";
    ctx.font = '500 62px "Songti SC", "STSong", serif';
    ctx.fillText("上 海  ·  黄 浦 江", 512, 79);
    ctx.font = "24px Georgia, serif";
    ctx.fillText("S H A N G H A I    /    H U A N G P U   R I V E R", 512, 120);
    for (const x of [22, 1002])
      for (const y of [18, 132]) {
        ctx.beginPath();
        ctx.fillStyle = "#79694c";
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group position={[0.15, -0.079, DEPTH / 2 + 0.003]}>
      <mesh>
        <boxGeometry args={[1.02, 0.148, 0.015]} />
        <meshStandardMaterial
          color="#7b6b52"
          roughness={0.38}
          metalness={0.55}
        />
      </mesh>
      <mesh position-z={0.0083}>
        <planeGeometry args={[1.01, 0.144]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#ffffff"
          emissiveIntensity={0.14}
          roughness={0.45}
          metalness={0.18}
        />
      </mesh>
    </group>
  );
}
export function StudioBackdrop({ mode }: { mode: LightingMode }) {
  const night = mode !== "sun",
    show = mode === "show";
  const uniforms = useMemo(
    () => ({
      top: { value: new T.Color() },
      base: { value: new T.Color() },
      glow: { value: new T.Color() },
    }),
    [],
  );
  uniforms.top.value.set(show ? "#070c20" : night ? "#172637" : "#e3ddcf");
  uniforms.base.value.set(show ? "#192b40" : night ? "#32495a" : "#e9e1d4");
  uniforms.glow.value.set(show ? "#48455a" : night ? "#6a696e" : "#fff1d9");
  return (
    <mesh frustumCulled={false} renderOrder={-900}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        uniforms={uniforms}
        key={mode}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        vertexShader={
          "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.99999,1.);}"
        }
        fragmentShader={`
 uniform vec3 top,base,glow;varying vec2 v;
 void main(){float haze=exp(-4.2*dot((v-vec2(.27,.52))*vec2(.95,1.5),(v-vec2(.27,.52))*vec2(.95,1.5)));vec3 c=mix(base,top,smoothstep(.12,1.,v.y));c=mix(c,glow,haze*.34);float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);gl_FragColor=vec4(c+(grain-.5)*.0013,1.);
 #include <colorspace_fragment>
 }`}
      />
    </mesh>
  );
}
