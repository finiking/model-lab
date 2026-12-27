# Hallelujah Floating Mountains & Bioluminescent Night

> **阿凡达 · 潘多拉哈利路亚悬浮群山** · `2026-12-11` · Same-prompt comparison (同题横评)

![Hallelujah Floating Mountains & Bioluminescent Night](../../previews/hallelujah-floating-mountains.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#hallelujah-floating-mountains:split) · [中文实测台](https://lab.finiyang.com/#hallelujah-floating-mountains:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2131239871096426873

## Overview

- **EN**: The same zero-asset Pandora Hallelujah Floating Mountains brief handed to GPT-6.3 Astra (max) and Gemini 4 Neon (XHigh) in a single pass. Astra packs 3.60M triangles into a 548 KB single file (238–280 draw calls, 60 FPS): 22 floating basalt monoliths, a dramatic vine-draped stone arch, 4,476 canopy trees, 688 hanging vines, 7 cascading waterfalls, and Polyphemus rising behind morning mist, bioluminescent night, and amber storm skies with zero clipped pixels. Neon (21m 28s, 652 KB, 467K triangles, 161 draw calls) brings vibrant cyan-violet bioluminescence and colorful soaring flyers. Both offer 4 camera views, 3 moods, and a Space-triggered bioluminescent tide pulse.
- **ZH**: 同一份《阿凡达 · 潘多拉哈利路亚悬浮群山》零外部资产规格书，一轮直出同台实测 GPT-6.3 Astra (max) 与 Gemini 4 Neon (XHigh)，两家再次拉出悬殊的几何密度与电影美学分野。Astra 在仅 548 KB 的离线单文件里硬塞进 360 万三角面（238–280 Draw Calls 稳跑 60 FPS），22 座层叠悬浮玄武岩孤峰、垂藤巨型石拱、4,476 棵冠层雨林、688 根悬藤、7 道云海银瀑与远空巨行星波吕斐摩斯一气呵成，晨雾/荧光夜/暮金霞光三境零过曝；Neon 用 21m 28s（652 KB、46.7 万面、161 DC）呈现高饱和蓝紫荧光夜幕与七彩掠飞翼兽，两版均支持 4 机位、三境切换与空格触发全山荧光脉动潮汐。

> **Fan / Tribute Notice**: Unofficial non-commercial technical benchmark only. No third-party IP or trademark rights are granted.

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | max · 1-Pass · 3.60M Tris | 548 KB | [`astra/`](./astra/) (12 files) | [Play EN](https://lab.finiyang.com/en/#hallelujah-floating-mountains) · [中文](https://lab.finiyang.com/#hallelujah-floating-mountains) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 21m 28s | 652 KB | [`neon/`](./neon/) (19 files) | [Play EN](https://lab.finiyang.com/en/#hallelujah-floating-mountains:neon) · [中文](https://lab.finiyang.com/#hallelujah-floating-mountains:neon) |

## Original Prompt

```text
# HALLELUJAH FLOATING MOUNTAINS // 潘多拉 · 哈利路亚悬浮群山、云海瀑布与荧光夜幕

Build a cinema-grade, standalone interactive 3D megascale fantasy-scifi showcase of the **Hallelujah Floating Mountains (`潘多拉 · 哈利路亚悬浮群山、多级悬瀑与云海生态`)**, in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

**STRICT CREATIVE DIRECTIVE**:
- **NO explosions, NO battle, NO CAD Explode / Disassembly mode, NO floating text callout cards** — pure monumental visual beauty, living ecological motion, and cinematic camera immersion.
- Initialize or reuse Vite + Three.js + TypeScript + `vite-plugin-singlefile` in the current directory. Build all 3D terrain/monoliths, procedural Canvas2D PBR textures (`Color`, `Tangent-Space Normal`, `Roughness`, `Emissive`), custom GLSL waterfall/cloud-sea/bioluminescence shaders, flocking winged creatures, minimalist HUD, and WebAudio procedurally from scratch, and self-verify in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) before finishing.

## 1. Monumental Floating Archipelagos & Living Ecosystem
- **18–24 Sculpted Floating Basalt Monoliths (`悬浮峰林群`)**:
  - Inverted rugged mossy cliff spires and overhanging plateau arches suspended across deep 3D perspective (hero colossal central arch-mountain flanked by mid-ground and distant mist-veiled monoliths), with layered terraced rock strata, rich emerald-jade canopy foliage tufts (`InstancedMesh`), overhanging mossy cliff ledges, and subtle slow independent vertical magnetic-levitation bobbing.
- **Giant Hanging Jungle Vines & Natural Stone Arches (`巨型垂藤与悬空石桥`)**:
  - Graceful catenary suspension vines linking neighboring floating peaks and dangling deep into the lower mist, gently swaying in high-altitude mountain currents.
- **Multi-Tier Shimmering Sky-Waterfalls (`悬空云海飞瀑`, Custom GLSL)**:
  - 6–8 animated translucent silver-cyan waterfalls spilling over mossy cliff lips and plunging hundreds of meters down into billowing **volumetric splash mist clouds**, shaded with scrolling GLSL foam streaks, sunlight rim transmission, and soft depth fade.
- **Boundless Rolling Cloud Sea (`无尽立体云海`)**:
  - Multi-layered sunlit volumetric cloud ocean carpeting the lower abyss beneath the floating peaks, drifting slowly with warm sunlit crests and cool teal-indigo troughs.
- **Soaring Winged Flock & Drifting Bioluminescent Spores (`飞翼巡游与灵树光籽`)**:
  - 24–36 articulated winged mountain flyers banking gracefully in fluid 3D figure-eight paths through the stone arches with rhythmic wingbeat animation, paired with hundreds of softly drifting luminous spirit-seed spores!

## 2. Three Living Atmospheres (`Key 3`) & Cinema Lighting (Strictly ZERO Neon-Green UI)
- Palette for HUD: obsidian slate `#070b10`, warm mist ivory `#f1efe8`, sunlit gold `#e8b85a`, Pandora biolume sapphire `#4ec6ff`, violet-orchid `#b07cff`.
- `ACESFilmicToneMapping` + `EffectComposer` + restrained high-threshold `UnrealBloomPass` (`>= 0.88`, zero whiteout) + volumetric atmospheric aerial-perspective / subtle god-ray `ShaderPass`.
- **3 Atmospheres**:
  1. `晨雾云海飞瀑` (**Default Hero**: golden-amber tropical morning sun piercing through emerald mountain arches, backlighting silver waterfalls and rolling golden-white clouds, with a huge banded gas giant faintly looming in the turquoise sky!)
  2. `潘多拉荧光夜幕` (Breathtaking indigo-obsidian alien night — waterfalls glow electric cyan, hanging vines & mossy cliff rims pulse in layered sapphire/violet/magenta bioluminescence, and glowing spirit-seeds rise like reversed starlight through the mist!)
  3. `暮金风暴霞光` (Dramatic crimson-amber sunset cloud deck & sweeping volumetric god-rays illuminating the towering undersides of the floating peaks!)
- **4 Pure Camera Views & Living Action (NO Explode)**:
  - `1 悬浮峰林全景` (`Hero`: sweeping wide vista revealing the floating mountain archipelago, waterfalls, cloud sea, and distant sky-planet)
  - `2 飞瀑石拱巡游` (`Arch`: dynamic cinematic vantage gliding near the central mossy stone arch, roaring cliff waterfall, and banking winged flock)
  - `3 云海仰望巨峰` (`Abyss`: awe-inspiring low angle skimming the cloud sea looking straight up at towering floating islands & plunging waterfalls overhead!)
  - `4 峰顶环游俯瞰` (`Summit`: soaring high-altitude aerial glide over sunlit jungle plateaus and hanging vine bridges)
  - `Space 荧光脉动潮汐` (Triggers a majestic synchronized bioluminescent & spirit-seed wave rippling peak-to-peak across the entire floating archipelago!).

## 3. Soundscape & Chrome Metal QA Hooks
- Procedural WebAudio (`src/audio.ts`): rushing distant mountain waterfalls, high-altitude wind through stone arches, ethereal pentatonic crystal-pad & soft alien flute resonance (`RMS ~0.12–0.15`, `Peak <= 0.82`).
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
