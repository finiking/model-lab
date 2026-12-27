import * as THREE from 'three';
import type { WeatherMode } from './types';

export interface ClimateRig {
  skyMaterial: THREE.ShaderMaterial;
  moatMaterial: THREE.ShaderMaterial;
  sunLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  interiorLight: THREE.PointLight;
  lanternBounceLights: THREE.PointLight[];
  fog: THREE.FogExp2;
  applyClimate: (mode: WeatherMode, renderer: THREE.WebGLRenderer) => void;
  updateUniforms: (time: number, mode: WeatherMode, explodeProgress: number) => void;
}

/**
 * Generates a procedural studio + twilight architectural PMREM environment map
 * so golden glazed roof tiles, brass trim, and damp surfaces reflect rich light
 * with zero external HDRIs.
 */
export function buildProceduralPMREM(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Gradient sky sphere
  const domeGeo = new THREE.SphereGeometry(30, 32, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {},
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      void main() {
        float h = clamp(vPos.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 nadir = vec3(0.08, 0.09, 0.13);
        vec3 horizon = vec3(0.65, 0.46, 0.30);
        vec3 zenith = vec3(0.16, 0.25, 0.42);
        vec3 col = mix(nadir, horizon, smoothstep(0.28, 0.50, h));
        col = mix(col, zenith, smoothstep(0.50, 0.92, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Warm architectural key softbox panels for crisp golden tile specular catches
  const panelGeo = new THREE.PlaneGeometry(14, 7);
  const warmPanel = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.08, 0.72), side: THREE.DoubleSide })
  );
  warmPanel.position.set(16, 11, 14);
  warmPanel.lookAt(0, 0, 0);
  envScene.add(warmPanel);

  const coolPanel = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.78, 1.15), side: THREE.DoubleSide })
  );
  coolPanel.position.set(-16, 12, -12);
  coolPanel.lookAt(0, 0, 0);
  envScene.add(coolPanel);

  const topSoft = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 0.56, 0.78), side: THREE.DoubleSide })
  );
  topSoft.position.set(0, 22, 0);
  topSoft.rotation.x = Math.PI * 0.5;
  envScene.add(topSoft);

  const rt = pmrem.fromScene(envScene, 0.04);
  domeGeo.dispose();
  domeMat.dispose();
  panelGeo.dispose();
  pmrem.dispose();
  return rt.texture;
}

/**
 * Custom GLSL Atmospheric Palace Sky Dome
 * Strictly luminance-capped below bloom threshold to prevent whiteout!
 */
function createSkyDome(scene: THREE.Scene): THREE.ShaderMaterial {
  const skyGeo = new THREE.SphereGeometry(120, 48, 28);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#0a1326') },
      uMidColor: { value: new THREE.Color('#1c2d4b') },
      uHorizonColor: { value: new THREE.Color('#6b4744') },
      uGroundColor: { value: new THREE.Color('#0b1019') },
      uSunDir: { value: new THREE.Vector3(-0.68, 0.22, -0.70).normalize() },
      uSunGlowColor: { value: new THREE.Color('#c77a4a') },
      uSunGlowStrength: { value: 0.38 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlowColor;
      uniform float uSunGlowStrength;
      uniform float uTime;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = dir.y;

        // Smooth museum-grade atmospheric backdrop without harsh horizon black cut
        vec3 col = mix(uGroundColor, uHorizonColor, smoothstep(-0.42, 0.04, y));
        col = mix(col, uMidColor, smoothstep(0.03, 0.30, y));
        col = mix(col, uTopColor, smoothstep(0.26, 0.80, y));

        // Soft directional horizon glow behind the corner tower silhouette
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float broadGlow = pow(max(sunDot, 1e-5), 3.6) * 0.42;
        float tightGlow = pow(max(sunDot, 1e-5), 22.0) * 0.48;
        float horizonBand = exp(-abs(y - 0.04) * 5.2);
        col += uSunGlowColor * (broadGlow + tightGlow) * horizonBand * uSunGlowStrength;

        // Delicate high-altitude twilight cloud wisps
        float band = sin(dir.x * 7.0 + uTime * 0.04) * cos(dir.z * 6.0 - uTime * 0.03);
        float cloudMask = smoothstep(0.06, 0.34, y) * (1.0 - smoothstep(0.34, 0.68, y));
        col += uHorizonColor * (band * 0.5 + 0.5) * cloudMask * 0.055;

        // Strictly cap sky output well below selective bloom threshold (0.96)
        col = clamp(col, vec3(0.0), vec3(0.80));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);
  return skyMat;
}

/**
 * Custom GLSL Imperial Moat (筒子河) Shader
 * Renders animated ripples, raindrop rings, shoreline AO, and authentic
 * shimmering reflections of the Corner Tower's golden roofs, crimson walls & lanterns!
 */
export function createMoatMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWaterDeep: { value: new THREE.Color('#091522') },
      uWaterShallow: { value: new THREE.Color('#142a3c') },
      uSkyHorizon: { value: new THREE.Color('#5a3e40') },
      uSkyZenith: { value: new THREE.Color('#13223a') },
      uGoldRefl: { value: new THREE.Color('#e3a73b') },
      uCrimsonRefl: { value: new THREE.Color('#8e261c') },
      uLanternRefl: { value: new THREE.Color('#ffaa42') },
      uSunDir: { value: new THREE.Vector3(0.65, 0.38, 0.65).normalize() },
      uRainIntensity: { value: 0.0 },
      uSnowIntensity: { value: 1.0 },
      uReflStrength: { value: 0.92 },
      uExplodeProgress: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uWaterDeep;
      uniform vec3 uWaterShallow;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSkyZenith;
      uniform vec3 uGoldRefl;
      uniform vec3 uCrimsonRefl;
      uniform vec3 uLanternRefl;
      uniform vec3 uSunDir;
      uniform float uRainIntensity;
      uniform float uSnowIntensity;
      uniform float uReflStrength;
      uniform float uExplodeProgress;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      // Concentric expanding raindrop & snowfall water rings
      vec2 computeRippleNormal(vec2 pos, float t, float density) {
        vec2 n = vec2(0.0);
        if (density <= 0.01) return n;
        vec2 scaled = pos * 1.15;
        vec2 cell = floor(scaled);
        vec2 local = fract(scaled);
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = cell + vec2(float(i), float(j));
            float h = hash21(g);
            float phase = fract(t * (0.48 + h * 0.32) + h * 6.2831);
            vec2 center = vec2(hash21(g + 17.3), hash21(g + 31.7));
            vec2 diff = (vec2(float(i), float(j)) + center) - local;
            float dist = max(length(diff), 1e-4);
            float radius = phase * 0.85;
            float ring = sin((dist - radius) * 34.0) * exp(-abs(dist - radius) * 14.0) * (1.0 - phase);
            float fade = smoothstep(0.85, 0.05, dist);
            n += (diff / dist) * ring * fade * density;
          }
        }
        return n;
      }

      void main() {
        vec2 p = vWorldPos.xz;

        // Multi-directional crisp liquid ripples on the Imperial Moat (筒子河)
        float w1 = sin(p.x * 3.2 + p.y * 1.4 + uTime * 1.15) * 0.45;
        float w2 = cos(p.y * 3.7 - p.x * 1.2 - uTime * 0.98) * 0.42;
        float w3 = sin((p.x - p.y) * 6.4 + uTime * 1.65) * 0.28;
        float w4 = cos((p.x + p.y) * 9.5 - uTime * 1.45) * 0.18;
        float w5 = sin(p.x * 13.0 - p.y * 11.0 + uTime * 2.1) * 0.10;

        vec2 grad = vec2(
          (w1 + w3 * 0.8 + w4 * 0.6 + w5) * 0.058,
          (w2 - w3 * 0.8 + w4 * 0.6 - w5) * 0.058
        );

        // Active concentric raindrop rings (crisp in rain, subtle snow-melt ripples in snow)
        float dropStrength = uRainIntensity * 0.38 + uSnowIntensity * 0.07;
        vec2 rainGrad = computeRippleNormal(p, uTime, dropStrength);
        grad += rainGrad;

        vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = max(dot(N, V), 0.04);

        // Realistic Schlick Fresnel for dark glassy palace moat water
        float fresnel = 0.06 + 0.72 * pow(max(1.0 - NdotV, 1e-5), 3.4);

        // Sky reflection
        vec3 R = reflect(-V, N);
        float ry = clamp(R.y, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon * 0.72, uSkyZenith * 0.85, pow(max(ry, 1e-5), 0.55));

        // Distance from corner tower bastion walls (bastion occupies [-4.95, +4.95]^2)
        float dx = max(abs(p.x) - 4.92, 0.0);
        float dz = max(abs(p.y) - 4.92, 0.0);
        float wallDist = max(length(vec2(dx, dz)), 1e-4);

        // Liquid-warped reflection coordinates mirroring the Corner Tower along the view axis!
        vec2 viewFlat = normalize(vec2(cameraPosition.x, cameraPosition.z));
        vec2 perpFlat = vec2(-viewFlat.y, viewFlat.x);
        vec2 rp = p + N.xz * 2.1;

        // Project onto reflection axis behind the tower relative to camera
        float along = dot(rp, viewFlat);
        float across = abs(dot(rp, perpFlat));

        // 1. Deep crimson rampart reflection hugging the bastion waterline
        float crimsonBand = exp(-wallDist * 0.85) * smoothstep(-2.0, 4.5, along);

        // 2. White marble balustrade ribbon shimmering gently outside crimson reflection
        float marbleBand = exp(-pow(max(abs(wallDist - 1.55), 1e-4) * 2.4, 2.0))
                         * smoothstep(5.2, 1.2, across);

        // 3. Sculpted pagoda-tiered golden glazed roof reflection (3 tapered silhouette bands!)
        float roofSpread = 1.0 + uExplodeProgress * 0.22;
        float tier1 = exp(-pow(max(abs(wallDist - 2.65 * roofSpread), 1e-4) * 1.45, 2.0)) * smoothstep(4.6, 1.8, across);
        float tier2 = exp(-pow(max(abs(wallDist - 4.10 * roofSpread), 1e-4) * 1.55, 2.0)) * smoothstep(3.6, 1.2, across);
        float tier3 = exp(-pow(max(abs(wallDist - 5.45 * roofSpread), 1e-4) * 1.75, 2.0)) * smoothstep(2.4, 0.6, across);
        // Break roof reflection cleanly with water wave shimmer lines!
        float shimmerMod = 0.68 + 0.32 * sin(along * 7.5 + N.x * 16.0 - uTime * 1.6);
        float goldMask = clamp((tier1 * 0.95 + tier2 * 0.78 + tier3 * 0.62) * shimmerMod, 0.0, 1.0);
        goldMask *= smoothstep(1.5, 5.2, along);

        // 4. Shimmering warm golden-crimson palace lantern reflection columns dancing on dark water
        float lanternStreak = 0.0;
        for (int k = 0; k < 6; k++) {
          float offsetAcross = (-2.6 + float(k) * 1.04);
          vec2 lPos = viewFlat * (7.2 + mod(float(k), 2.0) * 1.35) + perpFlat * offsetAcross;
          vec2 d = rp - lPos;
          float dAcross = abs(dot(d, perpFlat));
          float dAlong = abs(dot(d, viewFlat));
          float colGlow = exp(-dAcross * 3.8) * exp(-dAlong * 0.72);
          float pulse = 0.76 + 0.24 * sin(uTime * 2.8 + float(k) * 1.8 + along * 5.0);
          lanternStreak += colGlow * pulse;
        }
        // Subtle reflections from the two riverside stone lanterns at (9.95, -0.85) and (-0.85, 9.95)
        float stoneL1 = exp(-length(rp - vec2(9.1, -0.85)) * 1.35);
        float stoneL2 = exp(-length(rp - vec2(-0.85, 9.1)) * 1.35);
        lanternStreak += (stoneL1 + stoneL2) * 0.85;

        // Compose dark glossy Imperial Moat reflection
        vec3 reflCol = skyRefl;
        reflCol = mix(reflCol, uCrimsonRefl * 0.72, clamp(crimsonBand * 0.55, 0.0, 0.58));
        reflCol = mix(reflCol, vec3(0.68, 0.66, 0.64), marbleBand * 0.22);
        reflCol = mix(reflCol, uGoldRefl * 0.92, goldMask * 0.58 * uReflStrength);
        reflCol += uLanternRefl * clamp(lanternStreak, 0.0, 1.25) * 0.44 * uReflStrength;

        // Crisp water ripple specular glints + bright silver raindrop ring highlights
        vec3 H = normalize(normalize(uSunDir) + V);
        float spec = pow(max(dot(N, H), 1e-5), 110.0);
        reflCol += mix(uSkyHorizon, vec3(1.0, 0.86, 0.62), 0.55) * spec * 0.45;
        float rainSparkle = clamp(length(rainGrad) * 2.2, 0.0, 1.0) * uRainIntensity;
        reflCol += vec3(0.45, 0.62, 0.82) * rainSparkle * 0.38;

        // Deep jade-indigo dark palace moat water body
        float bankEdge = min(min(11.35 - p.x, 11.35 - p.y), wallDist);
        float shallowMask = smoothstep(2.2, 0.0, bankEdge);
        vec3 waterBody = mix(uWaterDeep, uWaterShallow, shallowMask * 0.45);

        vec3 finalCol = mix(waterBody, reflCol, clamp(fresnel * 0.86 + goldMask * 0.25 + lanternStreak * 0.22, 0.16, 0.88));

        // Shoreline ambient occlusion shadow right where masonry meets water
        float edgeAO = smoothstep(0.0, 0.58, wallDist);
        finalCol *= mix(0.42, 1.0, edgeAO);

        // Delicate rim frost ice along embankment in snow climate
        float frostEdge = (1.0 - smoothstep(0.0, 0.30, bankEdge)) * uSnowIntensity;
        finalCol = mix(finalCol, vec3(0.52, 0.62, 0.74), frostEdge * 0.30);

        // Strictly cap water radiance below selective bloom threshold (0.96)
        finalCol = clamp(finalCol, vec3(0.0), vec3(0.84));
        gl_FragColor = vec4(finalCol, 0.98);
      }
    `,
    transparent: true,
  });
}

/**
 * Sets up the 3-climate Beijing Palace Lighting Rig, Sky Dome & Moat Material.
 */
export function createEnvironmentRig(scene: THREE.Scene, renderer: THREE.WebGLRenderer): ClimateRig {
  scene.environment = buildProceduralPMREM(renderer);

  const skyMaterial = createSkyDome(scene);
  const moatMaterial = createMoatMaterial();

  const fog = new THREE.FogExp2('#152035', 0.0085);
  scene.fog = fog;

  // Primary directional light with crisp 2048px shadows fitted tightly around the Corner Tower
  const sunLight = new THREE.DirectionalLight('#ffd8b0', 1.85);
  sunLight.position.set(16, 19, 13);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 58;
  sunLight.shadow.camera.left = -15;
  sunLight.shadow.camera.right = 15;
  sunLight.shadow.camera.top = 18;
  sunLight.shadow.camera.bottom = -12;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  // Cool architectural fill light to sculpt white marble & shadow planes
  const fillLight = new THREE.DirectionalLight('#88aee0', 0.95);
  fillLight.position.set(-14, 13, -10);
  scene.add(fillLight);

  // Warm-amber architectural rim light behind the silhouette for dramatic flying-eave edges
  const rimLight = new THREE.DirectionalLight('#e8995c', 0.85);
  rimLight.position.set(-12, 8, -16);
  scene.add(rimLight);

  const hemiLight = new THREE.HemisphereLight('#8faad0', '#2b1d17', 0.68);
  scene.add(hemiLight);

  // Warm palace core interior glow light radiating through lattice doors & into timber truss
  const interiorLight = new THREE.PointLight('#ffaa42', 12, 11, 1.7);
  interiorLight.position.set(0, 4.4, 0);
  scene.add(interiorLight);

  // 4 warm corner eaves lantern bounce lights illuminating Dougong & Hexi painted beams
  const lanternBounceLights: THREE.PointLight[] = [];
  const bounceCoords: [number, number, number][] = [
    [3.1, 4.9, 1.8],
    [1.8, 4.9, 3.1],
    [-2.8, 4.9, 2.2],
    [2.2, 4.9, -2.8],
  ];
  for (const [bx, by, bz] of bounceCoords) {
    const pt = new THREE.PointLight('#ff9d3b', 4.2, 7.5, 1.8);
    pt.position.set(bx, by, bz);
    scene.add(pt);
    lanternBounceLights.push(pt);
  }

  const applyClimate = (mode: WeatherMode, targetRenderer: THREE.WebGLRenderer) => {
    if (mode === 'snow') {
      // 紫禁飞雪 — Deep indigo-amber Beijing twilight snow, zero whiteout!
      skyMaterial.uniforms.uTopColor.value.set('#0a1328');
      skyMaterial.uniforms.uMidColor.value.set('#1c2d4d');
      skyMaterial.uniforms.uHorizonColor.value.set('#6d4949');
      skyMaterial.uniforms.uGroundColor.value.set('#0b101b');
      skyMaterial.uniforms.uSunDir.value.set(-0.62, 0.16, -0.76).normalize();
      skyMaterial.uniforms.uSunGlowColor.value.set('#cc7f54');
      skyMaterial.uniforms.uSunGlowStrength.value = 0.42;

      fog.color.set('#182339');
      fog.density = 0.0088;

      sunLight.color.set('#ffd7b2');
      sunLight.intensity = 1.65;
      sunLight.position.set(15, 18, 12);

      fillLight.color.set('#84a9dc');
      fillLight.intensity = 0.92;
      rimLight.color.set('#e08a58');
      rimLight.intensity = 0.82;
      hemiLight.color.set('#8da9d2');
      hemiLight.groundColor.set('#2c1d18');
      hemiLight.intensity = 0.66;

      interiorLight.intensity = 14.0;
      for (const pt of lanternBounceLights) pt.intensity = 4.6;

      moatMaterial.uniforms.uWaterDeep.value.set('#081322');
      moatMaterial.uniforms.uWaterShallow.value.set('#162a40');
      moatMaterial.uniforms.uSkyHorizon.value.set('#5e4347');
      moatMaterial.uniforms.uSkyZenith.value.set('#14233e');
      moatMaterial.uniforms.uGoldRefl.value.set('#e5ab42');
      moatMaterial.uniforms.uCrimsonRefl.value.set('#8f271d');
      moatMaterial.uniforms.uLanternRefl.value.set('#ffaa42');
      moatMaterial.uniforms.uRainIntensity.value = 0.0;
      moatMaterial.uniforms.uSnowIntensity.value = 1.0;
      moatMaterial.uniforms.uReflStrength.value = 0.92;
      targetRenderer.toneMappingExposure = 0.98;
    } else if (mode === 'sunset') {
      // 暮色金顶 — Warm amber-vermilion imperial golden sunset
      skyMaterial.uniforms.uTopColor.value.set('#162448');
      skyMaterial.uniforms.uMidColor.value.set('#6e3a42');
      skyMaterial.uniforms.uHorizonColor.value.set('#c46d3b');
      skyMaterial.uniforms.uGroundColor.value.set('#1b1114');
      skyMaterial.uniforms.uSunDir.value.set(-0.74, 0.14, -0.65).normalize();
      skyMaterial.uniforms.uSunGlowColor.value.set('#e0944a');
      skyMaterial.uniforms.uSunGlowStrength.value = 0.72;

      fog.color.set('#382328');
      fog.density = 0.0072;

      sunLight.color.set('#ffb868');
      sunLight.intensity = 2.65;
      sunLight.position.set(19, 12.5, 9.5);

      fillLight.color.set('#7b8fc2');
      fillLight.intensity = 0.78;
      rimLight.color.set('#ff9b48');
      rimLight.intensity = 1.25;
      hemiLight.color.set('#c9956b');
      hemiLight.groundColor.set('#381d14');
      hemiLight.intensity = 0.68;

      interiorLight.intensity = 9.5;
      for (const pt of lanternBounceLights) pt.intensity = 3.2;

      moatMaterial.uniforms.uWaterDeep.value.set('#121826');
      moatMaterial.uniforms.uWaterShallow.value.set('#282430');
      moatMaterial.uniforms.uSkyHorizon.value.set('#b8683b');
      moatMaterial.uniforms.uSkyZenith.value.set('#223052');
      moatMaterial.uniforms.uGoldRefl.value.set('#f4b644');
      moatMaterial.uniforms.uCrimsonRefl.value.set('#a52e1e');
      moatMaterial.uniforms.uLanternRefl.value.set('#ffba52');
      moatMaterial.uniforms.uRainIntensity.value = 0.0;
      moatMaterial.uniforms.uSnowIntensity.value = 0.0;
      moatMaterial.uniforms.uReflStrength.value = 1.05;
      targetRenderer.toneMappingExposure = 1.02;
    } else {
      // 宫灯夜雨 — Moody silver rainy night with warm glowing palace lanterns
      skyMaterial.uniforms.uTopColor.value.set('#050a14');
      skyMaterial.uniforms.uMidColor.value.set('#101d31');
      skyMaterial.uniforms.uHorizonColor.value.set('#1f3045');
      skyMaterial.uniforms.uGroundColor.value.set('#060a10');
      skyMaterial.uniforms.uSunDir.value.set(-0.45, 0.36, -0.82).normalize();
      skyMaterial.uniforms.uSunGlowColor.value.set('#567ca8');
      skyMaterial.uniforms.uSunGlowStrength.value = 0.28;

      fog.color.set('#0d1625');
      fog.density = 0.0115;

      sunLight.color.set('#9ec2ee');
      sunLight.intensity = 1.22;
      sunLight.position.set(12, 20, 14);

      fillLight.color.set('#5e83b5');
      fillLight.intensity = 0.72;
      rimLight.color.set('#6b95c9');
      rimLight.intensity = 0.78;
      hemiLight.color.set('#5f7fa8');
      hemiLight.groundColor.set('#1a1412');
      hemiLight.intensity = 0.56;

      interiorLight.intensity = 19.5;
      for (const pt of lanternBounceLights) pt.intensity = 7.4;

      moatMaterial.uniforms.uWaterDeep.value.set('#050d17');
      moatMaterial.uniforms.uWaterShallow.value.set('#0f1f30');
      moatMaterial.uniforms.uSkyHorizon.value.set('#22354a');
      moatMaterial.uniforms.uSkyZenith.value.set('#091322');
      moatMaterial.uniforms.uGoldRefl.value.set('#d89c36');
      moatMaterial.uniforms.uCrimsonRefl.value.set('#802018');
      moatMaterial.uniforms.uLanternRefl.value.set('#ffb046');
      moatMaterial.uniforms.uRainIntensity.value = 1.0;
      moatMaterial.uniforms.uSnowIntensity.value = 0.0;
      moatMaterial.uniforms.uReflStrength.value = 1.12;
      targetRenderer.toneMappingExposure = 1.03;
    }
  };

  const updateUniforms = (time: number, mode: WeatherMode, explodeProgress: number) => {
    skyMaterial.uniforms.uTime.value = time;
    moatMaterial.uniforms.uTime.value = time;
    moatMaterial.uniforms.uExplodeProgress.value = explodeProgress;

    // Gentle living palace lantern flicker
    const baseBounce = mode === 'rain' ? 7.4 : mode === 'snow' ? 4.6 : 3.2;
    const baseCore = mode === 'rain' ? 19.5 : mode === 'snow' ? 14.0 : 9.5;
    interiorLight.intensity = baseCore * (0.95 + 0.05 * Math.sin(time * 2.1));
    for (let i = 0; i < lanternBounceLights.length; i++) {
      lanternBounceLights[i].intensity =
        baseBounce * (0.92 + 0.08 * Math.sin(time * 2.6 + i * 1.7));
    }
  };

  return {
    skyMaterial,
    moatMaterial,
    sunLight,
    fillLight,
    rimLight,
    hemiLight,
    interiorLight,
    lanternBounceLights,
    fog,
    applyClimate,
    updateUniforms,
  };
}
