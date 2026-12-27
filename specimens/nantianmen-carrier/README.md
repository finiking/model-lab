# Nantianmen Luanniao Aerospace Carrier · Stratospheric Megastructure

> **南天门计划 · 鸾鸟空天母舰（正式版重制）** · `2026-12-13` · Single-pass build (单轮极限)

![Nantianmen Luanniao Aerospace Carrier · Stratospheric Megastructure](../../previews/nantianmen-carrier.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#nantianmen-carrier) · [中文实测台](https://lab.finiyang.com/#nantianmen-carrier)
- **Original X Post**: https://x.com/FiniYang/status/2132378551211139416

## Overview

- **EN**: Built in a single 24m 17s pass by GPT-6.3 Astra (ultra) with zero external assets: a 636 KB offline single-file 3D Chinese hard-sci-fi megastructure (308K–346K triangles locked at 60 FPS). Soaring at 42,000 m above sunlit stratospheric cumulus cloud strata and a curved Rayleigh-scattered Earth limb with zero tabletop ring, the 684 m cranked-delta stealth carrier features recessed quad plasma lift engines, a two-tier sunken Xuannu fighter hangar, and 4 contrail-trailing escorts. Press 2 then Space for a dual electromagnetic catapult launch through a sonic vapor ring with chase camera, 3 for a 3-layer engineering cutaway exposing the toroidal fusion core with 8 zero-overlap callouts, and Q to cycle Terminator Dawn, Polar Aurora, and Orbital Combat hexagonal deflector shields.
- **ZH**: GPT-6.3 Astra (ultra) 正式版 24 分 17 秒零外部素材直出《南天门计划 · 鸾鸟大型空天载机平台》636 KB 离线单文件 3D 世界（30.8 万–34.6 万三角面稳锁 60 FPS）。彻底摆脱桌面底座感，684 米翼展阶梯折面三角飞翼直接巡航在 42,000 米多层日照积云海与地球瑞利散射弧线之上；四联嵌入式矢量升力引擎、下沉双层玄女机库与四架带拉烟护航编队拉满巨物尺幅感，按 2 再按 Space 触发玄女双机电磁弹射、音爆云环与内置追焦运镜，按 3 展开三层装甲剖面与 8/8 零重叠中文标注直见环形聚变堆芯，按 Q 可切平流晨昏、极光巡航与六边形粒子护盾轨道迎战。

> **Fan / Tribute Notice**: Unofficial non-commercial technical benchmark only. No third-party IP or trademark rights are granted.

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | ultra · Single pass · 24m 17s | 636 KB | [`astra/`](./astra/) (12 files) | [Play EN](https://lab.finiyang.com/en/#nantianmen-carrier) · [中文](https://lab.finiyang.com/#nantianmen-carrier) |

## Original Prompt

```text
# NANTIANMEN PROJECT // LUANNIAO AEROSPACE CARRIER (V2 CINEMA EDITION)
# 南天门计划 · 鸾鸟大型空天载机平台（6.3 Astra 电影级重制版）

Build an overwhelming, cinema-grade, interactive 3D Chinese hard-sci-fi aerospace megastructure showcase of the **Nantianmen Project `Luanniao` Strategic Aerospace Carrier (`南天门计划 · 鸾鸟大型空天载机平台 NTM-01`)** — a colossal **242 m long, 684 m wingspan, 120,000-ton** stealth cranked-delta flying-wing dreadnought cruising at **42,000 meters** in the stratosphere above a vast luminous curved Earth horizon and sunlit layered cloud sea, with an internal two-tier electromagnetic launch hangar deploying sleek **`Xuannü` (`玄女`)** unmanned aerospace fighters (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests**, **0 external fonts/CDNs**, and **0 console errors/warnings**).

Work exclusively inside the current working directory (do NOT read parent or sibling directories). `node_modules` (`three`, `@types/three`, `typescript`, `vite`, `vite-plugin-singlefile`), `package.json`, `vite.config.ts`, and `tsconfig.json` are already provisioned — do NOT run `npm install`.

---

## 1. Visual & Architectural Ambition (Zero Tabletop Ring — True Stratospheric Megastructure)
**CRITICAL DESIGN DIRECTIVE**: Do **NOT** place an artificial floating circular desktop plinth/ring underneath the carrier! The carrier must feel like a breathtaking **684-meter-wingspan real aerospace warship** soaring through Earth's upper stratosphere, photographed from an IMAX aerospace chase camera.

### A. Monumental Cranked-Delta Stealth Carrier Hull (`阶梯折面三角飞翼主舰体`, 80+ procedural assemblies)
- **Sculpted Multi-Layered Flying-Wing Airframe**:
  - Razor-sharp cranked-delta / stepped stealth flying-wing silhouette inspired by AVIC's Nantianmen Luanniao: beveled forward chine edges, raised armored central spine housing the launch trench, recessed mid-wing thruster bays, swept beveled outer wing panels with articulated control flaps, and **twin canted outward-angled stealth vertical stabilizers (`外倾双垂尾`)** with glowing wingtip navigation strobes.
  - **Museum-Grade Procedural PBR Materials (`Canvas2D` Color + Tangent-Space Normal + Roughness + Emissive + Metalness maps with max anisotropy)**:
    - Layered naval low-observable slate-titanium (`#3a424d`–`#586370`), dark charcoal carbon-composite chine trim (`#1e232a`), and warm ceramic-white thermal-protection armor plates (`#cfd5dc`) with fine hexagonal/rectilinear panel seams, access hatches, subtle atmospheric re-entry heat-scorch gradients along the leading edges, high-resolution crisp Chinese industrial markings (`南天门计划`, `NTM-01 鸾鸟`, `空天载机平台`, `01`, deck runway numbers, yellow-amber hazard chevrons), and hundreds of tiny pinprick **micro-scale hull running lights, deck floodlights, and red/white anti-collision beacons** that sell the colossal 684m scale!
- **Quad Colossal Vector-Lift Ducted Plasma Thrusters + Twin Stern Main Engines (`四联矢量升力引擎与双主推进阵`)**:
  - Four deeply recessed multi-ring armored lift-fan/plasma thrust nacelles seamlessly integrated into the inner and outer wing roots (NOT pasted flat discs): concentric titanium intake cowlings, layered counter-rotating stator/rotor turbine blades, glowing cyan-amber electromagnetic plasma accelerator rings, louver shutters, and custom Metal-safe Fresnel additive GLSL **stratospheric plasma thrust plumes & faint Mach shock diamonds** extending below and behind the ship.
  - Twin massive rectangular/faceted vector-thrust main engines along the stern with hot tungsten-gold/electric-cyan core glow and animated exhaust plumes.
- **Armored Command Island & Dorsal Heavy Particle-Cannon Array (`低可探测舰岛与四联重型粒子加速炮`)**:
  - Flush faceted dorsal command bridge aft of the launch bay with dark tinted armored canopy glass showing soft warm-amber/cyan interior tactical console glow, phased-array radar panels, and communication masts.
  - Four sculpted twin-barrel dorsal electromagnetic/particle-cannon turrets with heat-sink shrouds, elevation trunnions, armored barbettes, and subtle cyan-amber charge conduits.
- **Sunken Retractable Electromagnetic Launch Trench & Two-Tier Internal `Xuannü` Hangar (`装甲电磁弹射甲板与双层玄女机库`)**:
  - Avoid bulky bright-orange toy gantry bars! Engineer **sleek dark-titanium armored dorsal blast-bay ribs, retractable split blast doors, recessed overhead rail hoists, hinged jet-blast deflectors, and a deeply recessed two-tier illuminated hangar bay** running down the carrier's spine.
  - **10+ Detailed `Xuannü` (`玄女`) Aerospace Fighters** staged inside the warm-amber/cyan illuminated hangar & launch elevators: sculpted sharp blended-delta/forward-swept stealth fuselage, canted twin tails, dark glossy bubble canopy with subtle cockpit HUD tint, twin vector exhaust nozzles, and crisp `XN` squadron markings.
  - **4 Active `Xuannü` Escort Fighters** flying dynamic sweeping banking orbits near the carrier's colossal wingtips, trailing **smooth tapering translucent stratospheric condensation contrails** that immediately communicate massive aerospace scale!
- **Ventral Atmospheric Re-Entry Heat Shield & Internal Toroidal Fusion Core (`舰腹六边形隔热瓦与环形聚变堆芯`)**:
  - Detailed dark-ceramic hexagonal thermal-tile belly with recessed ventral drop-bay doors, auxiliary maneuvering thrusters, and an internal **glowing magnetically-confined toroidal fusion reactor core (`环形磁约束聚变堆芯`)** visible cleanly in the Cutaway / Explode view!

### B. Vast Curved Earth Limb, Volumetric Stratospheric Cloud Sea & Sky Dome (`42km 平流层云海与地球弧线`)
- Build a genuinely jaw-dropping stratospheric backdrop (NOT a flat muddy gray square!):
  - **Curved Luminous Earth Horizon (`地球弧线与大气瑞利散射层`)**: Large gently curved planetary horizon below with a custom GLSL **Rayleigh atmospheric limb scatter shader** transitioning smoothly from dazzling golden-amber sunrise / sapphire-cyan upper haze into deep indigo-black space speckled with crisp subtle stars!
  - **Multi-Layered Drifting Sunlit Stratospheric Cloud Sea**: Stacked custom GLSL volumetric-feeling procedural cumulus cloud strata far below (`~25–35 km` beneath the carrier) catching warm grazing sunrise rim-light on cloud crests and deep slate-blue shadows in cloud troughs, gently drifting past to give unmistakable forward cruising speed!

---

## 2. Two Signature Interactive Mechanics + 4 Cinema Cameras + 3 Moods
### A. Signature Interactions
1. **`Space` — 玄女编队弹射 (`Scramble Launch Sequence`)**:
   - Clicking the launch button or pressing `Space` fires a dramatic synchronized launch sequence: blast deflectors tilt up, cascading cyan-amber electromagnetic rail coils pulse down the bow catapult deck, a poised `Xuannü` fighter ignites its twin blue-gold afterburners, shoots off the bow rail through a brief translucent sonic vapor ring, climbs into a graceful upward bank with crisp contrails, followed 1.8s later by a second wingman while the carrier's stern plasma plumes surge!
2. **`4` / Slider (`0% → 100%`) — 装甲解剖与全舰拆解 (`Cutaway & Engineering Explode`)**:
   - Smoothly elevates the upper stealth titanium carapace & dorsal bridge, fans out the particle-cannon turrets & lift-engine cowlings along crisp cyan-amber guide axes, opens the two-tier `Xuannü` fighter hangar & electromagnetic catapult assembly, and lowers the ventral re-entry heat shield to unveil the pulsing toroidal fusion reactor core!
   - When `explodeProgress >= 0.45`, optionally display **6–8 crisp, ultra-clean Chinese aerospace callout pins** (left/right balanced, strictly **0 overlaps, 0 HUD overlaps, 0 out-of-bounds**, hidden cleanly when HUD is toggled off with `H`).

### B. Four Cinema-Grade Camera Presets (`1`–`4`)
1. **`1 平流巡航 · Stratospheric Hero`** (**Default**): Epic low-3/4 IMAX establishing shot showcasing the entire 684m cranked-delta Luanniao carrier tilted subtly over the sunlit cloud sea & glowing curved Earth limb, with flanking Xuannü escort contrails and glowing catapult spine — generous cinematic margins, zero HUD obstruction!
2. **`2 弹射甲板 · Catapult Deck Macro`**: Dramatic low-angle flight-deck shot looking down the illuminated electromagnetic catapult trench past armored bay ribs, blast deflectors, poised Xuannü fighters, recessed lift turbines, and towering canted twin tails!
3. **`3 装甲拆解 · Cutaway & Core`**: Clean 3/4 engineering cutaway/explode angle (`explodeProgress = 1.0` automatically when selected via preset 3, returning smoothly to `0` on other presets unless user drags slider!) showing every internal deck, fighter bay, turbine stack, and the glowing toroidal fusion core!
4. **`4 仰视巨舰 · Ventral Megastructure`**: Heroic upward low-angle chase shot from beneath the carrier looking up across the hexagonal heat-shield underbelly, four blazing downward plasma lift plumes, stern thrusters, and sunlit Earth horizon rim-lighting the wing edges!

### C. Three High-Contrast Stratospheric Moods (`Key Q` or Top-Right Pills)
1. **`平流晨昏 · Terminator Dawn`** (**Default**): Dazzling warm golden-orange sunrise cresting Earth's sapphire curved limb, deep cobalt-black upper sky, sharp specular metallic rim-highlights raking across every beveled titanium panel, warm sunlit cloud tops below, and warm-amber hangar glow — strictly ZERO bloom whiteout!
2. **`极光巡航 · Polar Aurora`**: Shimmering custom GLSL emerald-violet stratospheric aurora curtains undulating above Earth's dark horizon and reflecting subtly across the carrier's stealth hull & canopies!
3. **`轨道迎战 · Orbital Combat`**: High-contrast tactical orbital night; a delicate translucent hexagonal **particle-deflector forcefield (`粒子护盾力场`)** shimmering gently along the carrier's bow and wing leading edges (carefully capped emissive, **ZERO whiteout!**), charged amber-cyan dorsal particle cannons, vivid crimson/amber combat bay beacons, and high-power blue-gold plasma thrusters!

---

## 3. Restrained Editorial Aerospace HUD & Procedural WebAudio
- **HUD Aesthetic**: Ultra-clean, restrained museum/editorial aerospace UI (like a high-end aviation exhibition film, **strictly ZERO generic neon-green hacker UI** and NO heavy opaque dark bars blocking the frame!):
  - **Top-left**: minimal crisp mark + `南天门计划 · 鸾鸟` / `LUANNIAO AEROSPACE CARRIER // NTM-01` + single quiet inline telemetry caption (`ALT 42,000 m · SPAN 684 m · 88 架玄女`).
  - **Top-right**: compact frosted dark-slate mood pills (`平流晨昏` / `极光巡航` / `轨道迎战`) + `[M] 空天原声` + `[H] 隐藏界面`.
  - **Bottom floating minimal dock**: 4 camera presets (`1 平流巡航`, `2 弹射甲板`, `3 装甲拆解`, `4 仰视巨舰`), compact `拆解 0–100%` slider, and warm champagne-gold `Space 玄女弹射` trigger. Pressing `H` hides ALL HUD overlays cleanly for pure cinema capture!
- **WebAudio Soundscape (`src/audio.ts`)**: Unlocked on user interaction / `[M]`: smooth colossal deep stratospheric turbine & plasma hum (warm low-passed harmonic drone, zero harsh clipping) + noble quiet cinematic synth-brass swell + crisp electromagnetic catapult rail-charge whoosh & supersonic fighter ignition roar when `Space` fires (`RMS ~0.08–0.14`, `Peak <= 0.80`).

---

## 4. Chrome Metal Safety, Deterministic QA Hooks & Visual Self-Verification (REQUIRED)
- Use `THREE.PCFShadowMap`, `ACESFilmicToneMapping`, safe high-threshold selective bloom (`threshold >= 0.88`, modest strength so zero highlights whiteout!). NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard every GLSL `pow(max(x, 1e-5), y)` and division against `NaN`/`Inf`.
- Expose deterministic hooks on `window` (supporting BOTH naming conventions cleanly for seamless automation):
  - `window.__setSceneState(opts)`: accepts `{ preset?: 1|2|3|4 | 'hero'|'catapult'|'cutaway'|'ventral', mood?: 'terminator'|'aurora'|'combat', explode?: number, launch?: boolean, launchTime?: number, paused?: boolean, time?: number, hud?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getSceneMetrics()`: returns `{ fps, triangles, drawCalls, preset, mood, explode, launching, hud, calloutCount, calloutOverlaps, calloutOutOfBounds }`.
- Deliver strictly offline single-file `dist-wall/index.html` (`npm run build:wall`) with **0 external network requests** and **0 console errors/warnings**.
- **Visual Self-Verification in real macOS headless Chrome**:
  - Start a local server for `dist-wall/` and drive `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (`--use-gl=angle --use-angle=metal`, `1440×810`) via CDP/Playwright/Node script (`qa.mjs`).
  - Capture crisp JPEGs for:
    1. `qa/hero.jpg` (Preset 1, Terminator Dawn, default framing)
    2. `qa/hero-clean.jpg` (Preset 1, Terminator Dawn, `hud: false`)
    3. `qa/catapult.jpg` (Preset 2, Catapult Deck Macro)
    4. `qa/cutaway.jpg` (Preset 3, 100% Engineering Explode + CAD callouts verified 0 overlaps)
    5. `qa/ventral.jpg` (Preset 4, Ventral Megastructure upward look)
    6. `qa/aurora.jpg` (Preset 1, Polar Aurora mood)
    7. `qa/combat.jpg` (Preset 1, Orbital Combat + particle shield)
    8. `qa/launch.jpg` (Preset 1 or 2 mid-launch with Xuannü fighter rocketing off bow rail!)
    9. `qa/overview.jpg` (labeled 2×4 contact sheet of the 8 shots) + `qa/report.json` (metrics, console error count, network error count, callout overlap check).
  - **INSPECT THE RENDERED IMAGES YOURSELF** and iterate at least once if anything looks flat, toy-like, clipped, poorly lit, or over-bloomed! Rebuild `dist-wall/index.html` cleanly after final polish and re-run `qa.mjs` so `dist-wall/index.html` and `qa/*` match 100%.

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
