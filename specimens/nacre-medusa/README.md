# Pelagic Atlas · Plicate Medusa

> **浮游形态志 · 绮缘水母** · `2026-12-07` · Single-pass build (单轮极限)

![Pelagic Atlas · Plicate Medusa](../../previews/nacre-medusa.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#nacre-medusa) · [中文实测台](https://lab.finiyang.com/#nacre-medusa)
- **Original X Post**: https://x.com/FiniYang/status/2129754671460016167

## Overview

- **EN**: A pure-code pelagic specimen study built with Codex (GPT-6.3 Astra) in a single 570 KB offline HTML bundle with zero external meshes or textures. A custom WebGL 2 GPU surface solver drives 24 tentacles, 14,400 violet-beaded micro-filaments (tunable up to 30,000), microscopic bell pores, a coral-orange folded inner cavity, pearlescent oral arms, and a 3.9-second pulsing cycle. Click layers 01 through 07 on the left to watch the jellyfish build itself from a bare bell dome to full living motion.
- **ZH**: Codex (GPT-6.3 Astra) 纯代码直出的深海浮游生物标本观察室《绮缘水母 · Plicate medusa》（离线单文件 570 KB，零外部 3D 模型与贴图）。内置 WebGL 2 GPU 曲面求解器实时驱动 24 条口腕触手、14,400 根紫色微珠细丝（参数面板最高可拉至 30,000 根）、微距伞面气孔、珊瑚色褶皱内腔与 3.9 秒呼吸脉动周期，并支持左侧从 01 伞体母体一路逐层展开至 07 脉动动画。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | Codex · WebGL 2 GPU | 570 KB | [`astra/`](./astra/) (14 files) | [Play EN](https://lab.finiyang.com/en/#nacre-medusa) · [中文](https://lab.finiyang.com/#nacre-medusa) |


## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
