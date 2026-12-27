# Halo Ringworld Horizon

> **光环 · 万里星环穹顶与巨行星日蚀** · `2026-12-07` · Same-prompt comparison (同题横评)

![Halo Ringworld Horizon](../../previews/orbital-halo.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#orbital-halo:split) · [中文实测台](https://lab.finiyang.com/#orbital-halo:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2129849909897531668

## Overview

- **EN**: One zero-asset brief for a 10,000-km Halo Ringworld arching overhead produced two starkly different sci-fi visions in a single pass. GPT-6.3 Astra (max) packs 1.30 million triangles and 9,901 alpine spruce trees into 657 KB at just 166 draw calls, delivering a restrained AAA glacial fjord, mirror-lake reflections, live thumbnail camera cards and a crisp diamond-ring eclipse. Gemini 4 Neon (XHigh) finished in 21m 13s (621 KB, 214k triangles) with towering plasma sky-beams, a massive overhead ring band and a looming ringed gas giant.
- **ZH**: 同一份《光环 · 万里星环穹顶》零外部资产规格书，一轮直出同台实测 GPT-6.3 Astra (max) 与 Gemini 4 Neon (XHigh)，两家跑出截然不同的科幻史诗路线。Astra 在 657 KB 离线单文件里硬塞进 130 万三角面与 9,901 棵冷杉（仅 166 Draw Calls），冰川峡湾、镜面湖倒影、先行者光塔、左下角实时缩略图机位卡与克制的钻石环日蚀宛如 3A 写实地理大片；Neon 用 21m 13s（621 KB、21.4 万面）走出高能巨构路线，四座光塔射出通天能量柱、头顶星环与巨行星贴脸压境，两版均支持 4 机位与晴昼/日蚀/极夜三境及空格日蚀循环。

> **Fan / Tribute Notice**: Unofficial non-commercial technical benchmark only. No third-party IP or trademark rights are granted.

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | max · 1-Pass · 1.30M Tris | 657 KB | [`astra/`](./astra/) (20 files) | [Play EN](https://lab.finiyang.com/en/#orbital-halo) · [中文](https://lab.finiyang.com/#orbital-halo) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 21m 13s | 621 KB | [`neon/`](./neon/) (12 files) | [Play EN](https://lab.finiyang.com/en/#orbital-halo:neon) · [中文](https://lab.finiyang.com/#orbital-halo:neon) |

## Original Prompt

```text
# HALO RINGWORLD HORIZON // 光环 · 万里星环穹顶、古建筑尖塔与巨行星日蚀

Build a cinema-grade, standalone interactive 3D megascale sci-fi landscape of an **Orbital Halo Ringworld (`光环 · 万里星环天穹：脚下是冰川峡谷与古文明尖塔，头顶是直冲星海的万里环状世界`)**, in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

**STRICT CREATIVE DIRECTIVE**:
- **NO explosions, NO combat, NO CAD Explode / Disassembly mode, NO floating text callout cards** — pure cosmic architectural sublime, seamless scale transition from foreground alpine fjord to a 10,000-km arching sky-ring!
- Initialize or reuse Vite + Three.js + TypeScript + `vite-plugin-singlefile` in the current directory. Build all 3D geometry, procedural Canvas2D PBR textures (`Color`, `Tangent-Space Normal`, `Roughness`, `Emissive`), custom GLSL sky-ring / ocean / aurora / eclipse shaders, minimalist HUD, and WebAudio procedurally from scratch, and self-verify in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) before finishing.

## 1. Mind-Bending Continuous Ringworld Architecture (`脚下大地直连头顶天穹的万里星环`)
- **The Towering Arching Ringworld Band (`万里环状星环天带`)**:
  - Construct a colossal sweeping open-inner-surface curved ring (`radius ~180–260` arching smoothly from directly beneath the foreground valley all the way **overhead across the entire sky zenith!**) with armored beveled metallic outer edge walls (`环带装甲侧壁`) gleaming in solar light.
  - Custom **GLSL Ringworld Surface Shader** painting ultra-crisp procedural turquoise oceans, snow-capped continental ridges, drifting miniature swirl cloud bands, and **dynamic moving Day/Night Terminator shadow** across the overhead sky-ring (so you can literally see night-side golden city/spire micro-lights and aurora ribbons on the far upper arch of the ring while the lower arch blazes in daylight!).
- **Foreground Alpine Fjord & Ancient Forerunner Monolith Valley (`前景峡湾高原与先行者金属巨塔`)**:
  - Sculpted glacial mountains, deep mirror-blue alpine lake (`custom GLSL reflective ripple water`), evergreen pine ridges (`InstancedMesh`), and **3–5 colossal monolithic brutalist silver-titanium Forerunner Beacon Spires (`先行者星环光塔`)** rising cleanly from the cliffs with deeply angled bevels, floating geometric ring segments, and pulsing vertical **sapphire-white harmonic sky-beams (`直通星环的光能塔柱`)**!
- **Colossal Ringed Gas Giant & Starfield (`深空巨型气态行星与星环`)**:
  - Hanging serenely beside the arching Halo ring in deep starry space: a giant pale-ochre/slate banded gas planet with translucent ice rings and crisp shadow projection.

## 2. Three Cosmic Atmospheres (`Key 3`) & Post-Processing (Strictly ZERO Neon-Green UI)
- Palette for HUD: deep obsidian `#070a10`, titanium ivory `#eef2f6`, Forerunner sapphire `#52c4ff`, solar gold `#ebba5c`.
- `ACESFilmicToneMapping` + `EffectComposer` + restrained `UnrealBloomPass` (`>= 0.88`, zero whiteout) + subtle anamorphic sky-beam / horizon-haze `ShaderPass`.
- **3 Atmospheres**:
  1. `星环晴昼` (**Default Hero**: crisp sunlit glacial fjord & titanium spires below, electric-blue atmospheric haze lifting seamlessly into the towering ocean-and-cloud-streaked Halo band arching straight across the deep starry sky!)
  2. `星环日蚀` (The giant gas planet eclipses the sun — a blinding diamond-ring solar corona flares beside the darkened gas giant, casting a sweeping umbra shadow across the arching ringworld while the Forerunner spires ignite luminous cobalt sky-beams!)
  3. `极夜星穹` (Serene indigo-obsidian night — shimmering sapphire-violet aurora curtains dance along the foreground fjord while the upper arch of the Ringworld glows softly in moonlight and tiny geometric beacon constellations!)
- **4 Pure Camera Views & Living Action (NO Explode)**:
  - `1 星环天穹全景` (`Hero`: iconic cinematic wide frame from the alpine cliff overlooking the reflective fjord, towering Forerunner spire, and the entire Halo Ringworld curving up into the starry sky!)
  - `2 先行者光塔仰望` (`Spire`: monumental low-angle close-up beside the monolithic titanium beam tower with floating rings and vertical plasma light column rising into the arching sky-ring)
  - `3 轨道全景俯瞰` (`Orbital`: sweeping high-space camera pulled far back outside the Ringworld to admire the entire rotating 10,000-km ring, metallic outer hull, and ringed gas giant in deep space!)
  - `4 冰湖倒影视角` (`Lake`: serene low skim across the calm alpine water reflecting both the glowing titanium spires and the giant arching sky-ring!)
  - `Space 星环日蚀循环` (Smoothly animates a dramatic real-time solar eclipse & day-night terminator sweep racing across the entire arching Ringworld while the Forerunner beam spires surge in unison!).

## 3. Soundscape & Chrome Metal QA Hooks
- Procedural WebAudio (`src/audio.ts`): ethereal cathedral choir-pad harmonic synth (homage to vast sci-fi wonder), gentle highland wind, and deep resonant harmonic hum near the Forerunner beam towers (`RMS ~0.12–0.15`, `Peak <= 0.82`).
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
