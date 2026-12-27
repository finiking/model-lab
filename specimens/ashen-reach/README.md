# Ashen Reach

> **苍岚之境 · 3D 半开放世界 RPG 切片** · `2026-11-01` · Single-pass engineering (单轮极限工程)

![Ashen Reach](../../previews/ashen-reach.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#ashen-reach) · [中文实测台](https://lab.finiyang.com/#ashen-reach)
- **Original X Post**: https://x.com/FiniYang/status/2116886715596243396

## Overview

- **EN**: Astra’s second preview test asks how much of an action RPG one model can organize at once. Its 20-plus modules cover terrain, character hands and faces, turning gaits, combat effects, quests and inventory.
- **ZH**: GPT-6.2 Astra 灰度测试第二弹（原帖 6.2 万浏览）：检验单模型一次性组织 20+ 模块（地形地貌、角色手部与面部装配、急转换步步态、风刃与震地粒子特效、任务背包面板）的工程复杂度上限。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | Second preview | 2.61 MB | [`gpt62-astra/`](./gpt62-astra/) (23 files) | [Play EN](https://lab.finiyang.com/en/#ashen-reach) · [中文](https://lab.finiyang.com/#ashen-reach) |

## Original Prompt

```text
一口气用纯前端 WebGL / Three.js 做一个可直接跑起来的 3D 半开放世界动作 RPG 垂直切片《苍岚之境》，包含可探索高低差地形与遗迹、带步态与急转换步的主角第三人称操控、近战连段刀光与震地粒子特效、怪物交战反馈、合成音效与 HUD 面板。
```

## Local Run

Enter any model build subfolder (e.g. `cd gpt62-astra`) and run:

```bash
npx serve .
# or: python3 -m http.server 8080
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
