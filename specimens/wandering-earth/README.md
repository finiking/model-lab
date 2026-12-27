# Planetary Engine

> **流浪地球 · 行星发动机与地下城三层剖面** · `2026-11-27` · Same-prompt comparison (同题横评)

![Planetary Engine](../../previews/wandering-earth.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#wandering-earth:split) · [中文实测台](https://lab.finiyang.com/#wandering-earth:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2126899882183291193
- **Comparison X Post**: https://x.com/FiniYang/status/2129403453516423182

## Overview

- **EN**: Astra took 29m 33s to build its UEG engineering archive, with armored ramps, a fusion core and an underground shopping street. Neon took 23m 02s, pairing a blue-white plasma plume with the lanterns of a city five kilometers below ground.
- **ZH**: 同一份流浪地球 1:5000 冰封地表至五公里地下城三层剖面规格书，1-Pass 同台实测 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 耗时 29 分 33 秒交出冷峻硬核的「UEG 工程档案」：重装甲阶梯发动机、运石车坡道、聚变主炉芯与温暖地下城商业街；Neon 仅用 23 分 02 秒完赛，蓝白等离子光柱气势极强，春节十二响模式满城红灯笼与暖霓虹反差拉满。

> **Fan / Tribute Notice**: Unofficial non-commercial technical benchmark only. No third-party IP or trademark rights are granted.

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 29m 33s | 635 KB | [`astra/`](./astra/) (15 files) | [Play EN](https://lab.finiyang.com/en/#wandering-earth) · [中文](https://lab.finiyang.com/#wandering-earth) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 23m 02s | 668 KB | [`neon/`](./neon/) (14 files) | [Play EN](https://lab.finiyang.com/en/#wandering-earth:neon) · [中文](https://lab.finiyang.com/#wandering-earth:neon) |

## Original Prompt

```text
# WANDERING EARTH ENGINE // 流浪地球 · 行星发动机与地下城三层剖面

Build a museum-grade, standalone interactive 3D sci-fi megastructure architectural cutaway diorama (**1:5000 surface-to-crust vertical section**) of **Beijing No. 1 Planetary Engine (`北京一号转向/推进发动机`) & Five-Kilometer Deep Subterranean City (`地下城`)** mounted on a dark-titanium & brushed-steel museum exhibition plinth (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D textures, volumetric plasma beams, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Three-Tier Vertical Sci-Fi Cutaway Architecture (Surface -> Rock Crust -> 5km Underground City)
### TIER +1 (`Surface · 冰封地表与万米级行星发动机`)
- **Monumental Planetary Engine (`行星发动机 · 杭州/北京一号风格`)**:
  - Brutalist Chinese hard-sci-fi terraced hexagonal/octagonal megastructure clad in weathered gunmetal armor plates, massive stepped triangular buttress ribs (`巨型支撑斜臂`), glowing amber warning beacons, industrial stencil markings (`UEG · 联合政府 · 01号推进发动机`), radiating finned heat-exchanger vents, and a central heavy-fusion magnetic nozzle ring (`重核聚变喷口`)!
  - **Volumetric Plasma Thruster Plume (`万米蓝白等离子光柱`)**: Custom Metal-safe Fresnel additive GLSL shader plume shooting skyward out of the nozzle — bright white-cyan fusion core wrapped in shimmering electric-blue plasma shock diamonds and rising ionized spark particles (scales dramatically when `Space` Ignition Overdrive fires — never whiteouts the surrounding snow!).
  - **Frozen Ice-Wasteland Surface (`极寒冰原地表`)**: Sculpted wind-carved snowdrifts & frozen cracked glacier ridges, buried ruins of a frozen modern skyscraper/overpass peeking out of the ice, elevated ore-conveyor gantry (`运石传送桥`), and **articulated heavy 6-axle ore haul trucks (`重型运石车`)** with glowing yellow headlights & flashing amber roof beacons crawling along the icy ramp toward the engine intake!
  - **Surface Elevator Shaft (`地表高速电梯井`)**: Heavy armored cylindrical lift shaft descending vertically from the frozen surface straight through the rock strata into the underground city below, with a glowing lift capsule visibly traveling up and down!

### TIER 0 (`Mid-Crust · 岩层地质剖面与重核聚变反应堆芯`)
- **Stratified Permafrost & Basalt Bedrock Cutaway (`冻土/玄武岩地质剖层`)**: Layered rocky cutaway cross-section revealing the engine's massive **sub-surface Fusion Core Reactor Chamber (`重核聚变主炉芯`)** glowing with contained cyan-amber plasma rings, heavy steel coolant pipes (`液态金属冷却管网`), geothermal heat-exchanger turbines, and giant structural foundation pilings anchored deep into the earth!

### TIER -1 (`-5000m · 环形立体地下城生活区剖面`)
- Framed behind a crystal-clear anti-reflective Fresnel acrylic museum cutaway panel (`transmission: 0`, `depthWrite: false`).
- **Warm Lived-In Chinese Underground City (`地下城生活区`)**: A breathtaking emotional contrast against the frozen blue wasteland above!
  - Vaulted reinforced-concrete cavern dome with glowing **artificial holographic sky-screen panels (`人造天幕`)** casting warm nostalgic sunset/daylight tones across terraced brutalist-cyberpunk residential balconies!
  - Multi-tier **Chongqing/Beijing-inspired underground street**: glowing warm red-and-amber Chinese neon signs (`地下城商业街`, `安全第一`, `春节十二响`, `老北京涮肉`, `海苔味蚯蚓干`, `地下城地铁`), tiny warm apartment windows, **glowing elevated ring-metro train (`地下城环线轻轨`)** gliding smoothly around the cavern perimeter, hanging red New Year lanterns, miniature citizens & tiny glowing street stalls!

---

## 2. Interactive Controls, Three Operational States & 3-Tier Cutaway Explode
- **Top-left minimal museum header**: `WANDERING EARTH // PLANETARY ENGINE & UNDERGROUND CITY` / `流浪地球 · 行星发动机与地下城剖面` + live UEG telemetry (thrust `150 亿吨`, surface `-84°C`, city `+22°C`, reactor core status).
- **Top-right pills (`Key 3` / clickable)**: 3 Dramatic Operational Climates:
  1. `全功率推进` (Full-Thrust Polar Night — **Default Hero Mood**! Deep arctic night, dazzling blue-white fusion beam piercing the sky, drifting snowstorm, stark ice-blue surface contrasting richly against the warm golden-red underground city below!)
  2. `极寒白昼` (Frozen Arctic Twilight Day — pale icy-blue polar sun over snow wasteland, sharp industrial steel silhouettes & swirling spindrift snow, strictly **ZERO bloom whiteout**!)
  3. `春节十二响` (Spring Festival Overdrive — warm crimson festival beacons & glowing skyward firework/plasma pulses honoring the iconic movie moment, extra-warm festive lantern glow across the underground city!)
  Plus `[M] 引擎原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 冰原全景剖面` (`Hero`: iconic 3/4 framing showing the towering plasma beam + planetary engine + ore trucks + fusion core + warm glowing `-5km` underground city simultaneously)
  - `2 地下城与炉芯特写` (`Detail`: cinematic lower-mid close-up peering straight through the cutaway into the warm neon Chinese underground city, ring-metro train, `春节十二响` lanterns, glowing fusion reactor & surface elevator!)
  - `4 三层工程拆解` (`Explode`: smooth vertical separation of Tier +1 Engine & Ice Surface, Tier 0 Fusion Core & Crust, and Tier -1 Underground City along cyan-amber technical guide axes with **8 crisp Chinese UEG CAD callout cards**, 4 left + 4 right, **0 card overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 重核点火推力` (triggers dramatic Ignition Surge: plasma beam intensifies with shock-diamond pulses, fusion core spins faster, underground ring-metro & ore trucks accelerate, elevator descends!)

---

## 3. Warm Cinematic Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: deep warm sub-harmonic thruster resonance (smooth, never harsh clipping) + noble cinematic low cello/brass & felt-piano chords + subtle polar wind + soft distant subterranean chime (`RMS ~0.12–0.15`, `Peak <= 0.85`, inspiring and clean — zero shrill screeches or creepy sweeps).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, zero blown-out whiteout highlights in snow/daylight. Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'thrust' | 'day' | 'festival', exploded?: boolean, ignition?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, ignition, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 modes + Underground City Close-Up + 3-Tier Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
