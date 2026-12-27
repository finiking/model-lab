# Taipei 101 · Xinyi Skyline & 2027 NYE Fireworks

> **台北 101 · 信义夜色与 2027 跨年烟火大典** · `2026-12-19` · Single-pass build (单轮极限)

![Taipei 101 · Xinyi Skyline & 2027 NYE Fireworks](../../previews/taipei-101-fireworks.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#taipei-101-fireworks) · [中文实测台](https://lab.finiyang.com/#taipei-101-fireworks)
- **Original X Post**: https://x.com/FiniYang/status/2134293525198151824

## Overview

- **EN**: Built in a single 20m 59s pass by GPT-6.3 Astra (ultra) with zero external assets: a 586 KB offline single-file 3D full-city panorama driving 1.65M–1.88M triangles at 60 FPS with zero tabletop plinth. Rising 508 m above Xinyi District’s live traffic arteries, Nan Shan Plaza, and Elephant Mountain ridge, Taipei 101’s 8-tier bamboo pagoda runs a live T-Pad facade countdown (3→2→1→2027) that ignites 8,251 GPU firework particles spiraling up all 8 tiers into a 360° golden willow climax. Press 3 to step inside the 88F observatory beside the swaying 660-ton brushed-gold Tuned Mass Damper while fireworks blaze outside the glass, switch across New Year’s Eve Midnight, Xinyi Twilight, and Cloud-Sea Midnight, and enable procedural countdown chimes and firework booms.
- **ZH**: GPT-6.3 Astra (ultra) 20 分 59 秒零外部素材直出《台北 101 · 信义夜色与 2027 跨年烟火大典》586 KB 离线单文件 3D 全景世界，以 127–168 个 Draw Calls 稳推 165 万–188 万三角面满帧 60 FPS。彻底摆脱桌面底座感，508 米八节竹节宝塔与古铜钱徽章、南山广场及信义商圈车流无缝融入台北盆地夜色，立面 T-Pad 巨幕同步倒数 3→2→1→2027，触发 8,251 枚 GPU 粒子从八节外墙螺旋齐射并绽放 360° 摩天楼烟火与金色垂柳雨；按 3 可直入 88 楼观景台近看 660 吨拉丝金色风阻尼球在窗外烟火中微幅摆动，支持跨年烟火夜、象山暮色与云雾星宵三境切换，内置倒数钟声与礼花爆鸣原声。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | ultra · Single pass · 20m 59s | 586 KB | [`astra/`](./astra/) (16 files) | [Play EN](https://lab.finiyang.com/en/#taipei-101-fireworks) · [中文](https://lab.finiyang.com/#taipei-101-fireworks) |

## Original Prompt

```text
# TAIPEI 101 // 台北 101 · 信义夜色与 2027 跨年烟火大典

Build a breathtaking, cinema-grade, full-city interactive 3D panorama of **Taipei 101 & Xinyi District New Year's Eve Fireworks Spectacular (`台北 101 · 信义夜色与 2027 跨年烟火大典`)** in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`.

**CRITICAL DESIGN DIRECTIVE (Zero Tabletop Plinth)**: Do **NOT** place a circular/square tabletop diorama plinth or toy cutaway block underneath the city! This must feel like a sweeping, immersive **real-world 508-meter skyscraper rising out of living Taipei's Xinyi District skyline**, framed from Elephant Mountain, Shifu Plaza street level, the 88F observatory window, and a midnight helicopter orbit.

---

## 1. Monumental Taipei 101 Architecture & Living Xinyi Skyline
### A. Authentic 508m Taipei 101 Pagoda-Box Skyscraper (`台北 101 主塔`)
- **Iconic 8-Tier Outward-Flaring Bamboo-Box Silhouette (`八节竹节宝塔`)**:
  - Sculpted granite-and-glass trapezoidal podium base (`1F–25F`) with glowing warm mall atrium bays and landscaped countdown plaza.
  - **8 stacked outward-flaring canted sections** (each flaring outward ~7° toward its upper rim), dark emerald-teal reflective glass curtain walls with procedural `Canvas2D` PBR maps (Color + Normal + Roughness + Emissive interior office window grids, structural corner mega-columns, horizontal spandrel mullions, and upward architectural grazing lights).
  - Signature **corner Ruyi cloud-scroll brackets (`如意云纹`)** flaring outward at each tier's top four corners, plus the iconic **giant circular bronze-gold ancient coin medallions (`古铜钱徽章`)** centered on the lower faces of the 1st pagoda tier!
  - **Live Choreographed T-Pad LED Facade Mesh (`T-Pad 跨年巨幕灯光`)** spanning the primary north facade: procedural animated Canvas2D emissive LED matrix synced to the countdown & fireworks timeline — displaying crisp glowing **`3` → `2` → `1` → `2027` → `HAPPY NEW YEAR` → `台北 101`** light shows and festive gold/vermilion energy waves!
  - **91F Outdoor Observatory Deck, Stepped Crown & 60m Steel Spire** topped with pulsing crimson aviation beacons and dramatic vertical crown uplighting.
- **Hidden Architectural Jewel Inside the Real Tower — 88F 660-Ton Golden Tuned Mass Damper (`88F 660 吨金色风阻尼球`)**:
  - Inside the upper glowing panoramic glass gallery between tiers 7 & 8 (clearly showcased in Camera Preset 3 `3 阻尼球观景`), model the iconic **brushed champagne-gold 5.5m spherical steel Tuned Mass Damper** composed of stacked circular steel plates, suspended by 8 diagonal steel cables from the upper frame and anchored by 8 angled hydraulic viscous damper pistons, gently swaying with subtle wind resonance while fireworks blaze right outside the glass!

### B. Living Xinyi District Skyline, Taipei Basin & Elephant Mountain (`信义商圈夜景与象山远景`)
- **Recognizable Flanking Skyscrapers**: Sculpted procedural high-rises surrounding Taipei 101 — including the distinctive folded origami-like slanted glass tower (**Taipei Nan Shan Plaza / 台北南山广场**), illuminated commercial towers (Breeze Xinyi, Cathay Landmark, Taipei Sky Tower silhouette), and hundreds of instanced illuminated mid-rise urban blocks extending across the Taipei Basin toward silhouetted distant mountain ridges (**Elephant Mountain / 象山** & **Yangmingshan**).
- **Animated City Pulse Below**:
  - Illuminated avenues (`信义路` / `市府路`) with instanced streetlamps, glowing traffic streams (moving warm-white headlights and crimson taillight ribbons along intersecting city arteries), and a festive **New Year's Eve Countdown Plaza (`市民广场跨年人海`)** sparkling with tiny warm crowd lights and sweeping volumetric-style additive sky searchlights!
  - Subtle foreground pine/banyan tree silhouettes on the Elephant Mountain ridge framing Preset 1 with real photographic depth.

---

## 2. Signature Showstopper — 360° Tower-Wrapping Choreographed New Year's Eve Fireworks (`360° 摩天楼环绕跨年烟火大典`)
Real Taipei 101 fireworks are world-famous because **pyrotechnics erupt directly outward from ALL 8 pagoda tiers and the spire of the skyscraper itself**, turning the entire 508m tower into a radiant vertical tree of fire!
- Build a rich, high-FPS GPU fireworks system (custom GLSL `Points` / instanced streaks with `AdditiveBlending`, `depthWrite: false`, smooth radial glow cores, curved gravity trails, twinkling gold willow sparks, and subtle illuminated translucent firework smoke puffs catching the burst colors!) driven deterministically by simulation `time` and `heroState` (`0.0 → 1.0`, looping seamlessly or triggered via `Space` / button):
  1. **`0.00 – 0.14` 倒数蓄势 (Countdown Tension)**: T-Pad flashes bold golden **`3 · 2 · 1`**, exterior corner uplights pulse upward from tier 1 to tier 8, plaza searchlights converge on the spire.
  2. **`0.14 – 0.42` 八节螺旋升龙 (8-Tier Spiral Ascent)**: Intense **champagne-gold & vermilion-red** directional pyrotechnic jets fire radially outward from all 4 corners and faces of tiers 1 through 8 in a rapid upward helix, ending in a dazzling gold-white crown explosion at the 508m spire!
  3. **`0.42 – 0.80` 繁花盛放与金色垂柳 (Full-Tower Peony & Golden Willow Climax)**: Simultaneous multi-tier radial starbursts wrapping all 8 pagoda boxes + high-altitude spherical chrysanthemum/peony bursts blossoming above the skyline in **molten gold, rose-crimson, sapphire-cyan, and warm amber**, raining long glowing golden willow spark curtains (`金色垂柳拖尾`) down past the glass curtain wall while dynamic flickering lights bathe Taipei 101, Nan Shan Plaza, and the surrounding clouds in warm firework reflections!
  4. **`0.80 – 1.00` 2027 金雨余韵 (2027 Golden Glitter Finale)**: Shimmering cascading gold strobe sparks drift slowly around the skyscraper as the T-Pad radiates **`2027 · 台北 101`** in crisp amber gold!
- **STRICT BLOOM SAFETY**: Use `ACESFilmicToneMapping` and restrained selective bloom (`threshold >= 0.85`, moderate strength `<= 0.55`) so fireworks glow vividly against deep indigo night sky with **ZERO full-screen whiteout or washed-out highlights**!

---

## 3. Three High-Contrast Atmospheres, Four Cinema Cameras & Procedural WebAudio
### A. Three Atmospheres (`T` key or bottom-right icons)
1. **`跨年烟火夜 · New Year's Eve Midnight`** (**Default**): Crisp deep indigo-midnight sky speckled with faint stars, warm golden-amber Xinyi city sea, blazing multicolored 360° tower fireworks!
2. **`象山暮色 · Xinyi Twilight`**: Dramatic burnt-orange, crimson, and twilight-violet sunset bands glowing behind the mountain horizon as Taipei 101's jade-gold lights and city traffic come alive alongside twilight celebratory bursts!
3. **`云雾星宵 · Cloud-Sea Midnight`**: Dreamy luminous low-lying Taipei Basin cloud/mist layer hugging the lower skyscrapers while Taipei 101's upper pagoda tiers pierce above the clouds and fireworks light up the rolling cloud tops from above in reflected gold and crimson!

### B. Four Cinema Camera Presets (`1`–`4`)
1. **`1 象山远眺 · Elephant Mountain Hero`** (**Default**): Iconic elevated postcard composition overlooking Xinyi District with subtle Elephant Mountain tree framing in lower foreground corners and the entire 508m Taipei 101 + 360° fireworks centered cleanly with generous sky headroom!
2. **`2 信义仰望 · Xinyi Street Low-Angle`**: Heroic steep low-angle look-up from Shifu Plaza past glowing streets, sweeping searchlights, Nan Shan Plaza, and soaring bamboo tiers erupting overhead!
3. **`3 阻尼球观景 · 88F Damper & Eaves`**: Intimate dramatic close-up beside the 88F panoramic glass gallery showcasing the gleaming **660-ton brushed-gold Tuned Mass Damper** suspended on steel cables inside while golden firework cascades rain right outside the glass eaves!
4. **`4 云端俯瞰 · Aerial Spire Orbit`**: High-altitude helicopter vantage hovering beside the 508m spire looking down through the blazing firework crown onto the full glowing grid of Xinyi District!

### C. Restrained Editorial HUD & Authentic Procedural WebAudio (`src/audio.ts`)
- **HUD**: Strictly **ZERO generic neon-green hacker UI**! Clean museum-editorial dark-obsidian / warm-ivory / champagne-gold / vermilion typography (`台北 101 · 跨年烟火大典` / `TAIPEI 101 // 2027 NEW YEAR'S EVE`, minimal red seal stamp `台`), compact bottom preset bar (`01 象山远眺` / `02 信义仰望` / `03 阻尼球观景` / `04 云端俯瞰`), atmosphere icons, `Space / 燃放跨年烟火` trigger, `[M] 跨年原声`, `[H] 隐藏界面`.
- **WebAudio (`src/audio.ts`)**: Export a clean offline-renderable graph builder (like `createSoundscape(ctx)`) alongside `createSound()` so both live playback and `OfflineAudioContext` verification work identically: warm deep Taipei midnight ambience + rhythmic countdown chimes + realistic multi-layer sub-bass shell thumps, resonant stereo-panned booming firework bursts, delicate high-frequency sizzling golden willow crackle cascades, and celebratory chord swell at the climax (`RMS ~0.08–0.14`, `Peak <= 0.80`).

---

## 4. Technical, Metal Safety, Deterministic Hooks & Visual QA Contract (REQUIRED)
- Work exclusively inside the current working directory (do NOT read parent or sibling directories). `node_modules` (`three`, `@types/three`, `typescript`, `vite`, `vite-plugin-singlefile`), `package.json`, `vite.config.ts`, and `tsconfig.json` are already provisioned — do NOT run `npm install`.
- Deliver a strictly offline single-file `dist-wall/index.html` (`npm run build:wall`) with **0 external network requests**, **0 external fonts/CDNs**, and **0 console errors/warnings**.
- **CRITICAL CAMERA SAFETY**: In ALL spherical/orbit drag handlers, ALWAYS clamp `Math.acos(THREE.MathUtils.clamp(val, -1, 1))` and guard radii/angles against `NaN`/`Inf` so dragging on ANY preset (especially elevated Preset 4 `Aerial Spire Orbit`!) works smoothly with zero black screens!
- **CRITICAL METAL SAFETY**: NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard every GLSL `pow(max(x, 1e-5), y)` and division.
- Expose deterministic QA hooks on `window`:
  - `window.__setSceneState(opts)`: accepts `{ preset?: 1|2|3|4, mood?: 0|1|2 | string, time?: number, heroState?: number, paused?: boolean, hud?: boolean }`
  - `window.__advanceSimulation(dt)`: advances simulation & fireworks deterministically by `dt` seconds and renders a frame.
  - `window.__getSceneMetrics()`: returns `{ fps, triangles, drawCalls, preset, presetName, mood, moodName, time, paused, heroState, fireworksParticles }`.
- **Visual Self-Verification in real macOS headless Chrome**:
  - Run `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (`--use-gl=angle --use-angle=metal`, `1440×810`) offline against `dist-wall/index.html` via your `qa/capture.mjs` (plus `qa/audio-check.mjs` verifying all 3 moods in `OfflineAudioContext`).
  - Capture 6 crisp 1440×810 JPEGs:
    1. `qa/1.jpg`: Preset 1 (`Elephant Mountain Hero`, `New Year's Eve Midnight`, peak fireworks `heroState ~0.58`)
    2. `qa/2.jpg`: Preset 2 (`Xinyi Street Low-Angle`, `New Year's Eve Midnight`, spiral/climax fireworks)
    3. `qa/3.jpg`: Preset 3 (`88F Damper & Eaves`, golden damper clearly visible + fireworks outside glass)
    4. `qa/4.jpg`: Preset 4 (`Aerial Spire Orbit`, spire fireworks crown + glowing Xinyi city below)
    5. `qa/5.jpg`: Preset 1 (`Xinyi Twilight` sunset glow + city lights)
    6. `qa/6.jpg`: Preset 1 (`Cloud-Sea Midnight` low clouds wrapping lower skyline + fireworks illuminating clouds)
  - Also test synthetic drag-orbit on Preset 4 to confirm zero `NaN` black screen, stitch a clean labeled contact sheet `qa/overview.jpg` + `qa/report.json`, **visually inspect `qa/overview.jpg` yourself**, polish any visual flaws (tower proportions, firework density/richness, bloom balance, 88F damper readability, HUD overlap), rebuild `dist-wall/index.html`, and re-run `qa/capture.mjs` so final `dist-wall/index.html` and `qa/*` match 100%!

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
