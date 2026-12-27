import * as THREE from 'three';
import { WORLD_LANDMARKS, sampleWalkableHeight } from './terrain';

function tagPartId(geo: THREE.BufferGeometry, partId: number): THREE.BufferGeometry {
  const arr = new Float32Array(geo.attributes.position.count);
  arr.fill(partId);
  geo.setAttribute('aPartId', new THREE.BufferAttribute(arr, 1));
  return geo;
}

export interface ExplorerInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jumpQueued: boolean;
}

export class ExplorerController {
  readonly group = new THREE.Group();
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  readonly lanternWorldPos = new THREE.Vector3();

  facingYaw = 0.34;
  camYaw = 0.14;
  camPitch = 0.27;
  camDistance = 14.6;

  grounded = true;
  private coyoteTimer = 0;
  private stridePhase = 0;
  private speed = 0;
  private lastSafePos = new THREE.Vector3();

  private readonly bodyGroup = new THREE.Group();
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private readonly lanternPivot: THREE.Group;
  private readonly lanternGlowMesh: THREE.Mesh;

  private readonly camTarget = new THREE.Vector3();
  private readonly desiredCamPos = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpMove = new THREE.Vector3();

  constructor(explorerMat: THREE.ShaderMaterial) {
    const startH = sampleWalkableHeight(WORLD_LANDMARKS.spawn.x, WORLD_LANDMARKS.spawn.z).height;
    this.position.set(WORLD_LANDMARKS.spawn.x, startH, WORLD_LANDMARKS.spawn.z);
    this.lastSafePos.copy(this.position);
    this.group.position.copy(this.position);

    this.group.add(this.bodyGroup);

    // Coat / Torso
    const torso = new THREE.Mesh(
      tagPartId(new THREE.CylinderGeometry(0.24, 0.36, 0.92, 12), 0),
      explorerMat
    );
    torso.position.y = 1.08;
    this.bodyGroup.add(torso);

    // Scarf / Shoulder mantle
    const mantle = new THREE.Mesh(
      tagPartId(new THREE.CylinderGeometry(0.27, 0.35, 0.24, 12), 1),
      explorerMat
    );
    mantle.position.y = 1.48;
    this.bodyGroup.add(mantle);

    // Head
    const head = new THREE.Mesh(
      tagPartId(new THREE.SphereGeometry(0.20, 12, 10), 4),
      explorerMat
    );
    head.position.y = 1.72;
    this.bodyGroup.add(head);

    // Wide-brimmed Painter / Traveler Hat
    const hatBrim = new THREE.Mesh(
      tagPartId(new THREE.CylinderGeometry(0.46, 0.48, 0.05, 16), 1),
      explorerMat
    );
    hatBrim.position.set(0, 1.84, 0.02);
    hatBrim.rotation.x = -0.08;
    this.bodyGroup.add(hatBrim);

    const hatCrown = new THREE.Mesh(
      tagPartId(new THREE.CylinderGeometry(0.18, 0.24, 0.26, 12), 1),
      explorerMat
    );
    hatCrown.position.set(0, 1.98, 0.0);
    this.bodyGroup.add(hatCrown);

    // Wind-Billowing Articulated Painter's Cape (Subdivided curved mesh, aPartId = 2)
    const capeGeo = new THREE.PlaneGeometry(0.76, 1.24, 10, 16);
    // Curve cape gently around shoulders & hang downward along -Z (back of explorer)
    const cp = capeGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const px = cp.getX(i);
      const py = cp.getY(i);
      const hang = 0.5 - py / 1.24; // 0 at top, 1 at hem
      const widthScale = 0.72 + hang * 0.55;
      const archZ = -0.18 - hang * 0.16 - (px * px) * 0.42;
      cp.setXYZ(i, px * widthScale, py - 0.62, archZ);
    }
    capeGeo.computeVertexNormals();
    tagPartId(capeGeo, 2);
    const capeMat = explorerMat.clone();
    capeMat.side = THREE.DoubleSide;
    capeMat.uniforms = explorerMat.uniforms;
    const capeMesh = new THREE.Mesh(capeGeo, capeMat);
    capeMesh.position.set(0, 1.50, -0.05);
    this.bodyGroup.add(capeMesh);

    // Legs
    const makeLeg = (xOff: number) => {
      const g = new THREE.Group();
      g.position.set(xOff, 0.68, 0);
      const mesh = new THREE.Mesh(
        tagPartId(new THREE.CylinderGeometry(0.095, 0.08, 0.68, 8), 0),
        explorerMat
      );
      mesh.position.y = -0.34;
      g.add(mesh);
      return g;
    };
    this.leftLeg = makeLeg(-0.13);
    this.rightLeg = makeLeg(0.13);
    this.bodyGroup.add(this.leftLeg, this.rightLeg);

    // Left Arm
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.31, 1.42, 0);
    const lArmMesh = new THREE.Mesh(
      tagPartId(new THREE.CylinderGeometry(0.07, 0.06, 0.58, 8), 0),
      explorerMat
    );
    lArmMesh.position.y = -0.26;
    this.leftArm.add(lArmMesh);
    this.bodyGroup.add(this.leftArm);

    // Right Arm holding the Glowing Brass Hand Lantern
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.31, 1.42, 0.04);
    this.rightArm.rotation.x = -0.58; // Extended slightly forward holding lantern
    const rArmMesh = new THREE.Mesh(
      tagPartId(new THREE.CylinderGeometry(0.07, 0.06, 0.54, 8), 0),
      explorerMat
    );
    rArmMesh.position.y = -0.24;
    this.rightArm.add(rArmMesh);

    // Hanging Lantern Pivot
    this.lanternPivot = new THREE.Group();
    this.lanternPivot.position.set(0.02, -0.52, 0.04);

    const lanternCap = new THREE.Mesh(
      tagPartId(new THREE.ConeGeometry(0.12, 0.10, 8), 4),
      explorerMat
    );
    lanternCap.position.y = -0.05;
    this.lanternPivot.add(lanternCap);

    const lanternGlass = new THREE.Mesh(
      tagPartId(new THREE.CylinderGeometry(0.085, 0.075, 0.19, 8), 3),
      explorerMat
    );
    lanternGlass.position.y = -0.18;
    this.lanternPivot.add(lanternGlass);

    const lanternBase = new THREE.Mesh(
      tagPartId(new THREE.CylinderGeometry(0.10, 0.11, 0.05, 8), 4),
      explorerMat
    );
    lanternBase.position.y = -0.29;
    this.lanternPivot.add(lanternBase);

    // Soft additive halo around the hand lantern
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffc864,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.lanternGlowMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), glowMat);
    this.lanternGlowMesh.position.y = -0.18;
    this.lanternPivot.add(this.lanternGlowMesh);

    this.rightArm.add(this.lanternPivot);
    this.bodyGroup.add(this.rightArm);

    this.group.rotation.y = this.facingYaw;
    this.group.updateMatrixWorld(true);
    this.lanternGlowMesh.getWorldPosition(this.lanternWorldPos);
  }

  getSpeed(): number {
    return this.speed;
  }

  orbit(deltaX: number, deltaY: number): void {
    this.camYaw -= deltaX * 0.0055;
    this.camPitch = Math.max(-0.12, Math.min(1.08, this.camPitch + deltaY * 0.0045));
  }

  zoom(deltaY: number): void {
    this.camDistance = Math.max(4.8, Math.min(26.0, this.camDistance + deltaY * 0.01));
  }

  update(
    dt: number,
    time: number,
    input: ExplorerInput,
    camera: THREE.PerspectiveCamera,
    onFootstep?: (sprint: boolean) => void
  ): void {
    const safeDt = Math.min(dt, 0.05);

    // Camera-relative horizontal movement directions
    this.tmpForward.set(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)).normalize();
    this.tmpRight.set(-Math.cos(this.camYaw), 0, Math.sin(this.camYaw)).normalize();

    this.tmpMove.set(0, 0, 0);
    if (input.forward) this.tmpMove.add(this.tmpForward);
    if (input.backward) this.tmpMove.sub(this.tmpForward);
    if (input.right) this.tmpMove.add(this.tmpRight);
    if (input.left) this.tmpMove.sub(this.tmpRight);

    const moving = this.tmpMove.lengthSq() > 0.001;
    if (moving) this.tmpMove.normalize();

    const maxSpeed = input.sprint ? 10.6 : 6.2;
    const accel = this.grounded ? 26.0 : 12.0;
    const targetVx = moving ? this.tmpMove.x * maxSpeed : 0;
    const targetVz = moving ? this.tmpMove.z * maxSpeed : 0;

    const blend = 1 - Math.exp(-accel * safeDt);
    this.velocity.x += (targetVx - this.velocity.x) * blend;
    this.velocity.z += (targetVz - this.velocity.z) * blend;

    // Coyote time & crisp jump across cliff stepping stones
    if (this.grounded) {
      this.coyoteTimer = 0.14;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - safeDt);
    }

    if (input.jumpQueued) {
      if (this.coyoteTimer > 0) {
        this.velocity.y = input.sprint ? 9.6 : 8.8;
        this.grounded = false;
        this.coyoteTimer = 0;
      }
      input.jumpQueued = false;
    }

    // Gravity
    this.velocity.y -= 21.5 * safeDt;

    // Candidate position & soft boundary clamp inside coastal cape
    let nextX = this.position.x + this.velocity.x * safeDt;
    let nextZ = this.position.z + this.velocity.z * safeDt;
    nextX = Math.max(-44, Math.min(46, nextX));
    nextZ = Math.max(-34, Math.min(48, nextZ));

    // Prevent walking straight through windmill / lighthouse stone shafts
    const pushOutCylinder = (cx: number, cz: number, r: number) => {
      const dx = nextX - cx;
      const dz = nextZ - cz;
      const d = Math.hypot(dx, dz);
      if (d < r && d > 0.001) {
        nextX = cx + (dx / d) * r;
        nextZ = cz + (dz / d) * r;
      }
    };
    pushOutCylinder(WORLD_LANDMARKS.windmill.x, WORLD_LANDMARKS.windmill.z, WORLD_LANDMARKS.windmill.baseRadius + 0.45);
    pushOutCylinder(WORLD_LANDMARKS.lighthouse.x, WORLD_LANDMARKS.lighthouse.z, WORLD_LANDMARKS.lighthouse.baseRadius + 0.45);

    const nextY = this.position.y + this.velocity.y * safeDt;
    const groundInfo = sampleWalkableHeight(nextX, nextZ);

    // Ground & stepping stone landing
    if (nextY <= groundInfo.height) {
      this.position.set(nextX, groundInfo.height, nextZ);
      this.velocity.y = 0;
      this.grounded = true;
      if (!groundInfo.inWater && groundInfo.height > 2.2) {
        this.lastSafePos.copy(this.position);
      }
    } else {
      this.position.set(nextX, nextY, nextZ);
      this.grounded = false;
    }

    // If explorer plunges deep into the crashing surf, gently vault back onto last dry cliff/stone
    if (this.position.y < 0.25) {
      this.position.copy(this.lastSafePos).add(new THREE.Vector3(0, 0.8, 0));
      this.velocity.set(0, 3.0, 0);
      this.grounded = false;
    }

    this.speed = Math.hypot(this.velocity.x, this.velocity.z);

    // Smooth character yaw rotation toward travel direction
    if (this.speed > 0.25) {
      const targetYaw = Math.atan2(this.velocity.x, this.velocity.z);
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * Math.min(1, safeDt * 12.0);
    }

    // Limb & lantern animation
    const prevCycle = Math.floor(this.stridePhase / Math.PI);
    const strideRate = this.grounded ? 1.5 + this.speed * 1.25 : 0.8;
    this.stridePhase += safeDt * strideRate;
    const nextCycle = Math.floor(this.stridePhase / Math.PI);
    if (this.grounded && this.speed > 1.2 && nextCycle !== prevCycle && onFootstep) {
      onFootstep(input.sprint);
    }

    const swing = this.grounded ? Math.min(1, this.speed / 6.5) * 0.62 : 0.28;
    const sSin = Math.sin(this.stridePhase);
    this.leftLeg.rotation.x = sSin * swing;
    this.rightLeg.rotation.x = -sSin * swing;
    this.leftArm.rotation.x = -sSin * swing * 0.75;
    this.rightArm.rotation.x = -0.58 + sSin * swing * 0.22;

    // Subtle body bob & forward sprint lean
    this.bodyGroup.position.y = this.grounded ? Math.abs(Math.cos(this.stridePhase)) * swing * 0.08 : 0.05;
    this.bodyGroup.rotation.x = Math.min(0.18, this.speed * 0.016);

    // Swaying glowing hand lantern
    this.lanternPivot.rotation.x = 0.58 + Math.sin(time * 3.4) * 0.08 + this.speed * 0.03;
    this.lanternPivot.rotation.z = Math.cos(time * 2.7 + this.stridePhase * 0.5) * (0.07 + this.speed * 0.014);
    const flickerScale = 0.92 + 0.14 * Math.sin(time * 11.5) * cosFast(time * 6.8);
    this.lanternGlowMesh.scale.setScalar(flickerScale);

    this.group.position.copy(this.position);
    this.group.rotation.y = this.facingYaw;
    this.group.updateMatrixWorld(true);
    this.lanternGlowMesh.getWorldPosition(this.lanternWorldPos);

    // Smooth third-person orbiting camera with terrain clearance
    const horizDist = Math.cos(this.camPitch) * this.camDistance;
    const vertDist = Math.sin(this.camPitch) * this.camDistance;

    this.camTarget.set(
      this.position.x + Math.sin(this.camYaw) * 1.8,
      this.position.y + 3.05,
      this.position.z + Math.cos(this.camYaw) * 1.8
    );

    this.desiredCamPos.set(
      this.position.x - Math.sin(this.camYaw) * horizDist,
      this.position.y + 2.4 + vertDist,
      this.position.z - Math.cos(this.camYaw) * horizDist
    );

    const camTerrainH = sampleWalkableHeight(this.desiredCamPos.x, this.desiredCamPos.z).height;
    const minCamY = Math.max(1.2, camTerrainH + 1.15);
    if (this.desiredCamPos.y < minCamY) {
      this.desiredCamPos.y = minCamY;
    }

    // Dynamic FOV boost when sprinting
    const targetFov = input.sprint && this.speed > 4 ? 67 : 62;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, safeDt * 6.0);
      camera.updateProjectionMatrix();
    }

    camera.position.lerp(this.desiredCamPos, 1 - Math.exp(-9.5 * safeDt));
    camera.lookAt(this.camTarget);
  }
}

function cosFast(x: number): number {
  return Math.cos(x);
}
