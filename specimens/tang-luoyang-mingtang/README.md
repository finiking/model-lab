# High Tang Luoyang · Grand Mingtang, Tiantang & Lantern Fleet

> **盛唐洛阳 · 万象神宫明堂天堂与上元千帆灯海** · `2026-12-17` · Single-pass build (单轮极限)

![High Tang Luoyang · Grand Mingtang, Tiantang & Lantern Fleet](../../previews/tang-luoyang-mingtang.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#tang-luoyang-mingtang) · [中文实测台](https://lab.finiyang.com/#tang-luoyang-mingtang)
- **Original X Post**: https://x.com/FiniYang/status/2133485848889061664

## Overview

- **EN**: Built in a single 29m 21s pass by GPT-6.3 Astra (ultra) with zero external assets: a 585 KB offline single-file 3D panorama of High Tang Dynasty Luoyang pushing 1.84M–2.40M triangles at 60 FPS. Rising from a white-marble Sumeru terrace, the three-tier Hall of Brightness (Mingtang) crowned with a gilded bronze phoenix and the towering five-story Tiantang Pagoda overlook checkerboard imperial wards, stone bridges, 396 illuminated pleasure boats gliding across the reflective Luo River, and 2,510 rising Kongming sky lanterns. Switch instantaneously across Shangyuan Lantern Night, Tang Golden Sunset, and First Snow Dawn with procedural guzheng, pipa, bronze palace bell, drum, and river audio.
- **ZH**: GPT-6.3 Astra (ultra) 29 分 21 秒零外部素材直出《盛唐洛阳 · 万象神宫明堂天堂与上元千帆灯海》585 KB 离线单文件 3D 全景世界，以 115–241 个 Draw Calls 稳推 184 万–240 万三角面满帧 60 FPS。彻底跳出桌面小底座，以汉白玉须弥座托起三层万象神宫明堂与五层通天浮屠天堂，屋脊立鎏金凤凰宝顶，四周铺展盛唐棋盘坊市与洛水石拱桥，河面 396 艘提灯画舫随波倒映，夜空 2,510 盏孔明灯随风徐升；支持一键切换上元灯夜、盛唐残阳与初雪破晓三境，按 L 放灯祈福，并内置程序合成古筝、琵琶、宫钟、鼓点与洛水拍岸原声。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | ultra · Single pass · 29m 21s | 585 KB | [`astra/`](./astra/) (15 files) | [Play EN](https://lab.finiyang.com/en/#tang-luoyang-mingtang) · [中文](https://lab.finiyang.com/#tang-luoyang-mingtang) |

## Original Prompt

```text
# TANG LUOYANG // 盛唐洛阳 · 万象神宫明堂天堂与上元千帆灯海

Build a breathtaking, museum-grade Eastern historical architectural megastructure diorama of **High Tang Dynasty Luoyang — The Grand Mingtang (Hall of Brightness), Tiantang Pagoda & Lantern Festival Canal (`盛唐洛阳 · 万象神宫明堂天堂与上元千帆灯海`)** in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`.

## 1. Monumental Tang Imperial Architecture & Living Lantern Festival
- **The Grand Mingtang (`万象神宫 · 明堂`)**: Colossal three-tier square-to-octagonal imperial palatial hall (~90m towering scale) resting on a grand carved white-marble tiered Sumeru terrace (`汉白玉须弥座`), featuring sweeping vermilion lacquer columns (`朱红巨柱`), intricate cantilevered bracket sets (`斗拱群`), sweeping glazed emerald/gold-trimmed upturned eaves (`琉璃飞檐`), and a gleaming **gilded bronze phoenix spire (`鎏金凤凰宝顶`)** catching the sky light!
- **The Towering Five-Story Tiantang (`天堂通天浮屠`)**: Rising majestically behind the Mingtang along the central imperial axis — a soaring octagonal timber-and-stone pagoda with rhythmic illuminated galleries and bronze wind-bell eaves.
- **Checkerboard Imperial Wards & Grand Luo River Canal (`棋盘坊市与洛水千帆`)**:
  - Symmetrical imperial avenues, vermilion city gatehouses, tiled courtyard wards glowing warmly with lantern light, and stone arched bridges spanning the wide reflective Luo River.
  - **200+ Illuminated Pleasure Boats & Lantern Barges (`提灯画舫`)** gliding gently along the reflective river with shimmering golden water ripples.
  - **800+ Rising Kongming Sky Lanterns (`上元孔明灯海`)**: Instanced warm glowing paper sky lanterns drifting upward with gentle wind sway into the twilight sky, creating unforgettable vertical scale!

## 2. Atmospheres, Cameras & Acoustics
- **3 Moods**: `Shangyuan Lantern Night` (deep indigo-plum twilight + warm golden lantern sea & gilded phoenix — Default), `Tang Golden Sunset` (burnished crimson-gold cloud bank & dramatic silhouette backlighting), `First Snow Dawn` (crisp dusted white snow on vermilion eaves + soft pale amber winter sunrise).
- **4 Camera Presets**: `1 Imperial Axis Panorama`, `2 Mingtang Eaves Macro`, `3 Canal Lantern Fleet`, `4 Sky-Lantern Summit`.
- **WebAudio**: Resonant bronze palace bell tolls, soft pentatonic guzheng/pipa harmonic notes, gentle river water lap, and distant celebratory drum pulse.

---

## Technical, Visual QA & Delivery Contract (REQUIRED)
- Work exclusively inside the current working directory (do NOT read parent or sibling directories). `node_modules` (`three`, `@types/three`, `typescript`, `vite`, `vite-plugin-singlefile`), `package.json`, `vite.config.ts`, and `tsconfig.json` are already provisioned — do NOT run `npm install`.
- Deliver a strictly offline single-file `dist-wall/index.html` (`npm run build:wall`) with **0 external network requests**, **0 external fonts/CDNs**, and **0 console errors/warnings**.
- Use `THREE.PCFShadowMap`, `ACESFilmicToneMapping`, procedural `Canvas2D` PBR maps (`Color`, `Normal`, `Roughness`, `Emissive` with max anisotropy), custom GLSL shaders where appropriate, and subtle restrained editorial HUD typography (**strictly ZERO generic neon-green hacker UI**).
- Include procedural WebAudio atmospheric soundscape unlocked on click/button (`RMS ~0.07–0.14`, `Peak <= 0.80`).
- Expose deterministic QA hooks on `window`:
  - `window.__setSceneState(opts)` (camera preset, mood/time-of-day, hero action/deformation state, pause/time)
  - `window.__advanceSimulation(dt)`
  - `window.__getSceneMetrics()` (`fps`, `triangles`, `drawCalls`, active preset/mood, hero state)
- Self-verify in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) across **4–6 distinct camera presets & hero states**, stitch a clean labeled contact sheet `qa/overview.jpg` + `qa/report.json`, inspect `qa/overview.jpg` yourself, and polish any visual flaws, clipping, dark framing, or HUD overlap before finishing!

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
