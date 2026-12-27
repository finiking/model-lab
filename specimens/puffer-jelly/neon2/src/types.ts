export type ColourwayId = 'amber' | 'sakura' | 'lagoon' | 'milk';

export type InteractionAction = 'poke' | 'deflate' | 'bounce' | 'feed';

export interface ColourwayPalette {
  id: ColourwayId;
  label: string;
  accent: string;
  accentSoft: string;
  accentBorder: string;
  dorsalBase: number;
  dorsalBright: number;
  spotColor: number;
  spotHalo: number;
  bellyColor: number;
  sssColor: number;
  rimIridescence: number;
  spineBase: number;
  spineTip: number;
  finColor: number;
  finVein: number;
  lipColor: number;
  blushColor: number;
  irisColor: number;
  airSacColor: number;
  causticColor: number;
  wireColor: number;
}

export const COLOURWAYS: Record<ColourwayId, ColourwayPalette> = {
  amber: {
    id: 'amber',
    label: 'Amber Spot',
    accent: '#c46b1a',
    accentSoft: 'rgba(196, 107, 26, 0.11)',
    accentBorder: 'rgba(196, 107, 26, 0.42)',
    dorsalBase: 0xd67c1f,
    dorsalBright: 0xf4ae44,
    spotColor: 0x6b2f0e,
    spotHalo: 0xa64e15,
    bellyColor: 0xfbf4e3,
    sssColor: 0xf5a236,
    rimIridescence: 0xffe6b8,
    spineBase: 0xf0ad4c,
    spineTip: 0xfff7df,
    finColor: 0xffd180,
    finVein: 0xfff5d6,
    lipColor: 0xe87b5e,
    blushColor: 0xf07855,
    irisColor: 0xdca444,
    airSacColor: 0xffdfa0,
    causticColor: 0xf0a63a,
    wireColor: 0x7b4513,
  },
  sakura: {
    id: 'sakura',
    label: 'Sakura Pearl',
    accent: '#c44672',
    accentSoft: 'rgba(196, 70, 114, 0.11)',
    accentBorder: 'rgba(196, 70, 114, 0.42)',
    dorsalBase: 0xea8ca8,
    dorsalBright: 0xffd1df,
    spotColor: 0xb83c69,
    spotHalo: 0xd96b91,
    bellyColor: 0xfff7fa,
    sssColor: 0xffa3c3,
    rimIridescence: 0xffe6f2,
    spineBase: 0xf0a1b8,
    spineTip: 0xfff2f7,
    finColor: 0xffc2d6,
    finVein: 0xfff0f6,
    lipColor: 0xe25c7c,
    blushColor: 0xef5881,
    irisColor: 0xe692ac,
    airSacColor: 0xffdbe8,
    causticColor: 0xf28db2,
    wireColor: 0x8f2d52,
  },
  lagoon: {
    id: 'lagoon',
    label: 'Lagoon Jelly',
    accent: '#187c96',
    accentSoft: 'rgba(24, 124, 150, 0.11)',
    accentBorder: 'rgba(24, 124, 150, 0.42)',
    dorsalBase: 0x35b2c7,
    dorsalBright: 0x8ae8f2,
    spotColor: 0x165194,
    spotHalo: 0x247db8,
    bellyColor: 0xedfafa,
    sssColor: 0x62edff,
    rimIridescence: 0xd6fbff,
    spineBase: 0x52c7d9,
    spineTip: 0xe8fdff,
    finColor: 0x7be6f0,
    finVein: 0xe4fcff,
    lipColor: 0xe88578,
    blushColor: 0xf28d82,
    irisColor: 0x5cc7db,
    airSacColor: 0xbcf6ff,
    causticColor: 0x45cde3,
    wireColor: 0x14536e,
  },
  milk: {
    id: 'milk',
    label: 'Milk Matcha',
    accent: '#5b5b49',
    accentSoft: 'rgba(91, 91, 73, 0.11)',
    accentBorder: 'rgba(91, 91, 73, 0.42)',
    dorsalBase: 0xe6e0cc,
    dorsalBright: 0xf9f5e6,
    spotColor: 0x494f40,
    spotHalo: 0x757b66,
    bellyColor: 0xfffcf4,
    sssColor: 0xf5ebd0,
    rimIridescence: 0xfffdf2,
    spineBase: 0xddd7c0,
    spineTip: 0xfffef8,
    finColor: 0xf4eee0,
    finVein: 0xffffff,
    lipColor: 0xe4816c,
    blushColor: 0xe97e68,
    irisColor: 0x8a8568,
    airSacColor: 0xfff7e2,
    causticColor: 0xdfd3b4,
    wireColor: 0x4e5244,
  },
};

export interface StudyStatePatch {
  colourway?: ColourwayId;
  inflation?: number;
  elasticity?: number;
  halfSpeed?: boolean;
  showMesh?: boolean;
  paused?: boolean;
  time?: number;
}

export interface StudyMetrics {
  fps: number;
  triangles: number;
  drawCalls: number;
  colourway: ColourwayId;
  inflationPct: number;
  elasticity: number;
  squashPct: number;
  showMesh: boolean;
}

declare global {
  interface Window {
    __setStudyState: (opts: StudyStatePatch) => void;
    __triggerInteraction: (action: InteractionAction) => void;
    __advanceSimulation: (dt: number) => void;
    __getStudyMetrics: () => StudyMetrics;
  }
}
