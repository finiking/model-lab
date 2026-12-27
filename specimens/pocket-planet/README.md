# Pocket Planet

> **掌中造物星盘 · 微缩行星演化球** · `2026-11-18` · Same-prompt comparison (同题横评)

![Pocket Planet](../../previews/pocket-planet.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#pocket-planet:split) · [中文实测台](https://lab.finiyang.com/#pocket-planet:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2121485828568592711

## Overview

- **EN**: Hydrogen, Sol Max and Astra each built the same brass astrolabe. The Astra edition received a visual review and adjustments. Drop a meteor at a chosen point or follow the train into a frozen polar night.
- **ZH**: 同一份星盘题，Gemini 4 Hydrogen、GPT-6.1 Sol Max 和 GPT-6.2 Astra 各做一版。11 月 18 日新增的 Astra 版经过画面复查与调整。可以指定陨石落点，或让小火车驶入冰封极夜。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **Gemini 4 Hydrogen** | 23m 08s | 1.32 MB | [`hydrogen/`](./hydrogen/) (8 files) | [Play EN](https://lab.finiyang.com/en/#pocket-planet) · [中文](https://lab.finiyang.com/#pocket-planet) |
| **GPT-6.1 Sol** | Max · 40m 05s | 1.29 MB | [`sol/`](./sol/) (8 files) | [Play EN](https://lab.finiyang.com/en/#pocket-planet:sol) · [中文](https://lab.finiyang.com/#pocket-planet:sol) |
| **GPT-6.2 Astra** | xhigh | 1.21 MiB | [`astra/`](./astra/) (7 files) | [Play EN](https://lab.finiyang.com/en/#pocket-planet:astra) · [中文](https://lab.finiyang.com/#pocket-planet:astra) |

## Original Prompt

```text
制作《掌中造物星盘 · 微缩行星演化球》(Pocket Planet: Brass Astrolabe Terrarium) —— Three.js + React Three Fiber + Postprocessing，零外部资产：
1. 外层：带刻度铭文的旋转黄铜浑天仪环 + 高透菲涅尔玻璃球罩（内部星球保持清澈通透不发白）。
2. 内核：低多边形活体微缩星球，含动态海岸泡沫水体着色器、翠绿平原、发光春林、雪峰、漂浮云环，以及沿赤道轨道吐烟环行的发光微缩火车。
3. 四大造化交互：
   - [1] 春暖造林：生长发光林木与花丛，火车提速
   - [2] 陨石撞击（或点击星球表面任意位置）：召唤火焰陨石砸出熔岩坑，并掀起扩散全球的环形海啸波
   - [3] 极地冰河与极光：海面冻结成折面冰架，两极升起翡翠/紫罗兰极光带
   - [4] 晨昏星盘：平滑拨动黄金日照与生物发光夜景。
```

## Local Run

Enter any model build subfolder (e.g. `cd hydrogen`) and run:

```bash
npx serve .
# or: python3 -m http.server 8080
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
