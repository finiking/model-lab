# Arctic Icebreaker

> **极光核动力破冰科考船** · `2026-11-21` · Same-prompt comparison (同题横评)

![Arctic Icebreaker](../../previews/polar-icebreaker.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#polar-icebreaker:split) · [中文实测台](https://lab.finiyang.com/#polar-icebreaker:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2124197168915591175

## Overview

- **EN**: Astra built a bridge console in an aurora-lit fjord. Neon finished a hexagonal ice channel and stern helipad in 13m 55s. Carbon puts the camera low beside the hull to catch the spray and flying ice.
- **ZH**: 同一份极地破冰船物理与着色器规格书，盲测对撞 GPT-6.2 Astra (xhigh)、Gemini 4 Neon (High) 与 Gemini 4 Carbon (High)。Astra 交出雪山峡湾与动态极光拉满的舰桥模拟控制台，Neon 仅用 13 分 55 秒完成干净的六边形破冰航道与船尾停机坪，Carbon 则用全屏低机位仰拍打出最炸裂的碎冰飞溅压迫感。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 33m 02s | 841 KB | [`astra/`](./astra/) (13 files) | [Play EN](https://lab.finiyang.com/en/#polar-icebreaker) · [中文](https://lab.finiyang.com/#polar-icebreaker) |
| **Gemini 4 Neon** | High · 13m 55s | 854 KB | [`neon/`](./neon/) (18 files) | [Play EN](https://lab.finiyang.com/en/#polar-icebreaker:neon) · [中文](https://lab.finiyang.com/#polar-icebreaker:neon) |
| **Gemini 4 Carbon** | High · 28m 35s | 1.22 MB | [`carbon/`](./carbon/) (19 files) | [Play EN](https://lab.finiyang.com/en/#polar-icebreaker:carbon) · [中文](https://lab.finiyang.com/#polar-icebreaker:carbon) |

## Original Prompt

```text
Build a zero-external-asset 3D interactive maritime physics & shader simulation in the current Vite + React + TypeScript + Three.js project (`src/`) titled "ARCTIC BREAKER // Polar Ice Fracture & Aurora Simulation". Ensure `npm run build` and `npm run build:wall` both succeed with zero TypeScript or runtime errors.

Core Visual, Physical & Interactive Requirements (ZERO external .glb/.obj/image/audio URLs — 100% procedural geometry, custom GLSL shaders, and WebAudio):
1. Detailed Heavy Polar Icebreaker Vessel:
   - Construct a multi-deck red-and-black nuclear polar icebreaker ship from procedural assemblies: reinforced spoon-shaped ice-knife bow with hull draft markings, tiered white superstructure bridge with lit warm cabin windows, twin smokestacks/reactor vents, spinning marine radar arrays, deck crane & helipad at the stern, and twin bow-mounted gimballing volumetric searchlights.
2. Real-Time Polygonal Pack-Ice Fracture & Buoyancy Wake:
   - Surround the vessel with a continuous frozen Arctic ice sheet composed of thick 3D polygonal / Voronoi ice slabs floating over dark, cold ocean water with specular ripples and foam.
   - As the icebreaker surges forward (steerable via `A`/`D` or `ArrowLeft`/`ArrowRight`, throttle `W`/`S`), the reinforced bow MUST physically crack intact ice plates along fracture seams, pitch and heave slightly on impact, lift/tilt broken 3D ice floes onto their edges, push them outward along the hull with white ice-crush spray particles, and leave a dark open-water channel wake astern where displaced floes bob with damped buoyancy.
   - Optional procedural WebAudio low hull rumble and crisp ice-cracking crunch on heavy impacts.
3. Synchronized Interactive Modes & Keyboard Shortcuts (MUST bind both clickable HUD controls AND keyboard keys `1`, `2`, `3`, `Space` on `window`):
   - `Key 1` (Arctic Golden Dusk Bow-Quarter Cam): Low dramatic bow-quarter camera right above the ice shelf watching the red bow split thick blue-white ice slabs in low golden-blue twilight sun.
   - `Key 2` or `Space` (Full Reactor Ramming Surge + Thick Pressure Ridge): Trigger maximum reactor thrust plowing straight through a dense multi-meter ice ridge with dramatic bow pitch, flying ice shards, hull spray, and widened wake channel.
   - `Key 3` (Polar Night + Dancing Aurora Borealis + Volumetric Searchlights): Transition sky to deep polar night with animated emerald/violet GLSL Aurora Borealis curtains overhead while the ship's dual volumetric bow searchlight cones sweep across jagged icebergs and floating ice floes.
   - Support mouse drag camera orbit + scroll zoom in any mode.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
