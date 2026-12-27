import * as T from 'three';
import { common, wave, shader, geometry, v3, rng, uniforms } from './shared';

export const heights = [-4.16, -2.72, -0.4, 2.66, 4.02];
function edges(y: number, opacity: number, color: number) {
  const m = new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  return new T.Line(
    new T.BufferGeometry().setFromPoints([
      v3(-5, y, -5),
      v3(5, y, -5),
      v3(5, y, 5),
      v3(-5, y, 5),
      v3(-5, y, -5),
    ]),
    m,
  );
}
export function tank(strata: T.Group[]) {
  const r = rng(143);
  const sectionEdges: T.Line[] = [];
  for (let j = 0; j < 4; j++) {
    let bottom = heights[j],
      top = heights[j + 1];
    const p: number[] = [],
      ix: number[] = [],
      uv: number[] = [];
    let segments = 148;
    for (let wall = 0; wall < 4; wall++) {
      let corners = [
          [-5, -5],
          [-5, 5],
          [5, 5],
          [5, -5],
        ],
        a = corners[wall],
        b = corners[(wall + 1) % 4],
        base = p.length / 3;
      for (let i = 0; i <= segments; i++) {
        let f = i / segments;
        for (let k = 0; k < 2; k++) {
          p.push(
            T.MathUtils.lerp(a[0], b[0], f),
            k ? top : bottom,
            T.MathUtils.lerp(a[1], b[1], f),
          );
          uv.push(f, k);
        }
        if (i < segments) {
          let k = base + i * 2;
          ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        }
      }
    }
    const mat = shader(
      common +
        wave +
        `varying vec3 L,P;varying vec2 U;void main(){vec3 p=position;U=uv;
 if(p.y>4.)p.y+=gerstner(p.xz).y;L=p;vec4 w=modelMatrix*vec4(p,1.);P=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      common +
        wave +
        `uniform float rearPass;varying vec3 L,P;varying vec2 U;void main(){float h=clamp((L.y+4.16)/8.18,0.,1.);float back=rearPass;
 float s=noise3(vec3(L.x*.6+L.y*.21,L.y*.42,L.z*.65)+uTime*.047);vec3 deep=vec3(.009,.13,.17),shallow=vec3(.049,.50,.53);vec3 c=mix(deep,shallow,pow(h,1.45))*(.78+.34*s);
 c=mix(c,vec3(.008,.035,.080)+h*.025,uNight);c=mix(c,c*vec3(1.48,.77,.78),uDusk);
 float border=exp(-max(0.,4.02+gerstner(L.xz).y-L.y)*17.);
 float glint=caustic(L)*smoothstep(.74,1.,h);c+=vec3(.32,.64,.59)*border+.12*glint;
 float alpha=mix(.058,.62,back)+back*.10*h+.22*border+.035*s;
 gl_FragColor=vec4(c,alpha);}`,
      { side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true },
    );
    const sides = geometry(p, ix, undefined, uv);
    mat.side = T.BackSide;
    const back = shader(mat.vertexShader, mat.fragmentShader, {
      transparent: true,
      depthWrite: false,
      side: T.FrontSide,
    });
    mat.uniforms.rearPass = { value: 0 };
    back.uniforms.rearPass = { value: 1 };
    const rear = new T.Mesh(sides, back);
    rear.renderOrder = -12;
    strata[j].add(rear);
    const wallMesh = new T.Mesh(sides, mat);
    wallMesh.renderOrder = 4;
    strata[j].add(wallMesh);
    // Each architectural pane ends in a narrow, 45-degree polished corner.
    const paneP: number[] = [],
      paneI: number[] = [],
      paneUV: number[] = [];
    const glassTop = j === 3 ? 4.22 : top;
    for (let face = 0; face < 4; face++) {
      const a = (face * Math.PI) / 2,
        cs = Math.cos(a),
        sn = Math.sin(a),
        base = paneP.length / 3;
      for (const y of [bottom, glassTop])
        for (const [u, z] of [
          [-4.993, 5.015],
          [4.993, 5.015],
          [5.015, 4.993],
        ]) {
          paneP.push(u * cs - z * sn, y, u * sn + z * cs);
          paneUV.push(u < 0 ? 0 : u > 5 ? 1 : 0.997, y === bottom ? 0 : 1);
        }
      paneI.push(
        base,
        base + 1,
        base + 3,
        base + 3,
        base + 1,
        base + 4,
        base + 1,
        base + 2,
        base + 4,
        base + 4,
        base + 2,
        base + 5,
      );
    }
    const glass = shader(
      common +
        `varying vec2 U;varying vec3 V,N;void main(){U=uv;vec4 w=modelMatrix*vec4(position,1.);V=cameraPosition-w.xyz;N=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
      common +
        `varying vec2 U;varying vec3 V,N;void main(){float fr=pow(1.-abs(dot(normalize(V),normalize(N))),4.);float edge=1.-smoothstep(.0,.002,min(U.x,1.-U.x));gl_FragColor=vec4(.65,.91,.92,(.002+.018*fr+.10*edge)*(1.-.72*uNight));}`,
      { transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true },
    );
    const pane = new T.Mesh(geometry(paneP, paneI, undefined, paneUV), glass);
    pane.renderOrder = 6;
    strata[j].add(pane);
    // Four finely polished vertical bevels meet the flat edge of the wave perimeter.
    const pts: T.Vector3[] = [];
    for (const x of [-5, 5])
      for (const z of [-5, 5]) pts.push(v3(x, bottom, z), v3(x, j === 3 ? 4.22 : top, z));
    strata[j].add(
      new T.LineSegments(
        new T.BufferGeometry().setFromPoints(pts),
        new T.LineBasicMaterial({
          color: 0x92e8e6,
          transparent: true,
          opacity: 0.57,
          depthWrite: false,
        }),
      ),
    );
    if (j > 0) {
      let g = edges(bottom, 0.0, 0x81dedb);
      strata[j].add(g);
      sectionEdges.push(g);
    }
    if (j < 3) {
      let g = edges(top, 0.0, 0x81dedb);
      strata[j].add(g);
      sectionEdges.push(g);
    }
  }
  strata[3].add(edges(4.22, 0.79, 0xbcece5), edges(4.185, 0.31, 0x5da5a5));
  strata[0].add(edges(-4.16, 0.69, 0x81c7bc));
  const topGeo = new T.PlaneGeometry(10, 10, 148, 148).rotateX(-Math.PI / 2);
  const surf = shader(
    common +
      wave +
      `varying vec3 L,P;void main(){vec3 p=gerstner(position.xz);p.y+=4.02;L=p;vec4 w=modelMatrix*vec4(p,1.);P=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    common +
      wave +
      `varying vec3 L,P;
 float fine(vec2 p){float t=uTime*.42;vec2 warp=p+vec2(noise3(vec3(p*.73,t*.17)),noise3(vec3(p*.64+13.,t*.19)))*.73;
 return .010*sin(warp.x*11.+warp.y*7.-t*2.)+.005*sin(warp.y*20.-warp.x*7.+t*2.3)+.003*sin(warp.x*32.+warp.y*14.-t*2.8);}
 float ht(vec2 p){return gerstner(p).y+fine(p);}
 void main(){vec2 q=L.xz;float h=ht(q),e=.024;
 vec3 n=normalize(vec3((h-ht(q+vec2(e,0)))/e,1.,(h-ht(q+vec2(0,e)))/e));
 vec3 v=normalize(cameraPosition-P),refl=reflect(-v,n);
 float f=pow(1.-abs(dot(n,v)),3.);
 float cloud=noise3(vec3(q*.41,uTime*.056));
 vec3 c=mix(vec3(.012,.23,.27),vec3(.085,.49,.48),.17+.48*f+.35*cloud);
 float sky=smoothstep(-.16,.72,refl.y);
 c+=vec3(.08,.15,.135)*sky;
 vec3 sun=normalize(vec3(-.41,.39,-.78));
 float alignment=dot(refl,sun);
 float spec=pow(max(0.,alignment),71.);
 float skyPatch=noise3(vec3(refl*4.+vec3(.4,0.,0.)));
 float silk=smoothstep(.38,.81,skyPatch)*pow(max(0.,alignment),8.);
 float crest=smoothstep(.135,.19,h)*(.32+.68*cloud);
 c+=vec3(.89,.94,.83)*(spec*.80+silk*.43)+vec3(.34,.49,.44)*crest*.48;
 c=mix(c,c*vec3(1.45,.70,.70)+spec*.24*vec3(1.,.42,.23),uDusk);c=mix(c,c*.075+spec*.22*vec3(.14,.46,.61),uNight);
 gl_FragColor=vec4(c,.69+.23*f+.07*spec);}`,
    { transparent: true, side: T.DoubleSide, depthWrite: false },
  );
  const surface = new T.Mesh(topGeo, surf);
  surface.renderOrder = 5;
  strata[3].add(surface);
  // Shafts keep their local texture coordinates across the four moving axial slices.
  for (let layer = 0; layer < 4; layer++) {
    const pp: number[] = [],
      id: number[] = [],
      uv: number[] = [],
      colors: number[] = [];
    const rand = rng(198);
    for (let i = 0; i < 21; i++) {
      let x = -4.65 + rand() * 8.3,
        z = -4.9 + rand() * 8.15,
        w = 0.19 + rand() * 0.66,
        alpha = 0.42 + rand() * 0.57;
      const base = pp.length / 3;
      for (let k = 0; k < 2; k++) {
        let y = k ? heights[layer + 1] - (layer === 3 ? 0.07 : 0) : heights[layer],
          d = 4.02 - y,
          b = w * (1 + d * 0.095);
        for (const s of [-1, 1]) {
          pp.push(x + d * 0.27 + s * b, y, z + d * 0.08 + s * 0.05);
          uv.push(s < 0 ? 0 : 1, (y + 4.16) / 8.18);
          colors.push(alpha, i, 0.0);
        }
      }
      id.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
    const rays = shader(
      common +
        `varying vec2 U;varying vec2 F;varying vec3 L;void main(){L=position;F=color.xy;U=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      common +
        `varying vec2 U,F;varying vec3 L;void main(){if(max(abs(L.x),abs(L.z))>4.96)discard;float edge=pow(sin(3.14159*U.x),1.9);float a=edge*pow(U.y+.01,1.12)*F.x*(.65+.35*sin(F.y*9.3+uTime*.49))*(.64+.36*noise3(vec3(U.x*6.,U.y*2.,uTime*.23)));
 gl_FragColor=vec4(mix(vec3(.43,.94,.87),vec3(1.,.64,.42),uDusk),a*.155*(1.-.98*uNight));}`,
      {
        transparent: true,
        vertexColors: true,
        side: T.DoubleSide,
        depthWrite: false,
        blending: T.AdditiveBlending,
        forceSinglePass: true,
      },
    );
    strata[layer].add(new T.Mesh(geometry(pp, id, colors, uv), rays));
  }
  for (let j = 0; j < 4; j++) {
    const arr: number[] = [],
      sizes: number[] = [];
    for (let i = 0; i < 147; i++) {
      arr.push(
        (r() - 0.5) * 9.77,
        heights[j] + r() * (heights[j + 1] - heights[j]),
        (r() - 0.5) * 9.77,
      );
      sizes.push(0.27 + r() ** 3 * 1.5);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
    g.setAttribute('size', new T.Float32BufferAttribute(sizes, 1));
    const m = shader(
      common +
        `attribute float size;varying float S;varying vec3 P;void main(){vec3 p=position;p.x+=.068*sin(uTime*.32+p.y*2.);p.y+=.092*sin(uTime*.42+p.z*4.);S=size;vec4 w=modelMatrix*vec4(p,1.);P=w.xyz;vec4 mv=viewMatrix*w;gl_Position=projectionMatrix*mv;gl_PointSize=clamp(size*37./-mv.z,1.,4.5);}`,
      common +
        `varying float S;varying vec3 P;void main(){float a=1.-smoothstep(.05,.5,distance(gl_PointCoord,vec2(.5)));gl_FragColor=vec4(.51,.94,.90,a*(.22+S*.25+pulse(P)*.5));}`,
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
    );
    strata[j].add(new T.Points(g, m));
  }
  return (amount: number) =>
    sectionEdges.forEach((e) => ((e.material as T.LineBasicMaterial).opacity = amount * 0.55));
}
function slab(width: number, depth: number, h: number, corner: number) {
  const x = width / 2,
    z = depth / 2,
    outline = [
      [-x + corner, -z],
      [x - corner, -z],
      [x, -z + corner],
      [x, z - corner],
      [x - corner, z],
      [-x + corner, z],
      [-x, z - corner],
      [-x, -z + corner],
    ];
  const pp: number[] = [],
    id: number[] = [];
  for (let tier = 0; tier < 4; tier++) {
    let f = [0.986, 1, 1, 0.987][tier],
      y = [-h / 2, -h / 2 + 0.035, h / 2 - 0.035, h / 2][tier];
    for (let i = 0; i < 8; i++) {
      pp.push(outline[i][0] * f, y, outline[i][1] * f);
      const k = tier * 8 + i,
        n = tier * 8 + ((i + 1) % 8);
      if (tier < 3) id.push(k, k + 8, n, k + 8, n + 8, n);
      if (tier === 3 && i > 1) id.push(24, 24 + i, 24 + i - 1);
    }
  }
  return geometry(pp, id).toNonIndexed();
}
export function pedestal() {
  const root = new T.Group();
  const stone = shader(
    common +
      `varying vec3 L,N;void main(){L=position;N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    common +
      `varying vec3 L,N;void main(){float grain=noise3(L*vec3(3.,47.,91.))*.55+noise3(L*vec3(31.,103.,12.))*.45;float facet=.5+.5*dot(normalize(N),normalize(vec3(-.2,1.,.6)));
 vec3 c=vec3(.056,.091,.104)*(.55+facet*.8+grain*.38);c+=vec3(.024,.037,.032)*smoothstep(.62,.83,noise3(L*2.1));gl_FragColor=vec4(c*(1.-.5*uNight),1.);}`,
    { side: T.DoubleSide },
  );
  for (const [w, h, y] of [
    [10.25, 0.12, -4.25],
    [10.6, 0.12, -4.6],
    [10.84, 0.42, -4.84],
    [10.42, 0.15, -5.115],
    [9.94, 0.21, -5.28],
  ]) {
    let geo = slab(w, w, h, 0.16);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, stone);
    mesh.position.y = y;
    root.add(mesh);
  }
  const light = new T.MeshBasicMaterial({ color: 0x539997 });
  const seam = new T.Mesh(slab(10.63, 10.63, 0.022, 0.16), light);
  seam.position.y = -4.665;
  root.add(seam);
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#647773';
  ctx.fillRect(0, 0, 768, 96);
  ctx.fillStyle = '#101a1c';
  ctx.fillRect(4, 4, 760, 88);
  ctx.fillStyle = '#bcc8bd';
  ctx.font = 'bold 37px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('P E L A G I C   /   0 0 1', 384, 61);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const plaque = new T.Mesh(
    new T.PlaneGeometry(2.18, 0.269),
    new T.MeshBasicMaterial({ map: tex }),
  );
  plaque.position.set(0, -4.85, 5.425);
  root.add(plaque);
  return root;
}

export function bubbles(count: number, vent: boolean) {
  const p: number[] = [],
    r = rng(vent ? 155 : 71);
  for (let i = 0; i < count; i++) p.push(r(), r(), r());
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  const m = shader(
    common +
      `varying float A,B;void main(){B=step(.77,position.z);float k=fract(position.x+uTime*${vent ? '.117' : '.18'});float a=position.y*6.283;vec3 p=${vent ? 'vec3(cos(a)*(.035+k*.23)+.12*k*sin(k*9.+uTime*.4),k*2.23,sin(a)*(.036+k*.18))' : 'vec3(2.9+k*1.30+cos(a)*.19,.24+k*1.18+.14*sin(a),sin(a)*.29+k*.18)'};A=sin(3.14159*k);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((.40+position.z*2.1)*45./-mv.z,1.,6.);}`,
    `varying float A,B;void main(){vec2 c=gl_PointCoord-.5;float d=length(c);float edge=(d-.33)*9.;float ring=exp(-edge*edge);gl_FragColor=vec4(mix(vec3(.55,.90,.94),vec3(.18,1.,.89),B),A*(.49*ring+.27*exp(-length(c+vec2(.12,.12))*7.)+B*.7*exp(-d*d*21.)));}`,
    { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
  );
  const o = new T.Points(g, m);
  o.frustumCulled = false;
  return o;
}
export function sonarMesh() {
  const m = shader(
    common +
      `varying vec3 N,P;void main(){vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;N=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    common +
      `varying vec3 N,P;void main(){float rim=pow(1.-abs(dot(normalize(N),normalize(cameraPosition-P))),3.5);float grids=pow(.5+.5*sin(P.y*40.),22.);gl_FragColor=vec4(.30,1.,.88,(rim*.38+.017+grids*.024)*(1.-smoothstep(uReach*.70,uReach,uRadius)));}`,
    { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
  );
  const mesh = new T.Mesh(new T.SphereGeometry(1, 72, 48), m);
  mesh.visible = false;
  return mesh;
}
