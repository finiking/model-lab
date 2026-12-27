# Song Rainbow Bridge & West Lake

> **汴京虹桥与西湖烟雨 · 宋式贯木拱桥力学解剖** · `2026-12-04` · Same-prompt comparison (同题横评)

![Song Rainbow Bridge & West Lake](../../previews/west-lake.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#west-lake:split) · [中文实测台](https://lab.finiyang.com/#west-lake:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2128776772669866026

## Overview

- **EN**: Astra builds a 626 KB Architecture in Scrolls exhibit with 1.25 million triangles: a nail-free woven-timber Rainbow Bridge, candlelit Song teahouse, weeping willows and a hinged-mast merchant boat, isolating the 20,000 mm timber arch in exploded blueprint view. Neon finished fourteen minutes earlier in misty Song-scroll rain with lake ripples, boat wakes, a dramatic under-arch mast pass and eight bilingual structural callouts.
- **ZH**: 同一份宋代汴京虹桥与西湖烟雨 1:100 贯木拱桥规格书，一轮直出同台实测 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 主动搭出「营造图志 · ARCHITECTURE IN SCROLLS」宋韵数字展陈馆，在 626 KB 里堆出 125 万三角面的编木虹桥、临水酒肆茶坊、垂柳繁花与可倾倒桅杆客船，拆解态直接把整座无钉虹桥隔离到暗底工程图桌并标出 20,000 mm 净跨尺寸；Neon 快了 14 分钟完赛，烟雨青绿湖面涟漪、客船尾迹与拱腹特写极有宋画意境，8 张双语力学卡详实直观。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 47m 50s | 626 KB | [`astra/`](./astra/) (13 files) | [Play EN](https://lab.finiyang.com/en/#west-lake) · [中文](https://lab.finiyang.com/#west-lake) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 33m 26s | 685 KB | [`neon/`](./neon/) (14 files) | [Play EN](https://lab.finiyang.com/en/#west-lake:neon) · [中文](https://lab.finiyang.com/#west-lake:neon) |

## Original Prompt

```text
# SONG RAINBOW BRIDGE & WEST LAKE // 汴京虹桥与西湖烟雨 · 宋式贯木拱桥力学解剖

Build a museum-grade, standalone interactive 3D Song-dynasty architectural & structural-mechanics diorama (**1:100 scale**) uniting **two iconic Song-dynasty wonders on one poetic lakeside plinth**: the nail-free interlocking **Song Woven-Timber Rainbow Arch Bridge (`宋式贯木虹桥` — *Along the River During the Qingming Festival* mechanics)** spanning a misty celadon **West Lake / Bianhe Canal (`西湖烟雨水道`)**, paired with **Song-style timber teahouses (`临水茶肆与酒楼`), a passing Song wooden merchant ship lowering its mast (`倒桅过桥客船`), weeping willows & lotus blossoms, and a clean structural cutaway of the bridge's stone abutment & timber pile foundation (`桥台木桩基础`) below** (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D Song-painting silk/wood/water textures, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Authentic Song-Dynasty Nail-Free Woven Timber Arch & Lakeside Life (60+ Distinct Procedural Assemblies)
### HERO CENTERPIECE (`宋式贯木拱虹桥 · 无钉无铆双系统编木拱`)
- **True Woven-Timber Arch Substructure (`贯木拱力学骨架`)**:
  - Engineered with real Song-dynasty **two-system interlocking polygonal timber arches (`三节苗 + 五节苗双拱编织`)**: distinct System-A longitudinal main arch timbers (warm cedar-ochre) woven seamlessly through System-B secondary crossing timbers (warm walnut-umber) locked together ONLY by transverse cross-beams (`牛头/横穿木`) and mortise-and-tenon notches — **ZERO metal nails or central river piers**!
  - Topped with curved timber deck planking (`桥面木板`), carved vermilion-and-natural-wood Song railings (`鹅颈靠背栏杆`), lively miniature Song market stalls & umbrellas along the bridge approaches, and Song scholars & pedestrians crossing overhead!
- **Passing Song Merchant Ship (`倒桅过桥大客船`)**:
  - Finely sculpted wooden Song cargo/pleasure vessel with bamboo-woven cabin roof, glowing bow lantern, rowing oarsmen, and a **mechanically articulated hinged wooden mast (`可倾倒主桅杆`)** that smoothly lowers as the vessel glides under the Rainbow Bridge's soaring woven-timber arch (and raises back up once clear, leaving a gentle V-shaped GLSL water wake)!

### LAKESIDE SONG ARCHITECTURE & WEST LAKE MIST (`临水茶肆、西湖断桥意境与残荷垂柳`)
- **Song-Dynasty Waterside Teahouse & Pavilion (`十千脚店 / 临水茶坊`)**:
  - Authentic Song-dynasty architectural proportions (restrained celadon-grey ribbed ceramic roof tiles `筒板瓦`, graceful slender upturned eaves `举折平缓`, warm unpainted cedar timber posts, paper-lattice folding doors `格子门`, recessed warm candlelit 3D tea-table interior, swaying blue-and-white cloth wine banner `茶酒旗`, and glowing silk palace lanterns).
- **Misty Celadon Water & Botanical Grace (`西湖水色、垂柳与荷塘`)**:
  - Custom GLSL Song ink-and-celadon lake water shader with delicate raindrop ripples, soft mirror reflections of the woven bridge arch & warm teahouse lanterns, floating lotus leaves & pale pink blossoms, **GPU-instanced weeping willow fronds & blooming plum branches** (delicate alpha-cutout foliage — strictly ZERO chunky green spheres!), plus distant misty layered Song-painting mountains (`青绿远山`) framing the horizon.
- **Cutaway Bridge Abutment & Submerged Foundation (`石砌桥台与松木桩剖面`)**:
  - Mounted on a dark-rosewood & brushed-brass museum exhibition plinth with a clean cross-section cutaway at the embankment showing how the massive angled timber arch thrusts transfer cleanly into **stepped granite abutments (`石砌桥台`)** anchored by driven Song submerged timber pilings (`水下木桩基础`)!

---

## 2. Interactive Controls, Three Song-Painting Climates & Woven-Arch Explode CAD View
- **Top-left minimal museum header**: `SONG RAINBOW BRIDGE · 1:100 TIMBER ARCH MECHANICS` / `汴京虹桥与西湖烟雨 · 宋式贯木拱桥` + live telemetry (span `20m`, nails `0`, timber systems `三节苗 × 五节苗`, active climate).
- **Top-right pills (`Key 3` / clickable)**: 3 Restrained Song-Painting Atmospheres:
  1. `西湖烟雨` (Misty Song Rain Twilight — **Default Hero Mood**! Soft celadon-indigo Song-scroll mist, fine silver rain, raindrop lake ripples, warm candlelit teahouse & lantern reflections under the soaring woven-timber arch — strictly ZERO bloom whiteout!)
  2. `清明晴光` (Warm Song Scroll Morning — luminous pale rice-paper & jade-gold daylight illuminating every interlocking cedar & walnut beam of the woven arch, crisp willow reflections & fluttering banners)
  3. `断桥残雪` (West Lake Snow Dusk — gentle snowflakes dusting the grey ceramic roof tiles, timber bridge railings, stone steps & willow branches against glowing amber teahouse windows, **strictly ZERO bloom whiteout**!)
  Plus `[M] 宋韵原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 虹桥全景` (`Hero`: poetic 3/4 Song-scroll museum framing showcasing the woven-timber Rainbow Bridge, approaching Song ship, waterside teahouse, weeping willows, and cutaway foundation cleanly above bottom dock)
  - `2 编木拱与过桥特写` (`Detail`: dramatic low water-level close-up peering straight beneath the woven-timber arch belly as the Song boat lowers its mast to glide underneath, exposing every interlocking `三节苗 / 五节苗` timber joint!)
  - `4 贯木拱力学拆解` (`Explode`: signature structural-engineering explode lifting the Bridge Deck & Railings upward, separating **System-A (`三节苗` 3-beam arch)** and **System-B (`五节苗` 5-beam arch)** cleanly apart from the transverse `横穿木` lock-beams along pale-gold force axes with **8 crisp Chinese Song-architecture CAD callout cards**, 4 left + 4 right, **0 card overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 倒桅过桥演示` (triggers synchronized Song-scroll climax: the merchant ship glides forward, smoothly folds its mast down to clear the Rainbow Bridge arch, lantern reflections ripple across the lake, and force-flow lines briefly pulse through the interlocking beams!)

---

## 3. Poetic Song-Dynasty Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: soft lake rain & gentle water lapping against wooden boat hulls + graceful Song-style pentatonic guqin (`古琴`) & xiao bamboo flute (`洞箫`) + warm felt-piano motif + subtle dry wooden timber creak when the woven arch explodes (`RMS ~0.12–0.15`, `Peak <= 0.85`, lyrical and refined — zero harsh noise or eerie synth sweeps).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, restrained Song-painting palette with ZERO whiteout in `清明晴光` or `断桥残雪`! Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'rain' | 'morning' | 'snow', exploded?: boolean, explodeProgress?: number, boatPass?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 climates + Under-Arch Boat Close-Up + 100% Woven-Arch Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
