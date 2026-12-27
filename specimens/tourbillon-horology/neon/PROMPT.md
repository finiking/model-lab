# 三轴陀飞轮腕表解剖台 (GEMINI 4 NEON)

```text
Build a zero-external-asset 3D interactive horology showcase in the current Vite + React + TypeScript + Three.js project (`src/`) titled "CHRONO ASTRA // Tri-Axial Tourbillon Horology Studio". Ensure `npm run build` and `npm run build:wall` both succeed with zero TypeScript or runtime errors.

Core Visual, Mechanical & Interactive Requirements (ZERO external .glb/.obj/image/audio URLs — 100% procedural geometry, procedural canvas/shader materials, and WebAudio):
1. Museum-Grade Skeleton Watch & Multi-Axis Tourbillon Architecture:
   - Construct an intricate luxury skeleton wristwatch head & movement with at least 45 distinct procedural parts: curved anti-reflective sapphire crystal dome, brushed rose-gold / titanium bezel with tachymeter/minute engravings, Côtes de Genève striped mainplate & bridges, coiled mainspring barrel, interlocking brass going-train gear wheels with involute-style teeth, ruby jewel bearings with subsurface-like crimson glint, blued-steel screws, aventurine starry moonphase subdial, skeletonized hour/minute hands, and a centerpiece rotating multi-axis Tourbillon cage ticking with a 4 Hz (28,800 vph) escapement impulse + procedural WebAudio mechanical tick-tock.
2. Mathematically Coherent Gear & Escapement Kinematics:
   - Gear wheels must mesh with proper opposite rotation signs and tooth-ratio speeds; the tourbillon outer/inner carriages rotate continuously while the balance wheel hairspring oscillates at 4 Hz and pallets impulse the escape wheel.
   - Include a time-scale toggle (`1x Real-Time` vs `0.15x Macro Slow-Mo`) to inspect the escapement impulse without clipping.
3. Synchronized Interactive Modes & Keyboard Shortcuts (MUST bind both clickable HUD controls AND keyboard keys `1`, `2`, `3`, `Space` on `window`):
   - `Key 1` (Assembled Skeleton Dial View): Hero 3/4 watchmaker angle, crystal refraction, live ticking tourbillon & rotating crown wind interaction.
   - `Key 2` or `Space` (100% Axial CAD Exploded Movement): Smoothly separate all 45+ movement layers along watchmaking assembly axes (sapphire crystal, bezel, hands, moonphase disc, bridges, gear train, mainspring barrel, tourbillon cage, caseback) AND project crisp non-overlapping SVG/HTML leader-line callouts anchored to 3D parts (e.g. "TRI-AXIAL TOURBILLON // 60s-20s", "ESCAPE WHEEL // 28,800 VPH", "MAINSPRING BARREL // 72H RESERVE", "RUBY JEWEL BEARING").
   - `Key 3` (Nocturnal Super-LumiNova Mode): Dim studio lights into deep obsidian night so turquoise/emerald Super-LumiNova indices, skeleton hands, moonphase stars, and tourbillon markers glow with subtle bloom, while still working seamlessly whether assembled or exploded.
   - Support full mouse drag orbit + scroll zoom around the movement at any time.
```
