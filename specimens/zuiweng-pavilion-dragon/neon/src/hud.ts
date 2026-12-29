import { CameraViewId, MoodId } from './types';

export interface HudCallbacks {
  onSelectView: (view: CameraViewId) => void;
  onSelectMood: (mood: MoodId) => void;
  onTriggerDescent: () => void;
  onToggleAudio: () => boolean;
}

export class MinimalistHud {
  private readonly viewBtns: HTMLButtonElement[];
  private readonly moodBtns: HTMLButtonElement[];
  private readonly descentBtn: HTMLButtonElement | null;
  private readonly descentFill: HTMLElement | null;
  private readonly audioBtn: HTMLButtonElement | null;

  constructor(callbacks: HudCallbacks) {
    this.viewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.dock-btn[data-view]'));
    this.moodBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.hud-pill[data-mood]'));
    this.descentBtn = document.getElementById('descent-btn') as HTMLButtonElement | null;
    this.descentFill = document.getElementById('descent-progress-fill');
    this.audioBtn = document.getElementById('audio-toggle') as HTMLButtonElement | null;

    this.viewBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.view) as CameraViewId;
        if (id >= 1 && id <= 4) callbacks.onSelectView(id);
      });
    });

    this.moodBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.mood) as MoodId;
        if (id >= 0 && id <= 2) callbacks.onSelectMood(id);
      });
    });

    this.descentBtn?.addEventListener('click', () => {
      callbacks.onTriggerDescent();
    });

    this.audioBtn?.addEventListener('click', () => {
      const playing = callbacks.onToggleAudio();
      this.setAudioPlaying(playing);
    });

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        callbacks.onSelectView(Number(e.key) as CameraViewId);
      } else if (e.key === 'm' || e.key === 'M') {
        const active = this.moodBtns.findIndex((b) => b.classList.contains('active'));
        const next = (((active >= 0 ? active : 0) + 1) % 3) as MoodId;
        callbacks.onSelectMood(next);
      } else if (e.code === 'Space') {
        e.preventDefault();
        callbacks.onTriggerDescent();
      } else if (e.key === 'a' || e.key === 'A') {
        const playing = callbacks.onToggleAudio();
        this.setAudioPlaying(playing);
      }
    });
  }

  public setActiveView(view: CameraViewId): void {
    this.viewBtns.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.view) === view);
    });
  }

  public setActiveMood(mood: MoodId): void {
    this.moodBtns.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.mood) === mood);
    });
  }

  public setDescentState(active: boolean, progress: number): void {
    this.descentBtn?.classList.toggle('descending', active);
    if (this.descentFill) {
      const pct = active ? Math.max(0, Math.min(100, progress * 100)) : 0;
      this.descentFill.style.width = `${pct.toFixed(1)}%`;
    }
  }

  public setAudioPlaying(playing: boolean): void {
    if (!this.audioBtn) return;
    this.audioBtn.classList.toggle('playing', playing);
    this.audioBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
  }
}
