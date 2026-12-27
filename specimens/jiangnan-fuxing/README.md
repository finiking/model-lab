# Fuxing through Suzhou

> **复兴号穿江南 · 姑苏雨巷与穿湖地铁** · `2026-11-27` · Same-prompt comparison (同题横评)

![Fuxing through Suzhou](../../previews/jiangnan-fuxing.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#jiangnan-fuxing:split) · [中文实测台](https://lab.finiyang.com/#jiangnan-fuxing:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2126571658836381899
- **Comparison X Post**: https://x.com/FiniYang/status/2127398316841247063

## Overview

- **EN**: Astra fits a high-speed train, tiled canal houses, a metro station and timber foundations into a 598 KB cutaway with over a million triangles. Neon finished ten minutes earlier, setting the train above a rain-dark canal and reflections from amber windows.
- **ZH**: 同一份江南烟雨与现代高铁古今三层剖面规格书，1-Pass 同台实测 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 主动铺出宣纸山水底色的「江南建筑图志」，在 598 KB 里堆出 101 万三角面的白墙黛瓦、乌篷船与高架复兴号，地下剖出平江路站与宋明松木桩基础；Neon 快了 10 分钟完赛，走深黛夜雨亚克力展柜路线，暖黄窗格倒影与桃花枝间仰拍高铁极有电影感。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 112m 39s | 598 KB | [`astra/`](./astra/) (16 files) | [Play EN](https://lab.finiyang.com/en/#jiangnan-fuxing) · [中文](https://lab.finiyang.com/#jiangnan-fuxing) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 102m 05s | 693 KB | [`neon/`](./neon/) (14 files) | [Play EN](https://lab.finiyang.com/en/#jiangnan-fuxing:neon) · [中文](https://lab.finiyang.com/#jiangnan-fuxing:neon) |

## Original Prompt

```text
# JIANGNAN FUXING RAIL // 复兴号穿江南 · 姑苏雨巷与穿湖地铁

Build a museum-grade, standalone interactive 3D Chinese architectural cutaway diorama (**1:150 scale**) uniting **modern high-speed rail engineering and classical Suzhou ink-wash water-town elegance**: a sleek **Fuxing CR400AF High-Speed Train (`复兴号高铁`)** gliding across an elevated glass-soundbarrier viaduct high above **white-walled, black-tiled Jiangnan canal alleys (`白墙黛瓦平江路`), stone arch bridge & awning boats (`摇橹乌篷船`)**, with a **Subterranean Cross-Lake Shield-Tunnel Metro Station (`穿湖地铁 · 平江路站`) & Ancient Timber Foundation Pilings (`古木桩地基`)** revealed in the cutaway below (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D textures, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Three-Tier Vertical Ancient-Meets-Modern Jiangnan Cutaway (Restrained Ink-Wash Aesthetic)
### TIER +1 (`+13m` · 复兴号 CR400AF 高架高铁桥)
- **Clean Modern Viaduct (`高速铁路箱梁高架桥`)**: Sculpted precast concrete box-girder viaduct supported on tapered architectural concrete piers, equipped with sleek frosted-blue sound-barrier panels, overhead catenary masts with copper contact wires & ceramic insulators, and delicate contact-wire spark micro-glints.
- **CR400AF Fuxing High-Speed Train (`复兴号 · 瑞龙智行红金飘带`)**:
  - 4-car articulated aerodynamic bullet train with smoothly lofted dolphin-curve nose cone, flush wrap-around dark cockpit windshield, iconic **silver-white body with sweeping crimson-red & gold waist ribbon**, recessed warm illuminated passenger cabin windows showing seats, flush sliding door seams, articulated inter-car bellows, roof pantograph + fairings, warm LED headlights & red tail markers!

### TIER 0 (`0m` to `+6m` · 白墙黛瓦姑苏雨巷、青石拱桥与乌篷船)
- **Classical Suzhou Architecture (`白墙黛瓦 · 马头墙`) — Restrained Ink-Wash Taste (ZERO gaudy neon!)**:
  - Multi-layered stepped whitewashed lime-plaster gable walls (`马头墙` with subtle rain-damp water weathering at the base and soft charcoal edge caps), **3D instanced ribbed dark-charcoal Chinese small roof tiles (`小青瓦`)**, delicate carved dark-wood lattice windows (`花窗`) glowing with warm honey-amber paper-screen interior light, and cantilevered wooden waterside verandas (`美人靠`).
  - **Real 3D Recessed Warm Waterside Shops**:
    - **「平江评弹茶楼」**: Carved wood balcony overlooking the canal, warm 3D interior with wooden tea tables, lanterns, hanging calligraphy plaque (`平江茶楼`), gentle swaying indigo-and-white cloth wine/tea pennant (`青布茶旗`).
    - **「姑苏苏式面馆」**: Warm recessed timber counter, glowing paper lantern (`苏式头汤面`), subtle rising steam wisps, bamboo chairs along the flagstone lane.
  - **Jade-Green Jiangnan Canal (`江南水巷`) & Arch Bridge (`青石小桥`)**:
    - Custom GLSL ink-jade water shader with delicate raindrop ripples, mirror-like reflections of the white walls, black tiles, and warm amber lanterns (restrained, painterly — NOT neon rainbow soup!).
    - Curved weathered **bluestone arch bridge (`青石拱桥`)** + **2 traditional dark-wood awning boats (`摇橹乌篷船`)** with curved woven-bamboo canopies, tiny warm bow lanterns, and gently rowing boatmen gliding slowly under the bridge with subtle V-shaped water wakes!
  - **Weeping Willows & Blossoming Peach Trees (`垂柳与桃花`)**:
    - Sculpted dark-bark weeping willow trunks trailing **2,000+ GPU-instanced delicate alpha-cutout hanging willow-frond & spring peach-blossom clusters** with soft vertex-shader breeze sway (strictly **ZERO chunky low-poly spheres/icosahedrons!**) + scattered petals drifting across the wet bluestone paving & water.
  - **Oil-Paper Umbrella Pedestrians (`油纸伞行人`)**: Proportioned miniature walkers along the flagstone alley & stone bridge carrying delicate ribbed oiled-paper umbrellas (warm bamboo-cream, pale celadon, muted vermilion).

### TIER -1 (`-10m` · 穿湖盾构地铁站台与古今地基剖层)
- Framed by a crystal-clear anti-reflective Fresnel acrylic cutaway (`transmission: 0`, `depthWrite: false`) on a dark-ebony & brushed-brass exhibition plinth.
- **Unobstructed Suzhou-Style Subterranean Metro (`穿湖地铁 · 平江路站`)**:
  - Tunnel ribs hug ONLY the back wall & ceiling (stopping cleanly at the top-front cutaway lip — ZERO occlusion of train or signage!).
  - Refined Suzhou-aesthetic station interior: pale celadon-white tiled walls accented by dark-wood-inspired geometric window-frame motifs, crisp calibrated Chinese signboards (`平江路站 · PINGJIANG RD.`, `苏州轨交 · 换乘高架高铁`), louvered ceiling light coves (zero whiteout), yellow tactile paving (`盲道`), benches, commuters, and an articulated **white-and-emerald Suzhou Metro train** with aerodynamic nose & recessed lit cabins smoothly gliding in and out!
- **Ancient vs. Modern Geological Foundation Cutaway (`古木桩地基 × 现代盾构管片`)**:
  - Right cutaway section cleanly contrasts the **ancient Song/Ming-style submerged wooden pile foundation (`传统松木桩基础`)** supporting the stone canal embankment directly beside concrete shield-tunnel segments (`盾构管片`) and layered Jiangnan silt/clay/water-table strata!

---

## 2. Interactive Controls, Three Climates & 3-Tier Explode CAD View
- **Top-left minimal museum header**: `JIANGNAN FUXING RAIL · 1:150 INK-WASH CUTAWAY` / `复兴号穿江南 · 姑苏雨巷与穿湖地铁` + live 3-tier telemetry (`+13m 复兴号 350 km/h`, `0m 平江水巷`, `-10m 穿湖地铁`).
- **Top-right pills (`Key 3` / clickable)**: 3 Painterly Jiangnan Climates:
  1. `江南烟雨` (Misty Jiangnan Rain Evening — **Default Hero Mood**! Ink-wash blue-grey mist, fine slanted silver rain, raindrop canal ripples, warm honey-gold windows & paper lanterns reflecting in the dark-jade canal)
  2. `春水晴昼` (Warm Spring Sunlight — luminous misty celadon-sky morning, bright white walls & charcoal tiles, sunlit weeping willows & pink peach blossoms, sparkling Fuxing high-speed train)
  3. `姑苏瑞雪` (Jiangnan Snow Dusk — gentle snowflakes, delicate matte snow dusting the black `小青瓦` roofs, stone arch bridge & willow branches, warm tea-house windows, **strictly ZERO bloom whiteout**!)
  Plus `[M] 江南原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 姑苏全景` (`Hero`: 3/4 museum framing showing Fuxing viaduct + white-wall canal town & arch bridge + unobstructed cutaway Suzhou metro & timber pilings cleanly above bottom dock)
  - `2 雨巷拱桥特写` (`Detail`: intimate canal-side close-up framing the awning boat gliding under the stone arch bridge, oil-paper umbrella walkers, glowing `平江茶楼` recessed interior, weeping willow fronds, and the Fuxing bullet train streaking overhead!)
  - `4 三层剖面拆解` (`Explode`: smooth vertical separation of Tier +1 Fuxing Viaduct, Tier 0 Suzhou Water-Town Canal, and Tier -1 Cross-Lake Metro & Ancient Pilings along pale-gold technical axes with **8 crisp Chinese CAD callout cards**, 4 left + 4 right, **0 overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 古今三层交汇` (triggers synchronized peak convergence: Fuxing CR400AF flashes across the viaduct, awning boats glide beneath the arch bridge, and Suzhou Metro glides into `平江路站` simultaneously!)

---

## 3. Warm Organic Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: soft Jiangnan rain on black tiles + gentle pentatonic guqin & bamboo-flute/felt-piano motif + quiet paddle-in-water lapping + smooth distant high-speed rail aerodynamic whoosh + soft metro chime (`RMS ~0.12–0.15`, `Peak <= 0.85`, poetic and clean — zero harsh noise or eerie sweeps).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, restrained ink-wash palette with zero blown-out whiteout highlights in snow or sunlit white walls! Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'rain' | 'spring' | 'snow', exploded?: boolean, convergence?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, convergence, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 climates + Canal Bridge Close-Up + Subway & Pilings Cutaway + 3-Tier Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
