# Inside a Rangefinder

> **透明复古旁轴胶片机（两句话盲测）** · `2026-11-22` · Same-prompt comparison (同题横评)

![Inside a Rangefinder](../../previews/leica-rangefinder.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#leica-rangefinder:split) · [中文实测台](https://lab.finiyang.com/#leica-rangefinder:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2124350946935459867

## Overview

- **EN**: Two Chinese sentences and no UI instructions produced three cameras. Astra built a 1954 optical exhibit. Neon made a transparent camera with NEONPAN 400 film in 10m 16s. Carbon coupled the film perforations, cloth shutter and viewfinder frame.
- **ZH**: 只给两句中文需求、零 UI 提示词，盲测对撞 GPT-6.2 Astra (xhigh)、Gemini 4 Neon (High) 与 Gemini 4 Carbon (High)。Astra 主动搭出米白底色的 1954 光学博物馆交互画册，克制极简；Neon 仅用 10 分 16 秒直出全透机身与 NEONPAN 400 彩蛋胶卷；Carbon 则把 TRI-X 400 齿孔走片、双布帘横走快门和联动旁轴亮框全做了出来。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | xhigh · 44m 12s | 848 KB | [`astra/`](./astra/) (11 files) | [Play EN](https://lab.finiyang.com/en/#leica-rangefinder) · [中文](https://lab.finiyang.com/#leica-rangefinder) |
| **Gemini 4 Neon** | High · 10m 16s | 863 KB | [`neon/`](./neon/) (17 files) | [Play EN](https://lab.finiyang.com/en/#leica-rangefinder:neon) · [中文](https://lab.finiyang.com/#leica-rangefinder:neon) |
| **Gemini 4 Carbon** | High · 25m 23s | 1.22 MB | [`carbon/`](./carbon/) (20 files) | [Play EN](https://lab.finiyang.com/en/#leica-rangefinder:carbon) · [中文](https://lab.finiyang.com/#leica-rangefinder:carbon) |

## Original Prompt

```text
用纯代码（Three.js + WebAudio，零外部模型和贴图）在浏览器里做一台半透明外壳的复古旁轴胶片相机，能直接透过机身看到里面精密咬合的黄铜卷片齿轮、胶片暗盒和快门帘幕。鼠标扳动顶部过片扳手再按下快门键时，要有真实的齿轮联动卷片、光圈叶片收缩、快门咔嚓声和取景器闪光反馈，同时支持拖动画面 360° 近距离把玩多层镀膜镜头反光。
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
