import * as THREE from 'three';
import {
  createBackMuralTexture,
  createCaissonTexture,
  createCutawayStrataTexture,
  createLatticeWindowTexture,
  createPaintedBeamTexture,
  createPoplarLeafTexture,
  createSandRippleTextures,
  createSandstoneTextures,
  createSideMuralTexture,
  createWalnutTexture,
} from './textures';

export interface MaterialBank {
  sandstone: THREE.MeshStandardMaterial;
  cutawayStrata: THREE.MeshStandardMaterial;
  desertSand: THREE.MeshStandardMaterial;
  courtyardStone: THREE.MeshStandardMaterial;
  walnutPlinth: THREE.MeshStandardMaterial;
  brushedBrass: THREE.MeshStandardMaterial;
  vermilionWood: THREE.MeshStandardMaterial;
  ochreTimber: THREE.MeshStandardMaterial;
  darkTimber: THREE.MeshStandardMaterial;
  paintedBeam: THREE.MeshStandardMaterial;
  roofTile: THREE.MeshStandardMaterial;
  gildedBronze: THREE.MeshStandardMaterial;
  latticeWindow: THREE.MeshStandardMaterial;
  backMural: THREE.MeshStandardMaterial;
  sideMural: THREE.MeshStandardMaterial;
  caissonMural: THREE.MeshStandardMaterial;
  buddhaSkin: THREE.MeshStandardMaterial;
  buddhaRobeCrimson: THREE.MeshStandardMaterial;
  buddhaRobeAzurite: THREE.MeshStandardMaterial;
  buddhaHair: THREE.MeshStandardMaterial;
  lotusStone: THREE.MeshStandardMaterial;
  snowCap: THREE.MeshStandardMaterial;
  poplarBark: THREE.MeshStandardMaterial;
  poplarLeaf: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  butterLampGlow: THREE.MeshStandardMaterial;
  skyShader: THREE.ShaderMaterial;
  oasisWaterShader: THREE.ShaderMaterial;
  sunbeamShader: THREE.ShaderMaterial;
}

export function createMaterialBank(): MaterialBank {
  const sandstoneTex = createSandstoneTextures();
  const cutawayTex = createCutawayStrataTexture();
  const sandTex = createSandRippleTextures();
  const walnutTex = createWalnutTexture();
  const paintedBeamTex = createPaintedBeamTexture();
  const latticeTex = createLatticeWindowTexture();
  const backMuralTex = createBackMuralTexture();
  const sideMuralTex = createSideMuralTexture();
  const caissonTex = createCaissonTexture();
  const poplarLeafTex = createPoplarLeafTexture();

  const sandstone = new THREE.MeshStandardMaterial({
    map: sandstoneTex.color,
    bumpMap: sandstoneTex.bump,
    bumpScale: 0.42,
    color: new THREE.Color('#d8a674'),
    roughness: 0.88,
    metalness: 0.02,
  });

  const cutawayStrata = new THREE.MeshStandardMaterial({
    map: cutawayTex,
    color: new THREE.Color('#c89361'),
    roughness: 0.82,
    metalness: 0.04,
  });

  const desertSand = new THREE.MeshStandardMaterial({
    map: sandTex.color,
    bumpMap: sandTex.bump,
    bumpScale: 0.25,
    color: new THREE.Color('#ddb178'),
    roughness: 0.9,
    metalness: 0.0,
  });

  const courtyardStone = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9e886d'),
    roughness: 0.86,
    metalness: 0.03,
  });

  const walnutPlinth = new THREE.MeshStandardMaterial({
    map: walnutTex,
    color: new THREE.Color('#3b281c'),
    roughness: 0.48,
    metalness: 0.08,
  });

  const brushedBrass = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfa358'),
    roughness: 0.34,
    metalness: 0.82,
  });

  const vermilionWood = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9c3322'),
    roughness: 0.62,
    metalness: 0.04,
  });

  const ochreTimber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8c5a33'),
    roughness: 0.72,
    metalness: 0.03,
  });

  const darkTimber = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a2f1e'),
    roughness: 0.74,
    metalness: 0.04,
  });

  const paintedBeam = new THREE.MeshStandardMaterial({
    map: paintedBeamTex,
    color: new THREE.Color('#e3ccb0'),
    roughness: 0.64,
    metalness: 0.06,
  });

  const roofTile = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2c3d46'),
    roughness: 0.56,
    metalness: 0.14,
  });

  const gildedBronze = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e2b352'),
    emissive: new THREE.Color('#5a390e'),
    emissiveIntensity: 0.22,
    roughness: 0.28,
    metalness: 0.86,
  });

  const latticeWindow = new THREE.MeshStandardMaterial({
    map: latticeTex,
    color: new THREE.Color('#f4d29a'),
    emissive: new THREE.Color('#e3973c'),
    emissiveMap: latticeTex,
    emissiveIntensity: 0.55,
    roughness: 0.55,
    metalness: 0.02,
  });

  const backMural = new THREE.MeshStandardMaterial({
    map: backMuralTex,
    color: new THREE.Color('#f0dec4'),
    emissive: new THREE.Color('#3d2614'),
    emissiveMap: backMuralTex,
    emissiveIntensity: 0.34,
    roughness: 0.84,
    metalness: 0.03,
  });

  const sideMural = new THREE.MeshStandardMaterial({
    map: sideMuralTex,
    color: new THREE.Color('#ebd8bc'),
    emissive: new THREE.Color('#3a2414'),
    emissiveMap: sideMuralTex,
    emissiveIntensity: 0.32,
    roughness: 0.84,
    metalness: 0.03,
  });

  const caissonMural = new THREE.MeshStandardMaterial({
    map: caissonTex,
    color: new THREE.Color('#f4e2c6'),
    emissive: new THREE.Color('#472e18'),
    emissiveMap: caissonTex,
    emissiveIntensity: 0.42,
    roughness: 0.78,
    metalness: 0.05,
  });

  const buddhaSkin = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#deb36c'),
    emissive: new THREE.Color('#3b230a'),
    emissiveIntensity: 0.16,
    roughness: 0.64,
    metalness: 0.16,
  });

  const buddhaRobeCrimson = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a43c29'),
    emissive: new THREE.Color('#2c0e08'),
    emissiveIntensity: 0.16,
    roughness: 0.66,
    metalness: 0.06,
  });

  const buddhaRobeAzurite = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d5873'),
    emissive: new THREE.Color('#0c1c26'),
    emissiveIntensity: 0.16,
    roughness: 0.62,
    metalness: 0.08,
  });

  const buddhaHair = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1d3345'),
    roughness: 0.72,
    metalness: 0.1,
  });

  const lotusStone = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c89c68'),
    emissive: new THREE.Color('#2b1a0c'),
    emissiveIntensity: 0.12,
    roughness: 0.7,
    metalness: 0.08,
  });

  // Carefully balanced snow albedo so it NEVER triggers bloom whiteout (threshold >= 0.92)
  const snowCap = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ced7e0'),
    roughness: 0.86,
    metalness: 0.0,
  });

  const poplarBark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a3e28'),
    roughness: 0.92,
    metalness: 0.0,
  });

  const poplarLeaf = new THREE.MeshStandardMaterial({
    map: poplarLeafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    color: new THREE.Color('#ffe066'),
    emissive: new THREE.Color('#5a3d0a'),
    emissiveIntensity: 0.14,
    roughness: 0.64,
    metalness: 0.0,
  });

  const lanternGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffb95e'),
    emissive: new THREE.Color('#ff9838'),
    emissiveIntensity: 1.35,
    roughness: 0.35,
  });

  const butterLampGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffd37a'),
    emissive: new THREE.Color('#ffaa3b'),
    emissiveIntensity: 1.55,
    roughness: 0.28,
  });

  // Custom GLSL Sky Dome supporting Sunset / Moonlit Night / Desert Snow
  const skyShader = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color('#2b2742') },
      uMidColor: { value: new THREE.Color('#9a5444') },
      uHorizonColor: { value: new THREE.Color('#e6a060') },
      uSunDir: { value: new THREE.Vector3(-0.62, 0.24, -0.74).normalize() },
      uSunColor: { value: new THREE.Color('#ffca7a') },
      uSunStrength: { value: 0.72 },
      uNightFactor: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunStrength;
      uniform float uNightFactor;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.15, 1.0);
        float t1 = smoothstep(-0.08, 0.22, h);
        float t2 = smoothstep(0.18, 0.78, h);

        vec3 col = mix(uHorizonColor * 0.72, uHorizonColor, t1);
        col = mix(col, uMidColor, smoothstep(0.05, 0.38, h));
        col = mix(col, uTopColor, t2);

        // Soft sun / moon halo (NaN-safe pow)
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunGlow = pow(max(sunDot, 1e-5), 14.0) * 0.36 * uSunStrength;
        float sunCore = smoothstep(0.9965, 0.9992, sunDot) * 0.55 * uSunStrength;
        col += uSunColor * (sunGlow + sunCore);

        // Crescent moon & crisp pinpoint starry Gobi sky at night
        if (uNightFactor > 0.01 && dir.y > 0.02) {
          vec2 starCoord = vec2(atan(dir.z, dir.x) * 68.0, dir.y * 115.0);
          vec2 cellId = floor(starCoord);
          vec2 cellUv = fract(starCoord) - 0.5;
          float rnd = hash21(cellId);
          if (rnd > 0.965) {
            vec2 jitter = vec2(hash21(cellId + 7.1) - 0.5, hash21(cellId + 19.3) - 0.5) * 0.55;
            float dist = length(cellUv - jitter);
            float starDot = smoothstep(0.16, 0.02, dist);
            float twinkle = 0.62 + 0.38 * sin(uTime * 2.6 + rnd * 120.0);
            float starMask = smoothstep(0.04, 0.24, dir.y);
            col += vec3(0.88, 0.93, 1.0) * starDot * twinkle * starMask * uNightFactor * 0.85;
          }

          // Prominent crisp crescent moon positioned in upper-right Gobi night sky
          vec3 moonDir = normalize(vec3(-0.32, 0.34, -0.88));
          vec3 cutDir = normalize(moonDir + vec3(0.024, 0.015, 0.0));
          float m1 = smoothstep(0.9974, 0.9983, dot(dir, moonDir));
          float m2 = smoothstep(0.9973, 0.9982, dot(dir, cutDir));
          float crescent = clamp(m1 - m2 * 0.96, 0.0, 1.0);
          float moonHalo = pow(max(dot(dir, moonDir), 1e-5), 36.0) * 0.28;
          col += vec3(0.9, 0.94, 1.0) * (crescent * 0.92 + moonHalo) * uNightFactor;
        }

        // Clamp sky output below bloom threshold so sky never blows out
        col = min(col, vec3(0.84));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // Custom GLSL Crescent Oasis Spring Water Shader (月牙泉水脉)
  const oasisWaterShader = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color('#3b8c82') },
      uDeepColor: { value: new THREE.Color('#143a42') },
      uReflectColor: { value: new THREE.Color('#e6a95e') },
      uSunDir: { value: new THREE.Vector3(-0.5, 0.35, -0.6).normalize() },
      uNightFactor: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave = sin(pos.x * 1.4 + uTime * 1.6) * 0.035 + cos(pos.z * 1.8 - uTime * 1.3) * 0.028;
        pos.y += wave;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uReflectColor;
      uniform vec3 uSunDir;
      uniform float uNightFactor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz * 0.55;
        float r1 = sin(p.x * 3.1 + uTime * 1.7) * cos(p.y * 2.7 - uTime * 1.3);
        float r2 = sin((p.x - p.y) * 4.6 - uTime * 2.1) * 0.5;
        vec3 n = normalize(vec3((r1 + r2) * 0.08, 1.0, (r1 - r2) * 0.08));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndv, 1e-5), 3.2);

        // Depth falloff toward crescent edges
        float distCenter = length((vUv - vec2(0.5)) * vec2(1.4, 1.9));
        float depthFactor = clamp(1.0 - distCenter, 0.0, 1.0);
        vec3 waterCol = mix(uShallowColor, uDeepColor, smoothstep(0.1, 0.78, depthFactor));

        // Golden eaves & sky reflection
        vec3 col = mix(waterCol, uReflectColor, clamp(fresnel * 0.72 + 0.12, 0.0, 0.78));

        // Gentle sun/moon shimmer sparkles (capped below bloom blow-out)
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(n, halfVec), 1e-5), 48.0);
        col += uReflectColor * spec * (0.55 - uNightFactor * 0.18);

        col = min(col, vec3(0.86));
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });

  // Custom GLSL Volumetric Grotto Sunbeam Shaft (丁达尔佛光束)
  const sunbeamShader = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#ffcb77') },
      uOpacity: { value: 0.18 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float edge = pow(max(abs(dot(normalize(vNormal), normalize(vViewDir))), 1e-5), 1.6);
        float verticalFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float mote = 0.82 + 0.18 * sin(vUv.y * 18.0 - uTime * 1.1 + vUv.x * 9.0);
        float alpha = edge * verticalFade * mote * uOpacity;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.36));
      }
    `,
  });

  return {
    sandstone,
    cutawayStrata,
    desertSand,
    courtyardStone,
    walnutPlinth,
    brushedBrass,
    vermilionWood,
    ochreTimber,
    darkTimber,
    paintedBeam,
    roofTile,
    gildedBronze,
    latticeWindow,
    backMural,
    sideMural,
    caissonMural,
    buddhaSkin,
    buddhaRobeCrimson,
    buddhaRobeAzurite,
    buddhaHair,
    lotusStone,
    snowCap,
    poplarBark,
    poplarLeaf,
    lanternGlow,
    butterLampGlow,
    skyShader,
    oasisWaterShader,
    sunbeamShader,
  };
}
