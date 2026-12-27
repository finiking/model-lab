# 24 Solar Terms Astronomical Almanac · Ecliptic Dial & Gnomon Shadows

> **二十四节气天文年鉴 · 黄道星盘与檐下圭表** · `2026-12-23` · Iterative visual study (多轮视觉实测)

![24 Solar Terms Astronomical Almanac · Ecliptic Dial & Gnomon Shadows](../../previews/solar-terms-almanac.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#solar-terms-almanac) · [中文实测台](https://lab.finiyang.com/#solar-terms-almanac)
- **Original X Post**: https://x.com/FiniYang/status/2135633960105660488

## Overview

- **EN**: Skipping 3D sandboxes, this is a zero-dependency 66 KB single-file Chinese 24 Solar Terms Astronomical Almanac built with Claude Opus 5.6 (zero external fonts or scripts, verified zero-overlap on desktop and mobile). On the left sits a draggable 360° ecliptic dial ringed with all 72 traditional pentads and an orthographic Earth showing axial tilt (23.44°) and day/night terminator arcs. Top-right renders a real-time Chinese timber eaves & 8-chi bronze gnomon shadow theater — switch to Summer Solstice Guangzhou (23.1°N) to see 89.66° noon altitude, 0.05-chi shadow, and sun-to-the-north full shade; switch to Winter Solstice Harbin (45.8°N) to watch low winter sunlight flood the back north wall (21.10-chi shadow, 08h28m daylight). Bottom-right compares annual day-length and noon-altitude curves across two cities, while seasonal autoplay synthesizes Web Audio guqin harmonics tuned to the four classical pentatonic modes.
- **ZH**: 不测 3D 沙盒，用 Claude Opus 5.6 零外部依赖写就的一页《中国二十四节气天文年鉴》（离线单文件 66 KB，0 外部字体与脚本，桌面与手机均通过零重叠验收）。左侧为 360° 可拖曳黄道星盘、全圈《月令七十二候》与带 23.44° 倾角晨昏线的地球正投影；右上为中式古建挑檐与八尺青铜圭表实时日影剧场——切到夏至广州准确算出正午日高 89.66°、影长 0.05 尺并标出「日在北、前檐全荫」，切到冬至哈尔滨阳光斜灌室内「上北墙 3.1 尺」、影长 21.10 尺；右下叠加双城全年昼长与正午日高曲线，点「四季流转」还会按春角夏徵秋商冬羽奏出 WebAudio 古琴泛音与风铃。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **Claude Opus 5.6** | 66 KB single file · Multiple revisions | 66 KB | [`opus56/`](./opus56/) (1 files) | [Play EN](https://lab.finiyang.com/en/#solar-terms-almanac) · [中文](https://lab.finiyang.com/#solar-terms-almanac) |

## Original Prompt

```text
构建一个纯原生零依赖、离线单文件《中国二十四节气 · 天文黄经轨道与光影交互年鉴》：
1. 真实天文数学引擎（基于太阳视黄经 0°–360°、黄赤交角 23.4393° 与球面三角公式）：支持拖动 360° 黄道星盘与 24 节气精确定位，切换哈尔滨/北京/杭州/广州/拉萨/漠河或自定义纬度，实时算出赤纬、正午太阳高度角、日出日落、昼夜时长与传统八尺圭表正午影长。
2. 中国传统色 × 瑞士网格印刷年鉴风格（严禁廉价 AI 卡片堆砌）：左主区为黄道星盘与地球 23.44° 倾角晨昏线及七十二候；右上区为中式挑檐亭台与八尺圭表 24 小时实时光影（直观演示夏遮烈日、冬纳暖阳）；右下区为双城全年昼长与太阳高度双曲线对照图与三候卡片。
3. 支持「四季流转」自动演示与轻柔 WebAudio 古琴泛音，按 H 切换纯图展示态，桌面 1440×900 与手机 390×844 均零溢出零重叠。
```

## Local Run

Enter any model build subfolder (e.g. `cd opus56`) and run:

```bash
npx serve .
# or: python3 -m http.server 8080
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
