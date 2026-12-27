# Xuankong Hanging Temple

> **恒山悬空寺 · 绝壁插梁木构力学解剖** · `2026-12-03` · Same-prompt comparison (同题横评)

![Xuankong Hanging Temple](../../previews/xuankong-temple.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#xuankong-temple:split) · [中文实测台](https://lab.finiyang.com/#xuankong-temple:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2128430165277511744

## Overview

- **EN**: Astra builds a 570 KB Cliff Mechanics gallery with 806,000 triangles: the stratified Jinlong Gorge cliff, crimson Zhuangguan rock inscription, an A–A cantilever diagram, and 27 rock-embedded hemlock beams pulled cleanly out of their wall sockets in exploded view. Neon finished fifteen minutes earlier under a dramatic overhanging cliff canopy, illuminating the South Pavilion and Three Religions Hall with glowing crimson lanterns and eight structural callouts.
- **ZH**: 同一份山西浑源恒山悬空寺 1:100 绝壁插梁木构规格书，一轮直出同台实测 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 主动搭出「CLIFF MECHANICS · 中国古建力学图志」数字展陈馆，在 570 KB 里堆出 80.6 万三角面的风化金龙峡绝壁、朱红「壮观」摩崖石刻、左下角 A-A 飞梁受力剖面图与悬空楼阁，拆解态直接把整座悬空寺连同 27 根飞梁水平抽出绝壁梁孔；Neon 快了 15 分钟完赛，大挑檐悬岩庇护、暖红宫灯映照的「南楼 / 三教殿」与 8 张详尽力学注释卡氛围感极强。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 41m 37s | 570 KB | [`astra/`](./astra/) (11 files) | [Play EN](https://lab.finiyang.com/en/#xuankong-temple) · [中文](https://lab.finiyang.com/#xuankong-temple) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 26m 28s | 665 KB | [`neon/`](./neon/) (13 files) | [Play EN](https://lab.finiyang.com/en/#xuankong-temple:neon) · [中文](https://lab.finiyang.com/#xuankong-temple:neon) |

## Original Prompt

```text
# XUANKONG CLIFF MONASTERY // 恒山悬空寺 · 绝壁插梁木构力学解剖

Build a museum-grade, standalone interactive 3D architectural & structural-mechanics cutaway diorama (**1:100 vertical canyon scale**) of **Hanging Temple of Mount Heng (`山西浑源 · 恒山悬空寺`)** suspended halfway up the sheer vertical dark-ochre cliff wall of Jinlong Gorge (`金龙峡绝壁`), engineered to showcase **China's 1,500-year-old nail-free cantilevered cliff-beam physics (`半插飞梁为基 · 27 根铁杉悬臂插梁`)**, delicate cliffside plank walkways (`凌空栈道`), multi-tier pavilions (`三教殿 / 南北楼`), and flowing gorge stream & cloud sea below (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D textures, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Sheer Vertical Gorge & Cantilevered Timber Engineering (60+ Distinct Assemblies)
### SHEER CLIFF & CANYON GORGE (`金龙峡垂直绝壁与翠屏峰溪流`)
- **Towering Overhanging Cliff Wall (`绝壁岩体`)**:
  - Dramatic vertical stratified dark-ochre, iron-grey, and weathered limestone cliff wall rising high above a dark-walnut & brushed-brass museum plinth, with a natural **upper overhanging rock canopy (`天然岩檐遮蔽`)** sheltering the monastery below, plus carved cliff calligraphy (`壮观` in crisp cinnabar-carved stone characters!).
  - **27 Authentic Carved Rock Sockets (`凿壁梁孔`)**: Real recessed sockets cut into the cliff face receiving the monastery's cantilevered hemlock crossbeams (`铁杉飞梁`) — clearly visible and illuminated with subtle engineering force lines when **Explode Mode (`Key 4`)** pulls the temple outward from the rock!
- **Gorge Stream, Mountain Pines & Drifting Cloud Sea (`峡谷碧溪与云海苍松`)**:
  - Custom GLSL jade-slate canyon river winding through boulders at the gorge floor with soft reflections of the suspended lanterns above, gnarled cliffside Shanxi pines clinging to rock crevices (**GPU-instanced delicate alpha-cutout pine needle clusters**, ZERO chunky low-poly spheres!), and translucent drifting canyon mist layers sliding slowly below the pavilions.

### SUSPENDED MULTI-TIER MONASTERY (`悬空寺南北楼 · 三教殿 · 凌空栈道`)
- **Cantilevered Hemlock Beams & Slender Stilts (`27 根半插飞梁 + 纤细立木`)**:
  - Deep horizontal timber crossbeams anchored straight into the rock wall, paired with the temple's famous ultra-slender vertical wooden support columns (`立木`) braced beneath the floor deck — engineered as separate mechanical assemblies so Explode Mode clearly distinguishes the primary rock-cantilever load path from the auxiliary vertical props!
- **North Pavilion, South Pavilion & Suspended Connecting Bridges (`南楼 · 北楼 · 长线栈道`)**:
  - Asymmetric staggered three-story crimson-and-gold timber pavilions hugging the concave cliff contour, connected by narrow suspended wooden plank bridges (`凌空栈道`) with carved crimson railings.
  - **GPU-instanced 3D ribbed dark-grey/glazed Chinese roof tiles (`小青瓦 / 琉璃脊`)**, sweeping upturned flying eaves (`飞檐翘角`), layered `斗拱` brackets, warm recessed glowing lattice interiors (`三教殿` shrine silhouettes inside), swaying crimson temple lanterns, and gilded roof finials.

---

## 2. Interactive Controls, Three Mountain Climates & Horizontal Cliff-Pull Explode
- **Top-left minimal museum header**: `XUANKONG HANGING TEMPLE · 1:100 CLIFF MECHANICS` / `恒山悬空寺 · 绝壁插梁木构解剖` + live structural telemetry (altitude `50m`, cantilevered beams `27`, active climate).
- **Top-right pills (`Key 3` / clickable)**: 3 Dramatic Hengshan Mountain Climates:
  1. `云海暮光` (Golden Canyon Cloud-Sea Dusk — **Default Hero Mood**! Warm amber sunset raking across the sheer ochre cliff & crimson pavilions while cool indigo-silver cloud wisps drift through the gorge below — strictly ZERO bloom whiteout!)
  2. `绝壁飞雪` (Winter Cliff Snow — drifting snowflakes settling delicately on the upturned tiles, cliff ledges & pine boughs against glowing warm amber temple lanterns, **strictly ZERO bloom whiteout**!)
  3. `山岚夜灯` (Lantern Gorge Night — deep blue-black canyon night where glowing crimson-gold lanterns along the suspended walkways illuminate the overhanging rock face & slender stilts dramatically!)
  Plus `[M] 峡谷原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 绝壁全景` (`Hero`: iconic 3/4 vertical architectural framing showing the overhanging cliff, `壮观` inscription, North & South pavilions, slender stilts, and canyon river cleanly above bottom dock)
  - `2 飞梁栈道特写` (`Detail`: vertiginous upward/side architectural close-up right beneath the suspended deck showcasing the rock-embedded hemlock cantilevers, slender vertical stilts, overhanging `斗拱` eaves, glowing temple lanterns, and sheer cliff drop!)
  - `4 悬臂力学拆解` (`Explode`: smooth **horizontal cliff-pull & vertical roof separation** pulling the pavilions & cantilevered crossbeams cleanly outward from the cliff wall sockets along luminous gold tension/compression force axes, with **8 crisp Chinese structural CAD callout cards**, 4 left + 4 right, **0 card overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 受力流线演示` (toggles glowing golden load-transfer pulse traveling from the pavilion roofs down through the 27 cantilevered hemlock beams straight into the cliff sockets + accelerates canyon cloud sea drift!)

---

## 3. Warm Organic Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: serene canyon wind whispering across rock walls + distant jade stream water + resonant Shanxi guqin & felt-piano chords + subtle bronze temple bell & gentle wooden beam resonance during explode (`RMS ~0.12–0.15`, `Peak <= 0.85`, warm and contemplative — zero harsh hiss or creepy synth sweeps).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, zero blown-out whiteout highlights across all 3 climates. Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'dusk' | 'snow' | 'night', exploded?: boolean, explodeProgress?: number, stressFlow?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 climates + Cantilever Beam Close-Up + 100% Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
