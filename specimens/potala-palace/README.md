# Potala Palace

> **布达拉宫 · 日照金山与红白宫堡剖面** · `2026-12-07` · Same-prompt comparison (同题横评)

![Potala Palace](../../previews/potala-palace.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#potala-palace:split) · [中文实测台](https://lab.finiyang.com/#potala-palace:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2129878188310360174

## Overview

- **EN**: Astra builds a 589 KB Highland Atlas exhibit with 599,000 triangles: the granite slopes of Marpo Ri, zigzag pilgrimage stairways, seven gilded Han-Tibetan roofs, painted mandala murals and a turquoise-inlaid Golden Stupa beside tiny red-robed pilgrims. Neon finished sixteen minutes earlier in alpenglow sunrise clouds with a glowing Red Palace stupa cutaway, Twin Deer & Dharma Wheel finials and eight Tibetan architecture callouts.
- **ZH**: 同一份拉萨玛布日山布达拉宫 1:250 藏式宫堡与灵塔殿剖面规格书，一轮直出同台实测 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 主动搭出「Highland Atlas · 高原建筑图志」数字展陈馆，在 589 KB 里堆出 59.9 万三角面的玛布日山岩基、之字形朝圣长阶、七座鎏金歇山金顶、曼荼罗壁画与镶绿松石鎏金灵塔，连雪城白塔和红袍朝圣者都栩栩如生；Neon 快了 16 分钟完赛，玫金日照金山云海、红宫灵塔剖面、双鹿法轮与 8 张详尽藏式营造标注氛围感极强。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 38m 05s | 589 KB | [`astra/`](./astra/) (13 files) | [Play EN](https://lab.finiyang.com/en/#potala-palace) · [中文](https://lab.finiyang.com/#potala-palace) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 21m 55s | 671 KB | [`neon/`](./neon/) (11 files) | [Play EN](https://lab.finiyang.com/en/#potala-palace:neon) · [中文](https://lab.finiyang.com/#potala-palace:neon) |

## Original Prompt

```text
# POTALA PALACE // 布达拉宫 · 日照金山与红白宫堡剖面

Build a museum-grade, standalone interactive 3D Tibetan monumental architecture cutaway diorama (**1:250 scale**) of **Potala Palace (`布达拉宫`)** rising majestically atop **Marpo Ri / Red Hill (`玛布日山`) in Lhasa, Tibet**, uniting **terraced whitewashed White Palace (`白宫`) & ochre-crimson Red Palace (`红宫`) fortress walls, crowning gilded bronze Dharma-wheel roofs (`鎏金金顶与法轮`), sweeping zigzag stone pilgrimage stairways (`之字形白墙阶梯`), wind-fluttering five-color Tibetan prayer flags (`五彩风马旗`), a clean interior cutaway of the Red Palace Golden Stupa Hall (`灵塔殿剖面`), and snow-capped Himalayan peaks & sea of plateau clouds below** (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D Tibetan stonework/frieze/gilt textures, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Monumental Tibetan Mountain-Fortress & Interior Stupa Cutaway (60+ Distinct Procedural Assemblies)
### CROWN & RED PALACE (`顶层红宫、鎏金金顶群与灵塔殿剖面`)
- **The Red Palace (`红宫`)**:
  - Towering trapezoidal inward-sloping (`收分厚墙`) deep-crimson rammed-earth & masonry core rising cleanly from the upper terrace, crowned by dark burgundy-brown willow-twig `边玛草` frieze bands (`白玛草女儿墙`) adorned with gilded bronze roundels (`鎏金铜镜饰`), hundreds of deeply recessed black-framed Tibetan windows with tiered lintels & striped silk sun-awnings (`遮阳彩帷`).
- **Seven Gilded Han-Tibetan Roofs (`鎏金宝顶与歇山金顶群`)**:
  - Richly sculpted swept upturned golden bronze roofs (`鎏金铜瓦歇山顶`) crowned with intricate **Gilded Victory Banners (`胜利幢`)**, **Twin Deer & Dharma Wheel (`双鹿法轮`)**, and gilded ridge ornaments catching warm plateau sunlight!
- **Clean Cutaway of the Golden Stupa & Assembly Hall (`红宫灵塔殿竖切剖面`)**:
  - Framed along the right-front architectural cross-section (clean museum sightline, NO structural wall blocking the interior!): reveals the multi-story crimson-pillared Tibetan timber hall housing a **gilded jewel-inlaid Stupa (`鎏金灵塔`)**, rows of warm flickering **butter lamps (`酥油灯阵`)**, painted ceiling mandala beams, and silk ceremonial banners (`经幡幢`).

### MID-SLOPE WHITE PALACE & ZIGZAG STAIRWAYS (`白宫叠筑、德央厦与之字形石阶`)
- **Terraced White Palace (`白宫建筑群`)**:
  - Stepped cascading tiers of luminous warm lime-white inward-sloping trapezoidal fortress walls hugging the rocky ridges of Marpo Ri, framing the central sunlit courtyard **Deyangshar (`德央厦广场`)**, punctuated by dark-framed windows, golden copper eaves, and the iconic massive whitewashed **zigzag stone pilgrimage ramp (`之字形长阶与扶墙`)** climbing diagonally across the southern rock face!
- **Dynamic Five-Color Prayer Flags (`五彩风马经幡`)**:
  - Custom vertex-shader billowing catenary lines of blue, white, red, green, and yellow prayer flags strung between hill shrines and stone cairns, fluttering authentically in the thin plateau wind!

### BASE ROCK, SHOL VILLAGE & CLOUD SEA (`玛布日山岩体、雪城与雪域云海`)
- **Sculpted Marpo Ri Granite Mountain (`玛布日山岩基`)**:
  - Stratified weathered Himalayan granite cliffs & rocky terraces mounted on a dark-walnut & inlaid-brass museum exhibition plinth, with miniature white-walled **Shol village walls & stupas (`雪城与白塔`)** at the base, tiny red-robed pilgrims & golden-leafed plateau willows (delicate alpha-cutout leaves — ZERO chunky green spheres!), plus a distant halo of snow-dusted Nyenchen Tanglha peaks and a soft drifting **GLSL plateau cloud sea (`高原云海`)**.

---

## 2. Interactive Controls, Three Plateau Climates & Architectural Explode
- **Top-left minimal museum header**: `POTALA PALACE · 1:250 TIBETAN ARCHITECTURE` / `布达拉宫 · 日照金山与红白宫堡` + live telemetry (altitude `3,700m`, height `117m`, active plateau atmosphere).
- **Top-right pills (`Key 3` / clickable)**: 3 Breathtaking Qinghai-Tibet Plateau Atmospheres:
  1. `日照金山` (Alpenglow Golden Sunrise — **Default Hero Mood**! Crisp rarefied sapphire-cobalt high-altitude sky, warm low-angle golden sunlight igniting the White Palace walls, Red Palace ochre masonry & gilded bronze roofs, soft cloud sea glowing below — strictly ZERO bloom whiteout on white walls!)
  2. `酥油灯夜` (Starry Plateau Butter-Lamp Night — crystal-clear high-altitude Milky Way sky over Lhasa, hundreds of warm amber windows & butter-lamp glows illuminating the zigzag steps, Red Palace stupa cutaway, and golden roofs)
  3. `雪域飞雪` (Sacred Himalayan Snowfall — gentle drifting plateau snowflakes dusting the mountain ridges, stone steps & palace terraces against warm amber window light and turquoise-indigo mountain twilight, **strictly ZERO bloom whiteout**!)
  Plus `[M] 雪域原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 圣宫全景` (`Hero`: monumental 3/4 southern-slope museum framing showcasing the entire climbing White Palace, Red Palace, golden roofs, zigzag stairways, prayer flags, and cloud sea cleanly above bottom dock)
  - `2 金顶灵塔特写` (`Detail`: intimate elevated close-up framing the sculpted gilded roofs, Twin Deer & Dharma Wheel, crimson `边玛草` friezes, and the butter-lamp-lit Golden Stupa Hall cutaway!)
  - `4 宫堡工程拆解` (`Explode`: smooth vertical architectural engineering separation lifting the Gilded Bronze Roof Crown, separating the Red Palace & Stupa Hall Timber Core, lifting the White Palace Terraced Masonry & Zigzag Ramp, and exposing the Marpo Ri Bedrock Foundation along warm gold technical axes with **8 crisp Chinese architectural CAD callout cards**, 4 left + 4 right, **0 card overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 日照金山巡礼` (triggers ceremonial golden sunrise sweep: low plateau sun glides smoothly across the palace facade igniting every gilded roof & white terrace sequentially, prayer flags billow, golden dust motes & incense wisps rise from Deyangshar courtyard!)

---

## 3. Serene Plateau Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: gentle thin high-altitude wind across fluttering prayer flags + deep warm Tibetan singing-bowl harmonic resonance (`颂钵泛音`) + soft distant temple horn & calm pentatonic felt-piano chords (`RMS ~0.12–0.15`, `Peak <= 0.85`, pure and transcendent — zero harsh noise or eerie synth sweeps).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, carefully balanced lime-white wall albedo (`<= 0.82`) so the White Palace NEVER blows out to flat white in `日照金山` or `雪域飞雪`! Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'sunrise' | 'night' | 'snow', exploded?: boolean, explodeProgress?: number, alpenglow?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 climates + Golden Roof & Stupa Cutaway Close-Up + 100% Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
