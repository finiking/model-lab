import * as THREE from 'three';

export interface MasterPalette {
  id: number;
  key: '1' | '2' | '3' | '4';
  name: string;
  subtitle: string;
  swatches: [string, string, string, string];
  colors: string[]; // 16 semantic oil-paint hex slots
  sunDir: [number, number, number];
  sunColor: string;
  ambientSky: string;
  ambientGround: string;
  fogColor: string;
  fogDensity: number;
  beamColor: string;
  beamIntensity: number;
  lanternColor: string;
  lanternIntensity: number;
  windStrength: number;
  snowMix: number;
  hueJitter: number;
  skySwirlSpeed: number;
  exposure: number;
}

export const MASTER_PALETTES: MasterPalette[] = [
  {
    id: 0,
    key: '1',
    name: 'Starry Cobalt Nocturne',
    subtitle: 'Prussian Night · Cadmium Moon · Turquoise Surf',
    swatches: ['#0c204a', '#245cb5', '#1eb2bf', '#ffd859'],
    colors: [
      '#081633', // 0 skyZenith
      '#1a4696', // 1 skyMid
      '#2e7699', // 2 skyHorizon
      '#ffe169', // 3 skyGlow (moon/stars)
      '#072640', // 4 seaDeep
      '#1aa6b5', // 5 seaTurquoise
      '#d9f8f7', // 6 seaFoam
      '#2a3668', // 7 cliffShadow
      '#9c805e', // 8 cliffLit
      '#2d695b', // 9 meadowBase
      '#b37d29', // 10 wheatDark
      '#f7cc4f', // 11 wheatGold
      '#143630', // 12 cypressDark
      '#317863', // 13 cypressMid
      '#f0e5cc', // 14 stoneLight
      '#db4732', // 15 accent (cape / lighthouse band / motes)
    ],
    sunDir: [0.36, 0.34, 0.87],
    sunColor: '#ffe38c',
    ambientSky: '#4a7fd1',
    ambientGround: '#273a5e',
    fogColor: '#143359',
    fogDensity: 0.0072,
    beamColor: '#ffe79e',
    beamIntensity: 2.65,
    lanternColor: '#ffae42',
    lanternIntensity: 2.8,
    windStrength: 1.05,
    snowMix: 0.0,
    hueJitter: 0.14,
    skySwirlSpeed: 0.24,
    exposure: 1.12,
  },
  {
    id: 1,
    key: '2',
    name: 'Monet Sunrise Cliff',
    subtitle: 'Lavender Mist · Apricot Dawn · Cerulean Cove',
    swatches: ['#5874a8', '#f0a084', '#42bfc2', '#ffdf70'],
    colors: [
      '#46669c', // 0 skyZenith
      '#e69b85', // 1 skyMid
      '#ffd18c', // 2 skyHorizon
      '#ff7b3d', // 3 skyGlow
      '#1f5878', // 4 seaDeep
      '#38bcc2', // 5 seaTurquoise
      '#fff0db', // 6 seaFoam
      '#58547d', // 7 cliffShadow
      '#de9e62', // 8 cliffLit
      '#5c945b', // 9 meadowBase
      '#cf8c29', // 10 wheatDark
      '#ffe16b', // 11 wheatGold
      '#1c4d43', // 12 cypressDark
      '#568f5c', // 13 cypressMid
      '#fff1de', // 14 stoneLight
      '#db563b', // 15 accent
    ],
    sunDir: [0.38, 0.23, 0.90],
    sunColor: '#ffd28a',
    ambientSky: '#c7a4ba',
    ambientGround: '#6e5e57',
    fogColor: '#e6b89e',
    fogDensity: 0.0068,
    beamColor: '#ffdf91',
    beamIntensity: 1.6,
    lanternColor: '#ff9d3b',
    lanternIntensity: 1.75,
    windStrength: 0.78,
    snowMix: 0.0,
    hueJitter: 0.16,
    skySwirlSpeed: 0.16,
    exposure: 1.08,
  },
  {
    id: 2,
    key: '3',
    name: 'Crimson Tempest',
    subtitle: 'Vermilion Squall · Storm Teal · Molten Ridge',
    swatches: ['#2b1026', '#b8293b', '#1b858c', '#ffad42'],
    colors: [
      '#1d0b24', // 0 skyZenith
      '#942235', // 1 skyMid
      '#eb5b2f', // 2 skyHorizon
      '#ffc24f', // 3 skyGlow
      '#0b2a36', // 4 seaDeep
      '#1c868f', // 5 seaTurquoise
      '#f7c6b5', // 6 seaFoam
      '#2d182e', // 7 cliffShadow
      '#b54e2b', // 8 cliffLit
      '#4f4030', // 9 meadowBase
      '#a84819', // 10 wheatDark
      '#f5a638', // 11 wheatGold
      '#141f24', // 12 cypressDark
      '#45594c', // 13 cypressMid
      '#edd4c2', // 14 stoneLight
      '#e32b2b', // 15 accent
    ],
    sunDir: [0.34, 0.26, 0.90],
    sunColor: '#ff9954',
    ambientSky: '#8c3749',
    ambientGround: '#2e1a1d',
    fogColor: '#5c242e',
    fogDensity: 0.0082,
    beamColor: '#fff0b3',
    beamIntensity: 2.95,
    lanternColor: '#ffbe4f',
    lanternIntensity: 2.6,
    windStrength: 1.82,
    snowMix: 0.0,
    hueJitter: 0.15,
    skySwirlSpeed: 0.42,
    exposure: 1.15,
  },
  {
    id: 3,
    key: '4',
    name: 'Alpine Snow Impasto',
    subtitle: 'Titanium Drift · Glacier Blue · Rose Alpenglow',
    swatches: ['#205291', '#7ab0de', '#f7d8ce', '#f5f9ff'],
    colors: [
      '#1d4d8f', // 0 skyZenith
      '#649fd1', // 1 skyMid
      '#f7dad0', // 2 skyHorizon
      '#fff5d6', // 3 skyGlow
      '#134469', // 4 seaDeep
      '#3ec2d6', // 5 seaTurquoise
      '#f4fcff', // 6 seaFoam
      '#4c688f', // 7 cliffShadow
      '#e6edf7', // 8 cliffLit
      '#b5cfe6', // 9 meadowBase
      '#baa077', // 10 wheatDark
      '#f2f7ff', // 11 wheatGold
      '#193d4a', // 12 cypressDark
      '#b8d9f0', // 13 cypressMid
      '#f7faff', // 14 stoneLight
      '#d9382e', // 15 accent
    ],
    sunDir: [0.36, 0.35, 0.86],
    sunColor: '#fff1db',
    ambientSky: '#9ac0e8',
    ambientGround: '#788ca8',
    fogColor: '#c9dcf0',
    fogDensity: 0.0062,
    beamColor: '#ffe8a8',
    beamIntensity: 1.85,
    lanternColor: '#ff9f40',
    lanternIntensity: 2.0,
    windStrength: 1.18,
    snowMix: 1.0,
    hueJitter: 0.11,
    skySwirlSpeed: 0.20,
    exposure: 1.05,
  },
];

export interface LivePaletteState {
  colors: THREE.Color[];
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  ambientSky: THREE.Color;
  ambientGround: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  beamColor: THREE.Color;
  beamIntensity: number;
  lanternColor: THREE.Color;
  lanternIntensity: number;
  windStrength: number;
  snowMix: number;
  hueJitter: number;
  skySwirlSpeed: number;
  exposure: number;
}

export function createLivePaletteState(palette: MasterPalette): LivePaletteState {
  return {
    colors: palette.colors.map((hex) => new THREE.Color(hex)),
    sunDir: new THREE.Vector3(...palette.sunDir).normalize(),
    sunColor: new THREE.Color(palette.sunColor),
    ambientSky: new THREE.Color(palette.ambientSky),
    ambientGround: new THREE.Color(palette.ambientGround),
    fogColor: new THREE.Color(palette.fogColor),
    fogDensity: palette.fogDensity,
    beamColor: new THREE.Color(palette.beamColor),
    beamIntensity: palette.beamIntensity,
    lanternColor: new THREE.Color(palette.lanternColor),
    lanternIntensity: palette.lanternIntensity,
    windStrength: palette.windStrength,
    snowMix: palette.snowMix,
    hueJitter: palette.hueJitter,
    skySwirlSpeed: palette.skySwirlSpeed,
    exposure: palette.exposure,
  };
}

const tmpColor = new THREE.Color();
const tmpVec = new THREE.Vector3();

export function lerpLivePalette(
  current: LivePaletteState,
  target: MasterPalette,
  alpha: number
): void {
  const t = Math.min(1, Math.max(0, alpha));
  for (let i = 0; i < 16; i++) {
    tmpColor.set(target.colors[i]);
    current.colors[i].lerp(tmpColor, t);
  }
  tmpVec.set(...target.sunDir).normalize();
  current.sunDir.lerp(tmpVec, t).normalize();

  current.sunColor.lerp(tmpColor.set(target.sunColor), t);
  current.ambientSky.lerp(tmpColor.set(target.ambientSky), t);
  current.ambientGround.lerp(tmpColor.set(target.ambientGround), t);
  current.fogColor.lerp(tmpColor.set(target.fogColor), t);
  current.beamColor.lerp(tmpColor.set(target.beamColor), t);
  current.lanternColor.lerp(tmpColor.set(target.lanternColor), t);

  current.fogDensity += (target.fogDensity - current.fogDensity) * t;
  current.beamIntensity += (target.beamIntensity - current.beamIntensity) * t;
  current.lanternIntensity += (target.lanternIntensity - current.lanternIntensity) * t;
  current.windStrength += (target.windStrength - current.windStrength) * t;
  current.snowMix += (target.snowMix - current.snowMix) * t;
  current.hueJitter += (target.hueJitter - current.hueJitter) * t;
  current.skySwirlSpeed += (target.skySwirlSpeed - current.skySwirlSpeed) * t;
  current.exposure += (target.exposure - current.exposure) * t;
}
