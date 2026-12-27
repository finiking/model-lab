# Sanxingdui Bronze Sacred Tree

> **三星堆 · 一号青铜神树与祭祀坑剖面** · `2026-12-01` · Same-prompt comparison (同题横评)

![Sanxingdui Bronze Sacred Tree](../../previews/sanxingdui.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#sanxingdui:split) · [中文实测台](https://lab.finiyang.com/#sanxingdui:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2127717393275224425

## Overview

- **EN**: Astra curates a 663 KB Shu Archive exhibit with 427,000 triangles: nine feathered bronze sun-birds, a descending horned dragon, hammered gold and protruding-eye masks, and a stratified K2 excavation pit with elephant tusks. Neon finished seventeen minutes earlier with dark-gallery lighting, a cyan archaeological laser scan and a gleaming 1200 BCE newly-cast golden bronze mode.
- **ZH**: 同一份三星堆一号青铜神树与二号祭祀坑考古剖面规格书，一轮直出同台实测 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 主动搭出「Shu Archive」博物馆特展，在 663 KB 里雕出 42.7 万三角面的羽冠太阳神鸟、缘树飞龙、锤揲黄金面具与 K2 象牙地层剖面；Neon 仅用 20 分 54 秒完赛，暗黑展厅聚光灯、青色考古激光扫过树身以及透明亚克力探方象牙群极有策展大片感，两套均支持一键切换「三千年初铸」全树鎏金回溯。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 38m 13s | 663 KB | [`astra/`](./astra/) (15 files) | [Play EN](https://lab.finiyang.com/en/#sanxingdui) · [中文](https://lab.finiyang.com/#sanxingdui) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 20m 54s | 676 KB | [`neon/`](./neon/) (14 files) | [Play EN](https://lab.finiyang.com/en/#sanxingdui:neon) · [中文](https://lab.finiyang.com/#sanxingdui:neon) |

## Original Prompt

```text
# SANXINGDUI BRONZE SACRED TREE // 三星堆 · 一号青铜神树与祭祀坑剖面

Build a museum-grade, standalone interactive 3D archaeological & ancient-metallurgy showcase (**1:20 museum-pedestal-to-excavation vertical cutaway**) of the **Sanxingdui No. 1 Bronze Sacred Tree (`三星堆一号青铜神树 · 3.96m`)** from ancient Shu civilization (~1200 BCE), uniting **exquisitely sculpted three-tiered verdigris-patina & gilt-bronze Sacred Tree with 9 Sun-Birds (`九只太阳神鸟`) & coiling bronze dragon**, flanking **Gold Mask (`黄金面具`) & Protruding-Eye Bronze Mask (`青铜纵目面具`)**, and a **Subterranean Sacrificial Pit No. 2 Excavation Cutaway (`二号祭祀坑考古探方剖面`)** revealed below (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D bronze-patina & gold-foil textures, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Two-Tier Archaeological Wonder & Casting-Joint Anatomy (60+ Distinct Assemblies)
### TIER +1 (`Museum Gallery · 3.96 米一号青铜神树与古蜀金铜重器`)
- **No. 1 Bronze Sacred Tree (`一号青铜神树`)**:
  - Three-legged domed circular bronze pedestal (`圆座三足底座`) sculpted with ancient Shu cloud-scroll reliefs supporting a slender ribbed vertical bronze trunk rising cleanly through **3 tiers × 3 curving arched bronze branches (`三层九枝`)**!
  - On the curved upturned tips of all **9 branches**, sculpted **bronze sun-blossoms (`果实花托`)** supporting **9 distinct graceful Bronze Sun-Birds (`太阳神鸟`)** with swept crests, outstretched wings, and long tail plumes, plus dangling bronze bells & jade-bead ornaments!
  - **Coiling Bronze Dragon (`缘树而下青铜神龙`)**: A sinuous horned bronze dragon descending vertically down one side of the trunk with dorsal ridge fins and clutching claws!
  - Crafted with rich procedural **aged verdigris bronze patina (`青铜绿锈与暗金氧化`)** Canvas2D bump/roughness maps that can seamlessly crossfade into **Original Newly-Cast Golden Bronze (`三千年前初铸鎏金原色`)** when toggled!
- **Iconic Flanking Shu Relics (`古蜀重器展台`)**:
  - Left museum acrylic-free brushed-bronze stand: sculpted **Sanxingdui Gold Mask (`黄金面具`)** with crisp angular eyebrows, wide pierced eyes, high nose bridge, and hammered 24K gold-foil sheen.
  - Right stand: sculpted **Protruding-Eye Bronze Mask (`青铜纵目面具`)** with dramatic cylindrical projecting eyes (`柱状纵目`), sweeping wing-like ears (`招风耳`), and scrolling forehead ornament (`夔龙额饰`).

### TIER -1 (`-4m Excavation Cutaway · 二号祭祀坑考古探方剖面`)
- Framed behind a crystal-clear anti-reflective Fresnel acrylic cutaway (`transmission: 0`, `depthWrite: false`) mounted on an obsidian-and-inlaid-brass museum plinth!
- **Authentic Stratified Archaeological Pit (`考古探方地层`)**:
  - Cleanly layered Sichuan Basin alluvial soil strata (`耕土层 / 灰褐淤泥层 / 商代祭祀坑填土`) gridded with taut white archaeological string gridlines (`探方网格线`), numbered wooden stakes (`K2-01` .. `K2-04`), miniature warm tripod work-lamps illuminating the dig floor, and **buried ancient artifacts in-situ**: curved pale-ivory **elephant tusks (`埋藏象牙群`)**, partially unearthed bronze `尊`/`罍` ritual vessels, jade `璋`/`璧` blades, and bronze mask fragments resting cleanly in the compacted pit bed!

---

## 2. Interactive Controls, Three Lighting Eras & Casting-Joint Explode
- **Top-left minimal museum header**: `SANXINGDUI SACRED TREE · 1200 BCE ANCIENT SHU` / `三星堆 · 青铜神树与祭祀坑剖面` + live telemetry (height `3.96m`, branches `9`, sun-birds `9`, bronze state).
- **Top-right pills (`Key 3` / clickable)**: 3 Dramatic Curatorial States:
  1. `古蜀秘境` (Museum Dramatic Spotlight — **Default Hero Mood**! Deep obsidian gallery darkness with warm amber-gold key spotlight & subtle turquoise rim light revealing every verdigris patina & hammered gold-foil glint on the Sacred Tree, masks, and illuminated excavation pit below — strictly ZERO bloom whiteout!)
  2. `三千年初铸` (Original 1200 BCE Gilded Bronze Revival — dynamically transforms the verdigris bronze material into gleaming freshly-cast antique golden bronze glowing under warm solar-ritual light with drifting golden embers!)
  3. `探方考古夜` (Excavation Spotlight Mode — crisp archaeological studio work-lights focused brightly into the subterranean Sacrificial Pit No. 2 ivory tusks & soil strata while soft cyan-gold laser scanlines sweep gently across the Sacred Tree!)
  Plus `[M] 古蜀原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 神树全景` (`Hero`: iconic 3/4 museum framing showcasing the complete 3-tier Sacred Tree, 9 sun-birds, descending dragon, flanking Gold & Protruding-Eye masks, and subterranean excavation pit cleanly above bottom dock)
  - `2 金鸟纵目特写` (`Detail`: dramatic macro museum close-up framing the upper curved bronze branches, sun-birds, coiling dragon head, and gleaming Gold & Protruding-Eye masks!)
  - `4 分铸榫接拆解` (`Explode`: smooth vertical & radial separation showing ancient Shu **piece-mold segmented casting (`分段铸造与铆焊套铸`)** — lifting the 3 tiers of branches, separating the 9 sun-birds, detaching the descending dragon, elevating the masks, and lifting the museum plinth cleanly above the Sacrificial Pit along warm gold axes with **8 crisp Chinese archaeological CAD callout cards**, 4 left + 4 right, **0 card overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 太阳神鸟唤醒` (triggers ceremonial solar-awakening pulse: warm golden light climbs the bronze trunk from pedestal to crown, all 9 sun-birds gently flare their bronze wings & emit golden sun-motes, and the subterranean excavation pit illuminates!)

---

## 3. Ancient Ritual Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: serene, mysterious museum-gallery resonance blending deep ancient bronze bell harmonics (`青铜编钟/铃`), subtle bamboo/ocarina (`埙`) pentatonic breath tones, and warm felt-piano chords (`RMS ~0.12–0.15`, `Peak <= 0.85`, atmospheric and noble — zero harsh noise or creepy screeches).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, zero blown-out whiteout highlights across all 3 modes. Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'museum' | 'gilded' | 'excavation', exploded?: boolean, explodeProgress?: number, awaken?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 modes + Sun-Bird & Mask Close-Up + 100% Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
