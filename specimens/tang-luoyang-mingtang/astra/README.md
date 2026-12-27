# 盛唐洛阳 · 万象神宫明堂天堂与上元千帆灯海

Open [dist-wall/index.html](dist-wall/index.html) directly in a WebGL 2 browser. The single HTML file contains the renderer, procedural geometry, shaders, texture generators, and synthesized audio. It works with the network disabled.

The scene is an artistic interpretation of an imperial festival. The architecture, surroundings, and scale are composed for the four views. The simulation uses a metre as one world unit and a second as one time unit.

## Controls

| Input | Effect |
| --- | --- |
| 1 to 4, or the view titles | Fly to a preset |
| Left and right arrows | Cycle views |
| Drag | Orbit the point of interest |
| Wheel or pinch | Zoom |
| Double click | Return to the active camera |
| Moon, sunset and snow icons, or T | Change the atmosphere |
| Lantern icon or L | Raise a wave of lanterns over 12 seconds |
| Sound button or M | Start or mute the synthesized soundtrack |
| Space | Pause or resume the visual simulation |
| F | Toggle fullscreen |
| H | Hide or show the interface |

## Deterministic rendering

The presets are numbered 1 through 4. Moods are 0 for Shangyuan Lantern Night, 1 for Tang Golden Sunset and 2 for First Snow Dawn. Both also accept their names. The hero state ranges from 0 through 1 and sets lantern ascent, scale and illumination. Set a fixed time and pause before recording stills.

```js
window.__setSceneState({preset: 4, mood: 0, heroState: 0.8, time: 12, paused: true, hud: false})
window.__advanceSimulation(0.25)
window.__getSceneMetrics()
```

The FPS counter samples running frames and keeps the last sample while paused. Geometry and draw counts include the reflection and postprocessing passes. The first frame after a lighting change also includes the shadow pass. Live audio metrics cover a short analyzer window.

## Build and verification

Run these commands from the project directory with the provisioned dependencies and macOS Chrome.

```sh
npm run build:wall
node qa/audio-check.mjs > qa/audio.json
node qa/capture.mjs
```

[QA report](qa/report.json) · [Contact sheet](qa/overview.jpg)

The audio check renders 40 seconds per mood through the stereo Web Audio graph. The capture script opens the production file offline, checks the hooks, compares a direct seek against a stepped frame, and creates six 1440 × 810 views and a labeled contact sheet.
