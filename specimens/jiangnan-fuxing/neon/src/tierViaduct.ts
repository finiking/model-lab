import * as THREE from 'three';
import type { TextureLibrary } from './textures';

export interface ViaductController {
  group: THREE.Group;
  update: (time: number, snowAmount: number, springAmount: number, convergencePhase: number | null) => {
    fuxingX: number;
    speedKmh: number;
  };
}

export const VIADUCT_Z = -7.1;
export const VIADUCT_DECK_Y = 9.35;
export const VIADUCT_RAIL_Y = 9.52;

/** Helper evaluating the unified Fuxing CR400AF superellipse station point (zero seam between nose & body!) */
function sampleFuxingPoint(
  s: number,
  noseLen: number,
  bodyW: number,
  bodyH: number,
  angle: number,
  outwardOffset = 0
): [number, number, number] {
  const x = s * noseLen;
  const widthScale = Math.pow(Math.max(1.0 - Math.pow(s, 2.05), 0.0), 0.50);
  const heightScale = Math.pow(Math.max(1.0 - Math.pow(s, 1.65), 0.0), 0.54);
  const halfW = (bodyW * 0.5) * Math.max(widthScale, 0.012) + outwardOffset;
  const h = bodyH * Math.max(heightScale, 0.015);

  const floorY = 0.06 * Math.pow(s, 1.8);
  const roofY = floorY + h + outwardOffset;
  const midY = (floorY + roofY) * 0.5;
  const halfH = Math.max((roofY - floorY) * 0.5, 0.008);

  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const expZ = 0.42; // flat flush coach flanks matching BoxGeometry cleanly!
  const expY = sa > 0 ? 0.52 : 0.34;
  const z = Math.sign(ca) * Math.pow(Math.abs(ca), expZ) * halfW;
  const y = midY + Math.sign(sa) * Math.pow(Math.abs(sa), expY) * halfH;
  return [x, y, z];
}

/** Builds smoothly lofted CR400AF dolphin-curve aerodynamic nose cone seamlessly matching the coach body */
function createFuxingNoseGeometry(noseLen: number, bodyW: number, bodyH: number): THREE.BufferGeometry {
  const rings = 20;
  const segs = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= rings; i++) {
    const s = i / rings;
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const [x, y, z] = sampleFuxingPoint(s, noseLen, bodyW, bodyH, a, 0);
      positions.push(x, y, z);
      uvs.push(s, j / segs);
    }
  }

  const stride = segs + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Flush wrap-around dark smoked-glass cockpit windshield hugging the dolphin nose slope */
function createFlushWindshieldGeometry(noseLen: number, bodyW: number, bodyH: number): THREE.BufferGeometry {
  const sSteps = 10;
  const aSteps = 16;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= sSteps; i++) {
    const u = i / sSteps;
    const s = THREE.MathUtils.lerp(0.11, 0.44, u);
    // Wrap gracefully from left cheek across front brow to right cheek
    const halfArc = THREE.MathUtils.lerp(1.18, 0.88, u);
    for (let j = 0; j <= aSteps; j++) {
      const v = j / aSteps;
      const a = Math.PI * 0.5 + (v * 2 - 1) * halfArc;
      const [x, y, z] = sampleFuxingPoint(s, noseLen, bodyW, bodyH, a, 0.015);
      positions.push(x, y, z);
    }
  }

  const stride = aSteps + 1;
  for (let i = 0; i < sSteps; i++) {
    for (let j = 0; j < aSteps; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      // Outward-facing normal matching nose surface winding
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Smoothly curved side ribbon stripe hugging the dolphin nose cone */
function createNoseRibbonGeometry(
  noseLen: number,
  bodyW: number,
  bodyH: number,
  yFracLow: number,
  yFracHigh: number,
  sideSign: number
): THREE.BufferGeometry {
  const rings = 18;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= rings; i++) {
    const s = (i / rings) * 0.94;
    const x = s * noseLen;
    const widthScale = Math.pow(Math.max(1.0 - Math.pow(s, 2.05), 0.0), 0.50);
    const heightScale = Math.pow(Math.max(1.0 - Math.pow(s, 1.65), 0.0), 0.54);
    const halfW = (bodyW * 0.5) * Math.max(widthScale, 0.02) + 0.016;
    const floorY = 0.06 * Math.pow(s, 1.8);
    const h = bodyH * Math.max(heightScale, 0.02);

    const taper = 1.0 - s * 0.52;
    const centerFrac = THREE.MathUtils.lerp((yFracLow + yFracHigh) * 0.5, 0.34, s * 0.72);
    const bandHalf = ((yFracHigh - yFracLow) * 0.5) * taper;
    const y0 = floorY + h * (centerFrac - bandHalf);
    const y1 = floorY + h * (centerFrac + bandHalf);

    positions.push(x, y0, sideSign * halfW * 0.99);
    positions.push(x, y1, sideSign * halfW * 0.99);
  }

  for (let i = 0; i < rings; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (sideSign > 0) {
      indices.push(a, c, b, b, c, d);
    } else {
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a detailed roof scissor pantograph contacting the overhead wire */
function createPantograph(clipPlanes: THREE.Plane[]): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: '#3c434a',
    roughness: 0.45,
    metalness: 0.65,
    clippingPlanes: clipPlanes,
  });
  const armRedMat = new THREE.MeshStandardMaterial({
    color: '#a82a2a',
    roughness: 0.38,
    metalness: 0.52,
    clippingPlanes: clipPlanes,
  });
  const insMat = new THREE.MeshStandardMaterial({
    color: '#c8c4ba',
    roughness: 0.4,
    metalness: 0.1,
    clippingPlanes: clipPlanes,
  });

  // Base frame + 3 ceramic insulators
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.52), baseMat);
  frame.position.y = 0.05;
  g.add(frame);

  for (const [ix, iz] of [
    [-0.24, -0.18],
    [-0.24, 0.18],
    [0.24, 0],
  ]) {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.09, 8), insMat);
    ins.position.set(ix, 0.09, iz);
    g.add(ins);
  }

  // Lower arm rising backward & upward
  const lowerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.48, 8), armRedMat);
  lowerArm.position.set(-0.08, 0.24, 0);
  lowerArm.rotation.z = 0.62;
  g.add(lowerArm);

  // Upper twin arms reaching forward up to contact pan at y = 0.54
  for (const iz of [-0.14, 0.14]) {
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.48, 8), armRedMat);
    upperArm.position.set(-0.02, 0.43, iz * 0.6);
    upperArm.rotation.z = -0.68;
    g.add(upperArm);
  }

  // Carbon collector bow bar spanning transverse Z at contact wire height (y = 0.54)
  const panBow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.024, 0.72), baseMat);
  panBow.position.set(0.14, 0.54, 0);
  g.add(panBow);

  const carbonStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.016, 0.56), baseMat);
  carbonStrip.position.set(0.14, 0.56, 0);
  g.add(carbonStrip);

  return g;
}

export function createTierViaduct(textures: TextureLibrary): ViaductController {
  const group = new THREE.Group();
  group.name = 'TierUpperViaduct';

  const clipPlanes = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), 14.05),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), 14.05),
  ];

  // Shared materials
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteColor,
    color: '#c4c8cc',
    roughness: 0.78,
    metalness: 0.04,
  });
  const concreteDarkMat = new THREE.MeshStandardMaterial({
    color: '#8f969c',
    roughness: 0.82,
    metalness: 0.06,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#6e7780',
    roughness: 0.42,
    metalness: 0.72,
  });
  const copperWireMat = new THREE.MeshStandardMaterial({
    color: '#b88352',
    roughness: 0.35,
    metalness: 0.85,
  });
  const insulatorMat = new THREE.MeshStandardMaterial({
    color: '#cfd4d8',
    roughness: 0.35,
    metalness: 0.1,
  });
  // Frosted sky-blue acoustic sound-barrier panels (NO transmission for Chrome Metal safety!)
  const barrierGlassMat = new THREE.MeshStandardMaterial({
    color: '#7daac4',
    roughness: 0.36,
    metalness: 0.15,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    map: textures.snowGrain,
    color: '#cfd8e0',
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0,
  });

  // ---------------------------------------------------------------------------
  // 1. Precast Concrete Box-Girder Viaduct (高速铁路箱梁高架桥)
  // ---------------------------------------------------------------------------
  const girderShape = new THREE.Shape();
  // Cross section in Z (x-coord of shape) and Y (y-coord of shape)
  girderShape.moveTo(-1.72, 0.0);    // top deck outer cantilever
  girderShape.lineTo(1.72, 0.0);
  girderShape.lineTo(1.72, -0.22);
  girderShape.lineTo(1.06, -0.34);   // sloping soffit web
  girderShape.lineTo(0.84, -1.06);   // box bottom corner
  girderShape.lineTo(-0.84, -1.06);
  girderShape.lineTo(-1.06, -0.34);
  girderShape.lineTo(-1.72, -0.22);
  girderShape.closePath();

  const girderGeo = new THREE.ExtrudeGeometry(girderShape, {
    depth: 28.1,
    bevelEnabled: false,
    steps: 1,
  });
  // Rotate so extrusion axis aligns with X (-14.05..+14.05) and profile spans Z
  girderGeo.rotateY(Math.PI / 2);
  girderGeo.translate(-14.05, VIADUCT_DECK_Y, VIADUCT_Z);
  const girderMesh = new THREE.Mesh(girderGeo, concreteMat);
  girderMesh.castShadow = true;
  girderMesh.receiveShadow = true;
  group.add(girderMesh);

  // Subtle recessed underside shadow fascia & precast expansion joint bands
  for (let x = -11.4; x <= 11.41; x += 7.6) {
    const joint = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.08, 2.02), concreteDarkMat);
    joint.position.set(x, VIADUCT_DECK_Y - 0.54, VIADUCT_Z);
    group.add(joint);
  }

  // Ballastless CRTS-III concrete slab track bed + dual gleaming rails
  const slabTrack = new THREE.Mesh(new THREE.BoxGeometry(28.08, 0.11, 1.65), concreteDarkMat);
  slabTrack.position.set(0, VIADUCT_DECK_Y + 0.055, VIADUCT_Z);
  slabTrack.receiveShadow = true;
  group.add(slabTrack);

  const railMat = new THREE.MeshStandardMaterial({
    color: '#9aa4ad',
    roughness: 0.28,
    metalness: 0.86,
  });
  for (const rz of [-0.46, 0.46]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(28.08, 0.075, 0.055), railMat);
    rail.position.set(0, VIADUCT_DECK_Y + 0.145, VIADUCT_Z + rz);
    group.add(rail);
  }

  // Concrete edge parapets (cable trough & acoustic barrier curb)
  for (const pz of [-1.58, 1.58]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(28.08, 0.30, 0.24), concreteMat);
    parapet.position.set(0, VIADUCT_DECK_Y + 0.15, VIADUCT_Z + pz);
    parapet.castShadow = true;
    parapet.receiveShadow = true;
    group.add(parapet);

    // Winter snow cap along parapet coping
    const snowCap = new THREE.Mesh(new THREE.BoxGeometry(28.04, 0.05, 0.26), snowMat);
    snowCap.position.set(0, VIADUCT_DECK_Y + 0.32, VIADUCT_Z + pz);
    group.add(snowCap);
  }

  // ---------------------------------------------------------------------------
  // 2. Tapered Architectural Concrete Piers (双曲面圆端形桥墩)
  //    Aligned cleanly behind Suzhou house rear walls at Z = -7.1
  // ---------------------------------------------------------------------------
  const pierXs = [-11.4, -3.8, 3.8, 11.4];
  const pierHeight = VIADUCT_DECK_Y - 1.08 - 0.85; // ~7.42m down to Tier 0 plinth pad Y=+0.85

  for (const px of pierXs) {
    const pierG = new THREE.Group();
    pierG.position.set(px, 0.85, VIADUCT_Z);

    // Tapered rounded-stadium shaft (cylinder scaled into elegant oval pier!)
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.68, pierHeight - 0.55, 20),
      concreteMat
    );
    shaft.scale.set(1.05, 1.0, 0.72);
    shaft.position.y = (pierHeight - 0.55) * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pierG.add(shaft);

    // Base chamfered collar resting on Tier 0 pad
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.73, 0.82, 0.34, 20),
      concreteDarkMat
    );
    collar.scale.set(1.08, 1.0, 0.76);
    collar.position.y = 0.17;
    pierG.add(collar);

    // Flared architectural pier cap (托盘顶帽)
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.96, 0.64, 0.52, 20),
      concreteMat
    );
    cap.scale.set(1.22, 1.0, 0.96);
    cap.position.y = pierHeight - 0.28;
    cap.castShadow = true;
    pierG.add(cap);

    // Twin seismic bearing pads connecting cap to box girder soffit
    for (const bz of [-0.45, 0.45]) {
      const bearing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.36), steelMat);
      bearing.position.set(0, pierHeight + 0.04, bz);
      pierG.add(bearing);
    }

    group.add(pierG);
  }

  // ---------------------------------------------------------------------------
  // 3. Frosted-Blue Sound-Barrier Panels (磨砂蓝声屏障)
  //    Back wall taller to frame the CR400AF; front wall lower architectural glass so train livery shines!
  // ---------------------------------------------------------------------------
  const postCount = 17;
  const postStep = 27.6 / (postCount - 1);

  for (const side of [-1, 1]) {
    const isBack = side < 0;
    const zPos = VIADUCT_Z + side * 1.58;
    const h = isBack ? 1.18 : 0.62;
    const yBase = VIADUCT_DECK_Y + 0.30;

    // Continuous frosted-blue acoustic glass strip
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(27.8, h), barrierGlassMat);
    glass.position.set(0, yBase + h * 0.5, zPos);
    group.add(glass);

    // Brushed aluminum top & mid horizontal rails
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(27.9, 0.045, 0.055), steelMat);
    topRail.position.set(0, yBase + h, zPos);
    group.add(topRail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(27.9, 0.032, 0.045), steelMat);
    midRail.position.set(0, yBase + h * 0.48, zPos);
    group.add(midRail);

    // Vertical H-posts
    for (let i = 0; i < postCount; i++) {
      const px = -13.8 + i * postStep;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, h + 0.06, 0.075), steelMat);
      post.position.set(px, yBase + h * 0.5, zPos);
      group.add(post);
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Overhead Catenary Masts, Ceramic Insulators & Copper Contact Wires
  // ---------------------------------------------------------------------------
  const contactWireY = VIADUCT_RAIL_Y + 2.16; // 11.68
  const messengerWireY = contactWireY + 0.56; // 12.24
  const mastXs = [-12.0, -8.0, -4.0, 0.0, 4.0, 8.0, 12.0];

  for (const mx of mastXs) {
    const mastG = new THREE.Group();
    mastG.position.set(mx, VIADUCT_DECK_Y + 0.25, VIADUCT_Z - 1.68);

    // Galvanized steel H-mast rising cleanly on north side of viaduct
    const mastH = 3.25;
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.10, mastH, 0.12), steelMat);
    mast.position.y = mastH * 0.5;
    mast.castShadow = true;
    mastG.add(mast);

    // Braced triangular cantilever arm & lower registration tube reaching to Z = VIADUCT_Z (+1.68 local Z)
    const upperCantilever = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 1.98, 8), steelMat);
    upperCantilever.rotation.x = Math.PI * 0.5 + 0.34;
    upperCantilever.position.set(0, 2.74, 0.88);
    mastG.add(upperCantilever);

    const steadyArm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.020, 1.78, 8), steelMat);
    steadyArm.rotation.x = Math.PI * 0.5;
    steadyArm.position.set(0, 2.12, 0.88);
    mastG.add(steadyArm);

    // Ribbed porcelain ceramic insulators mounted neatly at the mast roots
    for (const iy of [2.12, 3.04]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.24, 10), insulatorMat);
      ins.rotation.x = Math.PI * 0.5;
      ins.position.set(0, iy, 0.22);
      mastG.add(ins);
    }

    // Contact wire drop clamp connecting steady arm & messenger clamp
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.58, 6), steelMat);
    clamp.position.set(0, 2.38, 1.68);
    mastG.add(clamp);

    group.add(mastG);
  }

  // Taut copper contact wire (接触线) & catenary messenger wire (承力索)
  const contactWire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 28.0, 6),
    copperWireMat
  );
  contactWire.rotation.z = Math.PI * 0.5;
  contactWire.position.set(0, contactWireY, VIADUCT_Z);
  group.add(contactWire);

  // Subtle catenary sag curve between masts for messenger wire
  const sagPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 56; i++) {
    const t = i / 56;
    const x = -14.0 + t * 28.0;
    const localSpan = (((x + 12.0) % 4.0) + 4.0) % 4.0;
    const u = localSpan / 4.0;
    const sag = -4.0 * u * (1.0 - u) * 0.14;
    sagPts.push(new THREE.Vector3(x, messengerWireY + sag, VIADUCT_Z));
  }
  const messengerCurve = new THREE.CatmullRomCurve3(sagPts);
  const messengerWire = new THREE.Mesh(
    new THREE.TubeGeometry(messengerCurve, 64, 0.011, 5, false),
    steelMat
  );
  group.add(messengerWire);

  // Vertical dropper wires linking messenger wire to contact wire
  for (let x = -13.0; x <= 13.01; x += 2.0) {
    if (Math.abs((x + 12.0) % 4.0) < 0.1) continue;
    const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.45, 4), steelMat);
    drop.position.set(x, contactWireY + 0.23, VIADUCT_Z);
    group.add(drop);
  }

  // ---------------------------------------------------------------------------
  // 5. CR400AF Fuxing High-Speed Train (复兴号 · 瑞龙智行红金飘带, 4-Car Bullet Train)
  // ---------------------------------------------------------------------------
  const trainGroup = new THREE.Group();
  trainGroup.position.set(0, VIADUCT_RAIL_Y + 0.12, VIADUCT_Z);
  group.add(trainGroup);

  const silverBodyMat = new THREE.MeshStandardMaterial({
    color: '#dce2e8',
    roughness: 0.28,
    metalness: 0.36,
    clippingPlanes: clipPlanes,
  });
  const coachSideMat = new THREE.MeshStandardMaterial({
    map: textures.fuxingBody,
    roughness: 0.28,
    metalness: 0.32,
    emissive: new THREE.Color('#42311a'),
    emissiveMap: textures.fuxingBody,
    emissiveIntensity: 0.48,
    clippingPlanes: clipPlanes,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: '#bd2424',
    roughness: 0.32,
    metalness: 0.25,
    clippingPlanes: clipPlanes,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#d8aa52',
    roughness: 0.28,
    metalness: 0.65,
    clippingPlanes: clipPlanes,
  });
  const glassDarkMat = new THREE.MeshStandardMaterial({
    color: '#121922',
    roughness: 0.12,
    metalness: 0.68,
    side: THREE.DoubleSide,
    clippingPlanes: clipPlanes,
  });
  const bellowsMat = new THREE.MeshStandardMaterial({
    color: '#252a30',
    roughness: 0.85,
    metalness: 0.08,
    clippingPlanes: clipPlanes,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fff6de',
    emissive: new THREE.Color('#ffe7b0'),
    emissiveIntensity: 1.65, // cleanly exceeds selective bloom threshold 0.92!
    roughness: 0.15,
    clippingPlanes: clipPlanes,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: '#ff6666',
    emissive: new THREE.Color('#ff2e2e'),
    emissiveIntensity: 1.55,
    roughness: 0.18,
    clippingPlanes: clipPlanes,
  });
  const cabinGlowMat = new THREE.MeshStandardMaterial({
    color: '#f5cc86',
    emissive: new THREE.Color('#f0b65e'),
    emissiveIntensity: 0.96, // gentle warm cabin glow
    roughness: 0.3,
    clippingPlanes: clipPlanes,
  });

  const bodyW = 1.38;
  const bodyH = 1.46;
  const noseLen = 2.15;
  const noseGeo = createFuxingNoseGeometry(noseLen, bodyW, bodyH);
  const windshieldGeo = createFlushWindshieldGeometry(noseLen, bodyW, bodyH);
  const redRibbonPos = createNoseRibbonGeometry(noseLen, bodyW, bodyH, 0.30, 0.43, 1);
  const redRibbonNeg = createNoseRibbonGeometry(noseLen, bodyW, bodyH, 0.30, 0.43, -1);
  const goldRibbonPos = createNoseRibbonGeometry(noseLen, bodyW, bodyH, 0.26, 0.30, 1);
  const goldRibbonNeg = createNoseRibbonGeometry(noseLen, bodyW, bodyH, 0.26, 0.30, -1);

  function createCoachModule(len: number, hasPantograph: boolean): THREE.Group {
    const cg = new THREE.Group();

    // Main coach shell seamlessly aligned to nose cross-section (0..bodyH, width=bodyW)
    const sideMats = [
      bellowsMat,   // +X end
      bellowsMat,   // -X end
      silverBodyMat,// +Y roof
      bellowsMat,   // -Y underframe
      coachSideMat, // +Z front side
      coachSideMat, // -Z back side
    ];
    const body = new THREE.Mesh(new THREE.BoxGeometry(len, bodyH * 0.86, bodyW), sideMats);
    body.position.y = bodyH * 0.43;
    body.castShadow = true;
    cg.add(body);

    // Flush aerodynamic roof bevel fairing matching nose top profile (ZERO ridge/gap!)
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(len, bodyH * 0.14, bodyW * 0.86), silverBodyMat);
    roofCap.position.y = bodyH * 0.93;
    cg.add(roofCap);

    // Subtle recessed glowing cabin window light strip behind side glazing
    for (const sz of [-1, 1]) {
      for (let w = 0; w < 6; w++) {
        const wx = -len * 0.38 + (w / 5) * (len * 0.76);
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.24), cabinGlowMat);
        win.position.set(wx, bodyH * 0.54, sz * (bodyW * 0.5 + 0.004));
        if (sz < 0) win.rotation.y = Math.PI;
        cg.add(win);
      }
    }

    // Seated low-profile streamlined roof HVAC fairing (flush on roof, zero floating gap!)
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(len * 0.46, 0.09, bodyW * 0.52), silverBodyMat);
    hvac.position.y = bodyH + 0.035;
    cg.add(hvac);

    // Dark lower bogie fairings & wheels
    for (const bx of [-len * 0.31, len * 0.31]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.20, bodyW * 0.72), bellowsMat);
      bogie.position.set(bx, 0.05, 0);
      cg.add(bogie);
    }

    if (hasPantograph) {
      const panto = createPantograph(clipPlanes);
      panto.position.set(0, bodyH + 0.04, 0);
      cg.add(panto);
    }

    return cg;
  }

  function createEndCar(isLead: boolean): THREE.Group {
    const eg = new THREE.Group();
    const rearLen = 2.65;
    const cabin = createCoachModule(rearLen, false);
    cabin.position.x = -rearLen * 0.5;
    eg.add(cabin);

    // Seamless lofted dolphin nose cone at x in [0..noseLen]
    const nose = new THREE.Mesh(noseGeo, silverBodyMat);
    nose.castShadow = true;
    eg.add(nose);

    // Flush wrap-around dark smoked-glass cockpit windshield hugging nose contours!
    const windshield = new THREE.Mesh(windshieldGeo, glassDarkMat);
    eg.add(windshield);

    // Iconic crimson-red & gold waist ribbons curving smoothly along nose cheeks
    eg.add(new THREE.Mesh(redRibbonPos, crimsonMat));
    eg.add(new THREE.Mesh(redRibbonNeg, crimsonMat));
    eg.add(new THREE.Mesh(goldRibbonPos, goldMat));
    eg.add(new THREE.Mesh(goldRibbonNeg, goldMat));

    // Crimson nose front crest trim & coupler line
    const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.54), crimsonMat);
    noseStripe.position.set(1.72, 0.32, 0);
    noseStripe.rotation.z = -0.34;
    eg.add(noseStripe);

    // Warm LED Headlights (lead car) or Crimson LED Tail Markers (tail car) flush on nose cheeks
    const lampMat = isLead ? headlightMat : taillightMat;
    for (const lz of [-0.26, 0.26]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.14), lampMat);
      lamp.position.set(1.56, 0.42, lz);
      lamp.rotation.z = -0.35;
      lamp.rotation.y = lz > 0 ? -0.38 : 0.38;
      eg.add(lamp);
    }

    if (!isLead) {
      eg.rotation.y = Math.PI;
    }
    return eg;
  }

  // Assemble 4-car articulated Fuxing CR400AF (total span ~17.6m)
  const car2 = createCoachModule(4.0, true);  // Car 2 carries the raised pantograph!
  car2.position.x = 2.15;
  trainGroup.add(car2);

  const car3 = createCoachModule(4.0, false);
  car3.position.x = -2.15;
  trainGroup.add(car3);

  const leadCar = createEndCar(true);
  leadCar.position.x = 7.05; // rear meets car2 at +4.40, nose tip at +9.10
  trainGroup.add(leadCar);

  const tailCar = createEndCar(false);
  tailCar.position.x = -7.05; // rear meets car3 at -4.40, tail tip at -9.10
  trainGroup.add(tailCar);

  // 3 Articulated Inter-Car Accordion Bellows
  for (const gx of [-4.28, 0.0, 4.28]) {
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.32, bodyH * 0.80, bodyW * 0.84), bellowsMat);
    bellows.position.set(gx, bodyH * 0.46, 0);
    trainGroup.add(bellows);
  }

  // Delicate Catenary Contact-Wire Spark Micro-Glint right at Car 2 pantograph bow!
  const sparkMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.4, 1.55, 1.95), // subtle cool-white micro spark catching selective bloom!
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    clippingPlanes: clipPlanes,
  });
  const sparkGroup = new THREE.Group();
  sparkGroup.position.set(2.29, bodyH + 0.57, 0); // aligns right on pantograph collector bow!
  const sparkCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), sparkMat);
  const sparkRayH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.025), sparkMat);
  const sparkRayV = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.34, 0.025), sparkMat);
  sparkGroup.add(sparkCore, sparkRayH, sparkRayV);
  trainGroup.add(sparkGroup);

  return {
    group,
    update(time, snowAmount, springAmount, convergencePhase) {
      snowMat.opacity = snowAmount * 0.94;
      // Calibrate warm interior cabin glow: brighter in evening rain/snow, subtler in bright spring sun
      cabinGlowMat.emissiveIntensity = THREE.MathUtils.lerp(0.95, 0.38, springAmount);
      coachSideMat.emissiveIntensity = THREE.MathUtils.lerp(0.50, 0.16, springAmount);

      let fuxingX: number;
      if (convergencePhase !== null) {
        // Synchronized convergence sweeps right across dead-center at phase = 0.5!
        fuxingX = THREE.MathUtils.lerp(-24.0, 24.0, convergencePhase);
      } else {
        // High-speed graceful pass every 10.5 seconds (-25 -> +25)
        const cycle = (time * 0.115 + 0.48) % 1.0;
        fuxingX = THREE.MathUtils.lerp(-25.0, 25.0, cycle);
      }
      trainGroup.position.x = fuxingX;

      // Delicate intermittent pantograph spark micro-glints when train is over the viaduct
      const inView = Math.abs(fuxingX) < 12.5;
      const pulse = Math.pow(Math.max(Math.sin(time * 19.5) * Math.sin(time * 7.3 + 0.8), 0.0), 10.0);
      sparkMat.opacity = inView ? pulse * (0.95 - springAmount * 0.45) : 0.0;
      const sc = 0.7 + pulse * 0.8;
      sparkGroup.scale.set(sc, sc, sc);

      return {
        fuxingX,
        speedKmh: 350,
      };
    },
  };
}
