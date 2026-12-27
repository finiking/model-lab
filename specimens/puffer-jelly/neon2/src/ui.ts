import { PufferAudio } from './audio';
import { PufferCreature } from './pufferCreature';
import { PufferSimulation } from './simulation';
import { COLOURWAYS, ColourwayId, InteractionAction } from './types';

export interface UIController {
  syncFromSim: (fps: number) => void;
  flashAction: (action: InteractionAction) => void;
}

export function bindSpecimenUI(
  sim: PufferSimulation,
  creature: PufferCreature,
  audio: PufferAudio,
  onResetCamera: () => void
): UIController {
  const rootEl = document.documentElement;
  const cwButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.cw-btn'));
  const actionButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.action-btn'));

  const sliderInflation = document.getElementById('slider-inflation') as HTMLInputElement;
  const valInflation = document.getElementById('val-inflation') as HTMLElement;
  const sliderElasticity = document.getElementById('slider-elasticity') as HTMLInputElement;
  const valElasticity = document.getElementById('val-elasticity') as HTMLElement;

  const btnHalfSpeed = document.getElementById('btn-half-speed') as HTMLButtonElement;
  const btnShowMesh = document.getElementById('btn-show-mesh') as HTMLButtonElement;
  const btnSound = document.getElementById('btn-sound') as HTMLButtonElement;
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
  const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;

  const telFps = document.getElementById('tel-fps') as HTMLElement;
  const telInflation = document.getElementById('tel-inflation') as HTMLElement;
  const telSpines = document.getElementById('tel-spines') as HTMLElement;

  const applyThemeAccent = (id: ColourwayId) => {
    const p = COLOURWAYS[id];
    rootEl.style.setProperty('--accent', p.accent);
    rootEl.style.setProperty('--accent-soft', p.accentSoft);
    rootEl.style.setProperty('--accent-border', p.accentBorder);
  };

  const flashAction = (action: InteractionAction) => {
    const btn = actionButtons.find((b) => b.dataset.action === action);
    if (!btn) return;
    btn.classList.add('is-flash');
    window.setTimeout(() => btn.classList.remove('is-flash'), 170);
  };

  // Colourway switcher
  cwButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.colourway as ColourwayId;
      if (!id || !COLOURWAYS[id]) return;
      audio.unlockFromGesture();
      audio.playUiTick();
      sim.setColourway(id);
      syncFromSim(60);
    });
  });

  // Material sliders
  sliderInflation.addEventListener('input', () => {
    const pct = Number(sliderInflation.value);
    valInflation.textContent = `${pct}%`;
    sim.setInflationTarget(pct / 100);
  });

  sliderElasticity.addEventListener('input', () => {
    const pct = Number(sliderElasticity.value);
    valElasticity.textContent = `${pct}%`;
    sim.setElasticity(pct / 100);
  });

  // 2x2 Interaction buttons
  actionButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action as InteractionAction;
      if (!action) return;
      audio.unlockFromGesture();
      sim.triggerInteraction(action);
      flashAction(action);
      syncFromSim(60);
    });
  });

  // Playback buttons
  btnHalfSpeed.addEventListener('click', () => {
    audio.unlockFromGesture();
    audio.playUiTick();
    sim.halfSpeed = !sim.halfSpeed;
    syncFromSim(60);
  });

  btnShowMesh.addEventListener('click', () => {
    audio.unlockFromGesture();
    audio.playUiTick();
    sim.setShowMesh(!sim.showMesh);
    syncFromSim(60);
  });

  const toggleSound = () => {
    const next = !audio.isEnabled();
    audio.setEnabled(next);
    if (next) audio.playUiTick();
    syncFromSim(60);
  };
  btnSound.addEventListener('click', toggleSound);

  btnPause.addEventListener('click', () => {
    audio.unlockFromGesture();
    audio.playUiTick();
    sim.paused = !sim.paused;
    syncFromSim(60);
  });

  btnReset.addEventListener('click', () => {
    audio.unlockFromGesture();
    audio.playUiTick();
    sim.reset();
    onResetCamera();
    syncFromSim(60);
  });

  // Keyboard shortcuts (1, 2, 3, 4 / Space, M)
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === '1') {
      audio.unlockFromGesture();
      sim.triggerInteraction('poke');
      flashAction('poke');
    } else if (e.key === '2') {
      audio.unlockFromGesture();
      sim.triggerInteraction('deflate');
      flashAction('deflate');
    } else if (e.key === '3') {
      audio.unlockFromGesture();
      sim.triggerInteraction('bounce');
      flashAction('bounce');
    } else if (e.key === '4' || e.code === 'Space') {
      e.preventDefault();
      audio.unlockFromGesture();
      sim.triggerInteraction('feed');
      flashAction('feed');
    } else if (e.key.toLowerCase() === 'm') {
      toggleSound();
    }
  });

  let lastSliderInflationPct = -1;
  let lastSliderElasticityPct = -1;

  const syncFromSim = (fps: number) => {
    applyThemeAccent(sim.colourway);

    cwButtons.forEach((btn) => {
      const active = btn.dataset.colourway === sim.colourway;
      btn.classList.toggle('is-active', active);
    });

    const infPct = Math.round(Math.max(0, Math.min(1, sim.inflation)) * 100);
    const targetPct = Math.round(Math.max(0, Math.min(1, sim.targetInflation)) * 100);
    if (document.activeElement !== sliderInflation && targetPct !== lastSliderInflationPct) {
      sliderInflation.value = String(targetPct);
      lastSliderInflationPct = targetPct;
    }
    valInflation.textContent = `${infPct}%`;

    const elaPct = Math.round(sim.elasticity * 100);
    if (document.activeElement !== sliderElasticity && elaPct !== lastSliderElasticityPct) {
      sliderElasticity.value = String(elaPct);
      lastSliderElasticityPct = elaPct;
    }
    valElasticity.textContent = `${elaPct}%`;

    btnHalfSpeed.classList.toggle('is-active', sim.halfSpeed);
    btnHalfSpeed.setAttribute('aria-pressed', String(sim.halfSpeed));

    btnShowMesh.classList.toggle('is-active', sim.showMesh);
    btnShowMesh.setAttribute('aria-pressed', String(sim.showMesh));

    const soundOn = audio.isEnabled();
    btnSound.classList.toggle('is-active', soundOn);
    btnSound.setAttribute('aria-pressed', String(soundOn));

    btnPause.classList.toggle('is-active', sim.paused);
    btnPause.setAttribute('aria-pressed', String(sim.paused));
    btnPause.textContent = sim.paused ? 'Resume' : 'Pause';

    telFps.textContent = String(Math.max(1, Math.round(fps)));
    telInflation.textContent = `${infPct}%`;
    telSpines.textContent = `${creature.getErectSpines()} / ${creature.getTotalSpines()}`;
  };

  syncFromSim(60);
  return { syncFromSim, flashAction };
}
