import { COLOURWAY_ORDER, COLOURWAYS, ColourwayId } from './palettes';

export interface UIHandlers {
  onSelectColourway: (id: ColourwayId) => void;
  onInflationInput: (value01: number) => void;
  onElasticityInput: (value01: number) => void;
  onAction: (action: 'poke' | 'deflate' | 'bounce' | 'feed') => void;
  onToggleHalfSpeed: () => void;
  onToggleShowMesh: () => void;
  onToggleSound: () => void;
  onTogglePause: () => void;
  onReset: () => void;
}

export interface UIController {
  syncColourway: (id: ColourwayId) => void;
  syncInflation: (value01: number) => void;
  syncElasticity: (value01: number) => void;
  syncPlayback: (opts: { halfSpeed: boolean; showMesh: boolean; sound: boolean; paused: boolean }) => void;
  updateTelemetry: (fps: number, inflationPct: number, spinesErect: number, totalSpines: number) => void;
  updateScaleBarPx: (px: number) => void;
  pulseAction: (action: 'poke' | 'deflate' | 'bounce' | 'feed') => void;
}

export function createEditorialUI(handlers: UIHandlers): UIController {
  const colourwayBtns = new Map<ColourwayId, HTMLButtonElement>();
  const actionBtns = new Map<string, HTMLButtonElement>();

  const cwGrid = document.getElementById('colourway-grid') as HTMLElement;
  cwGrid.innerHTML = '';

  for (const id of COLOURWAY_ORDER) {
    const spec = COLOURWAYS[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'colourway-btn';
    btn.dataset.colourway = id;

    const swatch = document.createElement('span');
    swatch.className = 'colourway-swatch';
    swatch.style.background = `linear-gradient(155deg, ${spec.swatchTop} 0%, ${spec.swatchBottom} 100%)`;

    const label = document.createElement('span');
    label.textContent = spec.name;

    btn.append(swatch, label);
    btn.addEventListener('click', () => handlers.onSelectColourway(id));
    cwGrid.appendChild(btn);
    colourwayBtns.set(id, btn);
  }

  const sliderInflation = document.getElementById('slider-inflation') as HTMLInputElement;
  const valInflation = document.getElementById('val-inflation') as HTMLElement;
  const sliderElasticity = document.getElementById('slider-elasticity') as HTMLInputElement;
  const valElasticity = document.getElementById('val-elasticity') as HTMLElement;

  sliderInflation.addEventListener('input', () => {
    const pct = Number(sliderInflation.value);
    valInflation.textContent = `${Math.round(pct)}%`;
    handlers.onInflationInput(pct / 100);
  });

  sliderElasticity.addEventListener('input', () => {
    const pct = Number(sliderElasticity.value);
    valElasticity.textContent = `${Math.round(pct)}%`;
    handlers.onElasticityInput(pct / 100);
  });

  const actionIds: Array<'poke' | 'deflate' | 'bounce' | 'feed'> = ['poke', 'deflate', 'bounce', 'feed'];
  for (const act of actionIds) {
    const btn = document.getElementById(`btn-${act}`) as HTMLButtonElement;
    if (btn) {
      btn.addEventListener('click', () => {
        handlers.onAction(act);
      });
      actionBtns.set(act, btn);
    }
  }

  const btnHalf = document.getElementById('btn-half') as HTMLButtonElement;
  const btnMesh = document.getElementById('btn-mesh') as HTMLButtonElement;
  const btnSound = document.getElementById('btn-sound') as HTMLButtonElement;
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
  const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;

  btnHalf.addEventListener('click', () => handlers.onToggleHalfSpeed());
  btnMesh.addEventListener('click', () => handlers.onToggleShowMesh());
  btnSound.addEventListener('click', () => handlers.onToggleSound());
  btnPause.addEventListener('click', () => handlers.onTogglePause());
  btnReset.addEventListener('click', () => handlers.onReset());

  const telFps = document.getElementById('tel-fps') as HTMLElement;
  const telInf = document.getElementById('tel-inf') as HTMLElement;
  const telSpines = document.getElementById('tel-spines') as HTMLElement;
  const scaleBarEl = document.getElementById('scale-bar') as HTMLElement;

  const pulseTimers = new Map<string, number>();

  return {
    syncColourway: (id: ColourwayId) => {
      const spec = COLOURWAYS[id];
      document.documentElement.style.setProperty('--accent', spec.accent);
      document.documentElement.style.setProperty('--accent-soft', spec.accentSoft);
      for (const [k, btn] of colourwayBtns) {
        btn.classList.toggle('active', k === id);
      }
    },
    syncInflation: (value01: number) => {
      const pct = Math.round(Math.max(0, Math.min(1, value01)) * 100);
      sliderInflation.value = String(pct);
      valInflation.textContent = `${pct}%`;
    },
    syncElasticity: (value01: number) => {
      const pct = Math.round(Math.max(0.2, Math.min(1, value01)) * 100);
      sliderElasticity.value = String(pct);
      valElasticity.textContent = `${pct}%`;
    },
    syncPlayback: ({ halfSpeed, showMesh, sound, paused }) => {
      btnHalf.classList.toggle('active', halfSpeed);
      btnMesh.classList.toggle('active', showMesh);
      btnSound.classList.toggle('active', sound);
      btnSound.textContent = sound ? 'Sound · On' : 'Sound · Off';
      btnPause.classList.toggle('active', paused);
      btnPause.textContent = paused ? 'Resume' : 'Pause';
    },
    updateTelemetry: (fps, inflationPct, spinesErect, totalSpines) => {
      telFps.textContent = `${Math.round(fps)}`;
      telInf.textContent = `${Math.round(inflationPct)}%`;
      telSpines.textContent = `${spinesErect}/${totalSpines}`;
    },
    updateScaleBarPx: (px: number) => {
      const clamped = Math.max(72, Math.min(260, Math.round(px)));
      scaleBarEl.style.width = `${clamped}px`;
    },
    pulseAction: (action) => {
      const btn = actionBtns.get(action);
      if (!btn) return;
      btn.classList.add('pulse');
      const prev = pulseTimers.get(action);
      if (prev) window.clearTimeout(prev);
      const t = window.setTimeout(() => {
        btn.classList.remove('pulse');
      }, 170);
      pulseTimers.set(action, t);
    },
  };
}
