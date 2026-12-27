# Brass & Steam

> **暗金蒸汽机车 · 100% 爆炸拆解解剖室** · `2026-11-15` · Single-pass build (单轮极限)

![Brass & Steam](../../previews/brass-locomotive.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#brass-locomotive) · [中文实测台](https://lab.finiyang.com/#brass-locomotive)
- **Original X Post**: https://x.com/FiniYang/status/2122303514907214287

## Overview

- **EN**: Hydrogen built a 68-part Pacific locomotive in a single 26-minute pass. Inspect the Walschaerts valve gear at one-tenth speed, then separate the copper fire tubes and follow ten technical callouts.
- **ZH**: Gemini 4 Hydrogen (XHigh) 26 分钟单轮直出 4-6-2 太平洋型蒸汽机车交互式 CAD 解剖室：68 个程序化零件严丝合缝，华氏阀齿轮与曲柄连杆在 0.1x 慢放微距下精准咬合；一键进入子弹时间 100% 轴向爆炸拆解，抽出紫铜火管束内胆并展开 10 条零重叠技术引线标注。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **Gemini 4 Hydrogen** | XHigh · ~26m | 1.41 MB | [`hydrogen/`](./hydrogen/) (25 files) | [Play EN](https://lab.finiyang.com/en/#brass-locomotive) · [中文](https://lab.finiyang.com/#brass-locomotive) |

## Original Prompt

```text
Build a zero-external-asset 3D interactive showcase in Three.js + React Three Fiber + @react-three/postprocessing titled "BRASS & STEAM // Precision Locomotive CAD Studio" (《暗金蒸汽机车解剖室》).

1. Runtime Procedural Industrial Geometry (ZERO .glb/.obj or external textures): Construct a museum-grade 4-6-2 Express Steam Locomotive out of at least 55 distinct procedural sub-assemblies: riveted matte-black smokebox, exposed internal copper fire-tubes inside the boiler barrel, polished brass steam dome & whistle, cab with glowing firebox embers and pressure gauges, spoked driving wheels with counterweights, cowcatcher, headlamp volumetric cone, and sleeper track bed.
2. Mathematically Exact Walschaerts / Slider-Crank Linkage: Coupling rods, main connecting rods, crossheads, and piston rods MUST obey exact crank-slider kinematics driven by wheel rotation angle theta — zero floating detachment or mesh clipping at 0.1x slow-motion inspection. Synchronized chuffing steam puffs + procedural WebAudio steam chuff & brass whistle.
3. Interactive CAD Exploded-View Disassembly: Press SPACE or drag an EXPLODE ASSEMBLY (0% -> 100%) slider to transition into bullet-time and separate all parts along realistic engineering axes with crisp SVG/HTML leader-line callouts anchored to 3D centroids (e.g., MAIN ROD // RPM, FIRE-TUBE CORE // 624°C, DRIVING AXLE #2). Clicking any part isolates it in macro orbit.
4. 4 Camera & Lighting Presets: Studio Turntable, Wheel-Linkage Macro Follow, Rainy Night Viaduct Sprint, and X-Ray Blueprint Wireframe Mix.
```

## Local Run

Enter any model build subfolder (e.g. `cd hydrogen`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
