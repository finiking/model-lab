import * as T from 'three';
import { TAU, PHI, smooth, seeded, contraction } from './math.js';
import { milk, iris, coral } from './surface.js';
const p0 = new T.Vector3();
const red = new T.Color('#90262f'),
  peach = new T.Color('#ff895d');
export function interior(field, mats) {
  const fill = (p, t, f) => {
    const a = p.pos.array;
    let n = 0;
    for (let i = 0; i <= p.rows; i++) {
      const s = i / p.rows;
      for (let j = 0; j <= p.cols; j++) {
        const th = (j / p.cols) * TAU;
        f.S(0.0001 + 0.9998 * s, th, t, p0);
        const scallop = Math.sin(56 * th),
          radius = (0.75 + 0.108 * s) * (1 + 0.03 * scallop);
        a[n++] = p0.x * radius;
        a[n++] = p0.y * 0.73 - 0.04 - 0.072 * s + 0.01 * s * scallop;
        a[n++] = p0.z * radius;
      }
    }
  };
  field.chart({
    base: 2,
    rows: 34,
    cols: 224,
    stage: 2,
    material: mats.cavity,
    fill,
    tint: (s, v, c) => {
      const fold = 0.5 + 0.5 * Math.sin(56 * v * TAU);
      return c
        .copy(peach)
        .lerp(coral, 0.24 + 0.42 * s)
        .lerp(red, 0.37 * fold * s + 0.25 * Math.pow(0.5 + 0.5 * Math.cos(8 * v * TAU), 4));
    },
  });
  field.chart({
    base: 4,
    rows: 40,
    cols: 72,
    stage: 2,
    material: mats.stalk,
    fill(p, t, f) {
      const a = p.pos.array;
      let n = 0;
      f.S(2.0001, 0, t, p0);
      for (let i = 0; i <= p.rows; i++) {
        const s = i / p.rows;
        for (let j = 0; j <= p.cols; j++) {
          const th = (j / p.cols) * TAU,
            r =
              (0.065 + 0.215 * Math.sin(Math.PI * s) ** 0.75) *
              (0.84 + 0.16 * Math.cos(8 * th + 0.8 * s)),
            d = f.stage >= 6 ? contraction(t, s) : 0;
          a[n++] = p0.x + r * (1 + 0.06 * d) * Math.cos(th);
          a[n++] = p0.y - 0.98 * s;
          a[n++] = p0.z + r * (1 + 0.06 * d) * Math.sin(th);
        }
      }
    },
    tint: (s, v, c) => c.copy(peach).lerp(red, 0.37 + 0.44 * (0.5 + 0.5 * Math.cos(8 * v * TAU))),
  });
}
const petal = new T.Color('#e4b5d7'),
  mulberry = new T.Color('#864499');
export function oralArms(field, mats, seed) {
  const rand = seeded(seed + 48);
  for (let arm = 0; arm < 8; arm++) {
    const angle = (arm * TAU) / 8 + 0.04 * rand(),
      phase = rand() * TAU,
      length = 1.32 + 0.92 * rand(),
      spin = (rand() - 0.46) * 2.3,
      drift = 0.15 + 0.31 * rand();
    const patch = field.chart({
      base: 8 + arm * 2,
      closed: false,
      rows: 200,
      cols: 24,
      stage: 3,
      material: mats.arm,
      fill(p, time, f) {
        const a = p.pos.array;
        let n = 0;
        f.S(4.78, angle, time, p0);
        const t = f.stage >= 6 ? time : 0;
        for (let i = 0; i <= p.rows; i++) {
          const s = i / p.rows,
            ang = angle + spin * s + 0.2 * Math.sin(5 * s + phase),
            radial = 0.25 * Math.sin(Math.PI * s) + drift * s,
            cx =
              p0.x +
              radial * Math.cos(ang) +
              s * (0.235 * Math.sin(0.91 * t - 5.8 * s + phase) + 0.37 * s),
            cz = p0.z + radial * Math.sin(ang) + s * 0.19 * Math.cos(0.79 * t - 5 * s + phase),
            cy = p0.y - length * s,
            twist = angle + 4.8 * s + 0.88 * Math.sin(7 * s + phase + 0.23 * t),
            wid = (0.016 + 0.15 * Math.sin(Math.PI * s) ** 0.68) * (1 - 0.43 * s),
            edge = (0.007 + 0.07 * s) * Math.min(1, 12 * (1 - s) + 0.1),
            wave = 23 * s + phase + 0.62 * t;
          for (let j = 0; j <= p.cols; j++) {
            const v = (2 * j) / p.cols - 1,
              av = Math.abs(v),
              side = v < 0 ? -1 : 1,
              ripple =
                edge * (Math.sin(wave + side * 1.23) + 0.5 * Math.sin(2 * wave + side * 0.75)),
              x = v * (wid + av * av * ripple * 0.62),
              z =
                av ** 1.6 * (ripple + 0.05 * Math.sin(9 * s + v * 3 + phase)) +
                0.032 * Math.sin(v * Math.PI) * Math.sin(13 * s + phase);
            a[n++] = cx + x * Math.cos(twist) - z * Math.sin(twist);
            a[n++] = cy + av ** 2 * 0.048 * Math.sin(wave + side * 1.4) * Math.sin(Math.PI * s);
            a[n++] = cz + x * Math.sin(twist) + z * Math.cos(twist);
          }
        }
      },
      tint: (s, v, c) =>
        c
          .copy(milk)
          .lerp(peach, 0.37 * (1 - s) ** 3)
          .lerp(petal, 0.23 + 0.44 * s)
          .lerp(mulberry, (0.13 + 0.48 * s) * smooth(0.58, 1, Math.abs(2 * v - 1)) + 0.18 * s ** 2),
    });
    patch.arm = { angle, phase, length, spin, drift };
  }
}
const v1 = new T.Vector3(),
  v2 = new T.Vector3(),
  axis = new T.Vector3(),
  b1 = new T.Vector3(),
  b2 = new T.Vector3(),
  start = new T.Vector3(),
  dir = new T.Vector3();
// Cells of one branched surface share attribute storage and draw as a single mesh.
function packCharts(charts, mat) {
  const size = charts.reduce((sum, p) => sum + p.pos.count, 0),
    g = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(size * 3), 3).setUsage(T.DynamicDrawUsage),
    norm = new T.BufferAttribute(new Float32Array(size * 3), 3).setUsage(T.DynamicDrawUsage),
    colors = new Float32Array(size * 3),
    ix = [];
  let offset = 0;
  for (const p of charts) {
    const count = p.pos.count;
    colors.set(p.geometry.attributes.color.array, offset * 3);
    for (const n of p.geometry.index.array) ix.push(offset + n);
    p.pos.array = pos.array.subarray(3 * offset, 3 * (offset + count));
    p.norm.array = norm.array.subarray(3 * offset, 3 * (offset + count));
    p.packed = true;
    offset += count;
  }
  g.setIndex(ix);
  g.setAttribute('position', pos);
  g.setAttribute('normal', norm);
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  const m = new T.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}
export function tentacles(field, mats, seed, count = 24) {
  const rand = seeded(seed + 71),
    beginning = field.charts.length,
    ends = [];
  let id = 0;
  function branch(
    root,
    lev,
    parent,
    heading,
    length,
    radius,
    rootAngle,
    offset,
    rootPhase,
    rootLength,
  ) {
    const base = 32 + 2 * id++,
      rot = rand() * TAU,
      bend = (rand() - 0.5) * 0.55,
      squiggle = (rand() - 0.5) * 0.24,
      phase = rand() * TAU;
    const p = field.chart({
      base,
      rows: lev === 0 ? 18 : lev === 1 ? 11 : 6,
      cols: 5,
      stage: 3,
      material: mats.branch,
      fill(p, t, f) {
        const a = p.pos.array;
        let n = 0;
        const time = f.stage >= 6 ? t : 0;
        if (!parent) {
          f.S(1.088, rootAngle, t, start);
          dir.set(-0.22 * Math.cos(rootAngle), -1, -0.22 * Math.sin(rootAngle)).normalize();
        } else {
          start.copy(parent.end);
          dir.copy(parent.direction);
          axis
            .set(Math.cos(p.splitPlane), 0, Math.sin(p.splitPlane))
            .addScaledVector(
              dir,
              -(dir.x * Math.cos(p.splitPlane) + dir.z * Math.sin(p.splitPlane)),
            )
            .normalize();
          dir
            .multiplyScalar(Math.cos(heading))
            .addScaledVector(axis, Math.sin(heading))
            .normalize();
        }
        // Use an unadvected local derivative at the join. The traveling wave below
        // adds only its change since the parent endpoint, keeping branches attached.
        b1.set(Math.cos(rot), 0, Math.sin(rot))
          .addScaledVector(dir, -(dir.x * Math.cos(rot) + dir.z * Math.sin(rot)))
          .normalize();
        b2.crossVectors(dir, b1).normalize();
        const wave = (s, ph) => 0.16 * s * Math.sin(0.84 * time - 3.45 * s + rootPhase + ph);
        for (let i = 0; i <= p.rows; i++) {
          const s = i / p.rows,
            d = offset + (s * length) / rootLength,
            local = s * s * length;
          v1.copy(start)
            .addScaledVector(dir, length * s)
            .addScaledVector(b1, local * bend)
            .addScaledVector(b2, length * squiggle * Math.sin(Math.PI * s) * s);
          v1.x += wave(d, 0) - wave(offset, 0) + 0.075 * (d * d - offset * offset);
          v1.z += wave(d, 1.4) - wave(offset, 1.4);
          if (i === p.rows) {
            p.end.copy(v1);
            p.direction
              .copy(dir)
              .addScaledVector(b1, 2 * bend)
              .addScaledVector(b2, -Math.PI * squiggle)
              .normalize();
          }
          const rad = radius * (1 - 0.25 * s) * (lev === 4 ? 1 - 0.64 * s : 1);
          for (let j = 0; j <= p.cols; j++) {
            const a0 = (j * TAU) / p.cols;
            v2.copy(v1)
              .addScaledVector(b1, rad * Math.cos(a0))
              .addScaledVector(b2, rad * Math.sin(a0));
            a[n++] = v2.x;
            a[n++] = v2.y;
            a[n++] = v2.z;
          }
        }
      },
      tint: (s, v, c) =>
        c
          .copy(milk)
          .lerp(iris, 0.23 + (0.52 * (lev + s)) / 5)
          .lerp(mulberry, 0.12 + (0.58 * (lev + s)) / 5),
    });
    p.end = new T.Vector3();
    p.direction = new T.Vector3();
    p.limb = {
      parent: parent ? (parent.base - 32) / 2 : -1,
      lev,
      heading,
      rootAngle,
      length,
      radius,
      rot,
      bend,
      squiggle,
      offset,
      rootPhase,
      rootLength,
    };
    if (lev === 4) {
      ends.push({ base, beads: 5 + Math.floor(rand() * 5), phase });
      return;
    }
    const halfAngle = ((25 + 10 * rand()) * Math.PI) / 360;
    const forkRotation = rand() * TAU;
    // Siblings use opposite sides of one fork plane.
    const first = id;
    branch(
      root,
      lev + 1,
      p,
      halfAngle,
      length * 0.62,
      radius * 0.7,
      rootAngle,
      offset + length / rootLength,
      rootPhase,
      rootLength,
    );
    const second = id;
    branch(
      root,
      lev + 1,
      p,
      -halfAngle,
      length * 0.62,
      radius * 0.7,
      rootAngle,
      offset + length / rootLength,
      rootPhase,
      rootLength,
    );
    field.byBand[32 + 2 * first].splitPlane = forkRotation;
    field.byBand[32 + 2 * second].splitPlane = forkRotation;
  }
  for (let i = 0; i < count; i++) {
    const length = 0.5 + 0.5 * rand();
    branch(
      i,
      0,
      null,
      0,
      length,
      0.012 + 0.003 * rand(),
      (TAU * i) / count,
      0,
      TAU * rand(),
      length,
    );
  }
  const mesh = packCharts(field.charts.slice(beginning), mats.branch);
  return { ends, mesh };
}
export function skirtUnderside(field, mats) {
  const underside = field.chart({
    base: 6,
    rows: 16,
    cols: 256,
    stage: 4,
    reverse: true,
    material: mats.skirt,
    fill(p, t, f) {
      const top = f.byBand[1],
        a = p.pos.array,
        src = top.pos.array,
        n = top.norm.array;
      for (let i = 0; i < a.length; i++) a[i] = src[i] - 0.008 * n[i];
    },
    tint: (s, v, c) => c.copy(iris),
  });
  // The skirt already renders both faces. This offset chart is its attachment face.
  underside.samplingOnly = true;
}
