import * as THREE from 'three';
import {
  createConcreteTexture,
  createDishSurfaceTexture,
  createPedestalSignTexture,
} from '../textures';
import {
  createRadioBeamMaterial,
  createWaveRingMaterial,
} from '../shaders';
import type { WeatherMode } from '../types';

export interface RadarDishRig {
  pedestalGroup: THREE.Group; // attaches to Tier 0
  dishAssemblyGroup: THREE.Group; // attaches to Tier +1
  update: (time: number, weather: WeatherMode, surge: number, dropletWorldPos?: THREE.Vector3) => void;
  worldAnchors: {
    dishReflector: THREE.Object3D;
    beamCore: THREE.Object3D;
    pedestalYoke: THREE.Object3D;
  };
}

const RADAR_X = 0.65;
const RADAR_Z = -0.65;
const TRUNNION_Y = 4.65;

/** Build true parabolic dish LatheGeometry (concave dish opening toward +Y) */
function createParabolicReflectorGeo(radius: number, depth: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = Math.max(0.02, t * radius);
    const y = depth * t * t;
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 64);

  // Remap UVs to planar polar disc so our concentric radial steel & stencil texture maps cleanly!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const u = 0.5 + x / (radius * 2.02);
    const v = 0.5 + z / (radius * 2.02);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function buildRadarDish(): RadarDishRig {
  const pedestalGroup = new THREE.Group();
  pedestalGroup.name = 'RadarPedestalTier0';

  const dishAssemblyGroup = new THREE.Group();
  dishAssemblyGroup.name = 'RadarDishTierPlus1';

  const concreteTex = createConcreteTexture();
  const signTex = createPedestalSignTexture();
  const dishTex = createDishSurfaceTexture();

  // Shared industrial materials
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    color: '#6b7278',
    roughness: 0.86,
    metalness: 0.08,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: '#343e48',
    metalness: 0.72,
    roughness: 0.38,
  });
  const steelLightMat = new THREE.MeshStandardMaterial({
    color: '#73808c',
    metalness: 0.68,
    roughness: 0.40,
  });
  const hazardRedMat = new THREE.MeshStandardMaterial({
    color: '#b43528',
    roughness: 0.48,
    metalness: 0.32,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: '#c97848',
    metalness: 0.86,
    roughness: 0.28,
  });

  // ═══════════════════════════════════════════════════════════════
  // TIER 0: REINFORCED CONCRETE PEDESTAL & AZIMUTH TURNTABLE YOKE
  // ═══════════════════════════════════════════════════════════════
  const pedBase = new THREE.Group();
  pedBase.position.set(RADAR_X, 0.55, RADAR_Z);
  pedestalGroup.add(pedBase);

  // Heavy flared octagonal reinforced concrete bunker pedestal
  const lowerOct = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.55, 1.55, 8), concreteMat);
  lowerOct.position.y = 0.78;
  lowerOct.rotation.y = Math.PI / 8;
  lowerOct.castShadow = true;
  lowerOct.receiveShadow = true;
  pedBase.add(lowerOct);

  // Upper cylindrical slewing ring concrete turret
  const upperDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.92, 1.05, 24), concreteMat);
  upperDrum.position.y = 1.95;
  upperDrum.castShadow = true;
  upperDrum.receiveShadow = true;
  pedBase.add(upperDrum);

  // Steel maintenance catwalk ring & safety handrail posts around pedestal collar
  const catwalk = new THREE.Mesh(new THREE.CylinderGeometry(2.26, 2.26, 0.10, 24), gunmetalMat);
  catwalk.position.y = 1.56;
  pedBase.add(catwalk);

  const railTorus = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.028, 8, 32), steelLightMat);
  railTorus.rotation.x = Math.PI / 2;
  railTorus.position.y = 1.98;
  pedBase.add(railTorus);

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 6), steelLightMat);
    post.position.set(Math.cos(a) * 2.22, 1.78, Math.sin(a) * 2.22);
    pedBase.add(post);
  }

  // Heavy steel maintenance door at base of concrete pedestal
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.12, 0.16), gunmetalMat);
  door.position.set(-1.15, 0.62, 1.92);
  door.rotation.y = -0.45;
  pedBase.add(door);

  // Painted 1970s weathered industrial nameplate on front-facing concrete pedestal: 红岸基地 · 01 号天线
  const signBack = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.72, 0.10), gunmetalMat);
  signBack.position.set(0, 1.05, 2.22);
  signBack.rotation.x = -0.22;
  pedBase.add(signBack);

  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.04, 0.64),
    new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.62,
      metalness: 0.12,
    })
  );
  signFace.position.set(0, 1.06, 2.275);
  signFace.rotation.x = -0.22;
  pedBase.add(signFace);

  // Heavy steel Azimuth Slewing Bearing Ring with gear teeth
  const slewRing = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.66, 0.28, 32), gunmetalMat);
  slewRing.position.y = 2.58;
  pedBase.add(slewRing);

  // Rotating Azimuth Turntable Yoke (twin trunnion towers supporting the parabolic dish)
  const azimuthYoke = new THREE.Group();
  azimuthYoke.position.y = 2.72;
  pedBase.add(azimuthYoke);

  const yokeDeck = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.34, 2.2), gunmetalMat);
  yokeDeck.position.y = 0.17;
  yokeDeck.castShadow = true;
  azimuthYoke.add(yokeDeck);

  // Twin sloped trunnion A-frame towers rising to Y = TRUNNION_Y (local y = 4.65 - 0.55 - 2.72 = 1.38)
  const localTrunnionY = TRUNNION_Y - 0.55 - 2.72; // 1.38
  for (const side of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.56, 1.32), gunmetalMat);
    tower.position.set(side * 1.24, 0.78, 0);
    tower.castShadow = true;
    azimuthYoke.add(tower);

    // Side gusset reinforcement plates
    const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.24, 1.62), steelLightMat);
    gusset.position.set(side * 1.48, 0.68, 0);
    azimuthYoke.add(gusset);

    // Circular trunnion bearing housing
    const bearing = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.56, 20), steelLightMat);
    bearing.rotation.z = Math.PI / 2;
    bearing.position.set(side * 1.24, localTrunnionY, 0);
    azimuthYoke.add(bearing);
  }

  // Central copper microwave rotary joint passing up through the azimuth pedestal
  const rotaryJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.15, 16), copperMat);
  rotaryJoint.position.set(0, 0.72, 0);
  azimuthYoke.add(rotaryJoint);

  const anchorPedestal = new THREE.Object3D();
  anchorPedestal.position.set(1.3, 1.0, 0.5);
  azimuthYoke.add(anchorPedestal);

  // ═══════════════════════════════════════════════════════════════
  // TIER +1: MONUMENTAL PARABOLIC DISH, BACK-TRUSS, FEED HORN & BEAM
  // ═══════════════════════════════════════════════════════════════
  const dishAzimuthCarrier = new THREE.Group();
  dishAzimuthCarrier.position.set(RADAR_X, TRUNNION_Y, RADAR_Z);
  dishAssemblyGroup.add(dishAzimuthCarrier);

  const dishElevationPivot = new THREE.Group();
  dishAzimuthCarrier.add(dishElevationPivot);

  // Horizontal steel elevation trunnion axle
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.18, 20), steelLightMat);
  axle.rotation.z = Math.PI / 2;
  dishElevationPivot.add(axle);

  // Twin Geared Elevation Sector Arcs (俯仰大齿弧) + visible gear teeth!
  const arcRadius = 1.65;
  for (const side of [-0.72, 0.72]) {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(arcRadius, 0.09, 10, 28, Math.PI * 0.72),
      steelLightMat
    );
    arc.rotation.y = Math.PI / 2;
    arc.rotation.z = -Math.PI * 0.86;
    arc.position.x = side;
    dishElevationPivot.add(arc);

    // Crisp radial gear teeth along outer edge of elevation sector arc
    for (let t = 0; t < 15; t++) {
      const a = -Math.PI * 0.84 + (t / 14) * Math.PI * 0.68;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.14), gunmetalMat);
      tooth.position.set(side, Math.sin(a) * (arcRadius + 0.1), Math.cos(a) * (arcRadius + 0.1));
      tooth.rotation.x = -a;
      dishElevationPivot.add(tooth);
    }

    // Struts bracing sector arc to trunnion axle
    for (const a of [-Math.PI * 0.75, -Math.PI * 0.5, -Math.PI * 0.25]) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.08, arcRadius, 0.12), gunmetalMat);
      spoke.position.set(side, Math.sin(a) * arcRadius * 0.5, Math.cos(a) * arcRadius * 0.5);
      spoke.rotation.x = Math.PI / 2 - a;
      dishElevationPivot.add(spoke);
    }
  }

  // Twin Riveted Steel Counterweight Boxes (配重箱) slung opposite the dish
  for (const side of [-0.88, 0.88]) {
    const cw = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 1.04), gunmetalMat);
    cw.position.set(side, -1.18, -0.58);
    cw.castShadow = true;
    dishElevationPivot.add(cw);

    const cwStripe = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 1.06), hazardRedMat);
    cwStripe.position.set(side, -1.18, -0.58);
    dishElevationPivot.add(cwStripe);
  }

  // Dish Structure Group (offset slightly forward/up from elevation pivot)
  const dishRadius = 3.85;
  const dishDepth = 1.48;
  const dishLocalRoot = new THREE.Group();
  dishLocalRoot.position.set(0, 0.72, 0);
  dishElevationPivot.add(dishLocalRoot);

  // Main Parabolic Steel Reflector Surface
  const dishGeo = createParabolicReflectorGeo(dishRadius, dishDepth);
  const dishFrontMat = new THREE.MeshStandardMaterial({
    map: dishTex.map,
    bumpMap: dishTex.bumpMap,
    bumpScale: 0.08,
    color: '#bac6d2',
    metalness: 0.62,
    roughness: 0.44,
    side: THREE.DoubleSide,
  });
  const dishMesh = new THREE.Mesh(dishGeo, dishFrontMat);
  dishMesh.castShadow = true;
  dishMesh.receiveShadow = true;
  dishLocalRoot.add(dishMesh);

  // Heavy Outer Rim Truss Ring
  const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(dishRadius, 0.095, 12, 64), steelLightMat);
  rimTorus.rotation.x = Math.PI / 2;
  rimTorus.position.y = dishDepth;
  dishLocalRoot.add(rimTorus);

  // 3D Steel Back-Truss Spaceframe Webbing (背部空间桁架) behind the parabolic bowl!
  const backHub = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.08, 0.68, 16), gunmetalMat);
  backHub.position.y = -0.34;
  dishLocalRoot.add(backHub);

  // Concentric back-truss support ring
  const backRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.065, 8, 36), gunmetalMat);
  backRing.rotation.x = Math.PI / 2;
  backRing.position.y = 0.05;
  dishLocalRoot.add(backRing);

  const ribCount = 16;
  for (let i = 0; i < ribCount; i++) {
    const a = (i / ribCount) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);

    // Radial main truss girder from hub to rim
    const pStart = new THREE.Vector3(cosA * 0.85, -0.45, sinA * 0.85);
    const pEnd = new THREE.Vector3(cosA * dishRadius, dishDepth - 0.06, sinA * dishRadius);
    const dir = new THREE.Vector3().subVectors(pEnd, pStart);
    const len = dir.length();
    const girder = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, len, 6), gunmetalMat);
    girder.position.copy(pStart).addScaledVector(dir, 0.5);
    girder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    dishLocalRoot.add(girder);

    // Secondary diagonal triangulation strut connecting back ring to mid-dish
    const pMidDish = new THREE.Vector3(cosA * 2.4, dishDepth * (2.4 / dishRadius) ** 2 - 0.02, sinA * 2.4);
    const pBack = new THREE.Vector3(cosA * 2.35, 0.05, sinA * 2.35);
    const d2 = new THREE.Vector3().subVectors(pMidDish, pBack);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, d2.length(), 6), steelLightMat);
    strut.position.copy(pBack).addScaledVector(d2, 0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d2.clone().normalize());
    dishLocalRoot.add(strut);
  }

  // Central Microwave Waveguide Horn Base inside Dish Vertex
  const vertexHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.72, 18), copperMat);
  vertexHorn.position.y = 0.34;
  dishLocalRoot.add(vertexHorn);

  // ── QUADRIPOD FEED-HORN MAST (四腿馈源支撑臂) & GLOWING EMITTER CORE ──
  const feedHeight = 3.25;
  const feedAnchorR = 2.65;
  const feedAnchorY = dishDepth * (feedAnchorR / dishRadius) ** 2;

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const p0 = new THREE.Vector3(Math.cos(a) * feedAnchorR, feedAnchorY, Math.sin(a) * feedAnchorR);
    const p1 = new THREE.Vector3(Math.cos(a) * 0.28, feedHeight, Math.sin(a) * 0.28);
    const dv = new THREE.Vector3().subVectors(p1, p0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.072, dv.length(), 8), steelLightMat);
    leg.position.copy(p0).addScaledVector(dv, 0.5);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.clone().normalize());
    leg.castShadow = true;
    dishLocalRoot.add(leg);

    // Cross-tie struts along quadripod
    const pMid = p0.clone().lerp(p1, 0.58);
    const aNext = ((i + 1) / 4) * Math.PI * 2 + Math.PI / 4;
    const p0Next = new THREE.Vector3(Math.cos(aNext) * feedAnchorR, feedAnchorY, Math.sin(aNext) * feedAnchorR);
    const p1Next = new THREE.Vector3(Math.cos(aNext) * 0.28, feedHeight, Math.sin(aNext) * 0.28);
    const pMidNext = p0Next.clone().lerp(p1Next, 0.58);
    const dTie = new THREE.Vector3().subVectors(pMidNext, pMid);
    const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, dTie.length(), 6), gunmetalMat);
    tie.position.copy(pMid).addScaledVector(dTie, 0.5);
    tie.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dTie.clone().normalize());
    dishLocalRoot.add(tie);
  }

  // Feed-Horn Housing & Cassegrain Sub-Reflector
  const feedHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.72, 20), gunmetalMat);
  feedHousing.position.y = feedHeight + 0.16;
  dishLocalRoot.add(feedHousing);

  const feedCopperCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.14, 20), copperMat);
  feedCopperCollar.position.y = feedHeight + 0.05;
  dishLocalRoot.add(feedCopperCollar);

  // Glowing Crimson-Amber Microwave Emitter Core (triggers selective bloom cleanly!)
  const emitterCoreMat = new THREE.MeshStandardMaterial({
    color: '#ff9052',
    emissive: '#ff5228',
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const emitterCore = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), emitterCoreMat);
  emitterCore.position.y = feedHeight + 0.52;
  dishLocalRoot.add(emitterCore);

  // Warm crimson-amber local point light at feed horn illuminating the parabolic bowl
  const feedLight = new THREE.PointLight('#ff6432', 8.5, 9.0, 1.5);
  feedLight.position.set(0, feedHeight + 0.4, 0);
  dishLocalRoot.add(feedLight);

  // Blinking Red Aviation Warning Beacons (4 on dish rim + 1 on feed apex)
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#ff4433',
    emissive: '#ff2818',
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const beaconMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), beaconMat);
    b.position.set(Math.cos(a) * dishRadius, dishDepth + 0.14, Math.sin(a) * dishRadius);
    dishLocalRoot.add(b);
    beaconMeshes.push(b);
  }
  const apexBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), beaconMat);
  apexBeacon.position.set(0, feedHeight + 0.88, 0);
  dishLocalRoot.add(apexBeacon);
  beaconMeshes.push(apexBeacon);

  // ── 25 MW SOLAR-AMPLIFICATION ELECTROMAGNETIC WAVE BEAM & PULSING RINGS ──
  const beamGroup = new THREE.Group();
  beamGroup.position.y = feedHeight + 0.42;
  dishLocalRoot.add(beamGroup);

  const beamLength = 21.0;
  const beamMat = createRadioBeamMaterial();
  // Tapered open-ended cylinder expanding slightly into deep space
  const beamConeGeo = new THREE.CylinderGeometry(2.65, 0.34, beamLength, 32, 16, true);
  beamConeGeo.translate(0, beamLength * 0.5, 0);
  const beamCone = new THREE.Mesh(beamConeGeo, beamMat);
  beamCone.renderOrder = 6;
  beamGroup.add(beamCone);

  // Inner tighter core beam filament for depth
  const innerBeamGeo = new THREE.CylinderGeometry(0.92, 0.16, beamLength * 0.88, 24, 10, true);
  innerBeamGeo.translate(0, beamLength * 0.44, 0);
  const innerBeam = new THREE.Mesh(innerBeamGeo, beamMat);
  innerBeam.renderOrder = 7;
  beamGroup.add(innerBeam);

  // 10 Concentric Pulsing Electromagnetic Frequency Wave Rings propagating up the beam!
  interface RingEntry {
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    offset: number;
  }
  const waveRings: RingEntry[] = [];
  const ringGeo = new THREE.RingGeometry(0.66, 1.0, 48);
  ringGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < 10; i++) {
    const rMat = createWaveRingMaterial();
    const rMesh = new THREE.Mesh(ringGeo, rMat);
    rMesh.renderOrder = 8;
    beamGroup.add(rMesh);
    waveRings.push({ mesh: rMesh, mat: rMat, offset: i / 10 });
  }

  // World-space anchor nodes for CAD callouts
  const anchorDish = new THREE.Object3D();
  anchorDish.position.set(2.4, 1.4, 1.2);
  dishLocalRoot.add(anchorDish);

  const anchorBeam = new THREE.Object3D();
  anchorBeam.position.set(0, 4.6, 0);
  beamGroup.add(anchorBeam);

  // Smooth slew angles
  let currentAz = 0.42;
  let currentEl = 0.54; // tilt from vertical (+Y): 0 = straight up, 0.54 rad (~31°) skyward-right!

  function update(
    time: number,
    weather: WeatherMode,
    surge: number,
    _dropletWorldPos?: THREE.Vector3
  ): void {
    // Target azimuth & elevation per weather atmosphere
    let targetAz = 0.36 + Math.sin(time * 0.18) * 0.12;
    let targetEl = 0.48 + Math.cos(time * 0.14) * 0.05;

    if (weather === 'blizzard') {
      // Sweeping cautiously through the snowstorm
      targetAz = 0.12 + Math.sin(time * 0.28) * 0.24;
      targetEl = 0.62 + Math.sin(time * 0.22) * 0.06;
    } else if (weather === 'droplet') {
      // Dish turns toward the hovering mirror Droplet on the upper-left!
      targetAz = -0.82 + Math.sin(time * 0.16) * 0.05;
      targetEl = 0.56 + Math.cos(time * 0.12) * 0.03;
    }

    // During Space broadcast surge, lock steadily onto Alpha Centauri solar-amplification vector!
    if (surge > 0.02) {
      targetAz = THREE.MathUtils.lerp(targetAz, 0.42, Math.min(1, surge * 1.4));
      targetEl = THREE.MathUtils.lerp(targetEl, 0.44, Math.min(1, surge * 1.4));
    }

    // Deterministic smooth tracking
    currentAz += (targetAz - currentAz) * 0.08;
    currentEl += (targetEl - currentEl) * 0.08;

    azimuthYoke.rotation.y = currentAz;
    dishAzimuthCarrier.rotation.y = currentAz;
    dishElevationPivot.rotation.z = -currentEl; // Tilts dish smoothly toward +X (right-up) when az=0, or follows az

    // Beam intensity calibrated per weather (vivid crimson-amber in broadcast, subtle tracking in droplet)
    const baseBeam =
      weather === 'broadcast' ? 1.0 : weather === 'blizzard' ? 0.55 : 0.24;
    const finalIntensity = Math.min(1.55, baseBeam + surge * 0.95);

    beamMat.uniforms.uTime.value = time;
    beamMat.uniforms.uIntensity.value = finalIntensity;
    beamMat.uniforms.uSurge.value = surge;

    if (weather === 'droplet' && surge < 0.2) {
      beamMat.uniforms.uColorCore.value.set('#7ecbff');
      beamMat.uniforms.uColorEdge.value.set('#ff8f4a');
    } else {
      beamMat.uniforms.uColorCore.value.set('#ff5228');
      beamMat.uniforms.uColorEdge.value.set('#ffa63c');
    }

    // Propagate concentric frequency wave rings skyward along beam axis
    const ringSpeed = 0.26 + surge * 0.48;
    for (const ring of waveRings) {
      const p = (time * ringSpeed + ring.offset) % 1.0;
      const y = 0.4 + p * (beamLength * 0.78);
      const radiusScale = 0.46 + p * (2.6 + surge * 0.8);
      ring.mesh.position.y = y;
      ring.mesh.scale.setScalar(radiusScale);

      const fade = Math.sin(p * Math.PI) * Math.pow(1.0 - p, 0.52);
      ring.mat.uniforms.uOpacity.value = Math.min(0.9, fade * (0.72 + surge * 0.52) * Math.min(1.25, finalIntensity));
      if (weather === 'droplet' && surge < 0.2) {
        ring.mat.uniforms.uColor.value.set('#80d4ff');
      } else {
        ring.mat.uniforms.uColor.value.set('#ff843e');
      }
    }

    // Emitter core & aviation warning beacon animation
    emitterCoreMat.emissiveIntensity = 1.65 + 0.35 * Math.sin(time * 5.0) + surge * 1.6;
    feedLight.intensity = (6.5 + surge * 11.0) * (weather === 'droplet' ? 0.55 : 1.0);

    const beaconPulse = Math.pow(0.5 + 0.5 * Math.sin(time * 3.4), 3.0);
    beaconMat.emissiveIntensity = 0.6 + beaconPulse * 2.1;
  }

  return {
    pedestalGroup,
    dishAssemblyGroup,
    update,
    worldAnchors: {
      dishReflector: anchorDish,
      beamCore: anchorBeam,
      pedestalYoke: anchorPedestal,
    },
  };
}
