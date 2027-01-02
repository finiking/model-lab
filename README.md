<div align="center">

# 🧪 Fini Yang's Model Lab

**Pure-Code 3D WebGL, Physics, Shaders & UI Benchmarks Across Frontier AI Models**

*One prompt, multiple frontier models — inspect the exact prompt, browse every generated build's clean source code, and compare them live side by side in your browser.*

[![Live Model Lab](https://img.shields.io/badge/Live_Demo-lab.finiyang.com-ff4d1c?style=for-the-badge)](https://lab.finiyang.com/en/)
[![Topics](https://img.shields.io/badge/Benchmarks-49_Topics-1467ed?style=for-the-badge)](#benchmark-catalog)
[![Builds](https://img.shields.io/badge/Model_Builds-92_Playable-111827?style=for-the-badge)](#benchmark-catalog)
[![Follow @FiniYang](https://img.shields.io/badge/X-@FiniYang-000000?style=for-the-badge&logo=x)](https://x.com/FiniYang)

English · [简体中文](./README.zh-CN.md) · [Interactive Gallery](https://lab.finiyang.com/en/) · [Rights & Commercial Use](./RIGHTS.md)

</div>

---

## Visual Highlights

Click any preview to launch the live 3D benchmark on **[lab.finiyang.com](https://lab.finiyang.com/en/)**, or click the title to inspect its clean TypeScript / WebGL source code and original prompt.

<table>
  <tr>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/en/#navigator-station:split">
        <img src="./previews/navigator-station.jpg" alt="Navigator International Space Station" width="100%" />
      </a><br />
      <strong><a href="./specimens/navigator-station/">Navigator International Space Station</a></strong><br />
      <sub>GPT-6.3 Astra vs Gemini 4 Neon 2 vs Gemini 4 Neon</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/en/#tang-luoyang-mingtang">
        <img src="./previews/tang-luoyang-mingtang.jpg" alt="High Tang Luoyang · Grand Mingtang, Tiantang & Lantern Fleet" width="100%" />
      </a><br />
      <strong><a href="./specimens/tang-luoyang-mingtang/">High Tang Luoyang · Grand Mingtang, Tiantang & Lantern Fleet</a></strong><br />
      <sub>GPT-6.3 Astra</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/en/#harbin-ice-world">
        <img src="./previews/harbin-ice-world.jpg" alt="Harbin Ice-Snow World · Crystal Kingdom & 500m Ice Slide" width="100%" />
      </a><br />
      <strong><a href="./specimens/harbin-ice-world/">Harbin Ice-Snow World · Crystal Kingdom & 500m Ice Slide</a></strong><br />
      <sub>GPT-6.3 Astra</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/en/#forbidden-tower:split">
        <img src="./previews/forbidden-tower.jpg" alt="Forbidden City Corner Tower" width="100%" />
      </a><br />
      <strong><a href="./specimens/forbidden-tower/">Forbidden City Corner Tower</a></strong><br />
      <sub>GPT-6.2 Astra vs Gemini 4 Neon</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/en/#chongqing-8d:split">
        <img src="./previews/chongqing-8d.jpg" alt="Chongqing in Eight Dimensions" width="100%" />
      </a><br />
      <strong><a href="./specimens/chongqing-8d/">Chongqing in Eight Dimensions</a></strong><br />
      <sub>GPT-6.2 Astra vs Gemini 4 Neon</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://lab.finiyang.com/en/#methalox-rocket:split">
        <img src="./previews/methalox-rocket.jpg" alt="Methalox FFSC Rocket Engine · 1:8 Aerospace Cutaway" width="100%" />
      </a><br />
      <strong><a href="./specimens/methalox-rocket/">Methalox FFSC Rocket Engine · 1:8 Aerospace Cutaway</a></strong><br />
      <sub>GPT-6.3 Astra vs Gemini 4 Neon vs GPT-6.2 Astra</sub>
    </td>
  </tr>
</table>

---

## Why This Repo Exists

Most AI coding demos stop at a compressed screen recording. **Model Lab** archives the complete, verifiable artifacts behind my public benchmarks on [@FiniYang](https://x.com/FiniYang):

- **Same-prompt A/B head-to-head comparisons** across Claude, Gemini, GPT, Kimi, and more — testing single-pass spatial reasoning, WebGL shaders, procedural geometry, kinematics, and synthesized WebAudio.
- **Clean, readable source code** for all **49 topics / 92 builds** under [`specimens/`](./specimens/), stripped of `node_modules` and multi-megabyte video bloat.
- **Zero-install live playback** with side-by-side split-screen comparison at **[lab.finiyang.com/en/](https://lab.finiyang.com/en/)**.

> ⭐ **If these benchmarks help you evaluate models or study procedural WebGL / shaders, consider starring the repo** — new frontier model releases are added here as soon as they drop.

---

## Benchmark Catalog

| # | Date | Benchmark Specimen | Model Builds (Source) | Type | Live & Post |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 01 | `2027-01-03` | [**Victoria Harbour 2027 · 5,000-Drone & Pyro-Drone NYE Spectacular**](./specimens/hk-victoria-drones-2027/) | [`GPT-6.3 Astra`](./specimens/hk-victoria-drones-2027/astra/) | Single-pass build | [▶ Play](https://lab.finiyang.com/en/#hk-victoria-drones-2027) |
| 02 | `2026-12-31` | [**Tianran Zen Temple · Wishing Pond Turtle Fishing**](./specimens/tianran-temple-turtle/) | [`GPT-6.3 Astra`](./specimens/tianran-temple-turtle/astra/) · [`Gemini 4 Neon`](./specimens/tianran-temple-turtle/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#tianran-temple-turtle:split) · [𝕏](https://x.com/FiniYang/status/2138971769331679410) |
| 03 | `2026-12-29` | [**Zuiweng Pavilion · Mount Langya Mist & Celestial Dragon**](./specimens/zuiweng-pavilion-dragon/) | [`GPT-6.3 Astra`](./specimens/zuiweng-pavilion-dragon/astra/) · [`Gemini 4 Neon`](./specimens/zuiweng-pavilion-dragon/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#zuiweng-pavilion-dragon:split) · [𝕏](https://x.com/FiniYang/status/2137913044806353233) |
| 04 | `2026-12-27` | [**Penglai Immortal Isles · Floating Peaks & 108 Spirit Swords**](./specimens/penglai-immortal-isles/) | [`GPT-6.3 Astra`](./specimens/penglai-immortal-isles/astra/) · [`Gemini 4 Neon 2`](./specimens/penglai-immortal-isles/neon2/) · [`Gemini 4 Neon`](./specimens/penglai-immortal-isles/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#penglai-immortal-isles:split) · [𝕏](https://x.com/FiniYang/status/2137182965499089124) |
| 05 | `2026-12-27` | [**Gargantua Black Hole & Cooper Station**](./specimens/gargantua-observatory/) | [`GPT-6.3 Astra`](./specimens/gargantua-observatory/astra/) · [`Gemini 4 Neon 2`](./specimens/gargantua-observatory/neon2/) · [`Gemini 4 Neon`](./specimens/gargantua-observatory/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#gargantua-observatory:split) · [𝕏](https://x.com/FiniYang/status/2129293127714324836) |
| 06 | `2026-12-25` | [**Harbin Ice-Snow World · Crystal Kingdom & 500m Ice Slide**](./specimens/harbin-ice-world/) | [`GPT-6.3 Astra`](./specimens/harbin-ice-world/astra/) | Single-pass build | [▶ Play](https://lab.finiyang.com/en/#harbin-ice-world) · [𝕏](https://x.com/FiniYang/status/2136392578283286682) |
| 07 | `2026-12-23` | [**24 Solar Terms Astronomical Almanac · Ecliptic Dial & Gnomon Shadows**](./specimens/solar-terms-almanac/) | [`Claude Opus 5.6`](./specimens/solar-terms-almanac/opus56/) | Iterative visual study | [▶ Play](https://lab.finiyang.com/en/#solar-terms-almanac) · [𝕏](https://x.com/FiniYang/status/2135633960105660488) |
| 08 | `2026-12-22` | [**Draw a Dragon · Ink-Wash 3D Flight & Calligraphy Twist**](./specimens/dragon/) | [`Claude Opus 5.6`](./specimens/dragon/opus56/) | Iterative visual study | [▶ Play](https://lab.finiyang.com/en/#dragon) · [𝕏](https://x.com/FiniYang/status/2135577981745864758) |
| 09 | `2026-12-22` | [**In Your Palm · Recursive 3D Interactive Short Story**](./specimens/palm/) | [`Claude Opus 5.6`](./specimens/palm/opus56/) | Iterative visual study | [▶ Play](https://lab.finiyang.com/en/#palm) · [𝕏](https://x.com/FiniYang/status/2135393674867474623) |
| 10 | `2026-12-22` | [**Hold · 8-Minute Interactive Particle Short Film**](./specimens/hold/) | [`Claude Opus 5.6`](./specimens/hold/opus56/) | Iterative visual study | [▶ Play](https://lab.finiyang.com/en/#hold) · [𝕏](https://x.com/FiniYang/status/2135344830968730094) |
| 11 | `2026-12-21` | [**Canton Tower · Pearl River Skyline & 1,800-Drone Show**](./specimens/canton-tower-drones/) | [`GPT-6.3 Astra`](./specimens/canton-tower-drones/astra/) | Single-pass build | [▶ Play](https://lab.finiyang.com/en/#canton-tower-drones) · [𝕏](https://x.com/FiniYang/status/2135692393189937496) |
| 12 | `2026-12-19` | [**Taipei 101 · Xinyi Skyline & 2027 NYE Fireworks**](./specimens/taipei-101-fireworks/) | [`GPT-6.3 Astra`](./specimens/taipei-101-fireworks/astra/) | Single-pass build | [▶ Play](https://lab.finiyang.com/en/#taipei-101-fireworks) · [𝕏](https://x.com/FiniYang/status/2134293525198151824) |
| 13 | `2026-12-17` | [**High Tang Luoyang · Grand Mingtang, Tiantang & Lantern Fleet**](./specimens/tang-luoyang-mingtang/) | [`GPT-6.3 Astra`](./specimens/tang-luoyang-mingtang/astra/) | Single-pass build | [▶ Play](https://lab.finiyang.com/en/#tang-luoyang-mingtang) · [𝕏](https://x.com/FiniYang/status/2133485848889061664) |
| 14 | `2026-12-13` | [**Nantianmen Luanniao Aerospace Carrier · Stratospheric Megastructure**](./specimens/nantianmen-carrier/) | [`GPT-6.3 Astra`](./specimens/nantianmen-carrier/astra/) | Single-pass build | [▶ Play](https://lab.finiyang.com/en/#nantianmen-carrier) · [𝕏](https://x.com/FiniYang/status/2132378551211139416) |
| 15 | `2026-12-13` | [**Fusang & The Ten Suns · Mythic Eastern World Tree**](./specimens/fusang-ten-suns/) | [`GPT-6.3 Astra`](./specimens/fusang-ten-suns/astra/) | Single-pass build | [▶ Play](https://lab.finiyang.com/en/#fusang-ten-suns) · [𝕏](https://x.com/FiniYang/status/2132044487329493245) |
| 16 | `2026-12-12` | [**Methalox FFSC Rocket Engine · 1:8 Aerospace Cutaway**](./specimens/methalox-rocket/) | [`GPT-6.3 Astra`](./specimens/methalox-rocket/astra/) · [`Gemini 4 Neon`](./specimens/methalox-rocket/neon/) · [`GPT-6.2 Astra`](./specimens/methalox-rocket/astra62/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#methalox-rocket:split) · [𝕏](https://x.com/FiniYang/status/2131436404668612838) |
| 17 | `2026-12-11` | [**Hallelujah Floating Mountains & Bioluminescent Night**](./specimens/hallelujah-floating-mountains/) | [`GPT-6.3 Astra`](./specimens/hallelujah-floating-mountains/astra/) · [`Gemini 4 Neon`](./specimens/hallelujah-floating-mountains/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#hallelujah-floating-mountains:split) · [𝕏](https://x.com/FiniYang/status/2131239871096426873) |
| 18 | `2026-12-10` | [**Chang’an Lantern Festival · NB3 Paper-Cut Theater**](./specimens/nb3-changan-papercut/) | [`Nano Banana 3 × Neon`](./specimens/nb3-changan-papercut/nb3/) | Iterative visual study | [▶ Play](https://lab.finiyang.com/en/#nb3-changan-papercut) · [𝕏](https://x.com/FiniYang/status/2131026833366040993) |
| 19 | `2026-12-10` | [**Equatorial Space Elevator & Dyson Drydock**](./specimens/space-elevator-drydock/) | [`GPT-6.3 Astra`](./specimens/space-elevator-drydock/astra/) · [`Gemini 4 Neon`](./specimens/space-elevator-drydock/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#space-elevator-drydock:split) · [𝕏](https://x.com/FiniYang/status/2130973288642031721) |
| 20 | `2026-12-10` | [**Trisolaran First Fleet · Interstellar Dust Wakes**](./specimens/trisolaris-first-fleet/) | [`GPT-6.3 Astra`](./specimens/trisolaris-first-fleet/astra/) · [`Gemini 4 Neon`](./specimens/trisolaris-first-fleet/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#trisolaris-first-fleet:split) · [𝕏](https://x.com/FiniYang/status/2130884047325053314) |
| 21 | `2026-12-07` | [**Potala Palace**](./specimens/potala-palace/) | [`GPT-6.2 Astra`](./specimens/potala-palace/astra/) · [`Gemini 4 Neon`](./specimens/potala-palace/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#potala-palace:split) · [𝕏](https://x.com/FiniYang/status/2129878188310360174) |
| 22 | `2026-12-07` | [**Halo Ringworld Horizon**](./specimens/orbital-halo/) | [`GPT-6.3 Astra`](./specimens/orbital-halo/astra/) · [`Gemini 4 Neon`](./specimens/orbital-halo/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#orbital-halo:split) · [𝕏](https://x.com/FiniYang/status/2129849909897531668) |
| 23 | `2026-12-07` | [**Pelagic Atlas · Plicate Medusa**](./specimens/nacre-medusa/) | [`GPT-6.3 Astra`](./specimens/nacre-medusa/astra/) | Single-pass build | [▶ Play](https://lab.finiyang.com/en/#nacre-medusa) · [𝕏](https://x.com/FiniYang/status/2129754671460016167) |
| 24 | `2026-12-06` | [**Puffer Jelly**](./specimens/puffer-jelly/) | [`GPT-6.3 Astra`](./specimens/puffer-jelly/astra/) · [`Gemini 4 Neon 2`](./specimens/puffer-jelly/neon2/) · [`Gemini 4 Neon`](./specimens/puffer-jelly/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#puffer-jelly:split) · [𝕏](https://x.com/FiniYang/status/2129611977307643910) |
| 25 | `2026-12-06` | [**Celestial Kunlun Palace**](./specimens/kunlun-palace/) | [`GPT-6.3 Astra`](./specimens/kunlun-palace/astra/) · [`Gemini 4 Neon 2`](./specimens/kunlun-palace/neon2/) · [`Gemini 4 Neon`](./specimens/kunlun-palace/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#kunlun-palace:split) · [𝕏](https://x.com/FiniYang/status/2130237984490336608) |
| 26 | `2026-12-06` | [**Navigator International Space Station**](./specimens/navigator-station/) | [`GPT-6.3 Astra`](./specimens/navigator-station/astra/) · [`Gemini 4 Neon 2`](./specimens/navigator-station/neon2/) · [`Gemini 4 Neon`](./specimens/navigator-station/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#navigator-station:split) · [𝕏](https://x.com/FiniYang/status/2129454274044133750) |
| 27 | `2026-12-05` | [**Kowloon Walled City**](./specimens/kowloon-walled/) | [`GPT-6.2 Astra`](./specimens/kowloon-walled/astra/) · [`Gemini 4 Neon`](./specimens/kowloon-walled/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#kowloon-walled:split) · [𝕏](https://x.com/FiniYang/status/2129047851720474944) |
| 28 | `2026-12-04` | [**Song Rainbow Bridge & West Lake**](./specimens/west-lake/) | [`GPT-6.2 Astra`](./specimens/west-lake/astra/) · [`Gemini 4 Neon`](./specimens/west-lake/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#west-lake:split) · [𝕏](https://x.com/FiniYang/status/2128776772669866026) |
| 29 | `2026-12-03` | [**Xuankong Hanging Temple**](./specimens/xuankong-temple/) | [`GPT-6.2 Astra`](./specimens/xuankong-temple/astra/) · [`Gemini 4 Neon`](./specimens/xuankong-temple/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#xuankong-temple:split) · [𝕏](https://x.com/FiniYang/status/2128430165277511744) |
| 30 | `2026-12-02` | [**Red Coast Base & The Droplet**](./specimens/three-body-redcoast/) | [`GPT-6.2 Astra`](./specimens/three-body-redcoast/astra/) · [`Gemini 4 Neon`](./specimens/three-body-redcoast/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#three-body-redcoast:split) · [𝕏](https://x.com/FiniYang/status/2128032410897936473) |
| 31 | `2026-12-01` | [**Sanxingdui Bronze Sacred Tree**](./specimens/sanxingdui/) | [`GPT-6.2 Astra`](./specimens/sanxingdui/astra/) · [`Gemini 4 Neon`](./specimens/sanxingdui/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#sanxingdui:split) · [𝕏](https://x.com/FiniYang/status/2127717393275224425) |
| 32 | `2026-12-01` | [**Mogao Nine-Story Pavilion**](./specimens/dunhuang-mogao/) | [`GPT-6.2 Astra`](./specimens/dunhuang-mogao/astra/) · [`Gemini 4 Neon`](./specimens/dunhuang-mogao/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#dunhuang-mogao:split) · [𝕏](https://x.com/FiniYang/status/2127679677888401629) |
| 33 | `2026-11-27` | [**Fuxing through Suzhou**](./specimens/jiangnan-fuxing/) | [`GPT-6.2 Astra`](./specimens/jiangnan-fuxing/astra/) · [`Gemini 4 Neon`](./specimens/jiangnan-fuxing/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#jiangnan-fuxing:split) · [𝕏](https://x.com/FiniYang/status/2126571658836381899) |
| 34 | `2026-11-27` | [**Lantern Night in Chang’an**](./specimens/changan-lantern/) | [`GPT-6.2 Astra`](./specimens/changan-lantern/astra/) · [`Gemini 4 Neon`](./specimens/changan-lantern/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#changan-lantern:split) · [𝕏](https://x.com/FiniYang/status/2127324564686332278) |
| 35 | `2026-11-27` | [**Planetary Engine**](./specimens/wandering-earth/) | [`GPT-6.2 Astra`](./specimens/wandering-earth/astra/) · [`Gemini 4 Neon`](./specimens/wandering-earth/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#wandering-earth:split) · [𝕏](https://x.com/FiniYang/status/2126899882183291193) |
| 36 | `2026-11-27` | [**Forbidden City Corner Tower**](./specimens/forbidden-tower/) | [`GPT-6.2 Astra`](./specimens/forbidden-tower/astra/) · [`Gemini 4 Neon`](./specimens/forbidden-tower/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#forbidden-tower:split) · [𝕏](https://x.com/FiniYang/status/2126224946619888016) |
| 37 | `2026-11-26` | [**Chongqing in Eight Dimensions**](./specimens/chongqing-8d/) | [`GPT-6.2 Astra`](./specimens/chongqing-8d/astra/) · [`Gemini 4 Neon`](./specimens/chongqing-8d/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#chongqing-8d:split) · [𝕏](https://x.com/FiniYang/status/2125888104347410794) |
| 38 | `2026-11-24` | [**Biolume Abyss**](./specimens/biolume-abyss/) | [`GPT-6.2 Astra`](./specimens/biolume-abyss/astra/) · [`Gemini 4 Neon`](./specimens/biolume-abyss/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#biolume-abyss:split) · [𝕏](https://x.com/FiniYang/status/2125132455032316136) |
| 39 | `2026-11-22` | [**Inside a Rangefinder**](./specimens/leica-rangefinder/) | [`GPT-6.2 Astra`](./specimens/leica-rangefinder/astra/) · [`Gemini 4 Neon`](./specimens/leica-rangefinder/neon/) · [`Gemini 4 Carbon`](./specimens/leica-rangefinder/carbon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#leica-rangefinder:split) · [𝕏](https://x.com/FiniYang/status/2124350946935459867) |
| 40 | `2026-11-21` | [**Arctic Icebreaker**](./specimens/polar-icebreaker/) | [`GPT-6.2 Astra`](./specimens/polar-icebreaker/astra/) · [`Gemini 4 Neon`](./specimens/polar-icebreaker/neon/) · [`Gemini 4 Carbon`](./specimens/polar-icebreaker/carbon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#polar-icebreaker:split) · [𝕏](https://x.com/FiniYang/status/2124197168915591175) |
| 41 | `2026-11-20` | [**Impasto Cape**](./specimens/impasto-cape/) | [`GPT-6.2 Astra`](./specimens/impasto-cape/astra/) · [`Gemini 4 Neon`](./specimens/impasto-cape/neon/) · [`Gemini 4 Hydrogen`](./specimens/impasto-cape/hydrogen/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#impasto-cape:split) · [𝕏](https://x.com/FiniYang/status/2123807667026264561) |
| 42 | `2026-11-19` | [**Triple-Axis Tourbillon**](./specimens/tourbillon-horology/) | [`GPT-6.2 Astra`](./specimens/tourbillon-horology/astra/) · [`Gemini 4 Carbon`](./specimens/tourbillon-horology/carbon/) · [`Gemini 4 Neon`](./specimens/tourbillon-horology/neon/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#tourbillon-horology:split) · [𝕏](https://x.com/FiniYang/status/2123247940643000717) |
| 43 | `2026-11-18` | [**Dusk on the Huangpu**](./specimens/pujiang-dusk/) | [`GPT-6.2 Astra`](./specimens/pujiang-dusk/astra/) | Iterative visual study | [▶ Play](https://lab.finiyang.com/en/#pujiang-dusk) |
| 44 | `2026-11-15` | [**Brass & Steam**](./specimens/brass-locomotive/) | [`Gemini 4 Hydrogen`](./specimens/brass-locomotive/hydrogen/) | Single-pass build | [▶ Play](https://lab.finiyang.com/en/#brass-locomotive) · [𝕏](https://x.com/FiniYang/status/2122303514907214287) |
| 45 | `2026-11-15` | [**TP-7 Field Recorder**](./specimens/tp7-field-deck/) | [`Gemini 4 Hydrogen`](./specimens/tp7-field-deck/hydrogen/) | Two-sentence blind test | [▶ Play](https://lab.finiyang.com/en/#tp7-field-deck) · [𝕏](https://x.com/FiniYang/status/2122255731411849691) |
| 46 | `2026-11-18` | [**Pocket Planet**](./specimens/pocket-planet/) | [`Gemini 4 Hydrogen`](./specimens/pocket-planet/hydrogen/) · [`GPT-6.1 Sol`](./specimens/pocket-planet/sol/) · [`GPT-6.2 Astra`](./specimens/pocket-planet/astra/) | Same-prompt comparison | [⚖️ Compare](https://lab.finiyang.com/en/#pocket-planet:split) · [𝕏](https://x.com/FiniYang/status/2121485828568592711) |
| 47 | `2026-11-08` | [**Perihelion**](./specimens/pelican-perihelion/) | [`GPT-6.2 Sol`](./specimens/pelican-perihelion/gpt62-sol/) · [`GPT-6.2 Astra`](./specimens/pelican-perihelion/gpt62-astra/) | A/B comparison | [⚖️ Compare](https://lab.finiyang.com/en/#pelican-perihelion:split) · [𝕏](https://x.com/FiniYang/status/2119474691727671736) |
| 48 | `2026-11-01` | [**Ashen Reach**](./specimens/ashen-reach/) | [`GPT-6.2 Astra`](./specimens/ashen-reach/gpt62-astra/) | Single-pass engineering | [▶ Play](https://lab.finiyang.com/en/#ashen-reach) · [𝕏](https://x.com/FiniYang/status/2116886715596243396) |
| 49 | `2026-10-23` | [**Pelican Overdrive**](./specimens/pelican-overdrive/) | [`Gemini 4 Argon`](./specimens/pelican-overdrive/argon/) · [`Kimi K3.1 Pro`](./specimens/pelican-overdrive/kimi-k31/) | A/B comparison | [⚖️ Compare](https://lab.finiyang.com/en/#pelican-overdrive:split) · [𝕏](https://x.com/FiniYang/status/2113689317545795727) |

---

## Repository Layout

```text
model-lab/
├── specimens/              # All 49 topics (92 clean source builds + per-topic README & prompts)
│   └── <topic-id>/
│       ├── README.md       # Prompt, model roster, live links & run instructions
│       └── <model-key>/    # Clean TypeScript / Vite / HTML source files
├── previews/               # Cover thumbnails for every specimen
├── catalog.json            # Machine-readable index of all topics & model builds
├── RIGHTS.md               # Attribution, fan-tribute disclaimers & commercial licensing
└── README.zh-CN.md         # Chinese README
```

## Running a Specimen Locally

```bash
git clone https://github.com/finiking/model-lab.git
cd model-lab/specimens/harbin-ice-world/astra

# For Vite / TypeScript builds:
npm install && npm run dev

# For standalone single-HTML builds:
npx serve .
```

## Rights, Attribution & Collaboration

- **Free for non-commercial learning, benchmarking & reproduction**: Please credit **Fini Yang ([@FiniYang](https://x.com/FiniYang))** with a link to [lab.finiyang.com](https://lab.finiyang.com/) and this repository.
- **Fan / sci-fi / landmark tributes**: Benchmarks inspired by films, games, or real-world brands/landmarks are unofficial technical demonstrations only and do not grant third-party IP or trademark rights. See [RIGHTS.md](./RIGHTS.md).
- **Commercial licensing, frontier model evaluations & custom interactive brand demos**: [finiyang.com/en/work/](https://finiyang.com/en/work/)

---

<div align="center">
  Made by <a href="https://finiyang.com/en/">Fini Yang</a> · <a href="https://lab.finiyang.com/en/">Model Lab</a> · <a href="https://atlas.finiyang.com/en/">Digital Atlas</a> · <a href="https://romdeck.com/en/">RomDeck Arcade</a> · <a href="https://x.com/FiniYang">@FiniYang</a>
</div>
