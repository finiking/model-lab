import { CAMERA_PRESETS, MOODS } from './moods';
import { MoodIndex, ViewIndex } from './types';

export interface HudCallbacks {
  onSelectView: (view: ViewIndex) => void;
  onSelectMood: (mood: MoodIndex) => void;
  onTriggerResonance: () => void;
  onToggleAudio: () => boolean;
}

export interface HudController {
  syncState: (view: ViewIndex, mood: MoodIndex, resonanceActive: boolean, audioEnabled: boolean) => void;
  toggleVisible: () => void;
}

export function createHud(container: HTMLElement, callbacks: HudCallbacks): HudController {
  container.innerHTML = '';

  // 1. Top-left minimalist calligraphic title plaque
  const titlePlaque = document.createElement('div');
  titlePlaque.className = 'title-plaque';
  titlePlaque.innerHTML = `
    <div class="seal-stamp">仙</div>
    <div class="title-text">
      <div class="title-cn">蓬莱仙岛</div>
      <div class="title-sub">PENGLAI IMMORTAL ISLES</div>
    </div>
  `;
  container.appendChild(titlePlaque);

  // 2. Top-right atmosphere pills + audio mute toggle
  const topRight = document.createElement('div');
  topRight.className = 'top-right-bar';

  const moodGroup = document.createElement('div');
  moodGroup.className = 'pill-group';
  const moodButtons: HTMLButtonElement[] = [];

  for (const m of MOODS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pill-btn';
    btn.dataset.mood = String(m.index);
    btn.innerHTML = `<span class="pill-dot" style="background:${m.dotColor}"></span><span>${m.name}</span>`;
    btn.addEventListener('click', () => callbacks.onSelectMood(m.index));
    moodGroup.appendChild(btn);
    moodButtons.push(btn);
  }
  topRight.appendChild(moodGroup);

  const audioBtn = document.createElement('button');
  audioBtn.type = 'button';
  audioBtn.className = 'audio-btn';
  audioBtn.title = '切换仙境音景';
  audioBtn.textContent = '♪';
  audioBtn.addEventListener('click', () => {
    const active = callbacks.onToggleAudio();
    audioBtn.classList.toggle('active', active);
  });
  topRight.appendChild(audioBtn);
  container.appendChild(topRight);

  // 3. Bottom-center compact camera preset & ceremonial resonance dock
  const bottomDock = document.createElement('div');
  bottomDock.className = 'bottom-dock';
  const camButtons: HTMLButtonElement[] = [];

  for (const preset of CAMERA_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cam-btn';
    btn.dataset.view = String(preset.id);
    btn.innerHTML = `<span class="key-tag">${preset.keyLabel}</span><span>${preset.label}</span>`;
    btn.addEventListener('click', () => callbacks.onSelectView(preset.id));
    bottomDock.appendChild(btn);
    camButtons.push(btn);
  }

  const sep = document.createElement('div');
  sep.className = 'dock-sep';
  bottomDock.appendChild(sep);

  const resBtn = document.createElement('button');
  resBtn.type = 'button';
  resBtn.className = 'resonance-btn';
  resBtn.innerHTML = `<span class="key-tag">Space</span><span>万剑朝宗共鸣</span>`;
  resBtn.addEventListener('click', () => callbacks.onTriggerResonance());
  bottomDock.appendChild(resBtn);
  container.appendChild(bottomDock);

  // Subtle corner shortcut hint
  const hint = document.createElement('div');
  hint.className = 'key-hint';
  hint.textContent = 'M 切换天色 · 拖拽环视 · H 隐藏界面';
  container.appendChild(hint);

  let hudVisible = true;
  const toggleVisible = () => {
    hudVisible = !hudVisible;
    container.classList.toggle('hidden', !hudVisible);
  };

  let currentMood: MoodIndex = 0;

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === '1') callbacks.onSelectView(1);
    else if (e.key === '2') callbacks.onSelectView(2);
    else if (e.key === '3') callbacks.onSelectView(3);
    else if (e.key === '4') callbacks.onSelectView(4);
    else if (e.key === 'm' || e.key === 'M') {
      const next = ((currentMood + 1) % MOODS.length) as MoodIndex;
      callbacks.onSelectMood(next);
    } else if (e.code === 'Space') {
      e.preventDefault();
      callbacks.onTriggerResonance();
    } else if (e.key === 'h' || e.key === 'H') {
      toggleVisible();
    }
  });

  const syncState = (
    view: ViewIndex,
    mood: MoodIndex,
    resonanceActive: boolean,
    audioEnabled: boolean
  ) => {
    currentMood = mood;
    camButtons.forEach((b) => b.classList.toggle('active', Number(b.dataset.view) === view));
    moodButtons.forEach((b) => b.classList.toggle('active', Number(b.dataset.mood) === mood));
    resBtn.classList.toggle('active', resonanceActive);
    audioBtn.classList.toggle('active', audioEnabled);
  };

  return { syncState, toggleVisible };
}
