import * as THREE from 'three';

export type TimeScale = 1 | 0.15;

export type CalloutAnchorId =
  | 'sapphireDome'
  | 'tachymeterBezel'
  | 'skeletonHands'
  | 'moonphaseDisc'
  | 'geneveBridge'
  | 'rubyJewel'
  | 'triAxialTourbillon'
  | 'escapeWheel'
  | 'goingTrain'
  | 'mainspringBarrel'
  | 'exhibitionCaseback';

export interface CalloutSpec {
  id: CalloutAnchorId;
  title: string;
  subtitle: string;
  code: string;
  preferredSide: 'left' | 'right';
}

export type AnchorRegistry = Partial<Record<CalloutAnchorId, THREE.Object3D | null>>;

export interface WatchTelemetry {
  beatCount: number;
  powerReserveHours: number;
  outerCageDeg: number;
  middleCageDeg: number;
  innerCageDeg: number;
  balanceAngleDeg: number;
  explodeProgress: number;
}

export const CALLOUT_SPECS: CalloutSpec[] = [
  {
    id: 'sapphireDome',
    title: 'SAPPHIRE CRYSTAL DOME // IOR 1.77',
    subtitle: 'Double-cambered corundum meniscus • MgF2 anti-reflective coating',
    code: 'LYR +05',
    preferredSide: 'left',
  },
  {
    id: 'tachymeterBezel',
    title: 'ROSE-GOLD BEZEL // TACHYMETER 500–60',
    subtitle: '18k 5N satin-brushed ring • engraved reciprocal velocity scale',
    code: 'LYR +04',
    preferredSide: 'right',
  },
  {
    id: 'skeletonHands',
    title: 'SKELETON HANDS // BGW9 LUMINOVA',
    subtitle: 'Openworked rose-gold lancet pair • turquoise Super-LumiNova tips',
    code: 'LYR +03',
    preferredSide: 'left',
  },
  {
    id: 'moonphaseDisc',
    title: 'AVENTURINE MOONPHASE // 29.5D LUNAR',
    subtitle: 'Copper-flecked starry glass • twin sculpted 18k gold hemispheres',
    code: 'LYR +02',
    preferredSide: 'right',
  },
  {
    id: 'geneveBridge',
    title: 'CÔTES DE GENÈVE BRIDGE // ANGLAGE',
    subtitle: 'Rhodium German-silver skeleton bridge • hand-beveled chamfers',
    code: 'LYR +01',
    preferredSide: 'left',
  },
  {
    id: 'rubyJewel',
    title: 'RUBY JEWEL BEARING',
    subtitle: 'Synthetic pigeon-blood corundum • mirror-polished 18k gold chaton',
    code: 'JWL 47X',
    preferredSide: 'right',
  },
  {
    id: 'triAxialTourbillon',
    title: 'TRI-AXIAL TOURBILLON // 60s-20s',
    subtitle: '3-axis concentric titanium-gold gimbals (60s • 20s • 12s periods)',
    code: 'AXS 3D',
    preferredSide: 'left',
  },
  {
    id: 'escapeWheel',
    title: 'ESCAPE WHEEL // 28,800 VPH',
    subtitle: '15 club-foot brass teeth • 4 Hz Swiss lever ruby pallet impulse',
    code: 'ESC 4HZ',
    preferredSide: 'right',
  },
  {
    id: 'goingTrain',
    title: 'GOING TRAIN // INVOLUTE BRASS GEARS',
    subtitle: 'Center, 3rd & 4th wheels • exact opposite-sign pinion meshing',
    code: 'TRN M0.027',
    preferredSide: 'left',
  },
  {
    id: 'mainspringBarrel',
    title: 'MAINSPRING BARREL // 72H RESERVE',
    subtitle: 'Openworked 50T drum • coiled blued Nivaflex spring & wolf ratchet',
    code: 'BRL 72H',
    preferredSide: 'right',
  },
  {
    id: 'exhibitionCaseback',
    title: 'TITANIUM CASEBACK // CALIBRE CA-01',
    subtitle: 'Grade-5 brushed titanium carrure • rear sapphire exhibition crystal',
    code: 'LYR -04',
    preferredSide: 'left',
  },
];
