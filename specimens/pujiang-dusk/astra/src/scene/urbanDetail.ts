import * as T from "three";
import { CityKit } from "./modelKit";
import { northBank, southBank, DEPTH, STREET, random } from "./coast";
const stone = "#b3a58d",
  pave = "#a09d89",
  road = "#48555a",
  brass = "#e1b078";
export function urbanDetail(k: CityKit) {
  const rng = random(4953);
  function clippedStreet(
    points: [number, number][],
    width: number,
    allowed: (x: number, z: number) => boolean,
    mark = false,
  ) {
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [X, Z] = points[i];
      if (!allowed(x, z) || !allowed(X, Z)) continue;
      const dx = X - x,
        dz = Z - z,
        angle = -Math.atan2(dz, dx),
        mx = (x + X) / 2,
        mz = (z + Z) / 2;
      k.box(
        mx,
        STREET + 0.0015,
        mz,
        Math.hypot(dx, dz) + 0.003,
        0.003,
        width,
        road,
        "body",
        angle,
      );
      if (mark && i % 2 === 0)
        k.box(
          mx,
          STREET + 0.004,
          mz,
          0.027,
          0.003,
          0.0036,
          "#c4b89c",
          "body",
          angle,
        );
    }
  }
  const north = (x: number, z: number) => z < northBank(x) - 0.22;
  const south = (x: number, z: number) => z > southBank(x) + 0.25;
  for (let iz = 0; iz < 4; iz++) {
    const z = -1.907 + iz * 0.414;
    clippedStreet(
      Array.from({ length: 91 }, (_, i) => [-2.96 + i * 0.0658, z]),
      0.056,
      north,
      true,
    );
  }
  for (let ix = 0; ix < 14; ix++) {
    const x = -2.971 + ix * 0.426;
    clippedStreet(
      Array.from({ length: 45 }, (_, i) => [x, -1.89 + i * 0.048]),
      0.054,
      north,
    );
  }
  function tree(x: number, z: number, r: number) {
    k.cyl(x, STREET + 0.04, z, 0.004, 0.003, 0.08, "#6d6551", "body", 5);
    const g = new T.IcosahedronGeometry(1, 1);
    g.scale(r, r * 1.28, r * 0.86);
    k.add(
      g,
      x,
      STREET + 0.072,
      z,
      ["#627d63", "#506b59", "#657652"][Math.floor(rng() * 3)],
    );
  }
  // The western blocks of the Bund follow the arc of the waterfront.
  for (const z of [0.8, 1.2, 1.59, 1.88]) {
    clippedStreet(
      Array.from({ length: 94 }, (_, i) => [-2.95 + i * 0.064, z]),
      0.052,
      (x, v) => south(x, v - 0.23),
      true,
    );
  }
  for (const x of [-2.85, -2.38, -1.89, -1.41, -0.96, -0.5, 0.0, 0.48, 0.95]) {
    clippedStreet(
      Array.from({ length: 46 }, (_, i) => [x, -0.24 + i * 0.047]),
      0.058,
      (v, z) => south(v, z - 0.23),
      true,
    );
  }
  const historic = ["#ae8a72", "#a89b83", "#9b8b76", "#bd9e83", "#a79480"];
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 12; col++) {
      const x = -2.62 + 0.474 * col,
        z = 0.99 + row * 0.39;
      if (z < southBank(x) + 0.7 || z > DEPTH / 2 - 0.11) continue;
      const w = 0.3 + rng() * 0.065,
        d = 0.19 + rng() * 0.058,
        h = 0.092 + rng() * 0.095;
      k.box(x, STREET + h / 2, z, w, h, d, historic[(row + col) % 5]);
      k.box(x, STREET + h, z, w * 1.04, 0.014, d * 1.05, "#cfc1a6");
      k.box(x, STREET + h + 0.017, z, w * 0.9, 0.028, d * 0.85, "#626f70");
      k.box(
        x - w * 0.21,
        STREET + h + 0.037,
        z,
        w * 0.16,
        0.023,
        d * 0.53,
        "#aaa893",
      );
      for (let j = 0; j < 7; j++)
        for (let l = 0; l < 3; l++) {
          k.box(
            x + ((j - 3) * w) / 7.9,
            STREET + 0.028 + (l * (h - 0.03)) / 3,
            z + d * 0.505,
            w * 0.07,
            0.016,
            0.003,
            (l + j + col) % 4 ? "#d5af82" : "#526873",
            (l + j + col) % 4 ? "lamp" : "body",
          );
        }
    }
  const grass = ["#65765d", "#748163", "#566e5a"];
  for (let i = 0; i < 85; i++) {
    const x = -2.92 + i * 0.069,
      z = southBank(x) + 0.56;
    if (z > DEPTH / 2 - 0.055) continue;
    if (i % 3 === 0) {
      k.box(x, STREET + 0.009, z, 0.07, 0.017, 0.04, pave);
      k.box(x, STREET + 0.02, z, 0.06, 0.009, 0.031, grass[i % 3]);
      tree(x, z, 0.031);
    }
  }
  // A mooring pontoon and short gangway sit below the pedestrians on the quay.
  const pierX = -0.97,
    pierZ = southBank(pierX) - 0.1,
    pierAngle = -Math.atan((southBank(pierX + 0.01) - southBank(pierX)) / 0.01);
  k.box(pierX, 0.055, pierZ, 0.49, 0.036, 0.077, "#776e5d", "body", pierAngle);
  for (const offset of [-0.18, 0, 0.18]) {
    const x = pierX + offset * Math.cos(pierAngle),
      z = pierZ - offset * Math.sin(pierAngle);
    k.cyl(x, 0.05, z - 0.027, 0.007, 0.007, 0.084, "#625e54", "body", 8);
  }
  const hinge = new T.Vector3(pierX - 0.081, 0.082, pierZ),
    quay = new T.Vector3(pierX - 0.081, STREET + 0.005, pierZ + 0.139);
  for (const offset of [-0.026, 0.026])
    k.beam(
      hinge.x + offset,
      hinge.y,
      hinge.z,
      quay.x + offset,
      quay.y,
      quay.z,
      0.004,
      "#c9b38e",
    );
  for (let j = 0; j < 8; j++) {
    const v = hinge.clone().lerp(quay, j / 7);
    k.box(v.x, v.y - 0.004, v.z, 0.059, 0.007, 0.018, "#ae9b7e");
  }
  // Low riverfront exhibition hall with two patinated glass globes.
  const X = -2.5,
    Z = -1.69;
  k.box(X, STREET + 0.069, Z, 0.71, 0.138, 0.215, "#936e61");
  k.box(X, STREET + 0.151, Z, 0.76, 0.023, 0.236, "#a0a998");
  k.box(X, STREET + 0.177, Z, 0.48, 0.026, 0.19, "#657c77");
  for (let i = 0; i < 17; i++) {
    const x = X - 0.326 + i * 0.041;
    k.box(
      x,
      STREET + 0.082,
      Z + 0.109,
      0.022,
      0.076,
      0.007,
      i % 3 ? "#d4af81" : "#667e82",
      i % 3 ? "lamp" : "body",
    );
  }
  for (const sign of [-1, 1]) {
    const x = X + sign * 0.275,
      r = 0.087;
    k.cyl(x, STREET + 0.161, Z, r * 0.73, r * 0.76, 0.035, stone);
    const globe = new T.SphereGeometry(r, 22, 14);
    k.add(globe, x, STREET + 0.237, Z, "#498d81");
    for (let j = -1; j <= 1; j++)
      k.ring(
        x,
        STREET + 0.237 + j * 0.032,
        Z,
        Math.sqrt(r * r - (j * 0.032) ** 2),
        0.0024,
        brass,
      );
  }
}
