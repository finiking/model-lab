# Tianran Zen Temple · Wishing Pond Turtle Fishing

> **天然寺 · 青狮山禅院与许愿池钓灵龟** · `2026-12-31` · Same-prompt comparison (同题横评)

![Tianran Zen Temple · Wishing Pond Turtle Fishing](../../previews/tianran-temple-turtle.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#tianran-temple-turtle:split) · [中文实测台](https://lab.finiyang.com/#tianran-temple-turtle:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2138971769331679410

## Overview

- **EN**: Built to light up Hubei Province (17/34) on Shanhe Atlas and fulfill real visitor wish #21 (“fish a turtle out of the wishing pond at Tianran Temple”), the exact same zero-asset brief was tested in a single pass across GPT-6.3 Astra (xhigh) and Gemini 4 Neon (XHigh). Astra finishes in 29m 04s, packing 2.63 million triangles into a 597 KB offline single file locked at 60 FPS with zero tabletop plinth—Mount Qingshi’s Sui-Tang Tianran Zen Temple courtyard, gilded calligraphy plaques, smoking bronze incense cauldron, golden autumn ginkgo canopy, crystal-clear caustic emerald wishing pond with stacked sunbathing turtles and koi, and an interactive bamboo fishing rod (Space or click water) that hoists five distinct comedic collector turtles—including a coin-bearing Golden Merit Turtle, lotus-hat Zen Slacker Turtle, and piggybacking Double-Stack Fortune Turtles—before gently releasing them back. Gemini 4 Neon finishes over 10 minutes faster in 18m 44s (682 KB, 251K triangles, 60 FPS) with charming stylized hand-painted turtles, three-tier stacked sunbathers, and a coin-piled lotus basin.
- **ZH**: 为点亮《山河造物志》湖北省（17/34）并还愿访客许愿 #21「钓出许愿池里面的乌龟」，用同一份零外部资产《湖北浠水 · 天然寺》规格书单轮同台实测 GPT-6.3 Astra (xhigh) 与 Gemini 4 Neon (XHigh)。Astra 耗时 29 分 04 秒在 597 KB 离线单文件里雕出 262.9 万三角面（521–783 DC 稳锁 60 FPS），摒弃桌面底座感，铺展青狮山三祖天然禅寺古建群、烫金「天然禅寺」「三祖殿」匾额、青铜香炉烟雾、千年古银杏与透明翠绿许愿池，按空格或点水面可甩竿钓起金甲功德龟、摸鱼晒背龟、锦鲤附体龟、百岁玄武老龟与叠罗汉发财龟 5 种彩蛋灵龟并功德放生；Neon 耗时 18 分 44 秒交出 682 KB / 25.1 万面 / 60 FPS 的手绘萌系版本，三层叠龟晒背与聚宝莲台古铜钱讨喜可爱，双模型同屏质感反差极具看点。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | xhigh · 1-Pass · 2.63M Tris | 597 KB | [`astra/`](./astra/) (15 files) | [Play EN](https://lab.finiyang.com/en/#tianran-temple-turtle) · [中文](https://lab.finiyang.com/#tianran-temple-turtle) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 251K Tris | 682 KB | [`neon/`](./neon/) (16 files) | [Play EN](https://lab.finiyang.com/en/#tianran-temple-turtle:neon) · [中文](https://lab.finiyang.com/#tianran-temple-turtle:neon) |

## Original Prompt

```text
# TIANRAN TEMPLE // 湖北浠水 · 天然寺与许愿池钓灵龟

Build a cinema-grade, standalone interactive 3D full-mountain Eastern Zen temple & whimsical interactive wishing-pond showcase of **Tianran Zen Temple & Wishing Pond Turtle Fishing (`湖北黄冈浠水 · 三祖天然禅寺、青狮山古银杏与许愿池钓灵龟`)**, in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

**STRICT CREATIVE DIRECTIVE (Zero Tabletop Plinth & Alive From Frame 0)**:
- **NO circular/square tabletop diorama plinth, NO wooden base, NO floating cut-off slab, NO explosions, NO combat, NO CAD Explode / Disassembly mode, NO cluttered floating 3D callout cards** — this must feel like an authentic, breathing **Southern Dabie Mountains Zen temple courtyard (`湖北浠水青狮山 · 三祖天然禅寺`)**, where terraced mossy bluestone slopes, ancient golden ginkgo canopies, and pine-clad ridges recede naturally into misty layered mountain silhouettes and a distant sunlit Yangtze River horizon (`望江石 / 兰江照`).
- **ALIVE FROM FRAME 0**: Even before the user clicks, the courtyard must be visibly alive with paddling & surfacing turtles, darting koi, bobbing lotus leaves, splashing bamboo spring water, rising bronze-cauldron incense smoke, drifting golden ginkgo leaves, and a red-white fishing bobber visibly floating on the emerald wishing pond with curious turtles nibbling around it!
- Reuse the Vite + Three.js + TypeScript + `vite-plugin-singlefile` setup already scaffolded in the current directory (do NOT run `npm install`). Build all 3D mountain terrain, temple architecture, emerald wishing pond, articulated pond turtles & koi, flexible bamboo fishing rod & dynamic fishing line, procedural Canvas2D PBR textures (`Color`, `Normal`, `Roughness`, `Emissive`), custom GLSL water/caustics/ripple/incense/mist shaders, minimalist HUD, and procedural WebAudio from scratch, and self-verify in real macOS headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` with `--use-gl=angle --use-angle=metal`, `1440×810`) before finishing.

## 1. Mount Qingshi Tianran Zen Temple Courtyard & Emerald Wishing Pond
- **Expansive Layered Mount Qingshi Setting (`青狮山麓 · 禅林远眺`)**:
  - Natural stepped bluestone temple terraces carved into pine-and-ginkgo slopes of southern Dabie foothills, surrounded by distant layered Song-ink mountain ridges and drifting mountain clouds — zero exposed cut-off diorama edges.
  - A majestic overhanging **ancient golden ginkgo tree (`千年古银杏`)** beside the courtyard gently shedding warm drifting golden leaves across the temple eaves and pond water, paired with gnarled cliff pines, mossy stone boulders, and carved stone garden lanterns (`石灯笼`).
- **Classical Sui-Tang-to-Ming Chan Zen Temple Ensemble (`三祖天然禅寺古建群`)**:
  - Strictly grounded on stepped stone foundations with zero clipping:
    - **Grand Patriarch Hall (`三祖殿`, Upper Courtyard Hero)**: Sweeping double-eaved upturned curved hip-and-gable roof (`重檐歇山顶`) in weathered charcoal-celadon glazed tiles (`青瓦飞檐`), carved upturned corner eaves & `Chiwen` roof finials, layered `DouGong` bracket silhouettes (`斗拱`), weathered warm ochre-yellow temple walls (`古刹黄墙`), vermilion lacquered columns (`朱漆楹柱`), warm candlelit timber lattice doors, crisp gilded horizontal calligraphy plaques reading **`天然禅寺`** (front gate/eave) and **`三祖殿`** (main hall), glowing warm amber hanging paper lanterns, and a sculpted **bronze tripod incense cauldron (`青铜宝鼎香炉`)** on the central terrace releasing curling translucent incense wisps!
    - **Flanking Bell & Drum Pavilions (`钟楼 / 鼓楼`)** and timber side corridors framing the peaceful courtyard, plus carved stone steps leading down to the wishing pond.
- **Star Centerpiece — The Crystal-Clear Emerald Wishing Pond (`天然寺放生许愿池`)**:
  - Occupying the prime foreground-center courtyard: enclosed by carved white-stone balustrades (`汉白玉云纹池栏`), spanned by an elegant **arched carved stone bridge (`放生石桥`)**, and fed by a picturesque **bamboo spring water spout (`洗手池竹筒引泉`)** pouring sparkling animated water into the pool with continuous surface ripples!
  - **Custom GLSL Emerald Pond Water**: Transparent jade-emerald water showing animated surface ripples, sunlit underwater **Voronoi caustic light webs** shimmering across the mossy stone pool bottom, floating green lotus pads & blooming pink-white lotus flowers, a submerged carved **stone lotus coin-basin (`聚宝莲台`)**, and **hundreds of glinting sunken copper & gold wishing coins (`许愿铜钱与金币`)**!
  - **Living Pond Creatures**:
    - **14–18 articulated swimming Koi (`锦鲤`)** in crimson-white, gold, and calico patterns weaving gracefully among the lotus stems;
    - **10–12 sculpted adorable yet anatomically rich Living Pond Turtles (`许愿池灵龟`)** — NOT primitive spheres/boxes! Each turtle features a sculpted multi-plate domed hexagonal carapace (`六边形花纹龟甲`) with procedural PBR scale/plate texture & subtle wet specular sheen, tapered scaly neck and expressive head with bright eyes, **4 articulated paddling webbed limbs**, and a tiny pointed tail — swimming smoothly beneath and along the water surface, poking heads up to breathe, and **playfully stacking to sunbathe on mossy pond boulders (`石上叠龟晒背`)**!

## 2. Hero Interactive Showstopper — 「许愿池钓乌龟」 (`Space` / Click Pond / `甩竿钓龟` Button)
Fulfilling real visitor wish `#21` literally: **「钓出许愿池里面的乌龟」** with genuine comedy, high visual craft, and joyful replayability!
- **Sculpted Flexing Bamboo Fishing Rod (`竹制钓竿`)**:
  - Poised cleanly at the waterside stone railing right beside the arched bridge: multi-segment tapered golden-green bamboo shaft with dark bamboo nodes (`竹节`) and brass ferrules, a dynamically updated continuous **curved silk fishing line**, a crisp **red-white traditional bobber float (`红白浮漂`)**, and a tiny brass hook.
  - **Strict Continuity & Zero Clipping**: The fishing line MUST remain continuously connected from the exact world-space flexing bamboo rod tip through the bobber to the hook / hooked turtle mouth throughout the entire animation (`0.0 → 1.0`), never detaching or clipping into the bridge or stone balustrade!
- **Deterministic & Interactive 6.5-Second Cast → Bite → Hoist → Release Cycle**:
  - Triggered by pressing **`Space`**, clicking the prominent HUD button **`甩竿钓龟`**, OR **clicking directly on the wishing pond water** (raycast click-to-cast works intuitively for visitors!).
  - **`0.00–0.16` (Cast 甩竿入水)**: The bamboo rod whips smoothly overhead and casts the line cleanly out over the emerald pond; the bobber splashes down with expanding **GLSL concentric ripple rings** and sparkling water spray droplets!
  - **`0.16–0.38` (Nibble & Bite 灵龟咬钩)**: The selected collectible turtle swims eagerly toward the bobber, stretches its neck to chomp the bait, and tugs downward — the **red-white bobber plunges underwater**, the **bamboo rod bends into a dramatic elastic curve**, and splashing white bubbles burst around the taut line!
  - **`0.38–0.78` (Reel Up & Mid-Air Spotlight Climax 提竿起龟)**: The rod arcs smoothly back and **hoists the wriggling, all-four-flippers-kicking sculpted turtle right out of the pond up into a clear mid-air hero spotlight** with sparkling water droplets flying off its wet carapace! Cycles through **5 distinct collectible comedic-auspicious turtles** (every cast hooks the next species, or selectable deterministically via QA hooks):
    1. **`金甲功德龟`** (*Golden Merit Turtle*): Burnished gold-rimmed domed carapace carrying a gleaming square-hole ancient copper coin (`古铜钱`) on its back — blessing: `功德 +1 · 诸事顺遂`
    2. **`摸鱼晒背龟`** (*Zen Slacker Turtle*): Mossy emerald-jade carapace wearing a charming miniature curled **lotus-leaf hat (`荷叶斗笠`)** atop its head — blessing: `带薪发呆 · 稳如老龟`
    3. **`锦鲤附体龟`** (*Koi-Blessed Turtle*): Vermilion-and-gold brocade patterned carapace trailing shimmering golden water sparkles — blessing: `锦鲤附体 · 好运翻倍`
    4. **`百岁玄武老龟`** (*Ancient Xuanwu Elder*): Larger noble dark-jade sculpted elder turtle with subtle luminous golden shell runes and mossy chin wisps — blessing: `镇池之宝 · 大吉大利`
    5. **`叠罗汉发财龟`** (*Double-Stack Fortune Turtles*): An adorable baby turtle riding piggyback on mama turtle's gold-rimmed shell surrounded by glittering coin sparkles — blessing: `双喜临门 · 财源滚滚`
  - **`0.78–1.00` (Gentle Release 功德放生)**: During the mid-air reveal (`0.45–0.80`), display a tasteful, crisp Zen vermilion-seal catch banner at top-center (`第 N 只 · <龟名> · <签语>` — compact, translucent, never blocking the turtle!). Then the turtle flips merrily off the hook and splashes gracefully back into the emerald pond (`功德放生`) with expanding water rings, incrementing the subtle caught counter (`已钓获 N 只`).

## 3. Three Poetic Zen Atmospheres (`Key M`) & Minimalist UI (Strictly ZERO Neon-Green UI)
- Palette for HUD: obsidian ink `#0b0c10`, warm xuan-paper ivory `#f5efe2`, temple ochre-gold `#dda848`, vermilion seal `#d4462c`, celadon pond jade `#46a896`, with a red seal stamp **`鄂`** next to `天然寺 · 许愿池钓龟`.
- Keep the HUD ultra-clean and unobtrusive: title + seal top-left, 3 mood pills & audio button top-right, compact bottom bar with `1–4` camera pills, prominent vermilion-gold **`甩竿钓龟 Space`** CTA + tiny **`已钓 N 只`** badge, and `H` hide UI.
- `ACESFilmicToneMapping` + `EffectComposer` + restrained `UnrealBloomPass` (`threshold >= 0.88`, zero whiteout) + subtle atmospheric mountain-mist & ink-vignette `ShaderPass`.
- **3 Atmospheres**:
  1. `青狮晓雾禅院` (**Default Hero**: golden morning sunlight slanting through soft mountain mist across ochre temple walls, blazing golden ginkgo canopy, shimmering emerald wishing pond with vivid caustics, sunbathing stacked turtles, and crisp red-white bobber!)
  2. `暮鼓秋晖晚照` (Rich amber-vermilion dusk light illuminating the upturned eaves and arched stone bridge, glowing warm paper lanterns lighting up around the pond railings and halls, molten-gold water reflections!)
  3. `月下禅池灯影` (Serene deep indigo moonlit mountain sanctuary, glowing warm amber temple lanterns, softly luminescent sunken golden wishing coins glinting beneath dark-jade ripples, silver moonlight sparkling on droplets flying off the hoisted turtle!)
- **4 Pure Camera Views (`Keys 1–4`)**:
  - `1 禅院许愿池全景` (`Hero`: inviting elevated front-three-quarter courtyard view framing the emerald wishing pond, arched stone bridge, bamboo fishing rod & bobber in the foreground, active & basking turtles, smoking bronze cauldron, golden ginkgo tree, and `天然禅寺 / 三祖殿` backed by misty Qingshi Mountain!)
  - `2 池畔钓竿特写` (`Angler`: intimate low waterside perspective right beside the stone rail & flexing bamboo rod, framed cleanly so the bobber splash AND the mid-air wriggling hoisted turtle sit dead-center against the warm sunlit temple backdrop!)
  - `3 龟背莲池微距` (`PondMacro`: crystal-clear low close-up skimming over the emerald pond & mossy basking stones, showcasing the sculpted turtle heads, hexagonal shells, stacked sunbathing turtles, darting koi, lotus flowers, sunken coins, and dancing caustics!)
  - `4 青狮山寺俯瞰` (`Zenith`: sweeping aerial panorama showcasing the entire `三祖天然禅寺` mountain-terrace complex, central wishing pond, golden ginkgo canopy, misty Dabie foothills, and distant Yangtze valley!)

## 4. Zen & Whimsical Soundscape & Chrome Metal QA Hooks
- Procedural WebAudio (`src/audio.ts`): sparkling continuous bamboo spring trickle (`引泉水声`), serene distant bronze temple bell (`古刹钟声`), soft wooden fish (`木鱼`) & pentatonic guqin phrases, PLUS crisp interactive fishing Foley synced to cast phases (bamboo whip whoosh, bobber plop, reeling clicks, bubbly splash, celebratory chime on turtle hoist, playful plunk on release; `RMS ~0.11–0.15`, `Peak <= 0.82`).
- Chrome Metal safety: NO `transmission > 0` with MSAA `EffectComposer`, `THREE.PCFShadowMap`, safe GLSL math (`pow(max(x, 0.0), y)`, `normalize(v + 1e-6)`).
- Expose deterministic QA hooks on `window`:
  - `window.__setDioramaState({ view?: 1|2|3|4, mood?: 0|1|2, castActive?: boolean, castProgress?: number, turtleIndex?: 0|1|2|3|4, paused?: boolean, time?: number })`
  - `window.__triggerCast(turtleIndex?: number)`
  - `window.__advanceSimulation(dt)`
  - `window.__setCameraPose({ position: [x,y,z], target: [x,y,z] })`
  - `window.__getDioramaMetrics()` returning `{ fps, triangles, drawCalls, view, mood, castActive, castProgress, caughtCount, turtleCount, koiCount }`
- Build (`npm run build:wall`), verify across ALL 4 views + ALL 3 moods + fishing catch climax (`castActive: true, castProgress: 0.58` in BOTH View 1 and View 2!) in real macOS headless Chrome Metal (`1440×810`), visually inspect your captured screenshots via `read_file` to guarantee authentic turtle anatomy, unbroken rod-to-turtle fishing line, zero clipping, zero whiteout, zero HUD overlap, and save `qa/hero.jpg`, `qa/angler-catch.jpg`, `qa/pond-macro.jpg`, `qa/overview.jpg`, and `qa/report.json` (`0` errors, `0` warnings, `0` external requests).

```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
