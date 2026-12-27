# TP-7 Field Recorder

> **TP-7 桌面拉丝铝合金磁带机** · `2026-11-15` · Two-sentence blind test (两句盲测)

![TP-7 Field Recorder](../../previews/tp7-field-deck.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#tp7-field-deck) · [中文实测台](https://lab.finiyang.com/#tp7-field-deck)
- **Original X Post**: https://x.com/FiniYang/status/2122255731411849691

## Overview

- **EN**: A two-sentence blind test produced a spinning metal deck, a synthesized lo-fi loop and hands-on pitch bending. The model also added a cutting mat and a coiled orange cable without being asked.
- **ZH**: 两句话盲测直出、全程零外部模型与贴图。中心金属转盘匀速播放温暖合成器 Lo-Fi，鼠标按住直接物理刹停、正反拨动实时搓碟变调（Scratch & Pitch-bend），连底下的工程切割刻度垫和橙色螺旋音频线都是模型主动补的戏。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **Gemini 4 Hydrogen** | XHigh | 1.33 MB | [`hydrogen/`](./hydrogen/) (10 files) | [Play EN](https://lab.finiyang.com/en/#tp7-field-deck) · [中文](https://lab.finiyang.com/#tp7-field-deck) |

## Original Prompt

```text
用纯代码（Three.js + WebAudio，零外部模型和贴图）在浏览器里做一台 Teenage Engineering TP-7 风格的桌面拉丝铝合金迷你磁带录音机。磁带转盘一直在匀速旋转播放一段温暖的合成器 Lo-Fi 循环乐，我可以用鼠标按住金属转盘直接物理刹停或正反搓碟变调（Scratch & Pitch-bend），侧面机械拨杆和橙色实体按键都能按下去并伴随清脆机械咔哒声和电平表跳动。
```

## Local Run

Enter any model build subfolder (e.g. `cd hydrogen`) and run:

```bash
npx serve .
# or: python3 -m http.server 8080
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
