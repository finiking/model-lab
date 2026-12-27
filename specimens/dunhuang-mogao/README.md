# Mogao Nine-Story Pavilion

> **敦煌莫高窟 · 九层楼与大佛崖窟剖面** · `2026-12-01` · Same-prompt comparison (同题横评)

![Mogao Nine-Story Pavilion](../../previews/dunhuang-mogao.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#dunhuang-mogao:split) · [中文实测台](https://lab.finiyang.com/#dunhuang-mogao:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2127679677888401629

## Overview

- **EN**: Astra builds a 595 KB Grotto Archive with 845,000 triangles: a weathered sandstone cliff, Silk Road camel caravan, Crescent Spring and a 35.5-meter Maitreya Buddha revealed inside Cave 96. Neon finished nearly fourteen minutes earlier, flooding the cliff with desert sunset light, autumn poplars, volumetric beams and eight annotated construction cards.
- **ZH**: 同一份敦煌莫高窟第 96 窟 1:100 崖壁剖面规格书，1-Pass 同台实测 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 主动搭出「石窟建筑档案」数字展陈馆，在 595 KB 里堆出 84.5 万三角面的风化砂岩、九重琉璃飞檐、丝路驼队、月牙泉与彩塑北大像，拆解态直接把整座九层楼向前抽离；Neon 快了近 14 分钟完赛，大漠落日金橙天光、体积光束、金秋胡杨与 8 张详尽石窟营造说明卡极有纪录片大片感。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 92m 48s | 595 KB | [`astra/`](./astra/) (15 files) | [Play EN](https://lab.finiyang.com/en/#dunhuang-mogao) · [中文](https://lab.finiyang.com/#dunhuang-mogao) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 79m 03s | 680 KB | [`neon/`](./neon/) (15 files) | [Play EN](https://lab.finiyang.com/en/#dunhuang-mogao:neon) · [中文](https://lab.finiyang.com/#dunhuang-mogao:neon) |

## Original Prompt

```text
# DUNHUANG MOGAO NINE-STORY PAVILION // 敦煌莫高窟 · 九层楼与大佛崖窟剖面

Build a museum-grade, standalone interactive 3D architectural & archaeological cliff-cutaway diorama (**1:100 scale**) of **Dunhuang Mogao Caves Cave 96 — the iconic Nine-Story Pavilion (`敦煌莫高窟九层楼`)** anchored against the sculpted sandstone face of Mingsha Cliff (`鸣沙山崖壁`), engineered with a **crystal-clear vertical rock-face cutaway revealing the 35.5-meter Tang-dynasty Maitreya Buddha (`北大像`), richly painted Flying Apsaras ceiling murals (`飞天藻井`), multi-level wooden cliff walkways (`栈道`), and desert oasis (`月牙泉`) below** (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D mural/silk textures, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Authentic Cliff-Face Architecture & Grotto Cutaway (60+ Distinct Procedural Assemblies)
### FRONT & CLIFF EXTERIOR (`九层楼依山木构与鸣沙山崖体`)
- **Sculpted Layered Desert Sandstone Cliff (`鸣沙山砂岩崖体`)**:
  - Stratified warm ochre, terracotta-sand, and weathered conglomerate rock strata rising dramatically from a dark-walnut & inlaid-brass museum exhibition plinth, perforated with flanking smaller cave portals (`千佛洞窟群`) linked by timber cliffside plank walkways (`木构栈道`), railings, and stone staircases.
- **Iconic Nine-Story Tang/Qing Wooden Cliff Pagoda (`莫高窟九层楼`)**:
  - Nine ascending, tapering vermilion-and-ochre wooden facade tiers clinging cleanly to the cliff recess, with sweeping concave upturned flying eaves (`飞檐翘角`), **GPU-instanced ribbed dark-cyan/charcoal ceramic roof tiles (`筒瓦`)**, gilded corner wind-bells (`风铎`) gently swaying, multi-tiered `斗拱` eave brackets, vermilion lattice doors, painted timber beams, and a crowning gilded bronze finial (`鎏金宝顶`) with ornamental chains.
- **Desert Foreground & Crescent Spring Accent (`大漠沙丘与绿洲白杨`)**:
  - Wind-rippled desert sand dunes at the cliff base, a crystal-clear custom GLSL **oasis stream/spring (`月牙泉水脉`)** reflecting the golden eaves, gnarled desert poplar trees (`胡杨`) with **GPU-instanced delicate alpha-cutout golden leaf clusters** (strictly ZERO chunky low-poly spheres!), miniature Silk Road pilgrims/scholars, and warm hanging temple lanterns.

### VERTICAL CLIFF CUTAWAY INTERIOR (`崖体剖面 · 35 米弥勒大佛与飞天藻井`)
- Framed along the clean side/front cutaway cross-section (unobstructed museum sightline — NO structural wall blocking the Buddha!):
- **Colossal Tang Maitreya Buddha (`35.5米彩塑弥勒大佛 · 北大像`)**:
  - Sculpted serene seated monumental Buddha figure inside the lofty multi-story rock chamber (graceful draped crimson-ochre & mineral-azurite robes, calm gilded-ochre face, `肉髻` ushnisha, expressive seated posture resting on a lotus throne `莲花须弥座`, softly illuminated by warm recessed grotto butter-lamps & angled shafts of desert sunlight piercing through the Nine-Story Pavilion's upper windows!).
- **Painted Cave Murals & Caisson Ceiling (`敦煌壁画与飞天藻井`)**:
  - Custom high-resolution Canvas2D procedural Dunhuang mineral-pigment murals lining the grotto walls and recessed stepped caisson ceiling (`覆斗顶藻井` — mineral azurite `#2D5873`, malachite, ochre, cinnabar, and tarnished gold leaf depicting stylized lotus mandalas, cloud ribbons, and graceful Flying Apsaras `飞天` silhouettes), lit warmly so every mural reads like an authentic museum preservation cavern!
- **Interior Timber Mezzanine Galleries (`窟内木构观佛回廊`)**:
  - Multi-story wooden staircases and viewing balconies hugging the rock chamber walls around the colossal Buddha, linked directly to the Nine-Story Pavilion's front facade!

---

## 2. Interactive Controls, Three Desert Climates & Architectural Cutaway Explode
- **Top-left minimal museum header**: `DUNHUANG MOGAO CAVE 96 · 1:100 GROTTO ARCHITECTURE` / `敦煌莫高窟 · 九层楼与大佛崖窟剖面` + live telemetry (cliff height `45m`, Buddha height `35.5m`, active climate).
- **Top-right pills (`Key 3` / clickable)**: 3 Iconic Hexi Corridor Atmospheres:
  1. `大漠落日` (Golden Silk Road Sunset — **Default Hero Mood**! Warm amber-rose desert twilight bathing the sandstone cliff & nine-story eaves, warm glowing grotto interior & golden sunlight shafts illuminating the Maitreya Buddha — strictly ZERO bloom whiteout!)
  2. `沙暴月夜` (Moonlit Desert Night & Drifting Sand — deep indigo starry Gobi night sky, crescent moon, fine wind-blown sand wisps & glowing amber temple lanterns lighting up the nine stories and Buddha cavern)
  3. `敦煌飞雪` (Rare Desert Snowfall — delicate drifting snowflakes dusting the upturned eaves, sandstone ledges & poplar branches against crisp amber grotto warmth, **strictly ZERO bloom whiteout**!)
  Plus `[M] 丝路原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 崖窟全景` (`Hero`: dramatic 3/4 museum framing showing Nine-Story Pavilion facade, layered cliff caves, cutaway Maitreya Buddha interior, and desert oasis cleanly above bottom dock)
  - `2 大佛藻井特写` (`Detail`: intimate cutaway close-up peering straight into the candlelit rock chamber, framing the colossal Maitreya Buddha, painted Flying Apsaras murals, stepped `藻井` ceiling, and timber mezzanine!)
  - `4 崖窟工程拆解` (`Explode`: smooth horizontal & vertical engineering separation pulling the Nine-Story Pavilion timber facade forward from the cliff, lifting the stepped `藻井` roof strata, separating the cliffside walkways, and exposing the colossal Buddha & structural rock-anchor beams along warm gold technical axes with **8 crisp Chinese CAD callout cards**, 4 left + 4 right, **0 card overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 佛窟光影巡礼` (triggers synchronized ceremonial light sweep: desert sunbeam shifts across the Buddha's face, temple wind-bells sway, grotto lamps shimmer, and golden dust motes drift through the shaft!)

---

## 3. Warm Organic Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: soft Gobi desert breeze + resonant Dunhuang pentatonic pipa & warm reed/felt-piano motif + delicate metallic eave wind-bell chimes (`风铎`) + gentle deep temple wooden bell resonance (`RMS ~0.12–0.15`, `Peak <= 0.85`, warm and serene — zero harsh hiss or creepy synth sweeps).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, zero blown-out whiteout highlights across all 3 climates. Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'sunset' | 'night' | 'snow', exploded?: boolean, explodeProgress?: number, ceremony?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 climates + Grotto Buddha Close-Up + 100% Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
