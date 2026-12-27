# Celestial Kunlun Palace

> **昆仑悬空天宫 · 九霄云海与浑天星轨** · `2026-12-06` · Same-prompt comparison (同题横评)

![Celestial Kunlun Palace](../../previews/kunlun-palace.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#kunlun-palace:split) · [中文实测台](https://lab.finiyang.com/#kunlun-palace:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2130237984490336608
- **Comparison X Post**: https://x.com/FiniYang/status/2134162410214937049

## Overview

- **EN**: One zero-asset brief for a floating Kunlun palace above a sea of clouds across three frontier models. GPT-6.3 Astra (max, 584 KB) packs 1.41M triangles at just 89 draw calls with Song-Ming mineral-blue mist and zero glare; preview Gemini 4 Neon 2 (XHigh, 30m 37s, 648 KB, 314k tris) fixes the prior Neon's blown-out eave bloom with crisp golden roof tiles, legible Lingxiao Hall plaque, Hexi painted beams and serene ink-scroll mood; prior Gemini 4 Neon (24m 47s, 665 KB, 493k tris) remains alongside for direct comparison.
- **ZH**: 同一份《昆仑悬空天宫》纯动态奇观规格书，同台实测 GPT-6.3 Astra (max)、灰测 Gemini 4 Neon 2 (XHigh) 与旧版 Gemini 4 Neon (XHigh)。Astra 在 584 KB 单文件里雕出 141.5 万三角面（仅 89 Draw Calls），实现宋明山水长卷般的青金撞色与零过曝构图；2026-12-27 灰测 Neon 2 (30m 37s · 648 KB · 313.5K 面) 彻底解决旧版飞檐泛光过曝问题，「凌霄宝殿」金字匾额、和玺彩画、汉白玉龙纹丹陛与水墨卷轴氛围清晰锐利；旧版 Neon (24m 47s · 665 KB · 493K 面) 呈现浓烈国漫仙侠金霞风格，三版均支持朝霞/灯夜/水墨三境与空格「浑天星阵共鸣」。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | max · 1-Pass · 1.41M Tris | 584 KB | [`astra/`](./astra/) (14 files) | [Play EN](https://lab.finiyang.com/en/#kunlun-palace) · [中文](https://lab.finiyang.com/#kunlun-palace) |
| **Gemini 4 Neon 2** | XHigh preview · 1-Pass · 314K Tris | 648 KB | [`neon2/`](./neon2/) (15 files) | [Play EN](https://lab.finiyang.com/en/#kunlun-palace:neon2) · [中文](https://lab.finiyang.com/#kunlun-palace:neon2) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 24m 47s | 665 KB | [`neon/`](./neon/) (16 files) | [Play EN](https://lab.finiyang.com/en/#kunlun-palace:neon) · [中文](https://lab.finiyang.com/#kunlun-palace:neon) |

## Original Prompt

```text
# CELESTIAL KUNLUN PALACE // 昆仑悬空天宫 · 九霄云海与浑天星轨大阵

Build a cinema-grade, standalone interactive 3D megascale Eastern mythic architectural showcase of the **Celestial Kunlun Palace (`昆仑悬空天宫 · 九霄云海、玉宇琼楼与三重浑天星轨金环`)**, in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

**STRICT CREATIVE DIRECTIVE**:
- **NO explosions, NO combat, NO CAD Explode / Disassembly mode, NO floating text callout cards** — pure Eastern monumental majesty, classical architecture craftsmanship, rolling cloud-sea atmosphere, and celestial kinetic poetry.
- Initialize or reuse Vite + Three.js + TypeScript + `vite-plugin-singlefile` in the current directory. Build all 3D palace/mountain/armillary geometry, procedural Canvas2D PBR textures (`Color`, `Normal`, `Roughness`, `Emissive`), custom GLSL cloud-sea / golden-aura / sky-lantern shaders, minimalist HUD, and WebAudio procedurally from scratch, and self-verify in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) before finishing.

## 1. Eastern Mythic Megastructure & Celestial Kinetic Architecture
- **Cloud-Wrapped Floating Jade-Peaks & Grand Stepped Terrace (`云巅群峰与汉白玉须弥座`)**:
  - Central towering jagged dark-ink limestone summit encircled by 6 satellite cloud-piercing rock spires, crowned by sweeping tiered **white-jade carved balustraded terraces (`汉白玉台基与云纹石栏`)** and long soaring **arched white-marble sky-bridges (`凌空玉桥`)** spanning seamlessly across the misty chasms!
- **Monumental Classical Celestial Palace Complex (`玉宇琼楼与重檐宝殿`)**:
  - Authentic Eastern architectural proportions (strict zero clipping!):
    - **Central Grand Celestial Hall (`凌霄主殿`)**: Triple-eaved curved sweeping hip-and-gable roof (`重檐歇山顶`) tiled in gleaming glazed imperial gold & deep celadon-jade (`琉璃金瓦`), upturned dragon-ridge flying eaves (`飞檐翘角`), layered `DouGong` bracket silhouettes (`斗拱`), vermilion lacquered columns (`朱漆巨柱`), and glowing warm lattice doors & paper windows!
    - Flanking symmetrical side pavilions, 2 towering octagonal multi-story **Celestial Star Pagodas (`九层星阁`)** on satellite peaks, and grand monumental **South Heaven Gate (`南天牌坊巨门`)** anchoring the foreground cloud-stair approach!
- **Three Colossal Rotating Bronze-Gold Celestial Armillary Rings (`三重悬空浑天星轨金环`)**:
  - Encircling the entire palace peak high in the sky: **3 titanic, silently counter-rotating ancient gilded bronze-gold armillary rings** etched with luminous star-constellation glyphs, 28 lunar-mansion markers, and orbiting glowing golden celestial orbs — gliding majestically without ever clipping the pagoda spires!
- **Boundless Rolling Nine-Heaven Cloud Sea, Cranes & Sky Lanterns (`九霄云海、仙鹤巡游与千盏孔明灯`)**:
  - Multi-layered custom **GLSL billowing cloud ocean** surging gracefully around the cliff bases and under the arched jade bridges.
  - 20–30 articulated luminous **white-jade cranes (`群鹤翔云`)** banking smoothly around the golden eaves, plus hundreds of warm glowing **rising sky-lanterns (`千盏天灯`)** drifting upward from the terraces into the rotating celestial rings!

## 2. Three Mythic Atmospheres (`Key 3`) & Cinema Lighting (Strictly ZERO Neon-Green UI)
- Palette for HUD: obsidian ink `#09090e`, jade ivory `#f5efe2`, imperial gold `#e8b64a`, palace vermilion `#d9452e`, starlight azure `#6bb8ff`.
- `ACESFilmicToneMapping` + `EffectComposer` + restrained `UnrealBloomPass` (`>= 0.88`, zero whiteout) + atmospheric golden-mist & subtle ink-wash vignette `ShaderPass`.
- **3 Atmospheres**:
  1. `朝霞金海天宫` (**Default Hero**: blazing golden-crimson dawn breaking across the boundless nine-heaven cloud sea, bathing glazed golden roofs, vermilion pillars, white-jade bridges, and rotating armillary rings in divine warm sunlight!)
  2. `星汉玉宇灯夜` (Deep indigo starry firmament — warm amber palace lanterns, hundreds of rising sky-lanterns, illuminated constellation runes on the three bronze armillary rings, and cool moonlit silver clouds below!)
  3. `青墨仙雾水墨` (Ethereal high-mountain mist in restrained Song-dynasty mineral-blue & warm-ink tones — drifting veil-like clouds revealing gilded palace eaves & circling white cranes like a living 3D ink-and-gold scroll!)
- **4 Pure Camera Views & Living Action (NO Explode)**:
  - `1 九霄天宫全景` (`Hero`: majestic elevated establishing view presenting the South Heaven Gate, jade bridges, triple-eaved Grand Palace, flanking pagodas, rolling cloud sea, and towering golden armillary rings!)
  - `2 南天玉桥仰望` (`Gate`: awe-inspiring low-angle approach from the cloud-stair South Gate looking along the arched white-marble bridge straight up toward the glowing Grand Palace and rotating sky-rings!)
  - `3 飞檐星环近景` (`Eaves`: intimate architectural glide skimming past golden curved eaves, glowing vermilion lanterns, circling cranes, and etched bronze armillary bands!)
  - `4 云巅星阵俯瞰` (`Zenith`: grand aerial perspective showcasing the concentric geometric symmetry of the palace complex nested inside the three rotating celestial rings!)
  - `Space 浑天星阵共鸣` (Triggers a breathtaking ceremonial alignment: all three gilded celestial rings smoothly align along the palace axis, constellation glyphs brighten in cascading gold, sky-lanterns surge upward, and soft golden god-rays radiate across the cloud sea!).

## 3. Eastern Soundscape & Chrome Metal QA Hooks
- Procedural WebAudio (`src/audio.ts`): warm pentatonic plucked guzheng/chime harmonics, deep resonant temple bronze bell (`编钟/古钟`), gentle cloud-sea mountain breeze, and soft crystalline celestial chime swell on `Space` (`RMS ~0.12–0.15`, `Peak <= 0.82`).
- Chrome Metal safety: NO `transmission > 0` with MSAA `EffectComposer`, `THREE.PCFShadowMap`, safe GLSL math.
- Expose `window.__setDioramaState`, `window.__advanceSimulation(dt)`, `window.__setCameraPose`, `window.__getDioramaMetrics`. Build (`npm run build:wall`), verify across all views & moods in Chrome Metal (`1440×810`), save `qa/overview.jpg` + `qa/report.json`.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
