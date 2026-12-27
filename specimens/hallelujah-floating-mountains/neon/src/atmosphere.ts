import * as THREE from 'three';
import { PostPipeline } from './postprocessing';
import { MoodId, SharedUniforms } from './types';

interface MoodPreset {
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  keyIntensity: number;
  fillDir: THREE.Vector3;
  fillColor: THREE.Color;
  fillIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  biolumeIntensity: number;
  nightMix: number;
  sunsetMix: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  godRayStrength: number;
  godRayColor: THREE.Color;
}

const MOOD_PRESETS: Record<MoodId, MoodPreset> = {
  morning: {
    sunDir: new THREE.Vector3(0.56, 0.34, -0.75).normalize(),
    sunColor: new THREE.Color('#ffdca0'),
    keyIntensity: 3.35,
    fillDir: new THREE.Vector3(-0.62, -0.22, 0.75).normalize(),
    fillColor: new THREE.Color('#80d4e8'),
    fillIntensity: 1.12,
    hemiSky: new THREE.Color('#8ed8ea'),
    hemiGround: new THREE.Color('#d2bd94'),
    hemiIntensity: 1.05,
    fogColor: new THREE.Color('#86bcc8'),
    fogDensity: 0.00155,
    biolumeIntensity: 0.015,
    nightMix: 0.0,
    sunsetMix: 0.0,
    exposure: 1.03,
    bloomStrength: 0.28,
    bloomThreshold: 0.92,
    godRayStrength: 0.18,
    godRayColor: new THREE.Color('#ffda92'),
  },
  night: {
    sunDir: new THREE.Vector3(-0.42, 0.56, -0.71).normalize(),
    sunColor: new THREE.Color('#5ca8f8'),
    keyIntensity: 1.02,
    fillDir: new THREE.Vector3(0.45, -0.58, 0.68).normalize(),
    fillColor: new THREE.Color('#6454e8'),
    fillIntensity: 0.68,
    hemiSky: new THREE.Color('#132d58'),
    hemiGround: new THREE.Color('#0c2742'),
    hemiIntensity: 0.58,
    fogColor: new THREE.Color('#061126'),
    fogDensity: 0.00195,
    biolumeIntensity: 1.12,
    nightMix: 1.0,
    sunsetMix: 0.0,
    exposure: 1.06,
    bloomStrength: 0.44,
    bloomThreshold: 0.92,
    godRayStrength: 0.12,
    godRayColor: new THREE.Color('#4ebeff'),
  },
  sunset: {
    sunDir: new THREE.Vector3(0.68, 0.14, -0.72).normalize(),
    sunColor: new THREE.Color('#ff8e45'),
    keyIntensity: 3.45,
    fillDir: new THREE.Vector3(0.18, -0.82, 0.54).normalize(),
    fillColor: new THREE.Color('#ff5d38'),
    fillIntensity: 1.08,
    hemiSky: new THREE.Color('#924066'),
    hemiGround: new THREE.Color('#d46c38'),
    hemiIntensity: 0.96,
    fogColor: new THREE.Color('#8c4f4d'),
    fogDensity: 0.00182,
    biolumeIntensity: 0.015,
    nightMix: 0.0,
    sunsetMix: 1.0,
    exposure: 1.04,
    bloomStrength: 0.36,
    bloomThreshold: 0.91,
    godRayStrength: 0.30,
    godRayColor: new THREE.Color('#ff9648'),
  },
};

export interface AtmosphereController {
  setTargetMood: (mood: MoodId, immediate?: boolean) => void;
  getMood: () => MoodId;
  update: (dt: number) => void;
}

export function createAtmosphereController(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  post: PostPipeline,
  shared: SharedUniforms
): AtmosphereController {
  // Primary sunlight / moonlight directional key with crisp PCF shadows
  const keyLight = new THREE.DirectionalLight('#ffdca0', 3.15);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 20;
  keyLight.shadow.camera.far = 360;
  const shadowSpan = 115;
  keyLight.shadow.camera.left = -shadowSpan;
  keyLight.shadow.camera.right = shadowSpan;
  keyLight.shadow.camera.top = shadowSpan;
  keyLight.shadow.camera.bottom = -shadowSpan;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.04;
  scene.add(keyLight);
  scene.add(keyLight.target);
  keyLight.target.position.set(0, 12, -10);

  // Secondary atmospheric bounce / underside cloud-glow directional fill
  const fillLight = new THREE.DirectionalLight('#84d6e8', 1.05);
  scene.add(fillLight);

  // Broad sky/cloud hemisphere ambience
  const hemiLight = new THREE.HemisphereLight('#92dce8', '#d2c09a', 1.18);
  scene.add(hemiLight);

  // Subtle central bioluminescent point glow nestled inside the Hero Arch portal for night & Pulse Tide
  const archBioLight = new THREE.PointLight('#4ec6ff', 0.0, 95, 1.5);
  archBioLight.position.set(0, 18, 4);
  scene.add(archBioLight);

  const fog = new THREE.FogExp2('#95c4ca', 0.00215);
  scene.fog = fog;

  let targetMood: MoodId = 'morning';

  // Live interpolated state cloned from morning
  const cur: MoodPreset = {
    sunDir: MOOD_PRESETS.morning.sunDir.clone(),
    sunColor: MOOD_PRESETS.morning.sunColor.clone(),
    keyIntensity: MOOD_PRESETS.morning.keyIntensity,
    fillDir: MOOD_PRESETS.morning.fillDir.clone(),
    fillColor: MOOD_PRESETS.morning.fillColor.clone(),
    fillIntensity: MOOD_PRESETS.morning.fillIntensity,
    hemiSky: MOOD_PRESETS.morning.hemiSky.clone(),
    hemiGround: MOOD_PRESETS.morning.hemiGround.clone(),
    hemiIntensity: MOOD_PRESETS.morning.hemiIntensity,
    fogColor: MOOD_PRESETS.morning.fogColor.clone(),
    fogDensity: MOOD_PRESETS.morning.fogDensity,
    biolumeIntensity: MOOD_PRESETS.morning.biolumeIntensity,
    nightMix: MOOD_PRESETS.morning.nightMix,
    sunsetMix: MOOD_PRESETS.morning.sunsetMix,
    exposure: MOOD_PRESETS.morning.exposure,
    bloomStrength: MOOD_PRESETS.morning.bloomStrength,
    bloomThreshold: MOOD_PRESETS.morning.bloomThreshold,
    godRayStrength: MOOD_PRESETS.morning.godRayStrength,
    godRayColor: MOOD_PRESETS.morning.godRayColor.clone(),
  };

  const applyToScene = () => {
    cur.sunDir.normalize();
    cur.fillDir.normalize();

    keyLight.position.copy(cur.sunDir).multiplyScalar(175).add(new THREE.Vector3(0, 12, -10));
    keyLight.color.copy(cur.sunColor);
    keyLight.intensity = cur.keyIntensity;

    fillLight.position.copy(cur.fillDir).multiplyScalar(140);
    fillLight.color.copy(cur.fillColor);
    fillLight.intensity = cur.fillIntensity;

    hemiLight.color.copy(cur.hemiSky);
    hemiLight.groundColor.copy(cur.hemiGround);
    hemiLight.intensity = cur.hemiIntensity;

    fog.color.copy(cur.fogColor);
    fog.density = cur.fogDensity;

    // Shared shader uniforms
    shared.uSunDir.value.copy(cur.sunDir);
    shared.uSunColor.value.copy(cur.sunColor);
    shared.uFogColor.value.copy(cur.fogColor);
    shared.uAmbientTint.value.copy(cur.hemiSky);
    shared.uBiolumeIntensity.value = cur.biolumeIntensity;
    shared.uNightMix.value = cur.nightMix;
    shared.uSunsetMix.value = cur.sunsetMix;

    // Arch portal dynamic bioluminescent point glow (restrained, never washes out arch rock)
    const pulseLift = shared.uPulseStrength.value * 14.0;
    archBioLight.intensity = cur.nightMix * 10.0 + pulseLift;
    archBioLight.color.lerpColors(
      new THREE.Color('#4ec6ff'),
      new THREE.Color('#b07cff'),
      0.35 + 0.35 * Math.sin(shared.uTime.value * 0.9)
    );

    // Renderer & post-processing parameters
    renderer.toneMappingExposure = cur.exposure;
    post.bloomPass.strength = cur.bloomStrength + shared.uPulseStrength.value * 0.09;
    post.bloomPass.threshold = Math.max(0.90, cur.bloomThreshold);
    post.atmospherePass.uniforms.uGodRayStrength.value = cur.godRayStrength;
    post.atmospherePass.uniforms.uGodRayColor.value.copy(cur.godRayColor);
  };

  const snapToMood = (mood: MoodId) => {
    const p = MOOD_PRESETS[mood];
    cur.sunDir.copy(p.sunDir);
    cur.sunColor.copy(p.sunColor);
    cur.keyIntensity = p.keyIntensity;
    cur.fillDir.copy(p.fillDir);
    cur.fillColor.copy(p.fillColor);
    cur.fillIntensity = p.fillIntensity;
    cur.hemiSky.copy(p.hemiSky);
    cur.hemiGround.copy(p.hemiGround);
    cur.hemiIntensity = p.hemiIntensity;
    cur.fogColor.copy(p.fogColor);
    cur.fogDensity = p.fogDensity;
    cur.biolumeIntensity = p.biolumeIntensity;
    cur.nightMix = p.nightMix;
    cur.sunsetMix = p.sunsetMix;
    cur.exposure = p.exposure;
    cur.bloomStrength = p.bloomStrength;
    cur.bloomThreshold = p.bloomThreshold;
    cur.godRayStrength = p.godRayStrength;
    cur.godRayColor.copy(p.godRayColor);
    applyToScene();
  };

  const setTargetMood = (mood: MoodId, immediate = false) => {
    targetMood = mood;
    if (immediate) {
      snapToMood(mood);
    }
  };

  const update = (dt: number) => {
    const p = MOOD_PRESETS[targetMood];
    const alpha = 1.0 - Math.exp(-Math.max(0, dt) * 3.2);

    cur.sunDir.lerp(p.sunDir, alpha).normalize();
    cur.sunColor.lerp(p.sunColor, alpha);
    cur.keyIntensity = THREE.MathUtils.lerp(cur.keyIntensity, p.keyIntensity, alpha);
    cur.fillDir.lerp(p.fillDir, alpha).normalize();
    cur.fillColor.lerp(p.fillColor, alpha);
    cur.fillIntensity = THREE.MathUtils.lerp(cur.fillIntensity, p.fillIntensity, alpha);
    cur.hemiSky.lerp(p.hemiSky, alpha);
    cur.hemiGround.lerp(p.hemiGround, alpha);
    cur.hemiIntensity = THREE.MathUtils.lerp(cur.hemiIntensity, p.hemiIntensity, alpha);
    cur.fogColor.lerp(p.fogColor, alpha);
    cur.fogDensity = THREE.MathUtils.lerp(cur.fogDensity, p.fogDensity, alpha);
    cur.biolumeIntensity = THREE.MathUtils.lerp(cur.biolumeIntensity, p.biolumeIntensity, alpha);
    cur.nightMix = THREE.MathUtils.lerp(cur.nightMix, p.nightMix, alpha);
    cur.sunsetMix = THREE.MathUtils.lerp(cur.sunsetMix, p.sunsetMix, alpha);
    cur.exposure = THREE.MathUtils.lerp(cur.exposure, p.exposure, alpha);
    cur.bloomStrength = THREE.MathUtils.lerp(cur.bloomStrength, p.bloomStrength, alpha);
    cur.bloomThreshold = THREE.MathUtils.lerp(cur.bloomThreshold, p.bloomThreshold, alpha);
    cur.godRayStrength = THREE.MathUtils.lerp(cur.godRayStrength, p.godRayStrength, alpha);
    cur.godRayColor.lerp(p.godRayColor, alpha);

    applyToScene();
  };

  snapToMood('morning');

  return {
    setTargetMood,
    getMood: () => targetMood,
    update,
  };
}
