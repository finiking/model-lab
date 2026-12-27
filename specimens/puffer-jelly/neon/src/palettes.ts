import * as THREE from 'three';

export type ColourwayId = 'amber' | 'sakura' | 'lagoon' | 'milk';

export interface ColourwaySpec {
  id: ColourwayId;
  name: string;
  subtitle: string;
  swatchTop: string;
  swatchBottom: string;
  accent: string;
  accentSoft: string;
  dorsalBase: string;
  dorsalDeep: string;
  sssGlow: string;
  airSacCore: string;
  spotColor: string;
  spotHalo: string;
  bellyColor: string;
  bellyPearl: string;
  cheekBlush: string;
  lipColor: string;
  finBase: string;
  finVein: string;
  finEdge: string;
  spineBase: string;
  spineTip: string;
  spineRim: string;
  irisRing: string;
  browColor: string;
  causticColor: string;
  causticIntensity: number;
  wireColor: string;
}

export const COLOURWAYS: Record<ColourwayId, ColourwaySpec> = {
  amber: {
    id: 'amber',
    name: 'Amber Spot',
    subtitle: 'Honey Caramel',
    swatchTop: '#ee9520',
    swatchBottom: '#fff0c8',
    accent: '#c46a19',
    accentSoft: 'rgba(196, 106, 25, 0.13)',
    dorsalBase: '#e8901e',
    dorsalDeep: '#ba5808',
    sssGlow: '#ffb938',
    airSacCore: '#ffe082',
    spotColor: '#662805',
    spotHalo: '#b85a10',
    bellyColor: '#f8ecd4',
    bellyPearl: '#fff6e4',
    cheekBlush: '#ee7758',
    lipColor: '#e87f5e',
    finBase: '#f2b144',
    finVein: '#b55c0e',
    finEdge: '#ffe8ad',
    spineBase: '#e49222',
    spineTip: '#ffe9b0',
    spineRim: '#ffb838',
    irisRing: '#e2a33e',
    browColor: '#8c3d0b',
    causticColor: '#f5a623',
    causticIntensity: 1.0,
    wireColor: '#4c2c12',
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Pearl',
    subtitle: 'Rose Quartz',
    swatchTop: '#ec6b96',
    swatchBottom: '#fff0f5',
    accent: '#c24772',
    accentSoft: 'rgba(194, 71, 114, 0.13)',
    dorsalBase: '#e96d98',
    dorsalDeep: '#c23c6b',
    sssGlow: '#ff9ec0',
    airSacCore: '#ffd6e6',
    spotColor: '#8c1c48',
    spotHalo: '#cf4c7b',
    bellyColor: '#fdf0f4',
    bellyPearl: '#fff8fb',
    cheekBlush: '#ec567e',
    lipColor: '#e26288',
    finBase: '#f598b9',
    finVein: '#b83c69',
    finEdge: '#ffe3ee',
    spineBase: '#e3769d',
    spineTip: '#ffe0ec',
    spineRim: '#ff9ec4',
    irisRing: '#e47da1',
    browColor: '#8c224b',
    causticColor: '#f06c9b',
    causticIntensity: 0.96,
    wireColor: '#5c2038',
  },
  lagoon: {
    id: 'lagoon',
    name: 'Lagoon Jelly',
    subtitle: 'Glacial Aqua',
    swatchTop: '#22a4c2',
    swatchBottom: '#e5faff',
    accent: '#1a7c9c',
    accentSoft: 'rgba(26, 124, 156, 0.13)',
    dorsalBase: '#28a9c4',
    dorsalDeep: '#106c91',
    sssGlow: '#5ce0f5',
    airSacCore: '#baf4ff',
    spotColor: '#10397d',
    spotHalo: '#1b6aa8',
    bellyColor: '#e9f7fa',
    bellyPearl: '#f7fdff',
    cheekBlush: '#ef8696',
    lipColor: '#e37d8f',
    finBase: '#56d1e3',
    finVein: '#146f91',
    finEdge: '#cdf9ff',
    spineBase: '#33b0c9',
    spineTip: '#ccf9ff',
    spineRim: '#5ee3f7',
    irisRing: '#49bed4',
    browColor: '#134278',
    causticColor: '#25b8d9',
    causticIntensity: 1.0,
    wireColor: '#143c52',
  },
  milk: {
    id: 'milk',
    name: 'Milk Matcha',
    subtitle: 'Ivory Mochi',
    swatchTop: '#dcd2b3',
    swatchBottom: '#fffdf5',
    accent: '#6f6448',
    accentSoft: 'rgba(111, 100, 72, 0.13)',
    dorsalBase: '#dcd3b6',
    dorsalDeep: '#b8ad8c',
    sssGlow: '#f5ebd0',
    airSacCore: '#fff9e8',
    spotColor: '#3b3e2e',
    spotHalo: '#7a775f',
    bellyColor: '#faf6ea',
    bellyPearl: '#fffdf7',
    cheekBlush: '#ea7b66',
    lipColor: '#e27b68',
    finBase: '#e4d9bc',
    finVein: '#6e674d',
    finEdge: '#fdf8e8',
    spineBase: '#cfc3a1',
    spineTip: '#faf4e3',
    spineRim: '#ebdcb8',
    irisRing: '#b8a87e',
    browColor: '#3f4232',
    causticColor: '#d9c598',
    causticIntensity: 0.85,
    wireColor: '#3f3d32',
  },
};

export const COLOURWAY_ORDER: ColourwayId[] = ['amber', 'sakura', 'lagoon', 'milk'];

export function toLinearColor(hex: string): THREE.Color {
  return new THREE.Color(hex);
}
