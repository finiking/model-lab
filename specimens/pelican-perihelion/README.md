# Perihelion

> **近日点 · 3D 鹈鹕 360° 立体骑车** · `2026-11-08` · A/B comparison (AB 同题横评)

![Perihelion](../../previews/pelican-perihelion.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#pelican-perihelion:split) · [中文实测台](https://lab.finiyang.com/#pelican-perihelion:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2119474691727671736
- **Comparison X Post**: https://x.com/FiniYang/status/2116856735390683281

## Overview

- **EN**: A white pelican in a red scarf pedals into an offshore vertical loop and crosses the eclipse upside down. Compare how Sol and Astra couple its legs to the crank and animate the loose scarf at the top of the loop.
- **ZH**: 经典「鹈鹕骑自行车」的 3D 电影级升维题：戴红帽红围巾的白鹈鹕骑朱红竞速车，沿海上高架轨道加速冲进 360° 竖环、倒挂穿越日食。收录 GPT-6.2 Sol 与 GPT-6.2 Astra 两代灰度首测版本，重点观察双腿曲柄联动与登顶时围巾丝带的摆动物理。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Sol** | Early preview | 789 KB | [`gpt62-sol/`](./gpt62-sol/) (10 files) | [Play EN](https://lab.finiyang.com/en/#pelican-perihelion) · [中文](https://lab.finiyang.com/#pelican-perihelion) |
| **GPT-6.2 Astra** | Early preview | 1.39 MB | [`gpt62-astra/`](./gpt62-astra/) (9 files) | [Play EN](https://lab.finiyang.com/en/#pelican-perihelion:gpt62-astra) · [中文](https://lab.finiyang.com/#pelican-perihelion:gpt62-astra) |

## Original Prompt

```text
《近日点 · Perihelion》：制作一段实时三维可交互短篇（单 HTML 自包含交付）。一只戴红帽与长红围巾的白鹈鹕，骑一辆朱红色竞速自行车，沿着架在海面上的环形轨道加速冲刺，冲进巨大的 360° 垂直大竖环，在最高点倒挂穿过日食金环。要求左右脚踏 180° 反相真实踩踏联动、链条车轮同步旋转、登顶加速时红围巾丝带随风速自然摆动，支持时间轴拖拽、多机位切换与自由环绕观察。
```

## Local Run

Enter any model build subfolder (e.g. `cd gpt62-sol`) and run:

```bash
npx serve .
# or: python3 -m http.server 8080
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
