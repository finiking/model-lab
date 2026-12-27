# BIOLUME ABYSS · 悬浮深海海洋生态立方体 (GPT-6.2 ASTRA)

```text
Build a zero-external-asset 3D interactive audiovisual sculpture in the current Vite + React + TypeScript + Three.js project (`src/`) titled "BIOLUME ABYSS // 悬浮深海海洋生态立方体" (Floating Deep-Sea Ocean Cube: Humpback Whale, Bioluminescent Jellyfish, Silver Sardine Baitball, Real-Time Caustics & Sonar). Ensure `npm run build` and `npm run build:wall` both succeed with zero TypeScript or runtime errors.

Core Visual, Physical & Interactive Requirements (ZERO external .glb/.obj/image/audio URLs — 100% procedural geometry, custom GLSL shaders, 3D Boids physics, and WebAudio):
1. Rimless Optical-Glass Floating Ocean Cube (Museum-Grade Optical Sculpture):
   - A suspended square-section rimless ultra-clear optical glass cube (`~10×8.5×10` world units) floating above a dark obsidian-and-brushed-slate museum pedestal in a seamless dark infinity gallery (`#04070d`, zero harsh floor horizon seams).
   - Dynamic Gerstner Wave Ocean Surface + Exact Glass-Wall Meniscus: Custom GLSL multi-wave water top surface with translucent turquoise-emerald absorption, sparkling Fresnel sky reflection, white wave crests, AND animated side-wall water volume curtains whose top border tracks the exact Gerstner wave height along all 4 glass walls.
   - Razor-Clear Optical Glass Edges: Ultra-thin architectural optical glass walls with subtle cyan-white chamfered edge refraction (`depthWrite: false`, ZERO milky/foggy haze blurring the interior, and avoid `MeshPhysicalMaterial` `transmission > 0` if using `EffectComposer` MSAA so Chrome Metal ANGLE renders cleanly).
   - Volumetric God Rays & Real-Time Floor Caustics: Soft diagonal underwater volumetric sunbeams descending from the wave surface, projecting animated real-time caustics onto the sandy ocean floor, volcanic rock terraces, coral clusters, and across the swimming whale's back.
2. Graceful Procedural Humpback Whale (Hero Living Creature):
   - Anatomically sculpted procedural Humpback Whale mesh built from smooth spline lofting (rounded rostrum with tubercles, tapered hydrofoil body, ventral throat grooves, graceful long scalloped pectoral flippers, swept falcate dorsal fin, and wide crescent tail flukes — ZERO blocky primitives).
   - Vertex-shader traveling-wave swimming kinematics along a sweeping 3D patrol path inside the ocean cube, leaving a delicate rising trail of micro-bubbles and glowing plankton.
   - Bioluminescent constellation markings on the whale that ignite into ethereal electric-blue/cyan glowing lines in Midnight Abyss mode or when swept by a Sonar Pulse.
3. Translucent Bioluminescent Jellyfish Colony (8–12 Living Jellyfish):
   - Custom GLSL subsurface-scattered translucent umbrella bells (Fresnel rim + radial canal ribs + warm inner gonads) pulsing organically with phase-offset bell contractions, plus trailing ribbon oral arms and flowing filament tentacles driven by underwater current waves.
4. 300+ Instanced Silver Sardine Baitball (Real-Time 3D Boids Flocking):
   - 320+ GPU-instanced streamlined silver-blue fish with vertex-shader tail-beat swimming, executing real-time 3D Boids flocking (separation, alignment, cohesion, cube-wall soft containment, AND dynamic whale avoidance so the baitball parts smoothly whenever the humpback whale glides through or a Sonar Pulse fires).
5. Deep-Sea Reef, Volcanic Hydrothermal Vent & Mini Glass-Sphere Research Submersible:
   - Sculpted layered basalt canyon terraces + sandy seabed with animated GLSL caustics, gently swaying glowing sea fans & branching coral clusters, and a deep-trench Hydrothermal Vent chimney emitting subtle molten-amber fissure glow + rising bubbles.
   - A finely detailed mini deep-sea acrylic-sphere research submersible (yellow-titanium frame, spinning rear thruster, warm cockpit glow, and twin volumetric searchlight cones sweeping across the canyon in Midnight Abyss mode).
6. Synchronized Cinema Modes, Interactive Sonar & Minimal Refined Chinese HUD (MUST bind both clickable HUD buttons AND keyboard shortcuts on `window`):
   - `Key 1`: 悬浮海缸全景 (Sunlit Gallery Ocean Cube — turquoise god rays, caustics, whale, jellyfish & baitball in crisp optical glass)
   - `Key 2`: 潜入水下伴游 (Inside-Tank Underwater Dive gliding right beside the swimming humpback whale and glowing jellyfish under dancing sun shafts)
   - `Key 3`: 午夜深渊荧光 (Midnight Abyss 2,000m — pitch-black abyssal night where electric-blue whale constellations, neon jellyfish, molten hydrothermal vents, and dual submersible volumetric searchlights steal the show)
   - `Key 4`: 四层深海剖面拆解 (4-Strata Axial Ecosystem Slice — smoothly floats the cube apart vertically into 4 ocean depth strata: `0m 表层波浪与丁达尔光` / `-120m 透光带座头鲸与鱼群` / `-600m 暮光带发光水母群` / `-2000m 深渊热液与科考潜艇`, with 8 balanced non-overlapping left/right oceanography CAD callouts while all creatures keep swimming)
   - `Space` (or clicking inside the cube): 释放 3D 声呐脉冲 (Sonar Resonance Pulse — expands a luminous cyan 3D spherical sonar wave through the entire cube, triggering cascading bioluminescent flare across the whale, jellyfish, and seabed, scattering/reforming the baitball, and sounding a resonant sonar ping + answering whale song).
   - `M`: Toggle procedural WebAudio deep-sea soundscape (ocean current bed, formant-swept humpback whale song, stereo sonar ping, subtle underwater chimes) + 3 lighting moods (`日光透光带` / `黄昏海面` / `午夜深渊`) + full 360° mouse drag orbit & scroll zoom.
   - Expose optional helper `window.__biolumeAbyss` (`setCameraPreset(1|2|3|4)`, `setLightingMode('sunlit'|'twilight'|'abyss')`, `triggerSonar()`, `setMuted(bool)`) for deterministic showcase playback.
```
