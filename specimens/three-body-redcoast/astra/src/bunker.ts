import {
  T,
  M,
  box,
  cyl,
  ball,
  rod,
  ring,
  mat,
  lit,
  group,
  mesh,
  plaque,
  compact,
  canvasTexture,
  glow,
  beacon,
  rand,
} from './model';
function monitorTexture(color: string) {
  let time = 0;
  let ctx: CanvasRenderingContext2D;
  function paint(c: CanvasRenderingContext2D) {
    c.fillStyle = '#0d1a1b';
    c.fillRect(0, 0, 256, 144);
    c.strokeStyle = color;
    c.lineWidth = 1;
    c.globalAlpha = 0.28;
    c.beginPath();
    for (let x = 12; x < 248; x += 18) {
      c.moveTo(x, 9);
      c.lineTo(x, 128);
    }
    for (let y = 12; y < 130; y += 14) {
      c.moveTo(9, y);
      c.lineTo(247, y);
    }
    c.stroke();
    c.globalAlpha = 1;
    c.lineWidth = 2.6;
    c.beginPath();
    for (let x = 8; x < 248; x++) {
      const y =
        66 +
        28 *
          Math.sin(x * 0.068 + time * 2.6) *
          (1 + 0.34 * Math.sin(x * 0.02 + time)) +
        4 * Math.sin(x * 0.25 + time);
      if (x === 8) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    c.fillStyle = color;
    c.font = '10px monospace';
    c.fillText('RCB  /  12.000 GHZ', 12, 139);
    c.fillText('25 MW', 207, 139);
  }
  const t = canvasTexture(256, 144, (c) => {
    ctx = c;
    paint(c);
  });
  const m = new T.MeshStandardMaterial({
    map: t,
    emissiveMap: t,
    emissive: 0xffffff,
    emissiveIntensity: 0.93,
    roughness: 0.37,
  });
  return {
    m,
    update(tick: number) {
      time = tick;
      paint(ctx);
      t.needsUpdate = true;
    },
  };
}
const scopes = [monitorTexture('#98efae'), monitorTexture('#ffca77')];
const panel = mat(0x53564d, 0.35, 0.7),
  wall = mat(0x97836b, 0.13, 0.87),
  trim = mat(0x453d34, 0.5, 0.59);
function graph(g: T.Group) {
  const tex = canvasTexture(960, 432, (c) => {
    c.fillStyle = '#1d3434';
    c.fillRect(0, 0, 960, 432);
    c.strokeStyle = '#5c767074';
    c.lineWidth = 1;
    for (let k = 0; k < 960; k += 24) {
      c.beginPath();
      c.moveTo(k, 0);
      c.lineTo(k, 432);
      c.stroke();
    }
    for (let k = 0; k < 432; k += 24) {
      c.beginPath();
      c.moveTo(0, k);
      c.lineTo(960, k);
      c.stroke();
    }
    c.font = '26px "PingFang SC",sans-serif';
    c.fillStyle = '#c3c9ac';
    c.fillText('太阳增益发射轨道图', 24, 41);
    c.font = '14px Menlo';
    c.fillText('HELIOCENTRIC TRAJECTORY  /  RC-01', 24, 66);
    c.translate(453, 263);
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = i === 3 ? '#d3b66b' : '#92b2a6';
      c.beginPath();
      c.ellipse(0, 0, 70 + i * 48, 24 + i * 18, -0.3, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = '#fcc56f';
    c.beginPath();
    c.arc(0, 0, 11, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#f2a669';
    c.lineWidth = 2.8;
    c.beginPath();
    c.moveTo(-300, 80);
    c.quadraticCurveTo(50, -80, 370, -150);
    c.stroke();
    for (let i = 0; i < 54; i++) {
      c.fillStyle = '#d8e0b9';
      c.fillRect(rand() * 860 - 413, rand() * 300 - 178, 2.5, 2.5);
    }
  });
  const m = new T.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.34,
  });
  box(g, [-8.63, 3.31, 9.98], [9.63, 2.13, 0.23], trim);
  mesh(g, new T.PlaneGeometry(9.38, 1.95), m, [-8.63, 3.31, 10.13]);
}
function consoleDesk(g: T.Group, x: number, z: number, a: number, idx: number) {
  const d = group(g);
  d.position.set(x, 0.18, z);
  d.rotation.y = a;
  box(d, [0, 0.62, 0], [2.75, 1.23, 1.04], panel);
  box(d, [0, 0.13, 0.1], [2.52, 0.2, 1.26], M.black);
  box(d, [0, 1.22, 0.32], [2.86, 0.18, 1.6], M.edge);
  box(d, [0, 1.81, -0.21], [2.7, 1.13, 0.86], panel);
  for (let j = 0; j < 2; j++) {
    box(d, [-0.58 + j * 1.2, 1.86, 0.24], [1.06, 0.76, 0.16], M.iron);
    mesh(d, new T.PlaneGeometry(0.88, 0.57), scopes[(idx + j) % 2].m, [
      -0.58 + j * 1.2,
      1.86,
      0.33,
    ]);
  }
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 2; j++)
      box(
        d,
        [-1.19 + 0.236 * i, 1.345, 0.71 + j * 0.2],
        [0.119, 0.066, 0.112],
        i % 5 === 0 ? M.redlight : i % 4 === 0 ? M.amber : M.cream,
      );
  for (let i = 0; i < 5; i++)
    box(d, [-1.05 + i * 0.49, 0.74, 0.532], [0.34, 0.035, 0.027], M.black);
  cyl(d, [0, 0.51, 1.69], 0.092, 0.68, M.iron);
  cyl(d, [0, 0.14, 1.69], 0.46, 0.12, M.dark);
  box(d, [0, 0.89, 1.69], [0.88, 0.17, 0.79], M.olive);
  box(d, [0, 1.33, 2.04], [0.88, 0.65, 0.15], M.olive);
  rod(d, [0, 0.82, 1.94], [0, 1.39, 2.05], 0.075, M.iron);
}
function tape(g: T.Group, x: number, z: number) {
  box(g, [x, 1.98, z], [1.74, 3.62, 1.13], M.olive);
  box(g, [x, 2.13, z + 0.59], [1.54, 3, 0.1], M.cream);
  for (const side of [-1, 1]) {
    let xx = x + side * 0.37;
    const roll = cyl(g, [xx, 2.78, z + 0.72], 0.355, 0.16, M.steel, 30);
    roll.rotation.x = Math.PI / 2;
    for (let k = 0; k < 3; k++) {
      let a = k * 2.094 + 0.6;
      ball(
        g,
        [xx + 0.18 * Math.sin(a), 2.78 + 0.18 * Math.cos(a), z + 0.811],
        [0.095, 0.095, 0.027],
        M.black,
      );
    }
    ball(g, [xx, 2.78, z + 0.82], [0.063, 0.063, 0.02], M.brass);
  }
  box(g, [x, 1.88, z + 0.67], [1.22, 0.45, 0.12], M.dark);
  for (let k = 0; k < 5; k++)
    box(
      g,
      [x - 0.53 + k * 0.26, 1.93, z + 0.75],
      [0.12, 0.09, 0.04],
      k % 2 ? M.amber : M.mint,
    );
  for (let k = 0; k < 9; k++)
    box(g, [x, 0.65 + k * 0.09, z + 0.66], [1.16, 0.032, 0.041], M.iron);
}
function pipes(g: T.Group, x: number, z: number, h: number) {
  cyl(g, [x, h * 0.5, z], 0.24, h, M.copper);
  for (let k = 0.4; k < h; k += 1.4) cyl(g, [x, k, z], 0.34, 0.14, M.brass);
}
export function makeBunker() {
  const g = group(),
    shafts = group();
  box(g, [0, 0.16, 9.3], [38.1, 0.32, 10.4], mat(0x97816b, 0.17, 0.68));
  for (let x = -18; x < 19; x += 1.4)
    box(g, [x, 0.328, 10.3], [0.026, 0.011, 8.25], trim);
  for (let z = 6; z < 14; z += 1.4)
    box(g, [0, 0.334, z], [37.9, 0.015, 0.02], trim);
  box(g, [0, 2.83, 5.62], [38.1, 5.37, 0.46], wall);
  for (const x of [-18.9, 4.3, 18.9]) {
    box(g, [x, 2.8, 9.61], [0.29, 5.34, 8.34], wall);
    box(g, [x, 2.83, 13.88], [0.42, 5.38, 0.52], M.dark);
    for (let j = 0; j < 7; j++)
      box(
        g,
        [x, 1 + j * 0.6, 14.16],
        [0.43, 0.22, 0.05],
        j % 2 ? M.brass : M.dark,
      );
  }
  box(g, [0, 5.4, 8.95], [38.2, 0.29, 6.93], trim);
  for (let x = -18; x < 19; x += 3.9) {
    box(g, [x, 5.12, 9.18], [0.17, 0.3, 6.93], M.iron);
  }
  box(g, [0, 5.32, 14.09], [38.4, 0.48, 0.46], M.iron);
  box(g, [0, 0.35, 14.1], [38.3, 0.16, 0.43], M.brass);
  for (const x of [-17, -12, -6, 0, 6, 11, 16]) {
    rod(g, [x, 4.91, 12.82], [x, 5.28, 12.82], 0.04, M.black);
    const lamp = cyl(g, [x, 4.86, 12.82], 0.48, 0.16, M.olive, 18, 0.28);
    lamp.receiveShadow = false;
    ball(g, [x, 4.7, 12.82], [0.32, 0.17, 0.31], M.bulb);
    for (let i = 0; i < 5; i++) {
      let a = i * 1.257;
      rod(
        g,
        [x + 0.35 * Math.sin(a), 4.8, 12.82 + 0.35 * Math.cos(a)],
        [x + 0.21 * Math.sin(a), 4.51, 12.82 + 0.21 * Math.cos(a)],
        0.027,
        M.iron,
      );
    }
    ring(g, [x, 4.53, 12.82], 0.23, 0.025, M.iron, 22);
    glow(g, [x, 4.69, 12.8], 1.95, 0xffad5d, 0.5);
  }
  graph(g);
  for (let i = 0; i < 5; i++)
    consoleDesk(
      g,
      -12.2 + i * 3.15,
      10.54 + Math.abs(i - 2) * 0.21,
      (2 - i) * 0.052,
      i,
    );
  for (let i = 0; i < 3; i++) tape(g, -17.3 + i * 1.7, 8.86);
  const rackX = 2.47;
  box(g, [rackX, 2.13, 7.58], [2.48, 3.9, 1.05], panel);
  for (let j = 0; j < 6; j++) {
    box(g, [rackX, 0.67 + j * 0.57, 8.15], [2.15, 0.47, 0.12], M.iron);
    for (let i = 0; i < 7; i++) {
      const d = cyl(
        g,
        [rackX - 0.87 + i * 0.29, 0.68 + j * 0.57, 8.25],
        0.073,
        0.065,
        i % 3 ? M.cream : M.redlight,
        12,
      );
      d.rotation.x = Math.PI / 2;
    }
  }
  const warning = plaque(
    g,
    [-4.8, 5.94, 14.35],
    13.2,
    0.83,
    '不要回答！不要回答！不要回答！',
    '',
    '#751a12',
    '#ffba7e',
  );
  (warning.material as T.MeshStandardMaterial).emissiveIntensity = 1;
  plaque(
    g,
    [-14.1, 5.56, 14.41],
    6.1,
    0.66,
    '红岸发射控制台',
    'RED COAST  /  CONTROL',
    '#444742',
    '#edddbb',
  );
  plaque(
    g,
    [11.5, 5.56, 14.41],
    7.5,
    0.66,
    '25 MW 速调管发射机房',
    'KLYSTRON TRANSMITTER VAULT',
    '#444742',
    '#edddbb',
  );
  const energy = lit(0xff994a, 0.54),
    violet = lit(0xca9bad, 0.36);
  for (let i = 0; i < 3; i++) {
    const x = 7.36 + i * 4.49,
      z = 10.42;
    box(g, [x, 0.44, z], [3.28, 0.38, 3.42], M.dark);
    cyl(g, [x, 0.85, z], 1.16, 0.61, M.copper, 40);
    for (let l = 0; l < 4; l++) {
      cyl(g, [x, 1.21 + l * 0.66, z], 1.03, 0.2, M.copper, 48);
      cyl(g, [x, 1.57 + l * 0.66, z], 0.72, 0.52, M.cream, 40);
      for (let k = 0; k < 4; k++)
        cyl(
          g,
          [x, 1.35 + l * 0.66 + k * 0.115, z],
          0.84,
          0.055,
          k === 2 ? energy : M.cream,
          48,
        );
      cyl(g, [x, 1.96 + l * 0.66, z], 0.89, 0.085, M.brass, 40);
    }
    cyl(g, [x, 4.08, z], 0.81, 0.48, M.copper, 40, 0.48);
    cyl(g, [x, 4.47, z], 0.42, 0.38, M.cream);
    ring(g, [x, 4.4, z], 0.44, 0.072, violet, 32);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      rod(
        g,
        [x + 1.01 * Math.cos(a), 0.71, z + 1.01 * Math.sin(a)],
        [x + 1.01 * Math.cos(a), 3.42, z + 1.01 * Math.sin(a)],
        0.055,
        M.brass,
      );
    }
    box(g, [x, 4.83, z - 0.24], [0.65, 0.58, 1.1], M.copper);
    box(g, [x, 4.84, 8.73], [0.65, 0.56, 3.1], M.copper);
    pipes(g, x + 1.58, 8, 4.92);
    rod(g, [x, 1.16, z], [x + 1.61, 1.16, z], 0.135, M.steel, 12);
    glow(g, [x, 2.46, z + 1], 1.26, 0xffa25b, 0.28);
  }
  for (let k = 0; k < 3; k++) {
    rod(
      g,
      [5.1, 1.1 + k * 0.51, 6.45],
      [18.1, 1.1 + k * 0.51, 6.45],
      0.14,
      k === 1 ? M.copper : M.steel,
      12,
    );
    rod(
      g,
      [5.3 + k * 0.61, 5.04, 7.1],
      [5.3 + k * 0.61, 5.04, 2.5],
      0.24,
      M.copper,
    );
    pipes(shafts, 5.3 + k * 0.61, 2.5, 9.2);
  }
  for (let k = 0; k < 3; k++) {
    const z = 2.5 + k * 0.47,
      xx = 5.3 + k * 0.61;
    box(shafts, [xx, 9.13, z], [0.47, 0.49, 0.53], M.copper);
    box(shafts, [(xx + 1.17) / 2, 9.13, z], [xx - 1.17, 0.42, 0.43], M.copper);
    for (let j = 1.6; j < xx; j += 0.91)
      box(shafts, [j, 9.13, z], [0.11, 0.52, 0.52], M.brass);
  }
  const glass = new T.MeshPhysicalMaterial({
    color: 0xc0d5e0,
    metalness: 0.17,
    roughness: 0.12,
    transparent: true,
    opacity: 0.025,
    transmission: 0,
    depthWrite: false,
    side: T.DoubleSide,
  });
  glass.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      'diffuseColor.a = 0.009 + 0.09 * pow(max(1.0-abs(dot(normalize(normal),normalize(vViewPosition))),1e-5),3.0);\n#include <opaque_fragment>',
    );
  };
  mesh(g, new T.PlaneGeometry(38.1, 4.73), glass, [0, 2.8, 14.02]).castShadow =
    false;
  for (const x of [-17.4, 2.15, 16.6]) {
    const l = new T.PointLight(0xffad62, 23, 12, 1.34);
    l.position.set(x, 3.8, 11.69);
    g.add(l);
  }
  compact(g);
  compact(shafts);
  return {
    room: g,
    shafts,
    update(time: number, surge: number, alert: boolean) {
      energy.emissiveIntensity =
        0.46 + 0.13 * Math.sin(time * 2) + surge * 2.35;
      violet.emissiveIntensity = 0.3 + surge * 1.4;
      (warning.material as T.MeshStandardMaterial).emissiveIntensity =
        0.68 +
        (0.15 + (alert ? 0.8 : 0) + surge) *
          (0.5 + 0.5 * Math.sin(time * (surge > 0 ? 9 : 2.4)));
    },
    scopeUpdate(time: number) {
      scopes.forEach((s) => s.update(time));
    },
  };
}
