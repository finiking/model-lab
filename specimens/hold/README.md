# Hold · 8-Minute Interactive Particle Short Film

> **按住 · Hold（8 分钟心跳交互粒子短片）** · `2026-12-22` · Iterative visual study (多轮视觉实测)

![Hold · 8-Minute Interactive Particle Short Film](../../previews/hold.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#hold) · [中文实测台](https://lab.finiyang.com/#hold)
- **Original X Post**: https://x.com/FiniYang/status/2135344830968730094

## Overview

- **EN**: An 8-minute interactive short film made with Claude Opus 5.6 in a single 140 KB offline HTML file (this live edition adds synced English subtitles throughout). Before it begins, you tap your own heartbeat 8 times — from then on, the entire real-time synthesized score (piano, strings, choir, and whale song) locks to your actual BPM. There is only one control: hold and release. From the Big Bang, cosmic web, first star, spiral galaxy, cooling Earth, DNA, humpback whale, and cherry blossom tree to a fetus, two people holding hands under the Milky Way, and "you", every scene uses the exact same 1,048,576 WebGL2 particles — not one more, not one less.
- **ZH**: 与 Claude Opus 5.6 共同完成的一部约 8 分钟实时互动短片（原版 140 KB 单文件离线 HTML，本页同步配齐中英双语字幕，零外部库、贴图与音频）。开始前先摸着胸口按八下自己的心跳，整部片子实时合成的钢琴、弦乐、合唱与鲸歌都锁死在你的真实心率上。全片只有「按住」和「松手」一个动作：从大爆炸、宇宙网、恒星、旋涡星系、熔岩地球与海洋、DNA、深海座头鲸、樱花树、子宫胎儿到银河下牵手的两个人与发光的「你」，屏幕从头到尾始终是同一批 1,048,576 颗粒子，一颗没多，一颗没少。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **Claude Opus 5.6** | 140 KB single file · Multiple revisions | 148 KB | [`opus56/`](./opus56/) (10 files) | [Play EN](https://lab.finiyang.com/en/#hold) · [中文](https://lab.finiyang.com/#hold) |

## Original Prompt

```text
与 Claude Opus 5.6 协作打磨的 8 分钟单文件实时互动短片《按住》（Hold）：
- 纯原生 WebGL2 浮点 FBO（1024×1024 = 1,048,576 颗粒子，移动端自动降档至 512×512），全程同一批粒子守恒演化，配合 Depth Pre-pass 深度预通道与 7 级升降采样 HDR Bloom、体积光束、引力透镜、色散与 ACES 色调映射。
- 15 套纯数学/SDF 雕刻形体（Zel'dovich 宇宙网、日珥恒星、4 臂旋涡星系、720×360 真实大陆位图地球、DNA 双螺旋、SDF 座头鲸、8 级递归樱花树、带脐带与闭眼五官的胎儿、银河下牵手长大与消散的两个人、发光人体）。
- 纯 Web Audio 实时合成配乐（4 音区钢琴、3.8 秒卷积混响、三共振峰合唱、FM 钟声、鲸鸣），节奏完全锁定序幕采集的观众真实心跳 BPM。
- 交互极简到只剩「按住 / 松手」；最后一幕按住维持「你」成型，播完台词仍不松手 14 秒后触发隐藏对话彩蛋。
```

## Local Run

Enter any model build subfolder (e.g. `cd opus56`) and run:

```bash
npx serve .
# or: python3 -m http.server 8080
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
