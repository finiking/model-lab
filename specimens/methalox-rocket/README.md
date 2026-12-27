# Methalox FFSC Rocket Engine · 1:8 Aerospace Cutaway

> **液氧甲烷火箭发动机 · 全流量分级燃烧与马赫环** · `2026-12-12` · Same-prompt comparison (同题横评)

![Methalox FFSC Rocket Engine · 1:8 Aerospace Cutaway](../../previews/methalox-rocket.jpg)

- **Live Interactive Demo**: [Play in English](https://lab.finiyang.com/en/#methalox-rocket:split) · [中文实测台](https://lab.finiyang.com/#methalox-rocket:split) (Side-by-side A/B comparison)
- **Original X Post**: https://x.com/FiniYang/status/2131436404668612838

## Overview

- **EN**: The same zero-asset Full-Flow Staged-Combustion Methalox Rocket Engine cutaway brief evaluated across GPT-6.3 Astra (max), Gemini 4 Neon (XHigh), and GPT-6.2 Astra (xhigh). GPT-6.3 Astra packs 381K triangles and 92 procedural assemblies into a 590 KB single file locked at 60 FPS across all 5 views: a brushed-titanium static-fire test stand, dual spinning turbopump impellers, coaxial swirl injector plate, glowing copper combustion liner, regenerative cooling micro-channels, 6 blue-violet Mach shock diamonds, live context-switching SVG engineering field notes, and zero-overlap 8/8 exploded CAD callouts—a major leap over 6.2 (249K tris, 64 assemblies). Gemini 4 Neon (20m 33s, 669 KB, 126K tris, 411 draw calls) completes all test-stand modes and exploded callouts with far coarser silhouette and shader fidelity.
- **ZH**: 同一份《液氧甲烷火箭发动机 · 全流量分级燃烧》零外部资产规格书，同台横评 GPT-6.3 Astra (max)、Gemini 4 Neon (XHigh) 与 GPT-6.2 Astra (xhigh) 三个离线单文件版本。GPT-6.3 Astra 在 590 KB 离线单文件里塞进 38.1 万三角面、92 个独立装配组件与 6 阶蓝紫马赫环激波节点（全 5 视图稳锁 60 FPS），把《推进工程馆 PA-012》做成工业摄影级图鉴——右侧实时随视角切换 SVG 技术手记（马赫环激波图、叶轮剖面、铜内衬温梯），8/8 中英拆解标注零重叠；较 6.2 版（24.9 万面、64 组件）结构复杂度与试车架质感显著升级；Gemini 4 Neon 用 20m 33s（669 KB、12.6 万面、411 DC）跑通全流量试车与 8 卡拆解，双开对比一目了然。

## Model Builds

| Model | Mode / Timing | Bundle | Source | Live |
| :--- | :--- | :--- | :--- | :--- |
| **GPT-6.3 Astra** | max · 1-Pass · 381K Tris | 590 KB | [`astra/`](./astra/) (15 files) | [Play EN](https://lab.finiyang.com/en/#methalox-rocket) · [中文](https://lab.finiyang.com/#methalox-rocket) |
| **Gemini 4 Neon** | XHigh · 1-Pass · 20m 33s | 669 KB | [`neon/`](./neon/) (12 files) | [Play EN](https://lab.finiyang.com/en/#methalox-rocket:neon) · [中文](https://lab.finiyang.com/#methalox-rocket:neon) |
| **GPT-6.2 Astra** | xhigh · 1-Pass · 249K Tris | 565 KB | [`astra62/`](./astra62/) (11 files) | [Play EN](https://lab.finiyang.com/en/#methalox-rocket:astra62) · [中文](https://lab.finiyang.com/#methalox-rocket:astra62) |

## Original Prompt

```text
# METHALOX FULL-FLOW ROCKET ENGINE // 液氧甲烷火箭发动机 · 全流量分级燃烧与马赫环

Build a museum-grade, standalone interactive 3D aerospace propulsion engineering cutaway showcase (**1:8 test-stand scale**) of a **Full-Flow Staged-Combustion Liquid Oxygen / Liquid Methane (Methalox) Rocket Engine (`全流量分级燃烧液氧甲烷火箭发动机`)** mounted on a heavy brushed-titanium static-fire test stand, featuring a **crystal-clear 90° mechanical cutaway exposing the Oxygen-Rich & Fuel-Rich Preburners (`富氧/富燃预燃室`), spinning high-speed Dual Turbopumps (`液氧/液甲烷涡轮泵`), copper-alloy Main Combustion Chamber (`主燃烧室`), micro-channel Regenerative-Cooling Bell Nozzle (`再生冷却喷管`), animated color-coded cryogenic propellant flow (`液氧冰蓝 / 甲烷翠青 / 高温燃气炽橙`), and a breathtaking custom GLSL Blue-Violet Methalox Exhaust Plume with crisp Shock-Diamond Mach Rings (`蓝紫液氧甲烷马赫环尾焰`)** (`Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**).

Work exclusively inside the current working directory. Initialize a clean Vite + TypeScript + Three.js + `vite-plugin-singlefile` project (`npm run build` and `npm run build:wall` producing `dist-wall/index.html`), build all geometry, GLSL shock-diamond plume & heat-glow shaders, Canvas2D brushed-Inconel/copper/gauge textures, lighting, animation, HUD, and WebAudio procedurally from scratch (zero external URLs/CDNs/fonts), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) across all modes before finishing.

---

## 1. Authentic Aerospace Propulsion Cutaway & Mach-Diamond Physics (60+ Distinct Procedural Assemblies)
### TOP ASSEMBLY (`顶部承力推力架、富氧/富燃双预燃室与高速涡轮泵`)
- **Gimbal Mount & Thrust Structure (`万向节推力架与液压作动筒`)**:
  - Sculpted machined titanium gimbal ring, twin hydraulic thrust-vector-control (`TVC`) actuator pistons (actively flexing the engine gimbal angle!), braided stainless-steel flex hoses, flange bolts, and sensor harnesses mounted to an industrial brushed-steel museum test-frame plinth.
- **Dual Full-Flow Turbopumps & Preburners (`富氧/富燃双涡轮泵与预燃室剖面`)**:
  - Left side (`LOX` Oxygen-Rich Path, icy cryogenic frost & sapphire-cyan indicators): precision cutaway pump volute revealing **spinning multi-blade centrifugal impeller & turbine blades (`高速离心叶轮`)** feeding gaseous oxygen-rich exhaust down through a thick insulated hot-gas transfer manifold!
  - Right side (`CH4` Fuel-Rich Path, emerald-teal cryogenic indicators): mirrored cutaway methane turbopump & fuel-rich preburner spinning at high RPM with glowing animated flow particles tracing the real full-flow closed cycle!

### CORE & REGENERATIVE NOZZLE (`主燃烧室、微通道再生冷却喷管与绝热管路`)
- **Main Injector Plate & Copper Combustion Chamber (`喷注盘与铜合金主燃烧室剖面`)**:
  - Clean 90° precision section slice revealing hundreds of coaxial swirl injector orifices (`同轴旋流喷注器`), milled copper-alloy inner liner glowing hot amber-violet during static fire, and dense exterior wrap of braided Inconel feed pipes, cryogenic check valves, and pressure transducers.
- **Regenerative-Cooling Bell Nozzle (`微通道再生冷却钟形喷管`)**:
  - Smooth mathematically lofted parabolic Rao bell nozzle wrapped in crisp **3D circumferential stiffening bands (`加强箍`)** and **cutaway longitudinal micro-cooling channels (`再生冷却微槽道`)** showing sub-cooled liquid methane routing down to the nozzle skirt lip and back up into the fuel preburner — keeping the nozzle walls from melting!

### VOLUMETRIC MACH-DIAMOND EXHAUST PLUME (`蓝紫液氧甲烷马赫环尾焰`)
- **Custom Metal-Safe GLSL Shock-Diamond Shader (`马赫环激波尾焰`)**:
  - Layered additive Fresnel volumetric plume streaming cleanly out of the bell nozzle throat into the test-stand flame deflector trench below: luminous white-violet core surrounded by **5–6 razor-sharp standing Shock-Diamond Mach Rings (`清晰马赫环节点`)** oscillating dynamically with throttle & acoustic rumble, subtle heat-shimmer ember sparks, and soft cryogenic white LOX frost venting off the upper tank manifolds (strictly ZERO bloom whiteout!).

---

## 2. Interactive Controls, Three Test-Stand Modes & Axial Propulsion Explode
- **Top-left minimal engineering header**: `METHALOX FFSC ENGINE // 1:8 AEROSPACE CUTAWAY` / `液氧甲烷火箭发动机 · 全流量分级燃烧` + live telemetry (chamber pressure `300 bar`, thrust `230 tf`, turbopump `36,000 RPM`, throttle `%`).
- **Top-right pills (`Key 3` / clickable)**: 3 Iconic Propulsion States:
  1. `静态试车` (100% Full-Thrust Static Fire — **Default Hero Mood**! Deep obsidian aerospace test-bay darkness illuminated dramatically by the luminous blue-violet Mach-diamond exhaust plume, glowing hot copper combustion chamber, spinning turbopumps, and cryogenic frost vapor — strictly ZERO bloom whiteout!)
  2. `冷流预冷` (Cryogenic Chilldown / Pre-Ignition — clean cold studio-blue engineering bay spotlight, zero flame, swirling white icy-blue LOX/CH4 cryogenic frost condensation & animated color-coded propellant flow lines tracing the entire full-flow closed loop!)
  3. `极速热检` (Thermal & X-Ray Telemetry Mode — high-contrast industrial dark-amber thermal inspection view highlighting real-time temperature gradients across the preburners, copper chamber throat, regenerative cooling channels, and Mach shock nodes, **strictly ZERO bloom whiteout**!)
  Plus `[M] 试车原声` WebAudio toggle.
- **Bottom control dock**:
  - `1 发动机全景` (`Hero`: iconic 3/4 vertical aerospace showcase framing the gimbal mount + dual turbopumps + cutaway combustion chamber + regenerative bell nozzle + full standing blue-violet Mach-diamond exhaust plume cleanly above bottom dock)
  - `2 涡轮泵与燃烧室特写` (`Detail`: tight mechanical macro close-up peering straight into the spinning cutaway turbopump impellers, coaxial injector plate, glowing copper throat, and regenerative micro-channels!)
  - `4 全流量工程拆解` (`Explode`: precision axial & radial CAD separation expanding the Gimbal & TVC Actuators upward, separating the LOX & CH4 Turbopumps outward, lifting the Coaxial Injector Plate, sliding out the Copper Combustion Liner, and lowering the Regenerative Bell Nozzle along crisp cyan-amber engineering guide axes with **8 crisp Chinese aerospace CAD callout cards**, 4 left + 4 right, **0 card overlaps, 0 HUD overlaps, 0 out-of-bounds**)
  - `Space 满推力点火与摆动` (triggers dramatic static-fire ignition surge + TVC gimbal sweep: turbopumps spool to 36,000 RPM, blue-violet Mach-diamond plume ignites & extends with 6 pulsing shock rings, and the hydraulic TVC actuators smoothly gimbal the entire bell nozzle left-right!)

---

## 3. Clean Aerospace Soundscape (`src/audio.ts`)
- Interactive WebAudio soundscape unlocked on click / `[M]`: smooth warm deep sub-bass rocket static-fire rumble (cleanly low-pass shaped, NEVER harsh clipping static!) + crisp subtle high-speed turbopump whine harmonic + cryogenic valve hiss + refined cinematic low-brass/felt-piano pulse (`RMS ~0.12–0.15`, `Peak <= 0.85`, visceral yet studio-clean).

---

## 4. Chrome Metal Safety & Deterministic Automation Hooks (REQUIRED)
- NEVER use `MeshPhysicalMaterial` `transmission > 0` with MSAA `EffectComposer` (`HalfFloatType`). Guard all GLSL `pow(max(x, 1e-5), y)` and divisions against `NaN`/`Inf`. Selective bloom threshold `>= 0.90`, carefully calibrated Mach-plume brightness so every individual shock diamond reads with sharp blue-violet contrast instead of a blown-out white blob! Zero external network requests.
- Expose deterministic hooks on `window`:
  - `window.__setDioramaState(opts)`: accepts `{ view?: 'hero' | 'detail' | 'explode', weather?: 'staticfire' | 'chilldown' | 'thermal', exploded?: boolean, explodeProgress?: number, ignite?: boolean, time?: number, autoOrbit?: boolean }`
  - `window.__advanceSimulation(dt)`: advances all animations deterministically by `dt` seconds and renders a frame.
  - `window.__setCameraPose(pos: [number, number, number], target: [number, number, number])`
  - `window.__getDioramaMetrics()`: returns `{ fps, triangles, drawCalls, weather, view, exploded, explodeProgress, calloutCount, calloutOverlaps, calloutOutOfBounds }`.

Build, self-verify via headless Chrome Metal screenshots across all 3 modes + Turbopump/Chamber Close-Up + 100% Axial Explode CAD View, fix any visual/bloom/clipping/overlap issues, and ensure `dist-wall/index.html` is cleanly rebuilt and verified at the end.
```

## Local Run

Enter any model build subfolder (e.g. `cd astra`) and run:

```bash
npm install
npm run dev
```

---

*Archived from [Fini Yang's Model Lab](https://lab.finiyang.com/) by [@FiniYang](https://x.com/FiniYang). Free for non-commercial learning, reproduction, and benchmarking with attribution — see [RIGHTS.md](../../RIGHTS.md). Commercial licensing or custom interactive demos: [finiyang.com/work/](https://finiyang.com/en/work/).*
