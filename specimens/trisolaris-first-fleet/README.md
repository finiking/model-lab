# Trisolaran First Fleet · Interstellar Dust Wakes

> **三体 · 第一舰队穿越星际尘埃云** · `2026-12-10` · Same-prompt comparison (同题横评)

![Trisolaran First Fleet · Interstellar Dust Wakes](../../previews/trisolaris-first-fleet.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#trisolaris-first-fleet:split) · [中文实测台](https://lab.finiyang.com/#trisolaris-first-fleet:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2130884047325053314

## Overview

- **EN**: The same zero-asset Trisolaran First Fleet brief handed to GPT-6.3 Astra (max) and Gemini 4 Neon (XHigh) in a single pass—no explosions, pure cosmic scale. Astra packs 1,003 warships and 729K triangles into a 551 KB single file (77–116 draw calls, 60 FPS) with dense volumetric interstellar dust clouds, twin-ring obsidian flagships, mirror-bright droplets, and translucent antimatter bow-shock braking domes. Neon (25m 40s, 608 KB, 1,047 ships, 1.18M triangles, 75–94 draw calls) delivers a razor-sharp spearhead formation with icy blue wakes aiming straight at Sol and synchronized violet-white forward braking plumes.
- **ZH**: 同一份《三体 · 第一舰队穿越星际尘埃云》零外部资产规格书，一轮直出同台实测 GPT-6.3 Astra (max) 与 Gemini 4 Neon (XHigh)，零爆炸零拆件纯拼星际尺度与深空氛围。Astra 在 551 KB 离线单文件里塞入 1,003 艘战舰与 72.9 万面（77–116 Draw Calls），翻涌的暗金体积星际尘埃云、千道平行发光尘埃尾迹、双磁环黑曜旗舰、4 颗液态水银水滴与反物质减速弓形激波罩质感堪比硬科幻 IMAX；Neon 用 25m 40s（608 KB、1,047 艘战舰、118.2 万面、75–94 DC）走出高能突击阵型，千道冰蓝尾迹直指太阳光点、反物质减速段全舰队舰首齐喷紫白光焰，两版均支持 4 机位、三航行阶段与空格 4× 巡航加速。

> **Fan / Tribute Notice**: Unofficial non-commercial technical benchmark only. No third-party IP or trademark rights are granted.

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | max · 1-Pass · 729K Tris | 551 KB | [`astra/`](./astra/) (10 files) | [Play EN](https://lab.finiyang.com/en/#trisolaris-first-fleet) · [中文](https://lab.finiyang.com/#trisolaris-first-fleet) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 25m 40s | 608 KB | [`neon/`](./neon/) (15 files) | [Play EN](https://lab.finiyang.com/en/#trisolaris-first-fleet:neon) · [中文](https://lab.finiyang.com/#trisolaris-first-fleet:neon) |

## Original Prompt

```text
# TRISOLARAN FIRST FLEET // 三体 · 第一舰队穿越星际尘埃云（纯粹高还原宇宙实景）

Build a cinema-grade, standalone interactive 3D megascale space showcase faithfully restoring the **Trisolaran First Fleet (`三体第一舰队 · 千艘恒星级战舰穿越星际尘埃云`)** from Liu Cixin's *The Three-Body Problem / The Dark Forest*, in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

**STRICT CREATIVE DIRECTIVE (DO NOT VIOLATE)**:
- **NO explosions, NO battle, NO debris, NO damage** — pure, silent, terrifyingly austere interstellar voyage.
- **NO Explode / Disassembly mode and NO floating CAD callout boxes** — keep the viewport pure, uninterrupted, and maximally faithful to hard-sci-fi cosmic cinema.
- Initialize or reuse Vite + Three.js + TypeScript + `vite-plugin-singlefile` in the current directory. Build all 3D geometry, procedural Canvas2D PBR textures (`Color`, `Tangent-Space Normal`, `Roughness`, `Emissive` with max anisotropy), custom GLSL interstellar dust nebula / wake / antimatter-drive shaders, subtle museum HUD, and WebAudio procedurally from scratch (zero external images, models, fonts, or CDNs), and self-verify in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) before finishing.

---

## 1. Faithful Trisolaran Fleet Architecture & Monumental Cosmic Scale (`冷峻异星几何美学 · 严禁地球化杂乱拼凑`)

Avoid cluttered human-style scaffolding, blinking red/green aviation strobes, or fiery orange chemical rockets. Trisolaran engineering is **ancient, clinical, razor-sharp, monolithic, and impossibly smooth**:

### A. 1,000+ Ship Deep-Space Fleet Formation (`千艘三体恒星级战舰远征阵列`, GPU `InstancedMesh`)
- Arrange **1,000+ Trisolaran warships** in a breathtaking, mathematically disciplined 3D deep-space wedge / multi-layered cosmic echelon stretching kilometers into deep perspective, cruising silently toward a tiny distant pale-gold star (**Sol / 太阳系方向**).
- **3 Distinct Canonical Ship Classes** (all sharing a cohesive austere obsidian-titanium alien design language):
  1. **Hero Flagship Leviathans (`3 艘旗舰级主舰`, foreground & core high-detail multi-mesh assemblies)**:
     - Multi-kilometer elongated dark obsidian-graphite & liquid-titanium faceted monolith hull (sleek tapered obelisk/needle-blade silhouette with razor-crisp geometric bevels, deeply recessed geometric intake canyons, and **magnetically suspended floating concentric containment rings** slowly counter-rotating around the mid-hull with zero physical struts!).
     - Micro-etched surface panel tessellation (`Canvas2D PBR Normal + Roughness`, subtle specular sheen variance, zero human decals/text) and delicate razor-thin **pale ice-blue / silver-violet Cherenkov energy seams** nestled deep inside hull recesses.
  2. **Mainline Heavy Cruisers (`~300 艘主力恒星级战舰`, GPU `InstancedMesh`)**:
     - Sleek angular dark-metallic blade-monoliths with recessed dorsal spine channels and crisp pale-blue-white antimatter drive cores.
  3. **Escort & Transport Frigates (`~700 艘护卫与生态舰`, GPU `InstancedMesh`)**:
     - Elongated minimalist geometric needles & twin-fin dark hulls filling the vast depth of the 3D fleet formation so the camera feels genuinely dwarfed by a civilization on the march.
- **Advance Vanguard Probes (`前锋强互作用力探测器 · 水滴编队`)**:
  - Far ahead at the very tip of the fleet formation: **3–4 tiny, mathematically flawless mirror-chrome teardrop Probes (`水滴`)** crafted with ultra-smooth `LatheGeometry` and near-zero roughness (`metalness: 1.0, roughness: 0.015`) reflecting the surrounding nebula and starlight with icy silence, trailed by razor-fine pale halo rings.

### B. Iconic "Interstellar Dust Cloud Passage" (`穿越星际尘埃云 · 划破尘埃尾迹名场面`)
- This is the signature canonical visual centerpiece of the Trisolaran Fleet:
  - Build a vast, atmospheric **3D Volumetric Interstellar Dust Cloud (`星际尘埃云带`)** using multi-layered custom **GLSL volumetric FBM nebula planes / depth-faded particle clouds** drifting slowly across the fleet's path in cold dusty silver-blue, slate-violet, and faint warm backlit amber-dust edges.
  - **1,000 Luminous Ionized Bow-Shocks & Trailing Dust Wakes (`尘埃尾迹与激波尾流`)**:
    - Every flagship and leading echelon ship visibly parts the dust cloud: a delicate translucent **custom GLSL parabolic bow-shock halo (`弓形激波辉光`)** wraps each prow, followed by long, razor-straight **swept dust-tunnel wake ribbons (`笔直的星际尘埃航迹`)** stretching far behind the fleet — faithfully reproducing humanity's iconic telescope sighting of the fleet carving a thousand parallel scars through interstellar dust!
  - **Antimatter Propulsion Plumes (`反物质推进尾焰`)**:
    - Crisp, clinical, collimated **ice-white to pale sapphire-violet Cherenkov exhaust needles** (custom GLSL smooth radial & axial falloff — strictly clean cold cosmic light, zero smoky fire).

### C. Cosmic Backdrop (`深空星海 · 太阳微光与半人马座三合星`)
- Ultra-crisp multi-magnitude procedural starfield (true point-like pinpoint stars with subtle realistic Planck spectral tints, zero blurry blobs) + subtle Milky Way dust lane.
- Distant ahead along the fleet's heading vector: a solitary, razor-sharp distant **pale-gold star (`Sol · 4.2 光年外的太阳`)**.
- Far behind in the opposite deep-space quadrant: the faint clustered triad glow of **Alpha Centauri (`三体星系残影`)**.

---

## 2. Cold Hard-Sci-Fi PBR Lighting & Cinema Post-Processing

- **Procedural Canvas2D PBR Textures (`Color + Normal + Roughness + Emissive`, max anisotropy)**:
  1. Dark obsidian-titanium alien hull armor (precise geometric micro-tessellation, subtle brushed metallic anisotropy, dark matte-vs-satin panel contrast — zero rust, zero rivets, zero human markings)
  2. Recessed energy-conduit glow texture (hairline cold Cherenkov ice-blue & silver filaments)
  3. High-resolution procedural cosmic PMREM `scene.environment` so every razor-sharp monolithic bevel and mirror Droplet reflects deep starlight and silver-blue dust cloud luminance cleanly.
- **High-Contrast Space Cinematography**:
  - Crisp distant starlight key `DirectionalLight` (`2048 THREE.PCFShadowMap`) skimming sharply across the monolithic obsidian facets + cool dusty nebula rim fill light so dark hulls always hold razor-clear silhouette separation against deep space (never muddy or lost in black!).
- **Cinema Optical Post-Processing (`EffectComposer`)**:
  - `ACESFilmicToneMapping` + `RenderPass` → subtle high-threshold `UnrealBloomPass` (`threshold >= 0.88`, gentle strength so antimatter drives, bow shocks, and distant stars gleam naturally with **strictly ZERO whiteout**) → custom **Anamorphic Deep-Space `ShaderPass`** (whisper-thin horizontal optical streak on brightest specular highlights, gentle cinematic vignette, ultra-fine photographic grain) → `OutputPass`.

---

## 3. Minimalist Cosmic Museum HUD, 4 Pure Camera Views & 3 Canonical Voyage States

- **Ultra-Restrained Obsidian Editorial HUD** (deep void glass `#06090f` + cold silver ivory `#e9eef5` + Cherenkov sapphire `#66b8ff` + faint distant-Sol gold `#d9b06c`; **strictly ZERO neon-green UI**):
  - **Top-left minimal plaque**: `TRISOLARAN FIRST FLEET // 4.2 LY` / `三体 · 第一舰队` + quiet telemetry (`战舰规模 1,000+ · 巡航速度 0.01c–0.1c · 穿越星际尘埃云`).
  - **Top-right voyage phase pills (`Key 3` cycles / clickable)**:
    1. `星际尘埃云` (**Default Hero State**: fleet plowing majestically through the luminous silver-indigo interstellar dust cloud, carving hundreds of parallel glowing wake trails & bow-shock halos!)
    2. `深空静默巡航` (Clear obsidian void beyond the cloud — razor-sharp starlight grazing 1,000 dark obsidian monoliths, faint antimatter drive needles gleaming against the Milky Way and distant Sol!)
    3. `反物质减速段` (Approach phase — ships ignite intense forward pale-violet/ice-white **antimatter braking halos & magnetic deceleration shields** flaring brightly against the interstellar medium!)
    Plus `[M] 深空原声` WebAudio toggle and `[H] 隐界` toggle (hides all HUD cleanly for full-screen immersion).
  - **Bottom minimal camera dock (NO Explode button, NO explosions)**:
    - `1 舰队远征全景` (`Hero`: grand sweeping three-quarter establishing shot framing the entire 1,000-ship wedge carving luminous parallel wakes through the interstellar dust cloud toward distant Sol; serene ultra-slow cinematic drift + full damped `OrbitControls`)
    - `2 旗舰近景巡航` (`Flagship`: monumental low-angle close-up gliding smoothly alongside the lead multi-kilometer obsidian Flagship Leviathan, showcasing its floating magnetic containment rings, geometric hull facets, and sweeping dust bow-shock!)
    - `3 前锋水滴视角` (`Vanguard`: breathtaking forward perspective looking past the mirror-chrome advance Droplet probes back into the colossal looming wall of 1,000 dark warships emerging out of the dust nebula!)
    - `4 尘埃尾迹俯瞰` (`Wake`: high-altitude telescopic observation angle showcasing the iconic dark-forest astronomical view — a thousand parallel luminous wakes sliced cleanly across the cosmic dust veil!)
    - `Space 巡航加速 / 慢镜` (Smoothly toggles between serene majestic `1×` voyage speed and dramatic `4×` high-velocity dust-cloud rush with heightened bow-shock shimmer & relativistic starlight parallax — ZERO explosions!).

---

## 4. Deep-Space Soundscape (`src/audio.ts`)

- Procedural WebAudio soundscape unlocked on user interaction or `[M]`: haunting, minimalist deep-space sub-bass & glass-harmonica / bowed-metal cosmic drone conveying cold alien majesty, with subtle crystalline high-frequency shimmer as the fleet slices through dust clouds (`RMS ~0.10–0.14`, `Peak <= 0.80`).

---

## 5. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)

- **Chrome Metal ANGLE WebGL Safety**:
  - NEVER use `MeshPhysicalMaterial` with `transmission > 0` alongside MSAA `EffectComposer` (`HalfFloatType`).
  - Use `THREE.PCFShadowMap`.
  - Guard all GLSL `pow(max(x, 1e-5), y)`, `sqrt(max(x, 0.0))`, and divisions against `NaN`/`Inf`.
  - Keep bloom threshold `>= 0.88`, zero whiteout, zero external network requests.
- **Deterministic Hooks on `window`**:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'flagship' | 'vanguard' | 'wake', weather?: 'dust' | 'void' | 'braking', speedBoost?: boolean, hudHidden?: boolean, time?: number, autoOrbit?: boolean }`.
  - `window.__advanceSimulation(dt)`: advances fleet motion, floating flagship rings, dust cloud flow, bow-shock shimmer, wake ribbons, and camera drift deterministically by `dt` seconds and renders one frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`.
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, shipCount }`.

Build (`npm run build:wall`), visually self-verify via headless Chrome Metal screenshots (`1440×810`) across all 4 camera views (`舰队远征全景`, `旗舰近景巡航`, `前锋水滴视角`, `尘埃尾迹俯瞰`) and all 3 voyage phases (`星际尘埃云`, `深空静默巡航`, `反物质减速段`), save `qa/overview.jpg` and `qa/report.json`, fix any visual, silhouette-contrast, or framing issues you find, and ensure `dist-wall/index.html` is cleanly rebuilt and verified before finishing.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
