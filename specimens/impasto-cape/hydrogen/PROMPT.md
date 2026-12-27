# 世界空间厚涂油画岛 (GEMINI 4 HYDROGEN)

```text
Build a walkable third-person stylized 3D world in the current Vite + React + TypeScript + Three.js + WebGL2 + custom GLSL shaders project (`src/`, zero external assets) titled "IMPASTO CAPE // Walkable Oil-Painting World". Ensure `npm run build` and `npm run build:wall` both succeed with zero TypeScript or runtime errors.

CRITICAL TECHNICAL RULE — NO LAZY FULLSCREEN POST-FILTERING:
Do NOT fake the painting look by slapping a screen-space Kuwahara/posterize filter onto flat meshes (which causes ugly screen-space swimming when the camera rotates). Instead, paint the actual 3D world in WORLD SPACE using 100,000+ GPU-instanced impasto brushstroke cards + surface-anchored triplanar impasto normal/pigment shaders!

Scene & Gameplay Spec (ZERO external .glb/.obj/image/audio URLs — 100% procedural geometry, GLSL shaders, and optional WebAudio):
1. World-Space Brushstroke Architecture:
   - Every landform and prop—coastal cliffside, swaying golden wheat field, gnarled cypress trees, stone windmill, cliff-edge lighthouse, churning turquoise surf, and Van-Gogh-like swirling night/sunset sky dome—is composed of layered directional 3D brushstroke instances aligned to local surface tangents and flow fields.
   - Custom GLSL brushstroke shader: procedural bristle grooves, thick paint-edge normal ridges that catch specular grazing light like real wet oil paint on linen, and subtle complementary-color Hue jitter per stroke!
2. Playable Third-Person Explorer + Interactive Painter's Palette:
   - Smooth third-person character wearing a wind-billowing cape + glowing hand lantern (WASD move, Shift sprint, Space jump across cliff stepping stones, mouse drag orbit & scroll zoom). As you run through wheat and snow/petals, strokes part physically around your legs!
   - Sweeping volumetric lighthouse beam that illuminates wet oil ridges across the stormy waves and cliffside in real time.
3. Live Palette, Brush Controls & Synchronized Keyboard Shortcuts (MUST bind both clickable HUD controls AND window keyboard shortcuts):
   - Switch between 4 Master Palettes on the fly via HUD buttons AND keys `1`, `2`, `3`, `4`:
     * `Key 1`: "Starry Cobalt Nocturne"
     * `Key 2`: "Monet Sunrise Cliff"
     * `Key 3`: "Crimson Tempest"
     * `Key 4`: "Alpine Snow Impasto"
   - Include a "Brush Thickness / Stroke Density" slider AND a "Raw Wireframe vs Painted" split-curtain wipe (toggleable via HUD button/slider AND `Key V` on `window`, cleanly splitting the viewport left=Raw 3D Wireframe Strokes / right=Painted Impasto Oil) to prove every brushstroke exists in 3D space!
```
