# Chang’an Lantern Festival · NB3 Paper-Cut Theater

> **长安上元灯会 · NB3 立体纸雕** · `2026-12-10` · Iterative visual study (多轮视觉实测)

![Chang’an Lantern Festival · NB3 Paper-Cut Theater](../../previews/nb3-changan-papercut.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#nb3-changan-papercut) · [中文实测台](https://lab.finiyang.com/#nb3-changan-papercut)
- **Original X Post**: https://x.com/FiniYang/status/2131026833366040993

## Overview

- **EN**: Starting from a single Tang Dynasty Chang’an paper-cut keyframe, Google Nano Banana 3 decomposed 7 aligned native-RGBA depth planes and props across multi-turn edits with zero manual masking (inpainted moonlit sky, Great Wild Goose Pagoda skyline, riverside pavilions, gliding pipa boat, open-center vermilion bridge & willow proscenium, palace lantern, and Kongming sky lantern). Antigravity (Gemini 4 Neon) then assembled everything into a 2.37 MB offline single-file 3D diorama where you can explode all 5 planes along the Z-axis, orbit freely in 3D, burst fireworks behind the pagoda, and play pentatonic Tang chimes on the swinging lanterns.
- **ZH**: 从 1 张盛唐《长安上元灯会》纸雕原画起步，借助 Google Nano Banana 3 原生 RGBA 透明通道与多轮参考图一致性，全程零 PS 抠图自动拆出 7 份独立景深与道具素材（去建筑补绘夜空、大雁塔远景、两岸楼阁、琵琶画舫、朱红桥廊与垂柳、宫灯、孔明灯），再由 Antigravity (Gemini 4 Neon) 装配为 2.37 MB 离线单文件 3D 机关剧场。点击「3D 立体拆层视角」可将 5 层纸雕沿 Z 轴展开并自由 360° 拖拽旋转，烟花与孔明灯直接在透明大雁塔与楼阁背后穿层绽放，点宫灯与画舫还能实时奏响唐乐五声音阶。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **Nano Banana 3 × Neon** | NB3 7 RGBA Layers · Antigravity | 2.37 MB | [`nb3/`](./nb3/) (1 files) | [Play EN](https://lab.finiyang.com/en/#nb3-changan-papercut) · [中文](https://lab.finiyang.com/#nb3-changan-papercut) |

## Original Prompt

```text
Stage 1 (Master Keyframe · Nano Banana 3, 16:9): Breathtaking 16:9 widescreen front-facing orthographic theatrical diorama illustration of the Tang Dynasty Chang'an Lantern Festival (长安上元灯会) crafted in exquisite multi-layered Chinese paper-cut shadow-box / pop-up book art style across five depth planes (indigo starry moon sky, Great Wild Goose Pagoda skyline, riverside Tang pavilions along a canal, wooden pleasure boat with pipa musician, and foreground vermilion bridge railings + weeping willows + crimson palace lanterns).

Stage 2 (Multi-Turn Native RGBA Layer Decomposition · Nano Banana 3): Using changan_master.jpg as the 1:1 visual reference, decompose 7 aligned layers & modular props with native transparent backgrounds: layer_0_sky (inpainted clean sky & moonlit canal), layer_1_pagoda (transparent skyline), layer_2_pavilions (transparent riverside banks with open canal corridor), layer_3_boat (isolated pipa pleasure boat), layer_4_foreground (vermilion proscenium bridge & corner willows with 100% open transparent center), prop_lantern (crimson-gold palace lantern), and prop_skylantern (carved Kongming sky lantern).

Stage 3 (Interactive 3D Shadow-Box Engine · Antigravity / Gemini 4 Neon): Assemble into a self-contained CSS 3D preserve-3d shadow-box with mouse parallax, interactive 3D Z-axis exploded orbit view, depth-occluded Canvas fireworks & sky lanterns between Layer 0 and Layer 1, animated canal reflections, pendulum-physics hanging lanterns, Dusk-to-Night atmosphere grading, NB3 7-Layer X-Ray Inspector modal, and procedural Web Audio Tang pentatonic pipa/guzheng chimes.
```

## Local Run

Enter any model build subfolder (e.g. `cd nb3`) and run:

```bash
npx serve .
# or: python3 -m http.server 8080
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
