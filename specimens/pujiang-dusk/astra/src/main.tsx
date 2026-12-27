import { Component, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Canvas } from "@react-three/fiber";
import { Leva } from "leva";
import * as T from "three";
import { Scene } from "./scene/Scene";
import { useSettings } from "./settings";
import type { LightingMode } from "./scene/lightShow";
import "./style.css";
class CanvasBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p className="error" role="alert">
        请在支持 WebGL 2 的浏览器中开启硬件加速后刷新。
      </p>
    ) : (
      this.props.children
    );
  }
}
function App() {
  const [mode, setMode] = useState<LightingMode>(() =>
      location.hash === "#show" ? "show" : "blue",
    ),
    [open, setOpen] = useState(false);
  const s = useSettings();
  return (
    <main data-phase={mode}>
      <CanvasBoundary>
        <Canvas
          className="viewport"
          shadows={{ type: T.PCFShadowMap }}
          dpr={1}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
          }}
          camera={{ near: 0.1, far: 100, fov: 22 }}
          fallback={<p className="error">请使用支持 WebGL 2 的浏览器。</p>}
        >
          <Scene mode={mode} s={s} />
        </Canvas>
      </CanvasBoundary>
      <header>
        <div className="title">
          <h1>浦江入夜</h1>
          <p lang="en">Shanghai, on the Huangpu</p>
        </div>
        <nav aria-label="场景设置">
          <div className="switch" role="group" aria-label="光照">
            {(
              [
                ["sun", "暖阳", "day"],
                ["blue", "蓝调", "night"],
                ["show", "灯光秀", "show"],
              ] as const
            ).map(([key, label, id]) => (
              <button
                key={key}
                id={id}
                type="button"
                aria-pressed={mode === key}
                onClick={() => setMode(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            className="tune"
            type="button"
            aria-label="调节参数"
            title="调节参数"
            aria-controls="tuning"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <i aria-hidden="true">
              <b />
              <b />
            </i>
          </button>
        </nav>
      </header>
      <div id="tuning" hidden={!open}>
        <Leva
          fill
          flat
          hideCopyButton
          titleBar={false}
          hidden={!open}
          theme={{
            colors: {
              elevation1: "#253540",
              elevation2: "#334550",
              elevation3: "#52616a",
              accent1: "#987854",
              accent2: "#cca977",
              accent3: "#e8cda3",
              highlight1: "#9ba7ae",
              highlight2: "#d0d6d7",
              highlight3: "#f3efdf",
            },
            sizes: { controlWidth: "115px" },
            fontSizes: { root: "12px" },
          }}
        />
      </div>
      <footer>
        <span className="wave-icon" aria-hidden="true">
          ∿
        </span>
        轻划江面，泛起涟漪
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
