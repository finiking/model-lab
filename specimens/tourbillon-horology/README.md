# Triple-Axis Tourbillon

> **皇家天文三轴陀飞轮腕表解剖台** · `2026-11-19` · Same-prompt comparison (同题横评)

![Triple-Axis Tourbillon](../../previews/tourbillon-horology.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#tourbillon-horology:split) · [中文实测台](https://lab.finiyang.com/#tourbillon-horology:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2123247940643000717
- **Comparison X Post**: https://x.com/FiniYang/status/2123261287253864558

## Overview

- **EN**: Astra presents a black-and-gold watchmaker’s catalog. Carbon separates 64 components across 11 layers. Neon took 10m 06s to build a 62-part assembly with color-coded CAD callouts.
- **ZH**: 同一份 45+ 零件镂空天文腕表规格书，盲测对撞 GPT-6.2 Astra (xhigh)、Gemini 4 Carbon (High) 与 Gemini 4 Neon (High)。Astra 交出瑞士黑金制表图鉴级版式，Carbon 交出 11 层 64 零件全屏爆炸台，11 月 19 日新增的 Neon 仅用 10 分 06 秒便完成 62 零件分层拆解与彩色 CAD 引线。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 33m 34s | 859 KB | [`astra/`](./astra/) (16 files) | [Play EN](https://lab.finiyang.com/en/#tourbillon-horology) · [中文](https://lab.finiyang.com/#tourbillon-horology) |
| **Gemini 4 Carbon** | High · 23m 43s | 1.29 MB | [`carbon/`](./carbon/) (16 files) | [Play EN](https://lab.finiyang.com/en/#tourbillon-horology:carbon) · [中文](https://lab.finiyang.com/#tourbillon-horology:carbon) |
| **Gemini 4 Neon** | High · 10m 06s | 881 KB | [`neon/`](./neon/) (16 files) | [Play EN](https://lab.finiyang.com/en/#tourbillon-horology:neon) · [中文](https://lab.finiyang.com/#tourbillon-horology:neon) |

## Original Prompt

```text
Build a zero-external-asset 3D interactive horology showcase in the current Vite + React + TypeScript + Three.js project (`src/`) titled "CHRONO ASTRA // Tri-Axial Tourbillon Horology Studio". Ensure `npm run build` and `npm run build:wall` both succeed with zero TypeScript or runtime errors.

Core Visual, Mechanical & Interactive Requirements (ZERO external .glb/.obj/image/audio URLs — 100% procedural geometry, procedural canvas/shader materials, and WebAudio):
1. Museum-Grade Skeleton Watch & Multi-Axis Tourbillon Architecture:
   - Construct an intricate luxury skeleton wristwatch head & movement with at least 45 distinct procedural parts: curved anti-reflective sapphire crystal dome, brushed rose-gold / titanium bezel with tachymeter/minute engravings, Côtes de Genève striped mainplate & bridges, coiled mainspring barrel, interlocking brass going-train gear wheels with involute-style teeth, ruby jewel bearings with subsurface-like crimson glint, blued-steel screws, aventurine starry moonphase subdial, skeletonized hour/minute hands, and a centerpiece rotating multi-axis Tourbillon cage ticking with a 4 Hz (28,800 vph) escapement impulse + procedural WebAudio mechanical tick-tock.
2. Mathematically Coherent Gear & Escapement Kinematics:
   - Gear wheels must mesh with proper opposite rotation signs and tooth-ratio speeds; the tourbillon outer/inner carriages rotate continuously while the balance wheel hairspring oscillates at 4 Hz and pallets impulse the escape wheel.
   - Include a time-scale toggle (`1x Real-Time` vs `0.15x Macro Slow-Mo`) to inspect the escapement impulse without clipping.
3. Synchronized Interactive Modes & Keyboard Shortcuts (MUST bind both clickable HUD controls AND keyboard keys `1`, `2`, `3`, `Space` on `window`):
   - `Key 1` (Assembled Skeleton Dial View): Hero 3/4 watchmaker angle, crystal refraction, live ticking tourbillon & rotating crown wind interaction.
   - `Key 2` or `Space` (100% Axial CAD Exploded Movement): Smoothly separate all 45+ movement layers along watchmaking assembly axes (sapphire crystal, bezel, hands, moonphase disc, bridges, gear train, mainspring barrel, tourbillon cage, caseback) AND project crisp non-overlapping SVG/HTML leader-line callouts anchored to 3D parts (e.g. "TRI-AXIAL TOURBILLON // 60s-20s", "ESCAPE WHEEL // 28,800 VPH", "MAINSPRING BARREL // 72H RESERVE", "RUBY JEWEL BEARING").
   - `Key 3` (Nocturnal Super-LumiNova Mode): Dim studio lights into deep obsidian night so turquoise/emerald Super-LumiNova indices, skeleton hands, moonphase stars, and tourbillon markers glow with subtle bloom, while still working seamlessly whether assembled or exploded.
   - Support full mouse drag orbit + scroll zoom around the movement at any time.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
