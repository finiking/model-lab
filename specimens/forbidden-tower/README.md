# Forbidden City Corner Tower

> **故宫角楼 · 榫卯斗拱全木构解剖沙盘** · `2026-11-27` · Same-prompt comparison (同题横评)

![Forbidden City Corner Tower](../../previews/forbidden-tower.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#forbidden-tower:split) · [中文实测台](https://lab.finiyang.com/#forbidden-tower:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2126224946619888016

## Overview

- **EN**: Astra took 29m 54s to fit 2.57 million triangles of glazed tiles, painted timber and interlocking brackets into 605 KB. Neon took 20m 11s and paired a snowy palace at night with eight annotated construction diagrams.
- **ZH**: 同一份故宫角楼 1:80 全木构解剖规格书，100% 公平 1-Pass 正面对决 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 耗时 29 分 54 秒，主动搭出博物馆「营造文库」建筑图录界面，在 605 KB 里堆出 257 万三角面的琉璃金瓦、青绿和玺彩画与重昂斗拱；Neon 仅用 20 分 11 秒完赛，满屏暖金飞雪夜色氛围极浓，拆解视图自带八张详尽的《营造法式》中文技术标注卡。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 29m 54s | 605 KB | [`astra/`](./astra/) (16 files) | [Play EN](https://lab.finiyang.com/en/#forbidden-tower) · [中文](https://lab.finiyang.com/#forbidden-tower) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 20m 11s | 679 KB | [`neon/`](./neon/) (13 files) | [Play EN](https://lab.finiyang.com/en/#forbidden-tower:neon) · [中文](https://lab.finiyang.com/#forbidden-tower:neon) |

## Original Prompt

```text
# FORBIDDEN CORNER TOWER // 故宫角楼 · 榫卯斗拱全木构解剖沙盘

Build a museum-grade, standalone interactive 3D architectural & structural-mechanics showcase (**1:80 scale**) of the **Forbidden City Corner Watchtower (`故宫角楼`)** resting on its white-marble Sumeru pedestal (`汉白玉须弥座`) beside the imperial moat (`筒子河`), engineered for **100% Nail-Free Mortise-and-Tenon (`榫卯`) & Dougong (`斗拱`) CAD Exploded Disassembly** (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D textures, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Authentic Imperial Timber Architecture & Nail-Free Explodable Assemblies (60+ Distinct Parts)
- **White-Marble Sumeru Pedestal, Crimson City Wall & Imperial Moat (`汉白玉须弥座 + 朱红城墙 + 筒子河`)**:
  - Dark-walnut & brushed-brass museum plinth framing a cross-section of the crimson-plaster brick Forbidden City rampart (`城台`), carved white-marble `汉白玉` balustrade with lotus-bud pillar heads (`望柱`) and dragon-head waterspouts (`螭首`), and a custom GLSL **Imperial Moat (`筒子河`)** at the base with gentle ripples, mirror-like golden-roof & crimson-wall reflections, weeping willow/pine accents along the bank, and floating snow/raindrop ripples.
- **Iconic Cross-Ridge Triple-Eave Roof (`九梁十八柱七十二条脊 · 重檐歇山十字脊`)**:
  - Sculpted authentic sweeping concave imperial rooflines (`举折` curvature) with dramatic upturned flying eaves (`飞檐翘角`), **GPU-instanced 3D ribbed imperial golden glazed roof tiles (`琉璃金瓦`)** with circular eave drip-tiles (`瓦当/滴水`), sculpted imperial ridge finials (`正吻 / 鸱吻`) & tiny mythical ridge beasts (`走兽`) marching down the hip ridges, and ornate gilded treasury finial (`鎏金宝顶`) crowning the summit!
- **Real Layered Timber Structural Core (`无钉榫卯 · 穿斗抬梁 + 斗拱`)**:
  - Inside and beneath the roofs, build genuine separate structural groups so that **Explode Mode (`Key 4`)** reveals true Chinese timber engineering (NOT empty solid boxes!):
    - **18 Vermilion Lacquer Columns (`朱漆金柱/檐柱`)** seated on carved stone column bases (`柱础`), linked by painted architraves (`额枋`) with blue-green-gold imperial `和玺彩画` Canvas2D brushwork patterns.
    - **Multi-Tiered Dougong Bracket Sets (`重昂斗拱`)**: Instanced layered cap blocks (`坐斗`), bracket arms (`翘/昂`), and carved `雀替` spandrels supporting the deep overhanging eaves.
    - **Exposed Interlocking Roof Truss (`九梁木构架`)**: Tiered tie-beams (`抬梁`), king posts (`瓜柱`), purlins (`檩条`), radiating corner rafters (`角梁/椽子`), and visible **mortise-and-tenon (`榫头/卯眼`)** joinery tips revealed cleanly when exploded!
    - **Carved Lattice Doors & Palace Lanterns (`菱花隔扇门 + 宫灯`)**: Warm golden recessed palace interior glow behind intricate lattice grilles + hanging carved hexagonal crimson-gold palace lanterns (`六角宫灯`) gently swaying under the eaves.

---

## 2. Interactive Controls, Three Atmospheres & 100% Timber Explode CAD View
- **Top-left minimal museum header**: `FORBIDDEN CORNER TOWER · 1:80 TIMBER ARCHITECTURE` / `故宫角楼 · 榫卯斗拱解剖沙盘` + live structural telemetry (assembly count, explode %, active climate).
- **Top-right pills (`Key 3` / clickable)**: 3 Authentic Beijing Palace Atmospheres:
  1. `紫禁飞雪` (Forbidden City Twilight Snow — **Default Hero Mood**! Deep indigo-amber twilight, drifting snowflakes, soft matte snow blankets resting delicately on golden glazed tiles & marble railings while glowing palace lanterns reflect warmly in the dark moat — **strictly ZERO bloom whiteout**!)
  2. `暮色金顶` (Imperial Golden Sunset — warm amber-vermilion dusk sunbeams igniting the golden glazed tiles & crimson walls with mirror reflections in the moat)
  3. `宫灯夜雨` (Rainy Palace Lantern Night — fine silver rain streaks, concentric raindrop ripples on the moat, rich wet-tile specular sheen & warm palace lanterns)
  Plus `[M] 宫阙原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 角楼全景` (`Hero`: dramatic 3/4 museum framing showing full tower, marble bastion & shimmering moat reflections cleanly above bottom dock)
  - `2 斗拱飞檐特写` (`Detail`: intimate upward-angled architectural close-up showcasing curved golden `琉璃瓦` eaves, ridge beasts, `和玺彩画` beams, layered `斗拱` brackets, and glowing palace lanterns)
  - `4 榫卯爆炸拆解` (`Explode`: smooth bullet-time vertical & radial engineering disassembly separating the golden finial, cross-ridge roofs, rafters, `斗拱` ring, `九梁` truss, 18 vermilion columns, lattice screens & marble plinth along illuminated gold technical guide axes, with **8 crisp Chinese 《营造法式》 CAD callout cards**, 4 left + 4 right, **0 card overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 榫卯组装演示` (toggles smooth animated explode <-> magnetic mortise-and-tenon snap assembly cycle + palace lantern glow pulse)

---

## 3. Warm Organic Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: soft palace wind/rain bed + serene Chinese pentatonic guzheng & felt-piano chords + subtle warm bronze palace bell + crisp resonant wooden mortise-tenon click harmonics during explode/assembly transitions (`RMS ~0.12–0.15`, `Peak <= 0.85`, strictly warm and organic — zero harsh noise or creepy synth sweeps).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, zero blown-out whiteout highlights across all 3 climates (especially snow!). Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'snow' | 'sunset' | 'rain', exploded?: boolean, explodeProgress?: number, animateCycle?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 climates + Detail Close-Up + 100% Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
