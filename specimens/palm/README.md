# In Your Palm · Recursive 3D Interactive Short Story

> **掌心 · In Your Palm（无限递归 3D 互动短片）** · `2026-12-22` · Iterative visual study (多轮视觉实测)

![In Your Palm · Recursive 3D Interactive Short Story](../../previews/palm.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#palm) · [中文实测台](https://lab.finiyang.com/#palm)
- **Original X Post**: https://x.com/FiniYang/status/2135393674867474623

## Overview

- **EN**: A 5-minute recursive 3D interactive short story made with Claude Opus 5.6 in a single 124 KB offline HTML file (this live edition adds synced English subtitles throughout, with zero Three.js or external assets). In a rainy courtyard stands a glass dome holding the exact same yard and the exact same figure in a yellow raincoat. Reach your hand inside, and a giant hand descends from your own sky in real time — complete with palm crease lines, wet cobblestone reflections, PCF shadows, SSAO, and 44-tap bokeh DOF. Hang its lantern, shield it from the rain, drop in one last spark of light to bloom cherry blossoms across every layer, and lift your tiny self through 9 infinite self-similar palms while a single pentatonic melody plays simultaneously at 2×, 1×, and 1/4× speed.
- **ZH**: 与 Claude Opus 5.6 共同完成的一部约 5 分钟实时 3D 互动短片（原版仅 124 KB 单文件离线 HTML，本页同步配齐中英双语字幕，零 Three.js、零外部模型与贴图）。雨夜的院子里有一只玻璃罩，罩里是一模一样的院子与穿黄雨衣低头看的自己——你把手伸进去，天上也会伸下来一只一模一样的巨手，连掌纹都刻在皮肤上。挂灯、挡雨、放进最后一点光让双层院子同时放晴开满樱花，最后托起小小的自己穿过 9 层无限自相似递归掌心；连 Web Audio 五声配乐都在小人（2 倍速高八度）、你、巨人（1/4 速低两八度）三层尺度同步共鸣。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **Claude Opus 5.6** | 124 KB single file · Multiple revisions | 128 KB | [`opus56/`](./opus56/) (10 files) | [Play EN](https://lab.finiyang.com/en/#palm) · [中文](https://lab.finiyang.com/#palm) |

## Original Prompt

```text
与 Claude Opus 5.6 协作打磨的 5 分钟单文件无限递归 3D 互动短片《掌心》（In Your Palm）：
- 纯原生 WebGL2 渲染管线（零 Three.js / 零外部资产，原版 124 KB）：SDF 生成 11 根骨骼蒙皮的黄雨衣小人、独立眨眼与情绪表情、16 根骨骼的五指手掌（含指甲与掌心生命线/感情线 Shader），以及带瓦顶小屋、石板路、水洼平面实时反射、篱笆、灯柱与 5 级递归开花樱花树的完整院子。
- 12 采样 PCF 软阴影、SSAO 环境光遮蔽、44 采样焦外散景景深（DOF）、玻璃罩菲涅尔与穿透涟漪、雨滴/花瓣实例化渲染，支持 20× 尺度无限嵌套与 9 层无缝递归缩放。
- 纯 Web Audio 实时合成配乐与声景：同一段五声旋律在 2× 高八度（小人）、1×（你）、1/4× 低两八度（巨人）三层尺度同时演奏，配合挡雨低通闷声、雷声、玻璃触碰与灯笼碰撞音效。
```

## Local Run

Enter any model build subfolder (e.g. `cd opus56`) and run:

```bash
npx serve .
# or: python3 -m http.server 8080
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
