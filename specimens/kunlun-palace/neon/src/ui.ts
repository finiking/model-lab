import { CAMERA_PRESETS, CameraPresetId, MOOD_LIST, MoodId } from './types';

export interface HudCallbacks {
  onSelectView: (view: CameraPresetId) => void;
  onSelectMood: (mood: MoodId) => void;
  onTriggerResonance: () => void;
  onToggleAudio: () => void;
  onToggleHud: () => void;
}

export class KunlunHud {
  private root: HTMLElement;
  private moodButtons = new Map<MoodId, HTMLButtonElement>();
  private viewButtons = new Map<CameraPresetId, HTMLButtonElement>();
  private moodLineEl!: HTMLElement;
  private resonanceBtn!: HTMLButtonElement;
  private audioBtn!: HTMLButtonElement;
  private hudToggleBtn!: HTMLButtonElement;

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.render(callbacks);
  }

  private render(cb: HudCallbacks): void {
    this.root.innerHTML = '';

    // 1. Top-Left Imperial Seal & Title
    const titleBox = document.createElement('div');
    titleBox.className = 'hud-title hud-panel';
    titleBox.innerHTML = `
      <div class="seal-stamp" aria-hidden="true">昆仑</div>
      <div class="title-text">
        <div class="title-main">昆仑悬空天宫</div>
        <div class="title-sub">CELESTIAL KUNLUN PALACE · 浑天星轨大阵</div>
        <div class="title-mood-line"></div>
      </div>
    `;
    this.moodLineEl = titleBox.querySelector('.title-mood-line') as HTMLElement;
    this.root.appendChild(titleBox);

    // 2. Top-Right Three Mythic Atmospheres & Audio/HUD Controls
    const topRight = document.createElement('div');
    topRight.className = 'hud-top-right hud-panel';

    const moodGroup = document.createElement('div');
    moodGroup.className = 'mood-group';
    moodGroup.setAttribute('role', 'group');
    moodGroup.setAttribute('aria-label', '天象气韵');

    for (const mood of MOOD_LIST) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hud-btn mood-${mood.id}`;
      btn.textContent = mood.labelZh;
      btn.title = `${mood.labelZh} (${mood.labelEn}) · [M] 切换天象`;
      btn.addEventListener('click', () => cb.onSelectMood(mood.id));
      moodGroup.appendChild(btn);
      this.moodButtons.set(mood.id, btn);
    }
    topRight.appendChild(moodGroup);

    this.audioBtn = document.createElement('button');
    this.audioBtn.type = 'button';
    this.audioBtn.className = 'hud-btn hud-icon-btn';
    this.audioBtn.title = '切换昆仑仙乐 [A]';
    this.audioBtn.innerHTML = `<span>仙乐</span><span class="key-badge">A</span>`;
    this.audioBtn.addEventListener('click', () => cb.onToggleAudio());
    topRight.appendChild(this.audioBtn);

    this.hudToggleBtn = document.createElement('button');
    this.hudToggleBtn.type = 'button';
    this.hudToggleBtn.className = 'hud-btn hud-icon-btn';
    this.hudToggleBtn.title = '隐藏界面 [H]';
    this.hudToggleBtn.innerHTML = `<span class="key-badge">H</span>`;
    this.hudToggleBtn.addEventListener('click', () => cb.onToggleHud());
    topRight.appendChild(this.hudToggleBtn);

    this.root.appendChild(topRight);

    // 3. Bottom-Center Camera Views & Ceremonial Resonance Bar
    const bottomBar = document.createElement('div');
    bottomBar.className = 'hud-bottom';

    for (const preset of CAMERA_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-btn';
      btn.innerHTML = `<span class="key-badge">${preset.key}</span><span>${preset.labelZh}</span>`;
      btn.title = `${preset.labelZh} (${preset.labelEn})`;
      btn.addEventListener('click', () => cb.onSelectView(preset.id));
      bottomBar.appendChild(btn);
      this.viewButtons.set(preset.id, btn);
    }

    const divider = document.createElement('div');
    divider.className = 'hud-divider';
    bottomBar.appendChild(divider);

    this.resonanceBtn = document.createElement('button');
    this.resonanceBtn.type = 'button';
    this.resonanceBtn.className = 'hud-btn resonance-btn';
    this.resonanceBtn.innerHTML = `<span class="key-badge">Space</span><span>浑天星阵共鸣</span>`;
    this.resonanceBtn.title = '触发三重浑天星轨大阵共鸣 [Space]';
    this.resonanceBtn.addEventListener('click', () => cb.onTriggerResonance());
    bottomBar.appendChild(this.resonanceBtn);

    this.root.appendChild(bottomBar);

    // Subtle restore pill visible only when HUD is hidden
    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.className = 'hud-btn hud-restore-pill';
    restoreBtn.innerHTML = `<span class="key-badge">H</span><span>显示界面</span>`;
    restoreBtn.addEventListener('click', () => cb.onToggleHud());
    this.root.appendChild(restoreBtn);
  }

  public update(state: {
    mood: MoodId;
    view: CameraPresetId;
    resonanceActive: boolean;
    audioEnabled: boolean;
    hudVisible: boolean;
  }): void {
    this.root.classList.toggle('hud-hidden', !state.hudVisible);

    for (const [id, btn] of this.moodButtons) {
      btn.classList.toggle('active', id === state.mood);
    }
    const meta = MOOD_LIST.find((m) => m.id === state.mood);
    if (meta) {
      this.moodLineEl.textContent = meta.subtitle;
    }

    for (const [id, btn] of this.viewButtons) {
      btn.classList.toggle('active', id === state.view);
    }

    this.resonanceBtn.classList.toggle('resonating', state.resonanceActive);
    this.audioBtn.classList.toggle('active', state.audioEnabled);
    this.audioBtn.innerHTML = state.audioEnabled
      ? `<span>仙乐 · 开</span><span class="key-badge">A</span>`
      : `<span>仙乐 · 静</span><span class="key-badge">A</span>`;
  }
}
