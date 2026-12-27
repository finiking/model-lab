# CHONGQING 8D RAIN BOX // 重庆 8D 山城雨夜微缩沙盘

Build a museum-grade, standalone interactive 3D architectural cutaway diorama (**1:150 scale**) of **Chongqing's iconic 8D cyberpunk mountain city** inside a dark-walnut and brushed-brass exhibition plinth (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with 0 external requests).

## 1. Three-Tier Vertical 8D Cutaway Architecture
- **TIER +1 (`+14m` to `+18m` · 李子坝单轨穿楼 & 长江索道)**:
  - **Liziba Monorail Through Building**: Authentic multi-story Chongqing residential tower (warm mosaic/concrete tile facade, dark-green security window cages, AC outdoor units, warm lit apartment windows, rooftop water tanks & `重庆 · 山城` neon roof sign) with a clean structural tunnel punched through its middle floors, carrying an elevated concrete straddle-beam viaduct straight through the building.
  - **Chongqing CRT Line 2 Monorail**: 4-car articulated straddle-beam monorail train (dark-green/silver/white livery, rounded cab, glowing warm headlights/red taillights, recessed illuminated passenger cabins with visible interior seats & handstraps, rubber-tire bogie skirts hugging the concrete beam) gliding continuously through the apartment tunnel and across the viaduct.
  - **Yangtze River Cableway (`长江索道`)**: Iconic red-and-cream aerial tramway gondola gliding slowly across taut overhead steel cables above the mountain rooftops with warm interior lighting.
- **TIER 0 (`0m` to `+7m` · 洪崖洞/十八梯雨夜梯坎老街 & 吊脚楼)**:
  - **Mountain-City Terracing & Diaojiaolou (`巴渝吊脚楼` + `青石板梯坎`)**: Multi-level stone retaining wall (`堡坎`), rain-slick bluestone stepped alleyways, wooden-beam stilted pavilion architecture with **3D instanced ribbed dark-grey Chinese small roof tiles (`小青瓦`)**, upturned eaves (`飞檐翘角`), gutters, and warm amber under-eave lighting.
  - **Living Recessed 3D Shop Interiors** (no flat glowing boxes):
    - **「重庆老火锅」**: Carved wooden lattice windows (`木雕花窗`) opening into a real 3D warm interior (round tables, glowing red nine-grid hotpot bowls, wooden stools, warm pendant lamps, rising subtle steam wisps), crimson silk lanterns (`大红灯笼`) with gold tassels, and crisp Chinese neon signboards (`重庆老火锅` / `毛肚鸭肠`).
    - **「山城小面 / 冰粉」**: Warm recessed alley noodle shop counter, hanging menu plaques (`豌杂面 · 抄手 · 冰粉`), red stools, striped awning, warm lantern.
    - **「山城茶馆 / 烟火杂货铺」**: Vintage storefront with illuminated interior shelves and retro blue Chongqing street nameplate (`十八梯 · 8D山城`).
  - **Iconic Street Life & Foliage**:
    - **Yellow Chongqing Taxis (`重庆黄色出租车`)**: Bright yellow sedans with glowing `出租 / TAXI` roof signs, blue Chinese license plates (`渝A·8D023`), visible interior silhouettes, soft volumetric headlight cones & red taillight reflections on wet road.
    - **Weeping Chongqing Banyan Trees (`山城黄桷树`)**: Sculpted dark-bark trunks and aerial roots clinging to the stone retaining wall, topped with **2,000+ GPU-instanced delicate alpha-cutout multi-leaf foliage clusters** (zero low-poly spheres/icosahedrons!) plus scattered wet fallen leaves on the bluestone steps.
    - **Micro-Props**: Cross-alley strings of glowing red lanterns, wrought-iron streetlamps with soft volumetric halos, utility poles with overhead cables & transformers, parked delivery e-scooters (`电瓶车`) with delivery boxes, and proportioned miniature pedestrians in coats holding translucent/colored umbrellas.
    - **GLSL Wet Bluestone & Asphalt**: Micro-grain normal perturbation, shimmering crimson/amber neon puddle reflections, concentric raindrop ripples.
- **TIER -1 (`-10m` · 穿山地铁站台 & 防空洞地下火锅剖面)**:
  - Framed by a museum low-glare Fresnel acrylic cutaway panel (zero `transmission > 0` MSAA bugs).
  - **Deep Mountain Subway Station (`穿山地铁 · 洪崖雨巷站`)**: Curved concrete vault tunnel, glazed ceramic tile walls with Chongqing Rail red/amber accent band, crisp illuminated Chinese signboards (`洪崖雨巷站 · HONGYA`), recessed louvered ceiling light coves (well-calibrated, zero whiteout), yellow bumpy tactile paving (`盲道`), benches, waiting passengers, and a red-and-silver Chongqing Metro train with recessed lit cabins gliding smoothly in and out.
  - **Air-Raid Shelter Underground Hotpot Cave (`防空洞地下老火锅`)**: Vaulted stone/brick subterranean tunnel archways glowing warmly with string lights, red lanterns at the portal, round hotpot tables inside, and visible sandstone cliff bedrock strata & drainage conduits along the side cross-section.

## 2. Interactive Controls, Three Climates & Explode CAD View
- **Top-left minimal museum header**: `CHONGQING 8D RAIN BOX · 1:150 ARCHITECTURAL DIORAMA` / `重庆 8D 山城雨夜沙盘` + live 3-tier telemetry (`+16m 单轨穿楼`, `0m 梯坎老街`, `-10m 穿山地铁`).
- **Top-right pills**: 3 Climates (`Key 3` / clickable):
  1. `巴山夜雨` (Rainy Neon Night — default)
  2. `江城晴午` (Warm Hazy Mountain Sunlight)
  3. `山城初雪` (Cozy Lantern Snow Night — soft matte snow on upturned tiles & ledges, strictly zero bloom whiteout)
  Plus `[M] 山城原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 微缩全景沙盘` (3/4 museum hero showing all 3 vertical tiers)
  - `2 梯坎街景追踪` (close-up framing Diaojiaolou hotpot alley, lanterns, yellow taxis, banyan foliage & monorail piercing the building overhead)
  - `4 三层剖面拆解` (smooth vertical 3-tier explode with illuminated technical guide axes and **8 non-overlapping Chinese CAD callout cards**, 4 left + 4 right, 0 out-of-bounds)
  - `Space 魔幻三层交汇` (triggers synchronized peak convergence of Monorail + Cableway + Yellow Taxis + Subterranean Metro)

## 3. Warm Organic Soundscape (WebAudio + Offline Cinema Render)
- Cozy filtered rain-on-tiles ambient bed + gentle warm Chinese pentatonic guqin/felt-piano hybrid melody + soft distant monorail hum + warm bronze cableway bell + gentle subway arrival marimba triad. Warm, organic, balanced (`RMS ~0.12–0.15`, `Peak <= 0.85`), strictly zero harsh hiss or creepy synthetic sweeps.

## 4. Technical & Visual Discipline
- Chrome Metal ANGLE WebGL safe: `transmission: 0` Fresnel glass (`depthWrite: false`), GLSL `pow(max(x, 1e-5), y)` NaN guards, selective bloom threshold `>= 0.90`, zero blown-out whiteout highlights across all 3 weather modes.
- Zero `pageerror`, zero `console.error`, zero `console.warn`, zero external network requests.
- Expose `window.__setDioramaState`, `window.__advanceSimulation`, `window.__setCameraPose`, and `window.__getDioramaMetrics` for deterministic 60fps cinema recording and automated QA.
