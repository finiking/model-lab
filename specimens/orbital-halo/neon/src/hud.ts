import { MoodId, ViewId } from './types';

export interface HudCallbacks {
  onSelectView: (view: ViewId) => void;
  onSelectMood: (mood: MoodId) => void;
  onCycleMood: () => void;
  onToggleEclipseCycle: () => void;
  onToggleAudio: () => void;
  onToggleHud: () => void;
  onResetCamera: () => void;
}

export interface HudController {
  sync: (state: {
    view: ViewId;
    mood: MoodId;
    eclipseCycle: boolean;
    eclipsePhase: number;
    hudVisible: boolean;
    audioActive: boolean;
  }) => void;
  dispose: () => void;
}

const MOOD_LABELS: Record<MoodId, string> = {
  day: '星环晴昼',
  eclipse: '星环日蚀',
  night: '极夜星穹',
};

export function createHud(callbacks: HudCallbacks): HudController {
  const hudRoot = document.getElementById('hud-root') as HTMLDivElement;
  const hudRestoreBtn = document.getElementById('hud-restore-btn') as HTMLButtonElement;
  const statusDot = document.getElementById('status-dot') as HTMLSpanElement;
  const statusLabel = document.getElementById('status-label') as HTMLSpanElement;
  const audioToggleBtn = document.getElementById('audio-toggle') as HTMLButtonElement;
  const audioLabel = document.getElementById('audio-label') as HTMLSpanElement;
  const hudToggleBtn = document.getElementById('hud-toggle') as HTMLButtonElement;
  const eclipseCycleBtn = document.getElementById('eclipse-cycle-btn') as HTMLButtonElement;
  const cycleFill = document.getElementById('cycle-fill') as HTMLSpanElement;

  const viewButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'));
  const moodButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mood]'));

  const handleViewClick = (e: Event) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const view = btn.dataset.view as ViewId | undefined;
    if (view) callbacks.onSelectView(view);
  };

  const handleMoodClick = (e: Event) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const mood = btn.dataset.mood as MoodId | undefined;
    if (mood) callbacks.onSelectMood(mood);
  };

  viewButtons.forEach((btn) => btn.addEventListener('click', handleViewClick));
  moodButtons.forEach((btn) => btn.addEventListener('click', handleMoodClick));
  eclipseCycleBtn.addEventListener('click', callbacks.onToggleEclipseCycle);
  audioToggleBtn.addEventListener('click', callbacks.onToggleAudio);
  hudToggleBtn.addEventListener('click', callbacks.onToggleHud);
  hudRestoreBtn.addEventListener('click', callbacks.onToggleHud);

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.code === 'Digit1') {
      callbacks.onSelectView('hero');
    } else if (e.code === 'Digit2') {
      callbacks.onSelectView('spire');
    } else if (e.code === 'Digit3') {
      if (e.shiftKey) {
        callbacks.onCycleMood();
      } else {
        callbacks.onSelectView('orbital');
      }
    } else if (e.code === 'Digit4') {
      callbacks.onSelectView('lake');
    } else if (e.code === 'Space') {
      e.preventDefault();
      callbacks.onToggleEclipseCycle();
    } else if (e.code === 'KeyE' || e.code === 'KeyC') {
      callbacks.onCycleMood();
    } else if (e.code === 'KeyM') {
      callbacks.onToggleAudio();
    } else if (e.code === 'KeyH') {
      callbacks.onToggleHud();
    } else if (e.code === 'KeyR') {
      callbacks.onResetCamera();
    }
  };

  window.addEventListener('keydown', handleKeyDown);

  const sync = (state: {
    view: ViewId;
    mood: MoodId;
    eclipseCycle: boolean;
    eclipsePhase: number;
    hudVisible: boolean;
    audioActive: boolean;
  }) => {
    for (const btn of viewButtons) {
      btn.classList.toggle('active', btn.dataset.view === state.view);
    }
    for (const btn of moodButtons) {
      btn.classList.toggle('active', btn.dataset.mood === state.mood);
    }

    eclipseCycleBtn.classList.toggle('active', state.eclipseCycle);
    const pct = Math.round((((state.eclipsePhase % 1) + 1) % 1) * 100);
    cycleFill.style.width = `${state.eclipseCycle ? pct : state.mood === 'eclipse' ? 50 : 0}%`;

    statusDot.className = 'status-indicator';
    if (state.mood === 'eclipse' || state.eclipseCycle) {
      statusDot.classList.add('eclipse');
    } else if (state.mood === 'night') {
      statusDot.classList.add('night');
    }
    statusLabel.textContent = state.eclipseCycle
      ? `日蚀循环 · ${pct}%`
      : MOOD_LABELS[state.mood];

    audioToggleBtn.classList.toggle('active', state.audioActive);
    audioLabel.textContent = state.audioActive ? '声景开启' : '声景关闭';

    hudRoot.classList.toggle('hud-hidden', !state.hudVisible);
    hudRestoreBtn.classList.toggle('hidden', state.hudVisible);
  };

  const dispose = () => {
    window.removeEventListener('keydown', handleKeyDown);
    viewButtons.forEach((btn) => btn.removeEventListener('click', handleViewClick));
    moodButtons.forEach((btn) => btn.removeEventListener('click', handleMoodClick));
    eclipseCycleBtn.removeEventListener('click', callbacks.onToggleEclipseCycle);
    audioToggleBtn.removeEventListener('click', callbacks.onToggleAudio);
    hudToggleBtn.removeEventListener('click', callbacks.onToggleHud);
    hudRestoreBtn.removeEventListener('click', callbacks.onToggleHud);
  };

  return { sync, dispose };
}
