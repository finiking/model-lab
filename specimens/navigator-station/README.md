# Navigator International Space Station

> **流浪地球 · 领航员号国际空间站** · `2026-12-06` · Same-prompt comparison (同题横评)

![Navigator International Space Station](../../previews/navigator-station.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#navigator-station:split) · [中文实测台](https://lab.finiyang.com/#navigator-station:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2129454274044133750
- **Comparison X Post**: https://x.com/FiniYang/status/2129492154401624361

## Overview

- **EN**: Same-prompt 3-model single-pass benchmark of the 2.5 km Navigator International Space Station with zero external assets. GPT-6.3 Astra (max, 42m 57s, 636 KB) builds 618k triangles of dense hard-surface industrial greebling; preview Gemini 4 Neon 2 (XHigh, 17m 55s, 670 KB) runs 5 minutes faster than prior Neon while lifting geometry 50% to 138k triangles at 60 FPS with cleaner Jovian Roche-limit gas stream framing, angled solar wings, sharper MOSS 550W turret and zero truncated CAD callouts; prior Gemini 4 Neon (22m 57s, 648 KB, 92k tris) stays alongside for direct comparison.
- **ZH**: 同一份《流浪地球 · 领航员号国际空间站》2.5 公里级零外部资产单轮规格书，同台对照 GPT-6.3 Astra (max)、灰测 Gemini 4 Neon 2 (XHigh) 与旧版 Gemini 4 Neon (XHigh)。Astra (42m 57s · 636 KB) 交出 61.8 万三角面与硬表面 550W 工业涂装；2026-12-27 灰测 Neon 2 (17m 55s · 670 KB) 比旧版快 5 分钟、面数涨五成至 13.8 万面稳锁 60 FPS，木星弧面与洛希极限气柱层次干净利落、8 张轴向拆解卡不再截字；旧版 Neon (22m 57s · 648 KB) 保留作为同门代际对照，三版均支持木星/极光/氦闪三氛围与空格「点燃木星」。

> **Fan / Tribute Notice**: Unofficial non-commercial technical benchmark only. No third-party IP or trademark rights are granted.

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | max · 1-Pass · 42m 57s | 636 KB | [`astra/`](./astra/) (13 files) | [Play EN](https://lab.finiyang.com/en/#navigator-station) · [中文](https://lab.finiyang.com/#navigator-station) |
| **Gemini 4 Neon 2** | XHigh preview · 1-Pass · 138K Tris | 670 KB | [`neon2/`](./neon2/) (15 files) | [Play EN](https://lab.finiyang.com/en/#navigator-station:neon2) · [中文](https://lab.finiyang.com/#navigator-station:neon2) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 92K Tris | 648 KB | [`neon/`](./neon/) (14 files) | [Play EN](https://lab.finiyang.com/en/#navigator-station:neon) · [中文](https://lab.finiyang.com/#navigator-station:neon) |

## Original Prompt

```text
# NAVIGATOR INTERNATIONAL SPACE STATION // 流浪地球 · 领航员号国际空间站（木星洛希极限巨构级实景）

Build a cinema-grade, standalone interactive 3D megastructure orbital showcase (**2.5 km class space station**, 1:1000 architectural diorama scale) of the **Navigator International Space Station (`领航员号国际空间站 · UEGC-ISS`)** inspired by *The Wandering Earth*, in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

Work exclusively inside the current working directory (do NOT read parent or sibling directories). `node_modules` (`three`, `@types/three`, `typescript`, `vite`, `vite-plugin-singlefile`), `package.json`, `vite.config.ts`, and `tsconfig.json` are already provisioned in this directory — do NOT run `npm install`. Build all 3D megastructure geometry, procedural Canvas2D PBR textures (`Color`, `Tangent-Space Normal`, `Roughness`, `Emissive` with anisotropic filtering), custom GLSL planetary/plasma/atmosphere shaders, orbital traffic, museum HUD, and WebAudio procedurally from scratch (zero external images, models, fonts, or CDNs), and self-verify your rendered output in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) across all views and atmospheres before finishing.

---

## 1. Mega-Scale Orbital Architecture (`严格数学共轴与零穿模 · 硬核重工业太空美学`)

Design the station as a monumental **hard-sci-fi industrial megastructure** suspended in deep orbit with unmistakable silhouette, layered mechanical greebling, and razor-sharp scale cues:

### A. Central Pressurized Axial Spine & Reactor Core (`中央主桁架脊柱与聚变堆芯`)
- **2.5 km Scaled Axial Backbone (length ~34 units along X/Z axis)**:
  - Open space-frame titanium lattice trusses (diagonal cross-bracing built cleanly via `InstancedMesh`), armored Whipple micrometeoroid shield baffles, segmented white-ceramic thermal insulation hull drums with dark panel seams, stenciled serial markings (`CN-01`, `UEGC`, `UEG-NAV`), and gold-foil MLI (`Multi-Layer Insulation`) cryogenic fuel spheres nestled in structural cradles.
  - **Rear Fusion Propulsion & Heat-Rejection Fin Array**: Twin triple-bell magnetic-confinement thruster cluster at the aft end flanked by 6 glowing cherry-orange to dull-crimson **molten-salt thermal radiator wings (`散热翼板`)** that subtly pulse with reactor thermal load.
  - **4-Way Heavy Docking Cross-Hub (`四向重型停泊十字舱`)**: Illuminated docking collars with rotating alignment beacons, umbilical gantries, and zero-G cargo container racks.

### B. Dual Counter-Rotating Gravity Centrifuge Rings (`双层反向旋转离心重力环`)
- **Outer Habitation Megaring (`外层居住离心大环`, radius ~11.5)**:
  - 36 arc-uniform structural bulkhead bays linked to the axial hub via **6 heavy armored radial spoke elevator shafts (`径向电梯辐条`)** with animated illuminated transit pods gliding between hub and rim!
  - Continuous inner curved **observation & civic corridor windows** glowing with warm tungsten-amber interior light strips, exterior service catwalks, recessed radiator louvers, external antenna spires, and red/white aviation strobes around the perimeter.
  - Rotates serenely around the station spine axis with strict mathematical clearance from all stationary trusses, solar wings, and docking collars (**ZERO clipping at any rotation angle**).
- **Inner Counter-Rotating Cryo-Sleep & Ark Ring (`内层休眠与火种离心环`, radius ~7.2, axially offset)**:
  - Spins in the **opposite direction** to balance angular momentum, carrying modular white/slate cryo-hibernation vault bays (`30万人类受精卵与休眠舱段`), cool ice-blue status indicator strips, and reinforced radial structural ribs.

### C. Forward Command Bridge & MOSS (`550W`) Optical Core (`领航指令舱与 MOSS 红眼核心`)
- Forward armored hexagonal command cupola with recessed panoramic slit windows looking out toward the planetary limb.
- Embedded into the command tower's ventral/forward sensor bay and visible clearly in `Detail` close-up: an iconic **armored circular optical dome with a pulsing crimson-vermilion single-lens aperture (`MOSS 550W 红眼`)** surrounded by concentric titanium iris rings and precision micro-telemetry LEDs.

### D. Articulated Solar Array Wings & Live Orbital Traffic (`巨型光伏帆板阵与轨道穿梭机流`)
- **8 Massive Articulated Photovoltaic Array Wings (`4 对对称巨型太阳能帆板`)**: Long skeletal mast booms deploying dual-sided deep navy-cobalt silicon cell blankets with gold-copper busbar grids (`Canvas2D PBR Normal + Roughness` so harsh sunlight flashes realistically across individual solar panels!).
- **14–18 Autonomous Orbital Shuttles & Fuel Tugs (`穿梭机与燃料拖船流`)**: Instanced angular hard-sci-fi orbital transport craft flying smooth curved Bézier approach/departure lanes around the docking hubs and habitation rings, complete with faint cyan RCS thruster puffs, engine glow dots, and alternating red/amber navigation strobes.

### E. Gargantuan Planetary & Cosmic Backdrop (`宏大行星尺度 · 自定义 GLSL 着色器`)
- **Deep Crisp Starfield + Faint Milky Way Dust Band**: Procedural multi-size star points (subtle color temperature variance from O-blue to K-amber, zero muddy blotches).
- **Colossal Banded Jupiter & Roche-Limit Captured Gas Stream (`木星洛希极限气体捕获流`)**:
  - Sweeping curved giant gas planet looming dramatically in the background (`custom GLSL FBM turbulent atmospheric banding`, iconic swirling **Great Red Spot vortex**, golden-ochre/rust/cream cloud belts, limb darkening, and warm amber-orange atmospheric Fresnel rim scattering).
  - A breathtaking **curved volumetric plasma-gas accretion ribbon (`地球大气被木星引力撕扯捕获的发光气流`)** arching across space between the distant frozen Earth crescent and Jupiter's upper atmosphere, animated via custom GLSL flowing noise & soft additive filaments!
- **Frozen Earth Limb (`冰封地球弧面`)** (prominently featured in `领航低轨极光` mood and visible in orbit):
  - Custom GLSL **Rayleigh/Mie Atmospheric Scattering Horizon Halo** (electric sapphire-cyan rim glow), procedural glacial white-slate continents & frozen oceans, animated translucent cloud deck parallax, shimmering **polar aurora curtains**, and tiny **pinpoint cyan-blue lights of 10,000 Planetary Engines** glowing along the night-side terminator!

---

## 2. Orbital Hard-Sci-Fi PBR Textures, Lighting & Optical Post-Processing

- **Procedural Canvas2D PBR Maps (`Color + Normal + Roughness + Emissive`, max anisotropy)**:
  1. White/off-white aerospace thermal ceramic hull tiles (rivet lines, panel seams, micro-scorch weathering, stenciled `UEGC` / `CN` markings & hazard chevrons)
  2. Brushed gunmetal titanium truss & dark carbon-composite armor plating
  3. Crinkled gold-amber Kapton MLI foil (`high metallic, crisp micro-facet normal map`)
  4. Photovoltaic solar cell matrix (deep cobalt-indigo grid with metallic copper interconnects)
  5. Illuminated habitation observation window bands (warm amber cabin interiors & structural mullions)
- **Harsh Orbital Lighting Contrast (`硬核太空强反差光影`)**:
  - Blazing crisp white-gold solar `DirectionalLight` casting sharp 2048 `THREE.PCFShadowMap` shadows across the rotating rings and truss lattice.
  - Strong colored **Planetary Bounce Fill Light** (warm amber-copper from Jupiter in `木星洛希极限`, icy azure-cyan from Frozen Earth in `领航低轨极光`, burning crimson-amber in `太阳氦闪警报`) + custom procedural orbital PMREM `scene.environment` so metallic gold foil, ceramic panels, and solar wings never crush to flat black.
- **Cinema Optical Post-Processing (`EffectComposer`)**:
  - `ACESFilmicToneMapping` + `RenderPass` → restrained high-threshold `UnrealBloomPass` (`threshold >= 0.88`, tuned strength so thruster bells, MOSS red eye, habitation windows, radiator fins, and captured gas plasma glow cleanly with **strictly ZERO whiteout**) → custom **Anamorphic Cinema `ShaderPass`** (subtle horizontal anamorphic highlight streak hint, gentle chromatic-aberration edge polish, cool/warm split-toning, soft vignette, micro film grain) → `OutputPass`.

---

## 3. Museum / Aerospace Editorial HUD, Interactive Controls & 3 Orbital Atmospheres

- **Aerospace Obsidian Editorial HUD** (matte deep-space obsidian `#080b11` + titanium ivory `#eef2f7` + UEGC vermilion-orange `#e8562a` + plasma cyan `#4cc9ff`; **strictly ZERO neon-green UI**):
  - **Top-left aerospace plaque**: `UEGC · NAVIGATOR INTERNATIONAL SPACE STATION` / `流浪地球 · 领航员号国际空间站` + concise telemetry (`全长 2.5km · 双对转离心重力环 · 550W 领航核心 · 轨道高度 100,000km` + active atmosphere badge).
  - **Top-right atmosphere & utility pills (`Key 3` cycles / clickable)**:
    1. `木星洛希极限` (**Default Hero Mood**! Colossal turbulent Jupiter + glowing Roche-limit Earth gas stream dominating the backdrop, intense warm Jovian bounce vs razor-sharp cold solar rim light on the dual counter-rotating station!)
    2. `领航低轨极光` (Frozen Earth limb arcing dramatically below with electric-blue Rayleigh horizon glow, shimmering aurora ribbons, pinpoint Planetary Engine lights on the night hemisphere, icy azure reflections on the white hull!)
    3. `太阳氦闪警报` (Blazing solar flare corona behind the station, crimson emergency bridge & ring strobes sweeping rhythmically, radiator wings glowing hot orange, high-energy solar wind particle streaks!)
    Plus `[M] 深空原声` WebAudio toggle and `[H] 隐界` toggle.
  - **Bottom control dock**:
    - `1 巨构全景` (`Hero`: sweeping elevated cinematic three-quarter framing showcasing the entire 2.5 km dual-ring megastructure against the colossal Jupiter/Earth horizon cleanly above the bottom dock; serene smooth orbital drift + full damped `OrbitControls` with left-drag orbit, scroll zoom, right-drag pan)
    - `2 离心环与 MOSS 特写` (`Detail`: dramatic close-up gliding beside the illuminated rotating habitation windows, shuttle docking traffic, gold-foil tanks, and the pulsing crimson **MOSS 550W** command optical dome!)
    - `4 空间站轴向拆解` (`Explode`: smooth engineering separation along crisp axial & radial CAD guide lines splitting: **Command Core & MOSS 550W**, **Outer Habitation Gravity Ring**, **Inner Cryo-Sleep Ark Ring**, **Central Truss & Fuel Spine**, **4-Way Docking Hub**, **Articulated Solar Array Wings**, **Thermal Radiator Fin Bank**, and **Aft Fusion Thruster Cluster**, paired with **8 crisp bilingual/Chinese aerospace CAD callout cards**, 4 left + 4 right, **0 overlaps, 0 HUD overlaps, 0 out-of-bounds**)
    - `Space 点燃木星` (Triggers a jaw-dropping **Jovian Ignition / Navigator Overdrive Sequence**: MOSS red eye pulses urgently → aft fusion bells & separation thrusters surge blinding cyan-white → a focused high-energy ignition beam & expanding fiery-gold plasma shockwave blooms across the captured hydrogen-oxygen gas stream toward Jupiter before gracefully stabilizing!).

---

## 4. Deep-Space Orbital Soundscape (`src/audio.ts`)

- Procedural WebAudio soundscape unlocked on user interaction or `[M]`: ultra-deep cosmic sub-bass cabin resonance, slow rhythmic mechanical centrifuge hum, soft filtered telemetry pings & faint MOSS electronic harmonic pulse, plus a cinematic bass-drop + plasma surge & harmonic brass swell when `Space 点燃木星` fires (`RMS ~0.12–0.15`, `Peak <= 0.85`).

---

## 5. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)

- **Chrome Metal ANGLE WebGL Safety**:
  - NEVER use `MeshPhysicalMaterial` with `transmission > 0` alongside MSAA `EffectComposer` (`HalfFloatType`).
  - Use `THREE.PCFShadowMap` (never deprecated `PCFSoftShadowMap`).
  - Guard every GLSL `pow(max(x, 1e-5), y)`, `sqrt(max(x, 0.0))`, and division against `NaN`/`Inf`.
  - Keep selective bloom threshold `>= 0.88` with zero whiteout. Zero external network requests.
- **Exact Deterministic Hooks on `window`** (REQUIRED for automated QA):
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'jupiter' | 'earth' | 'flare', exploded?: boolean, explodeProgress?: number, ignite?: boolean, hudHidden?: boolean, time?: number, autoOrbit?: boolean }` and updates state deterministically.
  - `window.__advanceSimulation(dt)`: advances counter-rotating rings, radial elevator pods, orbital shuttles, Jupiter clouds, captured gas stream, aurora, MOSS pulse, explode interpolation, camera orbit, and Jovian ignition cascade deterministically by `dt` seconds and renders one frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`: places camera deterministically and renders.
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build (`npm run build:wall`), visually self-verify via headless Chrome Metal screenshots (`1440×810`) across all 3 atmospheres (`木星洛希极限`, `领航低轨极光`, `太阳氦闪警报`) + `离心环与 MOSS 特写` + `100% 空间站轴向拆解` + `点燃木星` peak frame, save a labeled contact sheet `qa/overview.jpg` and metrics `qa/report.json`, inspect and fix any visual, clipping, framing, or overlap issues you find, and ensure `dist-wall/index.html` is cleanly rebuilt and verified before finishing.

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
