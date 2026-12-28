import { ATMOSPHERE_PRESETS, CAMERA_PRESETS } from './presets';
import { CameraViewId, MoodIndex } from './types';

export interface HudCallbacks {
  onSelectView: (view: CameraViewId) => void;
  onSelectMood: (mood: MoodIndex) => void;
  onTriggerResonance: () => void;
  onToggleAudio: () => boolean;
}

export class PenglaiHud {
  private root: HTMLDivElement;
  private moodButtons: Map<MoodIndex, HTMLButtonElement> = new Map();
  private camButtons: Map<CameraViewId, HTMLButtonElement> = new Map();
  private resonanceBtn: HTMLButtonElement;
  private audioBtn: HTMLButtonElement;
  private visible = true;

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'hud-root';

    // Top-Left Emblem & Title
    const titleBlock = document.createElement('div');
    titleBlock.className = 'hud-title';
    titleBlock.innerHTML = `
      <div class="hud-seal">蓬莱</div>
      <div class="hud-title-text">
        <div class="hud-main-name">蓬莱仙岛</div>
        <div class="hud-sub-name">飞瀑灵峰 · 万剑云阶</div>
      </div>
    `;
    this.root.appendChild(titleBlock);

    // Top-Right Atmosphere Pills + Sound Toggle
    const topRight = document.createElement('div');
    topRight.className = 'hud-top-right';

    const moodStrip = document.createElement('div');
    moodStrip.className = 'mood-strip';
    moodStrip.setAttribute('role', 'group');
    moodStrip.setAttribute('aria-label', '仙境天色切换');

    for (const preset of ATMOSPHERE_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mood-pill';
      btn.textContent = preset.name;
      btn.title = `${preset.name} (快捷键 M)`;
      btn.addEventListener('click', () => callbacks.onSelectMood(preset.index));
      moodStrip.appendChild(btn);
      this.moodButtons.set(preset.index, btn);
    }

    this.audioBtn = document.createElement('button');
    this.audioBtn.type = 'button';
    this.audioBtn.className = 'audio-btn';
    this.audioBtn.title = '切换仙境古筝洞箫音景';
    this.audioBtn.setAttribute('aria-label', '切换音频');
    this.setAudioVisual(false);
    this.audioBtn.addEventListener('click', () => {
      const on = callbacks.onToggleAudio();
      this.setAudioVisual(on);
    });

    topRight.appendChild(moodStrip);
    topRight.appendChild(this.audioBtn);
    this.root.appendChild(topRight);

    // Bottom-Center Dock: 4 Camera Views + Ceremonial Sword Resonance
    const dock = document.createElement('div');
    dock.className = 'hud-dock';

    for (const cam of CAMERA_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cam-btn';
      btn.innerHTML = `<span class="key-badge">${cam.id}</span><span>${cam.shortLabel}</span>`;
      btn.addEventListener('click', () => callbacks.onSelectView(cam.id));
      dock.appendChild(btn);
      this.camButtons.set(cam.id, btn);
    }

    const divider = document.createElement('div');
    divider.className = 'dock-divider';
    dock.appendChild(divider);

    this.resonanceBtn = document.createElement('button');
    this.resonanceBtn.type = 'button';
    this.resonanceBtn.className = 'resonance-btn';
    this.resonanceBtn.innerHTML = `<span class="key-badge">Space</span><span>万剑朝宗</span>`;
    this.resonanceBtn.addEventListener('click', () => callbacks.onTriggerResonance());
    dock.appendChild(this.resonanceBtn);

    this.root.appendChild(dock);
    container.appendChild(this.root);
  }

  public setActiveView(view: CameraViewId): void {
    for (const [id, btn] of this.camButtons.entries()) {
      btn.classList.toggle('active', id === view);
    }
  }

  public setActiveMood(mood: MoodIndex): void {
    for (const [idx, btn] of this.moodButtons.entries()) {
      btn.classList.toggle('active', idx === mood);
    }
  }

  public setResonanceActive(active: boolean): void {
    this.resonanceBtn.classList.toggle('active', active);
  }

  public setAudioVisual(enabled: boolean): void {
    this.audioBtn.classList.toggle('active', enabled);
    // Clean inline SVG speaker icon (zero external assets)
    this.audioBtn.innerHTML = enabled
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
  }

  public toggleVisibility(): void {
    this.visible = !this.visible;
    this.root.classList.toggle('hud-hidden', !this.visible);
  }
}
