import * as T from 'three';
import { uniforms, v3 } from './shared';
import { buildWhale } from './whale';
import { jellyColony, sardines } from './fauna';
import { reef, submersible } from './reef';
import { tank, pedestal, bubbles, sonarMesh } from './habitat';

export type Mode = 1 | 2 | 3 | 4;
export type Light = 'sunlit' | 'twilight' | 'abyss';
export interface SceneReadout {
  depth: number;
  whaleX: number;
  whaleY: number;
  points: { x: number; y: number }[];
  split: number;
}
export function createScene(
  host: HTMLDivElement,
  onPulse: (seconds: number) => void,
  onReadout: (data: SceneReadout) => void,
) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
    premultipliedAlpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.setClearColor(0x04070d, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-label', '可环绕观测的三维深海生态立方体');
  host.appendChild(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(33, 1, 0.09, 160);
  const strata = Array.from({ length: 4 }, () => new T.Group());
  scene.add(...strata);
  const floor = reef(),
    sub = submersible(),
    whale = buildWhale(),
    jellies = jellyColony(),
    fish = sardines();
  const tankUpdate = tank(strata),
    base = pedestal();
  strata[0].add(floor.group, sub.group, base);
  strata[1].add(jellies.group);
  strata[2].add(whale, fish.mesh);
  const vent = bubbles(74, true);
  vent.position.copy(floor.vent);
  strata[0].add(vent);
  const swimEnvelope = new T.Box3().setFromObject(whale).expandByVector(v3(0.015, 0.79, 0.18));
  const patrolBounds = new T.Box3();
  const wake = bubbles(81, false);
  whale.add(wake);
  const sonar = sonarMesh();
  scene.add(sonar);
  const hemi = new T.HemisphereLight(0xcaf7f3, 0x57788a, 1.8),
    sun = new T.DirectionalLight(0xeeffed, 2.5);
  sun.position.set(-5, 13, 7);
  scene.add(hemi, sun);
  // A soft contact shadow has no visible floor or horizon.
  const shadowMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {},
    vertexShader:
      'varying vec2 U;void main(){U=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 U;void main(){float a=exp(-dot(U-.5,U-.5)*17.)*(1.-smoothstep(.36,.5,length(U-.5)));gl_FragColor=vec4(.001,.004,.006,a*.92);}',
  });
  const shadow = new T.Mesh(new T.PlaneGeometry(20, 18).rotateX(-Math.PI / 2), shadowMat);
  shadow.position.y = -5.76;
  scene.add(shadow);
  let mode: Mode = 1,
    lighting: Light = 'sunlit',
    width = 1,
    height = 1,
    split = 0,
    sonarAt = -100,
    t = 0,
    last = 0,
    frame = 0,
    lastRead = -1,
    auto = true,
    drag = false,
    moved = false;
  let az = 0.53,
    el = 0.31,
    zoom = 1,
    azGoal = az,
    elGoal = el,
    zoomGoal = 1,
    first = true,
    frameOffsetX = 0,
    frameOffsetY = 0;
  const target = v3(),
    goal = v3(),
    desired = v3(),
    center = v3(),
    view = v3(),
    projected = v3(),
    whaleWorld = v3(),
    longitude = v3(),
    diveMin = v3(-4.76, -3.33, -4.76),
    diveMax = v3(4.76, 3.7, 4.76);
  function resize() {
    width = Math.max(1, host.clientWidth);
    height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  function preset(m: Mode) {
    mode = m;
    zoomGoal = 1;
    auto = true;
    azGoal = m === 3 ? 0.65 : m === 4 ? 0.49 : 0.53;
    elGoal = m === 4 ? 0.22 : m === 3 ? 0.2 : 0.31;
  }
  function pulse(p?: T.Vector3) {
    sonarAt = t;
    uniforms.uOrigin.value.copy(p ?? whale.getWorldPosition(whaleWorld));
    const origin = uniforms.uOrigin.value;
    const dy = Math.max(
      4.22 + strata[3].position.y - origin.y,
      origin.y + 4.16 - strata[0].position.y,
    );
    uniforms.uReach.value = Math.hypot(5 + Math.abs(origin.x), dy, 5 + Math.abs(origin.z)) + 1;
    sonar.position.copy(origin);
    onPulse(uniforms.uReach.value / 4.05);
    sonar.visible = true;
  }
  const canvas = renderer.domElement;
  let x0 = 0,
    y0 = 0,
    xOld = 0,
    yOld = 0,
    downId = -1,
    pinchD = 0;
  const pointers = new Map<number, { x: number; y: number }>();
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    if (pointers.size === 2) {
      const a = [...pointers.values()];
      pinchD = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      moved = true;
      return;
    }
    drag = true;
    moved = false;
    xOld = x0 = e.clientX;
    yOld = y0 = e.clientY;
    downId = e.pointerId;
  }
  function move(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const a = [...pointers.values()],
        d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      if (d > 5) zoomGoal = T.MathUtils.clamp((zoomGoal * pinchD) / d, 0.43, 1.85);
      pinchD = d;
      return;
    }
    if (!drag || e.pointerId !== downId) return;
    if (Math.hypot(e.clientX - x0, e.clientY - y0) > 3) moved = true;
    if (moved) {
      auto = false;
      azGoal -= (e.clientX - xOld) * 0.006;
      elGoal = T.MathUtils.clamp(elGoal + (e.clientY - yOld) * 0.0045, -1.05, 1.37);
      canvas.classList.add('dragging');
    }
    xOld = e.clientX;
    yOld = e.clientY;
  }
  function up(e: PointerEvent) {
    pointers.delete(e.pointerId);
    if (e.pointerId !== downId) return;
    drag = false;
    canvas.classList.remove('dragging');
    if (!moved && e.type === 'pointerup') {
      const rect = canvas.getBoundingClientRect(),
        mouse = new T.Vector2(
          ((e.clientX - rect.left) / width) * 2 - 1,
          1 - ((e.clientY - rect.top) / height) * 2,
        ),
        ray = new T.Raycaster();
      ray.setFromCamera(mouse, camera);
      let nearest: T.Vector3 | undefined;
      for (let j = 0; j < 4; j++) {
        const lo = [-4.16, -2.72, -0.4, 2.66][j] + strata[j].position.y,
          hi = [-2.72, -0.4, 2.66, 4.22][j] + strata[j].position.y;
        let hit = ray.ray.intersectBox(new T.Box3(v3(-5, lo, -5), v3(5, hi, 5)), v3());
        if (
          hit &&
          (!nearest || hit.distanceTo(camera.position) < nearest.distanceTo(camera.position))
        )
          nearest = hit;
      }
      if (nearest) {
        pulse(nearest);
      }
    }
  }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    zoomGoal = T.MathUtils.clamp(zoomGoal * Math.exp(e.deltaY * 0.001), 0.43, 1.85);
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  const labels = [
    v3(-3.8, 3.97, 2.3),
    v3(3.4, 3.19, -1.5),
    v3(-2.6, 0.92, 1),
    v3(2.7, 1.76, -1),
    v3(-3.2, -1.3, 2.2),
    v3(3.1, -1.8, 1.5),
    v3(-2.9, -3.34, 1.6),
    v3(2.7, -2.39, -1.6),
  ];
  function render(now: number) {
    const dt = Math.min(0.07, Math.max(0.001, (now - last) / 1000 || 0.016));
    last = now;
    t += dt;
    uniforms.uTime.value = t;
    const response = 1 - Math.exp(-dt * 2.65);
    split = T.MathUtils.lerp(split, mode === 4 ? 1 : 0, response);
    uniforms.uNight.value = T.MathUtils.lerp(
      uniforms.uNight.value,
      lighting === 'abyss' ? 1 : 0,
      response,
    );
    uniforms.uDusk.value = T.MathUtils.lerp(
      uniforms.uDusk.value,
      lighting === 'twilight' ? 1 : 0,
      response,
    );
    const night = uniforms.uNight.value;
    const gap = 1.65 * split;
    for (let i = 0; i < 4; i++) strata[i].position.y = (i - 1.5) * gap;
    shadow.position.y = -5.76 - 1.5 * gap;
    tankUpdate(split);
    let phase = -0.96 + t * 0.074;
    whale.position.set(
      -1.72 * Math.sin(phase),
      0.64 + 0.28 * Math.sin(phase * 2) + 0.32 * split,
      1.13 * Math.cos(phase),
    );
    whale.rotation.order = 'YXZ';
    whale.rotation.y = Math.atan2(-1.13 * Math.sin(phase), 1.72 * Math.cos(phase));
    whale.rotation.z = -0.075 * Math.cos(phase * 2);
    whale.rotation.x = 0.049 * Math.sin(phase * 1.3);
    whale.scale.setScalar(0.98);
    // Keep the fluke tips and their shader displacement inside the four panes through every turn.
    whale.updateMatrix();
    patrolBounds.copy(swimEnvelope).applyMatrix4(whale.matrix);
    for (const axis of ['x', 'z'] as const) {
      whale.position[axis] +=
        Math.max(0, -4.94 - patrolBounds.min[axis]) - Math.max(0, patrolBounds.max[axis] - 4.94);
    }
    jellies.update(t);
    sub.update(t);
    const distance = (t - sonarAt) * 4.05;
    const rad = distance < uniforms.uReach.value ? distance : -100;
    uniforms.uRadius.value = rad;
    sonar.visible = rad >= 0;
    sonar.scale.setScalar(Math.max(0.002, rad));
    longitude.set(1, 0, 0).applyQuaternion(whale.quaternion);
    uniforms.uWhale.value.copy(whale.position);
    uniforms.uWhale.value.y += strata[2].position.y;
    uniforms.uSpine.value.copy(longitude);
    fish.update(
      t,
      dt,
      whale.position,
      longitude,
      rad,
      uniforms.uOrigin.value,
      strata[2].position.y,
    );
    hemi.intensity = 1.8 - night * 1.52;
    sun.intensity = 2.5 - night * 2.25;
    az = T.MathUtils.lerp(az, azGoal, 1 - Math.exp(-dt * 8));
    el = T.MathUtils.lerp(el, elGoal, 1 - Math.exp(-dt * 8));
    zoom = T.MathUtils.lerp(zoom, zoomGoal, 1 - Math.exp(-dt * 8));
    let small = width < 760,
      short = height < 620 && !small;
    const sceneW = small ? 0.94 : width < 1100 ? 0.54 : 0.515;
    const headroom = small ? (height < 750 ? 0.49 : 0.55) : short ? 0.66 : 0.725;
    let extent = (13.32 + split * 4.4) / (2 * Math.tan((33 * Math.PI) / 360) * headroom);
    extent = Math.max(
      extent,
      (14.15 + split * 0.15) / (2 * Math.tan((33 * Math.PI) / 360) * camera.aspect * sceneW),
    );
    let radius = extent * zoom;
    if (mode === 2 && auto) {
      whale.updateWorldMatrix(true, false);
      desired.copy(v3(-1.37, 1.27, 3.82).multiplyScalar(zoom));
      whale.localToWorld(desired);
      desired.clamp(diveMin, diveMax);
      goal.set(-0.42, -0.12, 0);
      whale.localToWorld(goal);
    } else {
      if (mode === 2) {
        center.copy(whale.position);
        radius = 4.8 * zoom;
      } else center.set(0, -0.42 - 0.14 * split, 0);
      goal.copy(center);
      desired
        .set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
        .multiplyScalar(radius)
        .add(center);
    }
    const blend = first ? 1 : 1 - Math.exp(-dt * (mode === 2 ? 2.4 : 4.25));
    camera.position.lerp(desired, blend);
    target.lerp(goal, blend);
    camera.lookAt(target);
    const screenX = mode === 2 ? 0.47 : small ? 0.5 : 0.507,
      screenY = mode === 2 ? 0.46 : small ? 0.49 : 0.505;
    camera.fov = T.MathUtils.lerp(camera.fov, mode === 2 ? 77 : 33, blend);
    camera.clearViewOffset();
    camera.updateMatrixWorld();
    let bx = width * 0.5,
      by = height * 0.5;
    if (mode !== 2 && camera.position.distanceTo(center) > 12) {
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      for (const upper of [false, true]) {
        const s = upper ? 5 : 5.42,
          y = upper ? 4.22 + 1.5 * gap : -5.39 - 1.5 * gap;
        for (const sx of [-s, s])
          for (const sz of [-s, s]) {
            view.set(sx, y, sz).project(camera);
            let x = (0.5 + 0.5 * view.x) * width,
              py = (0.5 - 0.5 * view.y) * height;
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, py);
            maxY = Math.max(maxY, py);
          }
      }
      bx = (minX + maxX) * 0.5;
      by = (minY + maxY) * 0.5;
    }
    frameOffsetX = T.MathUtils.lerp(
      frameOffsetX,
      T.MathUtils.clamp(bx - screenX * width, -width * 0.3, width * 0.3),
      blend,
    );
    frameOffsetY = T.MathUtils.lerp(
      frameOffsetY,
      T.MathUtils.clamp(by - screenY * height, -height * 0.26, height * 0.26),
      blend,
    );
    camera.setViewOffset(width, height, frameOffsetX, frameOffsetY, width, height);
    first = false;
    scene.updateMatrixWorld();
    renderer.render(scene, camera);
    if (t - lastRead > 0.091) {
      lastRead = t;
      projected.set(-1.9, 0.23, 0.8);
      whale.localToWorld(projected);
      projected.project(camera);
      const points =
        mode === 4
          ? labels.map((p, i) => {
              view.copy(p);
              view.y += strata[3 - Math.floor(i / 2)].position.y;
              view.project(camera);
              return { x: (view.x * 0.5 + 0.5) * width, y: (0.5 - view.y * 0.5) * height };
            })
          : [];
      onReadout({
        whaleX: (projected.x * 0.5 + 0.5) * width,
        whaleY: (0.5 - projected.y * 0.5) * height,
        depth: mode === 3 ? 2000 : mode === 2 ? 120 : 0,
        points,
        split,
      });
    }
    frame = requestAnimationFrame(render);
  }
  render(performance.now());
  return {
    preset,
    light: (value: Light) => {
      lighting = value;
    },
    pulse: () => pulse(),
    dispose: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('wheel', wheel);
      scene.traverse((o) => {
        const m = o as T.Mesh;
        if (m.geometry) m.geometry.dispose();
        const materials = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of materials) {
          if (!mat) continue;
          const map = (mat as T.MeshBasicMaterial).map;
          map?.dispose();
          mat.dispose();
        }
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
