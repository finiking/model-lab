import './styles.css';
import { ChongqingAudioEngine } from './audio';
import { ChongqingDioramaEngine } from './scene/diorama';
import { MuseumHudController } from './ui';
import type { DioramaStatePatch, ViewPreset, WeatherMode } from './types';

function bootstrap(): void {
  const root = document.getElementById('app');
  if (!root) return;

  const viewport = document.createElement('div');
  viewport.className = 'viewport';
  root.appendChild(viewport);

  const audio = new ChongqingAudioEngine();
  let engine!: ChongqingDioramaEngine;
  let hud!: MuseumHudController;

  const syncHud = () => {
    if (!engine || !hud) return;
    hud.syncState(engine.view, engine.weather, engine.convergence, audio.isEnabled());
  };

  hud = new MuseumHudController(root, {
    onSelectView: (v: ViewPreset) => {
      engine.setView(v, false);
    },
    onSelectWeather: (w: WeatherMode) => {
      engine.setWeather(w);
      audio.setWeather(w);
    },
    onToggleConvergence: () => {
      const next = !engine.convergence;
      engine.setConvergence(next);
      if (next) audio.triggerConvergenceChime();
    },
    onToggleAudio: () => {
      audio.toggle();
      audio.setWeather(engine.weather);
      syncHud();
    },
  });

  engine = new ChongqingDioramaEngine(viewport, {
    onStateChange: syncHud,
    onRenderFrame: (camera, offsets, explodeProgress) => {
      hud.updateCallouts(camera, offsets, explodeProgress);
    },
    getCalloutBounds: () => hud.getCalloutBounds(),
    getAudioEnabled: () => audio.isEnabled(),
  });

  // Keyboard Controls: 1 / 2 / 3 / 4 / Space / M
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'Digit1') {
      engine.setView('hero', false);
    } else if (e.code === 'Digit2') {
      engine.setView('street', false);
    } else if (e.code === 'Digit3') {
      const next = engine.cycleWeather();
      audio.setWeather(next);
    } else if (e.code === 'Digit4') {
      engine.setExploded(!engine.exploded, false);
    } else if (e.code === 'Space') {
      e.preventDefault();
      const next = !engine.convergence;
      engine.setConvergence(next);
      if (next) audio.triggerConvergenceChime();
    } else if (e.code === 'KeyM') {
      audio.toggle();
      audio.setWeather(engine.weather);
      syncHud();
    }
  });

  // Expose Deterministic Automation & Cinema Recording Hooks on window
  window.__setDioramaState = (patch: DioramaStatePatch) => {
    engine.applyPatch(patch);
    if (patch.weather !== undefined) {
      audio.setWeather(patch.weather);
    }
  };
  window.__advanceSimulation = (dt: number) => {
    engine.advanceSimulation(dt);
  };
  window.__setCameraPose = (
    pos: [number, number, number],
    target: [number, number, number]
  ) => {
    engine.setCameraPose(pos, target);
  };
  window.__getDioramaMetrics = () => engine.getMetrics();

  syncHud();
  engine.startLoop();
}

bootstrap();
