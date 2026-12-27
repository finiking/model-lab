import * as T from 'three';
import { makePaint, rgb } from './shaders';
import { palettes } from './palettes';
import { buildWorld, ground, land, placeName, slideAroundProps, trail, v } from './world';
import { atmosphere, explorer } from './explorer';

export interface Studio {
  palette: number;
  brush: number;
  split: boolean;
  curtain: number;
}
export interface Runtime {
  settings: (s: Studio) => void;
  motion: (x: number, z: number) => void;
  jump: () => void;
  dispose: () => void;
}
export function mountWorld(
  host: HTMLDivElement,
  onReady: (n: number) => void,
  onNav: (name: string, angle: number) => void,
): Runtime {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.setClearColor('#17282c');
  renderer.domElement.setAttribute('aria-label', 'Walkable painted landscape of the Western Cape');
  renderer.domElement.tabIndex = 0;
  host.appendChild(renderer.domElement);
  const paint = makePaint(),
    { scene, mill, beacon } = buildWorld(paint),
    person = explorer(paint),
    air = atmosphere(scene, paint, beacon);
  scene.add(person.root);
  // Count submitted cards exactly at each of the integer slider stops.
  const counts = [new Uint32Array(101), new Uint32Array(101)];
  scene.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    const attributes = object.geometry.getAttribute('iData');
    if (!attributes) return;
    for (let i = 0; i < attributes.count; i++) {
      const stop = Math.max(0, Math.ceil((attributes.getY(i) - .5) * 200));
      counts[attributes.getZ(i) === 6 ? 1 : 0][stop]++;
    }
  });
  for (const bins of counts) for (let i = 1; i < bins.length; i++) bins[i] += bins[i - 1];
  const countAt = (s: Studio) => {
    const i = Math.round(s.brush * 100);
    return counts[0][i] + (s.palette === 3 ? counts[1][i] : 0);
  };
  const camera = new T.PerspectiveCamera(48, 1, .12, 430),
    settings: Studio = { palette: 1, brush: .64, split: false, curtain: .5 };
  const canvas = renderer.domElement;
  const player = v(trail(5), land(trail(5), 5), 5),
    velocity = v(),
    safe = player.clone(),
    keys = new Set<string>();
  let vertical = 0,
    onLand = true,
    yaw = host.clientWidth / Math.max(1, host.clientHeight) < 1 ? .036 : .28,
    pitch = .152,
    dist = 9.7,
    targetYaw = yaw,
    targetPitch = pitch,
    targetDist = dist,
    face = 0,
    stickX = 0,
    stickZ = 0;
  const target = v(), camPos = v(), aim = v();
  let initialized = false;
  function jump() {
    if (onLand) {
      vertical = 6.05;
      onLand = false;
    }
  }
  const movement = [
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Space',
    'ShiftLeft',
    'ShiftRight',
  ];
  const down = (e: KeyboardEvent) => {
    if (
      !movement.includes(e.code) || e.ctrlKey || e.metaKey || e.altKey ||
      document.querySelector('dialog[open]')
    ) {
      return;
    }
    if (
      e.target instanceof HTMLInputElement &&
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)
    ) {
      return;
    }
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
    e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) jump();
  };
  const up = (e: KeyboardEvent) => keys.delete(e.code);
  const reset = () => {
    keys.clear();
    stickX = stickZ = 0;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', reset);
  let pointer = -1, lastX = 0, lastY = 0;
  const start = (e: PointerEvent) => {
    if (pointer !== -1) return;
    pointer = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(pointer);
    canvas.focus({ preventScroll: true });
    canvas.classList.add('dragging');
  };
  const move = (e: PointerEvent) => {
    if (pointer !== e.pointerId) return;
    targetYaw -= (e.clientX - lastX) * .005;
    targetPitch = T.MathUtils.clamp(targetPitch + (e.clientY - lastY) * .004, -.07, 1.05);
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const end = (e: PointerEvent) => {
    if (pointer === e.pointerId) {
      pointer = -1;
      canvas.classList.remove('dragging');
    }
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    targetDist = T.MathUtils.clamp(targetDist * Math.exp(e.deltaY * .001), 4.2, 18);
  };
  canvas.addEventListener('pointerdown', start);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', wheel, { passive: false });
  let width = 0, height = 0;
  const resize = () => {
    width = Math.max(host.clientWidth, 1);
    height = Math.max(host.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const ob = new ResizeObserver(resize);
  ob.observe(host);
  resize();
  function setRaw(raw: boolean) {
    paint.u.uRaw.value = +raw;
    for (const mat of paint.mats) mat.wireframe = raw;
    air.beam.visible = !raw;
    person.glow.visible = !raw;
  }
  let last = performance.now(), time = 0, raf = 0, navTick = 0, ready = false;
  function frame(now: number) {
    const dt = Math.min(Math.max(0, (now - last) * .001), .055);
    last = now;
    time += dt;
    paint.u.uTime.value = time;
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);
    yaw += (targetYaw - yaw) * ease(14);
    pitch += (targetPitch - pitch) * ease(14);
    dist += (targetDist - dist) * ease(12);
    const forward = +(keys.has('KeyW') || keys.has('ArrowUp')) -
        +(keys.has('KeyS') || keys.has('ArrowDown')) - stickZ,
      right = +(keys.has('KeyD') || keys.has('ArrowRight')) -
        +(keys.has('KeyA') || keys.has('ArrowLeft')) + stickX;
    const input = v(
      right * Math.cos(yaw) - forward * Math.sin(yaw),
      0,
      -right * Math.sin(yaw) - forward * Math.cos(yaw),
    );
    if (input.lengthSq() > 1) input.normalize();
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 6.7 : 3.05;
    input.multiplyScalar(speed);
    velocity.lerp(input, ease(onLand ? 12 : 3.7));
    const next = player.clone().addScaledVector(velocity, dt);
    slideAroundProps(next);
    const h = ground(next.x, next.z);
    if (h < player.y + .59) {
      player.x = next.x;
      player.z = next.z;
    } else velocity.multiplyScalar(.25);
    const floor = ground(player.x, player.z);
    if (onLand && floor < player.y - .48) onLand = false;
    if (!onLand) {
      vertical -= 14.2 * dt;
      player.y += vertical * dt;
      if (vertical <= 0 && player.y <= floor) {
        player.y = floor;
        vertical = 0;
        onLand = true;
      }
    } else {
      player.y = floor;
      if (floor > 1.9 && Math.abs(player.x - trail(player.z)) < 1.6) safe.copy(player);
    }
    if (player.y < -3.15) {
      player.copy(safe);
      velocity.set(0, 0, 0);
      vertical = 0;
      onLand = true;
      initialized = false;
    }
    if (velocity.length() > .1) {
      const dest = Math.atan2(-velocity.x, -velocity.z);
      face += Math.atan2(Math.sin(dest - face), Math.cos(dest - face)) * ease(13);
    }
    person.root.position.copy(player);
    person.root.rotation.y = face;
    person.update(time, dt, velocity.length(), !onLand);
    paint.u.uPlayer.value.copy(player);
    mill.rotation.z = .59 + time * .115;
    air.update(time, player);
    const follow = player.clone().add(v(0, 2.28, 0));
    if (initialized) target.lerp(follow, ease(10));
    else target.copy(follow);
    camPos.set(
      Math.sin(yaw) * Math.cos(pitch) * dist,
      Math.sin(pitch) * dist,
      Math.cos(yaw) * Math.cos(pitch) * dist,
    ).add(target);
    const ch = ground(camPos.x, camPos.z);
    camPos.y = Math.max(ch + .5, camPos.y);
    camera.position.copy(camPos);
    aim.copy(target);
    camera.lookAt(aim);
    initialized = true;
    if ((navTick += dt) > .15 || !ready) {
      navTick = 0;
      onNav(placeName(player.x, player.z), yaw * 180 / Math.PI);
    }
    if (settings.split) {
      const cut = Math.round(width * settings.curtain);
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, cut, height);
      setRaw(true);
      renderer.render(scene, camera);
      setRaw(false);
      renderer.setScissor(cut, 0, width - cut, height);
      renderer.render(scene, camera);
      renderer.setScissorTest(false);
    } else renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      onReady(countAt(settings));
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return {
    settings(s) {
      Object.assign(settings, s);
      if (ready) onReady(countAt(s));
      paint.u.uBrush.value = s.brush;
      paint.u.uPalette.value = s.palette;
      palettes[s.palette].colors.forEach((c, i) => paint.u.uPig.value[i].copy(rgb(c)));
    },
    motion(x, z) {
      stickX = x;
      stickZ = z;
    },
    jump,
    dispose() {
      cancelAnimationFrame(raf);
      ob.disconnect();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', reset);
      canvas.removeEventListener('pointerdown', start);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', end);
      canvas.removeEventListener('pointercancel', end);
      canvas.removeEventListener('wheel', wheel);
      const mats = new Set<T.Material>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m);
        }
      });
      mats.forEach((m) => m.dispose());
      paint.shadows.tex.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
