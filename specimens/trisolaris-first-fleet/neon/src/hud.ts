import type { CameraViewId, SimulationState, VoyagePhase } from './types';

export interface HudCallbacks {
  onSelectView: (view: CameraViewId) => void;
  onSelectPhase: (phase: VoyagePhase) => void;
  onToggleSpeed: () => void;
  onToggleAudio: () => boolean;
  onToggleHudHidden: () => void;
}

export interface HudController {
  sync: (
    state: SimulationState,
    audioEnabled: boolean,
    shipCount: number,
    instant?: boolean,
  ) => void;
  dispose: () => void;
}

const PHASE_ORDER: VoyagePhase[] = ['dust', 'void', 'braking'];

const PHASE_LABELS: Record<VoyagePhase, string> = {
  dust: '穿越星际尘埃云',
  void: '深空静默巡航',
  braking: '反物质前向减速',
};

export function createHudController(callbacks: HudCallbacks): HudController {
  const hudRoot = document.getElementById('hud') as HTMLDivElement;
  const telemetryLine = document.getElementById('telemetry-line') as HTMLParagraphElement;
  const phaseButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-phase]'),
  );
  const viewButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-view]'),
  );
  const speedBtn = document.getElementById('btn-speed') as HTMLButtonElement;
  const speedLabel = document.getElementById('speed-label') as HTMLSpanElement;
  const audioBtn = document.getElementById('btn-audio') as HTMLButtonElement;
  const hideHudBtn = document.getElementById('btn-hide-hud') as HTMLButtonElement;
  const restoreHudBtn = document.getElementById('btn-restore-hud') as HTMLButtonElement;

  let currentPhase: VoyagePhase = 'dust';

  const onPhaseClick = (e: Event) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const phase = btn.dataset.phase as VoyagePhase | undefined;
    if (phase) {
      callbacks.onSelectPhase(phase);
    }
  };

  const onViewClick = (e: Event) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const view = btn.dataset.view as CameraViewId | undefined;
    if (view) {
      callbacks.onSelectView(view);
    }
  };

  const onSpeedClick = () => callbacks.onToggleSpeed();
  const onAudioClick = () => {
    const active = callbacks.onToggleAudio();
    audioBtn.classList.toggle('is-active', active);
    audioBtn.setAttribute('aria-pressed', String(active));
  };
  const onHideClick = () => callbacks.onToggleHudHidden();

  phaseButtons.forEach((b) => b.addEventListener('click', onPhaseClick));
  viewButtons.forEach((b) => b.addEventListener('click', onViewClick));
  speedBtn.addEventListener('click', onSpeedClick);
  audioBtn.addEventListener('click', onAudioClick);
  hideHudBtn.addEventListener('click', onHideClick);
  restoreHudBtn.addEventListener('click', onHideClick);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    switch (e.code) {
      case 'Digit1':
        callbacks.onSelectView('hero');
        break;
      case 'Digit2':
        callbacks.onSelectView('flagship');
        break;
      case 'Digit3':
        callbacks.onSelectView('vanguard');
        break;
      case 'Digit4':
        callbacks.onSelectView('wake');
        break;
      case 'KeyP':
      case 'KeyV': {
        const nextIdx = (PHASE_ORDER.indexOf(currentPhase) + 1) % PHASE_ORDER.length;
        callbacks.onSelectPhase(PHASE_ORDER[nextIdx]);
        break;
      }
      case 'Space':
        e.preventDefault();
        if (!e.repeat) callbacks.onToggleSpeed();
        break;
      case 'KeyM': {
        const active = callbacks.onToggleAudio();
        audioBtn.classList.toggle('is-active', active);
        audioBtn.setAttribute('aria-pressed', String(active));
        break;
      }
      case 'KeyH':
        callbacks.onToggleHudHidden();
        break;
      default:
        break;
    }
  };

  window.addEventListener('keydown', onKeyDown);

  const sync = (
    state: SimulationState,
    audioEnabled: boolean,
    shipCount: number,
    instant = false,
  ) => {
    currentPhase = state.weather;

    phaseButtons.forEach((btn) => {
      const active = btn.dataset.phase === state.weather;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    viewButtons.forEach((btn) => {
      const active = btn.dataset.view === state.view;
      btn.classList.toggle('is-active', active);
    });

    speedBtn.classList.toggle('is-active', state.speedBoost);
    speedBtn.setAttribute('aria-pressed', String(state.speedBoost));
    speedLabel.textContent = state.speedBoost ? '极速穿越 4×' : '巡航加速 1×';

    audioBtn.classList.toggle('is-active', audioEnabled);
    audioBtn.setAttribute('aria-pressed', String(audioEnabled));

    hudRoot.classList.toggle('is-instant', instant);
    hudRoot.classList.toggle('is-hidden', state.hudHidden);
    hideHudBtn.classList.toggle('is-active', state.hudHidden);
    restoreHudBtn.hidden = !state.hudHidden;

    const velText =
      state.weather === 'braking'
        ? state.speedBoost
          ? '高过载逆向制动'
          : '反物质减速 0.04c→0.01c'
        : state.speedBoost
          ? '巡航加速 0.10c (4×)'
          : '巡航速度 0.01c–0.1c';

    telemetryLine.textContent = `战舰规模 ${shipCount.toLocaleString('en-US')} · ${velText} · ${PHASE_LABELS[state.weather]}`;
  };

  const dispose = () => {
    phaseButtons.forEach((b) => b.removeEventListener('click', onPhaseClick));
    viewButtons.forEach((b) => b.removeEventListener('click', onViewClick));
    speedBtn.removeEventListener('click', onSpeedClick);
    audioBtn.removeEventListener('click', onAudioClick);
    hideHudBtn.removeEventListener('click', onHideClick);
    restoreHudBtn.removeEventListener('click', onHideClick);
    window.removeEventListener('keydown', onKeyDown);
  };

  return { sync, dispose };
}
