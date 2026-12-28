# Penglai Immortal Isles · Floating Peaks & 108 Spirit Swords

> **蓬莱仙岛 · 飞瀑灵峰与万剑云阶** · `2026-12-27` · Same-prompt comparison (同题横评)

![Penglai Immortal Isles · Floating Peaks & 108 Spirit Swords](../../previews/penglai-immortal-isles.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#penglai-immortal-isles:split) · [中文实测台](https://lab.finiyang.com/#penglai-immortal-isles:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2137182965499089124

## Overview

- **EN**: A sister Eastern xianxia spectacle to Celestial Kunlun Palace: the exact same zero-asset Penglai Immortal Isles brief evaluated across GPT-6.3 Astra (xhigh), Gemini 4 Neon 2 (XHigh preview), and Gemini 4 Neon (XHigh) in a single pass. Astra finishes in 24m 30s, packing 1.07 million triangles into a 584 KB offline single file locked at 60 FPS—seven floating mineral-green karst peaks anchored by glowing cyan crystal roots and talisman bronze chains, cascading multi-tier waterfalls, crimson peach-blossom groves around a celadon-and-gold Grand Pavilion and 5-story Sword-Vault Pagoda, a giant gilded Bagua halo, and 108 orbiting spirit swords that erupt into a radiant golden god-ray vortex on Space. Gemini 4 Neon 2 (XHigh preview) finishes fastest in 20m 02s (648 KB, 328K triangles, 60 FPS), clearing the foreground gate-pillar occlusion and night waterfall blowouts of the original Neon (21m 55s, 643 KB, 261K triangles) with crisp lotus-spiral sword orbits.
- **ZH**: 继《昆仑悬空天宫》之后的东方仙侠奇观姐妹篇：同一份零外部资产《蓬莱仙岛》规格书，一轮直出同台实测 GPT-6.3 Astra (xhigh)、Gemini 4 Neon 2 (XHigh 灰测) 与旧版 Gemini 4 Neon (XHigh)。Astra 用 24 分 30 秒在 584 KB 离线单文件里雕出 107.0 万三角面（626 DC 稳锁 60 FPS），七座青绿悬浮仙峰垂挂灵脉晶根与符文玄铁链，三叠飞瀑直泻云海，空格触发「万剑朝宗」瞬间漫天金色丁达尔光束穿云；灰测新版 Neon 2 最快收官（20 分 02 秒，648 KB，327.8K 面，60 FPS），相对旧版修掉了山门红柱遮挡机位与月夜飞瀑泛白，108 柄飞剑莲花螺旋轨更加规整；旧版 Neon（21 分 55 秒，643 KB，261K 面）则保留了明快国风与山门朱柱仰望构图。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | xhigh · 1-Pass · 1.07M Tris | 584 KB | [`astra/`](./astra/) (15 files) | [Play EN](https://lab.finiyang.com/en/#penglai-immortal-isles) · [中文](https://lab.finiyang.com/#penglai-immortal-isles) |
| **Gemini 4 Neon 2** | XHigh preview · 1-Pass · 328K Tris | 648 KB | [`neon2/`](./neon2/) (16 files) | [Play EN](https://lab.finiyang.com/en/#penglai-immortal-isles:neon2) · [中文](https://lab.finiyang.com/#penglai-immortal-isles:neon2) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 261K Tris | 643 KB | [`neon/`](./neon/) (15 files) | [Play EN](https://lab.finiyang.com/en/#penglai-immortal-isles:neon) · [中文](https://lab.finiyang.com/#penglai-immortal-isles:neon) |

## Original Prompt

```text
# PENGLAI IMMORTAL ISLES // 蓬莱仙岛 · 飞瀑灵峰与万剑云阶

Build a cinema-grade, standalone interactive 3D megascale Eastern xianxia mythic landscape showcase of the **Penglai Immortal Isles (`蓬莱仙岛 · 七座浮空青绿仙峰、九天悬崖飞瀑、仙宗玉殿与万剑朝宗大阵`)**, in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

**STRICT CREATIVE DIRECTIVE**:
- **NO tabletop plinth / wooden base / cut-off slab, NO explosions, NO combat, NO CAD Explode / Disassembly mode, NO floating text callout cards** — pure Eastern xianxia immortal-sect majesty, floating karst peaks suspended effortlessly over a boundless rolling sea of clouds, cascading celestial waterfalls plunging into abyssal mist, soaring jade sky-bridges & spirit chains, and a hundred luminous spirit swords orbiting in silent harmony.
- Reuse the Vite + Three.js + TypeScript + `vite-plugin-singlefile` setup already scaffolded in the current directory. Build all 3D floating peaks, waterfalls, classical architecture, Bagua sword-array halo, flying swords, procedural Canvas2D PBR textures (`Color`, `Normal`, `Roughness`, `Emissive`), custom GLSL cloud-sea / waterfall / aura / sword-trail shaders, minimalist HUD, and WebAudio procedurally from scratch, and self-verify in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) before finishing.

## 1. Eastern Xianxia Megastructure & Floating Immortal Isles
- **Seven Floating Mineral-Green Karst Peaks & Cliff Flora (`七座悬浮青绿仙峰与迎客苍松`)**:
  - Central towering jagged **Main Immortal Peak (`主峰 · 蓬莱紫霄峰`)** sculpted with Song-dynasty mineral blue-green (`石青/石绿`) and dark-ink limestone crags, tapered floating underside rock spires embedded with softly pulsing **cyan-jade spirit-vein crystals (`灵脉晶根`)**, encircled by **6 staggered satellite floating peaks** (East Sword-Vault Peak, West Waterfall-Viewing Cliff, Foreground Cloud-Step Gate Peak, plus 3 dramatic flanking guardian spires at varied heights and distances).
  - Sculpted gnarled **immortal cliff pines (`悬崖迎客松`)** with layered needle canopies and glowing **immortal peach-blossom trees (`仙桃古树`)** clinging naturally to the terraced rock ledges and mossy stone steps.
- **Cascading Celestial Waterfalls & Summit Yaochi Spirit Pool (`九天飞瀑与山巅瑶池`)**:
  - A luminous emerald-jade **Yaochi Spirit Pool (`山巅瑶池`)** nestled on the central upper terrace with lotus pads, stone lanterns, and animated surface caustics.
  - **3–4 multi-tier animated GLSL celestial waterfalls (`九天悬崖飞瀑`)** spilling seamlessly over cliff lips on the main peak and West cliff, plunging straight down into the billowing cloud sea below — featuring scrolling luminous foam ribbons, vertical water-veil shaders, shimmering mist plumes at the plunge ledges, and subtle rainbow/jade spray glow!
- **Monumental Xianxia Immortal Sect Palace, Pagoda & Sky-Bridges (`仙宗玉殿、藏剑塔与凌空玉桥灵链`)**:
  - Authentic classical Eastern architectural proportions (strict zero clipping, every structure grounded solidly on stepped white-jade terraces):
    - **Summit Immortal Grand Pavilion (`蓬莱玉清主殿`)**: Sweeping triple-eaved curved hip-and-gable roof (`重檐歇山顶`) tiled in gleaming celadon-jade & imperial-gold glazed tiles (`青玉鎏金琉璃瓦`), dramatic upturned flying eaves (`飞檐翘角`), `Chiwen` roof finials, layered `DouGong` bracket silhouettes (`斗拱`), vermilion-and-sandalwood columns, carved white-jade balustraded terraces (`汉白玉云纹石栏`), bronze incense cauldrons with rising wisps, and glowing warm amber lattice windows!
    - **Satellite Sect Architecture**: A slender 5-story octagonal **Sword-Vault Pagoda (`五层藏剑阁`)** crowning the East floating peak, an elegant hexagonal **Waterfall Viewing Kiosk (`观瀑亭`)** perched beside the West cliff waterfall, and a monumental foreground **Cloud-Step Mountain Gate (`蓬莱山门牌坊`)** with carved stone archway and hanging palace lanterns framing the hero approach!
    - **Soaring Arched Jade Sky-Bridges & Catenary Spirit Chains (`凌空玉桥与玄铁灵链`)**: Sweeping arched white-jade bridges connecting the Mountain Gate peak and flanking peaks to the main summit, complemented by colossal drooping **forged-bronze spirit chains (`悬空灵链`)** with faintly glowing talisman ring-seals anchoring the floating satellite peaks across the misty chasms!
- **Colossal Hovering Bagua Sword-Array Halo & 108 Orbiting Spirit Swords (`悬空八卦剑轮与百剑朝宗`)**:
  - Hovering high behind and above the summit Grand Pavilion (strict verified geometric clearance — never clipping roofs or pagodas!): a grand, slowly counter-rotating **gilded-jade Bagua & Celestial Sword-Array Halo (`悬空八卦剑轮`)** etched with crisp geometric trigram glyphs and concentric floating runes.
  - **96–128 articulated metallic luminous Spirit Swords (`百柄飞剑`)** — each with sculpted blade, crossguard, pommel, and glowing jade/gold aura edge — gliding smoothly along graceful helical & figure-eight orbital streams weaving around the floating peaks, bridges, and waterfalls with translucent luminous ribbon trails!
- **Boundless Rolling Sea of Clouds, Immortal Cranes & Falling Blossom Petals (`无尽云海、仙鹤翔空与灵花飞瓣`)**:
  - Multi-layered custom **GLSL billowing cloud ocean** surging gracefully around the floating rock roots and misty chasms, fading seamlessly into layered Song-dynasty ink-wash horizon peaks (strictly NO floating diorama edges or square slabs).
  - 20–28 articulated wing-flapping **white-jade immortal cranes (`群鹤翔云`)** banking around the golden eaves and waterfalls, plus drifting warm amber spirit lanterns and gentle falling sakura/peach-blossom spirit petals!

## 2. Three Xianxia Atmospheres (`Key M` or top-right pills) & Cinema Lighting (Strictly ZERO Neon-Green UI)
- Palette for HUD: obsidian ink `#090b10`, jade ivory `#f4f0e4`, imperial gold `#e6b84c`, celadon jade `#52c4b4`, palace vermilion `#d84a32`.
- `ACESFilmicToneMapping` + `EffectComposer` + restrained `UnrealBloomPass` (`threshold >= 0.88`, zero whiteout) + atmospheric mist & subtle ink-wash vignette `ShaderPass`.
- **3 Atmospheres**:
  1. `青绿晓雾蓬莱` (**Default Hero**: luminous Song-dynasty mineral blue-green & golden-hour dawn mist — glowing turquoise-jade waterfalls, warm sunrise gold kissing the celadon-and-gold upturned eaves, soft cyan spirit-vein crystal roots, drifting peach blossoms, and shimmering silver-gold spirit swords circling sunlit floating peaks!)
  2. `紫霞落日仙境` (Dramatic crimson-violet immortal sunset — blazing violet-amber cloud ocean, backlit silhouettes of floating peaks, bridges, and spirit chains, warm molten-gold waterfalls, and fiery golden-edged flying swords!)
  3. `星河剑阵月夜` (Deep indigo starry firmament — bioluminescent turquoise waterfalls & glowing cyan crystal roots, warm amber pavilion lanterns, radiant rotating Bagua halo, and luminous starlight sword trails cutting across moonlit silver clouds!)
- **4 Pure Camera Views (`Keys 1–4`) & Ceremonial Sword Resonance (`Space`, NO Explode)**:
  - `1 蓬莱群峰全景` (`Hero`: majestic elevated establishing view presenting the foreground Cloud-Step Mountain Gate, cascading cliff waterfalls, seven staggered floating peaks linked by jade bridges and spirit chains, summit Grand Pavilion, hovering Bagua halo, and orbiting spirit swords!)
  - `2 问剑玉桥仰望` (`Bridge`: awe-inspiring low-angle approach from the Mountain Gate looking along the sweeping arched white-jade bridge past a plunging waterfall straight up toward the glowing Grand Pavilion and rotating Bagua sword-wheel!)
  - `3 飞瀑剑影近景` (`Waterfall`: intimate cinematic glide skimming past the plunging Yaochi waterfall, cliffside viewing kiosk, golden curved eaves, circling white cranes, and streaming luminous spirit swords!)
  - `4 云海仙宗俯瞰` (`Zenith`: grand aerial perspective showcasing the spatial constellation of the seven floating peaks, radiating jade bridges & chains, emerald Yaochi pond, and concentric orbiting sword ring!)
  - `Space 万剑朝宗共鸣` (Triggers a breathtaking ceremonial resonance: all 108 spirit swords smoothly converge into a rising golden-and-jade lotus-spiral vortex encircling the summit Grand Pavilion, the Bagua halo accelerates and illuminates in cascading gold runes, waterfall mist shimmers with spirit aura, and soft celestial god-rays radiate across the cloud sea before gracefully settling back to calm orbit!).

## 3. Eastern Soundscape & Chrome Metal QA Hooks
- Procedural WebAudio (`src/audio.ts`): tranquil distant waterfall wash, high-altitude cloud breeze, warm pentatonic guzheng plucked phrases & airy bamboo xiao-flute harmonics, crisp crystalline sword-chime accents, and resonant celestial sword-chorus swell on `Space` (`RMS ~0.12–0.15`, `Peak <= 0.82`).
- Chrome Metal safety: NO `transmission > 0` with MSAA `EffectComposer`, `THREE.PCFShadowMap`, safe GLSL math (`pow(max(x, 0.0), y)`, `normalize(v + 1e-6)`).
- Expose deterministic QA hooks on `window`:
  - `window.__setDioramaState({ view?: 1|2|3|4, mood?: 0|1|2, resonance?: boolean, paused?: boolean, time?: number })`
  - `window.__triggerResonance()`
  - `window.__advanceSimulation(dt)`
  - `window.__setCameraPose({ position: [x,y,z], target: [x,y,z] })`
  - `window.__getDioramaMetrics()` returning `{ fps, triangles, drawCalls, view, mood, resonanceActive, swordCount, peakCount }`
- Build (`npm run build:wall`), verify across ALL 4 views + ALL 3 moods + `Space` resonance in real macOS headless Chrome Metal (`1440×810`), visually inspect your captured frames so there is zero clipping, zero whiteout, zero HUD overlap, and save `qa/overview.jpg`, `qa/hero.jpg`, and `qa/report.json` (`0` errors, `0` warnings, `0` external requests).
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
