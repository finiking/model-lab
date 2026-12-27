# Harbin Ice-Snow World · Crystal Kingdom & 500m Ice Slide

> **哈尔滨冰雪大世界 · 冰城极光与超级冰滑梯** · `2026-12-25` · Single-pass build (单轮极限)

![Harbin Ice-Snow World · Crystal Kingdom & 500m Ice Slide](../../previews/harbin-ice-world.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#harbin-ice-world) · [中文实测台](https://lab.finiyang.com/#harbin-ice-world)
- **Original X Post**: https://x.com/FiniYang/status/2136392578283286682

## Overview

- **EN**: Built in a single 20m 53s pass by GPT-6.3 Astra (ultra) with zero external assets: a 636 KB offline single-file 3D winter panorama pushing 1.03M triangles in just 57–60 draw calls at 60 FPS with zero tabletop plinth. Rising from the frozen Songhua River, procedural translucent carved-ice masonry builds the 43 m Crown of Ice & Snow tower, Harbin Russian-Baroque onion-dome ice palaces, the 120 m Snowflake Ferris Wheel, and a mirror-ice skating plaza beneath undulating Aurora Borealis curtains and geometric snowflake fireworks. Press 3 to ride a frosted sled first-person down the banked 500 m Super Ice Slide through glowing crystal arch tunnels, switch across Aurora Crystal Night, Christmas Warm Gold, and Frozen Dawn Flurry, and enable procedural celesta, sleigh-bell, and firework audio.
- **ZH**: GPT-6.3 Astra (ultra) 20 分 53 秒零外部素材直出《哈尔滨冰雪大世界 · 冰城极光与超级冰滑梯》636 KB 离线单文件 3D 全景园区，仅用 57–60 个 Draw Calls 稳推 103 万三角面满帧 60 FPS。彻底摆脱桌面底座感，在松花江封冻雪原上以程序化透光采冰砖雕琢 43 米主塔「冰雪之冠」、俄式洋葱顶水晶冰宫群、120 米雪花摩天轮与镜面冰场倒影，夜空铺展北国极光与六瓣雪花烟花；按 3 可直接坐上带雪花扶手的冰爬犁，第一视角穿越发光冰拱隧道冲下 500 米超级冰滑梯；支持极光蓝冰夜、圣诞红金夜与暴雪寒晨三境一键切换，内置钢片琴、冬日雪铃与烟花原声。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | ultra · Single pass · 20m 53s | 636 KB | [`astra/`](./astra/) (16 files) | [Play EN](https://lab.finiyang.com/en/#harbin-ice-world) · [中文](https://lab.finiyang.com/#harbin-ice-world) |

## Original Prompt

```text
# HARBIN ICE-SNOW WORLD // 哈尔滨冰雪大世界 · 冰城极光与超级冰滑梯

Build a breathtaking, cinema-grade, full-park interactive 3D winter panorama of **Harbin Ice-Snow World (`哈尔滨冰雪大世界 · 冰城极光与超级冰滑梯`)** in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`.

**CRITICAL DESIGN DIRECTIVE (Zero Tabletop Plinth)**: Do **NOT** place a circular or square tabletop diorama plinth, wooden base, or floating cut-off slab underneath the park! This must feel like an expansive, magical **real-world winter crystal kingdom rising directly out of the vast frozen Songhua River (`松花江封冻雪原`)** in Harbin, fading seamlessly into snowy riverbanks, frost-rimmed pine groves, and distant glowing Harbin city skyline haze under sub-zero northern skies.

---

## 1. Monumental Carved-Ice Architecture, Snowflake Ferris Wheel & 500m Super Ice Slide

### A. Translucent Songhua River Ice Material Craft (Metal-Safe — Zero Plastic Look!)
- **NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`)!**
- Instead, author a dedicated **procedural Carved Ice Crystal shader / PBR material system** (`Canvas2D` high-resolution ice-brick masonry Color + Normal + Roughness + Emissive maps showing beveled stacked clear river-ice blocks, internal fracture veins, frosted mortar seams, and snow-dusted cornices, enhanced with custom GLSL **Fresnel rim luminescence + internal core scattering gradient**):
  - Every ice palace and spire must glow vividly **from within** like real Songhua River clear ice illuminated by embedded LED strips — jewel-toned ice-sapphire (`#26b4ff`), glacial cyan (`#6cf0ff`), warm champagne-gold (`#ffd27d`), amethyst-violet (`#a96bff`), and festive ruby-crimson (`#ff4860`), shifting harmoniously across the 3 moods!

### B. Iconic Harbin Ice-Snow World Landmarks (`冰雪大世界核心景观`)
1. **Main Ice Tower — "Crown of Ice & Snow" (`主塔 · 冰雪之冠`, ~43m)**:
   - Colossal tiered crystal-ice centerpiece rising from a grand carved-ice stepped ceremonial terrace: clustered Gothic-meets-Eastern pointed ice arches, soaring translucent ice-crystal buttresses, luminous ice-pillar colonnades, crystalline crown petals flaring near the summit, and a dazzling illuminated star-crystal spire tip catching the aurora & sky searchlights!
2. **Grand Illuminated Ice Palace Wing & Harbin Baroque Ice Castles (`水晶冰城与俄式洋葱顶冰宫`)**:
   - Flanking symmetrical carved-ice castle ramparts, soaring ice archways, **sculpted Harbin Russian-Baroque onion-domed ice pavilions** (inspired by Saint Sophia's iconic silhouettes carved in glowing translucent ice!), frozen glowing ice-waterfall tiers, carved ice lanterns lining grand boulevards, and frosted snow-laden spruce/pine clusters!
3. **120-Meter Snowflake Ferris Wheel (`120 米雪花摩天轮`)**:
   - Harbin Ice-Snow World's unmistakable signature giant landmark standing proudly beside the Ice Kingdom: a monumental **6-pointed crystalline snowflake truss wheel** rotating smoothly on crisp structural A-frame legs, ringed with **48 glowing colorful jewel-lit passenger cabins** and a radiant pulsing snowflake LED hub!
4. **500-Meter Multi-Lane Super Ice Slide (`500 米超级冰滑梯`)**:
   - Winding, sweeping, gracefully banked **translucent carved-ice bobsled chute** launching from an ornate elevated ice castle tower (`~24m` high), carving dramatic S-curves across the park right past the Snowflake Ferris Wheel and main Crown Tower, passing through **multiple illuminated crystal ice arch tunnels (`发光冰拱隧道`)** lined with jewel LED speed-rails and banked snow walls!
   - **CRITICAL FOR PRESET 3 (500m First-Person Sled POV!)**: Build a true smooth `CatmullRomCurve3` slide path with proper Frenet banking/tilt, translucent side ice walls, frosted ridge textures, overhead glowing ice arches spaced rhythmically along the chute, AND a sculpted **foreground winter ice-sled nose / frosted rim & handrail (`冰爬犁前缘扶手`)** visible at the bottom edge of Preset 3 so the viewer gets **unmistakable visceral speed & spatial motion reference** as they rocket down the 500m ice chute toward the looming Crown of Ice & Snow and 120m Snowflake Ferris Wheel!
5. **Mirror-Ice Central Plaza, Frozen Songhua River & Living Winter Scale (`镜面冰场与松花江雪原`)**:
   - Polished **reflective mirror-ice central plaza** (custom planar reflection or crisp Fresnel ice-reflection shader with subtle skate-blade scratches and frosted patches) mirroring the blazing Ice Crown, Baroque ice castles, Snowflake Ferris Wheel, aurora, and fireworks!
   - Tiny warm-lit **winter visitors & skaters**, festive red-gold wooden snow-market kiosks, warm glowing ice-path bollards, drifting **3D volumetric snow flurries (`漫天飞雪`)**, and the vast frozen Songhua River plane stretching toward Harbin's distant illuminated skyline across the river!

---

## 2. Signature Showstopper — Ice-Kingdom Aurora & Snowflake Fireworks Spectacular (`冰雪极光与冰晶烟花大秀`)

Build a rich, high-FPS, deterministic 4-act winter spectacle (`heroState 0.0 → 1.0`, looping seamlessly when unpaused or re-triggered via `Space` / button) combining **custom GLSL undulating Aurora Borealis curtains (`北国极光`)**, **synchronized Ice-Castle chromatic light waves**, **Snowflake Ferris Wheel starbursts**, and **crisp GPU Ice-Crystal Fireworks (`冰晶雪花烟花`)**:

1. **`0.00 – 0.18` 冰城初醒 (Crystal Awakening Wave)**: Sweeping vertical light waves climb from the frozen mirror plaza up every ice-brick tier of the Crown of Ice & Snow and Baroque ice castles while crisp snow-stage spotlights sweep across the sky!
2. **`0.18 – 0.50` 极光雪舞 (Aurora Borealis & Snowflake Resonance)**: Overhead custom GLSL **emerald, ice-cyan, violet, and champagne-gold Aurora Borealis curtains** unfurl brightly across the Harbin sky while the 120m Snowflake Ferris Wheel blooms with rotating crystalline light rays and sparkling diamond-dust snow drifts across the plaza!
3. **`0.50 – 0.82` 冰晶烟花盛典 (Snowflake Fireworks Climax)** (**PEAK CLIMAX!**): Crisp GPU aerial **6-pointed geometric snowflake bursts + golden-champagne, ice-sapphire, and crimson chrysanthemum fireworks** blossom cleanly in the dark sky behind and above the Crown of Ice & Snow and 120m Snowflake Ferris Wheel, raining shimmering silver-gold spark curtains reflected vividly across the polished mirror-ice plaza!
4. **`0.82 – 1.00` 瑞雪银光余韵 (Silver Snowfall Finale)**: Luminous golden-blue glitter sparks drift slowly down through gentle falling snow as the entire Ice Kingdom radiates warm fairytale serenity before looping smoothly!

- **STRICT BLOOM SAFETY**: Use `ACESFilmicToneMapping` and restrained selective bloom (`threshold >= 0.86`, `strength <= 0.48`) so glowing ice bricks, aurora ribbons, and snowflake fireworks look razor-sharp and luminous with **ZERO full-screen whiteout or washed-out highlights**!

---

## 3. Three High-Contrast Atmospheres, Four Cinema Cameras & Procedural WebAudio

### A. Three Atmospheres (`T` key or bottom-right icons)
1. **`极光蓝冰夜 · Aurora Crystal Night`** (**Default**): Crisp deep sub-zero arctic midnight sky crowned with undulating emerald-cyan-violet Aurora Borealis curtains, jewel-sapphire & warm champagne-gold translucent ice castles, blazing 120m Snowflake Ferris Wheel, and crisp crystal reflections!
2. **`圣诞红金夜 · Christmas Warm Gold`**: Enchanting **December 25th Christmas Ice Kingdom** — rich ruby-crimson, festive champagne-gold, and warm amber-candle glow illuminating every ice spire and Baroque dome, warm golden snowflake wheel, festive red-gold fireworks, and softly falling glittering snow!
3. **`暴雪寒晨 · Frozen Dawn Flurry`**: Dramatic rose-amber and pale ice-violet sub-zero Heilongjiang winter sunrise across the frozen Songhua River — low grazing golden sunrise backlighting **translucent natural glacier-blue & frosted-white carved ice blocks** so their authentic crystal masonry texture shines clearly in daylight amid wind-swept snow flurries!

### B. Four Cinema Camera Presets (`1`–`4`)
1. **`1 冰城全景 · Ice Kingdom Hero`** (**Default**): Sweeping elevated postcard establishing shot across the reflective mirror-ice plaza framing the towering 43m **Crown of Ice & Snow**, flanking Baroque onion-dome ice palaces, the **120m Snowflake Ferris Wheel**, the sweeping luminous **500m Super Ice Slide**, undulating aurora curtains, and blooming snowflake fireworks with generous sky headroom!
2. **`2 冰宫仰望 · Ice Cathedral Low-Angle`**: Dramatic eye-level plaza vantage walking right past carved translucent glowing ice archways, warm snow-market lanterns, and ice skaters looking up at the towering crystal spires of the Crown of Ice & Snow and the giant Snowflake Ferris Wheel overhead!
3. **`3 超级冰滑梯 · 500m Ice Slide POV`**: **Exhilarating first-person sled ride descending continuously along the 500m carved-ice chute** as `time` advances — framed unmistakably by the **frosted ice-sled front rim/handrail** at bottom edge and rushing translucent glowing ice chute walls + overhead luminous ice arch tunnels whipping past as the sled banks smoothly around sweeping turns with the blazing Ice Crown & Snowflake Ferris Wheel ahead! (Loop seamlessly or ride a smooth continuous 24s descent loop so it NEVER stalls or clips out of the chute!)
4. **`4 雪原俯瞰 · Aerial Songhua Orbit`**: High-altitude helicopter orbit hovering above the 120m Snowflake Ferris Wheel and Crown Tower looking down over the entire glowing Ice Kingdom geometry, twisting illuminated 500m ice slide ribbon, snowy pine clusters, and vast frozen Songhua River stretching toward Harbin's distant skyline!

### C. Restrained Editorial HUD & Authentic Procedural WebAudio (`src/audio.ts`)
- **HUD**: Strictly **ZERO generic neon-green hacker UI!** Clean museum-editorial obsidian / frost-ivory / ice-champagne / Harbin-vermilion typography (`哈尔滨冰雪大世界 · 冰城极光与超级冰滑梯` / `HARBIN ICE-SNOW WORLD // CRYSTAL KINGDOM`, minimal red square seal stamp **`黑`**), compact bottom preset bar (`01 冰城全景` / `02 冰宫仰望` / `03 超级冰滑梯` / `04 雪原俯瞰`), atmosphere icons (`极光蓝冰夜` / `圣诞红金夜` / `暴雪寒晨`), `Space / 启幕冰雪大秀` trigger, `[M] 冰城原声`, `[H] 隐藏界面`.
- **WebAudio (`src/audio.ts`)**: Export an offline-renderable graph builder `createSoundscape(ctx, moodIndex, heroState)` (and expose it on `window.__createSoundscape = createSoundscape`) alongside `createSound()` so both live playback and `OfflineAudioContext` verification / 1:1 cinema sync work identically: crisp arctic winter breeze & gentle ice-chime shimmer + enchanting fairytale **celesta / crystal music-box / sleigh-bell (`冰晶钢片琴与冬日雪铃`)** pentatonic-winter melody + warm winter string pad + resonant deep aerial firework booms and crystalline sparkle tails peaking cleanly during Act 3 (`RMS ~0.08–0.14`, `Peak <= 0.80`).

---

## 4. Technical, Metal Safety, Deterministic Hooks & Visual QA Contract (REQUIRED)
- Work exclusively inside the current working directory (do NOT read parent or sibling directories). `node_modules` (`three`, `@types/three`, `typescript`, `vite`, `vite-plugin-singlefile`), `package.json`, `vite.config.ts`, and `tsconfig.json` are already provisioned — do NOT run `npm install`.
- Deliver a strictly offline single-file `dist-wall/index.html` (`npm run build:wall`) with **0 external network requests**, **0 external fonts/CDNs**, and **0 console errors/warnings**.
- **CRITICAL CAMERA SAFETY**: In ALL spherical/orbit/sled drag handlers, ALWAYS clamp `Math.acos(THREE.MathUtils.clamp(val, -1, 1))` and guard all radii/angles/curve frames against `NaN`/`Inf` so dragging on ANY preset (especially Preset 3 riding the 500m ice slide and elevated Preset 4 aerial orbit!) works smoothly with zero black screens or wall clipping!
- **CRITICAL METAL SAFETY**: NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard every GLSL `pow(max(x, 1e-5), y)` and division.
- Expose deterministic QA hooks on `window`:
  - `window.__setSceneState(opts)`: accepts `{ preset?: 1|2|3|4, mood?: 0|1|2 | string, time?: number, heroState?: number, paused?: boolean, hud?: boolean }`
  - `window.__advanceSimulation(dt)`: advances simulation, Snowflake Ferris Wheel rotation, 500m ice slide sled progress, snowfall, aurora, and fireworks deterministically by `dt` seconds and renders a frame.
  - `window.__getSceneMetrics()`: returns `{ fps, triangles, drawCalls, preset, presetName, mood, moodName, time, paused, heroState, showAct, slideProgress }`.
  - `window.__createSoundscape`: exposes `createSoundscape(ctx, moodIndex, heroState)` for offline audio verification & 1:1 cinema video sync.
- **Visual Self-Verification in real macOS headless Chrome**:
  - Run `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (`--use-gl=angle --use-angle=metal`, `1440×810`) offline against `dist-wall/index.html` via your `qa/capture.mjs` (plus `qa/audio-check.mjs` verifying all 3 moods in `OfflineAudioContext`).
  - Capture 6 crisp 1440×810 JPEGs:
    1. `qa/1.jpg`: Preset 1 (`Ice Kingdom Hero`, `Aurora Crystal Night`, peak Act 3 `heroState ~0.64` with aurora + snowflake fireworks!)
    2. `qa/2.jpg`: Preset 2 (`Ice Cathedral Low-Angle`, `Aurora Crystal Night`, translucent glowing ice arches & soaring spires)
    3. `qa/3.jpg`: Preset 3 (`500m Ice Slide POV`, mid-descent inside the glowing crystal ice chute with frosted sled rim, illuminated ice arch tunnels, and Ice Crown / Snowflake Wheel ahead!)
    4. `qa/4.jpg`: Preset 4 (`Aerial Songhua Orbit`, full glowing Ice Kingdom layout + Snowflake Wheel + winding 500m slide + frozen Songhua River!)
    5. `qa/5.jpg`: Preset 1 (`Christmas Warm Gold` mood — ruby-crimson & champagne-gold Christmas fairytale glow!)
    6. `qa/6.jpg`: Preset 1 (`Frozen Dawn Flurry` mood — pink-gold winter sunrise backlighting natural blue-white translucent ice bricks + blowing snow!)
  - Also capture `qa/phases.jpg` (2×2 contact sheet verifying either the 4 show acts OR 4 points along the 500m Ice Slide + show climax), test synthetic drag-orbit on ALL 4 presets (confirming `error: 0`, `contextLost: false`, zero black screens), stitch labeled `qa/overview.jpg` + `qa/report.json`, **visually inspect `qa/overview.jpg` and `qa/phases.jpg` yourself**, polish any visual flaws (ice translucency/glow richness, Crown Tower silhouette, Snowflake Wheel symmetry, 500m Ice Slide POV framing/zero clipping, aurora softness, bloom balance, HUD overlap), rebuild `dist-wall/index.html`, and re-run `qa/capture.mjs` so final `dist-wall/index.html` and `qa/*` match 100%!

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
