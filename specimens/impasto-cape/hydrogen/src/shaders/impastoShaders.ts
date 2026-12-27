import * as THREE from 'three';

export interface ImpastoSharedUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uResolution: THREE.IUniform<THREE.Vector2>;
  uBrushThickness: THREE.IUniform<number>;
  uWipeEnabled: THREE.IUniform<number>;
  uWipePos: THREE.IUniform<number>;
  uPlayerPos: THREE.IUniform<THREE.Vector3>;
  uPlayerTrail: THREE.IUniform<THREE.Vector3>;
  uPlayerVel: THREE.IUniform<THREE.Vector3>;
  uLanternPos: THREE.IUniform<THREE.Vector3>;
  uLanternColor: THREE.IUniform<THREE.Color>;
  uLanternStrength: THREE.IUniform<number>;
  uBeamOrigin: THREE.IUniform<THREE.Vector3>;
  uBeamDir: THREE.IUniform<THREE.Vector3>;
  uBeamColor: THREE.IUniform<THREE.Color>;
  uBeamStrength: THREE.IUniform<number>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uSunCoreColor: THREE.IUniform<THREE.Color>;
  uSkyTop: THREE.IUniform<THREE.Color>;
  uSkyMid: THREE.IUniform<THREE.Color>;
  uSkyHorizon: THREE.IUniform<THREE.Color>;
  uSkyAccent: THREE.IUniform<THREE.Color>;
  uStarGlow: THREE.IUniform<THREE.Color>;
  uStarIntensity: THREE.IUniform<number>;
  uAmbientSky: THREE.IUniform<THREE.Color>;
  uAmbientGround: THREE.IUniform<THREE.Color>;
  uShadowTint: THREE.IUniform<THREE.Color>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uFogDensity: THREE.IUniform<number>;
  uTerrainA: THREE.IUniform<THREE.Color>;
  uTerrainB: THREE.IUniform<THREE.Color>;
  uCliffA: THREE.IUniform<THREE.Color>;
  uCliffB: THREE.IUniform<THREE.Color>;
  uPathColor: THREE.IUniform<THREE.Color>;
  uWheatA: THREE.IUniform<THREE.Color>;
  uWheatB: THREE.IUniform<THREE.Color>;
  uFlowerA: THREE.IUniform<THREE.Color>;
  uFlowerB: THREE.IUniform<THREE.Color>;
  uCypressA: THREE.IUniform<THREE.Color>;
  uCypressB: THREE.IUniform<THREE.Color>;
  uOceanDeep: THREE.IUniform<THREE.Color>;
  uOceanShallow: THREE.IUniform<THREE.Color>;
  uFoamColor: THREE.IUniform<THREE.Color>;
  uLighthouseRed: THREE.IUniform<THREE.Color>;
  uLighthouseCream: THREE.IUniform<THREE.Color>;
  uWindmillWall: THREE.IUniform<THREE.Color>;
  uWindmillWood: THREE.IUniform<THREE.Color>;
  uCapeColor: THREE.IUniform<THREE.Color>;
}

export function createSharedImpastoUniforms(): ImpastoSharedUniforms {
  return {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1440, 810) },
    uBrushThickness: { value: 1.15 },
    uWipeEnabled: { value: 0.0 },
    uWipePos: { value: 0.48 },
    uPlayerPos: { value: new THREE.Vector3(-13, 5.5, 10.5) },
    uPlayerTrail: { value: new THREE.Vector3(-13.5, 5.5, 11.0) },
    uPlayerVel: { value: new THREE.Vector3(0, 0, 0) },
    uLanternPos: { value: new THREE.Vector3(-12.5, 6.7, 10.2) },
    uLanternColor: { value: new THREE.Color('#ff9d3b') },
    uLanternStrength: { value: 1.0 },
    uBeamOrigin: { value: new THREE.Vector3(25.0, 24.4, -12.5) },
    uBeamDir: { value: new THREE.Vector3(-0.85, -0.14, 0.5).normalize() },
    uBeamColor: { value: new THREE.Color('#ffd875') },
    uBeamStrength: { value: 1.0 },
    uSunDir: { value: new THREE.Vector3(0.68, 0.34, -0.65).normalize() },
    uSunColor: { value: new THREE.Color('#ffbe6b') },
    uSunCoreColor: { value: new THREE.Color('#fff1cc') },
    uSkyTop: { value: new THREE.Color('#2c588d') },
    uSkyMid: { value: new THREE.Color('#7d83b5') },
    uSkyHorizon: { value: new THREE.Color('#f4a26e') },
    uSkyAccent: { value: new THREE.Color('#ffd480') },
    uStarGlow: { value: new THREE.Color('#ffe5a3') },
    uStarIntensity: { value: 0.08 },
    uAmbientSky: { value: new THREE.Color('#7d9dd1') },
    uAmbientGround: { value: new THREE.Color('#4a3d52') },
    uShadowTint: { value: new THREE.Color('#36467a') },
    uFogColor: { value: new THREE.Color('#d9a48f') },
    uFogDensity: { value: 0.0042 },
    uTerrainA: { value: new THREE.Color('#5f8d4e') },
    uTerrainB: { value: new THREE.Color('#9bbd4f') },
    uCliffA: { value: new THREE.Color('#8b614b') },
    uCliffB: { value: new THREE.Color('#534c6b') },
    uPathColor: { value: new THREE.Color('#d6a874') },
    uWheatA: { value: new THREE.Color('#f2ba3f') },
    uWheatB: { value: new THREE.Color('#f9df74') },
    uFlowerA: { value: new THREE.Color('#eb4d3d') },
    uFlowerB: { value: new THREE.Color('#4c7be8') },
    uCypressA: { value: new THREE.Color('#1d4d42') },
    uCypressB: { value: new THREE.Color('#3e7a52') },
    uOceanDeep: { value: new THREE.Color('#125a78') },
    uOceanShallow: { value: new THREE.Color('#28a9a6') },
    uFoamColor: { value: new THREE.Color('#fff0d6') },
    uLighthouseRed: { value: new THREE.Color('#d43f33') },
    uLighthouseCream: { value: new THREE.Color('#f7ead0') },
    uWindmillWall: { value: new THREE.Color('#e2d0b4') },
    uWindmillWood: { value: new THREE.Color('#6f4730') },
    uCapeColor: { value: new THREE.Color('#d6453a') },
  };
}

// Shared GLSL ocean Gerstner displacement + analytical normal
const GLSL_OCEAN_WAVES = /* glsl */ `
  void evalOceanWave(vec2 xz, float t, out float h, out vec3 wNorm, out float crestFactor) {
    vec2 d1 = normalize(vec2(-0.84, 0.54));
    vec2 d2 = normalize(vec2(-0.48, -0.88));
    vec2 d3 = normalize(vec2(-0.96, -0.26));
    vec2 d4 = normalize(vec2(0.35, 0.94));

    float p1 = dot(xz, d1) * 0.24 + t * 1.55;
    float p2 = dot(xz, d2) * 0.41 + t * 2.05;
    float p3 = dot(xz, d3) * 0.68 - t * 2.45;
    float p4 = dot(xz, d4) * 1.05 + t * 3.10;

    float a1 = 0.46;
    float a2 = 0.24;
    float a3 = 0.13;
    float a4 = 0.06;

    float s1 = sin(p1); float c1 = cos(p1);
    float s2 = sin(p2); float c2 = cos(p2);
    float s3 = sin(p3); float c3 = cos(p3);
    float s4 = sin(p4); float c4 = cos(p4);

    // Steepened trochoid crest shape
    h = a1 * (s1 + 0.25 * s1 * c1)
      + a2 * (s2 + 0.22 * s2 * c2)
      + a3 * s3
      + a4 * s4;

    float dx = a1 * 0.24 * d1.x * c1 + a2 * 0.41 * d2.x * c2 + a3 * 0.68 * d3.x * c3 + a4 * 1.05 * d4.x * c4;
    float dz = a1 * 0.24 * d1.y * c1 + a2 * 0.41 * d2.y * c2 + a3 * 0.68 * d3.y * c3 + a4 * 1.05 * d4.y * c4;
    wNorm = normalize(vec3(-dx * 1.35, 1.0, -dz * 1.35));

    crestFactor = clamp((h + 0.15) * 0.85, 0.0, 1.0);
  }
`;

// Shared GLSL world-space hash/noise + lighting & lighthouse beam
const GLSL_PAINTERLY_COMMON = /* glsl */ `
  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uBrushThickness;
  uniform float uWipeEnabled;
  uniform float uWipePos;

  uniform vec3 uPlayerPos;
  uniform vec3 uPlayerTrail;
  uniform vec3 uPlayerVel;
  uniform vec3 uLanternPos;
  uniform vec3 uLanternColor;
  uniform float uLanternStrength;

  uniform vec3 uBeamOrigin;
  uniform vec3 uBeamDir;
  uniform vec3 uBeamColor;
  uniform float uBeamStrength;

  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSunCoreColor;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyMid;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyAccent;
  uniform vec3 uStarGlow;
  uniform float uStarIntensity;
  uniform vec3 uAmbientSky;
  uniform vec3 uAmbientGround;
  uniform vec3 uShadowTint;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  uniform vec3 uTerrainA;
  uniform vec3 uTerrainB;
  uniform vec3 uCliffA;
  uniform vec3 uCliffB;
  uniform vec3 uPathColor;
  uniform vec3 uWheatA;
  uniform vec3 uWheatB;
  uniform vec3 uFlowerA;
  uniform vec3 uFlowerB;
  uniform vec3 uCypressA;
  uniform vec3 uCypressB;
  uniform vec3 uOceanDeep;
  uniform vec3 uOceanShallow;
  uniform vec3 uFoamColor;
  uniform vec3 uLighthouseRed;
  uniform vec3 uLighthouseCream;
  uniform vec3 uWindmillWall;
  uniform vec3 uWindmillWood;
  uniform vec3 uCapeColor;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  vec3 computeOilLighting(
    vec3 worldPos,
    vec3 N,
    vec3 V,
    vec3 albedo,
    float shininess,
    float specBoost,
    float ambientShadowLift
  ) {
    vec3 L = normalize(uSunDir);
    float rawNdotL = dot(N, L);
    float wrapNdotL = clamp((rawNdotL + 0.35) / 1.35, 0.0, 1.0);

    // Painterly complementary color shadow (cool indigo/violet instead of muddy black)
    vec3 shadowCol = mix(albedo * uShadowTint * 1.45, albedo * 0.65, ambientShadowLift);
    vec3 litCol = albedo * mix(vec3(1.0), uSunColor * 1.15, 0.45);
    vec3 direct = mix(shadowCol, litCol, smoothstep(0.04, 0.85, wrapNdotL));

    // Hemisphere ambient fill
    float hemi = N.y * 0.5 + 0.5;
    vec3 amb = mix(uAmbientGround, uAmbientSky, hemi) * albedo * 0.46;

    // Grazing wet oil paint specular highlight
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), shininess) * specBoost * (0.35 + 0.55 * uBrushThickness);
    vec3 specCol = uSunCoreColor * spec;

    // Warm rim sheen at grazing angle
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.24;
    vec3 rimCol = mix(uSkyHorizon, uSunColor, 0.5) * rim * (0.4 + 0.6 * wrapNdotL);

    // Explorer Hand Lantern local point light
    vec3 toLantern = uLanternPos - worldPos;
    float lDist = length(toLantern);
    vec3 lDir = toLantern / max(lDist, 0.001);
    float lAtten = (1.0 / (1.0 + 0.16 * lDist * lDist)) * smoothstep(10.5, 0.8, lDist);
    float lDiff = max(dot(N, lDir), 0.0) * 0.8 + 0.2;
    vec3 lH = normalize(lDir + V);
    float lSpec = pow(max(dot(N, lH), 0.0), 22.0) * 0.55 * (0.4 + 0.6 * uBrushThickness);
    vec3 lanternLight = uLanternColor * uLanternStrength * lAtten * (albedo * lDiff * 1.55 + vec3(lSpec));

    // Sweeping Volumetric Lighthouse Beam spotlight on terrain/waves/cliffs
    vec3 fromBeam = worldPos - uBeamOrigin;
    float bDist = length(fromBeam);
    vec3 bDirToFrag = fromBeam / max(bDist, 0.001);
    float bCos = dot(bDirToFrag, normalize(uBeamDir));
    float bInner = smoothstep(0.945, 0.994, bCos);
    float bOuter = smoothstep(0.86, 0.96, bCos) * 0.35;
    float bCone = clamp(bInner + bOuter, 0.0, 1.0);
    float bAtten = (1.0 / (1.0 + 0.00024 * bDist * bDist)) * smoothstep(145.0, 8.0, bDist) * smoothstep(2.5, 6.0, bDist);
    float bDiff = max(dot(N, -bDirToFrag), 0.0) * 0.72 + 0.28;
    vec3 bH = normalize(-bDirToFrag + V);
    float bSpec = pow(max(dot(N, bH), 0.0), 20.0) * (0.95 + 1.15 * uBrushThickness);
    vec3 beamLight = uBeamColor * uBeamStrength * bCone * bAtten * (albedo * bDiff * 2.1 + vec3(bSpec) * 1.45);

    vec3 col = direct + amb + specCol + rimCol + lanternLight + beamLight;
    return col;
  }

  vec3 applyAerialFog(vec3 col, float dist, vec3 rayDir) {
    float sunAlign = pow(max(dot(normalize(rayDir), normalize(uSunDir)), 0.0), 4.0);
    vec3 fogTint = mix(uFogColor, uSunColor, sunAlign * 0.38);
    float fogAmt = 1.0 - exp(-pow(dist * uFogDensity, 1.38));
    return mix(col, fogTint, clamp(fogAmt, 0.0, 0.88));
  }
`;

const GLSL_WIREFRAME_FRAG = /* glsl */ `
  vec3 computeWireframeLook(vec3 bary, float accent, out float edgeMask) {
    vec3 d = fwidth(bary);
    vec3 a3 = smoothstep(vec3(0.0), d * 0.95, bary);
    edgeMask = 1.0 - min(min(a3.x, a3.y), a3.z);
    vec3 wireCyan = vec3(0.18, 0.72, 0.96);
    vec3 wireGold = vec3(1.0, 0.78, 0.32);
    return mix(wireCyan, wireGold, accent);
  }

  vec3 computeCardWireframe(vec2 uv, float layerId, float distCam, out float edgeMask) {
    vec2 uvEdge = min(uv, 1.0 - uv);
    vec2 d = fwidth(uv);
    vec2 lineMask = 1.0 - smoothstep(vec2(0.0), d * 0.90, uvEdge);
    edgeMask = max(lineMask.x, lineMask.y);

    // Architectural color coding by 3D layer + distance attenuation to prevent solid neon clutter
    vec3 col = vec3(0.24, 0.76, 0.96);
    float fade = 1.0;
    if (layerId < 1.5) {
      col = vec3(0.20, 0.68, 0.86);
      fade = mix(0.85, 0.35, smoothstep(8.0, 44.0, distCam));
    } else if (layerId < 3.5) {
      col = vec3(0.34, 0.88, 1.0);
      fade = mix(0.85, 0.16, smoothstep(4.0, 26.0, distCam));
    } else if (layerId < 4.5) {
      col = vec3(0.32, 0.92, 0.72);
      fade = 0.72;
    } else if (layerId < 6.5) {
      col = vec3(1.0, 0.80, 0.36);
      fade = 0.95;
    } else if (layerId < 8.5) {
      col = vec3(0.24, 0.74, 0.96);
      fade = mix(0.75, 0.22, smoothstep(12.0, 72.0, distCam));
    } else {
      col = vec3(0.22, 0.48, 0.84);
      fade = 0.38;
    }
    return col * fade;
  }
`;

export function createImpastoStrokeMaterial(
  shared: ImpastoSharedUniforms,
  options: { isWheatBatch?: boolean; isOceanBatch?: boolean; isSkyBatch?: boolean } = {}
): THREE.ShaderMaterial {
  const { isWheatBatch = false, isOceanBatch = false, isSkyBatch = false } = options;

  const vertexShader = /* glsl */ `
    ${GLSL_PAINTERLY_COMMON}
    ${GLSL_OCEAN_WAVES}

    attribute vec3 aBarycentric;
    attribute vec4 aColorMix;
    attribute vec4 aStrokeParam;

    varying vec2 vUv;
    varying vec3 vBarycentric;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vTangent;
    varying vec3 vBitangent;
    varying vec4 vColorMix;
    varying vec4 vStrokeParam;

    void main() {
      vUv = uv;
      vBarycentric = aBarycentric;
      vColorMix = aColorMix;
      vStrokeParam = aStrokeParam;

      float seed = aStrokeParam.x;
      float swayWeight = aStrokeParam.y;
      float layerId = aStrokeParam.w;

      // Extract orthonormal axes from instanceMatrix * modelMatrix
      mat4 instMat = mat4(1.0);
      #ifdef USE_INSTANCING
        instMat = instanceMatrix;
      #endif
      mat4 fullMat = modelMatrix * instMat;

      vec3 colX = vec3(fullMat[0].xyz);
      vec3 colY = vec3(fullMat[1].xyz);
      vec3 colZ = vec3(fullMat[2].xyz);

      float scaleX = max(length(colX), 0.0001);
      float scaleY = max(length(colY), 0.0001);
      float scaleZ = max(length(colZ), 0.0001);

      vec3 axisX = colX / scaleX;
      vec3 axisY = colY / scaleY;
      vec3 axisZ = colZ / scaleZ;

      vec3 localPos = position;

      // Subtle thickness swell across card width/camber with uBrushThickness
      float thickScale = mix(0.84, 1.32, clamp((uBrushThickness - 0.3) / 1.9, 0.0, 1.0));
      localPos.x *= thickScale;

      vec3 worldPos;

      ${
        isWheatBatch
          ? /* glsl */ `
        // Wheat / wildflower stalk in local XY plane (y in 0..1 from root to tip)
        vec3 worldRoot = vec3(fullMat[3].xyz);
        float bend = uv.y * uv.y;

        // Traveling coastal wind gusts
        vec2 windDir = normalize(vec2(0.86, -0.51));
        float gust = sin(dot(worldRoot.xz, windDir) * 0.32 - uTime * 2.35 + seed * 2.1) * 0.55
                   + cos(worldRoot.x * 0.52 + worldRoot.z * 0.38 - uTime * 3.4) * 0.25;
        float flutter = sin(uTime * 5.2 + seed * 18.0) * 0.09;

        // Base stalk vertex in world space before wind/parting
        worldPos = (fullMat * vec4(localPos, 1.0)).xyz;
        worldPos.xz += (windDir * (0.28 + gust * 0.26) + vec2(-windDir.y, windDir.x) * flutter) * bend * swayWeight;
        worldPos.y -= abs(gust) * 0.08 * bend;

        // Physical footstep parting around explorer + trailing wake
        float nearGround = 1.0 - smoothstep(1.2, 2.5, abs(uPlayerPos.y - worldRoot.y));
        vec2 diffP = worldRoot.xz - uPlayerPos.xz;
        float distP = length(diffP);
        vec2 pushDirP = distP > 0.01 ? diffP / distP : vec2(cos(seed * 6.28), sin(seed * 6.28));
        float partP = smoothstep(2.45, 0.15, distP) * nearGround;

        vec2 diffT = worldRoot.xz - uPlayerTrail.xz;
        float distT = length(diffT);
        vec2 pushDirT = distT > 0.01 ? diffT / distT : pushDirP;
        float partT = 0.62 * smoothstep(1.95, 0.25, distT) * nearGround;

        vec2 totalPush = pushDirP * (partP * 1.15) + pushDirT * (partT * 0.72);
        float totalDepress = min(1.0, partP + partT * 0.7);
        worldPos.xz += totalPush * uv.y * (0.78 + 0.32 * swayWeight);
        worldPos.y -= totalDepress * 0.42 * bend;

        vTangent = axisX;
        vBitangent = normalize(axisY + vec3(totalPush.x, -0.4 * totalDepress, totalPush.y) * 0.5);
        vWorldNormal = normalize(cross(vBitangent, vTangent));
        if (vWorldNormal.y < 0.0) vWorldNormal = -vWorldNormal;
      `
          : isOceanBatch
          ? /* glsl */ `
        // Ocean wave & whitecap stroke cards riding dynamic Gerstner swell
        vec3 instCenter = vec3(fullMat[3].xyz);
        float wH;
        vec3 wN;
        float crest;
        evalOceanWave(instCenter.xz, uTime, wH, wN, crest);

        // Align stroke tangent frame onto live wave surface normal
        vec3 waveForward = normalize(axisZ - wN * dot(axisZ, wN));
        vec3 waveRight = normalize(cross(wN, waveForward));

        // Whitecap strokes rise higher on crests and heave slightly
        float isWhitecap = step(7.5, layerId);
        float crestPulse = mix(1.0, 0.65 + 0.75 * crest, isWhitecap);

        vec3 offsetWorld =
          waveRight * (localPos.x * scaleX * crestPulse) +
          wN * (localPos.y * scaleY + 0.05 + isWhitecap * 0.06 * crest) +
          waveForward * (localPos.z * scaleZ * thickScale * crestPulse);

        worldPos = vec3(instCenter.x, wH, instCenter.z) + offsetWorld;
        vTangent = waveRight;
        vBitangent = waveForward;
        vWorldNormal = wN;
      `
          : isSkyBatch
          ? /* glsl */ `
        // Swirling sky dome strokes slowly drifting along their tangential flow axis
        float drift = sin(uTime * 0.38 + seed * 6.2831) * 1.45;
        localPos.z *= thickScale;
        localPos.z += drift * swayWeight;
        worldPos = (fullMat * vec4(localPos, 1.0)).xyz;
        vTangent = axisX;
        vBitangent = axisZ;
        vWorldNormal = axisY;
      `
          : /* glsl */ `
        // Surface-locked terrain, cliff, cypress, lighthouse, windmill & sails
        localPos.z *= thickScale;
        // Subtle breeze tremble on cypress canopy dabs (layerId == 4)
        if (layerId > 3.5 && layerId < 4.5) {
          float treeSway = sin(uTime * 1.85 + seed * 6.28 + fullMat[3].x * 0.25) * 0.09 * swayWeight;
          localPos.x += treeSway;
          localPos.z += treeSway * 0.6;
        }
        worldPos = (fullMat * vec4(localPos, 1.0)).xyz;
        vTangent = axisX;
        vBitangent = axisZ;
        vWorldNormal = axisY;
      `
      }

      vWorldPos = worldPos;
      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `;

  const fragmentShader = /* glsl */ `
    ${GLSL_PAINTERLY_COMMON}
    ${GLSL_WIREFRAME_FRAG}

    varying vec2 vUv;
    varying vec3 vBarycentric;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vTangent;
    varying vec3 vBitangent;
    varying vec4 vColorMix;
    varying vec4 vStrokeParam;

    void main() {
      float screenX = gl_FragCoord.x / max(uResolution.x, 1.0);
      float seed = vStrokeParam.x;
      float palMix = vStrokeParam.z;
      float layerId = vStrokeParam.w;

      // Glowing vertical brass seam line right at split curtain
      if (uWipeEnabled > 0.5 && abs(screenX - uWipePos) < 0.0018) {
        gl_FragColor = vec4(1.0, 0.84, 0.42, 1.0);
        return;
      }

      bool isWire = (uWipeEnabled > 0.5) && (screenX < uWipePos);
      if (isWire) {
        float distCamWire = length(cameraPosition - vWorldPos);
        float wireEdge;
        vec3 wireCol = computeCardWireframe(vUv, layerId, distCamWire, wireEdge);
        // Thin dense distant grass slightly so terrain wireframe underneath stays readable
        float thresh = layerId > 8.5 ? 0.52 : (layerId > 1.5 && layerId < 3.5) ? 0.46 : 0.32;
        if (wireEdge < thresh) discard;
        // Subtle blueprint background blend so distant wireframes separate in depth
        vec3 deepBg = vec3(0.03, 0.06, 0.12);
        gl_FragColor = vec4(mix(deepBg, wireCol, wireEdge), 1.0);
        return;
      }

      // Procedural tapered hog-bristle brushstroke mask in UV (0..1, 0..1)
      vec2 p = vUv * 2.0 - 1.0; // -1..1
      float bristleCoord = vUv.x * 16.0 + seed * 19.3;
      float bristleStreak = sin(bristleCoord * 3.1 + sin(vUv.y * 5.0 + seed * 9.0) * 0.7) * 0.5 + 0.5;
      float bristleFine = noise2(vec2(vUv.x * 26.0 + seed * 41.0, vUv.y * 4.5));

      float distBoundary;
      if (layerId > 1.5 && layerId < 3.5) {
        // Wheat / wildflower blade silhouette (tapered tip, wider lower blade, split tip)
        float widthProfile = mix(0.92, 0.20, pow(vUv.y, 1.25));
        float tipFray = 1.0 - smoothstep(0.84, 1.0, vUv.y + (bristleFine - 0.5) * 0.16);
        float dSide = abs(p.x) / max(widthProfile, 0.08);
        distBoundary = max(dSide, 1.0 - tipFray);
        if (distBoundary > 0.96 || vUv.y < 0.01) discard;
      } else {
        // Tapered palette-knife / hog-bristle stroke oval with frayed bristle ends
        float endTaper = 1.0 - 0.32 * p.y * p.y;
        float endFray = (bristleStreak * 0.55 + bristleFine * 0.45 - 0.5) * 0.24;
        float rx = p.x / max(endTaper, 0.2);
        float ry = p.y + endFray * smoothstep(0.35, 0.95, abs(p.y));
        distBoundary = length(vec2(rx * 1.02, ry * 0.96));
        if (distBoundary > 0.98) discard;
      }

      // Thick impasto heightfield: longitudinal bristle grooves + raised paint-edge lip ridge
      float grooves = sin(vUv.x * 38.0 + seed * 23.0 + bristleFine * 2.4) * 0.35
                    + sin(vUv.x * 74.0 + seed * 11.0) * 0.16;
      float edgeLip = smoothstep(0.45, 0.85, distBoundary) * (1.0 - smoothstep(0.88, 0.98, distBoundary));
      float dGrooveDu = cos(vUv.x * 38.0 + seed * 23.0 + bristleFine * 2.4) * 1.15
                      + cos(vUv.x * 74.0 + seed * 11.0) * 0.72;
      float radialSign = sign(p.x + 0.0001);
      float dEdgeDu = radialSign * (smoothstep(0.45, 0.82, distBoundary) - smoothstep(0.82, 0.98, distBoundary)) * 1.45;
      float dEdgeDv = sign(p.y + 0.0001) * edgeLip * 0.95;

      float ridgeScale = 0.28 * uBrushThickness;
      vec3 Nbase = normalize(vWorldNormal);
      if (layerId > 1.5 && layerId < 4.5 && !gl_FrontFacing) {
        Nbase = -Nbase;
      }
      vec3 T = normalize(vTangent);
      vec3 B = normalize(vBitangent);
      vec3 N = normalize(Nbase + T * ((dGrooveDu * 0.42 + dEdgeDu) * ridgeScale) + B * (dEdgeDv * ridgeScale));

      // Resolve palette colors per stroke layer + dual-pigment complementary bristle streaks
      vec3 baseA = uTerrainA;
      vec3 baseB = uTerrainB;
      float shininess = 32.0;
      float specBoost = 0.38;
      float shadowLift = 0.25;

      if (layerId < 0.5) {
        // 0: Meadow terrain & ochre path
        baseA = mix(uTerrainA, uPathColor, vColorMix.a);
        baseB = mix(uTerrainB, uPathColor * 1.08, vColorMix.a);
        specBoost = 0.30;
      } else if (layerId < 1.5) {
        // 1: Coastal cliff strata & stepping stones
        baseA = uCliffA;
        baseB = uCliffB;
        shininess = 28.0;
        specBoost = 0.42;
      } else if (layerId < 2.5) {
        // 2: Golden wheat stalks
        baseA = uWheatA;
        baseB = uWheatB;
        shininess = 38.0;
        specBoost = 0.48;
        shadowLift = 0.42;
      } else if (layerId < 3.5) {
        // 3: Wildflowers
        baseA = uFlowerA;
        baseB = uFlowerB;
        shininess = 34.0;
        specBoost = 0.45;
        shadowLift = 0.45;
      } else if (layerId < 4.5) {
        // 4: Gnarled cypress foliage
        baseA = uCypressA;
        baseB = uCypressB;
        shininess = 28.0;
        specBoost = 0.42;
        shadowLift = 0.48;
      } else if (layerId < 5.5) {
        // 5: Lighthouse red & cream bands
        baseA = uLighthouseRed;
        baseB = uLighthouseCream;
        shininess = 42.0;
        specBoost = 0.52;
        shadowLift = 0.38;
      } else if (layerId < 6.5) {
        // 6: Windmill wall & timber sails
        baseA = uWindmillWall;
        baseB = uWindmillWood;
        shininess = 32.0;
        specBoost = 0.40;
      } else if (layerId < 7.5) {
        // 7: Ocean wave swells
        baseA = uOceanDeep;
        baseB = uOceanShallow;
        shininess = 62.0;
        specBoost = 0.85;
      } else if (layerId < 8.5) {
        // 8: Whitecap surf foam
        baseA = uOceanShallow;
        baseB = uFoamColor;
        shininess = 56.0;
        specBoost = 0.78;
        shadowLift = 0.55;
      } else {
        // 9 & 10: Swirling Sky Dome & Star Halo strokes (self-luminous atmospheric painting)
        vec3 dir = normalize(vWorldPos);
        float elev = clamp(dir.y, 0.0, 1.0);
        vec3 gradSky = mix(uSkyHorizon, mix(uSkyMid, uSkyTop, smoothstep(0.16, 0.74, elev)), smoothstep(0.0, 0.30, elev));
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        // Keep firmament strokes rich in sky hues; reserve uSkyAccent mostly for sun glow & star halos (layer 10)
        vec3 firmamentHue = mix(uSkyHorizon, uSkyTop, palMix * 0.72);
        vec3 skyCol = mix(gradSky, firmamentHue, 0.28);
        skyCol = mix(skyCol, uSkyAccent, pow(sunDot, 4.5) * (0.65 - 0.35 * uStarIntensity));

        // Dual-pigment bristle streak along brush (pure luminous sky pigments, never muddy grey)
        float streakMix = (bristleStreak - 0.5) * 0.22 + (grooves * 0.09);
        skyCol += vColorMix.rgb * 0.14 + streakMix * (uSkyMid - uSkyTop * 0.45);

        if (layerId > 9.5) {
          // 10: Star halo / sun swirl stroke (bright star core fading smoothly into swirling sky rings)
          float ringGlow = pow(clamp(palMix, 0.0, 1.0), 1.35);
          skyCol = mix(skyCol, uStarGlow * (1.18 + 0.30 * bristleStreak), ringGlow * (0.28 + 0.72 * uStarIntensity));
        }

        // Raised impasto bristle ridge highlight (always bright & airy across sky dome)
        float skyEdgeShade = 0.96 + 0.10 * grooves + 0.16 * edgeLip * uBrushThickness;
        vec3 finalSky = max(skyCol * skyEdgeShade, vec3(0.02));
        finalSky = mix(finalSky, uFogColor, smoothstep(0.18, 0.0, elev) * 0.30);
        gl_FragColor = vec4(finalSky, 1.0);
        return;
      }

      // Blend primary & secondary palette colors + per-stroke complementary jitter + bristle unmixed streaks
      vec3 pigment = mix(baseA, baseB, palMix);
      float streakDelta = (bristleStreak - 0.5) * 0.18 + grooves * 0.06;
      pigment += vColorMix.rgb * 0.16 + streakDelta * (baseB - baseA * 0.6);
      // Thick paint edge catches slightly brighter pure pigment
      pigment = mix(pigment, pigment * 1.14 + vec3(0.03), edgeLip * 0.45);
      pigment = max(pigment, vec3(0.02));

      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 lit = computeOilLighting(vWorldPos, N, V, pigment, shininess, specBoost, shadowLift);

      // Subtle wheat tip golden translucency
      if (layerId > 1.5 && layerId < 2.5) {
        float sunBack = pow(max(dot(-V, normalize(uSunDir)), 0.0), 2.5) * vUv.y;
        lit += uSunColor * sunBack * 0.35;
      }

      float distCam = length(cameraPosition - vWorldPos);
      vec3 finalCol = applyAerialFog(lit, distCam, vWorldPos - cameraPosition);
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `;

  return new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
  });
}

/**
 * Surface-anchored triplanar impasto normal & pigment shader for terrain, cliffs,
 * stepping stones, lighthouse masonry, windmill, and explorer character.
 * Zero screen-space filtering — everything computed from world coordinates & surface normal!
 */
export function createTriplanarImpastoMaterial(
  shared: ImpastoSharedUniforms,
  options: { role: 'terrain' | 'lighthouse' | 'windmill' | 'stone' | 'character' | 'cape' }
): THREE.ShaderMaterial {
  const { role } = options;

  const vertexShader = /* glsl */ `
    ${GLSL_PAINTERLY_COMMON}
    attribute vec3 aBarycentric;
    attribute float aMatZone;

    varying vec3 vBarycentric;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vLocalPos;
    varying float vMatZone;

    void main() {
      vBarycentric = aBarycentric;
      vLocalPos = position;
      vMatZone = aMatZone;

      vec3 pos = position;
      vec3 norm = normal;

      ${
        role === 'cape'
          ? /* glsl */ `
        // Multi-frequency wind-billowing cloth cape (y goes from 0 at shoulder collar down to -1.15 at hem)
        float hemWeight = clamp(-pos.y / 1.15, 0.0, 1.0);
        float speed = length(uPlayerVel.xz);
        float flutterFreq = 4.6 + speed * 0.9;
        float wave1 = sin(pos.x * 3.8 + pos.y * 5.2 - uTime * flutterFreq) * 0.14;
        float wave2 = cos(pos.x * 6.5 - pos.y * 7.0 - uTime * (flutterFreq * 1.45)) * 0.06;
        pos.z -= (0.28 + speed * 0.10) * hemWeight * hemWeight + (wave1 + wave2) * hemWeight;
        pos.x += sin(uTime * 3.8 + pos.y * 4.0) * 0.07 * hemWeight;
      `
          : ''
      }

      vec4 wp = modelMatrix * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * norm);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = /* glsl */ `
    ${GLSL_PAINTERLY_COMMON}
    ${GLSL_WIREFRAME_FRAG}

    varying vec3 vBarycentric;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vLocalPos;
    varying float vMatZone;

    // World-space triplanar directional impasto stroke relief
    void sampleTriplanarImpasto(vec3 wp, vec3 wn, out float strokeRidge, out vec3 dabJitter, out vec3 gradN) {
      vec3 blend = abs(wn);
      blend = pow(blend, vec3(3.0));
      blend /= max(blend.x + blend.y + blend.z, 0.0001);

      vec2 uvX = wp.zy * 1.85;
      vec2 uvY = wp.xz * 1.65;
      vec2 uvZ = wp.xy * 1.85;

      float sX = sin(uvX.x * 9.0 + noise2(uvX * 2.2) * 3.5) * 0.5 + 0.5;
      float sY = sin((uvY.x + uvY.y * 0.6) * 8.5 + noise2(uvY * 2.0) * 3.8) * 0.5 + 0.5;
      float sZ = sin(uvZ.x * 9.0 + noise2(uvZ * 2.2) * 3.5) * 0.5 + 0.5;

      strokeRidge = sX * blend.x + sY * blend.y + sZ * blend.z;

      float jX = noise2(floor(uvX * 2.4) * 1.37);
      float jY = noise2(floor(uvY * 2.2) * 1.71);
      float jZ = noise2(floor(uvZ * 2.4) * 1.93);
      float j = jX * blend.x + jY * blend.y + jZ * blend.z;

      dabJitter = vec3(j - 0.5, (noise2(wp.xz * 1.2 + 5.1) - 0.5), 0.5 - j);

      // World-space tangent normal perturbation locked to surface!
      float gx = cos(uvX.x * 9.0 + noise2(uvX * 2.2) * 3.5) * blend.x;
      float gy = cos((uvY.x + uvY.y * 0.6) * 8.5 + noise2(uvY * 2.0) * 3.8) * blend.y;
      float gz = cos(uvZ.x * 9.0 + noise2(uvZ * 2.2) * 3.5) * blend.z;
      gradN = vec3(gy + gz * 0.5, gx * 0.3, gy * 0.7 + gx * 0.5) * 0.34 * uBrushThickness;
    }

    void main() {
      float screenX = gl_FragCoord.x / max(uResolution.x, 1.0);
      if (uWipeEnabled > 0.5 && abs(screenX - uWipePos) < 0.0018) {
        gl_FragColor = vec4(1.0, 0.84, 0.42, 1.0);
        return;
      }

      bool isWire = (uWipeEnabled > 0.5) && (screenX < uWipePos);
      if (isWire) {
        float edge;
        float accent = ${role === 'lighthouse' || role === 'cape' ? '0.85' : role === 'windmill' || role === 'stone' ? '0.55' : '0.18'};
        vec3 wireCol = computeWireframeLook(vBarycentric, accent, edge);
        vec3 fillCol = vec3(0.035, 0.065, 0.13);
        gl_FragColor = vec4(mix(fillCol, wireCol, edge), 1.0);
        return;
      }

      vec3 wn = normalize(vWorldNormal);
      float ridge;
      vec3 dabJit;
      vec3 gradN;
      sampleTriplanarImpasto(vWorldPos, wn, ridge, dabJit, gradN);

      vec3 N = normalize(wn + gradN);
      vec3 albedo = uTerrainA;
      float shininess = 28.0;
      float specBoost = 0.35;

      ${
        role === 'terrain'
          ? /* glsl */ `
        float slope = 1.0 - clamp(wn.y, 0.0, 1.0);
        float meadowNoise = noise2(vWorldPos.xz * 0.18);
        vec3 grassCol = mix(uTerrainA, uTerrainB, meadowNoise);
        // Path blend encoded in vMatZone (0 = terrain, 1 = ochre path)
        grassCol = mix(grassCol, uPathColor, clamp(vMatZone, 0.0, 1.0));
        vec3 cliffCol = mix(uCliffA, uCliffB, noise2(vWorldPos.xy * 0.35 + vWorldPos.zy * 0.35));
        albedo = mix(grassCol, cliffCol, smoothstep(0.18, 0.44, slope));
        // Wet dark cliff waterline foam stain near sea level
        albedo = mix(uCliffB * 0.68, albedo, smoothstep(0.0, 1.7, vWorldPos.y));
        albedo += dabJit * 0.08 + (ridge - 0.5) * 0.09;
      `
          : role === 'stone'
          ? /* glsl */ `
        albedo = mix(uCliffA, uPathColor, 0.35 + 0.35 * noise2(vWorldPos.xz * 0.8));
        albedo += dabJit * 0.10 + (ridge - 0.5) * 0.10;
        specBoost = 0.45;
      `
          : role === 'lighthouse'
          ? /* glsl */ `
        // Alternating bold red & cream horizontal masonry bands encoded in vMatZone / localY
        float band = step(0.5, fract((vWorldPos.y - 8.2) * 0.24));
        vec3 bandCol = mix(uLighthouseCream, uLighthouseRed, band);
        // Stone plinth below y = 10.6
        float isPlinth = 1.0 - smoothstep(10.3, 10.7, vWorldPos.y);
        // Dark iron gallery & cupola roof when vMatZone > 0.5
        vec3 ironCol = mix(uCliffB * 0.6, uLighthouseRed * 0.8, vMatZone - 1.0);
        albedo = vMatZone > 0.8 ? ironCol : mix(bandCol, uCliffA * 1.05, isPlinth);
        albedo += dabJit * 0.06 + (ridge - 0.5) * 0.07;
        shininess = 40.0;
        specBoost = 0.48;
      `
          : role === 'windmill'
          ? /* glsl */ `
        albedo = mix(uWindmillWall, uWindmillWood, clamp(vMatZone, 0.0, 1.0));
        albedo += dabJit * 0.08 + (ridge - 0.5) * 0.08;
      `
          : role === 'cape'
          ? /* glsl */ `
        float hemTrim = smoothstep(0.95, 1.16, -vLocalPos.y);
        float weave = sin(vLocalPos.x * 26.0 + vLocalPos.y * 18.0) * 0.08;
        albedo = mix(uCapeColor * (0.88 + 0.28 * ridge + weave), uBeamColor * 0.92, hemTrim * 0.65) + dabJit * 0.08;
        shininess = 28.0;
        specBoost = 0.42;
      `
          : /* glsl */ `
        // Explorer body parts encoded via vMatZone: 0=tunic navy, 1=hat/boots leather, 2=skin, 3=brass lantern
        vec3 tunic = mix(uSkyTop * 0.9, uOceanDeep * 1.25, 0.5);
        vec3 leather = uWindmillWood * 1.15;
        vec3 skin = vec3(0.92, 0.74, 0.62);
        vec3 brass = uBeamColor;
        albedo = vMatZone < 0.5 ? tunic : (vMatZone < 1.5 ? leather : (vMatZone < 2.5 ? skin : brass));
        albedo += (ridge - 0.5) * 0.06;
      `
      }

      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 lit = computeOilLighting(vWorldPos, N, V, max(albedo, vec3(0.03)), shininess, specBoost, 0.3);
      float distCam = length(cameraPosition - vWorldPos);
      vec3 finalCol = applyAerialFog(lit, distCam, vWorldPos - cameraPosition);
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `;

  return new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader,
    fragmentShader,
    side: role === 'cape' ? THREE.DoubleSide : THREE.FrontSide,
  });
}

export function createImpastoOceanMaterial(shared: ImpastoSharedUniforms): THREE.ShaderMaterial {
  const vertexShader = /* glsl */ `
    ${GLSL_PAINTERLY_COMMON}
    ${GLSL_OCEAN_WAVES}

    attribute vec3 aBarycentric;
    varying vec3 vBarycentric;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vCrest;

    void main() {
      vBarycentric = aBarycentric;
      vec4 baseWp = modelMatrix * vec4(position, 1.0);
      float wH;
      vec3 wN;
      float crest;
      evalOceanWave(baseWp.xz, uTime, wH, wN, crest);

      baseWp.y = wH;
      vWorldPos = baseWp.xyz;
      vWorldNormal = wN;
      vCrest = crest;
      gl_Position = projectionMatrix * viewMatrix * baseWp;
    }
  `;

  const fragmentShader = /* glsl */ `
    ${GLSL_PAINTERLY_COMMON}
    ${GLSL_WIREFRAME_FRAG}

    varying vec3 vBarycentric;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying float vCrest;

    void main() {
      float screenX = gl_FragCoord.x / max(uResolution.x, 1.0);
      if (uWipeEnabled > 0.5 && abs(screenX - uWipePos) < 0.0018) {
        gl_FragColor = vec4(1.0, 0.84, 0.42, 1.0);
        return;
      }

      bool isWire = (uWipeEnabled > 0.5) && (screenX < uWipePos);
      if (isWire) {
        float edge;
        vec3 wireCol = computeWireframeLook(vBarycentric, 0.35, edge);
        vec3 fillCol = vec3(0.025, 0.055, 0.12);
        gl_FragColor = vec4(mix(fillCol, wireCol, edge), 1.0);
        return;
      }

      // World-space directional impasto brushstroke ridges across moving waves
      vec2 waveUV = vWorldPos.xz * 0.72 + vec2(uTime * 0.25, -uTime * 0.18);
      float strokeA = sin(waveUV.x * 5.2 + noise2(waveUV * 1.4) * 4.0);
      float strokeB = cos(waveUV.y * 6.5 - noise2(waveUV.yx * 1.6) * 3.5);
      vec3 N = normalize(vWorldNormal + vec3(strokeA, 0.0, strokeB) * 0.24 * uBrushThickness);

      vec3 waterCol = mix(uOceanDeep, uOceanShallow, smoothstep(0.15, 0.82, vCrest + strokeA * 0.12));
      // Whitecap streaks along high crests
      float foam = smoothstep(0.68, 0.94, vCrest + strokeB * 0.14);
      waterCol = mix(waterCol, uFoamColor, foam * 0.75);

      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 lit = computeOilLighting(vWorldPos, N, V, waterCol, 58.0, 0.92, 0.28);

      // Sky reflection Fresnel sheen across wave troughs
      float fres = pow(1.0 - max(dot(N, V), 0.0), 3.4);
      vec3 reflCol = mix(uSkyHorizon, uSkyMid, 0.45);
      lit = mix(lit, reflCol, fres * 0.34);

      float distCam = length(cameraPosition - vWorldPos);
      vec3 finalCol = applyAerialFog(lit, distCam, vWorldPos - cameraPosition);
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `;

  return new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader,
    fragmentShader,
  });
}

export function createLighthouseBeamMaterial(shared: ImpastoSharedUniforms): THREE.ShaderMaterial {
  const vertexShader = /* glsl */ `
    varying vec3 vNormalView;
    varying vec3 vViewPos;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vViewPos = -mvPos.xyz;
      vNormalView = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform vec3 uBeamColor;
    uniform float uBeamStrength;
    uniform float uWipeEnabled;
    uniform float uWipePos;
    uniform vec2 uResolution;
    uniform float uTime;

    varying vec3 vNormalView;
    varying vec3 vViewPos;
    varying vec2 vUv;

    void main() {
      float screenX = gl_FragCoord.x / max(uResolution.x, 1.0);
      if (uWipeEnabled > 0.5 && screenX < uWipePos) discard;

      vec3 V = normalize(vViewPos);
      float edgeFade = pow(abs(dot(normalize(vNormalView), V)), 1.6);
      // ConeGeometry UV.y goes 0 at base (far end) -> 1 at apex (lighthouse lantern)
      float distFade = pow(clamp(vUv.y, 0.0, 1.0), 1.35);
      float shimmer = 0.9 + 0.1 * sin(vUv.x * 24.0 + uTime * 2.5);
      float alpha = edgeFade * distFade * shimmer * clamp(0.15 + 0.09 * uBeamStrength, 0.12, 0.36);
      gl_FragColor = vec4(uBeamColor * (1.2 + 0.45 * uBeamStrength), alpha);
    }
  `;

  return new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

export function createSkyDomeMaterial(shared: ImpastoSharedUniforms): THREE.ShaderMaterial {
  const vertexShader = /* glsl */ `
    attribute vec3 aBarycentric;
    varying vec3 vBarycentric;
    varying vec3 vWorldDir;

    void main() {
      vBarycentric = aBarycentric;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = /* glsl */ `
    ${GLSL_PAINTERLY_COMMON}
    ${GLSL_WIREFRAME_FRAG}
    varying vec3 vBarycentric;
    varying vec3 vWorldDir;

    void main() {
      float screenX = gl_FragCoord.x / max(uResolution.x, 1.0);
      if (uWipeEnabled > 0.5 && abs(screenX - uWipePos) < 0.0018) {
        gl_FragColor = vec4(1.0, 0.84, 0.42, 1.0);
        return;
      }

      bool isWire = (uWipeEnabled > 0.5) && (screenX < uWipePos);
      if (isWire) {
        float edge;
        vec3 wireCol = computeWireframeLook(vBarycentric, 0.12, edge);
        vec3 fillCol = vec3(0.02, 0.045, 0.10);
        gl_FragColor = vec4(mix(fillCol, wireCol * 0.45, edge), 1.0);
        return;
      }

      vec3 dir = normalize(vWorldDir);
      float elev = clamp(dir.y, 0.0, 1.0);
      vec3 baseSky = mix(
        uSkyHorizon,
        mix(uSkyMid, uSkyTop, smoothstep(0.16, 0.78, elev)),
        smoothstep(0.0, 0.34, elev)
      );

      // Swirling oil underpainting texture in sky dome
      float swirlN = noise2(dir.xz * 7.5 + vec2(dir.y * 4.0, uTime * 0.03));
      baseSky = mix(baseSky, uSkyAccent, swirlN * 0.18);

      // Radiant Sun / Starry Crescent Moon Vortex orb in sky
      vec3 sunD = normalize(uSunDir);
      float sunDot = max(dot(dir, sunD), 0.0);
      float disc = smoothstep(0.992, 0.9975, sunDot);
      float halo = pow(sunDot, 12.0) * 0.65 + pow(sunDot, 48.0) * 0.9;
      vec3 celestial = uSunColor * halo + uSunCoreColor * disc * 1.45;

      // Subtle starry shimmer spots when Starry Nocturne is active
      float starField = pow(noise2(dir.xy * 55.0 + dir.zy * 55.0), 18.0) * uStarIntensity * 2.2;
      vec3 col = baseSky + celestial + uStarGlow * starField;
      col = mix(col, uFogColor, smoothstep(0.14, 0.0, elev) * 0.45);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  return new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
  });
}
