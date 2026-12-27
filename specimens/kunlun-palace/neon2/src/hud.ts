import type { MoodId, ViewId } from './types';
import { MOOD_ORDER } from './moods';

export interface HudCallbacks {
  onSelectView: (view: ViewId) => void;
  onSelectMood: (mood: MoodId) => void;
  onToggleResonance: () => void;
  onToggleAudio: () => void;
  onToggleOrbit: () => void;
  onToggleHud: () => void;
}

export class HudController {
  private root: HTMLElement;
  private restoreHint: HTMLElement;
  private viewButtons: NodeListOf<HTMLButtonElement>;
  private moodButtons: NodeListOf<HTMLButtonElement>;
  private resonanceBtn: HTMLButtonElement;
  private audioBtn: HTMLButtonElement;
  private orbitBtn: HTMLButtonElement;
  private hudBtn: HTMLButtonElement;
  private currentMood: MoodId = 'dawn';

  constructor(private callbacks: HudCallbacks) {
    this.root = document.getElementById('hud-root')!;
    this.restoreHint = document.getElementById('hud-restore-hint')!;
    this.viewButtons = document.querySelectorAll<HTMLButtonElement>('#view-group .dock-btn');
    this.moodButtons = document.querySelectorAll<HTMLButtonElement>('#mood-group .mood-btn');
    this.resonanceBtn = document.getElementById('btn-resonance') as HTMLButtonElement;
    this.audioBtn = document.getElementById('btn-audio') as HTMLButtonElement;
    this.orbitBtn = document.getElementById('btn-orbit') as HTMLButtonElement;
    this.hudBtn = document.getElementById('btn-hud') as HTMLButtonElement;

    this.bindEvents();
  }

  private bindEvents(): void {
    this.viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const view = btn.dataset.view as ViewId | undefined;
        if (view) this.callbacks.onSelectView(view);
      });
    });

    this.moodButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mood = btn.dataset.mood as MoodId | undefined;
        if (mood) this.callbacks.onSelectMood(mood);
      });
    });

    this.resonanceBtn.addEventListener('click', () => this.callbacks.onToggleResonance());
    this.audioBtn.addEventListener('click', () => this.callbacks.onToggleAudio());
    this.orbitBtn.addEventListener('click', () => this.callbacks.onToggleOrbit());
    this.hudBtn.addEventListener('click', () => this.callbacks.onToggleHud());
    this.restoreHint.addEventListener('click', () => this.callbacks.onToggleHud());

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      switch (e.code) {
        case 'Digit1':
          this.callbacks.onSelectView('hero');
          break;
        case 'Digit2':
          this.callbacks.onSelectView('gate');
          break;
        case 'Digit3':
          this.callbacks.onSelectView('eaves');
          break;
        case 'Digit4':
          this.callbacks.onSelectView('zenith');
          break;
        case 'Space':
          e.preventDefault();
          this.callbacks.onToggleResonance();
          break;
        case 'KeyM':
          {
            const idx = MOOD_ORDER.indexOf(this.currentMood);
            const next = MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
            this.callbacks.onSelectMood(next);
          }
          break;
        case 'KeyH':
          this.callbacks.onToggleHud();
          break;
        case 'KeyO':
          this.callbacks.onToggleOrbit();
          break;
        case 'KeyS':
          this.callbacks.onToggleAudio();
          break;
        default:
          break;
      }
    });
  }

  public sync(state: {
    view: ViewId;
    mood: MoodId;
    resonance: boolean;
    audioEnabled: boolean;
    autoOrbit: boolean;
    hudHidden: boolean;
  }): void {
    this.currentMood = state.mood;

    this.viewButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === state.view);
    });
    this.moodButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mood === state.mood);
    });
    this.resonanceBtn.classList.toggle('active', state.resonance);
    this.audioBtn.classList.toggle('active', state.audioEnabled);
    this.orbitBtn.classList.toggle('active', state.autoOrbit);

    this.root.classList.toggle('hud-hidden', state.hudHidden);
    this.restoreHint.classList.toggle('visible', state.hudHidden);
  }
}
