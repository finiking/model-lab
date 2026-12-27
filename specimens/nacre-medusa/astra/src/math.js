export const TAU = 2 * Math.PI,
  PHI = (100 * Math.PI) / 180,
  GOLD = (137.508 * Math.PI) / 180;
export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export function smooth(a, b, x) {
  const v = clamp((x - a) / (b - a));
  return v * v * (3 - 2 * v);
}
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let v = Math.imul(a ^ (a >>> 15), 1 | a);
    v ^= v + Math.imul(v ^ (v >>> 7), 61 | v);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}
export function contraction(t, u) {
  const x = (((t / 3.9 - 0.085 * u) % 1) + 1) % 1;
  return x < 0.3 ? smooth(0, 0.3, x) : 1 - smooth(0.3, 1, x);
}
