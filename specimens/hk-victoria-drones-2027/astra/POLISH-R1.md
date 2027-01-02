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
