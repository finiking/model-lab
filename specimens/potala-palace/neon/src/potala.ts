import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import {
  ArchMaterials,
  WindowPlacement,
  buildInstancedTibetanWindows,
  createBatteredBox,
  createBianmaCrown,
  createDharmaWheelAndDeer,
  createGoldenStupa,
  createTibetanGoldenRoof,
  createVictoryBanner,
  createWhiteStupa,
} from './geometry';

export interface CalloutAnchorDef {
  id: string;
  code: string;
  title: string;
  desc: string;
  side: 'left' | 'right';
  layer: 'bedrock' | 'white' | 'red' | 'roof';
  localPos: THREE.Vector3;
}

export interface PotalaRig {
  root: THREE.Group;
  bedrockGroup: THREE.Group;
  whitePalaceGroup: THREE.Group;
  redPalaceGroup: THREE.Group;
  roofCrownGroup: THREE.Group;
  explodeGuidesGroup: THREE.Group;
  stupaLight: THREE.PointLight;
  courtyardLight: THREE.PointLight;
  rampLight: THREE.PointLight;
  windowGlassMat: THREE.MeshStandardMaterial;
  lanternMat: THREE.MeshStandardMaterial;
  whiteWallMat: THREE.MeshStandardMaterial;
  graniteMat: THREE.MeshStandardMaterial;
  snowCapMeshes: THREE.Mesh[];
  prayerFlagUniforms: {
    uTime: { value: number };
    uWind: { value: number };
    uSunColor: { value: THREE.Color };
    uAmbientColor: { value: THREE.Color };
  };
  butterFlames: THREE.Sprite[];
  butterFlameBaseY: number[];
  incenseWisps: THREE.Points;
  incenseBasePos: Float32Array;
  calloutAnchors: CalloutAnchorDef[];
  setExplodeProgress: (p: number) => void;
  update: (time: number, windStrength: number, snowFactor: number, nightFactor: number) => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Helper to populate a regular grid of Tibetan windows across a battered facade face.
 */
function addFacadeWindows(
  list: WindowPlacement[],
  opts: {
    cx: number;
    cz: number;
    yStart: number;
    yEnd: number;
    rows: number;
    cols: number;
    span: number;
    face: 'front' | 'back' | 'left' | 'right';
    halfDepth: number;
    halfWidth: number;
    batter?: number;
    baseY: number;
    w?: number;
    h?: number;
    awningRows?: number[];
  }
) {
  const batter = opts.batter ?? 0.085;
  for (let r = 0; r < opts.rows; r++) {
    const ty = opts.rows > 1 ? r / (opts.rows - 1) : 0.5;
    const y = opts.yStart + ty * (opts.yEnd - opts.yStart);
    const dy = Math.max(0, y - opts.baseY);
    const inset = batter * dy;
    const hasAwning = opts.awningRows ? opts.awningRows.includes(r) : r === opts.rows - 1;

    for (let c = 0; c < opts.cols; c++) {
      const tc = opts.cols > 1 ? c / (opts.cols - 1) - 0.5 : 0;
      const offset = tc * opts.span;

      if (opts.face === 'front') {
        list.push({
          x: opts.cx + offset,
          y,
          z: opts.cz + opts.halfDepth - inset + 0.04,
          rotY: 0,
          w: opts.w,
          h: opts.h,
          awning: hasAwning,
          slopeTilt: batter,
        });
      } else if (opts.face === 'back') {
        list.push({
          x: opts.cx + offset,
          y,
          z: opts.cz - opts.halfDepth + inset - 0.04,
          rotY: Math.PI,
          w: opts.w,
          h: opts.h,
          awning: hasAwning,
          slopeTilt: batter,
        });
      } else if (opts.face === 'right') {
        list.push({
          x: opts.cx + opts.halfWidth - inset + 0.04,
          y,
          z: opts.cz + offset,
          rotY: Math.PI * 0.5,
          w: opts.w,
          h: opts.h,
          awning: hasAwning,
          slopeTilt: batter,
        });
      } else {
        list.push({
          x: opts.cx - opts.halfWidth + inset - 0.04,
          y,
          z: opts.cz + offset,
          rotY: -Math.PI * 0.5,
          w: opts.w,
          h: opts.h,
          awning: hasAwning,
          slopeTilt: batter,
        });
      }
    }
  }
}

/**
 * Builds custom vertex-shader billowing Five-Color Tibetan Prayer Flags (`五彩风马经幡`).
 */
function buildPrayerFlags(
  tex: THREE.CanvasTexture,
  uniforms: PotalaRig['prayerFlagUniforms']
): THREE.Group {
  const group = new THREE.Group();

  // Authentic five Tibetan colors: Blue (Sky), White (Air), Red (Fire), Green (Water), Yellow (Earth)
  const flagColors = [
    new THREE.Color('#2a5ea8'),
    new THREE.Color('#ddd6c8'),
    new THREE.Color('#b63529'),
    new THREE.Color('#2d7a4d'),
    new THREE.Color('#d8a632'),
  ];

  const spans: Array<[THREE.Vector3, THREE.Vector3, number]> = [
    [new THREE.Vector3(-12.2, 5.2, 5.6), new THREE.Vector3(-6.2, 7.6, 5.8), 1.1],
    [new THREE.Vector3(-6.2, 7.6, 5.8), new THREE.Vector3(-1.4, 9.2, 5.5), 0.9],
    [new THREE.Vector3(6.8, 9.4, 4.9), new THREE.Vector3(12.0, 6.2, 5.2), 1.0],
    [new THREE.Vector3(-11.4, 4.4, 7.2), new THREE.Vector3(-5.8, 3.6, 8.2), 0.85],
    [new THREE.Vector3(6.2, 5.4, 6.9), new THREE.Vector3(11.6, 3.8, 8.0), 0.85],
    [new THREE.Vector3(-9.2, 11.4, 2.8), new THREE.Vector3(-5.0, 12.6, 2.9), 0.75],
  ];

  // Build thin taut-catenary rope geometry + merged multi-flag animated geometry
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#463b30', roughness: 0.92 });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#6b4f34', roughness: 0.88 });

  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const phases: number[] = [];
  const bottomMask: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  for (let sIdx = 0; sIdx < spans.length; sIdx++) {
    const [pA, pB, sag] = spans[sIdx];
    const mid = pA.clone().lerp(pB, 0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);

    // Rope cord
    const ropeGeo = new THREE.TubeGeometry(curve, 22, 0.022, 5, false);
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    group.add(rope);

    // Subtle wooden prayer poles at ends
    for (const pt of [pA, pB]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 1.0, 6), poleMat);
      pole.position.set(pt.x, pt.y - 0.45, pt.z);
      group.add(pole);
    }

    const flagCount = 16;
    const flagW = 0.28;
    const flagH = 0.34;
    const dir = pB.clone().sub(pA).normalize();

    for (let f = 0; f < flagCount; f++) {
      const t = (f + 0.5) / flagCount;
      const topCenter = curve.getPoint(t);
      const col = flagColors[(f + sIdx * 2) % 5];
      const phase = sIdx * 3.1 + f * 0.55;

      // 2x2 subdivided quad per flag for smooth cloth ripple
      const left = topCenter.clone().addScaledVector(dir, -flagW * 0.5);
      const right = topCenter.clone().addScaledVector(dir, flagW * 0.5);

      const gridPts = [
        left.clone(),
        topCenter.clone(),
        right.clone(),
        left.clone().add(new THREE.Vector3(0, -flagH * 0.5, 0)),
        topCenter.clone().add(new THREE.Vector3(0, -flagH * 0.5, 0)),
        right.clone().add(new THREE.Vector3(0, -flagH * 0.5, 0)),
        left.clone().add(new THREE.Vector3(0, -flagH, 0)),
        topCenter.clone().add(new THREE.Vector3(0, -flagH, 0)),
        right.clone().add(new THREE.Vector3(0, -flagH, 0)),
      ];
      const gridUV = [
        [0, 1], [0.5, 1], [1, 1],
        [0, 0.5], [0.5, 0.5], [1, 0.5],
        [0, 0], [0.5, 0], [1, 0],
      ];
      const masks = [0, 0, 0, 0.48, 0.52, 0.48, 1.0, 1.0, 1.0];

      for (let k = 0; k < 9; k++) {
        positions.push(gridPts[k].x, gridPts[k].y, gridPts[k].z);
        uvs.push(gridUV[k][0], gridUV[k][1]);
        colors.push(col.r, col.g, col.b);
        phases.push(phase + gridUV[k][0] * 0.7);
        bottomMask.push(masks[k]);
      }

      const quadIdx = [
        0, 3, 1, 1, 3, 4,
        1, 4, 2, 2, 4, 5,
        3, 6, 4, 4, 6, 7,
        4, 7, 5, 5, 7, 8,
      ];
      for (const qi of quadIdx) {
        indices.push(vertOffset + qi);
      }
      vertOffset += 9;
    }
  }

  const flagGeo = new THREE.BufferGeometry();
  flagGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  flagGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  flagGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  flagGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  flagGeo.setAttribute('aMask', new THREE.Float32BufferAttribute(bottomMask, 1));
  flagGeo.setIndex(indices);
  flagGeo.computeVertexNormals();

  const flagMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uWind: uniforms.uWind,
      uSunColor: uniforms.uSunColor,
      uAmbientColor: uniforms.uAmbientColor,
      uMap: { value: tex },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aMask;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vRipple;

      uniform float uTime;
      uniform float uWind;

      void main() {
        vUv = uv;
        vColor = color;
        vec3 pos = position;

        float gust = 0.65 + 0.35 * sin(uTime * 1.45 + pos.x * 0.35);
        float flutter = sin(uTime * 5.2 + aPhase * 2.4 + pos.x * 1.3) * 0.14 * uWind * gust;
        float fineWave = cos(uTime * 9.6 + aPhase * 4.1) * 0.045 * uWind;
        float billowZ = (0.14 * uWind * gust + flutter + fineWave) * aMask;
        float liftY = abs(flutter) * 0.28 * aMask;

        pos.z += billowZ;
        pos.x += flutter * 0.35 * aMask;
        pos.y += liftY;

        vRipple = clamp(0.5 + flutter * 2.6, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vRipple;

      void main() {
        vec4 texSample = texture2D(uMap, vUv);
        vec3 baseCol = vColor * texSample.rgb;
        float shade = mix(0.68, 1.12, vRipple);
        vec3 lit = baseCol * (uAmbientColor * 0.72 + uSunColor * 0.65 * shade);
        // Keep brightness safely bounded against bloom whiteout
        lit = min(lit, vec3(0.88));
        gl_FragColor = vec4(lit, 1.0);
      }
    `,
    side: THREE.DoubleSide,
    vertexColors: true,
  });

  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.frustumCulled = false;
  group.add(flagMesh);

  return group;
}

/**
 * Builds delicate alpha-cutout plateau willow trees (`高原金叶柳树`) — ZERO chunky green spheres!
 */
function buildPlateauWillows(
  willowLeafMap: THREE.CanvasTexture,
  positions: Array<[number, number, number, number]>
): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    color: '#4a3a2a',
    roughness: 0.94,
    metalness: 0.0,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    map: willowLeafMap,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0.0,
    color: '#d8cb8a',
  });

  const rng = seededRand(777);
  const cardGeo = new THREE.PlaneGeometry(1.15, 1.25);

  for (const [x, y, z, scale] of positions) {
    const tree = new THREE.Group();
    tree.position.set(x, y, z);

    // Twisted slender trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 * scale, 0.11 * scale, 0.95 * scale, 6),
      barkMat
    );
    trunk.position.y = 0.45 * scale;
    trunk.rotation.z = (rng() - 0.5) * 0.22;
    trunk.castShadow = true;
    tree.add(trunk);

    // 3 diverging slender branches
    for (let b = 0; b < 3; b++) {
      const angle = (b / 3) * Math.PI * 2 + rng() * 0.6;
      const br = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024 * scale, 0.048 * scale, 0.65 * scale, 5),
        barkMat
      );
      br.position.set(
        Math.cos(angle) * 0.16 * scale,
        0.92 * scale,
        Math.sin(angle) * 0.16 * scale
      );
      br.rotation.z = -Math.cos(angle) * 0.52;
      br.rotation.x = Math.sin(angle) * 0.52;
      tree.add(br);
    }

    // 6 intersecting alpha-cutout drooping willow leaf cards
    for (let c = 0; c < 6; c++) {
      const card = new THREE.Mesh(cardGeo, leafMat);
      const a = (c / 6) * Math.PI * 2 + rng() * 0.4;
      const r = (0.14 + rng() * 0.24) * scale;
      card.position.set(
        Math.cos(a) * r,
        (1.06 + (rng() - 0.35) * 0.28) * scale,
        Math.sin(a) * r
      );
      card.rotation.y = a + Math.PI * 0.25;
      card.rotation.x = (rng() - 0.5) * 0.28;
      card.scale.setScalar((0.72 + rng() * 0.38) * scale);
      card.castShadow = true;
      tree.add(card);
    }

    group.add(tree);
  }

  return group;
}

/**
 * Builds miniature red-robed Tibetan pilgrims & monks (`红袍朝圣者与僧人`).
 */
function buildPilgrims(spots: Array<[number, number, number]>): THREE.Group {
  const group = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color: '#87241e', roughness: 0.86 });
  const shawlMat = new THREE.MeshStandardMaterial({ color: '#c87e28', roughness: 0.84 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#c49674', roughness: 0.8 });

  const bodyGeo = new THREE.ConeGeometry(0.09, 0.34, 7);
  const shawlGeo = new THREE.CylinderGeometry(0.06, 0.085, 0.12, 7);
  const headGeo = new THREE.SphereGeometry(0.05, 7, 7);

  const count = spots.length;
  const bodyInst = new THREE.InstancedMesh(bodyGeo, robeMat, count);
  const shawlInst = new THREE.InstancedMesh(shawlGeo, shawlMat, count);
  const headInst = new THREE.InstancedMesh(headGeo, headMat, count);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const [x, y, z] = spots[i];
    dummy.position.set(x, y + 0.17, z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bodyInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 0.26, z);
    dummy.updateMatrix();
    shawlInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 0.37, z);
    dummy.updateMatrix();
    headInst.setMatrixAt(i, dummy.matrix);
  }

  bodyInst.instanceMatrix.needsUpdate = true;
  shawlInst.instanceMatrix.needsUpdate = true;
  headInst.instanceMatrix.needsUpdate = true;
  group.add(bodyInst, shawlInst, headInst);
  return group;
}

/**
 * Builds the complete Potala Palace 1:250 Monumental Tibetan Mountain-Fortress Cutaway Diorama.
 */
export function buildPotalaPalace(textures: ProceduralTextures): PotalaRig {
  const root = new THREE.Group();
  const bedrockGroup = new THREE.Group();
  const whitePalaceGroup = new THREE.Group();
  const redPalaceGroup = new THREE.Group();
  const roofCrownGroup = new THREE.Group();
  const explodeGuidesGroup = new THREE.Group();

  root.add(bedrockGroup, whitePalaceGroup, redPalaceGroup, roofCrownGroup, explodeGuidesGroup);

  // =========================================================================
  // MATERIALS (Chrome Metal safe, ZERO transmission, luminance-balanced!)
  // =========================================================================
  const whiteWallMat = new THREE.MeshStandardMaterial({
    color: '#d4cdc0', // carefully capped <= 0.80 luminance to prevent sunrise/snow whiteout
    map: textures.whiteWallMap,
    bumpMap: textures.whiteWallBump,
    bumpScale: 0.08,
    roughness: 0.87,
    metalness: 0.02,
  });

  const redWallMat = new THREE.MeshStandardMaterial({
    color: '#9b3a2e',
    map: textures.redWallMap,
    bumpMap: textures.redWallBump,
    bumpScale: 0.09,
    roughness: 0.84,
    metalness: 0.03,
  });

  const bianmaMat = new THREE.MeshStandardMaterial({
    color: '#4c1b1d',
    map: textures.bianmaMap,
    bumpMap: textures.bianmaBump,
    bumpScale: 0.14,
    roughness: 0.92,
    metalness: 0.02,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#e6b84c',
    roughness: 0.24,
    metalness: 0.92,
  });

  const goldRoofMat = new THREE.MeshStandardMaterial({
    color: '#ebc055',
    map: textures.giltRoofMap,
    bumpMap: textures.giltRoofBump,
    bumpScale: 0.14,
    roughness: 0.26,
    metalness: 0.9,
  });

  const darkGoldMat = new THREE.MeshStandardMaterial({
    color: '#a87a2a',
    roughness: 0.36,
    metalness: 0.82,
  });

  const graniteMat = new THREE.MeshStandardMaterial({
    color: '#9e9082',
    map: textures.graniteMap,
    bumpMap: textures.graniteBump,
    bumpScale: 0.28,
    roughness: 0.92,
    metalness: 0.03,
  });

  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: '#2b1e16',
    emissive: new THREE.Color('#ffaa42'),
    emissiveIntensity: 0.14,
    roughness: 0.38,
    metalness: 0.12,
  });

  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#ffd68a',
    emissive: new THREE.Color('#ffaa38'),
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });

  const mats: ArchMaterials = {
    whiteWall: whiteWallMat,
    redWall: redWallMat,
    bianma: bianmaMat,
    gold: goldMat,
    goldRoof: goldRoofMat,
    darkGold: darkGoldMat,
    darkTimber: new THREE.MeshStandardMaterial({ color: '#2b1a14', roughness: 0.88 }),
    crimsonTimber: new THREE.MeshStandardMaterial({ color: '#781f1a', roughness: 0.72 }),
    windowFrame: new THREE.MeshStandardMaterial({ color: '#1b1817', roughness: 0.92 }),
    windowGlass: windowGlassMat,
    stonePaving: new THREE.MeshStandardMaterial({
      color: '#a89f8e',
      map: textures.stonePavingMap,
      roughness: 0.92,
    }),
    turquoise: new THREE.MeshStandardMaterial({ color: '#2fa3a8', roughness: 0.28, metalness: 0.15 }),
    coral: new THREE.MeshStandardMaterial({ color: '#cf4832', roughness: 0.32, metalness: 0.08 }),
    lapis: new THREE.MeshStandardMaterial({ color: '#274c94', roughness: 0.30, metalness: 0.12 }),
    awningRed: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.awningStripeMap,
      roughness: 0.80,
    }),
    awningGold: new THREE.MeshStandardMaterial({ color: '#c99335', roughness: 0.78 }),
    awningWhite: new THREE.MeshStandardMaterial({ color: '#cfc7b8', roughness: 0.85 }),
    cutSection: new THREE.MeshStandardMaterial({ color: '#3b241d', roughness: 0.88 }),
    mandalaCeiling: new THREE.MeshStandardMaterial({
      map: textures.beamMandalaMap,
      roughness: 0.65,
    }),
  };

  const snowCapMeshes: THREE.Mesh[] = [];
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: '#cad4e0', // softly desaturated snow dust so it NEVER blows out!
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.0,
  });

  // =========================================================================
  // LAYER 0: MUSEUM PLINTH, MARPO RI GRANITE MOUNTAIN, SHOL VILLAGE, WILLOWS
  // =========================================================================
  {
    const walnutMat = new THREE.MeshStandardMaterial({
      color: '#342319',
      map: textures.walnutMap,
      roughness: 0.56,
      metalness: 0.08,
    });

    // Stepped dark walnut museum exhibition plinth
    const plinthLower = new THREE.Mesh(new THREE.BoxGeometry(33.2, 0.72, 23.2), walnutMat);
    plinthLower.position.y = 0.36;
    plinthLower.receiveShadow = true;
    bedrockGroup.add(plinthLower);

    const plinthUpper = new THREE.Mesh(new THREE.BoxGeometry(31.8, 0.78, 21.8), walnutMat);
    plinthUpper.position.y = 1.06;
    plinthUpper.receiveShadow = true;
    bedrockGroup.add(plinthUpper);

    // Inlaid brushed-brass perimeter trim bands & corner brackets
    const brassBand = new THREE.Mesh(new THREE.BoxGeometry(32.05, 0.11, 22.05), darkGoldMat);
    brassBand.position.y = 0.74;
    bedrockGroup.add(brassBand);

    const brassTopTrim = new THREE.Mesh(
      new THREE.BoxGeometry(31.95, 0.07, 21.95),
      new THREE.MeshStandardMaterial({ color: '#b58b3c', roughness: 0.58, metalness: 0.65 })
    );
    brassTopTrim.position.y = 1.44;
    bedrockGroup.add(brassTopTrim);

    // Front museum engraved brass nameplate
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: textures.plaqueMap,
      roughness: 0.32,
      metalness: 0.78,
    });
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.02, 0.14), plaqueMat);
    plaque.position.set(0, 0.86, 11.02);
    plaque.rotation.x = -0.18;
    bedrockGroup.add(plaque);

    // Ground plaza base slab on top of plinth
    const plazaGround = new THREE.Mesh(
      new THREE.BoxGeometry(30.6, 0.22, 20.6),
      mats.stonePaving
    );
    plazaGround.position.y = 1.48;
    plazaGround.receiveShadow = true;
    bedrockGroup.add(plazaGround);

    // Sculpted Stratified Marpo Ri Granite Mountain (`玛布日山岩体`)
    const mtnGeo = new THREE.PlaneGeometry(29.8, 19.6, 84, 58);
    mtnGeo.rotateX(-Math.PI * 0.5);
    const mPos = mtnGeo.attributes.position;

    for (let i = 0; i < mPos.count; i++) {
      const x = mPos.getX(i);
      const z = mPos.getZ(i);

      // Keep Shol Village southern courtyard & road flat (z > 6.9)
      const southFlat = THREE.MathUtils.smoothstep(z, 8.6, 5.2);
      // Elliptical ridge shape matching Marpo Ri (wider E-W, steep on south face)
      const nx = x / 13.8;
      const nz = (z + 0.8) / 7.8;
      const r2 = nx * nx + nz * nz;
      let h = Math.max(0, 1.0 - r2) * 7.8 * southFlat;

      // Secondary rocky shoulders supporting East & West White Palace wings
      const eastShoulder = Math.exp(-((x - 7.6) * (x - 7.6)) / 24 - ((z + 0.4) * (z + 0.4)) / 18) * 4.6;
      const westShoulder = Math.exp(-((x + 8.6) * (x + 8.6)) / 26 - ((z - 0.5) * (z - 0.5)) / 18) * 3.9;
      h = Math.max(h, (eastShoulder + westShoulder) * southFlat);

      // Flat summit table under Red Palace & Deyangshar so architecture seats cleanly
      if (Math.abs(x) < 4.5 && z > -4.2 && z < 2.8) {
        h = Math.max(h, 8.2);
      }

      // Stratified Himalayan granite geological crag ledges & chiseled faceting
      const strata = Math.sin(h * 2.8 + x * 0.42) * 0.24 + Math.cos(x * 0.85 - z * 0.72) * 0.22;
      const ridgeNoise = Math.sin(x * 1.4 + z * 1.1) * 0.14;
      const finalH = Math.max(0, h + (strata + ridgeNoise) * THREE.MathUtils.smoothstep(h, 0.3, 2.5));

      // Taper edges gracefully to plinth border
      const edgeFadeX = 1.0 - THREE.MathUtils.smoothstep(Math.abs(x), 12.6, 14.8);
      const edgeFadeZ = 1.0 - THREE.MathUtils.smoothstep(Math.abs(z), 7.8, 9.7);
      const yVal = 1.54 + finalH * edgeFadeX * edgeFadeZ;

      mPos.setY(i, yVal);
    }
    mtnGeo.computeVertexNormals();

    const marpoRiMesh = new THREE.Mesh(mtnGeo, graniteMat);
    marpoRiMesh.castShadow = true;
    marpoRiMesh.receiveShadow = true;
    bedrockGroup.add(marpoRiMesh);

    // Dramatic angular Himalayan granite cliff buttresses jutting from southern & flanking slopes
    const cragConfigs: Array<[number, number, number, number, number, number, number]> = [
      [-10.4, 3.2, 5.1, 3.6, 3.8, 2.8, 0.24],
      [-5.6, 3.9, 5.4, 3.8, 4.4, 2.6, -0.15],
      [0.4, 4.3, 5.5, 4.4, 5.0, 2.8, 0.12],
      [6.4, 3.6, 5.6, 3.8, 4.2, 2.8, -0.22],
      [11.2, 3.1, 4.4, 3.4, 3.6, 2.9, 0.31],
      [-12.6, 2.8, 2.2, 3.2, 3.0, 3.4, -0.35],
      [12.4, 2.9, 1.4, 3.2, 3.2, 3.2, 0.28],
      [-8.4, 4.8, -4.6, 4.2, 4.6, 3.2, 0.18],
      [8.2, 4.6, -4.8, 4.0, 4.4, 3.2, -0.20],
    ];
    for (const [cx, cy, cz, sx, sy, sz, ry] of cragConfigs) {
      const rockGeo = new THREE.DodecahedronGeometry(0.68, 1);
      const rPos = rockGeo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        const vx = rPos.getX(i);
        const vy = rPos.getY(i);
        const vz = rPos.getZ(i);
        const step = Math.round(vy * 3.0) / 3.0;
        rPos.setXYZ(i, vx * (1 + Math.sin(vy * 4) * 0.12), vy * 0.72 + step * 0.28, vz);
      }
      rockGeo.computeVertexNormals();
      const crag = new THREE.Mesh(rockGeo, graniteMat);
      crag.position.set(cx, cy, cz);
      crag.scale.set(sx, sy, sz);
      crag.rotation.y = ry;
      crag.castShadow = true;
      crag.receiveShadow = true;
      bedrockGroup.add(crag);
    }

    // Subtle snow-dust patches on mountain shoulders (fade in cleanly in `snow` climate)
    const snowLedgerSpots: Array<[number, number, number, number, number]> = [
      [-9.6, 4.85, 4.8, 3.4, 2.2],
      [-4.6, 5.65, 5.0, 3.2, 2.0],
      [5.8, 5.35, 5.1, 3.4, 2.0],
      [10.8, 4.45, 4.2, 3.0, 2.2],
      [0.0, 1.62, 8.8, 22.0, 3.4],
    ];
    for (const [sx, sy, sz, sw, sd] of snowLedgerSpots) {
      const patch = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.08, sd), snowCapMat);
      patch.position.set(sx, sy, sz);
      patch.receiveShadow = true;
      bedrockGroup.add(patch);
      snowCapMeshes.push(patch);
    }

    // SHOL VILLAGE (`雪城围墙、城门、碉房与白塔群`) at the southern foot of Marpo Ri
    const sholWallY = 1.56;
    // Southern front fortress wall with central entrance gap
    for (const side of [-1, 1]) {
      const wallSeg = new THREE.Mesh(createBatteredBox(11.4, 1.35, 0.62, 0.09), whiteWallMat);
      wallSeg.position.set(side * 7.6, sholWallY, 9.45);
      wallSeg.castShadow = true;
      wallSeg.receiveShadow = true;
      bedrockGroup.add(wallSeg);

      // Red `边玛草` top trim on Shol wall
      const cap = new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.16, 0.56), bianmaMat);
      cap.position.set(side * 7.6, sholWallY + 1.38, 9.45);
      bedrockGroup.add(cap);

      // Shol Corner Watchtower (`雪城角楼碉房`)
      const tower = new THREE.Mesh(createBatteredBox(2.0, 2.55, 2.0, 0.09), whiteWallMat);
      tower.position.set(side * 13.4, sholWallY, 9.0);
      tower.castShadow = true;
      tower.receiveShadow = true;
      bedrockGroup.add(tower);

      const tCrown = createBianmaCrown(1.75, 1.75, 0.34, mats, false);
      tCrown.position.set(side * 13.4, sholWallY + 2.52, 9.0);
      bedrockGroup.add(tCrown);

      // Small side village courtyard houses inside Shol
      const house = new THREE.Mesh(createBatteredBox(2.8, 1.45, 2.1, 0.07), whiteWallMat);
      house.position.set(side * 9.8, sholWallY, 7.9);
      house.castShadow = true;
      house.receiveShadow = true;
      bedrockGroup.add(house);
      const hCrown = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.22, 2.05), bianmaMat);
      hCrown.position.set(side * 9.8, sholWallY + 1.48, 7.9);
      bedrockGroup.add(hCrown);
    }

    // Shol Central Ceremonial Entrance Gate (`雪城正南门楼`)
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, sholWallY, 9.45);
    for (const sx of [-1.25, 1.25]) {
      const pier = new THREE.Mesh(createBatteredBox(1.2, 2.1, 1.35, 0.08), whiteWallMat);
      pier.position.set(sx, 0, 0);
      pier.castShadow = true;
      gateGroup.add(pier);
    }
    const lintelBridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.72, 1.25), redWallMat);
    lintelBridge.position.set(0, 2.18, 0);
    lintelBridge.castShadow = true;
    gateGroup.add(lintelBridge);
    const gateRoof = createTibetanGoldenRoof(3.4, 1.55, 0.85, mats, { doubleEave: false });
    gateRoof.position.set(0, 2.52, 0);
    gateGroup.add(gateRoof);
    bedrockGroup.add(gateGroup);

    // Traditional White Stupas (`雪城白塔与山麓佛塔群`)
    const stupaCoords: Array<[number, number, number, number]> = [
      [-5.2, sholWallY, 8.15, 0.85],
      [5.4, sholWallY, 8.15, 0.88],
      [-11.8, sholWallY, 7.2, 0.72],
      [11.9, sholWallY, 7.4, 0.76],
      [-12.4, 4.15, 4.5, 0.65],
      [12.2, 4.05, 3.8, 0.65],
    ];
    for (const [sx, sy, sz, sc] of stupaCoords) {
      const st = createWhiteStupa(sc, mats);
      st.position.set(sx, sy, sz);
      bedrockGroup.add(st);
    }

    // Delicate Alpha-Cutout Plateau Golden-Olive Willows (`高原金叶柳树`)
    const willowSpots: Array<[number, number, number, number]> = [
      [-11.5, sholWallY, 8.5, 1.1],
      [-7.6, sholWallY, 8.2, 0.95],
      [-3.4, sholWallY, 8.4, 0.85],
      [3.6, sholWallY, 8.5, 0.9],
      [7.8, sholWallY, 8.3, 1.05],
      [11.4, sholWallY, 8.6, 1.12],
      [-13.2, sholWallY, 6.4, 0.92],
      [13.1, sholWallY, 6.2, 0.96],
      [-9.2, 2.4, 6.4, 0.78],
      [9.4, 2.5, 6.3, 0.82],
    ];
    bedrockGroup.add(buildPlateauWillows(textures.willowLeafMap, willowSpots));

    // Tiny red-robed pilgrims walking near Shol gate & plaza
    const basePilgrims: Array<[number, number, number]> = [
      [-1.4, sholWallY, 8.6],
      [-0.5, sholWallY, 8.9],
      [0.4, sholWallY, 8.5],
      [1.2, sholWallY, 8.8],
      [-2.8, sholWallY, 8.2],
      [2.6, sholWallY, 8.1],
      [4.2, sholWallY, 8.4],
      [-4.1, sholWallY, 8.3],
    ];
    bedrockGroup.add(buildPilgrims(basePilgrims));
  }

  // =========================================================================
  // LAYER 1: TERRACED WHITE PALACE, DEYANGSHAR COURTYARD, ZIGZAG STAIRWAYS & PRAYER FLAGS
  // =========================================================================
  const whiteWindows: WindowPlacement[] = [];

  {
    // 1. Massive South Retaining Fortress Base Bastion (`南坡巨型梯形高台基墙`)
    const southBastion = new THREE.Mesh(
      createBatteredBox(14.6, 5.6, 4.6, 0.11),
      whiteWallMat
    );
    southBastion.position.set(0.2, 4.0, 3.6);
    southBastion.castShadow = true;
    southBastion.receiveShadow = true;
    whitePalaceGroup.add(southBastion);

    // Terraced coping band along bastion summit
    const bastionCoping = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.28, 3.8), bianmaMat);
    bastionCoping.position.set(0.2, 9.6, 3.6);
    whitePalaceGroup.add(bastionCoping);

    addFacadeWindows(whiteWindows, {
      cx: 0.2,
      cz: 3.6,
      yStart: 6.2,
      yEnd: 8.8,
      rows: 3,
      cols: 11,
      span: 11.4,
      face: 'front',
      halfDepth: 2.3,
      halfWidth: 7.3,
      batter: 0.11,
      baseY: 4.0,
      w: 0.34,
      h: 0.46,
      awningRows: [2],
    });

    // 2. East Main White Palace (`白宫主楼 / 东大殿`)
    const eastMain = new THREE.Mesh(
      createBatteredBox(7.8, 6.8, 6.8, 0.095),
      whiteWallMat
    );
    eastMain.position.set(7.4, 6.2, -0.6);
    eastMain.castShadow = true;
    eastMain.receiveShadow = true;
    whitePalaceGroup.add(eastMain);

    const eastCrown = createBianmaCrown(6.6, 5.6, 0.52, mats, true);
    eastCrown.position.set(7.4, 13.0, -0.6);
    whitePalaceGroup.add(eastCrown);

    // Upper East Sunlight Pavilion (`白宫日光殿 / 顶层寝宫`)
    const eastUpper = new THREE.Mesh(
      createBatteredBox(4.8, 1.9, 4.2, 0.08),
      whiteWallMat
    );
    eastUpper.position.set(7.6, 13.0, -1.2);
    eastUpper.castShadow = true;
    eastUpper.receiveShadow = true;
    whitePalaceGroup.add(eastUpper);

    const eastUpperCrown = createBianmaCrown(4.5, 3.9, 0.36, mats, true);
    eastUpperCrown.position.set(7.6, 14.9, -1.2);
    whitePalaceGroup.add(eastUpperCrown);

    // East lower stepped terrace buttress
    const eastLower = new THREE.Mesh(
      createBatteredBox(4.6, 5.2, 5.4, 0.1),
      whiteWallMat
    );
    eastLower.position.set(10.8, 4.2, 1.2);
    eastLower.castShadow = true;
    eastLower.receiveShadow = true;
    whitePalaceGroup.add(eastLower);

    const eastLowerCrown = createBianmaCrown(3.6, 4.4, 0.36, mats, false);
    eastLowerCrown.position.set(10.8, 9.4, 1.2);
    whitePalaceGroup.add(eastLowerCrown);

    // Windows for East White Palace
    addFacadeWindows(whiteWindows, {
      cx: 7.4,
      cz: -0.6,
      yStart: 8.6,
      yEnd: 12.1,
      rows: 4,
      cols: 7,
      span: 5.5,
      face: 'front',
      halfDepth: 3.4,
      halfWidth: 3.9,
      batter: 0.095,
      baseY: 6.2,
      w: 0.38,
      h: 0.50,
      awningRows: [3],
    });
    addFacadeWindows(whiteWindows, {
      cx: 7.4,
      cz: -0.6,
      yStart: 9.0,
      yEnd: 12.1,
      rows: 3,
      cols: 5,
      span: 4.2,
      face: 'right',
      halfDepth: 3.4,
      halfWidth: 3.9,
      batter: 0.095,
      baseY: 6.2,
      w: 0.38,
      h: 0.50,
      awningRows: [2],
    });
    addFacadeWindows(whiteWindows, {
      cx: 7.6,
      cz: -1.2,
      yStart: 13.7,
      yEnd: 14.3,
      rows: 1,
      cols: 4,
      span: 3.2,
      face: 'front',
      halfDepth: 2.1,
      halfWidth: 2.4,
      batter: 0.08,
      baseY: 13.0,
      w: 0.42,
      h: 0.52,
      awningRows: [0],
    });
    addFacadeWindows(whiteWindows, {
      cx: 10.8,
      cz: 1.2,
      yStart: 6.2,
      yEnd: 8.6,
      rows: 3,
      cols: 4,
      span: 2.6,
      face: 'front',
      halfDepth: 2.7,
      halfWidth: 2.3,
      batter: 0.1,
      baseY: 4.2,
      w: 0.34,
      h: 0.44,
      awningRows: [],
    });

    // 3. Central Sunlit Courtyard — Deyangshar (`德央厦广场`)
    const deyangFloor = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.36, 4.0),
      mats.stonePaving
    );
    deyangFloor.position.set(4.6, 9.62, 3.2);
    deyangFloor.receiveShadow = true;
    whitePalaceGroup.add(deyangFloor);

    // Courtyard colonnade gallery along east & south-east edge
    for (let i = 0; i < 4; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.35, 8), mats.crimsonTimber);
      col.position.set(7.1, 10.45, 1.8 + i * 0.92);
      whitePalaceGroup.add(col);
    }
    const galleryRoof = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 3.6), bianmaMat);
    galleryRoof.position.set(7.1, 11.2, 3.15);
    whitePalaceGroup.add(galleryRoof);

    // Golden Tibetan Incense Burner (`德央厦煨桑炉`) at courtyard center
    const burnerBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.68), whiteWallMat);
    burnerBase.position.set(4.7, 10.02, 3.25);
    whitePalaceGroup.add(burnerBase);
    const burnerTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.42, 8), goldMat);
    burnerTop.position.set(4.7, 10.46, 3.25);
    whitePalaceGroup.add(burnerTop);

    // Monks gathered in Deyangshar Courtyard
    whitePalaceGroup.add(
      buildPilgrims([
        [3.8, 9.8, 3.4],
        [4.3, 9.8, 3.8],
        [5.3, 9.8, 3.1],
        [5.7, 9.8, 3.6],
        [3.3, 9.8, 4.1],
      ])
    );

    // 4. Cascading West White Palace & Monk Quarters (`西白宫 / 扎厦`)
    const westTiers: Array<{
      x: number;
      y: number;
      z: number;
      w: number;
      h: number;
      d: number;
      rows: number;
      cols: number;
    }> = [
      { x: -5.8, y: 7.0, z: -0.2, w: 5.2, h: 6.4, d: 6.4, rows: 4, cols: 5 },
      { x: -8.8, y: 5.4, z: 0.7, w: 4.8, h: 5.8, d: 5.6, rows: 3, cols: 4 },
      { x: -11.4, y: 4.0, z: 1.7, w: 4.2, h: 4.8, d: 4.8, rows: 3, cols: 3 },
      { x: -4.8, y: 5.0, z: 3.4, w: 4.2, h: 4.6, d: 3.2, rows: 2, cols: 4 },
    ];

    for (let idx = 0; idx < westTiers.length; idx++) {
      const t = westTiers[idx];
      const box = new THREE.Mesh(createBatteredBox(t.w, t.h, t.d, 0.095), whiteWallMat);
      box.position.set(t.x, t.y, t.z);
      box.castShadow = true;
      box.receiveShadow = true;
      whitePalaceGroup.add(box);

      const topW = t.w - 0.095 * t.h * 2.0;
      const topD = t.d - 0.095 * t.h * 2.0;
      const crown = createBianmaCrown(Math.max(1.8, topW), Math.max(1.8, topD), 0.42, mats, idx < 2);
      crown.position.set(t.x, t.y + t.h, t.z);
      whitePalaceGroup.add(crown);

      addFacadeWindows(whiteWindows, {
        cx: t.x,
        cz: t.z,
        yStart: t.y + t.h * 0.34,
        yEnd: t.y + t.h - 0.65,
        rows: t.rows,
        cols: t.cols,
        span: Math.max(1.6, topW * 0.8),
        face: 'front',
        halfDepth: t.d * 0.5,
        halfWidth: t.w * 0.5,
        batter: 0.095,
        baseY: t.y,
        w: 0.36,
        h: 0.46,
        awningRows: idx < 2 ? [t.rows - 1] : [],
      });

      if (idx === 2) {
        addFacadeWindows(whiteWindows, {
          cx: t.x,
          cz: t.z,
          yStart: t.y + 1.8,
          yEnd: t.y + t.h - 0.7,
          rows: 2,
          cols: 3,
          span: 2.4,
          face: 'left',
          halfDepth: t.d * 0.5,
          halfWidth: t.w * 0.5,
          batter: 0.095,
          baseY: t.y,
          w: 0.34,
          h: 0.44,
          awningRows: [],
        });
      }
    }

    // Back North Retaining White Rampart (`北坡护墙`)
    const northRampart = new THREE.Mesh(
      createBatteredBox(18.6, 6.2, 3.4, 0.09),
      whiteWallMat
    );
    northRampart.position.set(0.4, 6.2, -5.0);
    northRampart.castShadow = true;
    northRampart.receiveShadow = true;
    whitePalaceGroup.add(northRampart);

    const northCrown = createBianmaCrown(17.5, 2.4, 0.42, mats, false);
    northCrown.position.set(0.4, 12.4, -5.0);
    whitePalaceGroup.add(northCrown);

    // 5. SWEEPING ZIGZAG STONE PILGRIMAGE STAIRWAYS (`之字形白墙长阶与门楼`)
    const buildZigzagRamp = (
      start: THREE.Vector3,
      end: THREE.Vector3,
      width: number,
      wallH: number,
      lanternCount: number
    ) => {
      const rampGroup = new THREE.Group();
      const delta = end.clone().sub(start);
      const horizLen = Math.hypot(delta.x, delta.z);
      const totalLen = delta.length();
      const yaw = Math.atan2(delta.x, delta.z);
      const pitch = Math.atan2(delta.y, horizLen);
      const mid = start.clone().lerp(end, 0.5);

      // Massive whitewashed stone ramp substructure extending into mountain slope
      const baseDepth = 3.2;
      const bodyGeo = new THREE.BoxGeometry(width, baseDepth, totalLen);
      const body = new THREE.Mesh(bodyGeo, whiteWallMat);
      body.position.set(mid.x, mid.y - baseDepth * 0.5, mid.z);
      body.rotation.order = 'YXZ';
      body.rotation.y = yaw;
      body.rotation.x = -pitch;
      body.castShadow = true;
      body.receiveShadow = true;
      rampGroup.add(body);

      // Stone paving steps ribbon along top
      const stepsCount = Math.max(10, Math.floor(totalLen * 2.2));
      const stepGeo = new THREE.BoxGeometry(width * 0.72, 0.16, (totalLen / stepsCount) * 1.15);
      const stepInst = new THREE.InstancedMesh(stepGeo, mats.stonePaving, stepsCount);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < stepsCount; i++) {
        const t = (i + 0.5) / stepsCount;
        const p = start.clone().lerp(end, t);
        dummy.position.set(p.x, p.y + 0.05, p.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.updateMatrix();
        stepInst.setMatrixAt(i, dummy.matrix);
      }
      stepInst.instanceMatrix.needsUpdate = true;
      rampGroup.add(stepInst);

      // Front & Back thick whitewashed parapet railings (`梯形白墙扶墙`) with crimson coping
      for (const side of [-1, 1]) {
        const perp = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(
          side * (width * 0.44)
        );
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, wallH, totalLen),
          whiteWallMat
        );
        rail.position.set(mid.x + perp.x, mid.y + wallH * 0.44, mid.z + perp.z);
        rail.rotation.order = 'YXZ';
        rail.rotation.y = yaw;
        rail.rotation.x = -pitch;
        rail.castShadow = true;
        rail.receiveShadow = true;
        rampGroup.add(rail);

        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.14, totalLen),
          bianmaMat
        );
        cap.position.set(mid.x + perp.x, mid.y + wallH * 0.94, mid.z + perp.z);
        cap.rotation.order = 'YXZ';
        cap.rotation.y = yaw;
        cap.rotation.x = -pitch;
        rampGroup.add(cap);
      }

      // Warm amber night lantern sconces along the outer parapet
      const lanternPerp = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(
        width * 0.44
      );
      for (let l = 1; l <= lanternCount; l++) {
        const t = l / (lanternCount + 1);
        const lp = start.clone().lerp(end, t).add(lanternPerp);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), lanternMat);
        lamp.position.set(lp.x, lp.y + wallH + 0.14, lp.z);
        rampGroup.add(lamp);
      }

      // Pilgrims ascending the steps
      const rampPilgrims: Array<[number, number, number]> = [];
      for (let k = 0; k < 3; k++) {
        const t = 0.22 + k * 0.28;
        const pp = start.clone().lerp(end, t);
        rampPilgrims.push([pp.x, pp.y + 0.12, pp.z]);
      }
      rampGroup.add(buildPilgrims(rampPilgrims));

      return rampGroup;
    };

    // Three iconic zigzag flights climbing across the dramatic southern rock face
    const p0 = new THREE.Vector3(-4.8, 1.85, 7.65);
    const p1 = new THREE.Vector3(7.6, 5.15, 6.85);
    const p2 = new THREE.Vector3(-5.2, 7.75, 5.85);
    const p3 = new THREE.Vector3(3.4, 9.65, 4.85);

    whitePalaceGroup.add(buildZigzagRamp(p0, p1, 1.55, 0.72, 5));
    whitePalaceGroup.add(buildZigzagRamp(p1, p2, 1.50, 0.76, 5));
    whitePalaceGroup.add(buildZigzagRamp(p2, p3, 1.48, 0.78, 4));

    // Switchback landings & Ceremonial Tibetan Gateway Arches (`之字转台与东山门楼`)
    const landings: Array<[THREE.Vector3, boolean]> = [
      [p1, true],
      [p2, true],
      [p3, true],
    ];
    for (const [lp, withArch] of landings) {
      const landing = new THREE.Mesh(createBatteredBox(2.4, 3.6, 2.2, 0.08), whiteWallMat);
      landing.position.set(lp.x, lp.y - 3.6, lp.z);
      landing.castShadow = true;
      landing.receiveShadow = true;
      whitePalaceGroup.add(landing);

      if (withArch) {
        const arch = new THREE.Group();
        arch.position.set(lp.x, lp.y, lp.z);
        for (const sx of [-0.72, 0.72]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.65, 0.65), whiteWallMat);
          post.position.set(sx, 0.82, 0);
          arch.add(post);
        }
        const archTop = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.56, 0.78), redWallMat);
        archTop.position.set(0, 1.72, 0);
        arch.add(archTop);
        const archCap = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.16, 0.90), goldMat);
        archCap.position.set(0, 2.04, 0);
        arch.add(archCap);
        whitePalaceGroup.add(arch);
      }
    }

    // Add all White Palace instanced Tibetan windows
    whitePalaceGroup.add(buildInstancedTibetanWindows(whiteWindows, mats));

    // Add Dynamic Five-Color Tibetan Prayer Flags (`五彩风马经幡`)
    const prayerFlagUniforms = {
      uTime: { value: 0 },
      uWind: { value: 1.0 },
      uSunColor: { value: new THREE.Color('#ffd394') },
      uAmbientColor: { value: new THREE.Color('#6b88b8') },
    };
    whitePalaceGroup.add(buildPrayerFlags(textures.prayerFlagMap, prayerFlagUniforms));

    // Attach prayerFlagUniforms temporarily on group userData so we return the exact object
    whitePalaceGroup.userData.prayerFlagUniforms = prayerFlagUniforms;
  }

  // =========================================================================
  // LAYER 2: RED PALACE CORE, `边玛草` FRIEZE, & CLEAN GOLDEN STUPA HALL CUTAWAY
  // =========================================================================
  const redWindows: WindowPlacement[] = [];
  const butterFlames: THREE.Sprite[] = [];
  const butterFlameBaseY: number[] = [];

  // Warm glowing interior PointLights (parented to Red Palace so they move smoothly during Explode!)
  const stupaLight = new THREE.PointLight('#ffaa3d', 6.5, 10.5, 1.7);
  stupaLight.position.set(1.85, 13.6, 1.95);
  redPalaceGroup.add(stupaLight);

  const courtyardLight = new THREE.PointLight('#ff9d3b', 0.6, 12, 1.8);
  courtyardLight.position.set(4.8, 11.6, 3.8);
  whitePalaceGroup.add(courtyardLight);

  const rampLight = new THREE.PointLight('#ff9c38', 0.3, 14, 1.8);
  rampLight.position.set(0.6, 8.8, 7.2);
  whitePalaceGroup.add(rampLight);

  {
    const redBaseY = 9.6;

    // 1. Solid Left Wing of the Red Palace (`红宫西殿主楼`) — battered deep-crimson core
    const redLeft = new THREE.Mesh(
      createBatteredBox(4.8, 6.8, 6.8, 0.085),
      redWallMat
    );
    redLeft.position.set(-2.35, redBaseY, -0.5);
    redLeft.castShadow = true;
    redLeft.receiveShadow = true;
    redPalaceGroup.add(redLeft);

    // Upper Red Palace West Clerestory (`西大殿上层红墙`)
    const redUpperWest = new THREE.Mesh(
      createBatteredBox(4.3, 1.25, 4.4, 0.06),
      redWallMat
    );
    redUpperWest.position.set(-2.2, redBaseY + 6.8, -0.8);
    redUpperWest.castShadow = true;
    redPalaceGroup.add(redUpperWest);

    const redUpperWestCrown = createBianmaCrown(4.15, 4.25, 0.42, mats, true);
    redUpperWestCrown.position.set(-2.2, redBaseY + 8.0, -0.8);
    redPalaceGroup.add(redUpperWestCrown);

    // 2. Solid Rear Wing Behind the Cutaway (`红宫北后殿`)
    const redRear = new THREE.Mesh(
      createBatteredBox(4.2, 6.8, 3.5, 0.08),
      redWallMat
    );
    redRear.position.set(1.75, redBaseY, -2.15);
    redRear.castShadow = true;
    redRear.receiveShadow = true;
    redPalaceGroup.add(redRear);

    // 3. CLEAN ARCHITECTURAL CUTAWAY OF THE GOLDEN STUPA & ASSEMBLY HALL (`红宫灵塔殿竖切剖面`)
    // Located cleanly in front-right quadrant: x ∈ [0.0, 3.75], z ∈ [-0.45, 2.75], y ∈ [9.6, 16.4]
    // Open to BOTH +Z (front) and +X (right) with ZERO wall obstructing the museum sightline!

    // Lower solid podium under the cutaway floor
    const hallPodium = new THREE.Mesh(
      new THREE.BoxGeometry(4.05, 0.65, 3.55),
      redWallMat
    );
    hallPodium.position.set(1.82, redBaseY + 0.32, 1.05);
    hallPodium.receiveShadow = true;
    redPalaceGroup.add(hallPodium);

    // Polished dark timber & gold-bordered hall floor slab
    const hallFloor = new THREE.Mesh(
      new THREE.BoxGeometry(3.95, 0.16, 3.45),
      mats.darkTimber
    );
    hallFloor.position.set(1.82, redBaseY + 0.70, 1.05);
    hallFloor.receiveShadow = true;
    redPalaceGroup.add(hallFloor);

    // Clean interior crimson-painted rear & left chamber walls with carved architectural section-cut trim
    const innerBackWall = new THREE.Mesh(
      new THREE.BoxGeometry(3.85, 5.55, 0.24),
      mats.crimsonTimber
    );
    innerBackWall.position.set(1.82, redBaseY + 3.52, -0.52);
    innerBackWall.receiveShadow = true;
    redPalaceGroup.add(innerBackWall);

    const innerLeftWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 5.55, 3.32),
      mats.crimsonTimber
    );
    innerLeftWall.position.set(-0.02, redBaseY + 3.52, 1.04);
    innerLeftWall.receiveShadow = true;
    redPalaceGroup.add(innerLeftWall);

    // Architectural cross-section dark cut-edge trim framing the cutaway cleanly
    const sectionEdges: Array<[number, number, number, number, number, number]> = [
      [-0.02, redBaseY + 3.52, 2.72, 0.30, 5.65, 0.18], // front-left vertical cut edge
      [3.74, redBaseY + 3.52, -0.52, 0.18, 5.65, 0.30], // back-right vertical cut edge
      [1.86, redBaseY + 0.70, 2.72, 3.85, 0.22, 0.16], // bottom front cut edge
      [3.74, redBaseY + 0.70, 1.08, 0.16, 0.22, 3.42], // bottom right cut edge
    ];
    for (const [ex, ey, ez, ew, eh, ed] of sectionEdges) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(ew, eh, ed), mats.cutSection);
      edge.position.set(ex, ey, ez);
      redPalaceGroup.add(edge);
    }

    // Painted Mandala Coffer Ceiling (`灵塔殿彩绘藻井天花`) closing top of hall cleanly
    const hallCeiling = new THREE.Mesh(
      new THREE.BoxGeometry(4.02, 0.28, 3.46),
      mats.mandalaCeiling
    );
    hallCeiling.position.set(1.86, redBaseY + 6.26, 1.06);
    redPalaceGroup.add(hallCeiling);

    // Ornate carved ceiling timber beams (`彩绘梁枋`)
    for (const bx of [0.55, 1.85, 3.15]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 3.32), mats.crimsonTimber);
      beam.position.set(bx, redBaseY + 6.02, 1.06);
      redPalaceGroup.add(beam);
      const beamGold = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.06, 3.34), goldMat);
      beamGold.position.set(bx, redBaseY + 5.90, 1.06);
      redPalaceGroup.add(beamGold);
    }

    // Multi-story Crimson-Lacquered Tibetan Timber Pillars (`朱红木柱与鎏金雀替`)
    // Placed cleanly along back & left walls so the entire front-right cutaway sightline is 100% open!
    const pillarSpots: Array<[number, number]> = [
      [0.42, -0.14],
      [1.82, -0.14],
      [3.32, -0.14],
      [0.42, 1.15],
      [0.42, 2.38],
    ];
    for (const [px, pz] of pillarSpots) {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.125, 5.25, 10),
        mats.crimsonTimber
      );
      pillar.position.set(px, redBaseY + 3.40, pz);
      pillar.castShadow = true;
      redPalaceGroup.add(pillar);

      // Stone plinth base & gilded lotus capital (`鎏金柱头雀替`)
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.32), mats.stonePaving);
      pBase.position.set(px, redBaseY + 0.86, pz);
      redPalaceGroup.add(pBase);

      const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.24), goldMat);
      pCap.position.set(px, redBaseY + 5.88, pz);
      redPalaceGroup.add(pCap);

      const pCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.16, 10), darkGoldMat);
      pCollar.position.set(px, redBaseY + 5.66, pz);
      redPalaceGroup.add(pCollar);
    }

    // Second-story Mezzanine Wooden Gallery Balcony (`二层回廊栏杆`) along back & left walls
    const backGallery = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.16, 0.72), mats.darkTimber);
    backGallery.position.set(1.85, redBaseY + 3.45, -0.06);
    redPalaceGroup.add(backGallery);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.44, 0.08), mats.crimsonTimber);
    backRail.position.set(1.85, redBaseY + 3.74, 0.28);
    redPalaceGroup.add(backRail);
    const backRailGold = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.08, 0.10), goldMat);
    backRailGold.position.set(1.85, redBaseY + 3.96, 0.28);
    redPalaceGroup.add(backRailGold);

    const leftGallery = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 3.0), mats.darkTimber);
    leftGallery.position.set(0.40, redBaseY + 3.45, 1.15);
    redPalaceGroup.add(leftGallery);
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 2.7), mats.crimsonTimber);
    leftRail.position.set(0.74, redBaseY + 3.74, 1.25);
    redPalaceGroup.add(leftRail);

    // Hanging Cylindrical Silk Ceremonial Banners (`丝绸经幡幢`) & Thangka Murals
    const bannerPalette = [mats.awningGold, mats.awningRed, mats.turquoise, mats.lapis];
    const bannerSpots: Array<[number, number]> = [
      [1.05, 0.38],
      [2.68, 0.38],
      [0.85, 1.95],
      [2.95, 1.95],
    ];
    for (let i = 0; i < bannerSpots.length; i++) {
      const [bx, bz] = bannerSpots[i];
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 1.15, 10),
        bannerPalette[i % bannerPalette.length]
      );
      cyl.position.set(bx, redBaseY + 5.18, bz);
      redPalaceGroup.add(cyl);
      const bTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.14, 10), goldMat);
      bTrim.position.set(bx, redBaseY + 5.72, bz);
      redPalaceGroup.add(bTrim);
    }

    // Back Wall Gilded Thangka Panels
    for (const tx of [1.1, 2.6]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.25, 0.06), goldMat);
      frame.position.set(tx, redBaseY + 2.1, -0.37);
      redPalaceGroup.add(frame);
      const art = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.08, 0.07), mats.lapis);
      art.position.set(tx, redBaseY + 2.1, -0.36);
      redPalaceGroup.add(art);
    }

    // THE GRAND JEWEL-INLAID GOLDEN STUPA (`五世达赖鎏金灵塔`)
    const goldenStupa = createGoldenStupa(4.65, mats);
    goldenStupa.position.set(1.88, redBaseY + 0.78, 1.08);
    redPalaceGroup.add(goldenStupa);

    // TIERED BUTTER-LAMP ALTAR TABLES & FLICKERING BUTTER LAMPS (`酥油灯供案与酥油灯阵`)
    const altarSpots: Array<[number, number, number, number]> = [
      [1.88, redBaseY + 0.78, 2.28, 0], // front altar facing viewer
      [3.08, redBaseY + 0.78, 1.12, Math.PI * 0.5], // right altar facing cutaway
    ];

    const flameMatBase = new THREE.SpriteMaterial({
      map: textures.flameMap,
      color: '#ffce6b',
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (const [ax, ay, az, rotY] of altarSpots) {
      const altar = new THREE.Group();
      altar.position.set(ax, ay, az);
      altar.rotation.y = rotY;

      const table = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 0.42), mats.crimsonTimber);
      table.position.y = 0.18;
      altar.add(table);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.07, 0.46), goldMat);
      trim.position.y = 0.37;
      altar.add(trim);

      // 2 tiers of brass butter lamp chalices (10 lamps per altar = 20 glowing butter lamps!)
      for (let tier = 0; tier < 2; tier++) {
        for (let k = 0; k < 5; k++) {
          const lx = -0.68 + k * 0.34;
          const lz = tier === 0 ? 0.09 : -0.09;
          const ly = 0.42 + tier * 0.08;

          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.10, 8), goldMat);
          cup.position.set(lx, ly + 0.05, lz);
          altar.add(cup);

          const flame = new THREE.Sprite(flameMatBase.clone());
          flame.scale.set(0.24, 0.30, 1);
          flame.position.set(lx, ly + 0.18, lz);
          altar.add(flame);
          butterFlames.push(flame);
          butterFlameBaseY.push(ly + 0.18);
        }
      }

      redPalaceGroup.add(altar);
    }

    // 4. Unified Red Palace Crowning `边玛草` Parapet Frieze (`红宫白玛草女儿墙与鎏金铜镜饰`)
    const mainBianma = createBianmaCrown(8.15, 6.25, 0.62, mats, true);
    mainBianma.position.set(-0.22, redBaseY + 6.42, -0.45);
    redPalaceGroup.add(mainBianma);

    // Red Palace Windows (placed strictly on the solid Red Palace faces, NOT over the cutaway!)
    addFacadeWindows(redWindows, {
      cx: -2.35,
      cz: -0.5,
      yStart: redBaseY + 1.4,
      yEnd: redBaseY + 5.5,
      rows: 4,
      cols: 4,
      span: 3.1,
      face: 'front',
      halfDepth: 3.4,
      halfWidth: 2.4,
      batter: 0.085,
      baseY: redBaseY,
      w: 0.42,
      h: 0.56,
      awningRows: [2, 3],
    });
    addFacadeWindows(redWindows, {
      cx: -2.35,
      cz: -0.5,
      yStart: redBaseY + 1.8,
      yEnd: redBaseY + 5.5,
      rows: 4,
      cols: 5,
      span: 4.5,
      face: 'left',
      halfDepth: 3.4,
      halfWidth: 2.4,
      batter: 0.085,
      baseY: redBaseY,
      w: 0.40,
      h: 0.52,
      awningRows: [3],
    });
    addFacadeWindows(redWindows, {
      cx: 1.75,
      cz: -2.15,
      yStart: redBaseY + 1.8,
      yEnd: redBaseY + 5.4,
      rows: 3,
      cols: 3,
      span: 2.4,
      face: 'right',
      halfDepth: 1.75,
      halfWidth: 2.1,
      batter: 0.08,
      baseY: redBaseY,
      w: 0.38,
      h: 0.50,
      awningRows: [2],
    });
    addFacadeWindows(redWindows, {
      cx: -0.3,
      cz: -3.9,
      yStart: redBaseY + 1.8,
      yEnd: redBaseY + 5.4,
      rows: 3,
      cols: 7,
      span: 6.4,
      face: 'back',
      halfDepth: 0.05,
      halfWidth: 4.0,
      batter: 0.08,
      baseY: redBaseY,
      w: 0.38,
      h: 0.50,
      awningRows: [2],
    });

    redPalaceGroup.add(buildInstancedTibetanWindows(redWindows, mats));
  }

  // =========================================================================
  // LAYER 3: SEVEN GILDED HAN-TIBETAN ROOFS, TWIN DEER & DHARMA WHEEL, VICTORY BANNERS
  // =========================================================================
  {
    const roofBaseY = 16.62;

    // 1. Central-Right Grand Golden Stupa Hall Double-Eave Roof (`五世达赖灵塔殿重檐金顶`)
    const mainStupaRoof = createTibetanGoldenRoof(4.75, 4.15, 2.75, mats, {
      doubleEave: true,
      cornerBanners: true,
    });
    mainStupaRoof.position.set(1.75, roofBaseY, 0.72);
    roofCrownGroup.add(mainStupaRoof);

    // 2. Highest Central-West Great Assembly Hall Double-Eave Roof (`西大殿重檐鎏金顶`)
    const westGreatRoof = createTibetanGoldenRoof(4.35, 3.85, 2.55, mats, {
      doubleEave: true,
      cornerBanners: true,
    });
    westGreatRoof.position.set(-2.2, 17.92, -0.8);
    roofCrownGroup.add(westGreatRoof);

    // 3. North-West Chapel Golden Roof (`法王洞配殿金顶`)
    const nwRoof = createTibetanGoldenRoof(2.75, 2.45, 1.72, mats, {
      doubleEave: false,
      cornerBanners: false,
    });
    nwRoof.position.set(-3.65, roofBaseY, -2.75);
    roofCrownGroup.add(nwRoof);

    // 4. North-East Chapel Golden Roof (`圣观音殿金顶`)
    const neRoof = createTibetanGoldenRoof(2.85, 2.45, 1.78, mats, {
      doubleEave: false,
      cornerBanners: false,
    });
    neRoof.position.set(2.35, roofBaseY, -2.55);
    roofCrownGroup.add(neRoof);

    // 5. Front-West Stupa Pavilion Golden Roof (`红宫前殿金顶`)
    const fwRoof = createTibetanGoldenRoof(2.65, 2.25, 1.65, mats, {
      doubleEave: false,
      cornerBanners: false,
    });
    fwRoof.position.set(-2.55, roofBaseY, 1.85);
    roofCrownGroup.add(fwRoof);

    // 6. East White Palace Sunlight Pavilion Golden Roof (`东日光殿金顶`)
    const eastSunRoof = createTibetanGoldenRoof(3.85, 3.25, 2.05, mats, {
      doubleEave: false,
      cornerBanners: true,
    });
    eastSunRoof.position.set(7.6, 15.22, -1.2);
    roofCrownGroup.add(eastSunRoof);

    // 7. West Upper Monastery Pavilion Golden Roof (`西宫配殿金顶`)
    const westWingRoof = createTibetanGoldenRoof(2.95, 2.55, 1.72, mats, {
      doubleEave: false,
      cornerBanners: false,
    });
    westWingRoof.position.set(-5.8, 13.78, -0.2);
    roofCrownGroup.add(westWingRoof);

    // ICONIC TWIN DEER & EIGHT-SPOKED DHARMA WHEEL (`双鹿法轮`)
    // Prominently placed on the front Red Palace cornice directly above the Golden Stupa cutaway!
    const dharmaWheel = createDharmaWheelAndDeer(1.18, goldMat, darkGoldMat);
    dharmaWheel.position.set(1.82, roofBaseY + 0.02, 2.58);
    roofCrownGroup.add(dharmaWheel);

    // Secondary Dharma Wheel on the East White Palace front cornice
    const eastDharmaWheel = createDharmaWheelAndDeer(0.76, goldMat, darkGoldMat);
    eastDharmaWheel.position.set(7.6, 15.24, 0.72);
    roofCrownGroup.add(eastDharmaWheel);

    // Parapet Gilded Victory Banners (`胜利幢`) crowning Red Palace skyline corners
    const bannerLocations: Array<[number, number, number, number]> = [
      [-4.15, roofBaseY + 0.02, 2.55, 0.92],
      [-0.45, roofBaseY + 0.02, 2.55, 0.88],
      [3.78, roofBaseY + 0.02, 2.55, 0.92],
      [3.78, roofBaseY + 0.02, -3.45, 0.88],
      [-4.15, roofBaseY + 0.02, -3.45, 0.88],
    ];
    for (const [bx, by, bz, sc] of bannerLocations) {
      const vb = createVictoryBanner(sc, goldMat, darkGoldMat);
      vb.position.set(bx, by, bz);
      roofCrownGroup.add(vb);
    }

    // White Palace parapet corner Victory Banners stay attached to White Palace during Explode
    for (const [bx, by, bz, sc] of [
      [10.5, 13.48, 2.1, 0.75],
      [-8.8, 11.6, 2.8, 0.72],
    ] as Array<[number, number, number, number]>) {
      const vb = createVictoryBanner(sc, goldMat, darkGoldMat);
      vb.position.set(bx, by, bz);
      whitePalaceGroup.add(vb);
    }
  }

  // =========================================================================
  // DEYANGSHAR COURTYARD RISING INCENSE WISPS (`德央厦煨桑青烟`)
  // =========================================================================
  const incenseCount = 34;
  const incenseBasePos = new Float32Array(incenseCount * 3);
  const incensePos = new Float32Array(incenseCount * 3);
  const rngInc = seededRand(909);
  for (let i = 0; i < incenseCount; i++) {
    incenseBasePos[i * 3 + 0] = 4.75 + (rngInc() - 0.5) * 0.35;
    incenseBasePos[i * 3 + 1] = 10.65 + (i / incenseCount) * 4.2;
    incenseBasePos[i * 3 + 2] = 3.28 + (rngInc() - 0.5) * 0.35;
    incensePos[i * 3 + 0] = incenseBasePos[i * 3 + 0];
    incensePos[i * 3 + 1] = incenseBasePos[i * 3 + 1];
    incensePos[i * 3 + 2] = incenseBasePos[i * 3 + 2];
  }
  const incenseGeo = new THREE.BufferGeometry();
  incenseGeo.setAttribute('position', new THREE.BufferAttribute(incensePos, 3));
  const incenseMat = new THREE.PointsMaterial({
    map: textures.smokeMap,
    color: '#e6e4de',
    size: 0.92,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const incenseWisps = new THREE.Points(incenseGeo, incenseMat);
  whitePalaceGroup.add(incenseWisps);

  // =========================================================================
  // ARCHITECTURAL EXPLODE VERTICAL GOLD TECHNICAL AXES
  // =========================================================================
  const guideMat = new THREE.LineBasicMaterial({
    color: '#eab967',
    transparent: true,
    opacity: 0.0,
  });
  const axisCoords: Array<[number, number]> = [
    [-8.5, 0.5],
    [0.0, 0.0],
    [7.5, -0.6],
    [1.85, 1.1],
  ];
  for (const [ax, az] of axisCoords) {
    const pts = [new THREE.Vector3(ax, 0.5, az), new THREE.Vector3(ax, 27.5, az)];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    explodeGuidesGroup.add(new THREE.Line(lineGeo, guideMat));
  }

  // Horizontal technical datum rings marking separated tiers
  const ringMat = new THREE.LineBasicMaterial({
    color: '#d9a44a',
    transparent: true,
    opacity: 0.0,
  });
  const makeDatumRect = (w: number, d: number, y: number) => {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const pts = [
      new THREE.Vector3(-hw, y, -hd),
      new THREE.Vector3(hw, y, -hd),
      new THREE.Vector3(hw, y, hd),
      new THREE.Vector3(-hw, y, hd),
      new THREE.Vector3(-hw, y, -hd),
    ];
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat);
  };
  explodeGuidesGroup.add(makeDatumRect(26, 16, 4.0));
  explodeGuidesGroup.add(makeDatumRect(19, 12, 13.5));
  explodeGuidesGroup.add(makeDatumRect(12, 9, 22.8));

  // =========================================================================
  // 8 ARCHITECTURAL CAD CALLOUT ANCHORS (4 LEFT + 4 RIGHT)
  // =========================================================================
  const calloutAnchors: CalloutAnchorDef[] = [
    // Left 4 (top -> bottom)
    {
      id: 'c-roofs',
      code: 'L-01',
      title: '鎏金歇山金顶群',
      desc: '七座汉藏合璧铜瓦金顶 · 飞檐起翘与胜利幢冠顶',
      side: 'left',
      layer: 'roof',
      localPos: new THREE.Vector3(-2.2, 19.8, -0.6),
    },
    {
      id: 'c-bianma',
      code: 'L-02',
      title: '边玛草女儿墙',
      desc: '白玛草夯筑绛红檐带 · 嵌饰鎏金铜镜与彩绘椽头',
      side: 'left',
      layer: 'red',
      localPos: new THREE.Vector3(-3.8, 16.3, 2.2),
    },
    {
      id: 'c-whitewall',
      code: 'L-03',
      title: '白宫收分堡墙',
      desc: '外倾厚石夯土白墙 · 梯形黑框藏窗与遮阳彩帷',
      side: 'left',
      layer: 'white',
      localPos: new THREE.Vector3(-8.4, 10.2, 2.9),
    },
    {
      id: 'c-zigzag',
      code: 'L-04',
      title: '之字形朝圣长阶',
      desc: '南坡三折白墙石阶 · 过街门楼直通德央厦广场',
      side: 'left',
      layer: 'white',
      localPos: new THREE.Vector3(-3.6, 6.2, 6.2),
    },
    // Right 4 (top -> bottom)
    {
      id: 'c-dharma',
      code: 'R-01',
      title: '双鹿法轮宝饰',
      desc: '鎏金八辐法轮与跪鹿 · 藏传宫顶最高法统仪轨',
      side: 'right',
      layer: 'roof',
      localPos: new THREE.Vector3(1.85, 17.4, 2.55),
    },
    {
      id: 'c-stupa',
      code: 'R-02',
      title: '红宫灵塔殿剖面',
      desc: '双层朱柱藻井大殿 · 珠宝鎏金灵塔与酥油灯阵',
      side: 'right',
      layer: 'red',
      localPos: new THREE.Vector3(2.4, 13.0, 1.6),
    },
    {
      id: 'c-flags',
      code: 'R-03',
      title: '五彩风马经幡',
      desc: '蓝白红绿黄五色风幡 · 高原疾风猎猎飞扬',
      side: 'right',
      layer: 'white',
      localPos: new THREE.Vector3(9.6, 7.6, 5.1),
    },
    {
      id: 'c-marpori',
      code: 'R-04',
      title: '玛布日山与雪城',
      desc: '拉萨红山层状花岗岩基 · 雪城白塔围墙与金柳',
      side: 'right',
      layer: 'bedrock',
      localPos: new THREE.Vector3(8.2, 2.9, 8.6),
    },
  ];

  const prayerFlagUniforms = whitePalaceGroup.userData
    .prayerFlagUniforms as PotalaRig['prayerFlagUniforms'];

  // Layer explode vertical offsets (clean museum CAD engineering separation!)
  const setExplodeProgress = (p: number) => {
    const t = THREE.MathUtils.clamp(p, 0, 1);
    const ease = t * t * (3 - 2 * t);
    bedrockGroup.position.y = -1.4 * ease;
    whitePalaceGroup.position.y = 1.4 * ease;
    redPalaceGroup.position.y = 4.9 * ease;
    roofCrownGroup.position.y = 8.1 * ease;

    guideMat.opacity = ease * 0.42;
    ringMat.opacity = ease * 0.24;
    explodeGuidesGroup.visible = ease > 0.01;
  };

  const update = (time: number, windStrength: number, snowFactor: number, nightFactor: number) => {
    // 1. Update billowing prayer flags
    prayerFlagUniforms.uTime.value = time;
    prayerFlagUniforms.uWind.value = windStrength;

    // 2. Flicker butter lamp flames inside Golden Stupa Hall
    for (let i = 0; i < butterFlames.length; i++) {
      const f = butterFlames[i];
      const phase = i * 1.37;
      const flicker = 0.88 + 0.16 * Math.sin(time * 8.4 + phase) + 0.08 * Math.cos(time * 13.7 + phase * 1.7);
      const boost = 1.0 + nightFactor * 0.22;
      f.scale.set(0.20 * flicker * boost, 0.26 * flicker * boost, 1);
      f.position.y = butterFlameBaseY[i] + (flicker - 0.92) * 0.05;
    }

    // Balanced warm butter-lamp light flicker (crisp golden stupa detail, ZERO white bloom orb!)
    const baseStupaInt = 6.2 + nightFactor * 5.2 + snowFactor * 2.4;
    stupaLight.intensity = baseStupaInt * (0.95 + 0.05 * Math.sin(time * 7.2));
    courtyardLight.intensity = 0.4 + nightFactor * 5.6 + snowFactor * 2.2;
    rampLight.intensity = 0.2 + nightFactor * 5.2 + snowFactor * 2.2;

    // Window & lantern warm emissive response
    windowGlassMat.emissiveIntensity = 0.14 + nightFactor * 1.38 + snowFactor * 0.68;
    lanternMat.emissiveIntensity = 0.28 + nightFactor * 1.35 + snowFactor * 0.72;

    // Gentle snow-dusting on mountain shoulders & plaza during snowfall
    snowCapMat.opacity = snowFactor * 0.68;

    // 3. Gently rising incense wisps from Deyangshar Courtyard burner
    const posAttr = incenseGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < incenseCount; i++) {
      const cycle = ((time * 0.30 + i / incenseCount) % 1 + 1) % 1;
      const bx = incenseBasePos[i * 3 + 0];
      const bz = incenseBasePos[i * 3 + 2];
      const driftX = Math.sin(time * 0.8 + i * 0.7) * 0.28 * cycle * windStrength + cycle * 0.75 * windStrength;
      const driftZ = Math.cos(time * 0.7 + i * 0.9) * 0.22 * cycle;
      arr[i * 3 + 0] = bx + driftX;
      arr[i * 3 + 1] = 10.65 + cycle * 4.4;
      arr[i * 3 + 2] = bz + driftZ;
    }
    posAttr.needsUpdate = true;
    incenseMat.opacity = 0.20 + (1 - nightFactor) * 0.08;
  };

  setExplodeProgress(0);

  return {
    root,
    bedrockGroup,
    whitePalaceGroup,
    redPalaceGroup,
    roofCrownGroup,
    explodeGuidesGroup,
    stupaLight,
    courtyardLight,
    rampLight,
    windowGlassMat,
    lanternMat,
    whiteWallMat,
    graniteMat,
    snowCapMeshes,
    prayerFlagUniforms,
    butterFlames,
    butterFlameBaseY,
    incenseWisps,
    incenseBasePos,
    calloutAnchors,
    setExplodeProgress,
    update,
  };
}
