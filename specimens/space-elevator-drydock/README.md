# Equatorial Space Elevator & Dyson Drydock

> **戴森环 · 赤道太空电梯与同步轨道船坞** · `2026-12-10` · Same-prompt comparison (同题横评)

![Equatorial Space Elevator & Dyson Drydock](../../previews/space-elevator-drydock.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#space-elevator-drydock:split) · [中文实测台](https://lab.finiyang.com/#space-elevator-drydock:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2130973288642031721

## Overview

- **EN**: The same zero-asset Equatorial Space Elevator & Dyson Drydock brief handed to GPT-6.3 Astra (max) and Gemini 4 Neon (XHigh) in a single pass. Astra packs 387K triangles into a 650 KB single file (411–493 draw calls, 60 FPS), rising from a curved ocean Earth anchor city through volumetric stratospheric clouds up a 36,000-km carbon tether to a geosynchronous drydock, 1.8-km generation ark, and 377 golden hexagonal Dyson collector mirrors with zero-overlap 8-card CAD separation. Neon (20m 30s, 636 KB, 93K triangles, 668 draw calls) renders a circular turntable base with aurora, 8-card explode, and 6-drive ignition, showcasing an unmistakable geometric and spatial-scale gap.
- **ZH**: 同一份《戴森环 · 赤道太空电梯与同步轨道船坞》零外部资产规格书，一轮直出同台实测 GPT-6.3 Astra (max) 与 Gemini 4 Neon (XHigh)，一眼拉开工业雕塑与空间尺度代差。Astra 在 650 KB 离线单文件里塞入 38.7 万三角面（411–493 Draw Calls、60 FPS），把真实地球弧面赤道锚城、平流层体积云环、36,000 km 碳纳米管天梯、同步轨道龙门船坞、1.8 km 六引擎星际方舟与 377 块立体金属金六边形戴森蜂群镜阵雕成博物馆级工业图鉴；Neon 用 20m 30s（636 KB、9.3 万面、668 DC）采用圆盘底座方案，完整跑通极光磁暴、8 卡拆解与六引擎点火出坞，但结构密度与空间纵深差距肉眼可见。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | max · 1-Pass · 387K Tris | 650 KB | [`astra/`](./astra/) (13 files) | [Play EN](https://lab.finiyang.com/en/#space-elevator-drydock) · [中文](https://lab.finiyang.com/#space-elevator-drydock) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 20m 30s | 636 KB | [`neon/`](./neon/) (15 files) | [Play EN](https://lab.finiyang.com/en/#space-elevator-drydock:neon) · [中文](https://lab.finiyang.com/#space-elevator-drydock:neon) |

## Original Prompt

```text
# EQUATORIAL SPACE ELEVATOR & DYSON ORBITAL DRYDOCK // 戴森环 · 赤道太空电梯与同步轨道星舰干船坞（跨大气层垂直巨构）

Build a cinema-grade, standalone interactive 3D megastructure diorama of an **Equatorial Space Elevator ascending from a Sea-Level Ocean Anchor City through a Stratospheric Cloud Ring up to a Geosynchronous Orbital Starship Drydock framed by a Partial Dyson Swarm Golden Mirror Arc (`戴森环 · 赤道太空电梯与同步轨道星舰干船坞`)**, in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

Work exclusively inside the current working directory (do NOT read parent or sibling directories). `node_modules` (`three`, `@types/three`, `typescript`, `vite`, `vite-plugin-singlefile`), `package.json`, `vite.config.ts`, and `tsconfig.json` are already provisioned in this directory — do NOT run `npm install`. Build all 3D vertical megastructure geometry, procedural Canvas2D PBR textures (`Color`, `Tangent-Space Normal`, `Roughness`, `Emissive` with anisotropic filtering), custom GLSL ocean / cloud-ring / Dyson solar-beam / aurora shaders, animated climbers & construction drones, museum HUD, and WebAudio procedurally from scratch (zero external images, models, fonts, or CDNs), and self-verify your rendered output in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) across all views and atmospheres before finishing.

---

## 1. Continuous Cross-Atmosphere Vertical Megastructure (`从海平面锚城直插同步轨道干船坞与戴森金环`)

Compose an unforgettable **monumental vertical sci-fi diorama** (total vertical span ~44 units, cleanly framed in `Hero` view) uniting ocean engineering, atmospheric stratification, orbital shipyards, and solar-scale megastructures with **strictly zero clipping**:

### A. Equatorial Ocean Anchor Base (`赤道海上锚点浮城`, bottom tier)
- Circular curved **Equatorial Ocean Disc** shaded with a custom **GLSL Animated Deep-Ocean Shader** (sunlit turquoise-cobalt wave normals, Fresnel specular glints, subtle foam rings around breakwater piers, and smooth alpha/dark-abyss falloff at its circular outer perimeter).
- Concentric hexagonal armored ocean wave-breakers, glowing harbor approach beacons, twin radial electromagnetic cargo launch piers, white/titanium oceanic dome habitats with warm amber harbor lights, and a colossal 6-legged pyramidal **Tether Anchor Caisson (`纳米天梯锚定基座`)** rising cleanly from the center of the lagoon.

### B. Carbon-Nanotube Space Elevator Tether & High-Speed Magnetic Climbers (`碳纳米管天梯与磁悬浮轿厢`)
- Towering dual-track **Carbon-Nanotube Tension Truss Spine** ascending vertically from the ocean anchor all the way to the orbital drydock, punctuated by glowing electromagnetic guide-coil rings at regular intervals.
- **4 Articulated High-Speed Magnetic Climber Capsules (`高速磁悬浮电梯轿厢`)**: 2 ascending, 2 descending along parallel opposing tracks (zero collision!), each with glowing cyan induction collars, illuminated passenger/cargo observation decks, and subtle trailing plasma induction sparks.
- **Stratospheric Cloud Ring & Mid-Orbit Transfer Hub (`平流层云环与云端中继站`)**:
  - Sculpted volumetric translucent **stratospheric cloud bank ring** (`custom GLSL soft backlit cloud billboards / layered vertex-displaced rings`) swirling gently around the mid-elevation tether, catching molten-gold terminator light on one side and cool cobalt shadow on the other!
  - Anchored just above the cloud ceiling: a sleek toroidal **Mid-Orbit Atmospheric Transfer Ring (`云端中继环`)** with radial docking spokes, solar collector vanes, and blinking red/white aerospace beacons.

### C. Geosynchronous Orbital Starship Drydock & Generation Ark (`同步轨道巨型干船坞与星际方舟`)
- Crowning the upper tether: a gigantic **open-frame titanium & graphite Orbital Drydock Citadel (`同步轨道龙门船坞`)** — 4 massive arched skeletal gantry cradles, illuminated bridge control towers, sliding crane arms, cargo dock clusters, and glowing alignment light strips.
- **1.8 km Interstellar Generation Ark Starship (`星际方舟主舰`)** suspended inside the drydock cradle under final assembly:
  - Sleek hard-sci-fi multi-hull silhouette (armored faceted bow shield, twin cylindrical habitation drums, exposed structural spine ribs, dorsal sensor array, and **6 massive aft fusion drive bells**).
  - **Live Shipyard Activity**: 16–20 instanced autonomous welding & tug drones orbiting the hull, plus **bursting molten-gold micro-welding spark particles (`高空焊接火花粒子`)** flashing intermittently along the gantry arms!

### D. Partial Dyson Swarm Golden Hex-Mirror Arc & Solar Corona (`戴森蜂群金环与恒星日冕`)
- Sweeping majestically across the upper cosmic backdrop behind the orbital drydock: a **colossal curved Partial Dyson Swarm Arc** built from **240+ GPU-instanced tilted golden hexagonal solar collector mirrors (`金属金六边形戴森镜阵`)** arranged in layered orbital tracks, slowly counter-precessing around a blazing distant **Solar Corona (`自定义 GLSL 恒星日冕与光晕`)**!
- Crisp golden energy-relay guide beams subtly linking key Dyson mirror nodes toward the orbital drydock's upper receiver spire!

---

## 2. Procedural Canvas2D PBR Textures, Molten-Gold vs Deep-Cobalt Lighting & Post-Processing

- **Procedural Canvas2D PBR Maps (`Color + Normal + Roughness + Emissive`, max anisotropy)**:
  1. Brushed aerospace titanium & dark carbon-graphite shipyard armor (`rivets, docking alignment markings, panel relief`)
  2. Faceted molten-gold Dyson collector mirror hex tiles (`high metalness, crisp hexagonal micro-grid normal & specular`)
  3. Generation Ark white-ceramic & slate-steel segmented hull plating with illuminated viewport strips
  4. Ocean anchor reinforced sea-concrete & glowing harbor deck grids
- **Monumental Terminator Lighting (`晨昏金蓝史诗光影`)**:
  - Sweeping low-angle golden-amber solar key `DirectionalLight` (`2048 THREE.PCFShadowMap`) grazing the orbital drydock, Dyson mirrors, cloud-ring tops, and ocean waves with razor-crisp metallic highlights.
  - Cool cobalt-azure atmospheric bounce light rising from the sunlit ocean/cloud deck onto the underside of the orbital drydock, paired with custom procedural space-to-horizon PMREM `scene.environment`.
- **Cinema Optical Post-Processing (`EffectComposer`)**:
  - `ACESFilmicToneMapping` + `RenderPass` → high-threshold `UnrealBloomPass` (`threshold >= 0.88`, calibrated so the Dyson solar corona, energy relay beams, climber induction coils, welding sparks, and Ark drive bells glow luxuriously with **strictly ZERO whiteout**) → custom **Anamorphic Cinema `ShaderPass`** (subtle horizontal golden flare hint, soft vignette, micro grain) → `OutputPass`.

---

## 3. Museum Editorial HUD, Interactive Controls & 3 Cosmic-Atmospheric Modes

- **Aerospace Obsidian & Molten-Gold HUD** (deep obsidian `#070a10` + ivory `#f3efe6` + Dyson gold `#e8b24c` + induction cyan `#4cc9ff` + alert vermilion `#e55332`; **strictly ZERO neon-green UI**):
  - **Top-left plaque**: `ORBITAL ELEVATOR & DYSON DRYDOCK // 36,000 KM` / `戴森环 · 赤道太空电梯与同步轨道星舰干船坞` + concise telemetry (`赤道锚城 → 平流层中继 → 同步轨道船坞 · 星际方舟总装中` + active atmosphere badge).
  - **Top-right atmosphere & utility pills (`Key 3` cycles / clickable)**:
    1. `晨昏同步轨道` (**Default Hero Mood**! Molten golden terminator sunlight raking across the turquoise ocean disc, backlit stratospheric cloud ring, titanium orbital drydock, and glittering Dyson hex-mirror arc against deep cosmic cobalt!)
    2. `电离层极光磁暴` (Night-side orbital majesty — shimmering emerald-violet geomagnetic aurora ribbons coiling gracefully around the elevator tether above the night-lit glittering ocean city, electric-cyan induction arcs dancing along the climber rails!)
    3. `戴森聚能过载` (Blazing golden-amber energy focus beams converging from the Dyson hex-mirror swarm straight into the drydock's upper power spire and down the tether, bathing the Generation Ark in dramatic molten-gold rim light!)
    Plus `[M] 天梯原声` WebAudio toggle and `[H] 隐界` toggle.
  - **Bottom control dock**:
    - `1 天梯纵览全景` (`Hero`: monumental cinematic three-quarter wide framing capturing the entire vertical ascent from the ocean anchor base & cloud ring up through the orbital drydock & Generation Ark to the sweeping Dyson mirror arc cleanly above the bottom dock; serene smooth orbit drift + full damped `OrbitControls`)
    - `2 同步轨道船坞特写` (`Detail`: cinematic close-up soaring right beside the illuminated drydock gantry cradles, welding spark bursts, patrolling construction drones, Generation Ark fusion bells, and glittering Dyson hex mirrors behind!)
    - `4 天梯轨道系统拆解` (`Explode`: smooth multi-axis engineering explode clearly separating: **Dyson Swarm Collector Arc**, **Orbital Drydock Gantry**, **Interstellar Generation Ark Hull**, **Mid-Orbit Cloud Transfer Ring**, **CNT Tether & Magnetic Climbers**, **Stratospheric Cloud Deck**, **Equatorial Ocean Anchor City**, and **Wave-Breaker & Launch Piers** along crisp CAD guide axes with **8 crisp bilingual/Chinese CAD callout cards**, 4 left + 4 right, **0 overlaps, 0 HUD overlaps, 0 out-of-bounds**)
    - `Space 星舰点火出坞` (Triggers a breathtaking **Ark Ignition & Undock Sequence**: drydock locking clamps visibly retract outward → a surging golden-cyan energy pulse races up the entire elevator tether from ocean base to drydock → all 6 Generation Ark fusion drive bells ignite in cascading cyan-gold thrust plumes with expanding shock rings as the Ark nudges forward out of the gantry cradle before smoothly resetting!).

---

## 4. Cross-Atmosphere Soundscape (`src/audio.ts`)

- Procedural WebAudio soundscape unlocked on user interaction or `[M]`: subtle harmonic space-tether wind resonance + deep orbital cathedral synth pad + faint electromagnetic climber hum and crisp distant metallic welding pings, plus a soaring harmonic power-up & fusion ignition roar when `Space 星舰点火出坞` fires (`RMS ~0.12–0.15`, `Peak <= 0.85`).

---

## 5. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)

- **Chrome Metal ANGLE WebGL Safety**:
  - NEVER use `MeshPhysicalMaterial` with `transmission > 0` alongside MSAA `EffectComposer` (`HalfFloatType`).
  - Use `THREE.PCFShadowMap` (never deprecated `PCFSoftShadowMap`).
  - Guard all GLSL `pow(max(x, 1e-5), y)`, `sqrt(max(x, 0.0))`, and divisions against `NaN`/`Inf`.
  - Keep selective bloom threshold `>= 0.88` with zero whiteout. Zero external network requests.
- **Exact Deterministic Hooks on `window`** (REQUIRED for automated QA):
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'terminator' | 'aurora' | 'dyson', exploded?: boolean, explodeProgress?: number, ignite?: boolean, hudHidden?: boolean, time?: number, autoOrbit?: boolean }` and updates state deterministically.
  - `window.__advanceSimulation(dt)`: advances ocean waves, cloud drift, magnetic climbers, Dyson hex-mirror precession, construction drones, welding sparks, aurora ribbons, explode interpolation, camera orbit, and Ark undock/ignition sequence deterministically by `dt` seconds and renders one frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`: places camera deterministically and renders.
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build (`npm run build:wall`), visually self-verify via headless Chrome Metal screenshots (`1440×810`) across all 3 atmospheres (`晨昏同步轨道`, `电离层极光磁暴`, `戴森聚能过载`) + `同步轨道船坞特写` + `100% 天梯轨道系统拆解` + `星舰点火出坞` peak frame, save a labeled contact sheet `qa/overview.jpg` and metrics `qa/report.json`, fix any visual, clipping, or overlap issues you find, and ensure `dist-wall/index.html` is cleanly rebuilt and verified before finishing.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
