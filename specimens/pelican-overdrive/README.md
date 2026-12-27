# Pelican Overdrive

> **PELICAN // OVERDRIVE · 机甲鹈鹕骑车** · `2026-10-23` · A/B comparison (AB 同题横评)

![Pelican Overdrive](../../previews/pelican-overdrive.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#pelican-overdrive:split) · [中文实测台](https://lab.finiyang.com/#pelican-overdrive:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2113689317545795727

## Overview

- **EN**: A mechanical pelican has articulated metal feathers and a glowing throat pouch. The feet must stay on the pedals while the cranks remain 180 degrees apart. Compare Argon’s exhaust with Kimi’s mechanical construction.
- **ZH**: 纯内联 SVG + 原生 JS 硬核矢量基准题：既要一眼认出带发光喉囊与分层金属羽片的机甲白鹈鹕，又要保证左右曲柄 180° 相位差、双脚贴合踏板与膝关节逆向弯曲，按 Space / BOOST 点燃青蓝反应炉喷口尾焰。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **Gemini 4 Argon** | SVG original output | 74 KB | [`argon/`](./argon/) (1 files) | [Play EN](https://lab.finiyang.com/en/#pelican-overdrive) · [中文](https://lab.finiyang.com/#pelican-overdrive) |
| **Kimi K3.1 Pro** | SVG original output | 36 KB | [`kimi-k31/`](./kimi-k31/) (1 files) | [Play EN](https://lab.finiyang.com/en/#pelican-overdrive:kimi-k31) · [中文](https://lab.finiyang.com/#pelican-overdrive:kimi-k31) |

## Original Prompt

```text
请直接制作一个酷炫机甲版「鹈鹕骑自行车」的可运行视觉作品。用一个完整HTML交付，主体由你原创绘制的内联SVG构成，CSS/JS全部内联，不使用外部图片、视频、字体或库。

主角必须一眼认出是鹈鹕：长而厚的鸟喙、明显下喙喉囊、鸟类头颈与身躯比例；同时是设计精密的未来机甲。陶瓷白与深枪灰装甲，少量橙红警示涂装，青蓝发光反应炉，外露液压关节、线缆和分层金属羽片；鸟喙像航空器整流罩，半透明喉囊里有发光能量核心。不要把它画成普通机器人戴鸟头。

鹈鹕以低伏竞速姿态骑一辆未来自行车，两个机械脚踩踏板，两翼末端抓住车把。自行车必须有清晰且合理的前后轮、车架、前叉、把手、曲柄、踏板、齿盘和链条。踩踏要持续自然，左右曲柄相差180度，脚始终贴着对应踏板，膝关节随之弯曲；车轮旋转、辐条、曲柄和链条的运动方向一致。提供正常骑行的无缝动画循环，另设一个小小的 BOOST 按钮或空格键，触发约2秒的反应炉点亮、加速、喷口尾焰和速度线增强。
```

## Local Run

Enter any model build subfolder (e.g. `cd argon`) and run:

```bash
npx serve .
# or: python3 -m http.server 8080
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
