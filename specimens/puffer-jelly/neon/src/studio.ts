import * as THREE from 'three';
import { ColourwaySpec } from './palettes';

export interface StudioRig {
  envMap: THREE.Texture;
  cyclorama: THREE.Mesh;
  shadowPlane: THREE.Mesh;
  causticMesh: THREE.Mesh;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  updateCaustic: (
    x: number,
    z: number,
    heightAboveTable: number,
    footprintRadius: number,
    inflation: number,
    squash: number,
    palette: ColourwaySpec,
    time: number
  ) => void;
  dispose: () => void;
}

/**
 * Generates a high-dynamic-range FloatType equirectangular studio softbox map
 * with two crisp overhead softboxes, a warm cream bounce floor, and dark macro
 * studio negative-fill flags so wet jelly speculars read like studio photography.
 */
function createStudioEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const width = 512;
  const height = 256;
  const data = new Float32Array(width * height * 4);

  const smoothstep = (edge0: number, edge1: number, x: number): number => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height; // 0 = bottom (-Y), 1 = top (+Y) in DataTexture
    const theta = (1 - v) * Math.PI; // 0 = zenith (+Y), PI = nadir (-Y)
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const phi = (u - 0.5) * Math.PI * 2;
      const dx = sinTheta * Math.cos(phi);
      const dy = cosTheta;
      const dz = sinTheta * Math.sin(phi);

      // Warm-cream base studio cyclorama ambience
      const horizonBlend = smoothstep(-0.35, 0.55, dy);
      let r = 0.86 * (1 - horizonBlend) + 0.96 * horizonBlend;
      let g = 0.81 * (1 - horizonBlend) + 0.94 * horizonBlend;
      let b = 0.73 * (1 - horizonBlend) + 0.89 * horizonBlend;

      // Subtle warm tabletop bounce below horizon
      if (dy < 0) {
        const bounce = smoothstep(0, -0.6, dy);
        r = r * (1 - 0.15 * bounce) + 0.92 * 0.15 * bounce;
        g = g * (1 - 0.15 * bounce) + 0.86 * 0.15 * bounce;
        b = b * (1 - 0.15 * bounce) + 0.76 * 0.15 * bounce;
      }

      // Studio dark negative-fill flags on left/right sides for crisp glass/jelly contour definition
      const sideBand = smoothstep(0.52, 0.86, Math.abs(dx)) * (1 - smoothstep(0.18, 0.55, Math.abs(dy)));
      const flagAtten = 1 - 0.62 * sideBand;
      r *= flagAtten;
      g *= flagAtten;
      b *= flagAtten;

      // Overhead Main Key Softbox (front-left-top, warm daylight)
      {
        const kx = -0.36;
        const ky = 0.78;
        const kz = 0.51;
        const kLen = Math.hypot(kx, ky, kz);
        const align = (dx * kx + dy * ky + dz * kz) / kLen;
        // Soft rectangular softbox falloff
        const rectCore = smoothstep(0.84, 0.94, align);
        const rectHalo = smoothstep(0.68, 0.90, align);
        const boost = rectCore * 4.6 + rectHalo * 0.85;
        r += boost * 1.02;
        g += boost * 0.98;
        b += boost * 0.91;
      }

      // Secondary Overhead Strip Rim Softbox (back-right-top, cool crisp studio white)
      {
        const rx = 0.54;
        const ry = 0.66;
        const rz = -0.52;
        const rLen = Math.hypot(rx, ry, rz);
        const align = (dx * rx + dy * ry + dz * rz) / rLen;
        const core = smoothstep(0.86, 0.955, align);
        const halo = smoothstep(0.72, 0.91, align);
        const boost = core * 4.2 + halo * 0.75;
        r += boost * 0.95;
        g += boost * 0.99;
        b += boost * 1.06;
      }

      // Low Warm Fill Bounce Card (front-right, gentle catchlight)
      {
        const fx = 0.65;
        const fy = 0.22;
        const fz = 0.72;
        const fLen = Math.hypot(fx, fy, fz);
        const align = (dx * fx + dy * fy + dz * fz) / fLen;
        const card = smoothstep(0.87, 0.96, align);
        r += card * 1.9;
        g += card * 1.75;
        b += card * 1.55;
      }

      // Overhead top diffuser dome fill
      const zenith = smoothstep(0.84, 0.98, dy);
      r += zenith * 1.3;
      g += zenith * 1.28;
      b += zenith * 1.22;

      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 1.0;
    }
  }

  const hdrTex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  hdrTex.mapping = THREE.EquirectangularReflectionMapping;
  hdrTex.colorSpace = THREE.LinearSRGBColorSpace;
  hdrTex.magFilter = THREE.LinearFilter;
  hdrTex.minFilter = THREE.LinearFilter;
  hdrTex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(hdrTex);
  hdrTex.dispose();
  pmrem.dispose();

  return envRT.texture;
}

/**
 * Seamless warm-cream photography cyclorama (infinity cove) grading smoothly
 * from #f4f1ea on the upper sweep to #eae4d8 across the studio tabletop.
 */
function createCycloramaMesh(): THREE.Mesh {
  const geom = new THREE.SphereGeometry(42, 48, 32);
  // Flatten lower hemisphere cleanly into a seamless infinity tabletop at y = -0.02
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < 0) {
      // Smooth floor cove curve
      y = -0.015;
    } else if (y < 7.5) {
      const t = y / 7.5;
      y = -0.015 + 7.5 * Math.pow(t, 1.32);
    }
    pos.setXYZ(i, x, y, z);
  }
  geom.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopCream: { value: new THREE.Color('#f4f1ea') },
      uFloorCream: { value: new THREE.Color('#eae4d8') },
      uSpotlightPool: { value: new THREE.Color('#faf7f0') },
      uEdgeWarmth: { value: new THREE.Color('#e3dbcc') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopCream;
      uniform vec3 uFloorCream;
      uniform vec3 uSpotlightPool;
      uniform vec3 uEdgeWarmth;
      varying vec3 vWorldPos;

      void main() {
        // Vertical studio sweep gradient: tabletop (#eae4d8) -> upper sweep (#f4f1ea)
        float h = clamp(vWorldPos.y / 14.0, 0.0, 1.0);
        float sweepCurve = smoothstep(0.0, 1.0, pow(h, 0.65));
        vec3 col = mix(uFloorCream, uTopCream, sweepCurve);

        // Soft overhead photography key pool centered on the tabletop specimen area
        float radial = length(vWorldPos.xz);
        float tablePool = exp(-radial * radial * 0.024) * (1.0 - smoothstep(0.0, 4.5, vWorldPos.y));
        col = mix(col, uSpotlightPool, tablePool * 0.55);

        // Gentle cyclorama horizon crease warmth (barely perceptible photographic depth)
        float farEdge = smoothstep(10.0, 34.0, radial) * (1.0 - smoothstep(2.0, 14.0, vWorldPos.y));
        col = mix(col, uEdgeWarmth, farEdge * 0.42);

        // Subtle warm paper-studio grain dithering to eliminate 8-bit banding
        float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        col += dither * (1.2 / 255.0);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Dynamic studio contact shadow + delicate refractive translucent jelly caustic glow
 * positioned directly beneath the puffer on the tabletop.
 */
function createCausticFloorMesh(): THREE.Mesh {
  const geom = new THREE.PlaneGeometry(11, 11, 1, 1);
  geom.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uCenter: { value: new THREE.Vector2(0, 0) },
      uRadius: { value: 1.0 },
      uHeight: { value: 0.0 },
      uInflation: { value: 0.0 },
      uSquash: { value: 0.0 },
      uTime: { value: 0.0 },
      uCausticColor: { value: new THREE.Color('#f5b342') },
      uCausticIntensity: { value: 0.92 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec2 uCenter;
      uniform float uRadius;
      uniform float uHeight;
      uniform float uInflation;
      uniform float uSquash;
      uniform float uTime;
      uniform vec3 uCausticColor;
      uniform float uCausticIntensity;
      varying vec3 vWorldPos;

      void main() {
        vec2 rel = vWorldPos.xz - uCenter;
        // Slight directional offset matching key light from front-left-top
        vec2 shadowRel = rel - vec2(0.16, -0.11) * (0.28 + uHeight * 0.35);
        float dist = length(shadowRel);

        // Spread widens and softens gracefully when airborne or inflated
        float spread = uRadius * (1.0 + uHeight * 0.28 + max(uSquash, 0.0) * 0.25);
        float normD = dist / max(0.35, spread);

        // Soft warm-taupe studio ambient occlusion contact shadow (never muddy black)
        float airFade = exp(-uHeight * 0.36);
        float coreContact = exp(-normD * normD * 2.3) * (0.44 + 0.16 * max(uSquash, 0.0)) * airFade;
        float widePenumbra = exp(-normD * normD * 0.65) * 0.20 * exp(-uHeight * 0.18);
        float shadowAlpha = clamp(coreContact + widePenumbra, 0.0, 0.56);

        // Luminous refractive translucent jelly caustic glow right underneath & radiating out!
        vec2 causticRel = rel - vec2(0.28, -0.20) * (0.36 + uHeight * 0.20);
        float cDist = length(causticRel) / max(0.36, spread * 1.05);
        float angle = atan(causticRel.y, causticRel.x);
        // Subtle organic refractive caustic arcs
        float ripple = 0.84 + 0.16 * sin(angle * 3.0 + uTime * 1.3) * cos(cDist * 4.5 - uTime * 0.8);
        float centerFocus = exp(-cDist * cDist * 1.85);
        float causticRing = exp(-pow((cDist - 0.68) * 2.8, 2.0)) * 0.88;
        float jellyTransmission = mix(0.62, 1.15, uInflation);
        float causticStrength = (centerFocus * 0.90 + causticRing * 0.72) * ripple * jellyTransmission * uCausticIntensity * exp(-uHeight * 0.24);

        // Warm taupe contact shadow mixed cleanly with rich jewel-tinted refractive jelly caustic
        vec3 shadowTint = vec3(0.30, 0.25, 0.20);
        vec3 jewelCaustic = uCausticColor * 1.18;

        float causticWeight = clamp(causticStrength * 1.45 / max(0.14, shadowAlpha + causticStrength * 0.9), 0.0, 0.86);
        vec3 finalCol = mix(shadowTint, jewelCaustic, causticWeight);
        float totalAlpha = clamp(shadowAlpha * 0.88 + causticStrength * 0.52, 0.0, 0.78);

        // Clean radial fade before quad edge
        float edgeFade = 1.0 - smoothstep(3.8, 5.2, length(vWorldPos.xz));
        totalAlpha *= edgeFade;

        if (totalAlpha < 0.002) discard;

        gl_FragColor = vec4(finalCol, totalAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.y = 0.003;
  mesh.renderOrder = -2;
  return mesh;
}

export function createStudioRig(scene: THREE.Scene, renderer: THREE.WebGLRenderer): StudioRig {
  const envMap = createStudioEnvMap(renderer);
  scene.environment = envMap;
  scene.background = new THREE.Color('#f4f1ea');

  const cyclorama = createCycloramaMesh();
  scene.add(cyclorama);

  // Subtle PCF shadow receiver plane flush on tabletop (y = 0.001)
  const shadowGeom = new THREE.PlaneGeometry(18, 18);
  shadowGeom.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.ShadowMaterial({
    color: new THREE.Color('#5c4e3e'),
    opacity: 0.14,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeom, shadowMat);
  shadowPlane.position.y = 0.001;
  shadowPlane.receiveShadow = true;
  shadowPlane.renderOrder = -3;
  scene.add(shadowPlane);

  const causticMesh = createCausticFloorMesh();
  scene.add(causticMesh);

  // Studio Photography Lighting Rig (calibrated so translucent jewel jelly keeps lush saturation!)
  const hemiLight = new THREE.HemisphereLight('#fffdf8', '#d9ceba', 0.64);
  scene.add(hemiLight);

  // Main overhead softbox key light (front-left-top)
  const keyLight = new THREE.DirectionalLight('#fffaf0', 1.42);
  keyLight.position.set(-4.2, 7.6, 5.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 1.5;
  keyLight.shadow.camera.far = 20;
  const d = 5.4;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.00045;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);

  // Crisp studio backlight rim (drives translucent SSS + crystal spine sparkle)
  const rimLight = new THREE.DirectionalLight('#eef7ff', 0.88);
  rimLight.position.set(4.5, 5.4, -5.0);
  scene.add(rimLight);

  // Warm tabletop bounce fill (front-right)
  const fillLight = new THREE.DirectionalLight('#ffefd9', 0.42);
  fillLight.position.set(4.8, 2.2, 4.4);
  scene.add(fillLight);

  const causticUniforms = (causticMesh.material as THREE.ShaderMaterial).uniforms;

  return {
    envMap,
    cyclorama,
    shadowPlane,
    causticMesh,
    keyLight,
    rimLight,
    fillLight,
    hemiLight,
    updateCaustic: (x, z, heightAboveTable, footprintRadius, inflation, squash, palette, time) => {
      causticUniforms.uCenter.value.set(x, z);
      causticUniforms.uRadius.value = footprintRadius;
      causticUniforms.uHeight.value = Math.max(0, heightAboveTable);
      causticUniforms.uInflation.value = inflation;
      causticUniforms.uSquash.value = squash;
      causticUniforms.uTime.value = time;
      causticUniforms.uCausticColor.value.set(palette.causticColor);
      causticUniforms.uCausticIntensity.value = palette.causticIntensity;
    },
    dispose: () => {
      envMap.dispose();
      cyclorama.geometry.dispose();
      (cyclorama.material as THREE.Material).dispose();
      shadowGeom.dispose();
      shadowMat.dispose();
      causticMesh.geometry.dispose();
      (causticMesh.material as THREE.Material).dispose();
    },
  };
}
