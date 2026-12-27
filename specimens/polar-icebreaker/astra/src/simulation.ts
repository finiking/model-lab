import * as T from 'three';
import { createEnvironment, hash, sunDir } from './environment';
import { createVessel } from './vessel';
import { createIce } from './ice';

export type Mode = 1 | 2 | 3;
export type Readout = {
  speed: number;
  power: number;
  output: number;
  latitude: number;
  longitude: number;
  thickness: number;
  load: number;
  heading: number;
  fps: number;
  distance: number;
  rudder: number;
  surge: number;
};
export const initial: Readout = {
  speed: 8.4,
  power: 64,
  output: 64,
  latitude: 78.223333,
  longitude: 15.646667,
  thickness: 1.4,
  load: 18,
  heading: 42,
  fps: 60,
  distance: 0,
  rudder: 0,
  surge: 0,
};

class EngineAudio {
  ctx?: AudioContext;
  gain?: GainNode;
  on = false;
  toggle() {
    if (!this.ctx) {
      const ac = new AudioContext();
      this.ctx = ac;
      this.gain = ac.createGain();
      this.gain.gain.value = 0;
      this.gain.connect(ac.destination);
      for (const f of [36, 54.2, 74]) {
        const osc = ac.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        osc.connect(this.gain);
        osc.start();
      }
    }
    this.on = !this.on;
    void this.ctx.resume();
    this.gain!.gain.setTargetAtTime(this.on ? 0.033 : 0, this.ctx.currentTime, 0.16);
    return this.on;
  }
  crunch(e: number) {
    const ac = this.ctx;
    if (!ac || !this.on) return;
    const len = Math.floor(ac.sampleRate * 0.24),
      buf = ac.createBuffer(1, len, ac.sampleRate),
      data = buf.getChannelData(0);
    for (let i = 0; i < len; i++)
      data[i] =
        (Math.random() * 2 - 1) *
        Math.exp((-i / len) * 7) *
        (0.3 + 0.7 * Math.pow(Math.sin(i * 0.0028), 8));
    const src = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    src.buffer = buf;
    f.type = 'bandpass';
    f.frequency.value = 850 + e * 410;
    f.Q.value = 0.68;
    g.gain.value = Math.min(0.28, e * 0.095);
    src.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    src.onended = () => {
      src.disconnect();
      f.disconnect();
      g.disconnect();
    };
    src.start();
  }
  close() {
    if (this.ctx) void this.ctx.close();
  }
}
function addBergs(scene: T.Scene) {
  const root = new T.Group(),
    pos: number[] = [],
    colors: number[] = [];
  const pts = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  for (let j = 0; j < 23; j++) {
    const a = j * 2.399 + 0.81,
      dist = 62 + hash(j, 19) * 57,
      cx = Math.cos(a) * dist,
      cz = Math.sin(a) * dist,
      s = 2 + hash(j, 13) * 5.6;
    const n = 6 + (j % 3),
      ridges: T.Vector3[][] = [[], [], []];
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2,
        r = 0.68 + hash(k, j) * 0.5,
        xx = Math.cos(ang) * s * r,
        zz = Math.sin(ang) * s * 0.7 * r;
      ridges[0].push(pts(cx + xx * 1.18, -1, cz + zz * 1.2));
      ridges[1].push(pts(cx + xx, s * (0.31 + hash(k + 13, j) * 0.43), cz + zz));
      ridges[2].push(
        pts(cx + xx * 0.48 + s * 0.09, s * (0.55 + hash(k + 28, j) * 0.45), cz + zz * 0.47),
      );
    }
    function face(a: T.Vector3, b: T.Vector3, c: T.Vector3, top: number, k: number) {
      const base = new T.Color(top ? '#d7e3e8' : k % 3 ? '#88b7c7' : '#a8cbd4');
      base.multiplyScalar(0.93 + hash(j, k) * 0.18);
      for (const p of [a, b, c]) {
        pos.push(...p.toArray());
        colors.push(base.r, base.g, base.b);
      }
    }
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n;
      for (let l = 0; l < 2; l++) {
        face(ridges[l][k], ridges[l + 1][k], ridges[l + 1][m], l, k);
        face(ridges[l][k], ridges[l + 1][m], ridges[l][m], l, k);
      }
      face(ridges[2][k], pts(cx + 0.14 * s, s * 1.02, cz), ridges[2][m], 1, k);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.78,
    side: T.DoubleSide,
  });
  root.add(new T.Mesh(g, m));
  scene.add(root);
  return root;
}
function debris(scene: T.Scene) {
  const max = 400,
    geom = new T.IcosahedronGeometry(1, 0),
    mat = new T.MeshStandardMaterial({ color: '#e0eff0', roughness: 0.5, flatShading: true }),
    mesh = new T.InstancedMesh(geom, mat, max);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  const ptMax = 650,
    points = new Float32Array(ptMax * 3).fill(-500),
    alphas = new Float32Array(ptMax),
    sizes = new Float32Array(ptMax);
  const pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(points, 3));
  pg.setAttribute('op', new T.BufferAttribute(alphas, 1));
  pg.setAttribute('diam', new T.BufferAttribute(sizes, 1));
  const pm = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { px: { value: 500 }, night: { value: 0 } },
    vertexShader:
      'attribute float op,diam;uniform float px;varying float a;void main(){a=op;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(px*diam/-mv.z,1.,30.);}',
    fragmentShader:
      'varying float a;uniform float night;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(.88,.94,.95),vec3(.45,.66,.78),night),a*(1.-smoothstep(.13,1.,d)));}',
  });
  const cloud = new T.Points(pg, pm);
  cloud.frustumCulled = false;
  scene.add(cloud);
  type Chip = {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    scale: number;
    r: number;
  };
  const arr: Chip[] = [],
    puffs: Chip[] = [];
  const dummy = new T.Object3D();
  let id = 1;
  function rand() {
    id = (Math.imul(id, 1664525) + 1013904223) >>> 0;
    return id / 4294967296;
  }
  return {
    burst(x: number, z: number, e: number, h: number, xx: number, zz: number) {
      const side = Math.sign(x * Math.cos(h) - z * Math.sin(h)) || 1;
      for (let i = 0; i < Math.min(51, 10 + e * 11); i++) {
        if (arr.length >= max) arr.shift();
        arr.push({
          x: x + xx + (rand() - 0.5) * 2,
          y: 0.25 + rand() * 0.7,
          z: z + zz + (rand() - 0.5) * 2,
          vx: Math.cos(h) * side * (1 + rand() * 3.4) + Math.sin(h) * 1.7,
          vy: 1.2 + rand() * (2.3 + e * 2.2),
          vz: -Math.sin(h) * side * 2 + Math.cos(h) * rand() * 2,
          life: 0.8 + rand() * 0.8,
          scale: 0.055 + rand() * rand() * 0.42,
          r: rand() * 7,
        });
      }
      for (let i = 0; i < 24 + e * 5; i++) {
        if (puffs.length >= ptMax) puffs.shift();
        puffs.push({
          x: x + xx + (rand() - 0.5) * 2,
          y: 0.28,
          z: z + zz + (rand() - 0.5) * 2,
          vx: (rand() - 0.5) * 3 + side * Math.cos(h) * 2.4,
          vy: rand() * 3 + e * 0.58,
          vz: (rand() - 0.5) * 3,
          life: 1 + rand() * 0.62,
          scale: 0.21 + rand() * 0.41,
          r: rand() * 6,
        });
      }
    },
    update(dt: number, x: number, z: number, night: number, height: number) {
      for (let j = 0; j < 2; j++) {
        const list = j ? puffs : arr;
        for (let k = list.length - 1; k >= 0; k--) {
          const p = list[k];
          p.life -= dt;
          p.x += p.vx * dt;
          p.z += p.vz * dt;
          p.y += p.vy * dt;
          p.vy -= (j ? 3.2 : 7.9) * dt;
          if (p.life <= 0 || p.y < -0.13) {
            list.splice(k, 1);
            continue;
          }
        }
      }
      mesh.count = arr.length;
      arr.forEach((p, i) => {
        dummy.position.set(p.x - x, p.y, p.z - z);
        dummy.rotation.set(p.r + p.life, p.life * 3, p.r);
        dummy.scale.set(p.scale, p.scale * 0.49, p.scale * 0.73);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      puffs.forEach((p, i) => {
        points[i * 3] = p.x - x;
        points[i * 3 + 1] = p.y;
        points[i * 3 + 2] = p.z - z;
        alphas[i] = Math.min(0.52, p.life * 0.71);
        sizes[i] = p.scale * (2 - p.life * 0.42);
      });
      pg.setDrawRange(0, puffs.length);
      pg.attributes.position.needsUpdate =
        pg.attributes.op.needsUpdate =
        pg.attributes.diam.needsUpdate =
          true;
      pm.uniforms.night.value = night;
      pm.uniforms.px.value = height;
    },
  };
}
export function startSimulation(
  el: HTMLDivElement,
  onData: (s: Readout) => void,
  onMode: (m: Mode) => void,
  onKeys: (k: Set<string>) => void,
) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.setClearColor(0x97a9bb);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  el.appendChild(renderer.domElement);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xb4c5cf, 0.0035);
  const camera = new T.PerspectiveCamera(35, 1, 0.14, 750);
  const skyFill = new T.HemisphereLight(0xe3efff, 0xabb8b8, 1.65);
  scene.add(skyFill);
  const key = new T.DirectionalLight(0xffdbb0, 2.3);
  key.position.copy(sunDir).multiplyScalar(55);
  key.position.y = 28;
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, {
    left: -24,
    right: 24,
    top: 22,
    bottom: -20,
    near: 0.5,
    far: 106,
  });
  key.shadow.normalBias = 0.035;
  key.shadow.bias = -0.00017;
  scene.add(key);
  const fill = new T.DirectionalLight(0xd9ebff, 0.56);
  fill.position.set(20, 19, 17);
  scene.add(fill);
  const env = createEnvironment(scene),
    ice = createIce(scene),
    vessel = createVessel(),
    bergs = addBergs(scene),
    fx = debris(scene),
    sound = new EngineAudio();
  scene.add(vessel.ship);
  const keys = new Set<string>();
  let x = 0,
    z = 0,
    h = 0,
    speed = 4.32,
    power = 64,
    load = 0.19,
    impact = 0,
    pitch = 0,
    pitchV = 0,
    roll = 0,
    rudder = 0,
    dist = 0;
  let sampledIce = 1.18,
    readingHoldUntil = 0,
    iceReading = 1.18,
    reactorOutput = 64;
  let night = 0,
    mode: Mode = 1,
    surge = 0,
    previousPower = 64,
    clock = 0,
    handle = 0,
    last = performance.now(),
    lastReport = 0,
    lastCrunch = -4,
    afterSwitch = 0;
  let yaw = 0.8,
    camPitch = 0.123,
    zoom = 1,
    drag = false,
    px = 0,
    py = 0;
  let fps = 60,
    fpsFrames = 0,
    fpsTime = 0;
  function select(m: Mode) {
    if (mode === 2 && m !== 2) {
      power = previousPower;
      surge = 0;
    }
    if (m === 2) {
      if (mode !== 2) previousPower = power;
      rudder = 0;
      power = 100;
      surge = 10;
      ice.ridge(x, z, h);
      pitchV += 0.062;
    }
    mode = m;
    afterSwitch = 1;
    yaw = m === 3 ? 1.04 : m === 2 ? 0.74 : 0.8;
    camPitch = m === 3 ? 0.053 : m === 2 ? 0.127 : 0.123;
    zoom = 1;
    onMode(m);
  }
  function setKey(key: string, down: boolean) {
    if (down) keys.add(key);
    else keys.delete(key);
    onKeys(new Set(keys));
  }
  const keyName = (s: string) =>
    ({
      KeyW: 'w',
      ArrowUp: 'w',
      KeyS: 's',
      ArrowDown: 's',
      KeyA: 'a',
      ArrowLeft: 'a',
      KeyD: 'd',
      ArrowRight: 'd',
    })[s];
  const keydown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3', 'Space'].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) select(e.code === 'Space' ? 2 : (Number(e.code.slice(-1)) as Mode));
      return;
    }
    const n = keyName(e.code);
    if (n) {
      e.preventDefault();
      if (!e.repeat) setKey(n, true);
    }
  };
  const keyup = (e: KeyboardEvent) => {
    const n = keyName(e.code);
    if (n) setKey(n, false);
  };
  const blur = () => {
    keys.clear();
    onKeys(new Set());
    drag = false;
  };
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    drag = true;
    px = e.clientX;
    py = e.clientY;
    el.setPointerCapture(e.pointerId);
    el.classList.add('orbiting');
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    yaw -= (e.clientX - px) * 0.0065;
    camPitch = T.MathUtils.clamp(camPitch + (e.clientY - py) * 0.004, -0.035, 1.27);
    px = e.clientX;
    py = e.clientY;
  };
  const up = () => {
    drag = false;
    el.classList.remove('orbiting');
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    zoom = T.MathUtils.clamp(zoom * Math.exp(e.deltaY * 0.0011), 0.61, 2.4);
  };
  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', blur);
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', wheel, { passive: false });
  const camGoal = new T.Vector3(),
    look = new T.Vector3(0, 5.05, 0);
  function cameraPose(snap: boolean, dt: number) {
    const ratio = el.clientWidth / Math.max(1, el.clientHeight),
      radius = 44.5 * zoom * Math.max(1, 1.6 / ratio);
    const angle = yaw + h;
    camGoal.set(
      Math.sin(angle) * Math.cos(camPitch) * radius,
      5.05 + Math.sin(camPitch) * radius,
      Math.cos(angle) * Math.cos(camPitch) * radius,
    );
    if (snap) camera.position.copy(camGoal);
    else camera.position.lerp(camGoal, 1 - Math.exp(-dt * (afterSwitch > 0 ? 4.7 : 12)));
    look.y = 5.05 + night * 1.2;
    camera.lookAt(look);
  }
  function resize() {
    const w = el.clientWidth,
      height = el.clientHeight;
    if (!w || !height) return;
    renderer.setSize(w, height);
    camera.aspect = w / height;
    camera.updateProjectionMatrix();
    cameraPose(true, 0);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  resize();
  function frame(now: number) {
    const elapsed = Math.max(0.001, (now - last) / 1000),
      dt = Math.min(elapsed, 0.06);
    last = now;
    clock += dt;
    afterSwitch -= dt;
    if (keys.has('w')) power = Math.min(100, power + dt * 24);
    if (keys.has('s')) power = Math.max(0, power - dt * 28);
    if (mode === 2) {
      power = 100;
      surge = Math.max(0, surge - dt);
      if (surge === 0) select(1);
    }
    const steering = (keys.has('a') ? 1 : 0) - (keys.has('d') ? 1 : 0);
    rudder = T.MathUtils.damp(rudder, mode === 2 ? 0 : steering, 3, dt);
    h += rudder * 0.19 * (0.23 + speed / 5) * dt;
    const target = mode === 2 ? 8.65 : power * 0.069;
    speed = T.MathUtils.damp(speed, target, mode === 2 ? 1 : 0.55, dt);
    const step = speed * dt;
    x += Math.sin(h) * step;
    z += Math.cos(h) * step;
    dist += step;
    night = T.MathUtils.damp(night, mode === 3 ? 1 : 0, 1.48, dt);
    impact *= Math.exp(-dt * 2.2);
    ice.update(dt, clock, x, z, h, speed, night, mode === 2, (xx, zz, e, thick) => {
      if (clock >= readingHoldUntil || thick > sampledIce) {
        sampledIce = thick;
        readingHoldUntil = clock + (thick > 2 ? 1.1 : 0.2);
      }
      speed = Math.max(0, speed - Math.min(0.49, e * 0.105));
      impact = Math.max(e, impact);
      pitchV += Math.min(0.17, e * (mode === 2 ? 0.043 : 0.019));
      fx.burst(xx, zz, e, h, x, z);
      if (clock - lastCrunch > 0.28) {
        sound.crunch(e);
        lastCrunch = clock;
      }
    });
    pitchV += (-pitch * 5.2 - pitchV * 2.2) * dt;
    pitch += pitchV * dt;
    roll = T.MathUtils.damp(roll, -rudder * 0.043, 2, dt);
    vessel.ship.rotation.order = 'YXZ';
    vessel.ship.rotation.set(
      -pitch - 0.0027 * Math.sin(clock * 1.09),
      h,
      roll + 0.0036 * Math.sin(clock * 0.72),
    );
    vessel.ship.position.y = 0.045 * Math.sin(clock * 1.3) + pitch * 1.8;
    vessel.update(clock, night);
    fx.update(dt, x, z, night, el.clientHeight * renderer.getPixelRatio());
    bergs.position.set(-Math.sin(x / 180) * 13, 0, -Math.sin(z / 180) * 13);
    skyFill.intensity = 1.5 - night * 0.96;
    key.intensity = 2.15 - night * 1.52;
    key.color.setRGB(1 - 0.57 * night, 0.82 - 0.25 * night, 0.62 + 0.36 * night);
    fill.intensity = 1.1 - night * 0.82;
    (scene.fog as T.FogExp2).color.setRGB(
      0.55 - night * 0.5,
      0.64 - night * 0.56,
      0.72 - night * 0.58,
    );
    load = T.MathUtils.damp(
      load,
      0.11 + power * 0.0016 + impact * 0.152 + 0.023 * Math.sin(clock * 2.1),
      2.8,
      dt,
    );
    cameraPose(false, dt);
    env.update(clock, night, x, z, camera, h);
    renderer.render(scene, camera);
    iceReading = T.MathUtils.damp(iceReading, sampledIce, 2.1, dt);
    reactorOutput = T.MathUtils.damp(
      reactorOutput,
      Math.min(100, power * (0.94 + 0.16 * load) + impact * 1.6),
      2,
      dt,
    );
    fpsFrames++;
    fpsTime += elapsed;
    if (fpsTime >= 0.8) {
      fps = Math.round(fpsFrames / fpsTime);
      fpsFrames = 0;
      fpsTime = 0;
    }
    if (now - lastReport > 140) {
      lastReport = now;
      onData({
        speed: speed * 1.94384,
        power,
        output: reactorOutput,
        latitude: 78.223333 + (z * 0.7431 + x * 0.6691) / 111320,
        longitude: 15.646667 + (z * 0.6691 - x * 0.7431) / 22720,
        thickness: iceReading,
        load: Math.min(98, load * 100),
        heading: (((42 - T.MathUtils.radToDeg(h)) % 360) + 360) % 360,
        fps,
        distance: dist,
        rudder,
        surge,
      });
    }
    handle = requestAnimationFrame(frame);
  }
  handle = requestAnimationFrame(frame);
  return {
    select,
    audio: () => sound.toggle(),
    control: (k: string, b: boolean) => {
      if (b && mode !== 2) {
        if (k === 'a' || k === 'd') h += (k === 'a' ? 1 : -1) * 0.014 * Math.min(1, speed);
        if (k === 'w') power = Math.min(100, power + 2);
        if (k === 's') power = Math.max(0, power - 2);
      }
      setKey(k, b);
    },
    dispose() {
      cancelAnimationFrame(handle);
      observer.disconnect();
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', blur);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      sound.close();
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points) {
          o.geometry.dispose();
          const ma = Array.isArray(o.material) ? o.material : [o.material];
          ma.forEach((m: T.Material) => {
            if ('map' in m && (m as T.MeshBasicMaterial).map)
              (m as T.MeshBasicMaterial).map!.dispose();
            m.dispose();
          });
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
