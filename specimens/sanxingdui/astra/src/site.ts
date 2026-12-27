import * as T from "three";
import {
  mesh,
  group,
  slab,
  box,
  link,
  lathe,
  ell,
  torus,
  tube,
  plaque,
  bake,
  relief,
  Point,
} from "./form";
import {
  obsidian,
  earth,
  brass,
  blackMetal,
  wood,
  stringMat,
  bronze,
  edge,
  jade,
  ivory,
  goldLight,
  metal,
  random,
  sediment,
} from "./materials";
import { sacredTree, moves } from "./tree";
import { maskStand } from "./masks";
const width = 4.65,
  depth = 2.1;
function groundY(x: number, z: number) {
  return (
    0.667 +
    0.039 * Math.sin(x * 2.1 + z * 0.7) +
    0.031 * Math.sin(x * 1.3 - z * 3.18) +
    0.014 * Math.sin(x * 12 + z * 8)
  );
}
function bed(p: T.Group) {
  const g = new T.PlaneGeometry(width * 2, depth * 2, 100, 46);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    pos.setY(i, groundY(x, z) + random() * 0.027);
    uv.setXY(i, x * 0.43, z * 0.43);
  }
  g.computeVertexNormals();
  mesh(p, g, earth);
  const colors = [
    "#977553",
    "#73563e",
    "#aa8863",
    "#888070",
    "#a79f86",
    "#b4936d",
    "#72634f",
  ];
  const elevations = [0, 0.22, 0.29, 0.44, 0.63, 0.72, 0.78, 1];
  const strata = colors.map(sediment);
  const edges: Point[][] = [
    [
      [-width, 0, depth],
      [width, 0, depth],
    ],
    [
      [width, 0, depth],
      [width, 0, -depth],
    ],
    [
      [width, 0, -depth],
      [-width, 0, -depth],
    ],
    [
      [-width, 0, -depth],
      [-width, 0, depth],
    ],
  ];
  for (const [a, b] of edges)
    for (let j = 0; j < strata.length; j++) {
      const v: number[] = [],
        t: number[] = [],
        idx: number[] = [],
        n = 98;
      for (let k = 0; k <= n; k++) {
        const f = k / n,
          x = a[0] + (b[0] - a[0]) * f,
          z = a[2] + (b[2] - a[2]) * f,
          h = groundY(x, z);
        function yy(l: number) {
          const amt = elevations[l];
          return (
            -0.314 +
            amt * (h + 0.314) +
            Math.sin(amt * Math.PI) *
              (0.027 * Math.sin(x * 0.94 + z + l * 0.41) +
                0.021 * Math.cos((x + z) * 2.6 + l * 0.3))
          );
        }
        v.push(x, yy(j), z, x, yy(j + 1), z);
        t.push(f * 4, yy(j) * 1.35, f * 4, yy(j + 1) * 1.35);
        if (k < n) {
          const l = k * 2;
          idx.push(l, l + 2, l + 1, l + 1, l + 2, l + 3);
        }
      }
      const gg = new T.BufferGeometry();
      gg.setAttribute("position", new T.Float32BufferAttribute(v, 3));
      gg.setAttribute("uv", new T.Float32BufferAttribute(t, 2));
      gg.setIndex(idx);
      gg.computeVertexNormals();
      mesh(p, gg, strata[j]);
    }
  // Leave stepped baulks on the sides of the trench to expose its vertical profile.
  for (const side of [-1, 1]) {
    const x = side * (width - 0.13);
    for (let level = 0; level < 3; level++) {
      const z = -0.79 - level * 0.28,
        len = 2.57 - level * 0.56;
      box(
        p,
        [x, 0.71 + level * 0.164, z],
        [0.254, 0.168, len],
        strata[2 + level],
      );
      box(
        p,
        [x - side * 0.213, 0.73 + level * 0.115, -1.02 - level * 0.21],
        [0.19, 0.117, 1.82 - level * 0.42],
        strata[2 + level],
      );
    }
  }
  const rocks = ["#615142", "#827057", "#a28a68", "#453e34", "#9e8d70"].map(
    (c) => metal(c, 0, 0.96),
  );
  for (let j = 0; j < 1120; j++) {
    const x = (random() - 0.5) * width * 2,
      z = (random() - 0.5) * depth * 2,
      s = 0.008 + random() ** 2 * 0.062;
    const rock = mesh(p, new T.DodecahedronGeometry(s, 0), rocks[j % 5], [
      x,
      groundY(x, z) + 0.002,
      z,
    ]);
    rock.scale.set(1.5, 0.43, 0.89);
    rock.rotation.y = random() * 6;
  }
  for (let j = 0; j < 360; j++) {
    const x = (random() - 0.5) * width * 2,
      y = -0.28 + random() * (groundY(x, depth) + 0.24),
      s = 0.004 + random() * 0.015;
    const o = mesh(p, new T.IcosahedronGeometry(s, 0), rocks[j % 5], [
      x,
      y,
      depth + 0.001,
    ]);
    o.scale.set(1.8, 0.71, 0.34);
  }
}
function vessel(p: T.Group, x: number, z: number, s: number, a: number) {
  const v = group(p, [x, 0.65, z]);
  v.scale.setScalar(s);
  v.rotation.z = a;
  lathe(
    v,
    [0, 0, 0],
    [
      [0.13, -0.02],
      [0.19, 0.015],
      [0.14, 0.071],
      [0.11, 0.16],
      [0.19, 0.19],
      [0.23, 0.31],
      [0.24, 0.4],
      [0.193, 0.454],
      [0.12, 0.475],
      [0.121, 0.57],
      [0.23, 0.693],
      [0.236, 0.716],
      [0.21, 0.718],
      [0.096, 0.573],
      [0.094, 0.48],
    ],
    bronze,
  );
  for (const y of [0.083, 0.29, 0.405, 0.7])
    torus(v, [0, y, 0], y > 0.15 ? 0.23 : 0.144, 0.012, brass);
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    const of = group(v);
    of.rotation.y = a;
    box(of, [0.233, 0.345, 0], [0.025, 0.107, 0.023], brass);
  }
}
function tusk(p: T.Group, x: number, z: number, s: number, rot: number) {
  const g = group(p, [x, 0.693, z]);
  g.rotation.y = rot;
  g.scale.setScalar(s);
  tube(
    g,
    [
      [0, 0.041, 0],
      [0.29, 0.088, 0.061],
      [0.58, 0.114, 0.232],
      [0.77, 0.12, 0.54],
      [0.81, 0.167, 0.842],
      [0.696, 0.222, 1.08],
    ],
    [0.124, 0.117, 0.092, 0.071, 0.037, 0.004],
    ivory,
    29,
    15,
  );
  const end = ell(
    g,
    [-0.005, 0.041, 0],
    [0.014, 0.118, 0.118],
    metal("#a18a69", 0.03, 0.74),
  );
  end.rotation.y = -0.18;
}
function workLamp(p: T.Group, x: number, z: number) {
  const y = groundY(x, z);
  for (let j = 0; j < 3; j++) {
    const a = j * 2.094;
    link(
      p,
      [x + 0.17 * Math.cos(a), y, z + 0.17 * Math.sin(a)],
      [x, y + 0.54, z],
      0.012,
      0.014,
      brass,
    );
  }
  link(p, [x, y + 0.46, z], [x, y + 0.69, z], 0.016, 0.018, blackMetal);
  const g = group(p, [x, y + 0.7, z]);
  g.rotation.y = x < 0 ? 0.58 : -0.58;
  g.rotation.x = 0.63;
  box(g, [0, 0, 0], [0.245, 0.145, 0.097], blackMetal);
  box(g, [0, 0, 0.053], [0.204, 0.101, 0.012], goldLight);
}
export function buildSite(scene: T.Scene) {
  const pit = group(scene, [0, 0, 0], "Sacrificial pit K2");
  slab(pit, -0.55, 9.77, 4.6, 0.14, obsidian);
  slab(pit, -0.41, 9.72, 4.55, 0.033, brass);
  slab(pit, -0.377, 9.68, 4.51, 0.118, blackMetal);
  bed(pit);
  const strings = group(pit);
  for (let j = 0; j <= 8; j++) {
    const x = -4.25 + j * 1.06;
    link(
      strings,
      [x, 0.87, -1.83],
      [x, 0.87, 1.88],
      0.005,
      0.005,
      stringMat,
      4,
    );
  }
  for (let j = 0; j <= 4; j++) {
    const z = -1.78 + j * 0.914;
    link(
      strings,
      [-4.25, 0.874, z],
      [4.23, 0.874, z],
      0.005,
      0.005,
      stringMat,
      4,
    );
  }
  for (const [j, x, z] of [
    [1, -4.27, 1.88],
    [2, -1.38, 1.88],
    [3, 1.44, 1.88],
    [4, 4.23, 1.88],
  ]) {
    box(pit, [x, 0.842, z], [0.06, 0.44, 0.06], wood);
    box(pit, [x, 0.999, z + 0.015], [0.32, 0.154, 0.035], wood);
    plaque(
      pit,
      [x, 1, z + 0.037],
      0.299,
      0.131,
      "K2-0" + j,
      "#ad9474",
      "#2b271e",
    );
  }
  for (const [x, z, s, a] of [
    [-3.55, 1.17, 0.94, 0.65],
    [-2.81, 0.9, 0.85, -0.18],
    [-2.25, 0.88, 1.12, 0.51],
    [-1.93, 1.31, 0.91, 0.3],
    [-0.83, 0.64, 1.1, -0.34],
    [-0.61, 1.64, 0.98, 1.4],
    [0.63, 0.87, 0.92, 0.14],
    [1.23, 1.62, 0.81, 1.54],
  ])
    tusk(pit, x, z, s, a);
  vessel(pit, 2.74, 1.22, 0.92, 0.11);
  vessel(pit, 3.44, 0.71, 0.72, -0.23);
  vessel(pit, -3.78, 0.67, 0.68, -0.27);
  for (let j = 0; j < 3; j++) {
    const o = torus(
      pit,
      [-1.2 + j * 0.36, 0.72, 0.5 + j * 0.31],
      0.148,
      0.057,
      jade,
    );
    o.scale.z = 0.42;
  }
  for (let j = 0; j < 2; j++) {
    const o = box(
      pit,
      [1.91 + j * 0.35, 0.736, 1.28 - j * 0.39],
      [0.56, 0.042, 0.114],
      jade,
    );
    o.rotation.y = 0.34 - j * 0.85;
  }
  const cheek = group(pit, [0.34, 0.718, 1.46], "Broken bronze eye and cheek");
  cheek.rotation.set(-1.44, 0.065, 0.42);
  cheek.scale.setScalar(0.74);
  relief(
    cheek,
    [
      [-0.47, 0.14],
      [-0.16, 0.26],
      [0.22, 0.33],
      [0.41, 0.26],
      [0.22, 0.14],
      [0.07, 0.11],
      [-0.19, 0.12],
      [-0.29, 0.04],
      [-0.38, -0.024],
    ],
    0.044,
    bronze,
  );
  tube(
    cheek,
    [
      [-0.42, 0.14, 0.035],
      [-0.235, 0.253, 0.046],
      [0.042, 0.297, 0.058],
      [0.349, 0.27, 0.055],
    ],
    [0.026, 0.042, 0.036, 0.019],
    brass,
  );
  relief(
    cheek,
    [
      [-0.31, -0.063],
      [-0.15, 0.039],
      [0.03, 0.048],
      [0.173, 0.104],
      [0.252, 0.136],
      [0.194, -0.024],
      [0.11, -0.088],
      [0.067, -0.226],
      [-0.103, -0.187],
      [-0.166, -0.235],
      [-0.254, -0.16],
    ],
    0.035,
    bronze,
  );
  const blade = group(pit, [-2.36, 0.711, 1.64]);
  blade.rotation.x = -1.54;
  blade.rotation.z = -0.39;
  relief(
    blade,
    [
      [-0.34, -0.055],
      [0.26, -0.055],
      [0.29, -0.1],
      [0.36, -0.08],
      [0.34, 0.062],
      [-0.25, 0.126],
      [-0.39, 0.085],
    ],
    0.025,
    jade,
  );
  for (let k = 0; k < 5; k++) {
    const x = -3.3 + k * 1.32,
      z = 1.82 + (k % 2) * 0.08,
      s = group(pit, [x, groundY(x, z) + 0.015, z]);
    s.rotation.set(-1.5, 0, k * 1.78);
    relief(
      s,
      [
        [-0.11, 0.03],
        [-0.04, 0.073],
        [0.093, 0.054],
        [0.076, -0.049],
        [-0.026, -0.068],
      ],
      0.025,
      bronze,
      [0, 0, 0],
      0.005,
    );
  }
  workLamp(pit, -4.12, 0.51);
  workLamp(pit, 4.07, 0.69);
  const glass = new T.MeshPhysicalMaterial({
    color: 0xa8beb2,
    transmission: 0,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    roughness: 0.16,
    metalness: 0,
    envMapIntensity: 0.45,
    side: T.DoubleSide,
  });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float edgeReflectance = pow(max(1.0 - abs(dot(normal, normalize(vViewPosition))), 1e-5), 2.0);
       diffuseColor.a *= 0.11 + 0.85 * edgeReflectance;
       #include <opaque_fragment>`,
    );
  };
  box(pit, [0, 0.31, 2.138], [9.46, 1.24, 0.012], glass);
  box(pit, [4.736, 0.31, 0], [0.014, 1.24, 4.28], glass);
  for (const x of [-4.74, 4.74])
    for (const z of [-2.15, 2.15]) {
      box(pit, [x, 0.32, z], [0.036, 1.26, 0.036], brass);
      ell(pit, [x, 0.953, z], [0.034, 0.026, 0.034], edge);
    }
  link(pit, [-4.74, 0.934, 2.15], [4.74, 0.934, 2.15], 0.007, 0.007, brass, 5);
  const wallH = [0.18, 0.145, 0.21, 0.13];
  let wy = 0.665;
  for (let j = 0; j < 4; j++) {
    const mat = earth.clone();
    mat.color.set(["#74674d", "#8a7964", "#7d7162", "#a18a6c"][j]);
    box(
      pit,
      [0, wy + wallH[j] / 2, -1.13],
      [8.73, wallH[j], 1.44 - j * 0.025],
      mat,
    );
    wy += wallH[j];
  }
  plaque(
    pit,
    [-3.39, 0.14, 2.159],
    1.6,
    0.233,
    "K2   /   SECTION 02",
    "#2b2d24",
    "#ceb88b",
  );
  const gallery = group(scene, [0, 1.48, 0], "Museum display deck");
  moves(gallery, [0, 0.73, -0.05]);
  for (const x of [-3.89, 0, 3.89]) {
    box(pit, [x, 1.035, -0.84], [0.46, 0.69, 1.49], obsidian);
    box(pit, [x, 1.37, -0.84], [0.55, 0.042, 1.62], brass);
  }
  slab(gallery, -0.144, 9.06, 2.17, 0.1, obsidian, -0.66);
  slab(gallery, -0.045, 9.08, 2.18, 0.018, brass, -0.66);
  slab(gallery, -0.028, 9.09, 2.19, 0.028, obsidian, -0.66);
  const deck = group(gallery);
  plaque(
    deck,
    [0, -0.086, 0.433],
    2.05,
    0.083,
    "S A N X I N G D U I    /    N o . 1",
  );
  bake(deck);
  const tree = sacredTree(gallery),
    left = maskStand(gallery, -3.55, true),
    right = maskStand(gallery, 3.62, false);
  bake(pit);
  return { pit, gallery, ...tree, left, right };
}
