// ───────── WebGL2 ─────────
const canvas = document.getElementById('c'); const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
if (!gl) { document.body.classList.add('nogl'); throw new Error('WebGL2 unsupported'); }
const MOBILE = /Android|iPhone|iPad/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
function program(vs, fs, name) { const mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); return h; }; const a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs), p = gl.createProgram(); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); return { p, a, b, name, u: null }; }
function ready(o) { if (o.u) return o; if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) { console.error(o.name, gl.getShaderInfoLog(o.a), gl.getShaderInfoLog(o.b), gl.getProgramInfoLog(o.p)); throw new Error('shader ' + o.name); } o.u = {}; let unit = 0; const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(o.p, i), k = a.name.replace('[0]', ''), s = a.type === gl.SAMPLER_2D; o.u[k] = { l: gl.getUniformLocation(o.p, a.name), t: a.type, s: s ? unit++ : -1 }; } return o; }
let cur = null;
function use(o, ...us) { ready(o); if (cur !== o) { gl.useProgram(o.p); cur = o; } for (const u of us) for (const k in o.u) { const v = u[k]; if (v === undefined) continue; const x = o.u[k]; if (x.s >= 0) { gl.activeTexture(gl.TEXTURE0 + x.s); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(x.l, x.s); } else switch (x.t) { case gl.FLOAT: gl.uniform1f(x.l, v); break; case gl.INT: gl.uniform1i(x.l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(x.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(x.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(x.l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(x.l, false, v); } } }
// inst：每个实例 8 个数，可每帧重填
function geo(m, cap) {
  const va = gl.createVertexArray(); gl.bindVertexArray(va); const at = (i, d, n) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); };
  at(0, new Float32Array(m.p), 3); at(1, new Float32Array(m.n), 3); at(2, new Float32Array(m.c), 4); let ib = null, arr = null;
  if (cap) { arr = new Float32Array(cap * 8); ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, arr.byteLength, gl.DYNAMIC_DRAW); for (const [i, o] of [[5, 0], [6, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(i, 1); } }
  const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null); return { va, n: m.i.length, ib, arr, cap, k: 0 };
}
const fill = (g, k) => { g.k = k; if (!k) return; gl.bindBuffer(gl.ARRAY_BUFFER, g.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.arr, 0, k * 8); };
const drawG = g => { if (g.cap && !g.k) return; gl.bindVertexArray(g.va); g.cap ? gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0, g.k) : gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); };
const PR = {}, G = {};
