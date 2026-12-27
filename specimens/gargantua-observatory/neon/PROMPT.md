# GARGANTUA & COOPER STATION // 星际穿越 · 卡冈图雅黑洞引力透镜 × 库珀旋转圆柱生态站

Build a cinema-grade, standalone interactive 3D megascale sci-fi diorama uniting a **True Custom GLSL Gravitational-Lensing Black Hole (`卡冈图雅 Gargantua`)** with a **Half-Cutaway Rotating O'Neill Cylinder Ecological Space Station (`库珀旋转圆柱空间站`)** inspired by *Interstellar*, in `Three.js` + `TypeScript` + `Vite` + `vite-plugin-singlefile`, delivering a strictly offline single-file `dist-wall/index.html` with **0 external network requests** and **0 console errors/warnings**.

Build all 3D geometry, procedural Canvas2D PBR textures (`Color`, `Tangent-Space Normal`, `Roughness`, `Emissive` with max anisotropy), custom GLSL black-hole raymarching / Doppler accretion shaders, inverted-gravity interior valley, museum HUD, and WebAudio procedurally from scratch (zero external assets/CDNs), and self-verify in real macOS headless Chrome (`--use-gl=angle --use-angle=metal`, `1440×810`) before finishing.

## 1. Dual Megascale Marvels: Relativistic Black Hole + Inverted-Gravity O'Neill Cylinder
### A. Gargantua — Real-Time GLSL Gravitational-Lensing Black Hole (`卡冈图雅黑洞`)
- Render a monumental curved backdrop/sphere powered by a **real-time analytical/raymarched custom GLSL Gravitational-Lensing Shader**:
  - Pitch-black circular **Event Horizon shadow** surrounded by a razor-thin incandescent **Photon Ring (`光子环`)**.
  - **Double-Warped Relativistic Accretion Disk**: The far side of the swirling plasma disk visibly bends **both OVER the top and UNDER the bottom** of the black hole shadow via gravitational light deflection!
  - **Relativistic Doppler Beaming**: Approaching left edge blazes hotter cream-white/blue-gold while receding right edge shifts deeper molten amber-crimson, with animated multi-octave turbulent FBM plasma filaments spiraling inward!
  - Subtle background starfield lensing Einstein-ring distortion around the black hole silhouette.

### B. Cooper Station — Open-Cutaway Rotating O'Neill Cylinder (`库珀旋转圆柱生态空间站`)
- **Exterior Hard-Sci-Fi Megastructure Hull**:
  - Gigantic cylindrical titanium-composite shell (length ~26, radius ~6.8) with **one longitudinal 120° cutaway window strip** (and colossal sunlit mirror-panel shutters flanking the opening) so the viewer sees straight into the breathtaking inverted world inside!
  - External counter-rotating docking rings, axial zero-G transport hub, massive structural hoop ribs, gold-foil thermal baffles, and tiny orbiting **Ranger shuttles** gliding toward the central docking collar.
- **360° Inverted-Gravity Interior Pastoral Valley (`圆柱内壁翻转大地生态世界`)**:
  - Mapped cleanly around the curved inner cylinder wall (`strict zero clipping`!):
    - Rolling procedural miniature patchwork farmland, terraced hills, a **winding reflective sky-river** curving all the way up the walls and upside-down overhead!
    - Hundreds of GPU-instanced warm-lit white/timber farmhouses, barns, miniature water towers, elevated bridges, and cypress/pine clusters **strictly oriented radially inward toward the central cylinder axis**!
    - A delicate **translucent axial cloud ribbon & central linear solar-pipe light core** floating down the zero-G center axis, illuminating the curved landscape below and overhead!
  - The entire cylinder rotates smoothly while external docking hub stays stationary.

## 2. Lighting, Post-Processing & HUD (Strictly ZERO Neon-Green UI)
- Palette: cosmic obsidian `#06080d`, warm parchment ivory `#f4eee2`, Gargantua gold `#f2a83b`, relativistic ice-blue `#6bc6ff`, coral amber `#e0622d`.
- Harsh molten-gold gravitational key light from Gargantua raking across the titanium cylinder ribs + warm daylight interior illumination inside the inverted valley + procedural PMREM reflections.
- `ACESFilmicToneMapping` + `EffectComposer` + high-threshold `UnrealBloomPass` (`>= 0.88`, zero whiteout) + subtle anamorphic golden glare & grain `ShaderPass`.
- **3 Cosmic Moods (`Key 3`)**:
  1. `卡冈图雅金环` (**Default Hero**: iconic blazing molten-gold Gargantua dominating the cosmos behind the glowing sunlit cutaway O'Neill cylinder!)
  2. `蓝移引力弹弓` (High-energy relativistic blueshift — sapphire-white Doppler-boosted accretion disk, icy cobalt rim highlights on the station hull, high-speed starlight streak parallax!)
  3. `圆柱内壁星夜` (Cooper Station interior enters twilight/night mode — thousands of tiny golden farmhouse & road lights curving 360° upside-down along the inner cylinder wall against the glowing golden black hole outside!)
- **Controls**:
  - `1 黑洞与圆柱全景` (`Hero`: Gargantua's warped golden accretion disk framing the angled cutaway Cooper Station)
  - `2 翻转大地内壁特写` (`Detail`: camera soaring right along the cutaway rim peering into the curved upside-down river, glowing miniature houses, central cloud spine, and Ranger shuttle!)
  - `4 空间站轴向拆解` (`Explode`: separates Outer Armored Hull, Mirror Shutter Wings, Axial Docking Hub, Inverted Landscape Shell, Central Solar Light Spine, and Orbital Shuttles with **8 non-overlapping bilingual CAD callout cards**)
  - `Space 引力弹弓跃迁` (Triggers a dramatic relativistic slingshot maneuver: Ranger thrusters ignite, accretion disk surges with intense Doppler spin & Einstein-ring light ripple, and deep cathedral-organ synth chord swells!).

## 3. Organ-Inspired WebAudio & Deterministic QA Hooks
- Procedural WebAudio (`src/audio.ts`): warm reverberant minimalist cathedral pipe-organ chord progression + deep gravitational sub-bass hum + subtle ticking time-dilation pulse (`RMS ~0.12–0.15`, `Peak <= 0.85`).
- Chrome Metal safety: NO `transmission > 0` with MSAA `EffectComposer`, `THREE.PCFShadowMap`, safe GLSL math.
- Expose `window.__setDioramaState`, `window.__advanceSimulation(dt)`, `window.__setCameraPose`, `window.__getDioramaMetrics`. Build (`npm run build:wall`), verify in Chrome Metal (`1440×810`), output `qa/overview.jpg` + `qa/report.json`.
