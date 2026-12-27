import * as THREE from 'three';
import type { CameraPreset, MoodId, ViewId } from './types';

export interface MoodConfig {
  id: MoodId;
  label: string;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  skyGlow: string;
  sunDir: [number, number, number];
  starIntensity: number;
  sunDiscSize: number;
  inkWash: number;
  fogColor: string;
  fogDensity: number;
  keyColor: string;
  keyIntensity: number;
  fillColor: string;
  fillIntensity: number;
  rimColor: string;
  rimIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  envIntensity: number;
  exposure: number;
  bloomThreshold: number;
  bloomStrength: number;
  bloomRadius: number;
  cloudTop: string;
  cloudShadow: string;
  cloudRim: string;
  palaceGlow: number;
  windowEmissive: number;
  lanternEmissive: number;
  armillaryEmissive: number;
  craneEmissive: number;
  postTint: string;
  postTintStrength: number;
  vignetteColor: string;
  vignetteStrength: number;
  waterfallTint: string;
}

export const MOOD_PRESETS: Record<MoodId, MoodConfig> = {
  dawn: {
    id: 'dawn',
    label: '朝霞金海天宫',
    skyZenith: '#182b5c',
    skyMid: '#a94f4c',
    skyHorizon: '#f2ac62',
    skyGlow: '#ffd884',
    sunDir: [-0.52, 0.24, -0.82],
    starIntensity: 0.06,
    sunDiscSize: 0.92,
    inkWash: 0.0,
    fogColor: '#d99866',
    fogDensity: 0.0029,
    keyColor: '#ffcc88',
    keyIntensity: 2.55,
    fillColor: '#7a98d4',
    fillIntensity: 0.72,
    rimColor: '#ff8a46',
    rimIntensity: 1.45,
    hemiSky: '#f2c18c',
    hemiGround: '#3e334f',
    hemiIntensity: 0.88,
    envIntensity: 0.92,
    exposure: 0.98,
    bloomThreshold: 0.98,
    bloomStrength: 0.24,
    bloomRadius: 0.42,
    cloudTop: '#f5d7b2',
    cloudShadow: '#463f63',
    cloudRim: '#ffa84c',
    palaceGlow: 0.55,
    windowEmissive: 1.28,
    lanternEmissive: 1.85,
    armillaryEmissive: 0.78,
    craneEmissive: 0.34,
    postTint: '#ffc67a',
    postTintStrength: 0.055,
    vignetteColor: '#0f0a12',
    vignetteStrength: 0.32,
    waterfallTint: '#f5e4d2',
  },
  night: {
    id: 'night',
    label: '星汉玉宇灯夜',
    skyZenith: '#050918',
    skyMid: '#0e1b3c',
    skyHorizon: '#1a2c54',
    skyGlow: '#b8d8ff',
    sunDir: [0.46, 0.34, -0.82],
    starIntensity: 1.25,
    sunDiscSize: 0.72,
    inkWash: 0.0,
    fogColor: '#0e1830',
    fogDensity: 0.0034,
    keyColor: '#98c2ff',
    keyIntensity: 1.45,
    fillColor: '#f2a44c',
    fillIntensity: 0.65,
    rimColor: '#6bb8ff',
    rimIntensity: 1.28,
    hemiSky: '#4465a0',
    hemiGround: '#161120',
    hemiIntensity: 0.68,
    envIntensity: 0.66,
    exposure: 0.98,
    bloomThreshold: 0.92,
    bloomStrength: 0.38,
    bloomRadius: 0.52,
    cloudTop: '#5d77a8',
    cloudShadow: '#0d1428',
    cloudRim: '#8ec0ff',
    palaceGlow: 1.35,
    windowEmissive: 2.55,
    lanternEmissive: 3.05,
    armillaryEmissive: 2.25,
    craneEmissive: 0.82,
    postTint: '#8cb8ff',
    postTintStrength: 0.035,
    vignetteColor: '#050710',
    vignetteStrength: 0.4,
    waterfallTint: '#9ec4f0',
  },
  ink: {
    id: 'ink',
    label: '青墨仙雾水墨',
    skyZenith: '#3e627a',
    skyMid: '#8aa9ab',
    skyHorizon: '#dedbd0',
    skyGlow: '#f2ead8',
    sunDir: [-0.36, 0.42, -0.83],
    starIntensity: 0.0,
    sunDiscSize: 0.48,
    inkWash: 1.0,
    fogColor: '#c3cdc8',
    fogDensity: 0.0044,
    keyColor: '#f4ebd4',
    keyIntensity: 2.05,
    fillColor: '#6e98a8',
    fillIntensity: 0.88,
    rimColor: '#c8dcd9',
    rimIntensity: 1.05,
    hemiSky: '#c6d6d3',
    hemiGround: '#2f3f4c',
    hemiIntensity: 1.0,
    envIntensity: 0.78,
    exposure: 0.95,
    bloomThreshold: 0.98,
    bloomStrength: 0.16,
    bloomRadius: 0.36,
    cloudTop: '#e4e2d7',
    cloudShadow: '#526f80',
    cloudRim: '#f3eee0',
    palaceGlow: 0.38,
    windowEmissive: 1.05,
    lanternEmissive: 1.6,
    armillaryEmissive: 0.68,
    craneEmissive: 0.28,
    postTint: '#c8dad8',
    postTintStrength: 0.055,
    vignetteColor: '#152028',
    vignetteStrength: 0.35,
    waterfallTint: '#e8efed',
  },
};

export const CAMERA_PRESETS: Record<ViewId, CameraPreset> = {
  hero: {
    id: 'hero',
    label: '九霄天宫全景',
    position: [46, 25, 80],
    target: [0, 8.5, 2],
    fov: 42,
    orbitSpeed: 0.045,
  },
  gate: {
    id: 'gate',
    label: '南天玉桥仰望',
    position: [0.0, -4.3, 47.6],
    target: [0.0, 8.8, 0.0],
    fov: 48,
    orbitSpeed: 0.015,
  },
  eaves: {
    id: 'eaves',
    label: '飞檐星环近景',
    position: [14.6, 14.4, 14.0],
    target: [-1.8, 13.8, -2.0],
    fov: 42,
    orbitSpeed: 0.028,
  },
  zenith: {
    id: 'zenith',
    label: '云巅星阵俯瞰',
    position: [0.0, 98.0, 64.0],
    target: [0.0, 4.0, 4.0],
    fov: 44,
    orbitSpeed: 0.035,
  },
};

export const VIEW_ORDER: ViewId[] = ['hero', 'gate', 'eaves', 'zenith'];
export const MOOD_ORDER: MoodId[] = ['dawn', 'night', 'ink'];

export function createColorFromHex(hex: string): THREE.Color {
  return new THREE.Color(hex);
}
