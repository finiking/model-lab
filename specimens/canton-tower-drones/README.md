# Canton Tower · Pearl River Skyline & 1,800-Drone Show

> **广州塔 · 珠江夜色与千架无人机光影大典** · `2026-12-21` · Single-pass build (单轮极限)

![Canton Tower · Pearl River Skyline & 1,800-Drone Show](../../previews/canton-tower-drones.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#canton-tower-drones) · [中文实测台](https://lab.finiyang.com/#canton-tower-drones)
- **Original X Post**: https://x.com/FiniYang/status/2135692393189937496

## Overview

- **EN**: Built in a single 22m 01s pass by GPT-6.3 Astra (ultra) with zero external assets: a 605 KB offline single-file 3D full-city panorama driving 960K–1.29M triangles in just 69–104 draw calls at 60 FPS with zero tabletop plinth. The 600 m twisting hyperboloid Canton Tower overlooks Haixin Bridge, Haixinsha’s four glowing sail screens, Liede Bridge, Zhujiang New Town’s East & West Twin Towers, Guangzhou Opera House, Guangdong Museum, and illuminated Pearl River night-cruise barges. A 1,800-drone aerial matrix performs a 4-act show—helical ascent, blooming red Kapok flower, blinking 3D Lingnan Awakening Lion, and GZ·广州 waist ribbons. Press 3 to ride inside a gliding 455 m inclined Bubble Tram pod framed by real bronze cabin mullions, switch across Neon Night, Crimson Sunset, and Rainy Mist, and enable procedural Cantonese gaohu, guzheng, and lion-dance drum audio.
- **ZH**: GPT-6.3 Astra (ultra) 22 分 01 秒零外部素材直出《广州塔 · 珠江夜色与千架无人机光影大典》605 KB 离线单文件 3D 全景世界，仅用 69–104 个 Draw Calls 稳推 96 万–129 万三角面满帧 60 FPS。彻底摆脱桌面底座感，600 米双曲面扭转钢网小蛮腰立于珠江之畔，隔江呼应海心桥、海心沙四面帆屏、猎德大桥、珠江新城东西双子塔、广州大剧院与广东省博物馆，珠江夜游红船拖曳流光尾迹；1,800 架 GPU 无人机凌空演绎双螺旋起飞、市花红木棉盛放、眨眼点头的 3D 岭南醒狮与 GZ·广州小蛮腰光带四幕大秀；按 3 可切进 455 米塔顶倾斜摩天轮水晶气泡舱内，借真实弧形舱框参照感受滑行视野，内置广东音乐高胡古筝与醒狮鼓点原声。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | ultra · Single pass · 22m 01s | 605 KB | [`astra/`](./astra/) (16 files) | [Play EN](https://lab.finiyang.com/en/#canton-tower-drones) · [中文](https://lab.finiyang.com/#canton-tower-drones) |

## Original Prompt

```text
# CANTON TOWER // 广州塔 · 珠江夜色与千架无人机光影大典

Build a breathtaking, cinema-grade, full-city interactive 3D panorama of **Canton Tower (`广州塔 · 小蛮腰`), the Pearl River Night Skyline & 1,800-Drone Lingnan Light Spectacular (`广州塔 · 珠江夜色与千架无人机光影大典`)** in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`.

**CRITICAL DESIGN DIRECTIVE (Zero Tabletop Plinth)**: Do **NOT** place a circular or square tabletop diorama plinth, wooden block, or floating cut-off slab underneath the city! This must feel like an expansive, immersive **real-world 600-meter twisting hyperboloid skyscraper rising from the south bank of the Pearl River (`珠江`)**, overlooking Haixin Bridge (`海心桥`), Haixinsha Island (`海心沙`), Liede Bridge (`猎德大桥`), and the soaring Zhujiang New Town East & West Twin Towers (`珠江新城东西塔`), photographed from Huacheng Plaza, Pearl River water level, INSIDE a gliding 455m rooftop Bubble Tram pod, and an aerial helicopter orbit.

---

## 1. Monumental 600m Canton Tower (`广州塔 · 小蛮腰`) & Living Pearl River Skyline

### A. Authentic 600m Twisting Hyperboloid Canton Tower (`广州塔主塔`)
- **Mathematically Accurate Hyperboloid Twisting Steel Diagrid Lattice (`双曲面扭转钢网外筒`)**:
  - Sculpted elliptical granite-and-glass riverfront podium base transitioning smoothly into **24 inclined concrete-filled steel perimeter columns** spiraling ~135° along straight ruling lines of a true rotated-ellipse hyperboloid — wide elliptical base (`~60m × 44m`), pinching gracefully inward to the unmistakable slender **"Slim Waist" (`小蛮腰`)** near `~280m` (`~22m × 16m`), and flaring outward again to the **15°-slanted elliptical roof crown at 450m** (`~54m × 40m`)!
  - Intersect the 24 spiraling main columns with **46 elliptical steel floor rings** (progressively tilting toward the 15° roof crown angle) and **criss-cross diagonal steel tension lattice bracing (`斜交钢网格`)** rendered as crisp 3D `InstancedMesh` tubes/struts so the open structural exoskeleton catches grazing light cleanly and reveals the glowing interior core!
  - **Sculpted Inner Elliptical Core & Spider Walk Sky Ladder (`核心筒与天梯蜘蛛侠栈道`)**: Translucent/illuminated interior concrete core shaft with glowing multi-level observation decks (`107F/108F` starry lounges), cantilevered glass skyboxes, and the iconic open-air spiraling **Spider Walk staircase (`蜘蛛侠栈道`)** wrapping visibly up the middle waist with warm continuous amber handrail lights!
  - **150m Tapered Steel Mast Antenna (`150m 发射桅杆`)** soaring from 450m to 600m with structural rings, vertical architectural grazing lights, and pulsing crimson aviation beacons!
- **Dynamic Chromatic LED Waist Wave (`小蛮腰流光霓虹灯带`)**:
  - Custom GLSL or synchronized per-ring emissive light show flowing upward along the 24 outer columns and 46 rings: iconic Guangzhou signature palette of **luminous magenta-rose, electric violet, sapphire-cyan, and warm champagne-gold**, smoothly shifting to a **synchronized vermilion-and-imperial-gold ceremonial pulse** during Act 3 when the 3D Lingnan Awakening Lion blooms in the sky!
- **455m Horizontal Inclined Bubble Tram Ferris Wheel (`455m 塔顶横向倾斜摩天轮`)**:
  - Twin curved steel guide tracks ringing the outer perimeter of the 15°-slanted 450m elliptical roof deck, carrying **16 gleaming crystal-glass spherical passenger cabins (`16 颗摩天轮水晶球舱`)** gliding smoothly and continuously around the inclined loop!
  - **CRITICAL FOR PRESET 3 (Cabin Motion Reference!)**: Construct detailed interior geometry for the hero Bubble Tram pod — curved dark-bronze structural window mullions, circular cabin rim ring, interior curved seating bench & sleek safety handrail — so when Camera Preset 3 sits **INSIDE** this gliding pod looking outward over the Pearl River, Twin Towers, and hovering drone show, the **foreground window mullions frame the view as a crisp local reference**, allowing the viewer to immediately feel the cabin orbiting smoothly around the 455m roof rim! (Keep the viewing window completely unobstructed — NEVER use `MeshPhysicalMaterial` `transmission > 0`!)

### B. Living Pearl River, Iconic Bridges & Zhujiang New Town CBD (`珠江夜游与珠江新城全景`)
- **Sweeping Custom GLSL Pearl River (`珠江水面与倒影`)**:
  - Broad living river dividing the south bank (Canton Tower) from the north bank (Haixinsha & Zhujiang New Town), driven by a custom GLSL water shader with layered animated ripples, subtle specular moon/city glitter, and **vivid vertical shimmering reflections** of Canton Tower's magenta-gold waist, East/West Twin Towers, Liede Bridge, and the hovering drone swarm!
- **Recognizable Surrounding Guangzhou Landmarks**:
  - **Haixin Bridge (`海心桥`)**: Iconic graceful curved white steel pedestrian arch footbridge spanning directly from Canton Tower's plaza across to Haixinsha Island with illuminated fan-shaped suspension cables and warm deck lights!
  - **Haixinsha Asian Games Park (`海心沙亚运公园`)**: Ship-shaped central river island directly north of Canton Tower featuring its **4 monumental curved sail-screen LED masts (`四面巨型帆屏`)** and glowing riverside promenade (the launch pad for the drone swarm!).
  - **Liede Bridge (`猎德大桥`)**: Iconic glowing **single-pylon shell-arch cable-stayed suspension bridge (`独塔贝壳拱悬索桥`)** spanning the eastern Pearl River with glowing arched shell pylon, harp-like golden-white cables, and flowing red/white vehicle light streams!
  - **Zhujiang New Town Central Axis & Twin Super-Tall Towers (`珠江新城东西双子塔与花城广场`)**:
    - **Guangzhou CTF Finance Centre (`东塔 · 周大福金融中心`, 530m)**: Authentic stepped crystalline skyscraper with four dramatic setback terraces, vertical champagne-gold light fins, and illuminated crown!
    - **Guangzhou IFC (`西塔 · 国际金融中心`, 438m)**: Smoothly tapering triangular-elliptical silver-sapphire diagrid tower standing symmetrically beside the East Tower across the glowing Huacheng Square axis!
    - Flanking glowing CBD skyscrapers, subtle Guangzhou Opera House / Guangdong Museum riverfront silhouettes, illuminated waterfront avenues (`阅江路` / `临江大道`) with moving headlights/taillights, and hundreds of instanced illuminated urban blocks fading cleanly into distant Pearl River night horizon haze!
  - **Pearl River Night Cruise Boats (`珠江夜游霓虹游船`)**: 6–8 illuminated sightseeing cruise boats (including gilded Lingnan curved-eave red-lantern barges and modern glass catamarans) gliding smoothly along the Pearl River trailing shimmering wakes!

---

## 2. Signature Showstopper — 1,800-Drone Lingnan Sky Formation Spectacular (`千架无人机岭南光影大典`)

Instead of fireworks, stage Guangzhou's world-famous **Guangzhou International Light Festival 1,800-Drone Aerial Matrix (`千架无人机空中矩阵`)** hovering prominently in the open night sky over the Pearl River beside Canton Tower (positioned carefully in clear dark sky space so it **NEVER** collides behind Canton Tower's brightest waist and reads cleanly from ALL 4 cameras!).

- Build a high-FPS GPU luminous drone swarm (`1,800–2,000` custom GLSL `Points` with sharp incandescent core + soft circular corona halo + subtle per-drone hover drift + smooth 3D curl-swirl morph transitions between acts + mirrored river reflection glow!) driven deterministically by `time` and `heroState` (`0.0 → 1.0`, triggered via `Space` / button or looping seamlessly when unpaused):
  1. **`0.00 – 0.16` 珠江星阵起飞 (Pearl River Swarm Ascent)**: 1,800 golden-cyan drones lift off from Haixinsha Island in twin rising helical streams climbing past Canton Tower's waist as sweeping additive sky searchlights converge above the river!
  2. **`0.16 – 0.44` 英雄木棉花盛放 (Blooming 3D Red Kapok Flower · 广州木棉花)**: The swarm morphs seamlessly into a colossal, unmistakable **3D 5-Petaled Crimson-Coral Kapok Blossom (`市花木棉`)** hovering above the Pearl River, slowly rotating as its curved petals unfurl around glowing golden stamens!
  3. **`0.44 – 0.78` 岭南醒狮凌空跃起 (3D Lingnan Awakening Lion · 岭南醒狮)** (**PEAK CLIMAX!**): The 1,800 drones dynamically swarm-morph into an iconic, razor-sharp **3D Volumetric Lingnan Awakening Lion Head (`岭南醒狮`)** angled 3/4 toward the camera — unmistakable sculpted domed forehead with central horn, bold arched brows, **bright luminous blinking eyes**, flared golden-trimmed snout, rhythmic animated opening/closing jaw, layered vermilion-red & imperial-gold mane tufts, and swaying pearl-white cheek pompoms! The giant glowing Awakening Lion blinks, tilts, and nods heroically above the Pearl River while Canton Tower's diagrid lattice pulses crimson-and-gold in harmony!
  4. **`0.78 – 1.00` 羊城光带与小蛮腰共振 (Canton Resonance Ribbon)**: The drones stream into twin sweeping golden-magenta spiral ribbons encircling Canton Tower's waist and forming crisp glowing **`GZ · 广州`** illuminated sky glyphs before transitioning cleanly back into the loop!
- **STRICT BLOOM & LEGIBILITY SAFETY**: Use `ACESFilmicToneMapping` and restrained selective bloom (`threshold >= 0.86`, `strength <= 0.50`) so every single drone light pops vividly with crisp silhouette separation (vermilion `#ff3b2f`, imperial gold `#ffd166`, sapphire-cyan `#38e8ff`, pearl white `#ffffff`) and **ZERO full-screen whiteout or washed-out blobs**!

---

## 3. Three High-Contrast Atmospheres, Four Cinema Cameras & Procedural WebAudio

### A. Three Atmospheres (`T` key or bottom-right icons)
1. **`珠江霓虹夜 · Pearl River Neon Night`** (**Default**): Crisp deep midnight blue-indigo sky, iconic magenta-violet-gold Canton Tower waist wave, blazing East/West Twin Towers, glowing Liede Bridge, and razor-sharp 1,800-drone Kapok / Awakening Lion sky formations mirrored across the Pearl River!
2. **`珠水晚霞 · Lingnan Crimson Sunset`**: Dramatic burnt-orange, coral-crimson, and twilight-violet Pearl River Delta sunset clouds illuminating the river in liquid gold as Canton Tower's steel exoskeleton catches warm grazing rim-light and city lights awaken!
3. **`岭南烟雨 · Rainy Mist Nocturne`**: Atmospheric subtropical Lingnan rainy night — low-lying luminous mist hugging the Pearl River and upper 600m mast, delicate animated rain streaks catching magenta-gold tower reflections, and amplified shimmering wet specular water ripples!

### B. Four Cinema Camera Presets (`1`–`4`)
1. **`1 花城远眺 · Huacheng Plaza Hero`** (**Default**): Sweeping elevated postcard establishing shot across the Pearl River showcasing glowing Haixin Bridge, Liede Bridge, vivid river reflections, the entire 600m Canton Tower (`小蛮腰`), and the huge 3D Awakening Lion / Kapok drone formation hovering cleanly beside the tower with generous sky headroom!
2. **`2 珠江仰望 · Pearl River Low-Angle`**: Heroic low water-level perspective just above an illuminated Pearl River night cruise boat looking across Haixin Bridge dramatically up Canton Tower's twisting steel waist toward the 600m spire and hovering drone swarm overhead!
3. **`3 摩天轮气泡舱 · 455m Bubble Tram Cabin`**: Intimate first-person vantage **inside** one of the 16 gliding 455m tilted rooftop crystal bubble pods — **explicitly framed through the cabin's curved dark-bronze window mullions & interior bench silhouette** so the viewer vividly perceives the cabin's smooth circular motion along the 15°-tilted roof rail while the glowing East & West Twin Towers, Pearl River, and giant drone formation sweep right outside the glass!
4. **`4 云端俯瞰 · Aerial Pearl River Orbit`**: High-altitude helicopter vantage hovering beside the 600m mast looking down across the tilted 455m Bubble Tram wheel, twisting hyperboloid waist, glowing Haixinsha Island, Liede Bridge, and the full illuminated Pearl River CBD grid!

### C. Restrained Editorial HUD & Authentic Procedural WebAudio (`src/audio.ts`)
- **HUD**: Strictly **ZERO generic neon-green hacker UI!** Clean museum-editorial obsidian / warm-ivory / champagne-gold / Canton-vermilion typography (`广州塔 · 珠江夜色与千架无人机大秀` / `CANTON TOWER // PEARL RIVER DRONE SPECTACULAR`, minimal red square seal stamp **`粤`**), compact bottom preset bar (`01 花城远眺` / `02 珠江仰望` / `03 摩天轮气泡舱` / `04 云端俯瞰`), atmosphere icons (`珠江霓虹夜` / `珠水晚霞` / `岭南烟雨`), `Space / 启幕无人机大秀` trigger, `[M] 珠江原声`, `[H] 隐藏界面`.
- **WebAudio (`src/audio.ts`)**: Export an offline-renderable graph builder `createSoundscape(ctx, moodIndex)` (and expose it on `window.__createSoundscape = createSoundscape`) alongside `createSound()` so both live playback and `OfflineAudioContext` verification / cinema recording match 1:1: warm Pearl River night breeze & gentle water lap + airy Cantonese pentatonic **Gaohu / Guzheng (`广东音乐五声高胡与古筝`)** shimmer + crystalline harmonic drone-swarm swell + rich **Lingnan Lion-Dance Bass Drum & Bronze Gong (`岭南醒狮大鼓与铜锣`)** rhythmic cadence peaking cleanly during the Awakening Lion act (`RMS ~0.08–0.14`, `Peak <= 0.80`).

---

## 4. Technical, Metal Safety, Deterministic Hooks & Visual QA Contract (REQUIRED)
- Work exclusively inside the current working directory (do NOT read parent or sibling directories). `node_modules` (`three`, `@types/three`, `typescript`, `vite`, `vite-plugin-singlefile`), `package.json`, `vite.config.ts`, and `tsconfig.json` are already provisioned — do NOT run `npm install`.
- Deliver a strictly offline single-file `dist-wall/index.html` (`npm run build:wall`) with **0 external network requests**, **0 external fonts/CDNs**, and **0 console errors/warnings**.
- **CRITICAL CAMERA SAFETY**: In ALL spherical/orbit/cabin drag handlers, ALWAYS clamp `Math.acos(THREE.MathUtils.clamp(val, -1, 1))` and guard all radii/angles against `NaN`/`Inf` so dragging on ANY preset (especially Preset 3 inside the gliding cabin and elevated Preset 4 `Aerial Pearl River Orbit`!) works smoothly with zero black screens!
- **CRITICAL METAL SAFETY**: NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard every GLSL `pow(max(x, 1e-5), y)` and division.
- Expose deterministic QA hooks on `window`:
  - `window.__setSceneState(opts)`: accepts `{ preset?: 1|2|3|4, mood?: 0|1|2 | string, time?: number, heroState?: number, paused?: boolean, hud?: boolean }`
  - `window.__advanceSimulation(dt)`: advances simulation, Bubble Tram cabin orbit, cruise boats, and drone show deterministically by `dt` seconds and renders a frame.
  - `window.__getSceneMetrics()`: returns `{ fps, triangles, drawCalls, preset, presetName, mood, moodName, time, paused, heroState, droneCount, droneAct }`.
  - `window.__createSoundscape`: exposes `createSoundscape(ctx, moodIndex)` for offline audio verification & 1:1 video sync.
- **Visual Self-Verification in real macOS headless Chrome**:
  - Run `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (`--use-gl=angle --use-angle=metal`, `1440×810`) offline against `dist-wall/index.html` via your `qa/capture.mjs` (plus `qa/audio-check.mjs` verifying all 3 moods in `OfflineAudioContext`).
  - Capture 6 crisp 1440×810 JPEGs:
    1. `qa/1.jpg`: Preset 1 (`Huacheng Plaza Hero`, `Pearl River Neon Night`, peak Act 3 **3D Lingnan Awakening Lion** `heroState ~0.62`)
    2. `qa/2.jpg`: Preset 2 (`Pearl River Low-Angle`, `Pearl River Neon Night`, cruise boat + Haixin Bridge + twisting waist + Act 2 **Kapok Flower** `heroState ~0.32`)
    3. `qa/3.jpg`: Preset 3 (`455m Bubble Tram Cabin`, inside gliding pod with clear cabin window mullions + Twin Towers + Awakening Lion outside!)
    4. `qa/4.jpg`: Preset 4 (`Aerial Pearl River Orbit`, looking down across tilted 455m Ferris Wheel, Canton Tower waist, Haixinsha & Liede Bridge!)
    5. `qa/5.jpg`: Preset 1 (`Lingnan Crimson Sunset` mood)
    6. `qa/6.jpg`: Preset 1 (`Rainy Mist Nocturne` mood with mist & rain streaks)
  - Also capture `qa/phases.jpg` (2×2 contact sheet verifying all 4 drone acts clearly: Ascent `0.10`, Kapok Flower `0.32`, Awakening Lion `0.62`, Canton Resonance `0.88`), test synthetic drag-orbit on ALL 4 presets (confirming `error: 0`, `contextLost: false`, zero black screens), stitch labeled `qa/overview.jpg` + `qa/report.json`, **visually inspect `qa/overview.jpg` and `qa/phases.jpg` yourself**, polish any visual flaws (hyperboloid waist proportion, Awakening Lion & Kapok readability, Bubble Tram cabin mullions, bloom balance, HUD overlap), rebuild `dist-wall/index.html`, and re-run `qa/capture.mjs` so final `dist-wall/index.html` and `qa/*` match 100%!

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
