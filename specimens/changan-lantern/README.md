# Lantern Night in Chang’an

> **大唐上元夜 · 巨型花灯楼与水运浑天仪** · `2026-11-27` · Same-prompt comparison (同题横评)

![Lantern Night in Chang’an](../../previews/changan-lantern.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#changan-lantern:split) · [中文实测台](https://lab.finiyang.com/#changan-lantern:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2127324564686332278

## Overview

- **EN**: Astra links a waterwheel beneath the bridge to a revolving lantern tower with painted horses and glazed eaves. Neon finished nearly eight minutes earlier, with a red-and-gold tower, sky lanterns and a transparent hydraulic chamber.
- **ZH**: 同一份盛唐长安上元灯市与地下暗渠水车机关规格书，1-Pass 同台实测 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 搭出「长安造物」博物馆图鉴，交出青碧琉璃筒瓦飞檐、奔马剪影旋转走马灯屏、双画舫与石拱后方的巨型水车齿轮组；Neon 快了近 8 分钟交卷，朱金灯楼与漫天孔明灯更浓烈，底层通透亚克力水力密室里水流直冲巨型水车。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 105m 04s | 609 KB | [`astra/`](./astra/) (15 files) | [Play EN](https://lab.finiyang.com/en/#changan-lantern) · [中文](https://lab.finiyang.com/#changan-lantern) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 97m 05s | 698 KB | [`neon/`](./neon/) (15 files) | [Play EN](https://lab.finiyang.com/en/#changan-lantern:neon) · [中文](https://lab.finiyang.com/#changan-lantern:neon) |

## Original Prompt

```text
# CHANGAN LANTERN TOWER // 大唐上元夜 · 巨型花灯楼与水运浑天仪

Build a museum-grade, standalone interactive 3D architectural & mechanical-wonder diorama (**1:120 scale**) of **High Tang Chang'an Lantern Festival (`盛唐长安上元灯市`)**: a towering octagonal rotating **Giant Lantern Pavilion (`大仙灯楼`)** crowned by a **Water-Driven Bronze Armillary Sphere (`水运浑天仪`)**, rising over a shimmering **Qujiang Canal (`曲江水街`)** with painted pleasure boats (`画舫`), rising sky lanterns (`孔明灯`), and a **Subterranean Hydraulic Gear & Waterwheel Vault (`地下暗渠水车机关`)** cutaway below (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shaders, Canvas2D textures, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Three-Tier Vertical High-Tang Architectural & Hydraulic Cutaway
### TIER +1 (`+12m` to `+20m` · 巨型大仙灯楼与水运浑天仪)
- **Grand Octagonal Tang Lantern Tower (`上元大仙灯楼`)**:
  - Multi-tiered Tang-dynasty crimson-and-gold timber pavilion with broad sweeping upturned eaves (`唐风出檐深远`), **3D instanced dark-jade/charcoal ceramic roof tiles (`筒瓦`)**, gilded finial, carved balcony railings, glowing translucent silk-screen lantern panels painted with subtle floral/cloud motifs (carefully calibrated luminance so they glow like warm oiled-paper silk — **NEVER blown-out solid white!**), and a slowly rotating middle carousel lantern tier (`走马灯层`)!
- **Crowning Bronze Water-Driven Armillary Sphere (`水运浑天仪`)**:
  - Finely detailed rotating antique-bronze & gold astronomical rings (equatorial, ecliptic, meridian rings with engraved degree ticks & cardinal ornaments, central glowing jade/celestial sphere) mechanically coupled to the hydraulic shaft descending through the tower!
- **Drifting Sky Lanterns (`漫天孔明灯`)**:
  - 140+ delicate translucent amber-gold paper sky lanterns floating gently skyward with subtle warm flame flicker and gentle wind drift (strictly controlled bloom so every lantern reads as a crisp warm ember, never a muddy fog!).

### TIER 0 (`0m` to `+6m` · 曲江上元灯市水街与石拱桥画舫)
- **Shimmering Qujiang Canal (`曲江水渠`)**: Custom GLSL dark-jade water shader with rich shimmering crimson-and-gold reflections of the lantern tower, gentle boat wake ripples, and floating glowing river lotus lanterns (`河灯`).
- **Carved Stone Arch Bridge (`青石虹桥`) & Painted Tang Boats (`画舫`)**:
  - Graceful carved stone arch bridge spanning the canal with lantern-topped stone posts and tiny festival pedestrians in Tang robes (`汉服仕女/游人`) holding round silk fans & hand lanterns.
  - 2 richly detailed painted wooden pleasure boats (`画舫`) with upturned curved roofs, glowing cabin curtains, hanging red lanterns, and rippling wake gliding smoothly under the stone arch bridge!
- **Bustling Tang Market Pavilions (`东西市酒楼与茶肆`)**:
  - Real 3D recessed warm timber shopfronts flanking the canal with crisp vertical calligraphy banners (`长安酒肆`, `胡姬酒家`, `上元灯市`, `平康茶坊`), carved lattice windows, hanging strings of crimson & apricot silk lanterns, swaying wine pennants (`酒旗`), blooming plum/willow trees with delicate alpha-cutout foliage (ZERO low-poly blobs!).

### TIER -1 (`-8m` · 地下暗渠与水车齿轮传动密室剖面)
- Framed by a crystal-clear anti-reflective Fresnel acrylic museum cutaway (`transmission: 0`, `depthWrite: false`) on a dark-rosewood & inlaid-brass plinth.
- **Tang Hydraulic Engine Vault (`地下暗渠水车机关`)**:
  - Flowing subterranean stone-arched water channel driving a **massive spoked wooden & bronze overshot waterwheel (`巨型水车`)**, which meshes accurately with **interlocking wooden/bronze bevel & spur gear trains (`木铜传动齿轮组`)** and a central vertical drive shaft rising straight up into the Lantern Tower & Armillary Sphere above! Illuminated by warm recessed oil-lamp wall sconces & glowing water caustics.

---

## 2. Interactive Controls, Three Climates & 3-Tier Explode CAD View
- **Top-left minimal museum header**: `CHANGAN LANTERN TOWER · 1:120 TANG HYDRAULIC DIORAMA` / `大唐上元夜 · 巨型花灯楼与水运浑天仪` + live telemetry (armillary RPM, waterwheel flow, sky lanterns aloft).
- **Top-right pills (`Key 3` / clickable)**: 3 High-Tang Atmospheres:
  1. `上元灯夜` (Lantern Festival Night — **Default Hero Mood**! Deep twilight indigo sky, golden lantern tower, shimmering canal reflections, rising sky lanterns)
  2. `盛唐晴日` (Golden Chang'an Afternoon — warm sunlit azure-gold sky, gleaming bronze armillary & crimson timber pavilions, crystal canal reflections)
  3. `长安瑞雪` (Auspicious Imperial Snow — gentle drifting snow resting softly on broad Tang tiled eaves & stone arch bridge, warm glowing festival lanterns, **strictly ZERO bloom whiteout**!)
  Plus `[M] 盛唐原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 盛唐全景` (`Hero`: 3/4 museum view showing armillary sphere + lantern tower + arch bridge & boats + subterranean waterwheel vault cleanly above bottom dock)
  - `2 水街花灯特写` (`Detail`: intimate canal-level close-up framing the painted boat gliding under the stone arch bridge, warm market pavilions, floating lotus lanterns, and the glowing lantern tower rising above)
  - `4 三层机关拆解` (`Explode`: smooth vertical separation of Tier +1 Armillary & Lantern Tower, Tier 0 Qujiang Canal Market, and Tier -1 Hydraulic Waterwheel Gear Vault along gold technical axes with **8 crisp Chinese CAD callout cards**, 4 left + 4 right, **0 overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 上元放灯高潮` (triggers synchronized festival surge: releases a fresh golden wave of sky lanterns, accelerates the waterwheel & armillary sphere rings, sends painted boats gliding past the bridge!)

---

## 3. Warm Organic Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: serene Chinese pentatonic pipa/guzheng & felt-piano festival melody + gentle flowing canal water + soft wooden waterwheel creak + warm distant bronze chime (`RMS ~0.12–0.15`, `Peak <= 0.85`, warm and lyrical — zero harsh hiss or creepy sweeps).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, carefully capped lantern emissive values so silk panels never blow out to white. Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'lantern' | 'day' | 'snow', exploded?: boolean, festival?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, festival, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 modes + Canal Close-Up + Waterwheel Vault + 3-Tier Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
