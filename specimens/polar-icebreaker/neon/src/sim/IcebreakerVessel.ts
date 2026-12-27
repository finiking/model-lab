import * as THREE from 'three';
import {
  createCabinWindowsTextures,
  createHelipadTexture,
  createHullSideTexture,
} from './ProceduralTextures';

export const HULL_STERN_Z = -17.0;
export const HULL_BOW_Z = 19.0;
export const HULL_MAX_HALF_BEAM = 5.15;

/**
 * Exact half-beam profile at deck/waterline height along ship local Z (-17..+19).
 * Shared by the lofted hull mesh and the pack-ice collision physics.
 */
export function getHullHalfBeam(z: number, normalizedHeight = 0.65): number {
  if (z < HULL_STERN_Z || z > HULL_BOW_Z) return 0;
  let w: number;
  if (z < -11.5) {
    // Tapered icebreaker stern with slight transom curve
    const t = (z - HULL_STERN_Z) / (-11.5 - HULL_STERN_Z); // 0 at stern, 1 at -11.5
    w = HULL_MAX_HALF_BEAM * (0.76 + 0.24 * Math.sin(t * Math.PI * 0.5));
  } else if (z <= 5.5) {
    // Parallel midbody ice-belt
    w = HULL_MAX_HALF_BEAM;
  } else {
    // Spoon-shaped ice-knife bow taper
    const t = (z - 5.5) / (HULL_BOW_Z - 5.5); // 0 at shoulder, 1 at bow tip
    const bowCurve = Math.pow(Math.max(0, 1 - t), 0.72);
    w = HULL_MAX_HALF_BEAM * bowCurve;
  }

  // Lower hull curves inward like a real icebreaker spoon/V-frame so broken ice slides under/outward
  const verticalFactor = 0.58 + 0.42 * Math.pow(Math.max(0, Math.min(1, normalizedHeight)), 0.55);
  // Bow flare near top deck
  const flare = z > 7.0 ? (1 + 0.14 * Math.pow((z - 7.0) / 12.0, 1.3) * Math.max(0, normalizedHeight - 0.5)) : 1;
  return w * verticalFactor * flare;
}

/**
 * Keel Y elevation along ship local Z. Rises sharply at the spoon bow to ride up onto thick ice.
 */
function getKeelY(z: number): number {
  if (z < -13.5) {
    const t = (-13.5 - z) / (-13.5 - HULL_STERN_Z);
    return -2.7 + t * 1.6;
  }
  if (z <= 8.0) {
    return -2.7;
  }
  const t = (z - 8.0) / (HULL_BOW_Z - 8.0); // 0..1
  // Classic 24-degree spoon-bow ice-knife rise
  return -2.7 + Math.pow(t, 1.55) * 6.45;
}

/**
 * Main sheer deck Y elevation along ship local Z (rises slightly toward forecastle bow).
 */
function getDeckY(z: number): number {
  if (z <= 3.0) return 3.15;
  const t = (z - 3.0) / (HULL_BOW_Z - 3.0);
  return 3.15 + Math.pow(t, 1.45) * 1.45;
}

/**
 * Builds the custom parametric lofted 3D icebreaker hull + watertight main deck cap.
 */
function buildLoftedHullGeometry(): { hullGeo: THREE.BufferGeometry; deckGeo: THREE.BufferGeometry } {
  const zStations: number[] = [];
  const numZ = 34;
  for (let i = 0; i <= numZ; i++) {
    const t = i / numZ;
    // Concentrate stations near the curved spoon bow
    const shapedT = t < 0.7 ? t : 0.7 + 0.3 * Math.pow((t - 0.7) / 0.3, 0.85);
    zStations.push(HULL_STERN_Z + shapedT * (HULL_BOW_Z - HULL_STERN_Z));
  }

  // Vertical profile steps from deck (0) down to keel (1)
  const vSteps = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Build both sides: side = +1 (Port) and side = -1 (Starboard)
  let baseVert = 0;
  for (const side of [1, -1]) {
    const stride = vSteps + 1;
    for (let iz = 0; iz <= numZ; iz++) {
      const z = zStations[iz];
      const u = (z - HULL_STERN_Z) / (HULL_BOW_Z - HULL_STERN_Z);
      const deckY = getDeckY(z);
      const keelY = Math.min(deckY - 0.08, getKeelY(z));

      for (let iv = 0; iv <= vSteps; iv++) {
        const fracDown = iv / vSteps; // 0 at deck, 1 at keel
        const normH = 1 - fracDown;
        const y = deckY - fracDown * (deckY - keelY);
        const halfW = iv === vSteps ? 0.0 : getHullHalfBeam(z, normH);
        const x = side * halfW;

        // Map world Y to texture V so white waterline (v ~ 0.59 in texture, which is 1-0.59=0.41 in WebGL UV) sits right at y = 0.45
        // In CanvasTexture flipY=true: v=1 is top (y=4.6), v=0 is bottom (y=-2.7)
        const vTex = THREE.MathUtils.clamp((y + 2.7) / 7.3, 0.0, 1.0);

        positions.push(x, y, z);
        uvs.push(u, vTex);
      }
    }

    for (let iz = 0; iz < numZ; iz++) {
      for (let iv = 0; iv < vSteps; iv++) {
        const a = baseVert + iz * stride + iv;
        const b = baseVert + (iz + 1) * stride + iv;
        const c = baseVert + (iz + 1) * stride + (iv + 1);
        const d = baseVert + iz * stride + (iv + 1);

        if (side > 0) {
          // Port (+X) outward normal: (b-a) x (d-a) = (0,0,+dz) x (0,-dy,0) = (+dy*dz, 0, 0)
          indices.push(a, b, d);
          indices.push(b, c, d);
        } else {
          // Starboard (-X) outward normal: (d-a) x (b-a) = (-dy*dz, 0, 0)
          indices.push(a, d, b);
          indices.push(b, d, c);
        }
      }
    }
    baseVert += (numZ + 1) * stride;
  }

  // Close stern transom at z = HULL_STERN_Z (with V-shaped icebreaker towing notch)
  const sternZ = HULL_STERN_Z;
  const sternDeckY = getDeckY(sternZ);
  const sternKeelY = getKeelY(sternZ);
  const sternBase = baseVert;
  for (let iv = 0; iv <= vSteps; iv++) {
    const fracDown = iv / vSteps;
    const normH = 1 - fracDown;
    const y = sternDeckY - fracDown * (sternDeckY - sternKeelY);
    const halfW = iv === vSteps ? 0.0 : getHullHalfBeam(sternZ, normH);
    const vTex = THREE.MathUtils.clamp((y + 2.7) / 7.3, 0.0, 1.0);
    // Port edge, center notch, Starboard edge
    const notchInset = normH > 0.45 ? 1.15 * ((normH - 0.45) / 0.55) : 0;
    positions.push(halfW, y, sternZ);
    uvs.push(0.02, vTex);
    positions.push(0, y, sternZ + notchInset);
    uvs.push(0.05, vTex);
    positions.push(-halfW, y, sternZ);
    uvs.push(0.02, vTex);
  }
  for (let iv = 0; iv < vSteps; iv++) {
    const r0 = sternBase + iv * 3;
    const r1 = sternBase + (iv + 1) * 3;
    // Outward normal faces -Z: (0,-dy,0) x (-w,0,0) = (0,0,-w*dy)
    indices.push(r0, r1, r0 + 1);
    indices.push(r0 + 1, r1, r1 + 1);
    indices.push(r0 + 1, r1 + 1, r0 + 2);
    indices.push(r0 + 2, r1 + 1, r1 + 2);
  }

  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setIndex(indices);
  hullGeo.computeVertexNormals();

  // Build Main Deck Surface cap
  const deckPos: number[] = [];
  const deckUv: number[] = [];
  const deckIdx: number[] = [];
  for (let iz = 0; iz <= numZ; iz++) {
    const z = zStations[iz];
    const y = getDeckY(z) - 0.14;
    const w = getHullHalfBeam(z, 1.0) * 0.985;
    const u = (z - HULL_STERN_Z) / (HULL_BOW_Z - HULL_STERN_Z);
    deckPos.push(w, y, z);
    deckUv.push(u, 1);
    deckPos.push(0, y, z + (iz === 0 ? 1.1 : 0));
    deckUv.push(u, 0.5);
    deckPos.push(-w, y, z);
    deckUv.push(u, 0);
  }
  for (let iz = 0; iz < numZ; iz++) {
    const r0 = iz * 3;
    const r1 = (iz + 1) * 3;
    // Outward normal faces +Y: (-w,0,0) x (0,0,+dz) = (0,+w*dz,0)
    deckIdx.push(r0, r0 + 1, r1);
    deckIdx.push(r0 + 1, r1 + 1, r1);
    deckIdx.push(r0 + 1, r0 + 2, r1 + 1);
    deckIdx.push(r0 + 2, r1 + 2, r1 + 1);
  }
  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
  deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(deckUv, 2));
  deckGeo.setIndex(deckIdx);
  deckGeo.computeVertexNormals();

  return { hullGeo, deckGeo };
}

/**
 * Custom GLSL volumetric searchlight cone material with Fresnel soft edge fade,
 * axial distance attenuation, and drifting Arctic snow/ice dust shimmer.
 */
function createVolumetricBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.15 },
      uColor: { value: new THREE.Color('#c8ecff') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;

      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        // vUv.y: 1.0 at apex (lamp), 0.0 at far open mouth of cone
        float distFrac = 1.0 - vUv.y;

        // Soft edge falloff so cone silhouette is completely atmospheric
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float edgeFade = pow(ndotv, 1.85);

        // Axial fade: intense near emitter, long smooth decay outward
        float nearFade = smoothstep(0.0, 0.05, distFrac);
        float farFade = pow(max(0.0, 1.0 - distFrac), 1.65);

        // Drifting polar snow/ice-mist shimmer inside beam
        vec3 nPos = vLocalPos * 0.14 + vec3(uTime * 0.35, -uTime * 0.65, uTime * 0.25);
        float mist = 0.72 + 0.42 * noise(nPos);

        float alpha = edgeFade * nearFade * farFade * mist * uIntensity * 0.42;
        vec3 col = mix(uColor, vec3(1.0, 0.99, 0.94), pow(1.0 - distFrac, 3.0) * 0.55);

        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
}

interface SearchlightRig {
  baseYaw: number;
  yoke: THREE.Group;
  head: THREE.Group;
  spotLight: THREE.SpotLight;
  spotTarget: THREE.Object3D;
  beamMat: THREE.ShaderMaterial;
  lensMat: THREE.MeshStandardMaterial;
  phaseOffset: number;
}

export class IcebreakerVessel {
  public readonly root = new THREE.Group();
  public readonly hullGroup = new THREE.Group();

  private readonly radarUpper = new THREE.Group();
  private readonly radarLower = new THREE.Group();
  private readonly craneTurret = new THREE.Group();
  private readonly searchlights: SearchlightRig[] = [];

  private readonly cabinWindowMat: THREE.MeshStandardMaterial;
  private readonly bridgeWindowMat: THREE.MeshStandardMaterial;
  private readonly strobeMat: THREE.MeshBasicMaterial;
  private readonly strobeLight: THREE.PointLight;
  private readonly deckGlowLight: THREE.PointLight;
  private readonly helipadBeacons: THREE.MeshBasicMaterial[] = [];

  // Reusable emitters in ship-local space
  public readonly stackAnchors = [
    new THREE.Vector3(1.45, 13.8, -4.3),
    new THREE.Vector3(-1.45, 13.8, -4.3),
  ];
  public readonly bowTipLocal = new THREE.Vector3(0, 1.0, HULL_BOW_Z - 1.2);

  constructor() {
    this.root.add(this.hullGroup);

    // Procedural textures
    const hullTex = createHullSideTexture();
    const helipadTex = createHelipadTexture();
    const cabinTex = createCabinWindowsTextures();

    // Shared Materials
    const hullMat = new THREE.MeshStandardMaterial({
      map: hullTex,
      roughness: 0.52,
      metalness: 0.28,
    });

    const deckMat = new THREE.MeshStandardMaterial({
      color: '#262e39',
      roughness: 0.82,
      metalness: 0.25,
    });

    const superWhiteMat = new THREE.MeshStandardMaterial({
      color: '#e8eef5',
      roughness: 0.48,
      metalness: 0.12,
    });

    const polarRedMat = new THREE.MeshStandardMaterial({
      color: '#c9281f',
      roughness: 0.45,
      metalness: 0.22,
    });

    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: '#1b222c',
      roughness: 0.55,
      metalness: 0.55,
    });

    const safetyOrangeMat = new THREE.MeshStandardMaterial({
      color: '#f06418',
      roughness: 0.38,
      metalness: 0.15,
    });

    const craneYellowMat = new THREE.MeshStandardMaterial({
      color: '#e69b19',
      roughness: 0.42,
      metalness: 0.32,
    });

    this.cabinWindowMat = new THREE.MeshStandardMaterial({
      map: cabinTex.map,
      emissive: new THREE.Color('#ffaa44'),
      emissiveMap: cabinTex.emissiveMap,
      emissiveIntensity: 1.2,
      roughness: 0.35,
      metalness: 0.2,
    });

    this.bridgeWindowMat = new THREE.MeshStandardMaterial({
      color: '#182433',
      emissive: new THREE.Color('#ffb85c'),
      emissiveIntensity: 1.15,
      roughness: 0.14,
      metalness: 0.65,
    });

    this.strobeMat = new THREE.MeshBasicMaterial({ color: '#ff3b2f' });

    // 1. LOFTED SPOON-BOW ICEBREAKER HULL & DECK
    const { hullGeo, deckGeo } = buildLoftedHullGeometry();
    const hullMesh = new THREE.Mesh(hullGeo, hullMat);
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    this.hullGroup.add(hullMesh);

    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.receiveShadow = true;
    this.hullGroup.add(deckMesh);

    // Reinforced bow stem ice-knife steel bar & bulwark rail
    const stemBarGeo = new THREE.BoxGeometry(0.42, 4.9, 1.4);
    const stemBar = new THREE.Mesh(stemBarGeo, darkSteelMat);
    stemBar.position.set(0, 2.35, 18.05);
    stemBar.rotation.x = 0.46;
    stemBar.castShadow = true;
    this.hullGroup.add(stemBar);

    // Foredeck raised red bulwark breakwater V-shield
    for (const side of [1, -1]) {
      const bw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 0.28), superWhiteMat);
      bw.position.set(side * 1.42, 3.95, 11.4);
      bw.rotation.y = side * -0.44;
      bw.castShadow = true;
      bw.receiveShadow = true;
      this.hullGroup.add(bw);
    }

    // Twin anchor windlass winches, bollards, and heavy anchors
    for (const side of [1, -1]) {
      const winch = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.05, 12), darkSteelMat);
      winch.rotation.z = Math.PI * 0.5;
      winch.position.set(side * 1.35, 3.85, 13.7);
      winch.castShadow = true;
      this.hullGroup.add(winch);

      // Anchor in hawse recess on bow cheek
      const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.35, 0.85), darkSteelMat);
      anchor.position.set(side * 2.85, 2.55, 14.2);
      anchor.rotation.y = side * -0.36;
      anchor.rotation.z = side * 0.12;
      this.hullGroup.add(anchor);

      // Mooring bollards
      for (const bz of [10.0, 5.2, -10.8]) {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.52, 8), darkSteelMat);
        bollard.position.set(side * (getHullHalfBeam(bz, 1) - 0.55), getDeckY(bz) + 0.14, bz);
        this.hullGroup.add(bollard);
      }
    }

    // Forward cargo hatch coaming & cover
    const hatch = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.72, 3.2), polarRedMat);
    hatch.position.set(0, 3.65, 8.2);
    hatch.castShadow = true;
    hatch.receiveShadow = true;
    this.hullGroup.add(hatch);

    // 2. TIERED WHITE SUPERSTRUCTURE & PANORAMIC NAVIGATION BRIDGE
    const addDeckBlock = (
      w: number,
      h: number,
      d: number,
      y: number,
      z: number,
      withWindows = true
    ) => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), superWhiteMat);
      body.castShadow = true;
      body.receiveShadow = true;
      grp.add(body);

      // Dark handrail trim along roof perimeter
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.14, d + 0.16), darkSteelMat);
      railTop.position.y = h * 0.5 + 0.04;
      grp.add(railTop);

      if (withWindows) {
        // Side lit window strips
        const sideStripGeo = new THREE.PlaneGeometry(d * 0.86, h * 0.56);
        const portStrip = new THREE.Mesh(sideStripGeo, this.cabinWindowMat);
        portStrip.position.set(w * 0.5 + 0.03, 0.06, 0);
        portStrip.rotation.y = Math.PI * 0.5;
        grp.add(portStrip);

        const stbdStrip = new THREE.Mesh(sideStripGeo, this.cabinWindowMat);
        stbdStrip.position.set(-w * 0.5 - 0.03, 0.06, 0);
        stbdStrip.rotation.y = -Math.PI * 0.5;
        grp.add(stbdStrip);

        // Forward lit cabin windows
        const fwdStrip = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, h * 0.54), this.cabinWindowMat);
        fwdStrip.position.set(0, 0.06, d * 0.5 + 0.03);
        grp.add(fwdStrip);
      }

      grp.position.set(0, y, z);
      this.hullGroup.add(grp);
    };

    // Tier 1 (Main accommodation block)
    addDeckBlock(8.4, 2.25, 13.8, 4.25, -1.6, true);
    // Tier 2 (Upper accommodation)
    addDeckBlock(7.2, 2.05, 11.0, 6.4, -0.7, true);
    // Tier 3 (Officer & Chart Deck)
    addDeckBlock(6.0, 1.9, 7.6, 8.38, 0.8, true);

    // Tier 4: Cantilevered Wrap-Around Navigation Bridge
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(0, 10.25, 2.35);

    const bridgeCore = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.85, 4.4), superWhiteMat);
    bridgeCore.castShadow = true;
    bridgeCore.receiveShadow = true;
    bridgeGroup.add(bridgeCore);

    // Cantilevered Port & Starboard Bridge Wings extending out over hull beam
    const bridgeWings = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.25, 1.85), superWhiteMat);
    bridgeWings.position.set(0, -0.1, 1.1);
    bridgeWings.castShadow = true;
    bridgeGroup.add(bridgeWings);

    // Panoramic Forward Slanted Bridge Glass + Side Wing Glass
    const fwdGlass = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.92, 0.25), this.bridgeWindowMat);
    fwdGlass.position.set(0, 0.22, 2.15);
    fwdGlass.rotation.x = -0.16;
    bridgeGroup.add(fwdGlass);

    for (const side of [1, -1]) {
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.88, 3.6), this.bridgeWindowMat);
      sideGlass.position.set(side * 3.35, 0.22, 0.2);
      bridgeGroup.add(sideGlass);

      // Port (Red) and Starboard (Green) Marine Navigation Sidelights on wing tips
      const navCol = side > 0 ? '#ff2a2a' : '#24ff6a';
      const navLamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.26, 0.34),
        new THREE.MeshBasicMaterial({ color: navCol })
      );
      navLamp.position.set(side * 5.72, 0.28, 1.45);
      bridgeGroup.add(navLamp);
    }

    // Bridge Roof Cap with overhang visor
    const bridgeRoof = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.24, 4.9), superWhiteMat);
    bridgeRoof.position.set(0, 1.02, 0.2);
    bridgeRoof.castShadow = true;
    bridgeGroup.add(bridgeRoof);

    this.hullGroup.add(bridgeGroup);

    // Twin enclosed bright orange polar lifeboats on midship davits
    for (const side of [1, -1]) {
      const boatGroup = new THREE.Group();
      const boatHull = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 2.1, 6, 12), safetyOrangeMat);
      boatHull.rotation.x = Math.PI * 0.5;
      boatHull.castShadow = true;
      boatGroup.add(boatHull);

      // Davit arms
      for (const dz of [-1.05, 1.05]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.18), darkSteelMat);
        arm.position.set(-side * 0.45, 0.45, dz);
        boatGroup.add(arm);
      }

      boatGroup.position.set(side * 4.55, 5.85, -1.6);
      this.hullGroup.add(boatGroup);
    }

    // 3. TWIN CANTED NUCLEAR REACTOR VENTS / SMOKESTACKS
    for (const side of [1, -1]) {
      const stackGrp = new THREE.Group();
      stackGrp.position.set(side * 1.45, 10.6, -4.1);
      stackGrp.rotation.x = -0.15; // Swept rakishly aft

      // Main red funnel casing
      const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.02, 4.4, 14), polarRedMat);
      casing.scale.set(0.78, 1.0, 1.25);
      casing.castShadow = true;
      casing.receiveShadow = true;
      stackGrp.add(casing);

      // Black upper exhaust crown
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 1.05, 14), darkSteelMat);
      cap.scale.set(0.78, 1.0, 1.25);
      cap.position.y = 2.65;
      cap.castShadow = true;
      stackGrp.add(cap);

      // White identification stripe band
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.86, 0.48, 14), superWhiteMat);
      band.scale.set(0.8, 1.0, 1.27);
      band.position.y = 1.45;
      stackGrp.add(band);

      // Inner vent pipe
      const ventPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.7, 10), darkSteelMat);
      ventPipe.position.y = 3.35;
      stackGrp.add(ventPipe);

      this.hullGroup.add(stackGrp);
    }

    // Reactor machinery housing behind bridge
    const reactorHouse = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.3, 4.8), superWhiteMat);
    reactorHouse.position.set(0, 8.4, -4.4);
    reactorHouse.castShadow = true;
    reactorHouse.receiveShadow = true;
    this.hullGroup.add(reactorHouse);

    // 4. RADAR MAST + SPINNING MARINE RADAR ARRAYS + SATCOM DOMES
    const mastBase = new THREE.Group();
    mastBase.position.set(0, 11.4, 1.9);

    // Main angled tapered mast pylon
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.56, 6.2, 8), superWhiteMat);
    pylon.position.y = 3.0;
    pylon.rotation.x = -0.12;
    pylon.castShadow = true;
    mastBase.add(pylon);

    // Yardarm crossbars
    const yardLower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.16), darkSteelMat);
    yardLower.position.set(0, 3.2, -0.2);
    mastBase.add(yardLower);

    const yardUpper = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.14), darkSteelMat);
    yardUpper.position.set(0, 4.85, -0.4);
    mastBase.add(yardUpper);

    // Twin geodesic-style Satcom Radomes on bridge roof flanks
    for (const side of [1, -1]) {
      const domePed = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.44, 0.8, 10), darkSteelMat);
      domePed.position.set(side * 2.3, 0.4, -0.6);
      mastBase.add(domePed);

      const radome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12), superWhiteMat);
      radome.position.set(side * 2.3, 1.2, -0.6);
      radome.castShadow = true;
      mastBase.add(radome);
    }

    // Lower Spinning S-Band Radar Array
    this.radarLower.position.set(0, 3.48, 0.55);
    const sPed = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.42, 10), darkSteelMat);
    this.radarLower.add(sPed);
    const sBar = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.2, 0.28), superWhiteMat);
    sBar.position.y = 0.25;
    sBar.castShadow = true;
    this.radarLower.add(sBar);
    mastBase.add(this.radarLower);

    // Upper Spinning X-Band Radar Array
    this.radarUpper.position.set(0, 5.2, -0.42);
    const xPed = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.35, 10), darkSteelMat);
    this.radarUpper.add(xPed);
    const xBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.15, 0.22), polarRedMat);
    xBar.position.y = 0.2;
    this.radarUpper.add(xBar);
    mastBase.add(this.radarUpper);

    // Top Whip Antenna + Blinking Red Aviation/Polar Strobe
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 2.3, 6), darkSteelMat);
    whip.position.set(0, 6.9, -0.6);
    mastBase.add(whip);

    const strobeBulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), this.strobeMat);
    strobeBulb.position.set(0, 8.05, -0.6);
    mastBase.add(strobeBulb);

    this.strobeLight = new THREE.PointLight('#ff3b2f', 0, 16, 2);
    this.strobeLight.position.set(0, 8.15, -0.6);
    mastBase.add(this.strobeLight);

    // Warm floodlight bathing bridge foredeck slightly at night
    this.deckGlowLight = new THREE.PointLight('#ffbb66', 0.8, 22, 1.8);
    this.deckGlowLight.position.set(0, 8.2, 6.5);
    this.hullGroup.add(this.deckGlowLight);

    this.hullGroup.add(mastBase);

    // 5. STERN ARTICULATED HYDRAULIC DECK CRANE
    const craneBase = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 2.1, 12), craneYellowMat);
    craneBase.position.set(-2.55, 6.3, -8.3);
    craneBase.castShadow = true;
    this.hullGroup.add(craneBase);

    this.craneTurret.position.set(-2.55, 7.35, -8.3);
    const turretCab = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 1.5), craneYellowMat);
    turretCab.castShadow = true;
    this.craneTurret.add(turretCab);

    // Main Boom
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 6.4), craneYellowMat);
    boom.position.set(0, 1.65, -2.55);
    boom.rotation.x = 0.45;
    boom.castShadow = true;
    this.craneTurret.add(boom);

    // Hydraulic cylinder piston
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.6, 8), darkSteelMat);
    piston.position.set(0, 0.9, -1.25);
    piston.rotation.x = 0.85;
    this.craneTurret.add(piston);

    // Outer Jib & Hook cable
    const jib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 3.6), polarRedMat);
    jib.position.set(0, 2.55, -6.5);
    jib.rotation.x = -0.22;
    jib.castShadow = true;
    this.craneTurret.add(jib);

    const hoistLine = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), darkSteelMat);
    hoistLine.position.set(0, 1.15, -8.05);
    this.craneTurret.add(hoistLine);

    const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.32), safetyOrangeMat);
    hookBlock.position.set(0, 0.0, -8.05);
    this.craneTurret.add(hookBlock);

    this.hullGroup.add(this.craneTurret);

    // Helicopter Hangar door aft of superstructure
    const hangarDoor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.8, 0.22), darkSteelMat);
    hangarDoor.position.set(0, 5.2, -8.55);
    this.hullGroup.add(hangarDoor);

    // 6. STERN ELEVATED HELIPAD WITH "H" MARKINGS & PERIMETER BEACONS
    const helipadGroup = new THREE.Group();
    helipadGroup.position.set(0, 4.45, -12.6);

    const padDeck = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.34, 7.6),
      [
        darkSteelMat,
        darkSteelMat,
        new THREE.MeshStandardMaterial({ map: helipadTex, roughness: 0.72, metalness: 0.2 }),
        darkSteelMat,
        darkSteelMat,
        darkSteelMat,
      ]
    );
    padDeck.castShadow = true;
    padDeck.receiveShadow = true;
    helipadGroup.add(padDeck);

    // Support stanchions under helipad
    for (const sx of [-3.3, 3.3]) {
      for (const sz of [-3.1, 2.6]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.45, 8), darkSteelMat);
        leg.position.set(sx, -0.78, sz);
        helipadGroup.add(leg);
      }
    }

    // Perimeter safety netting canted frame + glowing green/amber helipad beacons
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI * 0.125;
      const bx = Math.cos(ang) * 3.82;
      const bz = Math.sin(ang) * 3.72;
      const bMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#2df793' : '#ffbf3f' });
      this.helipadBeacons.push(bMat);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), bMat);
      beacon.position.set(bx, 0.28, bz);
      helipadGroup.add(beacon);
    }

    this.hullGroup.add(helipadGroup);

    // 7. TWIN BOW-MOUNTED GIMBALLING VOLUMETRIC SEARCHLIGHTS
    this.buildBowSearchlight(1, 2.15, 4.75, 13.4, 0.0, darkSteelMat);
    this.buildBowSearchlight(-1, -2.15, 4.75, 13.4, Math.PI * 0.72, darkSteelMat);
  }

  private buildBowSearchlight(
    side: number,
    x: number,
    y: number,
    z: number,
    phaseOffset: number,
    steelMat: THREE.Material
  ): void {
    const pedestal = new THREE.Group();
    pedestal.position.set(x, y, z);

    // Armored forecastle pedestal
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.35, 10), steelMat);
    stand.position.y = -0.35;
    stand.castShadow = true;
    pedestal.add(stand);

    // Gimbal Yoke (Yawns left/right)
    const yoke = new THREE.Group();
    yoke.position.y = 0.4;
    const yokeBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.2), steelMat);
    yoke.add(yokeBar);
    for (const s of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.18), steelMat);
      prong.position.set(s * 0.32, 0.25, 0);
      yoke.add(prong);
    }
    pedestal.add(yoke);

    // Gimbal Lamp Head (Tilts up/down)
    const head = new THREE.Group();
    head.position.y = 0.45;

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.65, 14), steelMat);
    drum.rotation.x = Math.PI * 0.5;
    drum.castShadow = true;
    head.add(drum);

    const lensMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: new THREE.Color('#d8f4ff'),
      emissiveIntensity: 3.0,
      roughness: 0.1,
    });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.29, 14), lensMat);
    lens.position.z = 0.34;
    head.add(lens);

    // Real Three.js SpotLight casting illumination across the night ice & icebergs
    const spotLight = new THREE.SpotLight('#d2f0ff', 0, 145, Math.PI * 0.17, 0.62, 1.15);
    spotLight.position.set(0, 0, 0.4);
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, -1.2, 42);
    head.add(spotTarget);
    spotLight.target = spotTarget;
    head.add(spotLight);

    // Custom GLSL Volumetric Beam Cone (Open-ended tapered cylinder oriented along +Z)
    const coneLen = 78;
    const coneGeo = new THREE.CylinderGeometry(0.32, 10.5, coneLen, 28, 1, true);
    // Cylinder default is along +Y from -len/2 to +len/2; rotate so apex (radius 0.32, uv.y=1) is at z=0.35 and mouth at z=0.35+coneLen
    coneGeo.translate(0, -coneLen * 0.5, 0);
    coneGeo.rotateX(-Math.PI * 0.5);

    const beamMat = createVolumetricBeamMaterial();
    const beamMesh = new THREE.Mesh(coneGeo, beamMat);
    beamMesh.position.z = 0.36;
    beamMesh.frustumCulled = false;
    head.add(beamMesh);

    yoke.add(head);
    this.hullGroup.add(pedestal);

    this.searchlights.push({
      baseYaw: side * 0.14,
      yoke,
      head,
      spotLight,
      spotTarget,
      beamMat,
      lensMat,
      phaseOffset,
    });
  }

  public update(
    time: number,
    dt: number,
    nightFactor: number,
    pitch: number,
    roll: number,
    heave: number,
    rammingFactor: number
  ): void {
    // Apply physical pitch (bow-up = -rotation.x), roll, and vertical heave
    this.hullGroup.position.y = heave;
    this.hullGroup.rotation.x = -pitch;
    this.hullGroup.rotation.z = roll;

    // Spin both marine radar arrays at authentic distinct RPMs
    this.radarUpper.rotation.y += dt * 3.4;
    this.radarLower.rotation.y -= dt * 1.95;

    // Gentle crane sway / slewing micro-motion from hull roll
    this.craneTurret.rotation.y = Math.sin(time * 0.22) * 0.08;

    // Blinking red polar aviation strobe on top of radar mast
    const blinkCycle = time % 1.6;
    const strobeOn = blinkCycle < 0.14 || (blinkCycle > 0.24 && blinkCycle < 0.35);
    this.strobeMat.color.set(strobeOn ? '#ff3c2e' : '#3a1110');
    this.strobeLight.intensity = strobeOn ? 6 + nightFactor * 14 : 0;

    // Warm cabin & bridge window intensity scales up vividly in dusk/polar night
    const cabinGlow = 0.85 + nightFactor * 2.15;
    this.cabinWindowMat.emissiveIntensity = cabinGlow;
    this.bridgeWindowMat.emissiveIntensity = 0.75 + nightFactor * 2.25;
    this.deckGlowLight.intensity = 0.55 + nightFactor * 4.2;

    // Update Twin Gimballing Volumetric Searchlights
    // Always slightly visible in dusk/ramming, blazingly dramatic in Polar Night!
    const beamStrength = THREE.MathUtils.lerp(0.14 + rammingFactor * 0.12, 1.35, nightFactor);
    const spotIntensity = THREE.MathUtils.lerp(18 + rammingFactor * 30, 520, nightFactor);

    for (let i = 0; i < this.searchlights.length; i++) {
      const rig = this.searchlights[i];
      const sweepSpeed = 0.38 + i * 0.11;
      const sweepArc = THREE.MathUtils.lerp(0.22, 0.52, nightFactor);
      rig.yoke.rotation.y = rig.baseYaw + Math.sin(time * sweepSpeed + rig.phaseOffset) * sweepArc;
      // Gentle vertical scan nodding across ice floes & distant icebergs
      rig.head.rotation.x = 0.075 + Math.sin(time * 0.29 + rig.phaseOffset * 1.3) * 0.055;

      rig.beamMat.uniforms.uTime.value = time;
      rig.beamMat.uniforms.uIntensity.value = beamStrength;
      rig.spotLight.intensity = spotIntensity;
      rig.lensMat.emissiveIntensity = 1.6 + nightFactor * 5.0;
    }
  }
}
