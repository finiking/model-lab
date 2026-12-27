precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec3 phases;
uniform float clockTime;
uniform int layer;
uniform sampler2D anatomy;
const float PI = 3.141592654, TAU = 6.283185307, PHI = 1.745329252;
float contraction(float t, float u) {
  float x = fract(t / 3.9 - .085 * u);
  return x < .3 ? smoothstep(0., .3, x) : 1. - smoothstep(.3, 1., x);
}
vec3 shell(float u, float th) {
  float b = min(1., u), phi = b * PHI, s = sin(phi), c = cos(phi),
        skirt = clamp((u - 1.) / .18, 0., 1.);
  float pulse = layer >= 6 ? contraction(clockTime, b) : 0., r = pow(s, .9) * (1. - .145 * pulse),
        y = .72 * c * (1. + .085 * pulse) + .09 * pulse;
  if (layer >= 1 && u > .8) {
    vec2 norm = normalize(
        vec2(.72 * s * (1. + .085 * pulse), .9 * pow(max(.001, s), -.1) * c * (1. - .145 * pulse)));
    float q = layer >= 6 ? clockTime * .73 - 4.6 * (u - .8) : 0., w = smoothstep(.8, 1., b);
    float f = dot(sin(th * vec3(8, 16, 32) + phases + q * vec3(1, 1.23, 1.6)), vec3(1, .5, .25));
    r += norm.x * .067 * w * w * f + skirt * (.185 + .083 * f);
    y += norm.y * .067 * w * w * f + skirt * (-.095 + .097 * f) + .033 * sin(PI * skirt) * f;
  }
  return vec3(r * cos(th), y, r * sin(th));
}
vec3 shellNorm(float u, float th) {
  vec3 a = shell(min(1.18, u + .0003), th) - shell(max(0., u - .0003), th);
  vec3 b = shell(max(u, .0003), th + .0005) - shell(max(u, .0003), th - .0005);
  return normalize(cross(b, a));
}
vec3 cavity(float s, float th) {
  vec3 p = shell(.0001 + .9998 * s, th);
  float f = sin(56. * th);
  p.xz *= (.75 + .108 * s) * (1. + .03 * f);
  p.y = p.y * .73 - .04 - .072 * s + .010 * s * f;
  return p;
}
vec3 stalk(float s, float th) {
  vec3 p = cavity(.0001, 0.);
  float r = (.065 + .215 * pow(max(0., sin(PI * s)), .75)) * (.84 + .16 * cos(8. * th + .8 * s));
  r *= 1. + .06 * (layer >= 6 ? contraction(clockTime, s) : 0.);
  return p + vec3(r * cos(th), -.98 * s, r * sin(th));
}
vec3 oral(float u, float th) {
  int idx = int(floor((u - 8.) * .5));
  float s = clamp(u - (8. + 2. * float(idx)), 0., 1.), t = layer >= 6 ? clockTime : 0.;
  vec4 par = texelFetch(anatomy, ivec2(0, idx), 0);
  float angle = par.x, ph = par.y, ln = par.z, spin = par.w,
        drift = texelFetch(anatomy, ivec2(1, idx), 0).x;
  float ang = angle + spin * s + .2 * sin(5. * s + ph), rad = .25 * sin(PI * s) + drift * s;
  vec3 p =
      stalk(.78, angle) + vec3(rad * cos(ang) + s * (.235 * sin(.91 * t - 5.8 * s + ph) + .37 * s),
                               -ln * s, rad * sin(ang) + s * .19 * cos(.79 * t - 5. * s + ph));
  float tw = angle + 4.8 * s + .88 * sin(7. * s + ph + .23 * t),
        wid = (.016 + .15 * pow(max(0., sin(PI * s)), .68)) * (1. - .43 * s),
        edge = (.007 + .070 * s) * min(1., 12. * (1. - s) + .1), wave = 23. * s + ph + .62 * t;
  float v = clamp(th / TAU, 0., 1.) * 2. - 1., av = abs(v), side = v < 0. ? -1. : 1.;
  float rip = edge * (sin(wave + side * 1.23) + .5 * sin(2. * wave + side * .75)),
        x = v * (wid + av * av * rip * .62),
        z = pow(av, 1.6) * (rip + .05 * sin(9. * s + v * 3. + ph)) +
            .032 * sin(v * PI) * sin(13. * s + ph);
  return p + vec3(x * cos(tw) - z * sin(tw), av * av * .048 * sin(wave + side * 1.4) * sin(PI * s),
                  x * sin(tw) + z * cos(tw));
}
vec4 meta(int col, int id) { return texelFetch(anatomy, ivec2(col, id + 8), 0); }
void limb(float u, float th, out vec3 p, out vec3 n) {
  int id = int(floor((u - 32.) * .5));
  float s = clamp(u - float(32 + 2 * id), 0., 1.), t = layer >= 6 ? clockTime : 0.;
  vec4 dl = meta(0, id), xb = meta(1, id), yz = meta(2, id), root = meta(3, id), rad = meta(4, id);
  p = shell(1.088, root.x);
  // Walk at most four parent links. The table contains intrinsic directions,
  // lengths and fork angles only. Every root is sampled on the live skirt.
  int parent = int(rad.z);
  for (int k = 0; k < 4; k++) {
    if (parent < 0) break;
    vec4 pd = meta(0, parent), px = meta(1, parent);
    p += pd.w * (pd.xyz + px.xyz * px.w);
    parent = int(meta(4, parent).z);
  }
  p += dl.w * (dl.xyz * s + xb.xyz * xb.w * s * s + yz.xyz * yz.w * sin(PI * s) * s);
  float d = root.y + s * dl.w / root.w;
  p.x += .16 * d * sin(.84 * t - 3.45 * d + root.z) + .075 * d * d;
  p.z += .16 * d * sin(.84 * t - 3.45 * d + root.z + 1.4);
  float radius = rad.x * (1. - .25 * s) * (rad.y == 4. ? 1. - .64 * s : 1.);
  n = normalize(xb.xyz * cos(th) + yz.xyz * sin(th));
  p += radius * n;
}
vec3 chartPoint(float u, float th) {
  if (u < 1.5) return shell(u, th);
  if (u < 3.5) return cavity(u - 2., th);
  if (u < 5.5) return stalk(u - 4., th);
  if (u < 7.5) {
    float su = 1. + .18 * (u - 6.);
    return shell(su, th) - .008 * shellNorm(su, th);
  }
  return oral(u, th);
}
void S(float u, float th, out vec3 p, out vec3 n) {
  if (u >= 32.) {
    limb(u, th, p, n);
    return;
  }
  p = chartPoint(u, th);
  if (u < 1.5) {
    n = shellNorm(u, th);
    return;
  }
  float lo = 2. * floor(u * .5), hi = lo + 1.;
  float du = .00045;
  // The oral-arm azimuth runs across a ribbon and therefore has two open edges.
  float ml = th - .001, mr = th + .001;
  if (u >= 8.) {
    ml = max(0., ml);
    mr = min(TAU, mr);
  }
  vec3 a = chartPoint(min(hi, u + du), th) - chartPoint(max(lo, u - du), th),
       b = chartPoint(u, mr) - chartPoint(u, ml);
  n = normalize(cross(b, a));
  if (u >= 6. && u < 8.) n = -n;
}
