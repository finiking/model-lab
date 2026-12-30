# Zuiweng Pavilion · Mount Langya Mist & Celestial Dragon

> **醉翁亭 · 琅琊秋枫酿泉与云雾落神龙** · `2026-12-29` · Same-prompt comparison (同题横评)

![Zuiweng Pavilion · Mount Langya Mist & Celestial Dragon](../../previews/zuiweng-pavilion-dragon.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#zuiweng-pavilion-dragon:split) · [中文实测台](https://lab.finiyang.com/#zuiweng-pavilion-dragon:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2137913044806353233

## Overview

- **EN**: Built to light up Anhui Province on Shanhe Atlas and fulfill visitor wish #24 (“watch a celestial dragon descend from mountain mist beside Zuiweng Pavilion”), the exact same zero-asset brief was tested in a single pass across GPT-6.3 Astra (xhigh) and Gemini 4 Neon (XHigh). Astra finishes in 31m 02s, packing 2.32 million triangles into a 578 KB offline single file locked at 60 FPS with zero tabletop plinth—a blazing autumn-maple Mount Langya ravine, rushing Niangquan brook and stone bridge, double-eaved celadon-tile Zuiweng Pavilion with gilded calligraphy plaque, covered corridor, Erxian Hall, stele pavilion, and a clearance-verified 64-segment iridescent azure-gold Eastern dragon coiling out of the fog beside the eaves. Gemini 4 Neon finishes in 28m 05s (678 KB, 948K triangles, 68 dragon segments, 60 FPS) with an articulated emerald-gold dragon and crisp autumn valley. Both support three atmospheres and a Space-triggered 10-second dragon descent.
- **ZH**: 为点亮《山河造物志》安徽省并还愿访客许愿 #24「看神龙从山中烟雾落在亭旁」，用同一份零外部资产《醉翁亭》规格书单轮同台实测 GPT-6.3 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 耗时 31 分 02 秒在 578 KB 离线单文件里雕出 231.7 万三角面（649 DC 稳锁 60 FPS），摒弃桌面底座感，铺展环滁琅琊秋枫红谷、潺潺酿泉与石桥、青瓦飞檐醉翁亭与烫金匾额、曲廊二贤堂与碑亭，以及从山雾破云盘旋落于亭檐旁的 64 节青金神龙，经空间净空验算零穿模；Neon 耗时 28 分 05 秒交出 678 KB / 94.8 万面 / 68 节翠金神龙版本，同样稳锁 60 FPS，两版均支持琅琊秋雾、暮霞醉枫、月下仙雾三境与空格「神龙破雾落亭」十秒降临演出。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | xhigh · 1-Pass · 2.32M Tris | 578 KB | [`astra/`](./astra/) (15 files) | [Play EN](https://lab.finiyang.com/en/#zuiweng-pavilion-dragon) · [中文](https://lab.finiyang.com/#zuiweng-pavilion-dragon) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 948K Tris | 678 KB | [`neon/`](./neon/) (16 files) | [Play EN](https://lab.finiyang.com/en/#zuiweng-pavilion-dragon:neon) · [中文](https://lab.finiyang.com/#zuiweng-pavilion-dragon:neon) |

## Original Prompt

```text
# ZUIWENG PAVILION // 醉翁亭 · 琅琊秋枫酿泉与云雾落神龙

Build a cinema-grade, standalone interactive 3D full-valley Eastern poetic & mythic landscape showcase of **Zuiweng Pavilion & Celestial Dragon Descending from Mount Langya Mist (`安徽滁州琅琊山 · 醉翁亭、酿泉秋枫与神龙破雾落亭`)**, in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

**STRICT CREATIVE DIRECTIVE (Zero Tabletop Plinth)**:
- **NO circular/square tabletop diorama plinth, NO wooden base, NO floating cut-off slab, NO explosions, NO combat, NO CAD Explode / Disassembly mode, NO floating text callout cards** — this must feel like an expansive, living **real-world Northern Song Dynasty Jianghuai mountain valley (`环滁皆山也 · 琅琊幽谷`)**, where autumn-maple slopes and misty limestone ridges recede naturally into layered distant mountain silhouettes.
- Reuse the Vite + Three.js + TypeScript + `vite-plugin-singlefile` setup already scaffolded in the current directory (do NOT run `npm install`). Build all 3D valley terrain, classical pavilion complex, rushing brook, autumn maple & pine forest, sculpted articulated Eastern Celestial Dragon, volumetric valley mist, procedural Canvas2D PBR textures (`Color`, `Normal`, `Roughness`, `Emissive`), custom GLSL water/mist/dragon-scale/aura shaders, minimalist HUD, and procedural WebAudio from scratch, and self-verify in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) before finishing.

## 1. Mount Langya Valley, Zuiweng Pavilion Complex & Niangquan Brook
- **Expansive Layered Mount Langya Valley (`环滁皆山 · 琅琊深秋幽谷`)**:
  - Carved natural mountain ravine flanked by twin craggy limestone ridges and receding layered Song-dynasty ink-blue horizon mountains (`环滁皆山也`) — zero exposed terrain cliff-cut edges.
  - Hundreds of instanced multi-cluster **deep-autumn crimson-vermilion & golden-amber maple trees (`琅琊红枫与古银杏`)** and gnarled ancient valley pines carpeting the slopes, with warm drifting fallen crimson maple leaves (`红叶随风漫舞`) and winding mossy bluestone footpaths climbing from the stream!
- **Niangquan Spring & Cascading Forest Brook (`酿泉飞溪与解酲石桥`)**:
  - A sparkling custom **GLSL rushing mountain brook (`水声潺潺，而泻出于两峰之间者，酿泉也`)** cascading down stepped mossy ledges and clear emerald pools right past Zuiweng Pavilion and beneath a graceful **arched bluestone bridge (`酿泉石桥`)**, complete with scrolling white foam streaks, animated ripples, and warm lantern reflections!
- **Zuiweng Pavilion Architectural Ensemble (`有亭翼然临于泉上 · 醉翁亭古建群`)**:
  - Authentic classical Song-to-Ming proportions (strict zero clipping, every structure grounded solidly on stepped bluestone terraces):
    - **Zuiweng Pavilion (`醉翁亭`, Focal Hero)**: Perched dramatically beside the Niangquan spring — sweeping double-eaved upturned curved flying-eave roof (`翼然飞檐重檐歇山/攒尖顶`) in weathered charcoal-ink & celadon glazed tiles, carved upturned corner ridges (`飞檐翘角`), layered `DouGong` bracket silhouettes (`斗拱`), vermilion lacquered columns (`朱漆楹柱`), carved white-stone balustrades, gilded horizontal calligraphy plaque clearly reading **`醉翁亭`**, glowing warm amber paper lanterns hanging beneath the eaves, and an intimate stone wine table (`醉翁石桌与青瓷酒壶杯盏`) visible inside!
    - **Flanking Valley Courtyard & Corridors (`曲廊、二贤堂与意在亭`)**: Winding stepped classical covered timber corridor hugging the hillside behind the pavilion, an adjacent warm-lit classical hall (`二贤堂`) with glowing lattice windows, carved stone stele pavilion (`碑亭`), and warm stone garden lanterns lining the brook stairs!

## 2. Hero Mythic Showstopper — Living Coiling Celestial Eastern Dragon (`山雾盘旋落亭之青金神龙`)
Fulfilling the exact poetic vision: **“看神龙从山中烟雾落在亭旁”** (watching a majestic Eastern celestial dragon emerge out of the mountain mist and settle beside Zuiweng Pavilion):
- **Sculpted Authentic Eastern Celestial Dragon Anatomy (NO generic tube, NO Western winged lizard!)**:
  - **Detailed Dragon Head**: noble elongated sculpted snout, luminous amber-gold eyes, branching **gilded stag-like antlers (`鹿角`)**, flowing animated **luminous whiskers (`龙须`)**, layered mane crests (`鬃毛`), nostril mist vents, and subtle warm-gold breath shimmer.
  - **Articulated Tapered Scaled Serpentine Body (56–72 smooth spline-driven segments)**: rich procedural PBR iridescent **celadon-azure, emerald-jade & burnished imperial-gold dragon scales (`青金龙鳞`)**, continuous undulating **gilded dorsal ridge spines (`金脊背鳍`)**, ribbed warm-gold ventral belly plates (`腹甲`), **4 articulated muscular clawed legs** wrapped in drifting translucent **cloud-scroll ribbons (`祥云雾带`)**, and a sweeping gilded flame-tufted tail (`流云龙尾`)!
- **Living Volumetric Valley Mist & Continuous Dragon Motion**:
  - Multi-layered custom **GLSL rolling valley mist (`山间烟雾`)** pooling across the gorge, curling softly between the autumn maple ridges, and trailing directly off the dragon's winding body as it threads out of the upper fog!
  - **Default Hero Pose (`descentActive: false`)**: The celestial dragon gracefully coils down out of the misty Mount Langya peak behind the pavilion, arches its luminous celadon-gold serpentine body smoothly over the crimson maple slope and Niangquan brook, and **hovers/settles serenely right beside Zuiweng Pavilion's upturned eaves** — gently undulating, whiskers streaming, breathing soft golden mist particles into the autumn air (strict zero clipping with pavilion roof, pillars, or bridge!).
  - **Ceremonial Action (`Space 神龙破雾落亭`)**: Triggers a breathtaking 10-second deterministic animated descent sequence (`descentProgress 0.0 → 1.0`):
    - `0.00–0.35`: The dragon emerges dramatically from thick swirling clouds high between the twin Mount Langya peaks, diving along a sweeping celestial S-curve above the autumn forest and rushing brook;
    - `0.35–0.75` (**Climax**): Swoops gracefully past the Niangquan arched stone bridge and **coils majestically right beside Zuiweng Pavilion**, stirring surging rings of luminous valley mist and whirling crimson maple leaves while its golden dorsal ridge, eyes, and cloud aura glow warmly beside the lantern-lit pavilion eaves;
    - `0.75–1.00`: Gently lifts its head in a serene farewell salute and glides smoothly back into its tranquil hovering pose beside the pavilion!

## 3. Three Poetic Atmospheres (`Key M` or top-right pills) & Cinema Lighting (Strictly ZERO Neon-Green UI)
- Palette for HUD: obsidian ink `#0a0b0f`, warm rice-paper ivory `#f4eee2`, autumn vermilion `#d84b30`, imperial gold `#e5b54c`, celadon jade `#4eb8a8`, with a subtle red seal stamp **`皖`** next to the title `醉翁亭 · 琅琊落龙`.
- `ACESFilmicToneMapping` + `EffectComposer` + restrained `UnrealBloomPass` (`threshold >= 0.88`, zero whiteout) + atmospheric autumn-mist & subtle ink-vignette `ShaderPass`.
- **3 Atmospheres**:
  1. `琅琊秋雾落龙` (**Default Hero**: golden-hour Song-dynasty autumn morning mist — warm grazing sunrise sunbeams piercing swirling mountain fog, blazing crimson maple foliage, emerald-jade Niangquan brook, vermilion Zuiweng Pavilion eaves, and the luminous celadon-gold celestial dragon poised dramatically beside the pavilion!)
  2. `暮霞醉枫晚照` (Rich poetic autumn sunset — crimson-amber twilight sky backlighting the curling dragon and flying eaves, molten gold reflections across the Niangquan stream, warm glowing pavilion lanterns, and drifting embers of red maple leaves!)
  3. `月下仙雾龙吟` (Serene indigo moonlit mountain fog — cool silver moonlight washing the misty Mount Langya ridges, shimmering moonlit brook, glowing warm amber Zuiweng Pavilion & corridor lanterns, and the dragon's iridescent azure-gold scales, eyes, and whiskers softly illuminating the mountain mist!)
- **4 Pure Camera Views (`Keys 1–4`) & `Space` Dragon Descent**:
  - `1 醉翁亭落龙全景` (`Hero`: sweeping elevated valley establishing shot framing Zuiweng Pavilion perched beside the rushing Niangquan brook, crimson autumn maple slopes, arched stone bridge, swirling mountain mist, and the full S-curved celadon-gold dragon emerging from the mountain fog right beside the pavilion!)
  - `2 酿泉石桥仰望` (`Bridge`: dramatic low-angle vantage by the mossy Niangquan arched stone bridge looking up past glowing eaves lanterns and scarlet maples toward the dragon hovering heroically beside Zuiweng Pavilion!)
  - `3 亭檐神龙近景` (`CloseUp`: intimate cinematic macro framing the sculpted dragon head, branching golden antlers, streaming whiskers, iridescent scales, the gilded **`醉翁亭`** plaque, hanging warm lanterns, and swirling maple leaves!)
  - `4 环滁群山俯瞰` (`Zenith`: grand aerial perspective showcasing the winding Mount Langya ravine (`环滁皆山也`), turquoise Niangquan brook, Zuiweng Pavilion complex, autumn maple canopy, and the dragon's full serpentine arc threading through the valley mist!)
  - `Space 神龙破雾落亭` (Triggers the full 10-second animated descent sequence from the misty peaks to settle beside Zuiweng Pavilion!)

## 4. Eastern Soundscape & Chrome Metal QA Hooks
- Procedural WebAudio (`src/audio.ts`): sparkling continuous Niangquan mountain brook (`酿泉潺潺水声`), soft autumn mountain breeze, warm pentatonic guqin & airy bamboo xiao-flute phrases, and a deep resonant celestial dragon-wind & jade-chime swell during `Space` descent (`RMS ~0.11–0.15`, `Peak <= 0.82`).
- Chrome Metal safety: NO `transmission > 0` with MSAA `EffectComposer`, `THREE.PCFShadowMap`, safe GLSL math (`pow(max(x, 0.0), y)`, `normalize(v + 1e-6)`).
- Expose deterministic QA hooks on `window`:
  - `window.__setDioramaState({ view?: 1|2|3|4, mood?: 0|1|2, descent?: boolean, descentProgress?: number, paused?: boolean, time?: number })`
  - `window.__triggerDescent()`
  - `window.__advanceSimulation(dt)`
  - `window.__setCameraPose({ position: [x,y,z], target: [x,y,z] })`
  - `window.__getDioramaMetrics()` returning `{ fps, triangles, drawCalls, view, mood, descentActive, descentProgress, dragonSegments }`
- Build (`npm run build:wall`), verify across ALL 4 views + ALL 3 moods + `Space` descent climax in real macOS headless Chrome Metal (`1440×810`), visually inspect your captured screenshots via `read_file` to guarantee zero clipping (especially dragon vs pavilion eaves/bridge!), zero whiteout, zero HUD overlap, and save `qa/hero.jpg`, `qa/overview.jpg`, `qa/descent.jpg`, and `qa/report.json` (`0` errors, `0` warnings, `0` external requests).
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
