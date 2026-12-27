import * as THREE from 'three';
import type { TextureBundle } from '../textures';
import type { SharedTangMaterials } from './tangRoof';
import { TOWER_CENTER_X, TOWER_CENTER_Z } from './tierTop';

export interface TierSubSystem {
  group: THREE.Group;
  update: (
    time: number,
    dt: number,
    wheelAngle: number,
    shaftAngle: number,
    weather: 'lantern' | 'day' | 'snow',
    festivalFactor: number
  ) => void;
}

/** Build an extruded spoked wooden/bronze spur gear with real trapezoidal involute-style teeth! */
function createSpurGear(
  teeth: number,
  pitchRadius: number,
  thickness: number,
  rimMat: THREE.Material,
  spokeMat: THREE.Material,
  hubMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const moduleSize = (pitchRadius * 2) / teeth;
  const addendum = moduleSize * 0.42;
  const dedendum = moduleSize * 0.48;
  const outerR = pitchRadius + addendum;
  const rootR = Math.max(0.18, pitchRadius - dedendum);

  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.62;
    const a4 = a0 + step * 0.74;

    if (i === 0) shape.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    else shape.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);

    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  // Inner spoked cutout hole for authentic museum mechanical silhouette
  const innerRimR = rootR * 0.74;
  if (innerRimR > 0.28) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerRimR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const gearGeo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  gearGeo.translate(0, 0, -thickness * 0.5);
  const rimMesh = new THREE.Mesh(gearGeo, rimMat);
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  g.add(rimMesh);

  // 6 sturdy wooden/bronze radial spokes
  const spokeCount = 6;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(innerRimR * 1.98, 0.13, thickness * 0.62),
      spokeMat
    );
    spoke.rotation.z = a;
    g.add(spoke);
  }

  // Cast bronze central hub boss
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(Math.min(0.28, rootR * 0.34), Math.min(0.28, rootR * 0.34), thickness * 1.35, 14),
    hubMat
  );
  hub.rotation.x = Math.PI / 2;
  g.add(hub);

  return g;
}

/** Build a 45-degree Bronze Bevel Crown Gear (锥齿轮) aligned along local +Z axis */
function createBevelGear(
  teeth: number,
  radius: number,
  bronzeMat: THREE.Material,
  goldMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const coneBase = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.68, radius, 0.24, 24),
    bronzeMat
  );
  coneBase.rotation.x = Math.PI / 2;
  g.add(coneBase);

  const toothGeo = new THREE.BoxGeometry(0.11, 0.16, 0.24);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const t = new THREE.Mesh(toothGeo, goldMat);
    const r = radius * 0.86;
    t.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.09);
    t.rotation.z = a;
    t.rotation.y = Math.cos(a) * 0.42;
    t.rotation.x = -Math.sin(a) * 0.42;
    g.add(t);
  }

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.34, 12), goldMat);
  hub.rotation.x = Math.PI / 2;
  hub.position.z = -0.10;
  g.add(hub);

  return g;
}

/** Custom GLSL Anti-Reflective Fresnel Acrylic Cutaway Glass (transmission: 0, depthWrite: false — 100% Chrome Metal safe!) */
function createFresnelAcrylicMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uEdgeColor: { value: new THREE.Color('#a4d4e8') },
      uWarmGlint: { value: new THREE.Color('#f4c878') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uEdgeColor;
      uniform vec3 uWarmGlint;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float ndv = abs(dot(normalize(vNormalW), V));
        float fresnel = pow(max(1.0 - ndv, 1e-5), 3.4);

        // Crisp bevel border highlight along outer acrylic edge
        float edgeX = min(vUv.x, 1.0 - vUv.x);
        float edgeY = min(vUv.y, 1.0 - vUv.y);
        float edgeDist = min(edgeX, edgeY);
        float borderRim = 1.0 - smoothstep(0.0, 0.022, edgeDist);

        // Subtle diagonal museum reflection sheen
        float sheen = exp(-pow(max((vUv.x * 0.8 + vUv.y * 0.5 - 0.68) * 6.5, 1e-5), 2.0)) * 0.08;

        vec3 col = mix(uEdgeColor, uWarmGlint, borderRim * 0.65 + sheen * 2.0);
        // Ultra-clear museum optical acrylic center (~0.012 alpha) so subterranean gears & waterwheel are 100% razor sharp!
        float alpha = clamp(0.012 + fresnel * 0.065 + borderRim * 0.28 + sheen * 0.45, 0.0, 0.36);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/** Animated GLSL Subterranean Water Channel & Caustics Material */
function createSubWaterMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: Record<string, THREE.IUniform>;
} {
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uSpeed: { value: 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      varying vec2 vUv;
      varying vec3 vPos;

      float causticPattern(vec2 uv, float t) {
        vec2 p = uv * 7.5;
        float a = sin(p.x + t * 2.1 + cos(p.y * 1.4 - t * 1.5));
        float b = cos(p.y * 1.8 - t * 1.9 + sin(p.x * 1.2 + t * 1.2));
        return pow(max(0.5 + 0.5 * a * b, 1e-5), 3.0);
      }

      void main() {
        vec2 flowUv = vec2(vUv.x * 2.4 - uTime * 0.38 * uSpeed, vUv.y * 1.2);
        float c1 = causticPattern(flowUv, uTime * 0.8);
        float c2 = causticPattern(flowUv * 1.45 + vec2(1.7, 0.6), -uTime * 0.65);
        float caustic = clamp(c1 * 0.65 + c2 * 0.55, 0.0, 1.0);

        // Foam turbulence around waterwheel tailrace (vUv.x near 0.28)
        float splashZone = exp(-pow(max((vUv.x - 0.30) * 5.2, 1e-5), 2.0));
        float foam = splashZone * (0.45 + 0.55 * sin(vUv.y * 18.0 + uTime * 7.0));

        vec3 deepJade = vec3(0.025, 0.11, 0.14);
        vec3 causticGlow = vec3(0.22, 0.48, 0.50);
        vec3 warmLampBounce = vec3(0.76, 0.44, 0.16) * (0.12 + 0.14 * caustic);

        vec3 col = deepJade + causticGlow * caustic * 0.42 + warmLampBounce + vec3(0.62, 0.78, 0.82) * foam * 0.34;
        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });

  return { material, uniforms };
}

/**
 * TIER -1 (-8.4m to -1.15m): Subterranean Tang Hydraulic Engine Vault (地下暗渠水车机关)
 * - Dark rosewood & inlaid-brass museum plinth with engraved front nameplate
 * - Stone-arched vaulted hydraulic chamber illuminated by 6 warm oil-lamp wall sconces & water caustics
 * - Elevated aqueduct flume + animated foaming overshot waterfall cascade
 * - Massive 16-spoke wooden & bronze overshot waterwheel (巨型水车)
 * - Accurately meshing Spur Gear Train (24T -> 16T -> 18T) + 90° Bevel Crown Drive (14T -> 14T)
 *   -> Central Vertical Gilded Drive Shaft rising straight into the Lantern Tower & Armillary Sphere
 *   + Auxiliary Tang Water-Clock Escapement Wheel & Balance Governor (枢轮擒纵天衡)
 * - Crystal-clear Fresnel Anti-Reflective Acrylic Cutaway Showcase
 */
export function buildTierSub(
  textures: TextureBundle,
  sharedMats: SharedTangMaterials
): TierSubSystem {
  const group = new THREE.Group();

  const rosewoodMat = new THREE.MeshStandardMaterial({
    map: textures.darkWoodMap,
    color: new THREE.Color('#3a2016'),
    roughness: 0.42,
    metalness: 0.08,
  });

  const inlaidBrassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfa34c'),
    metalness: 0.80,
    roughness: 0.36,
  });

  const agedOakMat = new THREE.MeshStandardMaterial({
    map: textures.darkWoodMap,
    color: new THREE.Color('#6b462b'),
    roughness: 0.78,
  });

  const bronzeGearMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b68942'),
    metalness: 0.80,
    roughness: 0.34,
  });

  const vaultStoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMasonryMap,
    bumpMap: textures.stoneMasonryBump,
    bumpScale: 0.05,
    color: new THREE.Color('#5a606a'),
    roughness: 0.90,
  });

  const darkRockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#272b33'),
    roughness: 0.92,
  });

  // =========================================================================
  // 1. STEPPED DARK ROSEWOOD & INLAID-BRASS MUSEUM PLINTH (Y = -9.55 .. -8.35)
  // =========================================================================
  const plinthBottom = new THREE.Mesh(new THREE.BoxGeometry(23.8, 0.55, 23.8), rosewoodMat);
  plinthBottom.position.y = -9.28;
  plinthBottom.receiveShadow = true;
  group.add(plinthBottom);

  const plinthMid = new THREE.Mesh(new THREE.BoxGeometry(22.8, 0.48, 22.8), rosewoodMat);
  plinthMid.position.y = -8.78;
  group.add(plinthMid);

  const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(22.1, 0.22, 22.1), rosewoodMat);
  plinthCap.position.y = -8.46;
  group.add(plinthCap);

  const plinthBrassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b68c3e'),
    metalness: 0.62,
    roughness: 0.56,
  });

  // Thin gleaming brushed-brass perimeter molding bands around plinth (matte-brushed to prevent bloom glare)
  for (const [w, y] of [
    [23.88, -9.02],
    [22.86, -8.56],
    [22.18, -8.34],
  ]) {
    const brassFrame = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, w), plinthBrassMat);
    brassFrame.position.y = y;
    group.add(brassFrame);
  }

  // Front Engraved Brushed-Brass Museum Nameplate (大唐上元夜 · 巨型花灯楼与水运浑天仪)
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: textures.plinthPlaqueMap,
    metalness: 0.55,
    roughness: 0.35,
  });
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.92, 0.08), plaqueMat);
  plaque.position.set(0, -8.98, 11.72);
  plaque.rotation.x = -0.18;
  group.add(plaque);

  // =========================================================================
  // 2. SUBTERRANEAN STONE-ARCHED HYDRAULIC VAULT CHAMBER (Y = -8.35 .. -1.15)
  //    Water channel & giant waterwheel positioned directly below Qujiang Canal (Z = +4.2)
  //    so the ENTIRE hydraulic mechanism is 100% visible through the front acrylic cutaway!
  // =========================================================================
  const SUB_CHANNEL_Z = 4.2;

  // Vault Floor with recessed water channel trench along X (Z in [1.6, 6.8])
  const floorBack = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.75, 12.2), vaultStoneMat);
  floorBack.position.set(0, -7.98, -4.5);
  floorBack.receiveShadow = true;
  group.add(floorBack);

  const floorFront = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.75, 3.8), vaultStoneMat);
  floorFront.position.set(0, -7.98, 8.7);
  floorFront.receiveShadow = true;
  group.add(floorFront);

  // Channel floor bed
  const channelBed = new THREE.Mesh(new THREE.BoxGeometry(21.4, 0.25, 5.4), darkRockMat);
  channelBed.position.set(0, -8.22, SUB_CHANNEL_Z);
  group.add(channelBed);

  // Back Vault Masonry Wall (Z = -10.35) & Left Vault Wall (X = -10.35)
  // Front (+Z) & Right (+X) remain OPEN for the crystal-clear cutaway showcase!
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(21.4, 7.2, 0.65), vaultStoneMat);
  backWall.position.set(0, -4.75, -10.42);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.65, 7.2, 21.4), vaultStoneMat);
  leftWall.position.set(-10.42, -4.75, 0);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  // Stone Arch Pilasters & Semicircular Vaulted Blind Arches + Warm Recessed Oil-Lamp Sconces!
  const sconceFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffdf92'),
    emissive: new THREE.Color('#ff9d36'),
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const sconceGlowMat = new THREE.SpriteMaterial({
    map: textures.glowSpriteMap,
    color: new THREE.Color('#ffaa46'),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Back wall 4 pilasters + 3 arches + 4 warm oil-lamp sconces
  for (let i = 0; i < 4; i++) {
    const px = -7.2 + i * 4.8;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.75, 7.0, 0.65), vaultStoneMat);
    pil.position.set(px, -4.75, -9.85);
    group.add(pil);

    // Oil lamp bronze wall bracket & glowing flame
    const sconce = new THREE.Group();
    sconce.position.set(px, -4.15, -9.38);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.10, 0.14, 8), inlaidBrassMat);
    sconce.add(bowl);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), flameMat);
    fl.position.y = 0.16;
    sconce.add(fl);
    sconceFlames.push(fl);

    const halo = new THREE.Sprite(sconceGlowMat);
    halo.position.y = 0.22;
    halo.scale.set(1.6, 1.6, 1);
    sconce.add(halo);
    group.add(sconce);

    if (i < 3) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.28, 8, 20, Math.PI),
        vaultStoneMat
      );
      arch.position.set(px + 2.4, -3.55, -9.85);
      group.add(arch);
    }
  }

  // 2 Additional Oil-Lamp Sconces on the Left Masonry Wall (illuminating the giant waterwheel!)
  for (const lz of [-5.8, 2.2]) {
    const sconce = new THREE.Group();
    sconce.position.set(-9.92, -4.25, lz);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.10, 0.14, 8), inlaidBrassMat);
    sconce.add(bowl);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), flameMat);
    fl.position.y = 0.16;
    sconce.add(fl);
    sconceFlames.push(fl);
    const halo = new THREE.Sprite(sconceGlowMat);
    halo.position.y = 0.22;
    halo.scale.set(1.6, 1.6, 1);
    sconce.add(halo);
    group.add(sconce);
  }

  // Heavy Vault Ceiling Timber Truss Beams spanning cleanly underneath Tier 0
  for (const bz of [-8.0, -4.8, 0.6, 5.2]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.36, 0.34), agedOakMat);
    beam.position.set(0, -1.42, bz);
    group.add(beam);
  }

  // Animated Subterranean Water Channel (GLSL caustics & foam tailrace directly under Qujiang Canal!)
  const { material: subWaterMat, uniforms: subWaterUniforms } = createSubWaterMaterial();
  const subWaterMesh = new THREE.Mesh(new THREE.PlaneGeometry(20.6, 5.2, 24, 8), subWaterMat);
  subWaterMesh.rotation.x = -Math.PI / 2;
  subWaterMesh.position.set(0, -7.45, SUB_CHANNEL_Z);
  group.add(subWaterMesh);

  // =========================================================================
  // 3. ELEVATED STONE AQUEDUCT FLUME & ANIMATED OVERSHOT WATERFALL CASCADE
  // =========================================================================
  const flumeY = -2.48;
  // Wooden/stone overhead intake flume extending from Left Wall (X = -10.1) to top of waterwheel (X = -4.35)
  const flumeFloor = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.16, 1.24), agedOakMat);
  flumeFloor.position.set(-7.2, flumeY, SUB_CHANNEL_Z);
  group.add(flumeFloor);
  for (const sz of [-0.58, 0.58]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.46, 0.12), agedOakMat);
    side.position.set(-7.2, flumeY + 0.22, SUB_CHANNEL_Z + sz);
    group.add(side);
  }
  // Stone support arch under flume
  const flumePier = new THREE.Mesh(new THREE.BoxGeometry(0.68, 5.5, 1.4), vaultStoneMat);
  flumePier.position.set(-8.3, -5.3, SUB_CHANNEL_Z);
  group.add(flumePier);

  // Water ribbon inside flume + curving overshot waterfall cascade pouring onto waterwheel buckets!
  const waterfallUniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uSpeed: { value: 1.0 },
  };
  const waterfallMat = new THREE.ShaderMaterial({
    uniforms: waterfallUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      varying vec2 vUv;
      void main() {
        float streak1 = sin(vUv.y * 22.0 + sin(vUv.x * 16.0 - uTime * 9.0 * uSpeed) * 1.4);
        float streak2 = cos(vUv.x * 28.0 - uTime * 13.0 * uSpeed);
        float foam = smoothstep(0.15, 0.95, 0.55 + 0.25 * streak1 + 0.25 * streak2);
        vec3 col = mix(vec3(0.20, 0.54, 0.58), vec3(0.76, 0.88, 0.90), foam);
        float alpha = 0.60 + foam * 0.28;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const flumeWater = new THREE.Mesh(new THREE.PlaneGeometry(5.7, 0.96), waterfallMat);
  flumeWater.rotation.x = -Math.PI / 2;
  flumeWater.position.set(-7.2, flumeY + 0.22, SUB_CHANNEL_Z);
  group.add(flumeWater);

  // Curved waterfall pouring cleanly from inside the wooden flume directly onto the waterwheel buckets at Z = SUB_CHANNEL_Z!
  const fallCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.55, flumeY + 0.14, 0),
    new THREE.Vector3(-3.55, flumeY - 0.14, 0),
    new THREE.Vector3(-2.55, -4.05, 0),
    new THREE.Vector3(-2.22, -7.45, 0),
  ]);
  const fallGeo = new THREE.TubeGeometry(fallCurve, 18, 0.28, 10, false);
  fallGeo.scale(1, 1, 1.45);
  const waterfallMesh = new THREE.Mesh(fallGeo, waterfallMat);
  waterfallMesh.position.z = SUB_CHANNEL_Z;
  group.add(waterfallMesh);

  // Animated water spray droplets tumbling off descending wheel buckets
  const SPRAY_COUNT = 42;
  const sprayGeo = new THREE.SphereGeometry(0.065, 5, 5);
  const sprayMat = new THREE.MeshStandardMaterial({
    color: 0xbfe6ec,
    emissive: 0x3b7b84,
    emissiveIntensity: 0.40,
    transparent: true,
    opacity: 0.72,
    roughness: 0.2,
  });
  const sprayInst = new THREE.InstancedMesh(sprayGeo, sprayMat, SPRAY_COUNT);
  group.add(sprayInst);

  // =========================================================================
  // 4. MASSIVE SPOKED WOODEN & BRONZE OVERSHOT WATERWHEEL (巨型水车)
  //    Exact Mechanical Center: (-4.44, -5.50, +4.20), Radius = 2.46m
  //    100% unobstructed through front acrylic showcase in Hero AND Close-Up views!
  // =========================================================================
  const WHEEL_X = -4.44;
  const GEAR_Y = -5.50;
  const GEAR_FRONT_Z = 5.65;

  const waterwheelGroup = new THREE.Group();
  waterwheelGroup.position.set(WHEEL_X, GEAR_Y, SUB_CHANNEL_Z);

  const wheelR = 2.46;
  // Twin heavy oak outer rims + bronze reinforcing tire rings
  for (const dz of [-0.52, 0.52]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelR, 0.14, 10, 32), agedOakMat);
    rim.position.z = dz;
    rim.castShadow = true;
    waterwheelGroup.add(rim);

    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(wheelR - 0.42, 0.08, 8, 32), bronzeGearMat);
    innerRim.position.z = dz;
    waterwheelGroup.add(innerRim);

    // 16 Radial Oak Spokes + Bronze Gussets
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(wheelR * 1.94, 0.11, 0.09), agedOakMat);
      spoke.rotation.z = a;
      spoke.position.z = dz * 0.9;
      waterwheelGroup.add(spoke);
    }
  }

  // 24 Angled Timber Overshot Water Buckets / Paddles (水斗) bridging both rims!
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const bucket = new THREE.Group();
    bucket.position.set(Math.cos(a) * (wheelR - 0.18), Math.sin(a) * (wheelR - 0.18), 0);
    bucket.rotation.z = a + 0.35;

    const backBoard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 1.04), agedOakMat);
    bucket.add(backBoard);
    const lipBoard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 1.04), bronzeGearMat);
    lipBoard.position.set(0.16, 0.10, 0);
    bucket.add(lipBoard);
    waterwheelGroup.add(bucket);
  }

  // Heavy bronze axle shaft connecting Waterwheel (Z = +4.2) forward to Gear 1 (Z = +5.65)
  const wheelAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.20, 3.2, 12),
    inlaidBrassMat
  );
  wheelAxle.rotation.x = Math.PI / 2;
  wheelAxle.position.z = 0.55;
  waterwheelGroup.add(wheelAxle);

  // SPUR GEAR 1 (24T, pitch radius = 1.44m) mounted coaxially on Waterwheel axle at Z = +5.65!
  const gear1 = createSpurGear(24, 1.44, 0.28, bronzeGearMat, agedOakMat, inlaidBrassMat);
  gear1.position.z = GEAR_FRONT_Z - SUB_CHANNEL_Z; // +1.45 local -> world Z = +5.65!
  waterwheelGroup.add(gear1);
  group.add(waterwheelGroup);

  // Heavy Timber & Stone A-Frame Pillow-Block Piers supporting the Waterwheel & Gear Train
  const makeBearingPier = (x: number, z: number, height: number) => {
    const p = new THREE.Group();
    p.position.set(x, -7.65, z);
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, height, 0.44), agedOakMat);
    col.position.y = height * 0.5;
    p.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.52), inlaidBrassMat);
    cap.position.y = height;
    p.add(cap);
    group.add(p);
  };
  makeBearingPier(WHEEL_X, 2.85, 2.15);
  makeBearingPier(WHEEL_X, 6.45, 2.15);
  makeBearingPier(-2.04, 6.45, 2.15);
  makeBearingPier(0.0, 6.45, 2.15);
  makeBearingPier(0.0, 1.65, 2.15);

  // =========================================================================
  // 5. MECHANICALLY ACCURATE INTERLOCKING GEAR TRAIN & LONG HORIZONTAL DRIVE SHAFT
  // =========================================================================
  // SPUR GEAR 2 (16T, pitch radius = 0.96m) at X = -2.04, Z = +5.65 (center dist = 2.40m EXACT!)
  const gear2Group = new THREE.Group();
  gear2Group.position.set(-2.04, GEAR_Y, GEAR_FRONT_Z);
  const gear2 = createSpurGear(16, 0.96, 0.26, inlaidBrassMat, bronzeGearMat, inlaidBrassMat);
  gear2Group.add(gear2);
  const axle2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.65, 10), bronzeGearMat);
  axle2.rotation.x = Math.PI / 2;
  gear2Group.add(axle2);
  group.add(gear2Group);

  // SPUR GEAR 3 (18T, pitch radius = 1.08m) at X = 0.0, Z = +5.65 (center dist = 2.04m EXACT!)
  // Drives a long gleaming horizontal bronze shaft running back along -Z straight to the Tower's Vertical Axis at Z = -2.2!
  const gear3Group = new THREE.Group();
  gear3Group.position.set(TOWER_CENTER_X, GEAR_Y, GEAR_FRONT_Z);
  const gear3 = createSpurGear(18, 1.08, 0.26, bronzeGearMat, agedOakMat, inlaidBrassMat);
  gear3Group.add(gear3);

  const shaftLen = GEAR_FRONT_Z - (TOWER_CENTER_Z + 0.66); // 5.65 - (-1.54) = 7.19m!
  const shaft3 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, shaftLen + 0.8, 12), inlaidBrassMat);
  shaft3.rotation.x = Math.PI / 2;
  shaft3.position.z = -shaftLen * 0.5 + 0.2;
  gear3Group.add(shaft3);

  // Secondary display gear halfway along the front-to-back driveshaft for rich visual motion
  const midDriveWheel = createSpurGear(16, 0.86, 0.20, inlaidBrassMat, bronzeGearMat, inlaidBrassMat);
  midDriveWheel.position.z = -2.6; // World Z = +3.05 (clearly visible right in front!)
  gear3Group.add(midDriveWheel);

  // Bevel Pinion facing -Z at world Z = -1.53 to mesh cleanly at 90° with Vertical Tower Shaft's Crown Bevel!
  const bevelPinion = createBevelGear(14, 0.64, bronzeGearMat, inlaidBrassMat);
  bevelPinion.rotation.y = Math.PI;
  bevelPinion.position.z = -shaftLen; // World Z = -1.54!
  gear3Group.add(bevelPinion);
  group.add(gear3Group);

  // Heavy Stone & Bronze Central Thrust Bearing Pier directly under the Vertical Shaft!
  const thrustPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.94, 2.2, 8),
    vaultStoneMat
  );
  thrustPedestal.position.set(TOWER_CENTER_X, -7.1, TOWER_CENTER_Z);
  group.add(thrustPedestal);

  const thrustCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.56, 0.42, 12),
    inlaidBrassMat
  );
  thrustCup.position.set(TOWER_CENTER_X, -5.82, TOWER_CENTER_Z);
  group.add(thrustCup);

  // CENTRAL VERTICAL DRIVE SHAFT (X = 0, Z = -2.2, Y = -5.65 straight up to -1.15!)
  const verticalShaftGroup = new THREE.Group();
  verticalShaftGroup.position.set(TOWER_CENTER_X, 0, TOWER_CENTER_Z);

  const vShaftRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, 4.75, 14),
    inlaidBrassMat
  );
  vShaftRod.position.y = -3.45;
  verticalShaftGroup.add(vShaftRod);

  // Horizontal 45° Bevel Crown Wheel (14T) facing -Y, meshing directly with Bevel Pinion!
  const bevelCrown = createBevelGear(14, 0.64, bronzeGearMat, inlaidBrassMat);
  bevelCrown.rotation.x = Math.PI / 2; // Faces -Y
  bevelCrown.position.y = -4.84;
  verticalShaftGroup.add(bevelCrown);

  // Upper Horizontal Bronze Spur Gear (20T, pitch radius = 1.12m) driving the Tang Clockwork Escapement!
  const upperDriveGear = createSpurGear(20, 1.12, 0.22, inlaidBrassMat, bronzeGearMat, inlaidBrassMat);
  upperDriveGear.rotation.x = Math.PI / 2;
  upperDriveGear.position.y = -3.10;
  verticalShaftGroup.add(upperDriveGear);

  // Ceiling bronze shaft collar where shaft exits into Tier 0 Marble Pedestal
  const ceilingCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.64, 0.30, 16),
    bronzeGearMat
  );
  ceilingCollar.position.y = -1.32;
  group.add(ceilingCollar);
  ceilingCollar.position.set(TOWER_CENTER_X, -1.32, TOWER_CENTER_Z);
  group.add(verticalShaftGroup);

  // RIGHT-SIDE TANG WATER-CLOCK ESCAPEMENT & BALANCE GOVERNOR (一行水运枢轮擒纵天衡)
  // Meshes accurately with upperDriveGear (r = 1.12) at X = +1.12 + 0.78 = +1.90, Y = -3.10, Z = -2.20!
  const escapementGroup = new THREE.Group();
  escapementGroup.position.set(1.90, -3.10, TOWER_CENTER_Z);

  const escWheel = createSpurGear(14, 0.78, 0.20, bronzeGearMat, inlaidBrassMat, bronzeGearMat);
  escWheel.rotation.x = Math.PI / 2;
  escapementGroup.add(escWheel);

  const escSpindle = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 4.5, 10), bronzeGearMat);
  escSpindle.position.y = -2.25;
  escapementGroup.add(escSpindle);

  // Secondary lower bronze flywheel on escapement spindle for rich kinetic visual depth!
  const flywheel = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 8, 28), inlaidBrassMat);
  flywheel.rotation.x = Math.PI / 2;
  flywheel.position.y = -2.35;
  escapementGroup.add(flywheel);
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.08), bronzeGearMat);
    sp.rotation.y = (i * Math.PI) / 4;
    sp.position.y = -2.35;
    escapementGroup.add(sp);
  }
  group.add(escapementGroup);

  // Oscillating Bronze Balance Lever (天衡擒纵杆) prominently visible on the front-right of the vault!
  const governorFrame = new THREE.Group();
  governorFrame.position.set(4.85, -5.25, 4.45);

  const govStand = new THREE.Mesh(new THREE.BoxGeometry(0.36, 4.8, 0.36), agedOakMat);
  govStand.position.y = -0.2;
  governorFrame.add(govStand);

  const govArmPivot = new THREE.Group();
  govArmPivot.position.y = 1.45;
  const govBeam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.14), inlaidBrassMat);
  govArmPivot.add(govBeam);
  for (const sx of [-1.55, 1.55]) {
    const weight = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), bronzeGearMat);
    weight.position.x = sx;
    govArmPivot.add(weight);
  }
  governorFrame.add(govArmPivot);
  group.add(governorFrame);

  // Decorative carved subterranean inspection walkway along front-right cutaway
  const catwalk = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.16, 1.35), agedOakMat);
  catwalk.position.set(5.4, -7.25, 8.2);
  group.add(catwalk);

  // =========================================================================
  // 6. CRYSTAL-CLEAR ANTI-REFLECTIVE FRESNEL ACRYLIC CUTAWAY SHOWCASE
  //    (transmission: 0, depthWrite: false — ZERO blur, 100% Metal safe!)
  // =========================================================================
  const acrylicMat = createFresnelAcrylicMaterial();
  const caseH = 7.18;
  const caseY = -4.76;
  const caseHalf = 10.82;

  // Front (+Z) & Right (+X) crystal-clear acrylic viewing panes
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(21.64, caseH), acrylicMat);
  frontGlass.position.set(0, caseY, caseHalf);
  frontGlass.renderOrder = 10;
  group.add(frontGlass);

  const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(21.64, caseH), acrylicMat);
  rightGlass.rotation.y = Math.PI / 2;
  rightGlass.position.set(caseHalf, caseY, 0);
  rightGlass.renderOrder = 10;
  group.add(rightGlass);

  // Brushed-Brass Corner Clamps & Hairline Museum Showcase Rails
  for (const [cx, cz] of [
    [-caseHalf, caseHalf],
    [caseHalf, caseHalf],
    [caseHalf, -caseHalf],
  ]) {
    const cornerRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, caseH + 0.1, 8),
      inlaidBrassMat
    );
    cornerRod.position.set(cx, caseY, cz);
    group.add(cornerRod);

    for (const cy of [-8.22, -1.28]) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), inlaidBrassMat);
      clamp.position.set(cx, cy, cz);
      group.add(clamp);
    }
  }

  // Thin horizontal brass trim capping the acrylic top edge cleanly under Tier 0
  const frontTopRail = new THREE.Mesh(new THREE.BoxGeometry(21.74, 0.07, 0.08), inlaidBrassMat);
  frontTopRail.position.set(0, -1.16, caseHalf);
  group.add(frontTopRail);

  const rightTopRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 21.74), inlaidBrassMat);
  rightTopRail.position.set(caseHalf, -1.16, 0);
  group.add(rightTopRail);

  const sprayDummy = new THREE.Object3D();

  function update(
    time: number,
    _dt: number,
    wheelAngle: number,
    shaftAngle: number,
    _weather: 'lantern' | 'day' | 'snow',
    festivalFactor: number
  ) {
    // 1. Exact mechanically meshed kinematics!
    // Waterwheel turns clockwise viewed from +Z (wheelAngle < 0)
    waterwheelGroup.rotation.z = wheelAngle;

    // Gear 2 (16T) meshes with Gear 1 (24T): exact opposite rotation & 24/16 ratio + half-tooth phase!
    const gear2Angle = -wheelAngle * (24 / 16) + Math.PI / 16;
    gear2Group.rotation.z = gear2Angle;

    // Gear 3 (18T) meshes with Gear 2 (16T): exact opposite rotation & 16/18 ratio!
    const gear3Angle = -gear2Angle * (16 / 18) + Math.PI / 18;
    gear3Group.rotation.z = gear3Angle;

    // Vertical Shaft Bevel Crown (14T) driven at 1:1 from Gear 3's Bevel Pinion (14T)
    verticalShaftGroup.rotation.y = shaftAngle;

    // Right-Side Escapement Wheel (14T) meshes with Upper Drive Gear (20T)
    escapementGroup.rotation.y = -shaftAngle * (20 / 14) + Math.PI / 14;

    // Smooth rhythmic Tang escapement balance lever oscillation (天衡)
    govArmPivot.rotation.z = Math.sin(shaftAngle * 3.5) * 0.19;

    // 2. Animated subterranean water caustics & overshot waterfall cascade
    const flowMult = 1.0 + festivalFactor * 1.1;
    subWaterUniforms.uTime.value = time;
    subWaterUniforms.uSpeed.value = flowMult;
    waterfallUniforms.uTime.value = time;
    waterfallUniforms.uSpeed.value = flowMult;

    // 3. Falling spray droplets tumbling off descending buckets on the right rim of the wheel
    for (let i = 0; i < SPRAY_COUNT; i++) {
      const cycle = ((time * (0.95 + (i % 5) * 0.14) * flowMult + i * 0.19) % 1.0);
      const startAngle = -0.35 + ((i * 0.61) % 1.25); // Right descending arc
      const rx = WHEEL_X + Math.cos(startAngle) * (wheelR + 0.08);
      const ry = GEAR_Y + Math.sin(startAngle) * (wheelR + 0.08);
      const dropY = ry - cycle * cycle * 3.8;
      if (dropY < -7.42) {
        sprayDummy.scale.setScalar(0.001);
      } else {
        sprayDummy.position.set(
          rx + cycle * 0.55 + Math.sin(i * 3.1) * 0.12,
          dropY,
          SUB_CHANNEL_Z + ((i % 7) - 3) * 0.15
        );
        sprayDummy.scale.setScalar((1 - cycle * 0.5) * 0.9);
      }
      sprayDummy.updateMatrix();
      sprayInst.setMatrixAt(i, sprayDummy.matrix);
    }
    sprayInst.instanceMatrix.needsUpdate = true;

    // 4. Subtle warm oil-lamp flicker on wall sconces
    sconceFlames.forEach((fl, idx) => {
      const f = 0.88 + Math.sin(time * 8.2 + idx * 1.9) * 0.14;
      fl.scale.set(1, f, 1);
    });
  }

  return { group, update };
}
