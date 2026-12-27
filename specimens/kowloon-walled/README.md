# Kowloon Walled City

> **九龙城寨 · 立体迷宫与启德低空客机** · `2026-12-05` · Same-prompt comparison (同题横评)

![Kowloon Walled City](../../previews/kowloon-walled.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#kowloon-walled:split) · [中文实测台](https://lab.finiyang.com/#kowloon-walled:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2129047851720474944

## Overview

- **EN**: Astra builds a 595 KB STRATA Urban Section Archive with 521,000 triangles: hyper-dense iron-caged apartment towers, crisp traditional Cantonese neon signs, a street-level roast-meat alley and a retro wide-body jetliner banking low over the rooftop antennas. Neon finished thirty-one minutes earlier in driving Hong Kong rain with sixteen legible neon signs, blazing landing-light beams and eight tiered architectural callouts.
- **ZH**: 同一份八十年代香港九龙城寨 1:150 立体迷宫与启德低空客机规格书，一轮直出同台实测 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 主动搭出「STRATA · 城市剖面档案」展陈系统，在 595 KB 里堆出 52.1 万三角面的高密度铁笼高楼、繁体粤语霓虹招牌（龍城叉燒 / 牙醫診所 / 跌打醫館 / 茶餐廳 / 麻雀館）、龙津路烧腊档与低空侧飞的复古涂装 747 客机；Neon 仅用 20 分 56 秒完赛（快了 31 分钟），暴雨倾盆下 16 块超清晰港式霓虹招牌、射穿雨幕的着陆灯锥与 8 张分阶剖面标注张力极强。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 52m 11s | 595 KB | [`astra/`](./astra/) (12 files) | [Play EN](https://lab.finiyang.com/en/#kowloon-walled) · [中文](https://lab.finiyang.com/#kowloon-walled) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 20m 56s | 695 KB | [`neon/`](./neon/) (15 files) | [Play EN](https://lab.finiyang.com/en/#kowloon-walled:neon) · [中文](https://lab.finiyang.com/#kowloon-walled:neon) |

## Original Prompt

```text
# KOWLOON WALLED CITY // 九龙城寨 · 立体迷宫与启德低空客机

Build a museum-grade, standalone interactive 3D Hong Kong urban-archaeology vertical cutaway diorama (**1:150 scale**) of **1980s Kowloon Walled City (`九龙城寨`)** — the legendary hyper-dense labyrinthine vertical megastructure — uniting **stacked concrete apartment towers wrapped in rusted iron balcony cages (`铁笼阳台`), glowing vertical neon signboards (`港式霓虹招牌`), dripping interior lightwell alleys (`天光竖井与滴水暗巷`), rooftop TV-antenna forests (`屋顶天线丛林`), and a wide-body Kai Tak Approach Jetliner (`启德机场低空宽体客机`) roaring just meters above the rooftops** (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D Cantonese neon signage & weathered plaster textures, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Three-Tier Vertical Hyper-Dense Hong Kong Cutaway (60+ Distinct Procedural Assemblies)
### TIER +1 (`Sky & Rooftops · 启德低空进近客机与天台天线森林`)
- **Kai Tak Low-Altitude Wide-Body Jetliner (`启德机场 13 跑道低空客机`)**:
  - Sleek sculpted 1980s wide-body airliner (tapered fuselage, swept wings, 4 underwing turbofan engines, classic retro emerald-white-gold Hong Kong livery stripe, glowing wingtip red/green strobes, warm landing lights, and subtle volumetric humid-air wingtip condensation trails) banking cleanly on final approach just meters above the Walled City rooftops!
- **Rooftop Labyrinth (`九龙城寨天台`)**:
  - Irregular terraced concrete roofs jammed with **galvanized water tanks (`天台水箱`)**, corrugated tin illegal penthouses (`天台铁皮屋`), dense **TV aerial/antenna forests (`鱼骨天线阵`)**, fluttering laundry lines (`晾衣绳`), pigeon coops, and rooftop children watching the jet pass overhead!

### TIER 0 (`Upper & Mid Towers · 铁笼阳台、霓虹招牌与中庭天光竖井`)
- **Interlocking Concrete Slab Towers (`十余栋无缝拼接高楼`)**:
  - Weathered rain-streaked concrete blocks of uneven 10–14 story heights fused shoulder-to-shoulder on an obsidian-and-brushed-brass museum exhibition plinth, clad with **GPU-instanced rusted iron window cages (`花笼/铁笼阳台`)**, dripping AC condenser units (`窗式冷气机`), tangled bundles of black power cables & PVC drainage pipes, and **crisp glowing Cantonese vertical neon signs** (`牙医诊所`, `龙城叉烧`, `跌打医馆`, `大排档`, `麻雀馆`, `茶餐厅`, `理发厅`, `押` — warm vermilion, jade green, amber gold, restrained cyan; carefully calibrated luminance so ZERO signs blow out to solid white!).
- **Central Interior Lightwell Cutaway (`中庭天井与横跨天桥`)**:
  - Front-and-side architectural cross-section cleanly slices open the vertical heart of the Walled City, revealing **narrow crisscrossing pedestrian skybridges (`空中走廊`)**, warm glowing recessed apartment rooms (miniature tables, bunk beds, fluorescent tubes, mahjong tables), exposed winding concrete stairwells, and the historic tiled **Tin Hau Temple courtyard (`城寨天后古庙`)** tucked miraculously at the bottom of the vertical canyon!

### TIER -1 (`Ground Alley & Sub-Utility Cutaway · 滴水霓虹暗巷与市政水管剖层`)
- **Neon-Lit Wet Ground Alley (`龙津路滴水暗巷`)**:
  - Custom GLSL **wet reflective puddle pavement** mirroring the hanging neon signs and warm shopfront fluorescent glow: real 3D recessed **「龙城叉烧烧腊档」** (hanging roast ducks, warm glass cabinet, tiled counter), **「无牌牙医诊所」** (glowing green-white window, vintage sign), steaming fishball noodle cart, red plastic stools, and pedestrians holding clear umbrellas beneath dripping overhead water pipes!
- **Subterranean Pipe & Foundation Cutaway (`地下乱搭给排水管网剖面`)**:
  - Framed along the clean acrylic cutaway base (`transmission: 0`, `depthWrite: false`), revealing the chaotic tangled matrix of rusted iron municipal water mains, illegal tap-off booster pipes, stone Qing-dynasty fortress wall remnants (`清代九龙寨城残墙基石`), and storm drainage channels beneath the concrete slabs!

---

## 2. Interactive Controls, Three Hong Kong Climates & 3-Tier Explode CAD View
- **Top-left minimal museum header**: `KOWLOON WALLED CITY · 1:150 URBAN LABYRINTH CUTAWAY` / `九龙城寨 · 立体迷宫与启德客机` + live telemetry (density `125 万/km²`, approach altitude `18m`, active weather).
- **Top-right pills (`Key 3` / clickable)**: 3 Iconic 1980s Hong Kong Atmospheres:
  1. `霓虹雨夜` (Humid Neon Rain Night — **Default Hero Mood**! Deep subtropical rain night, fine slanted rain, shimmering wet-alley reflections of jade/vermilion Cantonese neon signs, warm fluorescent apartment interiors, jetliner landing lights piercing the mist — strictly ZERO bloom whiteout!)
  2. `维港暮霞` (Golden Humid Dusk — warm amber-magenta Hong Kong sunset slicing diagonally down the concrete canyons & antenna roofs, casting dramatic long shadows across the iron cages)
  3. `台风骤雨` (Signal-8 Typhoon Squall — driving diagonal rain streaks, swaying hanging neon signs & laundry lines, flickering alley fluorescent tube, dramatic jetliner go-around beacon sweep, **strictly ZERO bloom whiteout**!)
  Plus `[M] 城寨原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 城寨全景` (`Hero`: iconic 3/4 museum framing showcasing the banking Kai Tak jetliner + rooftop antenna forest + neon-wrapped vertical towers + sliced lightwell + wet ground alley & pipe foundation cleanly above bottom dock)
  - `2 暗巷与客机特写` (`Detail`: dramatic street-canyon upward/cross-section close-up peering straight into the neon-lit wet alley, glowing `龙城叉烧` & `牙医诊所` recessed interiors, crisscrossing skybridges, and the wide-body jetliner skimming the rooftops above!)
  - `4 立体迷宫拆解` (`Explode`: smooth vertical & radial architectural separation lifting the Kai Tak Flight Corridor & Rooftop Layer, separating the Front Neon Facade Shell, exposing the Central Lightwell & Skybridges, and revealing the Qing Wall & Subterranean Pipe Matrix along amber-cyan technical axes with **8 crisp Chinese architectural CAD callout cards**, 4 left + 4 right, **0 card overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 启德客机掠顶` (triggers signature Kai Tak 13-runway flyover event: wide-body jetliner swoops low across the rooftop antennas with glowing landing lights & wingtip vapor trails, laundry & signs sway in wake turbulence, alley lights briefly flicker!)

---

## 3. Authentic 1980s Hong Kong Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: soft subtropical rain patter on corrugated tin roofs + warm nostalgic Cantonese cinematic synth/electric-piano chord bed + quiet dripping pipes & distant harbor horn + smooth aerodynamic turbofan flyover whoosh when `Space` triggers (`RMS ~0.12–0.15`, `Peak <= 0.85`, atmospheric and clean — zero harsh distortion or piercing screeches).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, carefully capped neon emissive values so text on every Cantonese sign remains razor-legible with zero whiteout! Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'rain' | 'dusk' | 'typhoon', exploded?: boolean, explodeProgress?: number, flyover?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 climates + Alley & Jetliner Close-Up + 100% Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
