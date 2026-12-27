import * as THREE from 'three';
import { ColourwayPalette } from './types';

export interface StudioRig {
  group: THREE.Group;
  envTexture: THREE.Texture;
  keyLight: THREE.DirectionalLight;
  updateCausticAndShadow: (params: {
    x: number;
    y: number;
    z: number;
    groundRadius: number;
    inflation: number;
    squash: number;
    time: number;
    palette: ColourwayPalette;
  }) => void;
  dispose: () => void;
}

/**
 * Generates a high-contrast procedural photography studio HDR-like environment
 * using PMREMGenerator.fromScene (100% Chrome Metal & WebGL2 safe).
 */
function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xeae3d5);

  // Soft warm-cream studio surround dome
  const domeGeo = new THREE.SphereGeometry(28, 32, 24);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 floorWarm = vec3(0.92, 0.89, 0.83);
        vec3 horizonCream = vec3(0.95, 0.93, 0.89);
        vec3 ceilingSoft = vec3(0.84, 0.82, 0.78);
        vec3 col = h >= 0.0
          ? mix(horizonCream, ceilingSoft, pow(h, 0.75))
          : mix(horizonCream, floorWarm, pow(-h, 0.6));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Overhead primary softbox (crisp bright warm-white studio rectangle)
  const makePanel = (
    w: number,
    h: number,
    colorHex: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number]
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    return { geo, mat };
  };

  const panels = [
    // Main overhead softbox
    makePanel(14, 9, 0xfffcf5, 3.6, [2.5, 11.5, 4.5], [0, 0, 0]),
    // Secondary cool-ivory side fill softbox
    makePanel(9, 10, 0xf7f9ff, 2.4, [-12, 6.0, 5.0], [0, 0, 0]),
    // Warm cream bounce card on right-low
    makePanel(10, 7, 0xfff2da, 1.85, [11, 2.2, 3.5], [0, 0, 0]),
    // Crisp high-back rim light strip for translucent jelly edges & crystal spines
    makePanel(16, 4.2, 0xfffdf8, 3.9, [0, 7.2, -11.5], [0, 0, 0]),
    // Studio negative-fill contrast flags (creates editorial glossy edge contrast!)
    makePanel(6.5, 9, 0x2e2a24, 0.25, [-11, 3.5, -5.5], [0, 0, 0]),
    makePanel(5.5, 8, 0x342f28, 0.28, [11.5, 4.2, -5.0], [0, 0, 0]),
  ];

  const envRT = pmrem.fromScene(envScene, 0.025);
  const envTexture = envRT.texture;

  // Cleanup temp environment scene resources (keep envRT.texture alive)
  domeGeo.dispose();
  domeMat.dispose();
  panels.forEach((p) => {
    p.geo.dispose();
    p.mat.dispose();
  });
  pmrem.dispose();

  return envTexture;
}

export function createStudio(renderer: THREE.WebGLRenderer): StudioRig {
  const group = new THREE.Group();
  const envTexture = createStudioEnvironment(renderer);

  // 1. Seamless Warm-Cream Photography Cyclorama Backdrop Dome
  // Grades effortlessly from #f4f1ea tabletop sweep into #eae4d8 overhead — zero horizon seam!
  const cycGeo = new THREE.SphereGeometry(42, 48, 32);
  const cycMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0xeae4d8) },
      uMidColor: { value: new THREE.Color(0xf2ede4) },
      uLowColor: { value: new THREE.Color(0xf2ede4) },
      uSpotGlow: { value: new THREE.Color(0xfbf9f3) },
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
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uLowColor;
      uniform vec3 uSpotGlow;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vWorldPos);
        // Smooth studio infinity cove curve starting cleanly above the tabletop edge
        float h = d.y;
        vec3 col = h >= 0.0
          ? mix(uMidColor, uTopColor, smoothstep(0.08, 0.56, h))
          : mix(uMidColor, uLowColor, smoothstep(0.0, 0.45, -h));

        // Gentle studio backdrop softbox pool behind specimen
        float backdropSpot = exp(-pow(d.x * 1.25, 2.0) - pow((d.y - 0.16) * 2.0, 2.0));
        col = mix(col, uSpotGlow, backdropSpot * 0.28);

        // Ultra-subtle fine photography paper grain to eliminate 8-bit banding
        float grain = (hash21(gl_FragCoord.xy) - 0.5) * 0.0055;
        col += grain;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const cycMesh = new THREE.Mesh(cycGeo, cycMat);
  cycMesh.renderOrder = -10;
  group.add(cycMesh);

  // 2. Seamless Studio Tabletop Plane (matches cyclorama horizon exactly for zero seam!)
  const tableGeo = new THREE.CircleGeometry(30, 72);
  tableGeo.rotateX(-Math.PI / 2);
  const tableMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uCenterColor: { value: new THREE.Color(0xf6f3ec) },
      uOuterColor: { value: new THREE.Color(0xf2ede4) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vXZ;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vXZ = wp.xz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCenterColor;
      uniform vec3 uOuterColor;
      varying vec2 vXZ;
      void main() {
        float r = length(vXZ);
        vec3 col = mix(uCenterColor, uOuterColor, smoothstep(1.8, 10.5, r));
        float alpha = 1.0 - smoothstep(13.0, 25.0, r);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const tableMesh = new THREE.Mesh(tableGeo, tableMat);
  tableMesh.position.y = -0.004;
  tableMesh.renderOrder = -5;
  group.add(tableMesh);

  // 3. Soft Real Directional PCF Shadow Catcher Plane (ultra-delicate, blends seamlessly with caustic)
  const shadowGeo = new THREE.CircleGeometry(14, 64);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.ShadowMaterial({
    color: 0x4a3d2d,
    opacity: 0.048,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.001;
  shadowPlane.receiveShadow = true;
  shadowPlane.renderOrder = -3;
  group.add(shadowPlane);

  // 4. Dynamic Studio Contact Shadow + Translucent Jelly Refractive Caustic Glow
  const causticGeo = new THREE.PlaneGeometry(8.4, 8.4);
  causticGeo.rotateX(-Math.PI / 2);
  const causticUniforms = {
    uCausticColor: { value: new THREE.Color(0xf4b644) },
    uInflation: { value: 0.0 },
    uAltitude: { value: 0.0 },
    uRadius: { value: 0.82 },
    uSquash: { value: 0.0 },
    uTime: { value: 0.0 },
  };
  const causticMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: causticUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vLocal = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCausticColor;
      uniform float uInflation;
      uniform float uAltitude;
      uniform float uRadius;
      uniform float uSquash;
      uniform float uTime;
      varying vec2 vLocal;

      void main() {
        // Soft natural footprint scaling with inflation, squash & altitude
        float spread = 1.0 + max(0.0, -uSquash) * 0.42 + uAltitude * 0.34;
        vec2 p = vLocal / max(0.42, uRadius * spread);
        float d = length(p);

        // Silky studio diffused ambient occlusion shadow (zero hard edges!)
        float altFade = exp(-uAltitude * 0.48);
        float softBroad = exp(-d * d * (0.95 / (1.0 + uAltitude * 0.55)));
        float coreAO = exp(-d * d * 3.8) * exp(-uAltitude * 1.45) * (1.0 + max(0.0, -uSquash) * 0.55);
        float shadowAlpha = (softBroad * 0.16 * altFade + coreAO * 0.19);

        // Luminous translucent jelly refractive caustic glow directly underneath!
        vec2 cOffset = vec2(-0.18, -0.14) * (1.0 + uAltitude * 0.45);
        vec2 cp = p - cOffset;
        float cd = length(cp);
        float angle = atan(cp.y, cp.x);

        // Soft focused refracted jelly pool + delicate shimmering optical caustic ring
        float poolGlow = exp(-cd * cd * 2.1);
        float lensRing = exp(-pow((cd - (0.48 + uInflation * 0.14)) * 3.2, 2.0));
        float shimmer = 0.62 + 0.38 * sin(cd * 9.5 - uTime * 1.7 + sin(angle * 3.0 + uTime * 0.6) * 1.1);
        float causticStrength = (poolGlow * 0.72 + lensRing * shimmer * (0.42 + 0.44 * uInflation))
          * mix(0.55, 1.0, uInflation)
          * exp(-uAltitude * 0.30);

        vec3 shadowCol = vec3(0.28, 0.23, 0.17);
        vec3 causticTint = mix(uCausticColor, vec3(1.0, 0.985, 0.94), 0.18);

        float totalAlpha = clamp(shadowAlpha + causticStrength * 0.34, 0.0, 0.64);
        vec3 outCol = mix(shadowCol, causticTint, clamp(causticStrength * 1.55, 0.0, 0.92));

        float outerMask = 1.0 - smoothstep(2.8, 4.0, length(vLocal));
        gl_FragColor = vec4(outCol, totalAlpha * outerMask);
      }
    `,
  });
  const causticPlane = new THREE.Mesh(causticGeo, causticMat);
  causticPlane.position.y = 0.0025;
  causticPlane.renderOrder = -2;
  group.add(causticPlane);

  // 5. Photography Studio Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0xfffdf8, 0xeae0ce, 0.95);
  group.add(hemiLight);

  // Overhead primary softbox key light (PCF shadows)
  const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.55);
  keyLight.position.set(3.2, 8.2, 4.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 22.0;
  keyLight.shadow.camera.left = -5.0;
  keyLight.shadow.camera.right = 5.0;
  keyLight.shadow.camera.top = 5.0;
  keyLight.shadow.camera.bottom = -5.0;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 4.2;
  group.add(keyLight);

  // Soft side fill light
  const fillLight = new THREE.DirectionalLight(0xf6f9ff, 0.65);
  fillLight.position.set(-5.8, 3.8, 3.2);
  group.add(fillLight);

  // Back-top studio rim light for luminous crystal jelly silhouette
  const rimLight = new THREE.DirectionalLight(0xfff8e9, 1.15);
  rimLight.position.set(-1.5, 5.5, -6.5);
  group.add(rimLight);

  return {
    group,
    envTexture,
    keyLight,
    updateCausticAndShadow: ({ x, y, z, groundRadius, inflation, squash, time, palette }) => {
      causticPlane.position.set(x, 0.0025, z);
      const altitude = Math.max(0, y - groundRadius);
      causticUniforms.uCausticColor.value.setHex(palette.causticColor);
      causticUniforms.uInflation.value = inflation;
      causticUniforms.uAltitude.value = altitude;
      causticUniforms.uRadius.value = Math.max(0.68, groundRadius);
      causticUniforms.uSquash.value = squash;
      causticUniforms.uTime.value = time;
    },
    dispose: () => {
      cycGeo.dispose();
      cycMat.dispose();
      tableGeo.dispose();
      tableMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      causticGeo.dispose();
      causticMat.dispose();
      envTexture.dispose();
    },
  };
}
