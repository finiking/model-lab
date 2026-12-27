import * as THREE from 'three';
import { MoodId } from './types';
import { AtmosphereVisualParams } from './environment/cloudSeaAndAtmosphere';

export interface MoodPresetConfig {
  id: MoodId;
  exposure: number;
  fogColor: THREE.Color;
  fogDensity: number;
  sunLightColor: THREE.Color;
  sunLightIntensity: number;
  sunLightPos: THREE.Vector3;
  fillLightColor: THREE.Color;
  fillLightIntensity: number;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  palacePointColor: THREE.Color;
  palacePointIntensity: number;
  windowEmissive: number;
  lanternEmissive: number;
  lanternSpriteOpacity: number;
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  vignetteStrength: number;
  vignetteTint: THREE.Color;
  warmGradeTint: THREE.Color;
  warmGradeAmount: number;
  saturation: number;
  waterfallColor: THREE.Color;
  waterfallOpacity: number;
  rockColorTint: THREE.Color;
  distantRockTint: THREE.Color;
  foliageTint: THREE.Color;
  nightFactor: number;
  inkFactor: number;
  atmosphere: AtmosphereVisualParams;
}

export const MOOD_PRESETS: Record<MoodId, MoodPresetConfig> = {
  // 1. 朝霞金海天宫 (Default Hero: dramatic crimson-gold dawn & deep sapphire upper sky, crisp palace contrast!)
  dawn: {
    id: 'dawn',
    exposure: 0.96,
    fogColor: new THREE.Color('#a85d46'),
    fogDensity: 0.00145,
    sunLightColor: new THREE.Color('#ffcc80'),
    sunLightIntensity: 3.1,
    sunLightPos: new THREE.Vector3(-108, 48, -46),
    fillLightColor: new THREE.Color('#ff8e5c'),
    fillLightIntensity: 0.95,
    hemiSkyColor: new THREE.Color('#f7bc88'),
    hemiGroundColor: new THREE.Color('#3e243a'),
    hemiIntensity: 1.0,
    palacePointColor: new THREE.Color('#ffa23c'),
    palacePointIntensity: 28,
    windowEmissive: 1.05,
    lanternEmissive: 1.38,
    lanternSpriteOpacity: 0.34,
    bloomStrength: 0.26,
    bloomThreshold: 0.92,
    bloomRadius: 0.48,
    vignetteStrength: 0.36,
    vignetteTint: new THREE.Color('#120a14'),
    warmGradeTint: new THREE.Color('#ffc478'),
    warmGradeAmount: 0.06,
    saturation: 1.12,
    waterfallColor: new THREE.Color('#ffe2ba'),
    waterfallOpacity: 0.44,
    rockColorTint: new THREE.Color('#8e95a3'),
    distantRockTint: new THREE.Color('#6b525f'),
    foliageTint: new THREE.Color('#23463d'),
    nightFactor: 0.0,
    inkFactor: 0.0,
    atmosphere: {
      skyZenith: new THREE.Color('#12244c'),
      skyMid: new THREE.Color('#9c443c'),
      skyHorizon: new THREE.Color('#f09d52'),
      sunColor: new THREE.Color('#ffe4a6'),
      sunDir: new THREE.Vector3(-0.84, 0.2, -0.5).normalize(),
      starIntensity: 0.08,
      cloudLightColor: new THREE.Color('#f5ba78'),
      cloudShadowColor: new THREE.Color('#422742'),
      cloudRimColor: new THREE.Color('#ffe8be'),
      cloudMistTint: new THREE.Color('#f0b88c'),
      cloudPuffOpacity: 0.26,
      lanternGlow: 0.95,
      lanternScale: 0.78,
      godRayColor: new THREE.Color('#ffc870'),
      godRayOpacity: 0.042,
      craneTint: new THREE.Color('#fff6e6'),
      moteColor: new THREE.Color('#ffd074'),
    },
  },

  // 2. 星汉玉宇灯夜 (Deep indigo starry firmament, warm amber palace lanterns, luminous sky-lantern sea & constellation runes!)
  night: {
    id: 'night',
    exposure: 0.98,
    fogColor: new THREE.Color('#0e1930'),
    fogDensity: 0.0021,
    sunLightColor: new THREE.Color('#85b4f0'),
    sunLightIntensity: 1.55,
    sunLightPos: new THREE.Vector3(78, 72, -62),
    fillLightColor: new THREE.Color('#ffaf5e'),
    fillLightIntensity: 0.68,
    hemiSkyColor: new THREE.Color('#4268a0'),
    hemiGroundColor: new THREE.Color('#181424'),
    hemiIntensity: 0.78,
    palacePointColor: new THREE.Color('#ff9d3b'),
    palacePointIntensity: 95,
    windowEmissive: 1.95,
    lanternEmissive: 2.15,
    lanternSpriteOpacity: 0.62,
    bloomStrength: 0.36,
    bloomThreshold: 0.91,
    bloomRadius: 0.54,
    vignetteStrength: 0.42,
    vignetteTint: new THREE.Color('#050710'),
    warmGradeTint: new THREE.Color('#7ca8ff'),
    warmGradeAmount: 0.04,
    saturation: 1.1,
    waterfallColor: new THREE.Color('#9ec4f2'),
    waterfallOpacity: 0.32,
    rockColorTint: new THREE.Color('#6a7c9e'),
    distantRockTint: new THREE.Color('#283b5c'),
    foliageTint: new THREE.Color('#172f38'),
    nightFactor: 1.0,
    inkFactor: 0.0,
    atmosphere: {
      skyZenith: new THREE.Color('#040814'),
      skyMid: new THREE.Color('#0b1a38'),
      skyHorizon: new THREE.Color('#1a335c'),
      sunColor: new THREE.Color('#cbe4ff'),
      sunDir: new THREE.Vector3(0.68, 0.38, -0.62).normalize(),
      starIntensity: 1.0,
      cloudLightColor: new THREE.Color('#6386ba'),
      cloudShadowColor: new THREE.Color('#0d1629'),
      cloudRimColor: new THREE.Color('#b0d2fa'),
      cloudMistTint: new THREE.Color('#7296cc'),
      cloudPuffOpacity: 0.24,
      lanternGlow: 1.32,
      lanternScale: 1.05,
      godRayColor: new THREE.Color('#7db8f5'),
      godRayOpacity: 0.032,
      craneTint: new THREE.Color('#d8ecff'),
      moteColor: new THREE.Color('#ffc96b'),
    },
  },

  // 3. 青墨仙雾水墨 (Ethereal Song-dynasty mineral-blue & warm-ink mist — living 3D ink-and-gold scroll!)
  ink: {
    id: 'ink',
    exposure: 0.9,
    fogColor: new THREE.Color('#9eaeb2'),
    fogDensity: 0.0026,
    sunLightColor: new THREE.Color('#ede4d1'),
    sunLightIntensity: 2.15,
    sunLightPos: new THREE.Vector3(-82, 74, 42),
    fillLightColor: new THREE.Color('#6e95a0'),
    fillLightIntensity: 0.85,
    hemiSkyColor: new THREE.Color('#c2d0d4'),
    hemiGroundColor: new THREE.Color('#2c3e47'),
    hemiIntensity: 1.12,
    palacePointColor: new THREE.Color('#e8b762'),
    palacePointIntensity: 18,
    windowEmissive: 0.82,
    lanternEmissive: 1.15,
    lanternSpriteOpacity: 0.26,
    bloomStrength: 0.18,
    bloomThreshold: 0.94,
    bloomRadius: 0.42,
    vignetteStrength: 0.38,
    vignetteTint: new THREE.Color('#10181d'),
    warmGradeTint: new THREE.Color('#d4cfbe'),
    warmGradeAmount: 0.08,
    saturation: 0.68,
    waterfallColor: new THREE.Color('#dfe8e8'),
    waterfallOpacity: 0.54,
    rockColorTint: new THREE.Color('#5a747e'),
    distantRockTint: new THREE.Color('#5a7580'),
    foliageTint: new THREE.Color('#1d3d42'),
    nightFactor: 0.0,
    inkFactor: 1.0,
    atmosphere: {
      skyZenith: new THREE.Color('#4a6775'),
      skyMid: new THREE.Color('#869ca3'),
      skyHorizon: new THREE.Color('#cbc9bd'),
      sunColor: new THREE.Color('#dfd7c2'),
      sunDir: new THREE.Vector3(-0.78, 0.52, -0.35).normalize(),
      starIntensity: 0.0,
      cloudLightColor: new THREE.Color('#d5dad4'),
      cloudShadowColor: new THREE.Color('#48606b'),
      cloudRimColor: new THREE.Color('#ebeae0'),
      cloudMistTint: new THREE.Color('#cdd5d4'),
      cloudPuffOpacity: 0.38,
      lanternGlow: 0.72,
      lanternScale: 0.7,
      godRayColor: new THREE.Color('#dfd8c0'),
      godRayOpacity: 0.036,
      craneTint: new THREE.Color('#f7f6f0'),
      moteColor: new THREE.Color('#e2cb92'),
    },
  },
};

export function createBlendedMoodState(initial: MoodId): MoodPresetConfig {
  const src = MOOD_PRESETS[initial];
  return {
    id: src.id,
    exposure: src.exposure,
    fogColor: src.fogColor.clone(),
    fogDensity: src.fogDensity,
    sunLightColor: src.sunLightColor.clone(),
    sunLightIntensity: src.sunLightIntensity,
    sunLightPos: src.sunLightPos.clone(),
    fillLightColor: src.fillLightColor.clone(),
    fillLightIntensity: src.fillLightIntensity,
    hemiSkyColor: src.hemiSkyColor.clone(),
    hemiGroundColor: src.hemiGroundColor.clone(),
    hemiIntensity: src.hemiIntensity,
    palacePointColor: src.palacePointColor.clone(),
    palacePointIntensity: src.palacePointIntensity,
    windowEmissive: src.windowEmissive,
    lanternEmissive: src.lanternEmissive,
    lanternSpriteOpacity: src.lanternSpriteOpacity,
    bloomStrength: src.bloomStrength,
    bloomThreshold: src.bloomThreshold,
    bloomRadius: src.bloomRadius,
    vignetteStrength: src.vignetteStrength,
    vignetteTint: src.vignetteTint.clone(),
    warmGradeTint: src.warmGradeTint.clone(),
    warmGradeAmount: src.warmGradeAmount,
    saturation: src.saturation,
    waterfallColor: src.waterfallColor.clone(),
    waterfallOpacity: src.waterfallOpacity,
    rockColorTint: src.rockColorTint.clone(),
    distantRockTint: src.distantRockTint.clone(),
    foliageTint: src.foliageTint.clone(),
    nightFactor: src.nightFactor,
    inkFactor: src.inkFactor,
    atmosphere: {
      skyZenith: src.atmosphere.skyZenith.clone(),
      skyMid: src.atmosphere.skyMid.clone(),
      skyHorizon: src.atmosphere.skyHorizon.clone(),
      sunColor: src.atmosphere.sunColor.clone(),
      sunDir: src.atmosphere.sunDir.clone(),
      starIntensity: src.atmosphere.starIntensity,
      cloudLightColor: src.atmosphere.cloudLightColor.clone(),
      cloudShadowColor: src.atmosphere.cloudShadowColor.clone(),
      cloudRimColor: src.atmosphere.cloudRimColor.clone(),
      cloudMistTint: src.atmosphere.cloudMistTint.clone(),
      cloudPuffOpacity: src.atmosphere.cloudPuffOpacity,
      lanternGlow: src.atmosphere.lanternGlow,
      lanternScale: src.atmosphere.lanternScale,
      godRayColor: src.atmosphere.godRayColor.clone(),
      godRayOpacity: src.atmosphere.godRayOpacity,
      craneTint: src.atmosphere.craneTint.clone(),
      moteColor: src.atmosphere.moteColor.clone(),
    },
  };
}

export function lerpMoodState(cur: MoodPresetConfig, target: MoodPresetConfig, alpha: number): void {
  const t = THREE.MathUtils.clamp(alpha, 0, 1);
  cur.id = target.id;
  cur.exposure = THREE.MathUtils.lerp(cur.exposure, target.exposure, t);
  cur.fogColor.lerp(target.fogColor, t);
  cur.fogDensity = THREE.MathUtils.lerp(cur.fogDensity, target.fogDensity, t);
  cur.sunLightColor.lerp(target.sunLightColor, t);
  cur.sunLightIntensity = THREE.MathUtils.lerp(cur.sunLightIntensity, target.sunLightIntensity, t);
  cur.sunLightPos.lerp(target.sunLightPos, t);
  cur.fillLightColor.lerp(target.fillLightColor, t);
  cur.fillLightIntensity = THREE.MathUtils.lerp(cur.fillLightIntensity, target.fillLightIntensity, t);
  cur.hemiSkyColor.lerp(target.hemiSkyColor, t);
  cur.hemiGroundColor.lerp(target.hemiGroundColor, t);
  cur.hemiIntensity = THREE.MathUtils.lerp(cur.hemiIntensity, target.hemiIntensity, t);
  cur.palacePointColor.lerp(target.palacePointColor, t);
  cur.palacePointIntensity = THREE.MathUtils.lerp(cur.palacePointIntensity, target.palacePointIntensity, t);
  cur.windowEmissive = THREE.MathUtils.lerp(cur.windowEmissive, target.windowEmissive, t);
  cur.lanternEmissive = THREE.MathUtils.lerp(cur.lanternEmissive, target.lanternEmissive, t);
  cur.lanternSpriteOpacity = THREE.MathUtils.lerp(cur.lanternSpriteOpacity, target.lanternSpriteOpacity, t);
  cur.bloomStrength = THREE.MathUtils.lerp(cur.bloomStrength, target.bloomStrength, t);
  cur.bloomThreshold = THREE.MathUtils.lerp(cur.bloomThreshold, target.bloomThreshold, t);
  cur.bloomRadius = THREE.MathUtils.lerp(cur.bloomRadius, target.bloomRadius, t);
  cur.vignetteStrength = THREE.MathUtils.lerp(cur.vignetteStrength, target.vignetteStrength, t);
  cur.vignetteTint.lerp(target.vignetteTint, t);
  cur.warmGradeTint.lerp(target.warmGradeTint, t);
  cur.warmGradeAmount = THREE.MathUtils.lerp(cur.warmGradeAmount, target.warmGradeAmount, t);
  cur.saturation = THREE.MathUtils.lerp(cur.saturation, target.saturation, t);
  cur.waterfallColor.lerp(target.waterfallColor, t);
  cur.waterfallOpacity = THREE.MathUtils.lerp(cur.waterfallOpacity, target.waterfallOpacity, t);
  cur.rockColorTint.lerp(target.rockColorTint, t);
  cur.distantRockTint.lerp(target.distantRockTint, t);
  cur.foliageTint.lerp(target.foliageTint, t);
  cur.nightFactor = THREE.MathUtils.lerp(cur.nightFactor, target.nightFactor, t);
  cur.inkFactor = THREE.MathUtils.lerp(cur.inkFactor, target.inkFactor, t);

  const ca = cur.atmosphere;
  const ta = target.atmosphere;
  ca.skyZenith.lerp(ta.skyZenith, t);
  ca.skyMid.lerp(ta.skyMid, t);
  ca.skyHorizon.lerp(ta.skyHorizon, t);
  ca.sunColor.lerp(ta.sunColor, t);
  ca.sunDir.lerp(ta.sunDir, t).normalize();
  ca.starIntensity = THREE.MathUtils.lerp(ca.starIntensity, ta.starIntensity, t);
  ca.cloudLightColor.lerp(ta.cloudLightColor, t);
  ca.cloudShadowColor.lerp(ta.cloudShadowColor, t);
  ca.cloudRimColor.lerp(ta.cloudRimColor, t);
  ca.cloudMistTint.lerp(ta.cloudMistTint, t);
  ca.cloudPuffOpacity = THREE.MathUtils.lerp(ca.cloudPuffOpacity, ta.cloudPuffOpacity, t);
  ca.lanternGlow = THREE.MathUtils.lerp(ca.lanternGlow, ta.lanternGlow, t);
  ca.lanternScale = THREE.MathUtils.lerp(ca.lanternScale, ta.lanternScale, t);
  ca.godRayColor.lerp(ta.godRayColor, t);
  ca.godRayOpacity = THREE.MathUtils.lerp(ca.godRayOpacity, ta.godRayOpacity, t);
  ca.craneTint.lerp(ta.craneTint, t);
  ca.moteColor.lerp(ta.moteColor, t);
}
