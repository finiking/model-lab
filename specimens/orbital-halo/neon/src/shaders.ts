import * as THREE from 'three';

const NOISE_GLSL = /* glsl */ `
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

float noise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float n000 = hash13(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));

  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

float fbm3D(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  mat3 rot = mat3(
    0.80,  0.60,  0.00,
   -0.60,  0.80,  0.00,
    0.00,  0.00,  1.00
  );
  for (int i = 0; i < 5; i++) {
    v += a * noise3D(p);
    p = rot * p * 2.03 + vec3(17.1, 31.7, 11.3);
    a *= 0.5;
  }
  return v;
}

float fbm3DLow(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise3D(p);
    p = p * 2.05 + vec3(9.2, 13.7, 5.1);
    a *= 0.5;
  }
  return v;
}
`;

export function createRingSurfaceMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.58, 0.74, 0.34).normalize() },
      uRingSpin: { value: 0 },
      uDayTint: { value: new THREE.Color(0xfff5e4) },
      uNightAmbient: { value: new THREE.Color(0x132038) },
      uHazeColor: { value: new THREE.Color(0x4b93df) },
      uHazeStrength: { value: 0.42 },
      uSpaceBlend: { value: 0.0 },
      uEclipseStrength: { value: 0.0 },
      uUmbraCenterTheta: { value: 1.32 },
      uUmbraRadius: { value: 0.62 },
      uRingCenter: { value: new THREE.Vector3(0, 232.5, 0) },
      uNightMode: { value: 0.0 },
      uCityGlowBoost: { value: 1.0 },
      uClipY: { value: -9999.0 },
    },
    vertexShader: /* glsl */ `
      varying float vTheta;
      varying float vAcross;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vTheta = uv.x * 6.28318530718;
        vAcross = uv.y * 2.0 - 1.0;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uRingSpin;
      uniform vec3 uDayTint;
      uniform vec3 uNightAmbient;
      uniform vec3 uHazeColor;
      uniform float uHazeStrength;
      uniform float uSpaceBlend;
      uniform float uEclipseStrength;
      uniform float uUmbraCenterTheta;
      uniform float uUmbraRadius;
      uniform vec3 uRingCenter;
      uniform float uNightMode;
      uniform float uCityGlowBoost;
      uniform float uClipY;

      varying float vTheta;
      varying float vAcross;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      ${NOISE_GLSL}

      void main() {
        if (vWorldPos.y < uClipY) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        vec3 L = normalize(uSunDir + vec3(1e-6));

        // Seamless periodic 3D coordinates around the full 360-degree Ringworld
        float thetaGeo = vTheta + uRingSpin;
        vec3 ringCoord = vec3(cos(thetaGeo) * 4.4, sin(thetaGeo) * 4.4, vAcross * 1.48);

        // Tectonic domain warp for sweeping continents, archipelagos & ocean basins
        vec3 warp = vec3(
          fbm3DLow(ringCoord * 1.35 + vec3(4.2, 1.8, 2.5)),
          fbm3DLow(ringCoord * 1.35 + vec3(11.4, 7.3, 6.1)),
          fbm3DLow(ringCoord * 1.35 + vec3(2.9, 15.6, 9.4))
        ) - 0.5;

        float continent = fbm3D(ringCoord * 1.25 + warp * 0.95);
        float ridgeRaw = fbm3D(ringCoord * 3.1 + warp * 0.55);
        float mountains = 1.0 - abs(ridgeRaw * 2.0 - 1.0);
        mountains = pow(max(mountains, 0.0001), 2.1);

        // Keep an ocean channel near the center and dramatic mountain spines toward the rim edges
        float rimShelf = smoothstep(0.55, 0.98, abs(vAcross)) * 0.24;
        float elev = continent + rimShelf + mountains * 0.22 - 0.53;

        // Smooth valley horizon integration right at theta ~ 0 so foreground fjord blends organically
        float dValley = abs(atan(sin(vTheta), cos(vTheta)));
        float valleyMatch = 1.0 - smoothstep(0.14, 0.42, dValley);
        float valleyChannel = 1.0 - smoothstep(0.14, 0.58, abs(vAcross));
        elev = mix(elev, mix(0.24, -0.18, valleyChannel), valleyMatch * 0.85);

        // Biosphere Albedo Palette: rich turquoise oceans, coastal shelves, conifer-slate highlands, snow spines
        vec3 deepOcean = vec3(0.018, 0.115, 0.245);
        vec3 midOcean = vec3(0.035, 0.255, 0.415);
        vec3 shallowTurquoise = vec3(0.105, 0.485, 0.615);
        vec3 coastSand = vec3(0.46, 0.44, 0.37);
        vec3 lowlandTundra = vec3(0.13, 0.24, 0.23);
        vec3 highlandSlate = vec3(0.22, 0.27, 0.33);
        vec3 ochrePlateau = vec3(0.40, 0.34, 0.26);
        vec3 alpineSnow = vec3(0.76, 0.83, 0.90);

        float isLand = smoothstep(-0.015, 0.025, elev);
        vec3 oceanCol = mix(deepOcean, midOcean, smoothstep(-0.24, -0.05, elev));
        oceanCol = mix(oceanCol, shallowTurquoise, smoothstep(-0.065, -0.005, elev));

        float climate = fbm3DLow(ringCoord * 0.9 + vec3(23.1, 4.4, 8.7));
        vec3 landCol = mix(lowlandTundra, ochrePlateau, smoothstep(0.52, 0.78, climate) * (1.0 - valleyMatch));
        landCol = mix(landCol, coastSand, 1.0 - smoothstep(0.0, 0.045, elev));
        landCol = mix(landCol, highlandSlate, smoothstep(0.11, 0.26, elev));
        float snowMask = smoothstep(0.23, 0.37, elev + mountains * 0.14 + valleyMatch * 0.05);
        landCol = mix(landCol, alpineSnow, snowMask);

        vec3 surfaceAlbedo = mix(oceanCol, landCol, isLand);

        // Drifting miniature swirling cloud bands + soft cloud shadow on oceans/continents
        float cloudDrift = uTime * 0.0085;
        vec3 cloudCoord = vec3(
          cos(thetaGeo + cloudDrift) * 5.6,
          sin(thetaGeo + cloudDrift) * 5.6,
          vAcross * 1.95
        );
        vec3 cloudWarp = vec3(
          fbm3DLow(cloudCoord * 1.2 + vec3(0.0, uTime * 0.004, 3.1)),
          fbm3DLow(cloudCoord * 1.2 + vec3(7.2, -uTime * 0.003, 1.4)),
          0.0
        ) - 0.5;
        float cloudBase = fbm3D(cloudCoord * 1.45 + cloudWarp * 1.15);
        float cloudWisps = fbm3DLow(cloudCoord * 3.4 - cloudWarp * 0.8);
        float cloudDensity = smoothstep(0.51, 0.77, cloudBase * 0.78 + cloudWisps * 0.28);
        cloudDensity *= 1.0 - smoothstep(0.84, 1.0, abs(vAcross)) * 0.45;
        cloudDensity *= 1.0 - valleyMatch * 0.78;

        // Cloud drop shadow slightly shifted along sun direction
        vec3 shadowCoord = cloudCoord + vec3(0.055, -0.035, 0.025);
        float cloudShadowRaw = fbm3DLow(shadowCoord * 1.45 + cloudWarp * 1.15);
        float cloudShadow = smoothstep(0.52, 0.78, cloudShadowRaw) * (1.0 - valleyMatch * 0.78);
        surfaceAlbedo *= 1.0 - cloudShadow * 0.36;

        // Day / Night Terminator across the 360-degree curved inner ribbon
        float ndotl = dot(N, L);
        // Subtle grazing terminator softness + atmospheric twilight band
        float sunLit = smoothstep(-0.14, 0.22, ndotl);
        float twilightBand = exp(-pow((ndotl + 0.01) / 0.14, 2.0)) * (1.0 - uNightMode * 0.65);

        // Sweeping Solar Eclipse Umbra & Copper-Cobalt Penumbra on the arching ring (world-space locked)
        vec3 relRing = vWorldPos - uRingCenter;
        float worldTheta = atan(-relRing.z, -relRing.y);
        float dUmbra = atan(sin(worldTheta - uUmbraCenterTheta), cos(worldTheta - uUmbraCenterTheta));
        float umbraDist = length(vec2(dUmbra, vAcross * 0.42));
        float umbraMask = 1.0 - smoothstep(uUmbraRadius * 0.52, uUmbraRadius * 1.12, umbraDist);
        float penumbraRing = exp(-pow((umbraDist - uUmbraRadius * 0.84) / max(uUmbraRadius * 0.22, 0.05), 2.0));
        float eclipseShadow = 1.0 - umbraMask * uEclipseStrength * 0.94;

        float daylight = sunLit * eclipseShadow * (1.0 - uNightMode * 0.88);
        float diffuse = max(ndotl, 0.0) * eclipseShadow * (1.0 - uNightMode * 0.90);

        // Ocean sun-glint specular reflection (controlled so oceans stay saturated turquoise, no whiteout)
        vec3 H = normalize(L + V + vec3(1e-6));
        float spec = pow(max(dot(N, H), 0.0001), 64.0) * (1.0 - isLand) * (1.0 - cloudDensity * 0.85);
        vec3 oceanSpec = uDayTint * spec * 0.34 * daylight;

        // Combine lit surface + lit clouds (controlled HDR range so Bloom never blows out sunlit oceans)
        vec3 directLight = uDayTint * (0.20 + 0.82 * diffuse);
        vec3 twilightTint = vec3(0.95, 0.48, 0.26) * twilightBand * 0.32 * eclipseShadow;
        vec3 eclipseRimTint = mix(vec3(0.96, 0.46, 0.18), vec3(0.28, 0.56, 0.95), 0.42)
          * penumbraRing * uEclipseStrength * 0.55 * (0.35 + 0.65 * sunLit);

        vec3 litSurface = surfaceAlbedo * (uNightAmbient + directLight * daylight + twilightTint)
          + surfaceAlbedo * eclipseRimTint
          + oceanSpec;

        vec3 cloudLitColor = mix(
          uNightAmbient * 1.35 + vec3(0.06, 0.11, 0.20),
          vec3(0.84, 0.88, 0.92) * uDayTint * (0.36 + 0.58 * diffuse) + twilightTint * 1.1,
          daylight
        ) + eclipseRimTint * 0.85;

        vec3 color = mix(litSurface, cloudLitColor, cloudDensity * 0.66);

        // Night-side & Eclipse-Umbra razor-crisp golden city constellations & geometric Forerunner spire points!
        float nightMask = smoothstep(0.42, 0.04, daylight);
        if (nightMask > 0.005) {
          vec3 cityCoord = vec3(cos(thetaGeo) * 38.0, sin(thetaGeo) * 38.0, vAcross * 13.0);
          float urbanCluster = fbm3DLow(cityCoord * 0.42);
          float urbanFine = noise3D(cityCoord * 6.5);
          float urbanPin = noise3D(cityCoord * 14.5);
          float coastZone = smoothstep(-0.015, 0.055, elev) * (1.0 - smoothstep(0.20, 0.34, elev));
          float cityMask = smoothstep(0.54, 0.76, urbanCluster)
            * smoothstep(0.68, 0.93, urbanFine * 0.45 + urbanPin * 0.65)
            * coastZone * (1.0 - cloudDensity * 0.62);

          // Fine pinpoint golden city grids & orbital coastline lights
          vec3 goldenCities = vec3(1.0, 0.78, 0.40) * cityMask * 2.2;

          // Razor-sharp tiny sapphire Forerunner beacon pinpoints (no large blobs!)
          float spirePin = smoothstep(0.87, 0.96, noise3D(cityCoord * 5.2 + vec3(3.7, 9.1, 1.2)))
            * smoothstep(0.60, 0.88, noise3D(cityCoord * 12.0 + vec3(1.3, 4.7, 8.2)))
            * isLand * (1.0 - cloudDensity * 0.5);
          vec3 sapphireSpireLights = vec3(0.35, 0.82, 1.0) * spirePin * 2.4;

          // Delicate sapphire-violet aurora ribbons along the dark upper arch
          float auroraWave = sin(thetaGeo * 14.0 + vAcross * 7.0 + uTime * 0.35) * 0.5 + 0.5;
          float auroraBand = fbm3DLow(vec3(cos(thetaGeo) * 7.0, sin(thetaGeo) * 7.0, vAcross * 2.6 - uTime * 0.04));
          float auroraRibbon = smoothstep(0.62, 0.84, auroraBand) * smoothstep(0.38, 0.88, abs(vAcross)) * auroraWave;
          vec3 miniAurora = mix(vec3(0.20, 0.68, 1.0), vec3(0.56, 0.32, 0.96), smoothstep(0.45, 0.92, abs(vAcross)))
            * auroraRibbon * (0.35 + uNightMode * 0.48 + uEclipseStrength * 0.30);

          color += (goldenCities + sapphireSpireLights) * nightMask * uCityGlowBoost;
          color += miniAurora * nightMask * 0.58;
        }

        // Electric-blue atmospheric edge glow along the Ringworld rim walls
        float rimGlow = pow(max(smoothstep(0.62, 1.0, abs(vAcross)), 0.0001), 2.0);
        vec3 limbCol = mix(vec3(0.22, 0.56, 0.98), vec3(0.42, 0.78, 1.0), daylight);
        color += limbCol * rimGlow * (0.26 + 0.42 * daylight) * (1.0 - uNightMode * 0.35);

        // Seamless valley-to-sky atmospheric perspective lift (fades cleanly to 0 in Orbital space view)
        float distToCam = length(cameraPosition - vWorldPos);
        float elevAngle = smoothstep(0.02, 0.68, dValley);
        float valleyHaze = (1.0 - uSpaceBlend) * uHazeStrength
          * smoothstep(55.0, 290.0, distToCam)
          * (1.0 - smoothstep(0.45, 1.55, dValley) * 0.78);
        color = mix(color, uHazeColor, clamp(valleyHaze * (1.0 - elevAngle * 0.25), 0.0, 0.72));

        // Subtle sapphire-silver lunar sheen in Polar Night so the overhead arch reads majestically
        color += vec3(0.06, 0.12, 0.24) * uNightMode * (0.45 + 0.55 * (1.0 - abs(vAcross)));

        gl_FragColor = vec4(color, 1.0);
      }
    `,
    side: THREE.FrontSide,
  });
}

export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.58, 0.74, 0.34).normalize() },
      uHorizonColor: { value: new THREE.Color(0x63aef0) },
      uMidSkyColor: { value: new THREE.Color(0x133870) },
      uZenithColor: { value: new THREE.Color(0x03060f) },
      uStarVisibility: { value: 0.92 },
      uSpaceBlend: { value: 0.0 },
      uEclipseStrength: { value: 0.0 },
      uNightMode: { value: 0.0 },
      uClipY: { value: -9999.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uHorizonColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uZenithColor;
      uniform float uStarVisibility;
      uniform float uSpaceBlend;
      uniform float uEclipseStrength;
      uniform float uNightMode;
      uniform float uClipY;

      varying vec3 vDir;
      varying vec3 vWorldPos;

      ${NOISE_GLSL}

      vec3 starLayer(vec3 dir, float scale, float density, float brightness) {
        vec3 p = dir * scale;
        vec3 id = floor(p);
        vec3 f = fract(p) - 0.5;
        float rnd = hash13(id);
        if (rnd < density) return vec3(0.0);

        vec3 offset = vec3(
          hash13(id + 13.7),
          hash13(id + 41.3),
          hash13(id + 79.1)
        ) - 0.5;
        float d = length(f - offset * 0.62);
        float core = smoothstep(0.11, 0.0, d);
        float twinkle = 0.78 + 0.22 * sin(uTime * (1.2 + rnd * 2.5) + rnd * 50.0);

        // Realistic Planck star color temperatures (O/B blue-white, A ivory, G/K warm gold)
        float temp = hash13(id + 109.4);
        vec3 sCol = mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.96, 0.90), smoothstep(0.2, 0.6, temp));
        sCol = mix(sCol, vec3(1.0, 0.82, 0.58), smoothstep(0.75, 0.98, temp));
        return sCol * core * core * brightness * twinkle;
      }

      void main() {
        if (vWorldPos.y < uClipY) discard;

        vec3 d = normalize(vDir + vec3(1e-6));
        float h = clamp(d.y, -0.25, 1.0);

        // Valley atmospheric Rayleigh sky gradient (fades seamlessly to deep cosmos in Orbital view)
        vec3 valleySky = mix(uHorizonColor, uMidSkyColor, smoothstep(-0.02, 0.24, h));
        valleySky = mix(valleySky, uZenithColor, smoothstep(0.16, 0.62, h));

        // Subtle horizon Rayleigh glow band
        float horizonGlow = exp(-pow(max(h, 0.0) / 0.11, 1.65)) * (1.0 - uSpaceBlend);
        valleySky += uHorizonColor * horizonGlow * 0.24;

        // Eclipse amber-cobalt horizon twilight ring
        if (uEclipseStrength > 0.01) {
          float twilight = exp(-pow((h - 0.02) / 0.14, 2.0)) * (1.0 - uSpaceBlend);
          valleySky += vec3(0.78, 0.42, 0.18) * twilight * uEclipseStrength * 0.34;
        }

        // Deep cosmos void for Orbital view & upper zenith
        vec3 spaceBg = vec3(0.008, 0.012, 0.024);
        vec3 col = mix(valleySky, spaceBg, uSpaceBlend);

        // Oblique Milky Way & subtle deep-indigo cosmic nebula band
        vec3 mwAxis = normalize(vec3(0.38, 0.84, -0.39));
        float mwPlane = abs(dot(d, mwAxis));
        float mwBand = exp(-pow(mwPlane / 0.26, 2.0));
        float mwNoise = fbm3DLow(d * 4.5 + vec3(2.1, 6.4, 1.7));
        float mwDust = fbm3DLow(d * 9.5 + vec3(8.3, 1.2, 5.4));
        float starMask = mix(smoothstep(0.06, 0.42, h) * uStarVisibility, 1.0, uSpaceBlend);

        vec3 milkyWay = mix(vec3(0.05, 0.09, 0.19), vec3(0.16, 0.21, 0.34), mwNoise)
          * mwBand * smoothstep(0.28, 0.76, mwNoise) * (1.0 - smoothstep(0.55, 0.85, mwDust) * 0.55);
        col += milkyWay * starMask * (0.55 + uSpaceBlend * 0.75);

        // Three strata of razor-crisp procedural stars
        vec3 stars = vec3(0.0);
        stars += starLayer(d, 130.0, 0.955, 1.45);
        stars += starLayer(d, 235.0, 0.945, 0.88);
        stars += starLayer(d, 380.0, 0.935, 0.48);
        col += stars * starMask;

        // Subtle solar scatter halo (suppressed in Eclipse & soft silver-indigo moonlight in Polar Night)
        float sunDot = max(dot(d, normalize(uSunDir + vec3(1e-6))), 0.0);
        float sunHalo = pow(max(sunDot, 0.0001), 18.0) * 0.18 + pow(max(sunDot, 0.0001), 160.0) * 0.52;
        vec3 haloTint = mix(vec3(1.0, 0.93, 0.78), vec3(0.45, 0.66, 0.98), uNightMode);
        float haloMask = (1.0 - uEclipseStrength * 0.94) * (1.0 - uNightMode * 0.78) * (1.0 - uSpaceBlend * 0.45);
        col += haloTint * sunHalo * haloMask;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

export function createGasGiantMaterial(planetMap: THREE.CanvasTexture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: planetMap },
      uSunDir: { value: new THREE.Vector3(0.58, 0.74, 0.34).normalize() },
      uRingNormal: { value: new THREE.Vector3(0.18, 0.93, 0.32).normalize() },
      uPlanetCenter: { value: new THREE.Vector3(310, 305, -520) },
      uRingInnerR: { value: 112.0 },
      uRingOuterR: { value: 215.0 },
      uEclipseStrength: { value: 0.0 },
      uTime: { value: 0.0 },
      uClipY: { value: -9999.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uRingNormal;
      uniform vec3 uPlanetCenter;
      uniform float uRingInnerR;
      uniform float uRingOuterR;
      uniform float uEclipseStrength;
      uniform float uTime;
      uniform float uClipY;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        if (vWorldPos.y < uClipY) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        vec3 L = normalize(uSunDir + vec3(1e-6));

        vec2 uvDrift = vec2(fract(vUv.x + uTime * 0.0018), vUv.y);
        vec3 albedo = texture2D(uMap, uvDrift).rgb;

        // Analytical shadow cast by the planet's ice rings onto the cloud tops
        float ringShadow = 1.0;
        float denom = dot(L, uRingNormal);
        if (abs(denom) > 0.02) {
          vec3 rel = vWorldPos - uPlanetCenter;
          float tHit = -dot(rel, uRingNormal) / denom;
          if (tHit > 0.0) {
            vec3 hitPos = rel + L * tHit;
            float r = length(hitPos);
            if (r > uRingInnerR && r < uRingOuterR) {
              float rt = (r - uRingInnerR) / (uRingOuterR - uRingInnerR);
              float gap = smoothstep(0.56, 0.59, rt) * (1.0 - smoothstep(0.62, 0.65, rt));
              ringShadow = mix(0.36, 0.88, gap);
            }
          }
        }

        float ndotl = dot(N, L);
        float lit = smoothstep(-0.16, 0.32, ndotl) * ringShadow;
        float diffuse = max(ndotl, 0.0) * ringShadow;

        // Atmospheric Rayleigh scatter along sunlit limb + dramatic backlit crescent rim during eclipse
        float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.2);
        vec3 dayRim = vec3(0.54, 0.74, 0.96) * fresnel * (0.18 + 0.72 * lit);
        vec3 eclipseRim = vec3(1.0, 0.74, 0.36) * pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 4.2) * uEclipseStrength * 1.65;

        // Soft ambient earthshine / deep space fill so night hemisphere isn't flat black
        vec3 nightFill = albedo * vec3(0.035, 0.055, 0.095);
        vec3 sunColor = vec3(1.04, 0.96, 0.86);

        vec3 col = nightFill + albedo * sunColor * (0.15 * lit + 1.05 * diffuse) + dayRim + eclipseRim;
        // During full eclipse, darken front hemisphere deeper so the diamond-ring corona silhouettes dramatically
        col = mix(col, nightFill * 0.75 + eclipseRim, uEclipseStrength * 0.72);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createGasRingMaterial(ringMap: THREE.CanvasTexture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: ringMap },
      uSunDir: { value: new THREE.Vector3(0.58, 0.74, 0.34).normalize() },
      uPlanetCenter: { value: new THREE.Vector3(310, 305, -520) },
      uPlanetRadius: { value: 86.0 },
      uInnerRadius: { value: 112.0 },
      uOuterRadius: { value: 215.0 },
      uEclipseStrength: { value: 0.0 },
      uClipY: { value: -9999.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying float vRadialT;
      uniform float uInnerRadius;
      uniform float uOuterRadius;

      void main() {
        float r = length(position.xy);
        vRadialT = clamp((r - uInnerRadius) / max(uOuterRadius - uInnerRadius, 1.0), 0.0, 1.0);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uPlanetCenter;
      uniform float uPlanetRadius;
      uniform float uEclipseStrength;
      uniform float uClipY;

      varying vec3 vWorldPos;
      varying float vRadialT;

      void main() {
        if (vWorldPos.y < uClipY) discard;

        vec4 tex = texture2D(uMap, vec2(vRadialT, 0.5));
        if (tex.a < 0.015) discard;

        vec3 L = normalize(uSunDir + vec3(1e-6));
        vec3 rel = vWorldPos - uPlanetCenter;

        // Exact analytical planet-cylinder shadow projection across the translucent ice rings
        float alongSun = dot(rel, L);
        float shadow = 1.0;
        if (alongSun < 0.0) {
          vec3 perp = rel - L * alongSun;
          float dAxis = length(perp);
          shadow = smoothstep(uPlanetRadius * 0.96, uPlanetRadius * 1.04, dAxis);
        }

        vec3 litCol = tex.rgb * vec3(1.06, 1.01, 0.93) * (0.12 + 0.94 * shadow);
        // Backlit silvery-gold ice forward scatter during Eclipse
        vec3 eclipseScatter = mix(vec3(0.45, 0.64, 0.92), vec3(1.0, 0.78, 0.44), 0.45)
          * tex.rgb * (0.45 + 0.55 * shadow);

        vec3 col = mix(litCol, eclipseScatter * 0.78, uEclipseStrength * 0.65);
        gl_FragColor = vec4(col, tex.a * (0.86 - uEclipseStrength * 0.14));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function createEclipseCoronaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.0 },
      uDiamondAngle: { value: 2.35 },
      uDiamondBoost: { value: 1.0 },
      uClipY: { value: -9999.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uDiamondAngle;
      uniform float uDiamondBoost;
      uniform float uClipY;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      ${NOISE_GLSL}

      void main() {
        if (vWorldPos.y < uClipY) discard;
        if (uIntensity < 0.005) discard;

        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);

        // Inner occultation radius matching the Gas Giant silhouette (radius ~0.275 of corona quad)
        float occultR = 0.268;
        float outside = smoothstep(occultR - 0.014, occultR + 0.008, r);

        // Streaming solar corona rays & delicate magnetic streamers (tight sculpted falloff — zero whiteout!)
        float rayNoise1 = noise3D(vec3(cos(angle) * 7.0, sin(angle) * 7.0, uTime * 0.18));
        float rayNoise2 = noise3D(vec3(cos(angle) * 16.0, sin(angle) * 16.0, -uTime * 0.25 + r * 3.0));
        float streamers = 0.42 + 0.48 * rayNoise1 + 0.30 * rayNoise2;

        float radialFalloff = exp(-max(r - occultR, 0.0) * 12.2);
        float innerRing = exp(-pow((r - occultR - 0.005) / 0.013, 2.0));
        float outerGlow = exp(-max(r - occultR, 0.0) * 6.2) * (1.0 - smoothstep(0.62, 0.98, r));

        // Crisp jewel-like Diamond-Ring flare bead peeking past the planet's darkened limb
        vec2 beadPos = vec2(cos(uDiamondAngle), sin(uDiamondAngle)) * (occultR + 0.009);
        vec2 dp = p - beadPos;
        float dBead = length(dp);
        float diamondCore = exp(-dBead * 30.0) * 1.85 + exp(-dBead * 10.5) * 0.46;

        // Delicate optical diffraction spikes & slim horizontal anamorphic streak from the diamond bead
        float spikeH = exp(-abs(dp.y) * 95.0) * exp(-abs(dp.x) * 4.2) * 0.82;
        float spikeV = exp(-abs(dp.x) * 85.0) * exp(-abs(dp.y) * 11.0) * 0.36;
        float diag1 = exp(-abs(dp.x * 0.707 + dp.y * 0.707) * 96.0) * exp(-dBead * 9.5) * 0.32;
        float diag2 = exp(-abs(dp.x * 0.707 - dp.y * 0.707) * 96.0) * exp(-dBead * 9.5) * 0.32;

        vec3 coronaCol = vec3(0.68, 0.84, 1.0) * radialFalloff * streamers * 0.62
          + vec3(1.0, 0.68, 0.32) * innerRing * 1.05
          + vec3(0.28, 0.54, 0.94) * outerGlow * 0.22;

        vec3 diamondCol = vec3(1.0, 0.94, 0.78) * (diamondCore + spikeV + diag1 + diag2)
          + vec3(0.76, 0.89, 1.0) * spikeH;

        vec3 total = (coronaCol * outside + diamondCol * uDiamondBoost) * uIntensity;
        float alpha = clamp(max(max(total.r, total.g), total.b), 0.0, 0.98);
        gl_FragColor = vec4(total, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createWaterMaterial(reflectionTexture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tReflection: { value: reflectionTexture },
      uTextureMatrix: { value: new THREE.Matrix4() },
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.58, 0.74, 0.34).normalize() },
      uSunColor: { value: new THREE.Color(0xfff4df) },
      uShallowColor: { value: new THREE.Color(0x1f6d8c) },
      uDeepColor: { value: new THREE.Color(0x061930) },
      uSkyTint: { value: new THREE.Color(0x52a8f2) },
      uReflectionStrength: { value: 0.92 },
      uFogColor: { value: new THREE.Color(0x4b93df) },
      uFogDensity: { value: 0.0038 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uTextureMatrix;
      attribute float aShoreDepth;
      varying vec4 vReflUv;
      varying vec3 vWorldPos;
      varying float vDepth;

      void main() {
        vDepth = aShoreDepth;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vReflUv = uTextureMatrix * worldPos;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tReflection;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSkyTint;
      uniform float uReflectionStrength;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying vec4 vReflUv;
      varying vec3 vWorldPos;
      varying float vDepth;

      // Analytical serene alpine fjord ripple gradient
      vec2 waveGradient(vec2 p, float t) {
        vec2 g = vec2(0.0);
        // 5 multi-directional capillary & gentle swell harmonics
        float p1 = dot(p, vec2(0.42, 0.68)) + t * 0.72;
        g += vec2(0.42, 0.68) * cos(p1) * 0.022;

        float p2 = dot(p, vec2(-0.78, 0.51)) + t * 0.95;
        g += vec2(-0.78, 0.51) * cos(p2) * 0.016;

        float p3 = dot(p, vec2(1.35, -0.92)) - t * 1.25;
        g += vec2(1.35, -0.92) * cos(p3) * 0.011;

        float p4 = dot(p, vec2(-2.15, -1.68)) + t * 1.68;
        g += vec2(-2.15, -1.68) * cos(p4) * 0.0065;

        float p5 = dot(p, vec2(3.40, 2.55)) - t * 2.10;
        g += vec2(3.40, 2.55) * cos(p5) * 0.0038;

        return g;
      }

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-6));
        float dist = length(cameraPosition - vWorldPos);

        // Keep gentle crisp alpine ripples legible across the full fjord length without shimmering
        float rippleFade = 1.0 / (1.0 + dist * 0.0055);
        vec2 grad = waveGradient(vWorldPos.xz, uTime) * rippleFade;
        vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));

        // Projective planar reflection lookup perturbed gently by wave normal
        vec2 projUv = vReflUv.xy / max(vReflUv.w, 0.0001);
        vec2 reflUv = clamp(projUv + N.xz * (0.042 + 0.025 * smoothstep(0.0, 50.0, dist)), vec2(0.003), vec2(0.997));
        vec3 reflected = texture2D(tReflection, reflUv).rgb;

        // Schlick Fresnel with high mirror clarity at low grazing angles (Lake View!)
        float ndotv = max(dot(N, V), 0.0);
        float fresnel = 0.06 + 0.94 * pow(max(1.0 - ndotv, 0.0001), 3.6);
        fresnel = clamp(fresnel * 1.12, 0.14, 0.96);

        // Glacial fjord depth color (turquoise near rocky shelves -> deep sapphire center)
        float depthT = smoothstep(0.0, 2.6, vDepth);
        vec3 waterBody = mix(uShallowColor, uDeepColor, depthT);

        // Subtle glacial shoreline ripple frost line
        float shoreLine = (1.0 - smoothstep(0.02, 0.36, vDepth))
          * (0.45 + 0.55 * sin(vWorldPos.x * 1.9 + vWorldPos.z * 1.7 + uTime * 1.3));
        vec3 foamTint = mix(uSkyTint * 0.85, vec3(0.84, 0.94, 1.0), 0.65);

        vec3 col = mix(waterBody, reflected * uReflectionStrength, fresnel);
        col = mix(col, foamTint, clamp(shoreLine * 0.28, 0.0, 0.32));

        // Crisp sun / eclipse corona specular glitter path across ripples
        vec3 L = normalize(uSunDir + vec3(1e-6));
        vec3 H = normalize(L + V + vec3(1e-6));
        float specTight = pow(max(dot(N, H), 0.0001), 220.0);
        float specBroad = pow(max(dot(N, H), 0.0001), 28.0);
        col += uSunColor * (specTight * 1.45 + specBroad * 0.12);

        // Atmospheric distance fog matching valley haze
        float fogAmt = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
        col = mix(col, uFogColor, clamp(fogAmt, 0.0, 0.78));

        // Feather exact shoreline contact seamlessly
        float edgeAlpha = smoothstep(-0.08, 0.16, vDepth);
        gl_FragColor = vec4(col, edgeAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

export function createSkyBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uCoreColor: { value: new THREE.Color(0xe6f8ff) },
      uOuterColor: { value: new THREE.Color(0x3cb8ff) },
      uClipY: { value: -9999.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uCoreColor;
      uniform vec3 uOuterColor;
      uniform float uClipY;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        if (vWorldPos.y < uClipY) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-6));

        // Soft volumetric cylindrical edge fade
        float facing = abs(dot(N, V));
        float radialCore = pow(max(facing, 0.0001), 3.6);
        float radialHalo = pow(max(facing, 0.0001), 1.35);

        // Upward harmonic energy pulses & fine plasma interference bands
        float pulse1 = 0.72 + 0.28 * sin(vUv.y * 26.0 - uTime * 3.4);
        float pulse2 = 0.80 + 0.20 * sin(vUv.y * 62.0 - uTime * 6.8 + vUv.x * 6.28318);
        float streak = 0.82 + 0.18 * sin(vUv.x * 37.699 + uTime * 0.9);

        // Smooth fade at emission base and far upper Ringworld altitude
        float vFade = smoothstep(0.0, 0.045, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        float baseFlare = exp(-vUv.y * 14.0) * 0.85;

        vec3 col = (uOuterColor * radialHalo * 0.72 + uCoreColor * (radialCore * 1.15 + baseFlare * radialHalo))
          * pulse1 * pulse2 * streak * vFade * uIntensity;

        float alpha = clamp((radialHalo * 0.65 + radialCore * 0.55) * vFade * uIntensity, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createAuroraMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
      uClipY: { value: -9999.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec3 pos = position;
        // Gentle billowing magnetic curtain sway
        float sway = sin(uv.x * 10.5 + uTime * 0.42) * 3.2
          + cos(uv.x * 21.0 - uTime * 0.65) * 1.4;
        pos.z += sway * (0.35 + 0.65 * uv.y);
        pos.x += cos(uv.x * 7.2 + uTime * 0.28) * 1.6 * uv.y;

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uClipY;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      ${NOISE_GLSL}

      void main() {
        if (vWorldPos.y < uClipY) discard;
        if (uOpacity < 0.005) discard;

        // Sculpted sapphire-cobalt-violet silk curtain folds (crisp drapery, ZERO neon green, ZERO milky blob)
        float fold1 = sin(vUv.x * 42.0 + uTime * 0.55 + sin(vUv.x * 10.5 - uTime * 0.32) * 2.6);
        float fold2 = noise3D(vec3(vUv.x * 20.0, vUv.y * 2.0 - uTime * 0.14, uTime * 0.18));
        float rays = smoothstep(-0.08, 0.95, fold1 * 0.56 + (fold2 - 0.28) * 1.15);
        rays = pow(max(rays, 0.0001), 1.65);

        float vProfile = smoothstep(0.0, 0.16, vUv.y) * pow(max(1.0 - vUv.y, 0.0001), 1.55);
        float hEdge = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));

        vec3 baseSapphire = vec3(0.20, 0.72, 1.0);
        vec3 midCobalt = vec3(0.18, 0.42, 0.98);
        vec3 topViolet = vec3(0.62, 0.28, 0.98);

        vec3 grad = mix(baseSapphire, midCobalt, smoothstep(0.08, 0.46, vUv.y));
        grad = mix(grad, topViolet, smoothstep(0.42, 0.88, vUv.y));

        float intensity = rays * vProfile * hEdge * uOpacity;
        gl_FragColor = vec4(grad * intensity * 1.18, clamp(intensity * 0.92, 0.0, 0.86));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createRingAtmoRimMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0.28 },
      uColor: { value: new THREE.Color(0x52c4ff) },
      uClipY: { value: -9999.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColor;
      uniform float uClipY;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        if (vWorldPos.y < uClipY) discard;
        // Soft exponential atmospheric decay upward from the inner ring edge into space
        float fade = pow(max(1.0 - vUv.y, 0.0001), 2.8) * smoothstep(0.0, 0.06, vUv.y);
        gl_FragColor = vec4(uColor * fade * uOpacity, fade * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export const CinematicPostShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1440, 810) },
    uStreakIntensity: { value: 0.10 },
    uVignette: { value: 0.22 },
    uStreakTint: { value: new THREE.Color(0x52c4ff) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uStreakIntensity;
    uniform float uVignette;
    uniform vec3 uStreakTint;

    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // Smooth continuous micro-anamorphic horizontal optical sheen on HDR highlights (zero discrete ghost dots!)
      vec2 texel = vec2(1.0 / max(uResolution.x, 1.0), 0.0);
      vec3 streak = vec3(0.0);
      float weights[6];
      weights[0] = 0.24;
      weights[1] = 0.20;
      weights[2] = 0.16;
      weights[3] = 0.12;
      weights[4] = 0.08;
      weights[5] = 0.05;

      for (int i = 1; i <= 6; i++) {
        float off = float(i) * 1.45;
        vec3 sL = texture2D(tDiffuse, clamp(vUv - texel * off, vec2(0.001), vec2(0.999))).rgb;
        vec3 sR = texture2D(tDiffuse, clamp(vUv + texel * off, vec2(0.001), vec2(0.999))).rgb;
        float bL = clamp(max(sL.r, max(sL.g, sL.b)) - 1.05, 0.0, 2.0);
        float bR = clamp(max(sR.r, max(sR.g, sR.b)) - 1.05, 0.0, 2.0);
        streak += (sL * bL + sR * bR) * weights[i - 1];
      }

      col += streak * uStreakTint * uStreakIntensity;

      // Subtle cinema optical vignette (never muddy)
      vec2 centered = vUv * 2.0 - 1.0;
      float vig = 1.0 - dot(centered * vec2(0.78, 0.92), centered * vec2(0.78, 0.92)) * uVignette;
      col *= clamp(vig, 0.64, 1.0);

      gl_FragColor = vec4(col, base.a);
    }
  `,
};
