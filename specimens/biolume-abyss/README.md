# Biolume Abyss

> **深海荧光生态缸 · 悬浮海洋立方体** · `2026-11-24` · Same-prompt comparison (同题横评)

![Biolume Abyss](../../previews/biolume-abyss.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#biolume-abyss:split) · [中文实测台](https://lab.finiyang.com/#biolume-abyss:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2125132455032316136

## Overview

- **EN**: Astra builds a field guide around a humpback whale and four floating glass layers. Neon fills its cube with shafts of light, moving caustics, hydrothermal vents and luminous sonar contours.
- **ZH**: 同一份悬浮无框光学海洋立方体规格书，正面对决 GPT-6.2 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 交出博物馆级物种图鉴、雕塑级座头鲸与四层独立悬浮玻璃水匣；Neon 交出满屏丁达尔光柱、动态海床焦散、熔岩热液喷口与声呐等高线荧光爆发。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 37m 28s | 835 KB | [`astra/`](./astra/) (17 files) | [Play EN](https://lab.finiyang.com/en/#biolume-abyss) · [中文](https://lab.finiyang.com/#biolume-abyss) |
| **Gemini 4 Neon** | XHigh · 33m 38s | 903 KB | [`neon/`](./neon/) (30 files) | [Play EN](https://lab.finiyang.com/en/#biolume-abyss:neon) · [中文](https://lab.finiyang.com/#biolume-abyss:neon) |

## Original Prompt

```text
Build a zero-external-asset 3D interactive audiovisual sculpture in the current Vite + React + TypeScript + Three.js project (`src/`) titled "BIOLUME ABYSS // 悬浮深海海洋生态立方体" (Floating Deep-Sea Ocean Cube: Humpback Whale, Bioluminescent Jellyfish, Silver Sardine Baitball, Real-Time Caustics & Sonar). Ensure `npm run build` and `npm run build:wall` both succeed with zero TypeScript or runtime errors.

Core Visual, Physical & Interactive Requirements (ZERO external .glb/.obj/image/audio URLs — 100% procedural geometry, custom GLSL shaders, 3D Boids physics, and WebAudio):
1. Rimless Optical-Glass Floating Ocean Cube (Museum-Grade Optical Sculpture):
   - A suspended square-section rimless ultra-clear optical glass cube (`~10×8.5×10` world units) floating above a dark obsidian-and-brushed-slate museum pedestal in a seamless dark infinity gallery (`#04070d`, zero harsh floor horizon seams).
   - Dynamic Gerstner Wave Ocean Surface + Exact Glass-Wall Meniscus: Custom GLSL multi-wave water top surface with translucent turquoise-emerald absorption, sparkling Fresnel sky reflection, white wave crests, AND animated side-wall water volume curtains whose top border tracks the exact Gerstner wave height along all 4 glass walls.
   - Razor-Clear Optical Glass Edges: Ultra-thin architectural optical glass walls with subtle cyan-white chamfered edge refraction (`depthWrite: false`, ZERO milky/foggy haze blurring the interior).
   - Volumetric God Rays & Real-Time Floor Caustics: Soft diagonal underwater volumetric sunbeams descending from the wave surface, projecting animated real-time caustics onto the sandy ocean floor, volcanic rock terraces, coral clusters, and across the swimming whale's back.
2. Graceful Procedural Humpback Whale (Hero Living Creature):
   - Anatomically sculpted procedural Humpback Whale mesh built from smooth spline lofting (rounded rostrum with tubercles, tapered hydrofoil body, ventral throat grooves, graceful long scalloped pectoral flippers, swept falcate dorsal fin, and wide crescent tail flukes — ZERO blocky primitives).
   - Vertex-shader traveling-wave swimming kinematics along a sweeping 3D patrol path inside the ocean cube, leaving a delicate rising trail of micro-bubbles and glowing plankton.
   - Bioluminescent constellation markings on the whale that ignite into ethereal electric-blue/cyan glowing lines in Midnight Abyss mode or when swept by a Sonar Pulse.
3. Translucent Bioluminescent Jellyfish Colony (8–12 Living Jellyfish):
   - Custom GLSL subsurface-scattered translucent umbrella bells (Fresnel rim + radial canal ribs + warm inner gonads) pulsing organically with phase-offset bell contractions, plus trailing ribbon oral arms and flowing filament tentacles driven by underwater current waves.
4. 300+ Instanced Silver Sardine Baitball (Real-Time 3D Boids Flocking):
   - 320+ GPU-instanced streamlined silver-blue fish with vertex-shader tail-beat swimming, executing real-time 3D Boids flocking (separation, alignment, cohesion, cube-wall soft containment, AND dynamic whale avoidance so the baitball parts smoothly whenever the humpback whale glides through or a Sonar Pulse fires).
5. Deep-Sea Reef, Volcanic Hydrothermal Vent & Mini Glass-Sphere Research Submersible:
   - Sculpted layered basalt canyon terraces + sandy seabed with animated GLSL caustics, gently swaying glowing sea fans & branching coral clusters, and a deep-trench Hydrothermal Vent chimney emitting subtle molten-amber fissure glow + rising bubbles.
   - A finely detailed mini deep-sea acrylic-sphere research submersible (yellow-titanium frame, spinning rear thruster, warm cockpit glow, and twin volumetric searchlight cones sweeping across the canyon in Midnight Abyss mode).
6. Synchronized Cinema Modes, Interactive Sonar & Minimal Refined Chinese HUD (MUST bind both clickable HUD buttons AND keyboard shortcuts on `window`):
   - `Key 1`: 悬浮海缸全景
   - `Key 2`: 潜入水下伴游
   - `Key 3`: 午夜深渊荧光
   - `Key 4`: 四层深海剖面拆解 (with 8 balanced non-overlapping left/right oceanography CAD callouts)
   - `Space` (or clicking inside the cube): 释放 3D 声呐脉冲
   - `M`: Toggle procedural WebAudio deep-sea soundscape + 3 lighting moods (`日光透光带` / `黄昏海面` / `午夜深渊`) + full 360° mouse drag orbit & scroll zoom.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
