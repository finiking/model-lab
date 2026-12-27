import * as T from 'three';
import kernel from './kernel.glsl?raw';
const W = 512,
  TAU = Math.PI * 2;
function anatomyTable(field) {
  const branches = field.charts.filter((p) => p.limb),
    data = new Float32Array(5 * (8 + branches.length) * 4),
    frames = [];
  const put = (r, c, v) => data.set(v, 4 * (5 * r + c));
  for (const p of field.charts.filter((p) => p.arm)) {
    const a = p.arm,
      row = (p.base - 8) / 2;
    put(row, 0, [a.angle, a.phase, a.length, a.spin]);
    put(row, 1, [a.drift, 0, 0, 0]);
  }
  for (const p of branches) {
    const a = p.limb,
      id = (p.base - 32) / 2,
      row = id + 8;
    let dir;
    if (a.parent < 0)
      dir = new T.Vector3(
        -0.22 * Math.cos(a.rootAngle),
        -1,
        -0.22 * Math.sin(a.rootAngle),
      ).normalize();
    else {
      dir = frames[a.parent].clone();
      const ax = new T.Vector3(Math.cos(p.splitPlane), 0, Math.sin(p.splitPlane));
      ax.addScaledVector(dir, -ax.dot(dir)).normalize();
      dir.multiplyScalar(Math.cos(a.heading)).addScaledVector(ax, Math.sin(a.heading)).normalize();
    }
    const bx = new T.Vector3(Math.cos(a.rot), 0, Math.sin(a.rot));
    bx.addScaledVector(dir, -bx.dot(dir)).normalize();
    const by = new T.Vector3().crossVectors(dir, bx).normalize();
    frames.push(
      dir
        .clone()
        .addScaledVector(bx, 2 * a.bend)
        .addScaledVector(by, -Math.PI * a.squiggle)
        .normalize(),
    );
    put(row, 0, [...dir.toArray(), a.length]);
    put(row, 1, [...bx.toArray(), a.bend]);
    put(row, 2, [...by.toArray(), a.squiggle]);
    put(row, 3, [a.rootAngle, a.offset, a.rootPhase, a.rootLength]);
    put(row, 4, [a.radius, a.lev, a.parent, 0]);
  }
  const tex = new T.DataTexture(data, 5, 8 + branches.length, T.RGBAFormat, T.FloatType);
  tex.needsUpdate = true;
  return tex;
}
const evaluationVertex = `${kernel}
in vec4 address;in float kind;
uniform vec2 atlasSize;
flat out vec3 livePosition; flat out vec3 liveNormal;
void main(){vec3 p,n;float u=address.x,th=address.y,len=address.z,ph=address.w;S(u,th,p,n);
 if(kind==1. || kind==2.){float coord=u<2.?u:(u>=8.?mod(u,2.):u-6.);vec3 tan=vec3(-sin(th),0,cos(th));tan=normalize(tan-dot(tan,n)*n);
 float lean=layer>=6?.26*sin(clockTime*1.16-PI-4.*coord+ph):.065*sin(ph);float fold=layer>=6?.62*contraction(clockTime-.22,min(1.,coord)):0.;n=normalize(n+tan*lean-vec3(0,fold,0));if(kind==2.)p+=n*len;
 }else if(kind==3.)p+=n*.42*len;
 livePosition=p;liveNormal=n;int id=gl_VertexID;vec2 xy=vec2(id%int(atlasSize.x),id/int(atlasSize.x));gl_Position=vec4((xy+.5)/atlasSize*2.-1.,0.,1.);gl_PointSize=1.;}`;
const evaluationFragment = `precision highp float;flat in vec3 livePosition;flat in vec3 liveNormal;layout(location=0) out vec4 pos;layout(location=1) out vec4 nor;void main(){pos=vec4(livePosition,1);nor=vec4(liveNormal,1);}`;
function bindMaterial(source, maps, instanced, clay) {
  const mat = clay
    ? new T.MeshStandardMaterial({
        vertexColors: source.vertexColors,
        side: source.side,
        roughness: 0.65,
        color: 0xf4eae4,
      })
    : source.clone();
  mat.onBeforeCompile = (s) => {
    s.uniforms.liveP = { value: maps[0] };
    s.uniforms.liveN = { value: maps[1] };
    s.vertexShader =
      `uniform highp sampler2D liveP;uniform highp sampler2D liveN;attribute float sampleId;${instanced ? 'attribute vec4 sampleShape;' : ''}\n` +
      s.vertexShader;
    const basis = instanced
      ? `vec3 tangent=vec3(-sampleShape.z,0,sampleShape.w);vec3 side=cross(tangent,liveNormal);if(dot(side,side)<1e-8)side=cross(vec3(1,0,0),liveNormal);side=normalize(side);tangent=normalize(cross(liveNormal,side));mat3 basis=mat3(tangent,liveNormal,side);vec3 objectNormal=basis*(normal/vec3(sampleShape.x,sampleShape.y,sampleShape.x));`
      : `vec3 objectNormal=liveNormal;`;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <beginnormal_vertex>',
        `int sid=int(sampleId+.5);ivec2 atlasPixel=ivec2(sid%${W},sid/${W});vec3 livePosition=texelFetch(liveP,atlasPixel,0).xyz;vec3 liveNormal=texelFetch(liveN,atlasPixel,0).xyz;${basis}`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed=livePosition${instanced ? '+basis*(position*vec3(sampleShape.x,sampleShape.y,sampleShape.x))' : ''};`,
      );
    // The instance frame has already been constructed from its surface address.
    for (const chunk of ['defaultnormal_vertex', 'project_vertex', 'worldpos_vertex'])
      s.vertexShader = s.vertexShader.replace(
        `#include <${chunk}>`,
        T.ShaderChunk[chunk].replaceAll('#ifdef USE_INSTANCING', '#if 0'),
      );
    if (!clay && (source.transmission || 0) > 0.2)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `outgoingLight+=diffuseColor.rgb*(.018+.065*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.));\n#include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `medusa-live-${instanced}-${clay}-${!!source.transmission}`;
  return mat;
}
export class GPUSurface {
  constructor(renderer, field, details, tree) {
    this.renderer = renderer;
    this.field = field;
    this.details = details;
    this.tree = tree;
    this.scene = new T.Scene();
    this.camera = new T.Camera();
    this.resources = [];
    this.draws = [];
    const addresses = [],
      kinds = [],
      packed = [];
    const idsFor = (p) => {
      const a = new Float32Array(p.pos.count);
      let k = 0;
      for (let i = 0; i <= p.rows; i++)
        for (let j = 0; j <= p.cols; j++) {
          a[k++] = kinds.length;
          addresses.push(p.base + (p.span * i) / p.rows, (j * TAU) / p.cols, 0, 0);
          kinds.push(0);
        }
      return a;
    };
    const materialPairs = new Map();
    const attach = (mesh, ids, inst, stage) => {
      mesh.geometry.setAttribute(
        'sampleId',
        inst ? new T.InstancedBufferAttribute(ids, 1) : new T.BufferAttribute(ids, 1),
      );
      this.draws.push({ mesh, original: mesh.material, inst, stage });
    };
    for (const p of field.charts) {
      if (p.samplingOnly) continue;
      const ids = idsFor(p);
      if (p.packed) packed.push(ids);
      else attach(p.mesh, ids, false, p.stage);
    }
    const all = new Float32Array(tree.mesh.geometry.attributes.position.count);
    let offset = 0;
    for (const a of packed) {
      all.set(a, offset);
      offset += a.length;
    }
    attach(tree.mesh, all, false, 3);
    const kk = { hair: 1, tip: 2, gap: 3 };
    for (const b of details.batches) {
      const n = b.mesh.count,
        ids = new Float32Array(n),
        shape = new Float32Array(4 * n);
      for (let i = 0; i < n; i++) {
        const j = 4 * i,
          u = b.data[j],
          th = b.data[j + 1],
          len = b.data[j + 2],
          ph = b.data[j + 3];
        ids[i] = kinds.length;
        addresses.push(u, th, len, ph);
        kinds.push(kk[b.kind] || 0);
        let w = len,
          h = len;
        if (b.kind === 'hair') w = 0.002 + (0.002 * ph) / TAU;
        if (b.kind === 'tip') w = h = 0.0044 + (0.0027 * ph) / TAU;
        shape.set([w, h, Math.sin(th), Math.cos(th)], j);
      }
      b.mesh.geometry.setAttribute('sampleShape', new T.InstancedBufferAttribute(shape, 4));
      attach(b.mesh, ids, true, b.stage);
    }
    this.atlas = new T.WebGLRenderTarget(W, Math.ceil(kinds.length / W), {
      count: 2,
      type: T.FloatType,
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });
    this.table = anatomyTable(field);
    const u = {
      clockTime: { value: 0 },
      layer: { value: 6 },
      phases: { value: new T.Vector3(...field.phases) },
      anatomy: { value: this.table },
      atlasSize: { value: new T.Vector2(W, this.atlas.height) },
    };
    this.uniforms = u;
    const mat = new T.RawShaderMaterial({
      glslVersion: T.GLSL3,
      uniforms: u,
      vertexShader: evaluationVertex,
      fragmentShader: evaluationFragment,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
    });
    const g = new T.BufferGeometry();
    g.setAttribute('address', new T.Float32BufferAttribute(addresses, 4));
    g.setAttribute('kind', new T.Float32BufferAttribute(kinds, 1));
    g.setDrawRange(0, kinds.length);
    // Three determines indexed draw length from position; drawRange provides the
    // exact point count, so a second copy of the address buffer is unnecessary.
    g.setAttribute('position', g.getAttribute('address'));
    this.points = new T.Points(g, mat);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
    for (const draw of this.draws) {
      if (!materialPairs.has(draw.original)) {
        const pair = [true, false].map((clay) =>
          bindMaterial(draw.original, this.atlas.textures, draw.inst, clay),
        );
        materialPairs.set(draw.original, pair);
        this.resources.push(...pair);
      }
      draw.pair = materialPairs.get(draw.original);
    }
  }
  update(t, stage) {
    this.field.time = t;
    this.field.stage = stage;
    const mode = stage >= 5 ? 1 : 0;
    for (const d of this.draws) {
      d.mesh.visible = stage >= d.stage;
      d.mesh.material = d.pair[mode];
    }
    this.uniforms.clockTime.value = t;
    this.uniforms.layer.value = stage;
    this.renderer.setRenderTarget(this.atlas);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
  }
  dispose() {
    this.atlas.dispose();
    this.table.dispose();
    this.points.geometry.dispose();
    this.points.material.dispose();
    this.resources.forEach((x) => x.dispose());
  }
}
