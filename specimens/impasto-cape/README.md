# Impasto Cape

> **莫奈风暴灯塔 · 世界空间厚涂油画岛** · `2026-11-20` · Same-prompt comparison (同题横评)

![Impasto Cape](../../previews/impasto-cape.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#impasto-cape:split) · [中文实测台](https://lab.finiyang.com/#impasto-cape:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2123807667026264561

## Overview

- **EN**: The brief called for over 100,000 actual 3D brushstrokes. Astra placed 201,000 marks in a landscape reminiscent of Monet. Neon finished in roughly half the time with saturated impasto. The earlier Hydrogen build uses 146,500 strokes.
- **ZH**: 死命令严禁全屏 2D 滤镜，要求用 10 万+ 枚真三维空间 GPU 笔触铺出可漫游的悬崖油画世界，并加「左线框 / 右油画」对比帘防偷懒。GPT-6.2 Astra 用 20.1 万枚笔触交出绘本级莫奈构图与微缩画板 UI，Gemini 4 Neon 速度快近一倍、风格偏向高饱和厚涂梵高，同时收录前期 Gemini 4 Hydrogen (14.65 万笔触) 版三方对照。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 31m 46s · 201k strokes | 797 KB | [`astra/`](./astra/) (14 files) | [Play EN](https://lab.finiyang.com/en/#impasto-cape) · [中文](https://lab.finiyang.com/#impasto-cape) |
| **Gemini 4 Neon** | High · 16m 28s · 127k strokes | 812 KB | [`neon/`](./neon/) (17 files) | [Play EN](https://lab.finiyang.com/en/#impasto-cape:neon) · [中文](https://lab.finiyang.com/#impasto-cape:neon) |
| **Gemini 4 Hydrogen** | XHigh · 26m · 146k strokes | 1.21 MB | [`hydrogen/`](./hydrogen/) (21 files) | [Play EN](https://lab.finiyang.com/en/#impasto-cape:hydrogen) · [中文](https://lab.finiyang.com/#impasto-cape:hydrogen) |

## Original Prompt

```text
Build a walkable third-person stylized 3D world in the current Vite + React + TypeScript + Three.js + WebGL2 + custom GLSL shaders project (`src/`, zero external assets) titled "IMPASTO CAPE // Walkable Oil-Painting World". Ensure `npm run build` and `npm run build:wall` both succeed with zero TypeScript or runtime errors.

CRITICAL TECHNICAL RULE — NO LAZY FULLSCREEN POST-FILTERING:
Do NOT fake the painting look by slapping a screen-space Kuwahara/posterize filter onto flat meshes (which causes ugly screen-space swimming when the camera rotates). Instead, paint the actual 3D world in WORLD SPACE using 100,000+ GPU-instanced impasto brushstroke cards + surface-anchored triplanar impasto normal/pigment shaders!

Scene & Gameplay Spec (ZERO external .glb/.obj/image/audio URLs — 100% procedural geometry, GLSL shaders, and optional WebAudio):
1. World-Space Brushstroke Architecture:
   - Every landform and prop—coastal cliffside, swaying golden wheat field, gnarled cypress trees, stone windmill, cliff-edge lighthouse, churning turquoise surf, and Van-Gogh-like swirling night/sunset sky dome—is composed of layered directional 3D brushstroke instances aligned to local surface tangents and flow fields.
   - Custom GLSL brushstroke shader: procedural bristle grooves, thick paint-edge normal ridges that catch specular grazing light like real wet oil paint on linen, and subtle complementary-color Hue jitter per stroke!
2. Playable Third-Person Explorer + Interactive Painter's Palette:
   - Smooth third-person character wearing a wind-billowing cape + glowing hand lantern (WASD move, Shift sprint, Space jump across cliff stepping stones, mouse drag orbit & scroll zoom). As you run through wheat and snow/petals, strokes part physically around your legs!
   - Sweeping volumetric lighthouse beam that illuminates wet oil ridges across the stormy waves and cliffside in real time.
3. Live Palette, Brush Controls & Synchronized Keyboard Shortcuts (MUST bind both clickable HUD controls AND window keyboard shortcuts):
   - Switch between 4 Master Palettes on the fly via HUD buttons AND keys `1`, `2`, `3`, `4`:
     * `Key 1`: "Starry Cobalt Nocturne"
     * `Key 2`: "Monet Sunrise Cliff"
     * `Key 3`: "Crimson Tempest"
     * `Key 4`: "Alpine Snow Impasto"
   - Include a "Brush Thickness / Stroke Density" slider AND a "Raw Wireframe vs Painted" split-curtain wipe (toggleable via HUD button/slider AND `Key V` on `window`, cleanly splitting the viewport left=Raw 3D Wireframe Strokes / right=Painted Impasto Oil) to prove every brushstroke exists in 3D space!
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
