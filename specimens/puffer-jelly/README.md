# Puffer Jelly

> **Puffer Jelly. · 果冻小河豚气球** · `2026-12-06` · Same-prompt comparison (同题横评)

![Puffer Jelly](../../previews/puffer-jelly.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#puffer-jelly:split) · [中文实测台](https://lab.finiyang.com/#puffer-jelly:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2129611977307643910

## Overview

- **EN**: A warm-cream studio soft-body material study built in one pass across GPT-6.3 Astra (max), preview Gemini 4 Neon 2 (XHigh) and prior Gemini 4 Neon (XHigh) from the exact same zero-asset brief. Astra (44m 10s, 594 KB) nails liquid-glass eyes and 191 translucent spines; preview Neon 2 finishes in just 16m 17s (622 KB, 110k tris, 144 spines) with a huge optical leap over prior Neon—luminous caramel-amber jelly translucency, softbox speculars, tabletop caustic glow and ^ ^ clam-crunch expressions; prior Neon (24m 15s, 594 KB, 134 spines) stays alongside for comparison.
- **ZH**: 暖奶白影棚风格「MATERIAL STUDIES」原创萌物实测：同一份《果冻小河豚气球》单轮规格书同台实测 GPT-6.3 Astra (max)、灰测 Gemini 4 Neon 2 (XHigh) 与旧版 Gemini 4 Neon (XHigh)。Astra (44m 10s · 594 KB) 的金边水润大眼、191 根水晶软刺与杂志排版直逼日系扭蛋实拍；2026-12-27 灰测 Neon 2 仅用 16m 17s（622 KB · 109.6K 面 · 144 根软刺）实现质变跃升，焦糖琥珀/樱花/冰蓝果冻通透感、柔光箱高光、桌面焦散光斑与吃贝壳 ^ ^ 开心眼全面拉满；旧版 Neon (24m 15s · 594 KB · 134 根刺) 保留作同门对比。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | max · 1-Pass · 44m 10s | 594 KB | [`astra/`](./astra/) (12 files) | [Play EN](https://lab.finiyang.com/en/#puffer-jelly) · [中文](https://lab.finiyang.com/#puffer-jelly) |
| **Gemini 4 Neon 2** | XHigh preview · 1-Pass · 144 Spines | 622 KB | [`neon2/`](./neon2/) (16 files) | [Play EN](https://lab.finiyang.com/en/#puffer-jelly:neon2) · [中文](https://lab.finiyang.com/#puffer-jelly:neon2) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 24m 15s | 594 KB | [`neon/`](./neon/) (14 files) | [Play EN](https://lab.finiyang.com/en/#puffer-jelly:neon) · [中文](https://lab.finiyang.com/#puffer-jelly:neon) |

## Original Prompt

```text
# MATERIAL STUDIES / NO. 008 // Puffer Jelly. · 果冻小河豚气球

Build a hilariously adorable, hyper-tactile interactive 3D inflatable soft-body material study — **`Puffer Jelly.` (`果冻小河豚气球 · 充气膨胀与水晶软刺实测`)** — in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

Work exclusively inside the current working directory (do NOT read parent or sibling directories). `node_modules` (`three`, `@types/three`, `typescript`, `vite`, `vite-plugin-singlefile`), `package.json`, `vite.config.ts`, and `tsconfig.json` are already provisioned in this directory — do NOT run `npm install`. Build all 3D biological pufferfish anatomy, live inflatable volume & elastic soft-spine physics, custom GLSL translucent stretching-gelatin & pearlescent belly shaders, procedural studio PMREM softbox lighting, tactile ASMR WebAudio, and editorial UI completely from scratch, and self-verify in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) before finishing.

---

## 1. Warm-Cream Photography Cyclorama Studio Aesthetic (`极简微距影棚 · 严禁暗黑背景与绿色 UI`)

- **Seamless Warm-Cream Studio Cyclorama**: Soft warm cream backdrop (`#f4f1ea` grading cleanly into `#eae4d8`) with a smooth tabletop, dynamic studio contact shadow that expands and softens as the puffer inflates or bounces airborne, plus a delicate refractive **translucent jelly caustic glow** directly underneath!
- **Procedural Studio Softbox IBL (`PMREMGenerator`)**: High-contrast photography studio HDR-like equirectangular canvas (two overhead softboxes, warm bounce card, crisp studio rim flags) so the wet jelly puffer skin shifts visibly from supple glossy dimples (calm) to taut balloon-stretched crystalline sheen (puffed up!).

---

## 2. Hero Specimen: Cute Inflatable Jelly Pufferfish (`3 秒爆笑的高反差充气软体物理`)

### A. Expressive Two-State Transforming Anatomy (`呆萌常态 ↔ 2.5 倍气鼓鼓水晶刺球`)
Sculpt an irresistibly cute ~6 cm studio **Dwarf Pufferfish (`迷你小河豚`)** with smooth, high-density deformable mesh geometry:
- **Calm Adorable State (`Inflation = 0%`)**:
  - Plump teardrop-oval translucent jelly fish body resting softly on its creamy pearlescent belly, with cute spotted dorsal markings glowing gently under a glossy clearcoat layer!
  - **Expressive Giant Glossy Eyes**: Big liquid-dark eyes with crisp dual studio catchlights, subtle golden-pearl iris rings, and adorable puckered little `"o"` pout lips!
  - **Translucent Fluttering Pectoral, Dorsal & Tail Fins (`高频扇动透明薄纱鳍`)**: Delicate veined gossamer fins that flutter rhythmically like tiny hummingbirds!
  - **Recessed Soft Gelatin Spines**: Tiny translucent dimple-spines tucked nearly flush against the calm body.
- **Puffed Crystal-Balloon State (`Inflation = 100%`, ~2.2×–2.5× Volume Expansion!)**:
  - When poked, startled, or squeezed, the puffer **gulps and inflates dynamically into a giant taut round crystal jelly sphere**!
  - **120+ Translucent Soft Spines (`百余根半透明水晶软刺`)** dynamically erect outward smoothly proportional to local surface stretch, each spine catching glowing subsurface rim light!
  - **Taut Skin Optical Shift**: As inflation rises, the jelly skin visually stretches thinner & more luminous (stronger translucent pearlescent subsurface glow + tighter specular highlights + visible internal air-sac shimmer)!
  - **Hilarious Indignant Expression**: Eyes widen indignantly (`O _ O`) with tiny angry-cute brow tilt, cheeks puff dramatically, and tiny translucent fins flap frantically!
  - **Comedic Deflation (`"Pffft!"` Bubble Burst)**: After holding full puff (or pressing `Deflate`), it exhales a playful stream of **shimmering micro-bubbles** from its tiny `"o"` mouth while wobbling back down to its calm chubby size!

### B. Real-Time Inflatable Soft-Body & Bounce Physics (`>= 60 Hz` sub-stepped, strictly NaN-safe)
- **Click/Poke**: Each poke bumps inflation up (`+35%`) with a juicy spring overshoot wobble — 3 pokes push it to maximum taut balloon tension!
- **Grab, Lift & Toss**: Pick up the puffer (calm OR fully inflated!) and flick/drop it on the studio table — when inflated it bounces like an ultra-juicy rubber jelly ball with dramatic squash-and-stretch on every impact!
- **Drag Studio Background**: Smooth `OrbitControls` camera orbit and zoom.

### C. Stretching-Gelatin Optical Shader (Chrome Metal SAFE!)
- **NEVER use `MeshPhysicalMaterial` with `transmission > 0` alongside MSAA `EffectComposer`**.
- Craft a custom GLSL / layered translucent-jelly shader featuring:
  - Dynamic **inflation-coupled translucency & subsurface scattering** (calmer = richer milky-jewel saturation; inflated = stretched luminous crystal balloon with pearlescent sheen),
  - Crisp wet studio softbox Fresnel reflections + delicate organic spotted chromatophore skin pattern,
  - **`Show mesh` Wireframe Toggle**: Clearly shows the live expanding spherical topology + soft-body impact squash deformation!

---

## 3. Editorial Magazine Specimen Control Panel (Warm Ivory Paper UI · Strictly ZERO Neon Green)

- **Top-left masthead**: `MATERIAL STUDIES / NO. 008` + high-contrast editorial serif **`Puffer Jelly.`** + subtle Chinese caption `果冻小河豚气球 · 充气膨胀与水晶软刺实测`.
- **Top-right light-paper specimen card** (`rgba(255,253,249,0.9)`, `1px solid #dfd9cd`, ink `#1a1816`, active accent matching colourway):
  - **COLOURWAY (4 jewel editions)**:
    1. `Amber Spot` (warm golden-honey translucent back with caramel spots + creamy pearlescent belly — **Default Hero**)
    2. `Sakura Pearl` (translucent sakura-pink crystal skin + rose-petal spots + opal white belly)
    3. `Lagoon Jelly` (clear glacial cyan-aqua glass skin + cobalt spots + shimmering turquoise fins)
    4. `Milk Matcha` (soft translucent cream-ivory body + delicate charcoal-olive dots + warm blush cheeks)
  - **MATERIAL Sliders**:
    - `Inflation` (`0% – 100%`, smoothly inflates/deflates the puffer live — also updated automatically by pokes!)
    - `Bounce elasticity` (`20% – 100%`, controls jelly squash & rubber-ball rebound liveliness)
  - **INTERACTIONS (2×2 tactile buttons)**:
    - `Poke & Puff` (`Key 1`: sharp poke that inflates the puffer with grumpy-cute wide eyes and popping crystal spines!)
    - `Deflate Fizz` (`Key 2`: `"pffft!"` deflation releasing a joyous cascade of floating iridescent micro-bubbles!)
    - `Toss & Bounce` (`Key 3`: inflates & tosses the puffer high so it bounces across the warm studio tabletop with dramatic jelly squash!)
    - `Feed Clam` (`Key 4` / `Space`: drops a tiny glossy pastel seashell — puffer swims/hops over, crunches happily with `^ ^` eyes and rapid happy fin-flutter!)
  - **PLAYBACK**: `½ speed`, `Show mesh`, `Sound` (`M`), `Pause`, `Reset`.
- **Bottom-left subtle instructions & live telemetry** (`Poke to inflate · Grab & toss to bounce · Drag studio to orbit` + live `FPS`, `Inflation %`, `Spines Erect`) + bottom-center scale rule (`5 cm`).

---

## 4. Inflatable Balloon & Bubble-Fizz ASMR Soundscape (`src/audio.ts`)

- Procedural WebAudio unlocked on click or `Sound` toggle: stretchy rubber-jelly `"bloop-fwump"` pitch-rising gulp on inflation, playful airy bubble-fizz cascade on deflation, elastic boing thuds coupled to bounce impact speed (`RMS ~0.08–0.14`, `Peak <= 0.80`).

---

## 5. Chrome Metal Safety & Deterministic QA Hooks (REQUIRED)

- Use `THREE.PCFShadowMap`, safe GLSL math, zero external requests, zero console errors/warnings.
- Expose on `window`:
  - `window.__setStudyState(opts)`: `{ colourway?: 'amber'|'sakura'|'lagoon'|'milk', inflation?: number, elasticity?: number, halfSpeed?: boolean, showMesh?: boolean, paused?: boolean, time?: number }`
  - `window.__triggerInteraction(action)`: `'poke' | 'deflate' | 'bounce' | 'feed'`
  - `window.__advanceSimulation(dt)`: deterministically steps inflation, spine erection, bounce squash, bubbles, fin flutter, and renders 1 frame.
  - `window.__getStudyMetrics()`: `{ fps, triangles, drawCalls, colourway, inflationPct, elasticity, squashPct, showMesh }`.

Build (`npm run build:wall`), self-verify in headless Chrome Metal (`1440×810`) across calm state (`0%` inflation) + full puffed crystal-spike ball (`100%` inflation) + all 4 colourways + mid-bounce squash impact + `Deflate Fizz` bubbles + `Show mesh` wireframe mode, save labeled contact sheet `qa/overview.jpg` + `qa/report.json`, inspect and polish any visual/physics issues, and ensure `dist-wall/index.html` is cleanly rebuilt before finishing.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
