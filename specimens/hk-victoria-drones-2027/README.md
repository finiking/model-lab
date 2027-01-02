# Victoria Harbour 2027 · 5,000-Drone & Pyro-Drone NYE Spectacular

> **香港维港 · 2027 五千架跨年无人机大秀** · `2027-01-03` · Single-pass build (单轮极限)

![Victoria Harbour 2027 · 5,000-Drone & Pyro-Drone NYE Spectacular](../../previews/hk-victoria-drones-2027.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#hk-victoria-drones-2027) · [中文实测台](https://lab.finiyang.com/#hk-victoria-drones-2027)

## Overview

- **EN**: A pure-code 3D recreation of Hong Kong’s record-breaking 2027 New Year 5,000-drone and 200 pyro-drone spectacular over Victoria Harbour. GPT-6.3 Astra (xhigh) delivered the complete zero-asset harbour skyline (Bank of China Tower, IFC Two, HKCEC gull-wing roof, Central Plaza, The Center, Observation Wheel, Victoria Peak Tower), gliding Star Ferry, crimson-sail Aqua Luna junk, and all five choreographed acts in an initial 30m 49s pass, followed by one focused 15m 42s visual polish round replacing dense spark curtains with 8 airy cold-spark arcs and 5 golden willow starbursts, enriching all five formations with volumetric dot-matrix interiors (including a redesigned crowned Dunhuang Flying Apsara), refining The Center’s LED palette, and widening the Star Ferry deck framing. The final 571 KB offline single file pushes 617K–662K triangles in just 88–107 draw calls locked at 60 FPS across 4 camera presets, 5 smooth 3D morphing acts, and 3 atmospheres.
- **ZH**: 纯代码复刻香港维多利亚港 2027 跨年/元旦史上最大规模 5,000 架无人机 + 200 架冷焰火烟花无人机大秀：GPT-6.3 Astra (xhigh) 首轮 30 分 49 秒零外部素材直出完整维港天际线（中银大厦、IFC 二期、会展中心海鸥顶、中环广场、中环中心、摩天轮、太平山凌霄阁）、绿白天星小轮与红帆张保仔号及 5 幕实时演出，随后经 1 轮 15 分 42 秒定向精修（将双侧实心火花幕升级为 8 道通透冷焰火雨 + 5 朵金色柳丝礼花、为五幕补齐立体点阵与敦煌飞天造型、压实中环中心霓虹并外扩天星小轮甲板构图）。最终 571 KB 离线单文件在仅 88–107 个 Draw Calls 下稳推 61.7 万–66.2 万三角面满帧 60 FPS，支持 4 电影机位、5 幕平滑 3D 编队切换与霓虹夜/紫霞暮色/海雾星夜三境，展示成片另由 Codex 离线编排原创配乐《潮生万盏》与空间音效。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | xhigh · 1-Pass + 1 Polish · 617K Tris | 571 KB | [`astra/`](./astra/) (16 files) | [Play EN](https://lab.finiyang.com/en/#hk-victoria-drones-2027) · [中文](https://lab.finiyang.com/#hk-victoria-drones-2027) |

## Original Prompt

```text
# VICTORIA HARBOUR 2027 // 香港维港 · 5,000 架跨年无人机与烟火光影大典

Build a breathtaking, cinema-grade, full-city interactive 3D panorama recreating **Hong Kong's historic 2027 New Year's Eve / New Year's Day 5,000-Drone & Pyro-Drone Light Spectacular over Victoria Harbour (`香港维多利亚港 · 5,000 架跨年无人机与 200 架烟火无人机光影大典`)** in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

**CRITICAL DESIGN DIRECTIVE (Zero Tabletop Plinth & Alive From Frame 0)**:
- Do **NOT** place a circular or square tabletop diorama plinth, wooden base, or floating cut-off slab underneath the harbour! This must feel like the real, expansive **Victoria Harbour (`维多利亚港`)** stretching between the Hung Hom / Tsim Sha Tsui waterfront promenade and the iconic Hong Kong Island Central–Wan Chai skyline backed by lantern-dotted Victoria Peak (`太平山`).
- **ALIVE FROM FRAME 0**: On initial load (`t = 0`), the **5,000-drone volumetric formation AND 200 cascading pyro-spark drones** are ALREADY shimmering in full glory above Victoria Harbour (defaulting into the iconic High-Pole Awakening Lion + Pyro-Drone Cascade or seamlessly animating through all 5 real 2027 acts), while Star Ferries, red-sail junks, harbourfront traffic, skyscraper light waves, and searchlights move continuously!
- Work exclusively inside the current working directory (do NOT read parent or sibling directories). Reuse the existing `node_modules` (`three`, `@types/three`, `typescript`, `vite`, `vite-plugin-singlefile`), `package.json`, `vite.config.ts`, and `tsconfig.json` — do **NOT** run `npm install`.

---

## 1. Authentic Victoria Harbour Night Skyline & Living Harbourfront (`维多利亚港两岸夜景`)

### A. Iconic Hong Kong Island Skyline (Central → Admiralty → Wan Chai)
Sculpt unmistakable, sharply lit architectural silhouettes grounded cleanly along the Hong Kong Island seafront (strict zero clipping, zero z-fighting, high geometric clarity):
- **Bank of China Tower (`中银大厦`, 367m)**: I. M. Pei's unmistakable asymmetric 4-prism triangular crystalline glass skyscraper crisscrossed with glowing luminous white-silver diagonal X-bracing structural light lines and twin rooftop broadcast masts!
- **Two International Finance Centre (`国际金融中心二期 · IFC Two`, 415m)**: Soaring tapered silver-champagne skyscraper with vertical architectural light fins, stepped upper setbacks, and glowing crown spire!
- **Hong Kong Convention and Exhibition Centre (`香港会议展览中心 · HKCEC`)**: Unmistakable sweeping three-tiered curved gull-wing silver-blue vaulted roof jutting dramatically out over the Wan Chai harbourfront with warm illuminated glass curtain walls and waterfront Golden Bauhinia promenade!
- **Central Plaza (`中环广场`, 374m)**: Iconic triangular skyscraper crowned with a warm glowing golden-amber stepped pyramid spire and vertical light mast!
- **The Center (`中环中心`, 346m)**: Recognizable dense multi-hue neon horizontal light-band skyscraper cycling vibrant magenta, cyan, and gold bars!
- **Hong Kong Observation Wheel (`香港摩天轮`)**: Glowing slow-rotating 60m waterfront Ferris wheel on the Central Harbourfront with illuminated spokes and passenger gondolas!
- **Surrounding Dense Harbourfront Skyline & Victoria Peak (`太平山与凌霄阁`)**: Hundreds of instanced illuminated Central/Wan Chai high-rises with varied window grids, rooftop animated LED signboards (`2027` / `HK` / festive light strips), waterfront traffic streams, and the sweeping misty dark-jade ridge of **Victoria Peak (`太平山`)** rising behind Central dotted with warm golden Mid-Levels lights and the glowing anvil-shaped **Peak Tower (`凌霄阁`)** silhouette!

### B. Living Victoria Harbour Water, Star Ferry & Red-Sail Junk (`维港镜面海浪、天星小轮与张保仔号`)
- **Custom GLSL Victoria Harbour Water (`维港流光海面`)**:
  - Broad living harbour water stretching seamlessly to the misty dark horizon, driven by a custom GLSL ocean wave shader with layered animated swells, crisp specular moonlight/skyline shimmer, and **vivid real-time vertical color reflections** of the Central skyscrapers, Bank of China diagonal lights, **the 5,000-drone aerial formation**, and **200 pyro-drone golden spark waterfalls**!
- **Iconic Harbour Vessels Gliding With Glowing Wakes**:
  - **2 Classic Star Ferries (`天星小轮`)**: Authentic double-ended green-and-white Hong Kong ferries with upper/lower glowing cabin windows, warm wood-railed open promenade decks, and subtle bow/stern navigation lights gliding across the harbour!
  - **1 Iconic Red-Sail Traditional Chinese Junk (`张保仔号 · Aqua Luna`)**: Sculpted dark-timber hull with three dramatic glowing crimson-vermilion ribbed junk sails catching the warm harbour light as it sails across the foreground water!
  - **Hung Hom / Tsim Sha Tsui Waterfront Promenade (`红磡/尖沙咀海滨长廊`)**: Foreground seawall promenade with warm harbour lamps, tiny silhouetted spectator crowd glow along the railings, and sweeping volumetric sky searchlights rising from the waterfront!

---

## 2. Signature Showstopper — 5,000-Drone + 200 Pyro-Drone 2027 NYE Spectacular (`5,000 架无人机 + 200 架烟火无人机五幕大秀`)

Faithfully recreating Hong Kong's record-breaking **5,000-drone + 200 pyro-drone** 2027 New Year spectacular hovering prominently in the open dark sky over Victoria Harbour between Central and Wan Chai (carefully positioned with generous dark sky contrast so EVERY formation reads razor-sharp from all 4 cameras!):

- **True 5,000-Drone GPU Swarm (`droneCount: 5000`)**:
  - Built with high-FPS custom GLSL `Points` (5,000 individually indexed luminous LED drones) featuring crisp incandescent cores, soft circular optical halos, subtle per-drone wind hover jitter, smooth 3D curl-swirl morph transitions between acts, AND synchronized dynamic mirrored reflection glow across Victoria Harbour!
- **200 Pyro-Drone Golden Spark Waterfall System (`pyroDroneCount: 200`)**:
  - Dedicated GPU particle system of **200 outer-ring pyrotechnic drones** that ignite on cue during peak climaxes (especially Act 3 High-Pole Awakening Lion and Act 5 `2027` Finale!), streaming gravity-curved **cascading golden-champagne spark waterfall trails (`高空冷焰火金色瀑布雨`)** downward toward the harbour with crackling glow and bright amber reflections on the waves!
- **Five Iconic Real-World 2027 Acts (`heroState: 0.0 → 1.0`, seamless loop + click/key instant act switching!)**:
  1. **Act 1 (`0.00 – 0.18`) `时空隧道 · 2027 倒数` (Spiral Time Tunnel & 2027 Countdown Clock)**: 5,000 electric-cyan, violet, and gold drones swirl into a deep rotating **3D Spiral Time Tunnel (`螺旋时空隧道`)** converging on a colossal luminous clock dial sweeping past midnight into crisp glowing **`2027`**!
  2. **Act 2 (`0.18 – 0.38`) `千里江山 · 敦煌飞天` (Thousand Li of Rivers & Flying Apsara)**: The swarm unfolds across the harbour into a sweeping **3D mineral blue-green & gold landscape scroll (`《千里江山图》青绿山峦`)** crowned by a graceful **luminous Flying Apsara (`敦煌飞天`)** trailing undulating silk light ribbons across the sky!
  3. **Act 3 (`0.38 – 0.62`) `高桩醒狮 · 烟火凌空` (High-Pole New Year Awakening Lion + 200 Pyro-Drones — DEFAULT HERO PEAK CLIMAX!)**:
     - The 5,000 drones lock into a monumental, ultra-legible **3D Volumetric Lingnan Awakening Lion perched atop illuminated Meihua High Poles (`高桩新年醒狮`)**, angled 3/4 toward the viewer: sculpted domed vermilion-and-gold forehead, bold arched brows, **bright blinking luminous eyes**, animated chomping jaw, layered crimson-gold mane, and dynamic leaping posture!
     - Simultaneously, **all 200 outer-ring Pyro-Drones ignite** in a sweeping golden arc around the Awakening Lion, raining sparkling **golden cold-firework waterfalls** down over Victoria Harbour while Bank of China & IFC Two pulse festive vermilion-and-gold!
  4. **Act 4 (`0.62 – 0.80`) `紫气东来 · 金羊迎新` (Auspicious Clouds & Golden Ram Welcoming 2027)**: Morphing into a regal **3D sculpted Golden Ram (`踏云金羊迎新年`)** with majestic curved horns leaping proudly atop violet-and-gold auspicious clouds (`紫气东来`) welcoming the Year of the Goat (2027)!
  5. **Act 5 (`0.80 – 1.00`) `紫荆盛放 · 2027 维港` (Blooming Bauhinia & `2027 HAPPY NEW YEAR` Finale)**: A colossal 5-petaled magenta-rose & gold **Hong Kong Bauhinia flower (`洋紫荆`)** blooms above glowing crisp sky typography **`2027`** + **`HAPPY NEW YEAR`** + **`1997—2027`** while the 200 pyro-drones burst into shimmering starbursts and golden rain over the harbour!
- **STRICT LEGIBILITY & BLOOM SAFETY**: Use `ACESFilmicToneMapping` + restrained selective `UnrealBloomPass` (`threshold >= 0.86`, `strength <= 0.48`) so every single one of the 5,000 drones and golden pyro sparks stays razor-sharp against the night sky with **ZERO washed-out whiteout blobs**!

---

## 3. Four Cinema Cameras, Three Atmospheres & Editorial HUD

### A. Four Cinema Camera Presets (`Keys 1–4`)
1. **`1 维港海滨全景` (`HarbourHero` — Default)**: Postcard elevated establishing shot from the Hung Hom / Tsim Sha Tsui promenade across shimmering Victoria Harbour framing the gliding Star Ferry & red-sail junk, Bank of China Tower, IFC Two, HKCEC gull-wing roof, Victoria Peak, and the colossal **5,000-drone formation + 200 pyro-drone golden waterfall** cleanly centered in the dark sky with full harbour reflection below!
2. **`2 天星小轮甲板` (`StarFerryDeck`)**: Immersive first-person low water-level perspective **standing on the open upper deck of a gliding Star Ferry** — framed by crisp dark-green/warm-wood classic Star Ferry deck railings & overhead canopy struts in the foreground (clear local motion parallax!) looking dramatically across the waves up at Central's skyscrapers and the towering 5,000-drone Awakening Lion & pyro sparks overhead!
3. **`3 穿行无人机群` (`DroneSwarmFlythrough`)**: Jaw-dropping aerial camera hovering **right beside and weaving through the glowing 5,000-drone volumetric matrix** — foreground drones & golden pyro spark trails zip past in crisp 3D depth with the entire glittering Victoria Harbour skyline, HKCEC, and Bank of China Tower glowing dramatically behind them!
4. **`4 太平山巅俯瞰` (`PeakPanorama`)**: Iconic sweeping aerial vantage from high above Victoria Peak looking down across Mid-Levels, Central's glowing skyscrapers, the full 3D 5,000-drone sculptural formation floating over Victoria Harbour, and Kowloon twinkling across the water!

### B. Three Atmospheres (`Key M` or top-right pills)
1. **`维港跨年霓虹夜`** (**Default**): Crisp deep midnight indigo-blue Victoria Harbour sky, dazzling neon skyline, razor-sharp 5,000-drone hues, and glowing golden pyro-spark reflections!
2. **`维港紫霞暮色`**: Rich twilight violet-magenta & burnt-gold clouds ("紫气东来") over Victoria Peak with glowing city lights just igniting across Central and mirrored violet-gold waves!
3. **`海雾流光星夜`**: Moody misty harbour night with low-lying luminous sea mist drifting past the bases of IFC Two & Bank of China, volumetric sky searchlights cutting dramatically through the haze, and heightened wet specular sparkle on the harbour!

### C. Restrained Editorial HUD & Authentic Procedural WebAudio (`src/audio.ts`)
- **HUD**: Strictly **ZERO neon-green hacker UI!** Editorial obsidian `#07090f`, warm ivory `#f5f0e6`, Victoria champagne-gold `#f0b84c`, Bauhinia crimson-rose `#e2436b`, harbour cyan `#45c8e8`, with a red square seal stamp **`港`** beside `维港跨年 · 5,000 架无人机大秀` (`VICTORIA HARBOUR // 2027 NYE 5,000-DRONE SHOW`).
- Clean compact controls: bottom-left `1–4` camera pills, bottom-center compact **5-Act selector pills** (`01 时空倒数` / `02 飞天江山` / `03 高桩醒狮` / `04 金羊迎新` / `05 紫荆2027`) + **`Space` 暂停/连演**, top-right 3 atmosphere pills + audio toggle (`A` / speaker icon) + `H` hide UI. Clicking any Act pill smoothly morphs the 5,000 drones straight into that formation!
- **WebAudio (`src/audio.ts`)**: Export `createSoundscape(ctx, moodIndex)` and expose on `window.__createSoundscape`, alongside interactive sound toggle: gentle Victoria Harbour wave lap + distant warm Star Ferry foghorn + cinematic orchestral/electronic synth swell + rhythmic Lingnan lion-dance bass drum & bronze gong + crisp high-frequency **200-pyro-drone cold-spark crackle** + festive 2027 midnight chime (`RMS ~0.10–0.14`, `Peak <= 0.80`).

---

## 4. Technical Safety, Deterministic Hooks & Visual QA Contract (REQUIRED)
- Deliver a strictly offline single-file `dist-wall/index.html` (`npm run build:wall`) with **0 external network requests** and **0 console errors/warnings**.
- **CRITICAL METAL & CAMERA SAFETY**: NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and `normalize(v + 1e-6)`. Clamp `Math.acos(THREE.MathUtils.clamp(val, -1, 1))` in all orbit/drag controls so dragging works smoothly on ALL 4 presets with zero NaN/black screens!
- Expose deterministic QA hooks on `window`:
  - `window.__setSceneState(opts)`: accepts `{ preset?: 1|2|3|4, mood?: 0|1|2, time?: number, heroState?: number, act?: 1|2|3|4|5, paused?: boolean, hud?: boolean }`
  - `window.__advanceSimulation(dt)`: advances simulation, harbour boats, Ferris wheel, 5,000-drone morphs, and 200 pyro-drone golden spark particles deterministically by `dt` seconds and renders a frame.
  - `window.__getSceneMetrics()`: returns `{ fps, triangles, drawCalls, preset, mood, time, paused, heroState, droneCount, pyroDroneCount, actName }`.
  - `window.__createSoundscape`: exposes `createSoundscape(ctx, moodIndex)`.
- **Visual Self-Verification in real macOS headless Chrome Metal (`1440×810`)**:
  - Run `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (`--use-gl=angle --use-angle=metal`, `1440×810`) offline against `dist-wall/index.html`.
  - Capture crisp 1440×810 JPEGs verifying ALL 4 camera presets, ALL 5 drone acts (especially Act 1 Spiral Tunnel `2027`, Act 2 Flying Apsara + Thousand Li Rivers, Act 3 High-Pole Awakening Lion + 200 Pyro-Drone golden waterfall sparks, Act 4 Golden Ram, Act 5 Bauhinia + `2027 HAPPY NEW YEAR`), and ALL 3 moods; stitch `qa/acts.jpg` (contact sheet of all 5 acts) and `qa/overview.jpg` + save `qa/hero.jpg`, `qa/ferry.jpg`, `qa/swarm.jpg`, `qa/peak.jpg`, and `qa/report.json` (`0` errors, `0` warnings, `0` external requests).
  - Visually inspect your screenshots via `read_file` to guarantee razor-sharp 5,000-drone readability, authentic Bank of China / IFC / HKCEC silhouettes, dramatic golden pyro-drone waterfall trails, zero clipping, zero whiteout, zero HUD overlap, and rebuild/re-capture after any polish so final `dist-wall/index.html` and `qa/*` match 100%!


---

# POLISH ROUND 1 — Victoria Harbour 2027 5,000-Drone Spectacular

Your single-pass build in this directory is already outstanding (60 FPS, 0 errors/warnings/external requests, recognizable Hong Kong Island skyline, crisp 5-act choreography). Execute **ONE focused, surgical visual polish round** fixing the exact 3 visual blemishes observed in QA inspection, while preserving every existing feature, performance lock (60 FPS), audio fidelity, and zero-error offline build contract:

## 1. Redesign the 200 Pyro-Drone Sparks (Eliminate the "Twin Golden Haystack / Mountain Hump" Look)
- **Observed Issue (`qa/hero.jpg`, `qa/act3.jpg`, `qa/act5.jpg`, `qa/swarm.jpg`)**: Currently, the 200 pyro-drones form two overly dense, steep, symmetrical bell-shaped vertical curtains on the left and right, making them look like two giant solid golden mountains/haystacks sitting behind the skyscrapers.
- **Required Fix**:
  - Replace the two giant bell-shaped humps with **airy, cinematic, multi-tier high-altitude Hong Kong cold-spark pyrotechnic arcs & floating bursts** — e.g., an elevated wide graceful arc / tiered winged emitter clusters hovering high around the Awakening Lion (Act 3) and `2027` Bauhinia (Act 5), leaving generous dark midnight-sky breathing room between spark streams!
  - Make each emitter trail **delicate, staggered, tapering golden-champagne & warm-amber spark ribbons** with varied lengths, soft wind drift, subtle twinkling spark pearls, and **4–6 airy high-altitude golden willow / chrysanthemum starbursts** so the sky stays transparent and photographic rather than blocky!
  - Keep vibrant, realistic shimmering golden reflections on Victoria Harbour water below.

## 2. Upgrade the 5,000-Drone Formations From Hollow Wire Outlines → Rich Volumetric 5,000-Dot Matrix
- **Observed Issue (`qa/acts.jpg`, `qa/swarm.jpg`, `qa/peak.jpg`)**: Several acts read mostly as hollow single-line neon outlines in a flat plane — especially **Act 2 (`千里江山 · 敦煌飞天`)**, where the Flying Apsara silhouette feels thin/abstract compared to the Lion and `2027` Bauhinia.
- **Required Fix**:
  - Preserve crisp silhouette outlines AND allocate rich **graded interior dot-matrix fill + true 3D Z-depth curvature** across the 5,000 drones so every formation feels genuinely volumetric (including from Preset 3 `穿行机群` and Preset 4 `山巅俯瞰`):
    - **Act 2 (`千里江山 · 敦煌飞天`)**: Elevate the **Flying Apsara (`敦煌飞天`)** into an unmistakable, graceful classical Dunhuang silhouette — luminous halo behind a poised crowned head, gracefully arched torso and raised arms holding a glowing celestial pipa/orb, richly filled flowing silk dress folds & sweeping layered S-curved ribbons (`飘带`) in warm gold, coral-rose, and pearl-white gliding above layered mineral blue-green & gold `《千里江山图》` mountain ridges!
    - **Act 3 (`高桩醒狮`)**: Add subtle glowing interior dot-matrix shading across the Lion's domed cheeks, forehead crest, layered crimson-gold mane tufts, and curved leaping torso with authentic 3D depth relief!
    - **Act 4 (`金羊迎新`)**: Add luminous warm-gold interior dot-matrix body fill to the leaping Golden Ram and layered violet-gold depth to the auspicious clouds (`紫气东来`)!
    - **Act 5 (`紫荆2027`)**: Keep the super sharp `2027`, `HAPPY NEW YEAR`, `1997—2027` typography and give the 5-petaled Bauhinia blossom velvety rose-magenta-to-pearl dot fill!

## 3. Skyline Color Polish & Star Ferry Framing
- **The Center (`中环中心`)**: Reduce the saturation/brightness of its rainbow bands by ~35–40% into a refined, photorealistic Victoria Harbour architectural LED palette (deep sapphire, icy cyan, soft royal violet, muted rose, champagne gold) so it harmonizes naturally with IFC Two and Bank of China Tower instead of looking toy-like.
- **Preset 2 (`天星小轮甲板`, `qa/ferry.jpg`)**: Adjust the foreground green Star Ferry upper-deck canopy struts slightly wider/outward (~12–15%) so the top-left diagonal green beam no longer cuts behind the top-left HUD title (`VICTORIA HARBOUR // 2027 NYE 5,000-DRONE SHOW`), while preserving the unmistakable green-and-wood Star Ferry railing & canopy framing!

## 4. Rebuild & Full Re-Verification
- Rebuild `npm run build:wall` (`dist-wall/index.html` strictly offline single file).
- Re-run your full Chrome Metal (`1440×810` + mobile `390×844` + drag + audio + determinism) QA suite updating `qa/hero.jpg`, `qa/acts.jpg`, `qa/overview.jpg`, `qa/ferry.jpg`, `qa/swarm.jpg`, `qa/peak.jpg`, and `qa/report.json` (`0` errors, `0` warnings, `0` external requests, `60 FPS`).
- Visually inspect your updated `qa/hero.jpg`, `qa/acts.jpg`, `qa/ferry.jpg`, and `qa/overview.jpg` via `read_file` before concluding to confirm all 3 upgrades are visibly cleaner and more cinematic!

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
