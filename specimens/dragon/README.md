# Draw a Dragon · Ink-Wash 3D Flight & Calligraphy Twist

> **画龙 · Draw a Dragon（水墨点睛飞行短片游戏）** · `2026-12-22` · Iterative visual study (多轮视觉实测)

![Draw a Dragon · Ink-Wash 3D Flight & Calligraphy Twist](../../previews/dragon.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#dragon) · [中文实测台](https://lab.finiyang.com/#dragon)
- **Original X Post**: https://x.com/FiniYang/status/2135577981745864758

## Overview

- **EN**: A 2.5-minute Chinese ink-wash 3D dragon flight game made with Claude Opus 5.6 in a single 127 KB offline HTML file (native EN / 中文 toggle built in, zero Three.js or external assets). Draw one brushstroke on woven Xuan paper and watch it sprout scales, antlers, whiskers, and claws; dot its eye to break off the page and ride your dragon across four living Chinese paintings — ink-wash mountains, monochrome thunder, mineral blue-green peaks with cranes, and sunset canyons full of leaping carp. Then the camera climbs 3,500 meters into the sky, the mountains dissolve back into paper, and you realize your entire flight path was writing the giant Chinese character 龙 (“dragon”), missing just one final dot. Dive down to splash the last dot in ink, and it carves your very first brushstroke into a vermilion seal you can save as a PNG.
- **ZH**: 与 Claude Opus 5.6 共同完成的一部约 2 分半钟水墨 3D 飞行交互作品（仅 127 KB 单文件离线 HTML，原生自带中英双语切换，零 Three.js、零外部贴图与音频）。在宣纸上随手画一笔，那一笔会直接长出鳞片、龙角和龙须；点睛之后破纸而出，由你御龙穿越「云起水墨」「惊雷暴雨」「青绿山水」「鱼跃暮色」四重画境。最后镜头拉升至三千多米高空、群山退回宣纸——你才发现整段 3D 飞行轨迹其实在纸上写下了一个巨大的「龙」字，还差最后一点；点击补上那一笔，青龙俯冲撞墨成点，还会把你开头画的第一笔刻成一枚朱红印章落款并支持导出 PNG。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **Claude Opus 5.6** | 127 KB single file · Multiple revisions | 126 KB | [`opus56/`](./opus56/) (12 files) | [Play EN](https://lab.finiyang.com/en/#dragon) · [中文](https://lab.finiyang.com/#dragon) |

## Original Prompt

```text
与 Claude Opus 5.6 协作打磨的 2.5 分钟单文件水墨 3D 飞行交互作品《画龙》（Draw a Dragon）：
- 纯原生 WebGL2（零 Three.js / 零外部素材，原版 127 KB，内置中文 / English 自动检测与切换）：宣纸纤维与飞白笔触着色器、手绘单笔即时骨骼化长成完整 3D 水墨长龙（龙角/龙须/鳞片/四爪/龙尾）。
- 四重无缝切换国画空间：壹·云起（宋画水墨群山与红日）、贰·惊雷（黑白雷雨闪电）、叁·青绿（千里江山图矿物质青绿与飞鹤，龙身同步转为青绿描金鳞）、肆·鱼跃（绯红暮色与跃龙门群鲤）。
- 核心结构反转：飞行路径同时在世界坐标底纸上绘出草书「龙」字的前几笔；终幕镜头升空 3,560m 群山淡出，玩家点下最后缺失的一点，巨龙俯冲化墨成点，并用玩家开局第一笔自动篆刻朱红印章落款（支持一键导出 PNG）。
- 纯 Web Audio 实时合成传统民乐管弦：古筝、竹笛、二胡、大鼓、铜锣、笔刷擦纸声、龙吟与雷鸣。
```

## Local Run

Enter any model build subfolder (e.g. `cd opus56`) and run:

```bash
npx serve .
# or: python3 -m http.server 8080
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
