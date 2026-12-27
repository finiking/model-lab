# Red Coast Base & The Droplet

> **三体 · 红岸基地与水滴探测器** · `2026-12-02` · Same-prompt comparison (同题横评)

![Red Coast Base & The Droplet](../../previews/three-body-redcoast.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#three-body-redcoast:split) · [中文实测台](https://lab.finiyang.com/#three-body-redcoast:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2128032410897936473

## Overview

- **EN**: Astra builds a 599 KB Three-Body Archive with 396,000 triangles: a 28m truss radar dish, BJ212 jeep, mirror-chrome Droplet hovering above snowy pines, and a subterranean bunker flashing DO NOT ANSWER beside copper klystrons. Neon finished twelve minutes earlier, flooding the polar night with an amber 25 MW solar beam, an ice-blue Droplet halo and eight annotated sci-fi CAD cards.
- **ZH**: 同一份三体红岸基地 1:200 雷达峰至地下发射机房垂直剖面规格书，一轮直出同台实测 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 主动搭出冷峻硬核的「三体档案馆」系统，在 599 KB 里堆出 39.6 万三角面的桁架天线、军绿 BJ212 吉普、镜面水滴与地下「不要回答！不要回答！不要回答！」红色灯箱控制台；Neon 快了 12 分钟交卷，大兴安岭极夜星空里炽烈红橙电磁波束、冰蓝尾环水滴与通透亚克力速调管机房极有科幻大片张力。

> **Fan / Tribute Notice**: Unofficial non-commercial technical benchmark only. No third-party IP or trademark rights are granted.

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 93m 16s | 599 KB | [`astra/`](./astra/) (13 files) | [Play EN](https://lab.finiyang.com/en/#three-body-redcoast) · [中文](https://lab.finiyang.com/#three-body-redcoast) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 80m 40s | 656 KB | [`neon/`](./neon/) (17 files) | [Play EN](https://lab.finiyang.com/en/#three-body-redcoast:neon) · [中文](https://lab.finiyang.com/#three-body-redcoast:neon) |

## Original Prompt

```text
# THREE-BODY RED COAST BASE // 三体 · 红岸基地与水滴强互作用探测器

Build a museum-grade, standalone interactive 3D Chinese hard-sci-fi architectural & aerospace diorama (**1:200 summit-to-bunker vertical cutaway**) of **Red Coast Base (`红岸基地 · 雷达峰`)** from *The Three-Body Problem* (`三体`), uniting **1970s retro-futuristic Chinese mountain radar engineering**, a **sub-summit klystron transmitter & control bunker cutaway (`红岸发射控制台`)**, and the iconic **mirror-smooth Strong-Interaction Probe — the Droplet (`水滴`)** hovering silently above the snow-blanketed Greater Khingan peak (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D signage/oscilloscope textures, dynamic reflection environment map, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Three-Tier Vertical Sci-Fi Summit Architecture (Sky Droplet -> Radar Peak -> Underground Control Bunker)
### TIER +1 (`Sky · 水滴强互作用探测器与太阳放大发射波束`)
- **The Droplet (`水滴 · 强互作用力探测器`)**:
  - Sculpted mathematically pure teardrop solid of revolution (seamless parabolic-to-hemispherical lathe profile, zero faceted seams!) clad in **ultra-reflective liquid-mercury chrome PBR (`metalness: 1.0`, `roughness: 0.02`, high-res procedural PMREM environment reflection)** so it acts as a surreal dark-silver mirror reflecting the snowy peak, radar dish, starry night, and glowing red transmission beam!
  - Gently hovers in eerie stillness above the summit, emitting a delicate icy-blue halo ring at its tail tip — and when `Space` fires, executes a sharp, instant right-angle inertialess maneuver (`锐角无惯性折返`) leaving a razor-thin blue plasma trace!
- **Solar-Amplification Radio Transmission Beam (`红岸 I 型 25 MW 电磁波束`)**:
  - Custom Metal-safe Fresnel additive GLSL shader cone & concentric pulsing frequency wave rings radiating out from the parabolic dish feed horn straight toward the stars (intensifying dramatically in `太阳发射` mode & `Space` broadcast surge — strictly zero whiteout!).

### TIER 0 (`Summit · 雷达峰红岸巨型抛物面天线与大兴安岭雪松`)
- **Monumental Parabolic Radio Dish (`红岸主抛物面天线`)**:
  - Articulated lattice-truss steel dish (`28m` equivalent diameter) mounted on a heavy reinforced concrete & gunmetal-steel azimuth-elevation pedestal with geared elevation sector arcs (`俯仰大齿弧`), steel back-truss webbing, counterweight boxes, quadripod feed-horn mast (`馈源支撑臂`) with glowing crimson-amber microwave emitter core, aviation red warning beacons, and painted 1970s weathered industrial markings (`红岸基地 · 01 号天线`, `绝密 · 雷达峰`).
  - Smoothly slews in azimuth & elevation to track the target star or the hovering Droplet!
- **Snowy Greater Khingan Summit (`大兴安岭雪夜山巅`)**:
  - Rugged stratified granite & frozen snow peak mounted on a dark-gunmetal & brushed-brass museum plinth, dotted with **GPU-instanced snow-dusted Siberian pines (`大兴安岭雪松`)** built from delicate layered needle fronds (ZERO chunky green cones/spheres!), perimeter barbed-wire guard posts, a vintage 1970s olive-green military jeep (`BJ212 吉普`) with warm headlights parked by the snow-cleared concrete ramp, security searchlight tower, and faded red slogan plaque (`探索宇宙奥秘`).

### TIER -1 (`Bunker Cutaway · 地下红岸发射控制台与速调管功放室`)
- Framed behind a crystal-clear anti-reflective Fresnel acrylic cutaway (`transmission: 0`, `depthWrite: false`) cleanly sliced into the mountain granite bedrock!
- **1970s Retro-Futuristic Control Room (`红岸主控大厅`)**:
  - Unobstructed sightline into a richly detailed warm-tungsten & amber-CRT interior: curved steel console banks with glowing green/amber Canvas2D CRT oscilloscopes & waveform monitors, red-lit frequency dial panels, huge wall-mounted stellar trajectory plotting board (`太阳增益发射轨道图`), a blinking crimson warning lightbox displaying crisp Chinese text **`不要回答！不要回答！不要回答！`** (`DO NOT ANSWER!`), vintage reel-to-reel magnetic tape cabinets, operator desks, and glowing overhead industrial caged lamps.
- **High-Power Klystron & Cooling Vault (`25MW 速调管发射机房`)**:
  - Right subterranean chamber showcasing massive cylindrical copper-and-ceramic vacuum klystron tubes pulsing with warm amber-violet microwave energy, heavy copper waveguides climbing straight up through the rock shaft into the radar pedestal above, and pressurized coolant manifolds!

---

## 2. Interactive Controls, Three Iconic Modes & 3-Tier Cutaway Explode
- **Top-left minimal museum header**: `RED COAST BASE // 1:200 THREE-BODY SCI-FI DIORAMA` / `三体 · 红岸基地与水滴探测器` + live telemetry (frequency `12,000 MHz`, output `25 MW`, Droplet distance, alert status).
- **Top-right pills (`Key 3` / clickable)**: 3 Iconic Three-Body Atmospheres:
  1. `太阳发射` (Solar Broadcast Polar Night — **Default Hero Mood**! Deep sub-zero starry Khingan night, snowy pines, shimmering crimson-amber radio wave rings shooting from the dish into space while the silver Droplet watches silently above, warm tungsten underground control room glowing inside the rock cutaway — strictly ZERO bloom whiteout!)
  2. `极夜暴雪` (Blizzard Alert Night — swirling heavy snowstorm sweeping past the radar lattice, sweeping searchlight beam, glowing warm bunker windows & red `不要回答` alert pulsing below)
  3. `水滴降临` (Droplet Dawn Twilight — cold steel-blue metallic twilight sky reflecting mirror-bright across the hovering Droplet's skin, crisp high-contrast silhouette of the radar dish & snow peak, **strictly ZERO bloom whiteout**!)
  Plus `[M] 红岸原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 雷达峰全景` (`Hero`: iconic 3/4 framing simultaneously showcasing the hovering mirror Droplet + massive parabolic dish + snowy pines + subterranean control room & klystron vault cleanly above bottom dock)
  - `2 水滴与发射台特写` (`Detail`: dramatic close-up framing the razor-smooth mirror Droplet hovering right beside the radar feed horn & glowing microwave emitter, OR peering across the summit straight down into the `不要回答` control bunker!)
  - `4 三层工程拆解` (`Explode`: smooth vertical separation of Tier +1 Droplet & Parabolic Dish Assembly, Tier 0 Radar Pedestal & Snowy Peak, and Tier -1 Control Bunker & Klystron Vault along amber-cyan technical guide axes with **8 crisp Chinese CAD callout cards**, 4 left + 4 right, **0 card overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 发射红岸电波` (triggers dramatic broadcast & Droplet response: dish locks onto target, 25 MW crimson-amber pulse rings burst skyward, klystron tubes surge, `不要回答` console flashes, and the mirror Droplet darts into a sharp inertialess turn!)

---

## 3. Atmospheric Retro-Sci-Fi Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: soft wintry mountain wind + noble, haunting low cello/analog-pad harmony + rhythmic subtle vintage Morse/radio telemetry ticks + clean warm harmonic pulse chime when `Space` fires (`RMS ~0.12–0.15`, `Peak <= 0.85`, cinematic and clean — zero harsh static screeching or clipping).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, zero blown-out whiteout highlights across all 3 modes (especially snow!). Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'broadcast' | 'blizzard' | 'droplet', exploded?: boolean, explodeProgress?: number, transmit?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 modes + Close-Up + 100% Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
