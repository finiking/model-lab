# 天然寺 · 许愿池钓龟

Open `dist-wall/index.html` directly in a WebGL 2 browser. It runs offline and contains all JavaScript, textures, styles, and audio synthesis code. It uses system fonts for the Chinese text. The architecture and landscape are a stylized interpretation of the supplied setting.

## Controls

| Input | Action |
| --- | --- |
| Space, 甩竿钓龟, or click the pond | Cast and release in 6.5 seconds |
| 1 / 2 / 3 / 4 | Courtyard, fishing rod, turtle close-up, aerial |
| M | Morning, sunset, moonlight |
| H | Hide or restore controls |
| Speaker button | Enable or mute the procedural soundscape |

Each completed release adds one to the session count. The catch sequence wraps after five turtles. Key repeats and extra casts during the animation are ignored.

## Build and verify

Use `npm run build:wall` with the existing Vite dependencies. Run `python3 qa/check.py` on macOS with Playwright and Google Chrome installed to rebuild the evidence in `qa/`. The test loads the HTML from disk with its browser context offline, checks ANGLE Metal at 1440 × 810, captures every view and mood, samples the fishing line geometry, tests the controls and measures a live cast with audio enabled.

For example, inspect a paused catch from the developer console.

```js
window.__setDioramaState({
  view: 2, mood: 0, time: 1.92, paused: true,
  castActive: true, castProgress: 0.58, turtleIndex: 0
})
window.__getDioramaMetrics()
window.__advanceSimulation(2.73)
window.__triggerCast(4)
window.__setDioramaState({ paused: false })
```

Times and manual steps use seconds. Cast progress is normalized to 0–1. A custom pose set with `__setCameraPose({position: [x,y,z], target: [x,y,z]})` lasts until a preset view is selected. The turtle count includes the baby riding the fortune turtle.
