# Fusang & The Ten Suns · Mythic Eastern World Tree

> **山海经 · 东海汤谷扶桑十日** · `2026-12-13` · Single-pass build (单轮极限)

![Fusang & The Ten Suns · Mythic Eastern World Tree](../../previews/fusang-ten-suns.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#fusang-ten-suns) · [中文实测台](https://lab.finiyang.com/#fusang-ten-suns)
- **Original X Post**: https://x.com/FiniYang/status/2132044487329493245

## Overview

- **EN**: Built in a single 28m 28s pass by GPT-6.3 Astra (ultra) with zero external assets: a 584 KB offline single-file 3D Classic of Mountains and Seas diorama driving 1.21M triangles in just 82 draw calls at 60 FPS. Rising from a custom GLSL geothermal whirlpool in the Eastern Sea, the bronze-veined Fusang world tree carries suspended cloud-altar pavilions, three precessing engraved bronze armillary rings, nine radiant suns perched across gilded crimson-jade boughs, and the tenth sun bearing the Three-Legged Golden Crow along a celestial ecliptic arc. Switch instantaneously between Dawn of Tanggu, Solar Eclipse Solstice (all ten suns turning obsidian black with crimson coronas), and Mythic Starry Tide with procedural bianzhong bronze chimes.
- **ZH**: GPT-6.3 Astra (ultra) 28 分 28 秒零外部素材直出《山海经 · 东海汤谷扶桑十日》584 KB 离线单文件 3D 世界，仅用 82 个 Draw Calls 稳推 120.7 万三角面满帧 60 FPS。东海汤谷自定义 GLSL 海洋大漩涡中托起万丈青铜星纹神树，三道缓慢进动的青铜浑天星环与悬空亭台吊桥穿插在红金翠金树冠间，九日栖枝、第十颗太阳载着三足金乌沿黄道天弧巡天；支持汤谷破晓、十日黑日食（太阳瞬间化作赤红日冕黑洞）与星潮夜色三境切换，配程序合成古编钟与漩涡海浪原声。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | ultra · Single pass · 28m 28s | 584 KB | [`astra/`](./astra/) (14 files) | [Play EN](https://lab.finiyang.com/en/#fusang-ten-suns) · [中文](https://lab.finiyang.com/#fusang-ten-suns) |

## Original Prompt

```text
# FUSANG & TEN SUNS // 山海经 · 东海汤谷万丈扶桑神树与十日凌空天穹巨构

Build a mythic, awe-inspiring Eastern cosmic-fantasy megastructure diorama of **The Fusang World Tree of Tanggu & The Ten Golden Suns (`山海经 · 东海汤谷万丈扶桑神树与十日凌空`)** in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`.

## 1. Mythic Bronze-Gold Cosmic Tree & Celestial Sun-Chariot Architecture
- **Boiling Whirlpool of the Eastern Sea (`东海汤谷巨型漩涡`)**: A vast custom GLSL swirling ocean maelstrom glowing with submerged geothermal golden-amber caustics, concentric boiling foam arcs, and billowing sea-mist clouds!
- **The Ten-Thousand-Zhang Fusang Sacred Tree (`万丈青铜发光扶桑神树`)**:
  - Monumental gnarled trunk sculpted from weathered ancient bronze-bark inlaid with **glowing incised oracle/constellation veins (`发光青铜星纹`)**, arching roots gripping jagged sea-crags above the whirlpool, and sweeping colossal tiered boughs crowned with shimmering gilded-crimson & jade-gold foliage clusters (`InstancedMesh` shimmering leaves).
  - **Ancient Celestial Armillary Rings & Cloud-Altar Bridges (`青铜浑天星环与悬空云桥`)**: Three massive slowly precessing engraved bronze celestial rings encircling the upper trunk, linked by delicate suspended stone stairways and floating cloud-altar pavilions!
- **The Ten Golden Suns & Three-Legged Crow Motifs (`九日栖枝 · 一日凌空`)**:
  - **Nine radiant solar orbs** perched harmoniously across the great boughs of the Fusang tree, each with custom GLSL coronal plasma turbulence and warm volumetric halo flares.
  - **The Tenth Sun (`巡天烈日`)** ascending majestically along a gleaming golden celestial ecliptic arc across the upper sky, trailing incandescent solar-feather plasma ribbons and igniting the surrounding cloud sea in molten gold!

## 2. Atmospheres, Cameras & Acoustics
- **3 Moods**: `Dawn of Tanggu` (deep teal-indigo sea whirlpool + blinding molten-gold suns — Default), `Solar Eclipse Solstice` (dramatic obsidian corona rings + crimson-gold bronze sheen), `Mythic Starry Tide` (luminous azure-gold bioluminescent ocean mist + serene glowing boughs).
- **4 Camera Presets**: `1 Hero Sea-to-Sky`, `2 Whirlpool Roots`, `3 Perched Suns Crown`, `4 Celestial Armillary Summit`.
- **WebAudio**: Deep oceanic whirlpool roar, resonant ancient bianzhong bronze chime chords, shimmering solar wind drone, and subtle bird-wing flame whoosh.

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
