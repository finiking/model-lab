# Dusk on the Huangpu

> **浦江入夜 · 陆家嘴微缩灯光秀** · `2026-11-18` · Iterative visual study (多轮视觉实测)

![Dusk on the Huangpu](../../previews/pujiang-dusk.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#pujiang-dusk) · [中文实测台](https://lab.finiyang.com/#pujiang-dusk)

## Overview

- **EN**: The view from the Bund looks across to the Oriental Pearl and Lujiazui towers, all built in code. During the 20-second light show, building groups light up in sequence as a ferry crosses their reflections.
- **ZH**: 从外滩看向陆家嘴，东方明珠与“三件套”由代码搭成。20 秒灯光秀里，沿江楼群分组亮起，塔上的射灯扫过天空与水面，一艘轮渡从彩色倒影中穿过。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.2 Astra** | Multiple revisions | 3.66 MiB | [`astra/`](./astra/) (28 files) | [Play EN](https://lab.finiyang.com/en/#pujiang-dusk) · [中文](https://lab.finiyang.com/#pujiang-dusk) |

## Original Prompt

```text
# 浦江入夜

制作一个全屏、可交互的上海微缩建筑沙盘网页。默认从外滩一侧越过黄浦江的弯道看陆家嘴，第一眼能凭轮廓辨认东方明珠、金茂大厦、上海环球金融中心和上海中心。允许压缩水平距离，让四座建筑彼此错开，保留相对高度。外滩用连续的石砌街区、钟楼与穹顶交代尺度。

画面像一件放在摄影棚里的城市模型。用长焦俯视构图，完整保留底座与投影。默认蓝调时刻，窗灯疏密有别，岸灯和城市轮廓在江里形成柔和倒影。提供暖阳模式，用同一机位对照材质与细节。

新增可切换的「灯光秀」。参考真实浦江光影秀的楼宇联动和东方明珠的扇形射灯。沿岸办公楼的灯带分组接力，东方明珠的光束有明确的出光位置与扫动方向，江面反射正在演出的灯色。安排一段能平滑循环的演出，保持地标轮廓清晰。

城市、岸线和镜头保持稳定。一艘小轮渡沿弯道行驶，留下一对逐渐消散的尾流。江面有微弱自然波动，鼠标或手指划过水面时，局部产生向外扩散、随后衰减的涟漪。倒影随波轻颤。提供浪高、触水强度和轮渡航速三个参数。

使用 Vite、React、TypeScript、Three.js、React Three Fiber v9、drei、postprocessing 和 Leva。地标、街区、船、植被和码头全部程序化建模，不加载建筑模型、地图瓦片或城市照片。水面高度场独立成 hook，使用 GPU 双缓冲。移动端自动调低画质，目标桌面 60 fps、手机 30 fps。交付可本地直接打开的网页、源码和相同镜位的实机渲染预览。
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
