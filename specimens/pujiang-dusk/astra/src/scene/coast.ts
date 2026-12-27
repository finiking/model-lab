import * as T from "three";
export const WIDTH = 6.0,
  DEPTH = 3.85,
  BOTTOM = -0.34,
  RADIUS = 0.13;
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const STREET = 0.14;
export function riverCenter(x: number) {
  return (
    0.52 +
    0.075 * x -
    1.35 * Math.exp(-((x + 3.0) ** 2) / 1.45) +
    0.09 * Math.sin(x * 1.1)
  );
}
export const riverHalfWidth = (x: number) =>
  0.62 + 0.1 * Math.exp(-((x + 0.85) ** 2) / 1.2);
export const northBank = (x: number) => riverCenter(x) - riverHalfWidth(x);
export const southBank = (x: number) => riverCenter(x) + riverHalfWidth(x);
export function relief(x: number, z: number) {
  const signed = Math.abs(z - riverCenter(x)) - riverHalfWidth(x);
  return {
    y: T.MathUtils.lerp(-0.275, STREET, smooth(-0.027, 0.018, signed)),
    edge: signed,
  };
}
export function footprint(
  x: number,
  z: number,
  halfW = WIDTH / 2,
  halfD = DEPTH / 2,
  r = RADIUS,
) {
  const dx = Math.abs(x) - (halfW - r),
    dz = Math.abs(z) - (halfD - r);
  return (
    Math.min(Math.max(dx, dz), 0) +
    Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) -
    r
  );
}
export function edgePoint(x: number, z: number) {
  const cx = T.MathUtils.clamp(x, -WIDTH / 2 + RADIUS, WIDTH / 2 - RADIUS),
    cz = T.MathUtils.clamp(z, -DEPTH / 2 + RADIUS, DEPTH / 2 - RADIUS);
  const dx = x - cx,
    dz = z - cz,
    l = Math.hypot(dx, dz);
  return l > RADIUS ? [cx + (dx * RADIUS) / l, cz + (dz * RADIUS) / l] : [x, z];
}
export function perimeter(inset = 0, segments = 12) {
  const pts: T.Vector2[] = [];
  const r = Math.max(0.01, RADIUS - inset),
    w = WIDTH / 2 - inset,
    d = DEPTH / 2 - inset;
  for (let k = 0; k < 4; k++) {
    const angle = -Math.PI + (k * Math.PI) / 2;
    const cx = [-1, 1, 1, -1][k] * (w - r),
      cz = [-1, -1, 1, 1][k] * (d - r);
    for (let j = 0; j <= segments; j++) {
      const a = angle + ((j / segments) * Math.PI) / 2;
      pts.push(new T.Vector2(cx + r * Math.cos(a), cz + r * Math.sin(a)));
    }
  }
  return pts;
}
