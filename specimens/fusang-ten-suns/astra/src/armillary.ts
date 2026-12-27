import * as THREE from 'three';

type M = THREE.Material;
type P = THREE.Vector3;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), tau = 2 * Math.PI;
const polar = (a: number, r: number, y: number) => V(Math.cos(a) * r, y, Math.sin(a) * r);
const yaw = (a: number) => new THREE.Quaternion().setFromAxisAngle(Y, a);

// Bake each independently moving assembly into a small set of material batches.
class Assembly {
  private parts = new Map<M, { pos: number[], nor: number[], uv: number[], ix: number[] }>();
  private cube = new THREE.BoxGeometry();
  private beadMesh = new THREE.OctahedronGeometry(1, 0);
  private pieces = new Map<string, THREE.CylinderGeometry>();
  private add(m: M, g: THREE.BufferGeometry, p = V(), q = new THREE.Quaternion(), size = V(1, 1, 1)) {
    if (!this.parts.has(m)) this.parts.set(m, { pos: [], nor: [], uv: [], ix: [] });
    const b = this.parts.get(m)!, off = b.pos.length / 3;
    const {position, normal, uv} = g.attributes;
    const v = V();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).multiply(size).applyQuaternion(q).add(p);
      b.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).divide(size).applyQuaternion(q).normalize();
      b.nor.push(v.x, v.y, v.z);
      b.uv.push(uv.getX(i), uv.getY(i));
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) b.ix.push(g.index.getX(i) + off);
    } else {
      for (let i = 0; i < position.count; i++) b.ix.push(i + off);
    }
  }
  block(m: M, p: P, w: number, h: number, d: number, a = 0) {
    this.add(m, this.cube, p, yaw(a), V(w, h, d));
  }
  bead(m: M, p: P, r: number, h = r) {
    this.add(m, this.beadMesh, p, undefined, V(r, h, r));
  }
  pole(m: M, a: P, b: P, bottom: number, top = bottom, sides = 5, capped = false) {
    const v = b.clone().sub(a), len = v.length();
    if (len < 1e-6) return;
    const key = [bottom, top, sides, capped].join('/');
    if (!this.pieces.has(key)) this.pieces.set(key, new THREE.CylinderGeometry(top, bottom, 1, sides, 1, !capped));
    this.add(m, this.pieces.get(key)!, a.clone().lerp(b, .5), new THREE.Quaternion().setFromUnitVectors(Y, v.normalize()), V(1, len, 1));
  }
  band(m: M, y: number, rb: number, rt: number, h: number, sides: number) {
    this.pole(m, V(0, y - h / 2, 0), V(0, y + h / 2, 0), rb, rt, sides, true);
  }
  sheet(m: M, u: number, v: number, at: (x: number, y: number) => P, reverse = false) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= v; j++) for (let i = 0; i <= u; i++) {
      const p = at(i/u, j/v);
      pos.push(p.x, p.y, p.z); uv.push(i/u, j/v);
      if (i && j) {
        const a = j * (u + 1) + i, b = a - u - 1;
        if (reverse) idx.push(b - 1, a, b, b - 1, a - 1, a);
        else idx.push(b - 1, b, a, b - 1, a, a - 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.add(m, g);
  }
  // Full section: the reverse faces remain visible from inside the armillary.
  hoop(m: M, r: number, y: number, h: number, w: number, n = 144) {
    for (const s of [-1, 1]) {
      this.sheet(m, n, 1, (u,v) => polar(tau*u, r+s*w/2, y+(v-.5)*h), s > 0);
      this.sheet(m, n, 1, (u,v) => polar(tau*u, r+(v-.5)*w, y+s*h/2), s < 0);
    }
  }
  finish(parent: THREE.Object3D) {
    const group = new THREE.Group();
    for (const [material, data] of this.parts) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(data.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      geo.setIndex(data.ix);
      const mesh = new THREE.Mesh(geo, material);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    parent.add(group);
    return group;
  }
}

export function createArmillary(scene: THREE.Scene, metal: THREE.MeshStandardMaterial, gold: THREE.MeshStandardMaterial) {
  const material = (color: number, metalness: number, roughness: number, emissive = 0) =>
    new THREE.MeshStandardMaterial({color, metalness, roughness, emissive});
  const tile = material(0x204146, .4, .35, 0x041211);
  const cinnabar = material(0xa93f25, .24, .5, 0x2a0701);
  const slate = material(0x485358, .18, .77);
  const rock = material(0x223037, .11, .84);
  const gilt = material(0xd69a41, .64, .32, 0x693807);
  const inlay = new THREE.MeshBasicMaterial();
  const fire = new THREE.MeshBasicMaterial();
  const windowLight = new THREE.MeshBasicMaterial();

  function circle(radius: number, index: number) {
    const b = new Assembly();
    const main = index === 0;
    const h = main ? .348 : index === 1 ? .208 : .138;
    const w = main ? .19 : .129;
    b.hoop(metal, radius, 0, h, w);
    for (const s of [-1, 1]) {
      b.hoop(gilt, radius, s * h / 2, main ? .055 : .036, w + .054);
      if (main) b.hoop(inlay, radius + w/2 + .027, s * h / 2, .018, .012);
    }
    const r = radius + w / 2 + .008;
    // Astronomical divisions, large and small. Eight raised trigrams span the broad belt.
    const n = main ? 240 : 144;
    for (let i = 0; i < n; i++) {
      const a = tau * i / n;
      const major = i % 6 === 0;
      if (main && Math.min(i % 30, 30 - i % 30) < 3) continue;
      b.block(major ? inlay : gilt, polar(a, r, major ? 0 : -h * .18), major ? .065 : .034, (major ? .78 : .4)*h, .018, Math.PI/2-a);
      if (major) b.block(inlay, polar(a, radius, h/2 + .032), .055, .012, w, Math.PI/2-a);
      if (main && i%6 === 3) b.bead(inlay,polar(a,r+.012,h*.163),.037,.052);
    }
    if (main) {
      b.hoop(inlay, radius - w/2 - .005, -.034, .018, .016);
      for (let i = 0; i < 8; i++) {
        const a = tau * i / 8;
        for (let k = 0; k < 3; k++) {
          const split = (i >> k) & 1;
          for (const s of (split ? [-1, 1] : [0])) {
            const ang = a + s * .121/r;
            b.block(inlay, polar(ang, r + .004, (k - 1)*.088), split ? .187 : .425, .048, .02, Math.PI/2-ang);
          }
        }
        for (const s of [-1, 1]) {
          const ang = a + s * .058;
          b.block(gold, polar(ang, radius, 0), .071, h+.12, w+.11, Math.PI/2-ang);
          b.bead(fire, polar(ang, r+.06, 0), .067, .114);
        }
      }
    }

    // A second, fine wire orbit with eight little star bearings.
    const orbit = radius + (main ? .38 : .23);
    b.hoop(inlay, orbit, .01, .023, .023);
    for (let i = 0; i < 8; i++) {
      const a = tau*(i + .5)/8;
      b.pole(gold, polar(a, r, 0), polar(a, orbit + .058, 0), .043, .018);
      b.bead(gilt, polar(a, orbit, 0), .096, .151);
      b.bead(fire, polar(a, orbit+.052, 0), .059, .086);
    }
    // Solar compass roses, with cast bronze centres and chased gold edges.
    for (let i = 0; i < (main ? 4 : 2); i++) {
      const a = tau*i/(main ? 4 : 2) + Math.PI/2 + (main ? -.23 : .12);
      const d = main ? .428 : .247;
      const radial = polar(a, 1, 0), tangent = polar(a+Math.PI/2, 1, 0);
      const marker = (ang: number, distance: number, offset: number) =>
        radial.clone().multiplyScalar(r+offset).addScaledVector(tangent, Math.cos(ang)*distance).addScaledVector(Y, Math.sin(ang)*distance);
      b.pole(gold, polar(a, r-.174, 0), polar(a, r+.065, 0), d*.88, d, 16, true);
      b.pole(tile, polar(a, r+.066, 0), polar(a, r+.082, 0), d*.84, d*.84, 20, true);
      for (let k=0; k<16; k++) {
        const ang = tau*k/16;
        b.pole(k % 4 ? gilt : inlay, marker(ang, .37*d, .085), marker(ang, (k%4 ? .76 : 1.35)*d, .095), .026, .009, 4);
        if (main && k % 2 === 1) b.bead(inlay,marker(ang,d*.83,.099),.023,.023);
      }
      b.bead(fire, polar(a, r+.1, 0), .31*d, .46*d);
    }
    return b.finish(scene);
  }
  const rings = [circle(6.28, 0), circle(5.48, 1), circle(7.14, 2)];
  rings.forEach((r, i) => {
    r.name = ['Equatorial calendar', 'Lunar passage', 'Heavenly equator'][i];
    r.position.y = [11.67, 11.82, 11.6][i];
  });

  function terrace(b: Assembly, seed: number) {
    // Hanging basalt, cut with a gold stepped lotus socle.
    let state = seed;
    const random = () => ((state = Math.imul(state,1664525) + 1013904223 >>> 0) / 4294967296);
    for (let i = 0; i < 23; i++) {
      const a = i*2.399963, r = .92 * Math.sqrt(i/23);
      const length = (.9 + random()*.9) * (1.45 - r);
      const pt = polar(a, r * .8, -length-.27);
      b.pole(i%3 ? rock : slate, pt, polar(a, r, -.23), .018, .215 + random()*.218, 5, true);
      if (i % 4 === 1) {
        b.bead(rock, polar(a, r+.12, -length-.55-random()*.3), .108, .165);
      }
    }
    b.band(metal, -.493, .54, .97, .23, 8);
    b.band(gilt, -.402, .945, 1.04, .054, 8);
    b.band(tile, -.32, 1.07, 1.27, .14, 8);
    b.band(inlay, -.277, 1.238, 1.261, .022, 8);
    b.band(slate, -.166, 1.278, 1.414, .185, 8);
    b.band(gold, -.087, 1.434, 1.412, .054, 8);
    b.band(slate, -.036, 1.422, 1.35, .077, 8);
    b.band(gilt, .012, .927, .88, .053, 8);
    b.band(slate, .06, .897, .88, .065, 8);
    for (let i=0; i<16; i++) {
      const a = i*tau/16;
      const r = i%2 ? 1.18 : 1.274;
      b.pole(metal, polar(a, r, -.02), polar(a, r, .31), .045, .03, 4);
      b.bead(gilt, polar(a, r, .31), .066, .075);
      if (i%4 !== 0 && i%4 !== 3) {
        for (const y of [.122,.256]) b.pole(gilt, polar(a, r, y), polar(a+tau/16, i%2?1.274:1.18, y), .018, .018, 4);
      }
      if (i%2===0) {
        const t = -.62 - (i%4 ? .61 : .27) - random()*.39;
        b.pole(gilt, polar(a, 1.296, -.14), polar(a, 1.296, t), .016, .016, 4);
        b.bead(gold, polar(a,1.296,t+.09), .049);
        b.bead(fire, polar(a,1.296,t), .067, .123);
        b.pole(cinnabar, polar(a,1.296,t-.24), polar(a,1.296,t-.06),.018,.032,4);
        const garland = (s:number) => polar(a+s*tau/8,1.28,-.186-.39*4*s*(1-s));
        for (let j=0;j<8;j++) b.pole(gilt, garland(j/8), garland((j+1)/8), .013, .013, 4);
        b.bead(inlay,garland(.5),.043,.073);
        if (i%4 === 2) {
          b.bead(fire,polar(a,r,.421),.065,.096);
          b.bead(gilt,polar(a,r,.51),.106,.05);
        }
      }
    }
  }

  function pagoda(b: Assembly) {
    for (let i=0; i<3; i++) {
      const y = [.97, 1.82, 2.55][i];
      const lower = [.089, 1.393, 2.184][i];
      const half = [.538, .438, .318][i];
      const width = [1.28, 1.02, .782][i];
      const rise = [.496, .422, .49][i];
      const top = [.462, .331, .08][i];
      const wall = half * .9;
      const ht = y - lower;
      b.block(windowLight, V(0, lower + ht/2, 0), wall*2, ht*.91, wall*2);
      b.block(cinnabar, V(0, lower+.066, 0), half*2.17, .127, half*2.17);
      b.block(gilt, V(0, lower+.115, 0), half*2.197, .027, half*2.197);
      b.block(cinnabar, V(0, y-.075, 0), half*2.47, .162, half*2.47);
      for (let side=0; side<4; side++) {
        const a = Math.PI/2*side;
        const point = (x: number, height: number, z: number) => V(x,height,z).applyAxisAngle(Y,a);
        const post = point(half, lower + ht/2, half);
        b.block(cinnabar, post, .094, ht+.018, .094);
        for (const y1 of [lower+.13,y-.158]) b.block(gilt, point(half,y1,half),.116,.044,.116);
        for (let j=-3; j<=3; j++) {
          b.block(cinnabar, point(j*wall/4,lower+ht/2,wall+.01), j%2 ? .016 : .035,ht,.037,a);
        }
        b.block(cinnabar,point(0,y-.209,wall+.027),half*2,.029,.04,a);
        b.block(gilt, point(0,y-.097,half*1.26),half*2.74,.032,.042,a);
        for (let s=-1;s<=1;s++) {
          const x = half*s;
          b.pole(cinnabar,point(x,y-.19,half),point(x*1.54,y,width*.9),.055,.046,4,true);
          b.block(gilt, point(x,y-.042,half*1.387), .265,.064,.118,a);
        }
        // Loft the eave from a swept corner to a square ridge. Each face has a
        // concave pitch, its own vermilion soffit and raised ribs at the hips.
        const roof = (u:number,t:number,dy=0) => {
          const r = width + (top-width)*t;
          const h = rise * Math.pow(t,1.58) + width*.221*Math.pow(Math.abs(u),3.4)*Math.pow(1-t,2.12);
          return point(u*r, y+h+dy, r);
        };
        b.sheet(tile,14,6,(u,t)=>roof(2*u-1,t));
        b.sheet(cinnabar,8,3,(u,t)=>roof(2*u-1,t,-.056), true);
        b.sheet(gilt,18,1,(u,t)=>roof(2*u-1,0,-.06+.073*t));
        for (let j=0; j<=5; j++) {
          const u = j/3 - 1;
          for (let n=0;n<6;n++) {
            const s = j ? .011 : .034;
            b.pole(j ? metal : gold,roof(u,n/6,.01),roof(u,(n+1)/6,.01),s,s,4);
          }
        }
        const corner = roof(-1,0,.027);
        const hook = corner.clone().add(point(-.106,.087,.106));
        b.pole(gold,corner,hook,.045,.025,5);
        b.pole(gilt,hook,hook.clone().add(V(0,.142,0)),.03,.002,5);
        b.bead(fire,hook,.045,.069);
        b.pole(gilt,hook,corner.clone().add(point(-.18,.114,.18)),.035,.009,4);
        b.pole(gilt,roof(-1,.135,.02),roof(-1,.135,.131),.046,.004,5);
        const drop = .32 + .055*(2-i);
        const lantern = corner.clone().add(V(0,-drop,0));
        b.pole(gilt,corner,lantern,.009,.009,4);
        b.bead(gold,lantern.clone().add(V(0,.079,0)),.087,.041);
        b.pole(fire,lantern.clone().add(V(0,-.082,0)),lantern.clone().add(V(0,.082,0)),.054,.066,7);
        b.bead(gold,lantern.clone().add(V(0,-.085,0)),.075,.036);
        b.pole(cinnabar,lantern.clone().add(V(0,-.264,0)),lantern.clone().add(V(0,-.092,0)),.02,.013,4);
      }
    }
    b.band(gilt,3.083,.164,.072,.126,8);
    b.band(gold,3.21,.059,.025,.42,8);
    for (let i=0;i<4;i++) b.band(gilt,3.153+i*.074,.128-i*.016,.097-i*.016,.037,8);
    for (let k=0; k<8; k++) {
      const a = tau*k/8;
      b.pole(gilt,polar(a,.058,3.048),polar(a,.184,3.188),.046,.006,5);
      b.bead(inlay,polar(a,.103,3.166),.026,.04);
    }
    b.bead(fire,V(0,3.469,0),.078,.097);
    b.band(gold,3.591,.036,.001,.244,6);
  }
  function altar(x:number,y:number,z:number, scale:number, angle:number, seed:number) {
    const b = new Assembly();
    terrace(b,seed);
    pagoda(b);
    const g = b.finish(scene);
    g.position.set(x,y,z);
    g.rotation.y = angle;
    g.scale.setScalar(scale);
    g.name = 'Cloud altar';
    return g;
  }
  altar(-9.3,5.05,2.2,1.055,-.278,51);
  altar(9.7,4.35,3.28,.876,.35,33);

  function stair(b:Assembly, path: P[], segments:number) {
    const c = new THREE.CatmullRomCurve3(path);
    const point = (i:number, side:number, y:number) => {
      const t = i / segments, d = c.getTangentAt(t);
      return c.getPointAt(t).addScaledVector(V(-d.z,0,d.x).normalize(),side).add(V(0,y,0));
    };
    const increment = c.getLength()/segments;
    for(let k=0;k<segments;k++) {
      const dir = c.getTangentAt(k/segments);
      const angle = Math.atan2(-dir.z,dir.x);
      b.block(k%6 ? slate : metal,point(k,0,-.079),increment*1.21,.149,.785,angle);
      if (k%3===0) b.block(gilt,point(k,0,-.118),increment*1.245,.042,.848,angle);
    }
    for (const side of [-.36, .36]) {
      for(let k=0;k<segments;k++) {
        b.pole(metal,point(k,side,-.15),point(k+1,side,-.15),.052,.052,5);
        b.pole(gilt,point(k,side,-.185),point(k+1,side,-.185),.019,.019,4);
      }
      for (let k=0;k<=segments;k+=6) {
        const end = k%12===0;
        const y = end ? .61 : .406;
        b.pole(metal,point(k,side,-.24),point(k,side,y),.042,.029,4);
        b.bead(gilt,point(k,side,y),.07,.062);
        if(end) {
          b.bead(fire,point(k,side,y+.112),.072,.13);
          b.bead(gold,point(k,side,y+.22),.106,.048);
          b.bead(gilt,point(k,side,y+.28),.034,.057);
        }
        if (k===segments) break;
        for (const offset of [.195,.37]) {
          const p = (n:number) => point(k+n,side,offset - Math.sin(n*Math.PI/6)*.089);
          for (let j=0;j<6;j++) b.pole(gold,p(j),p(j+1),.017,.017,4);
        }
        if (end) {
          const chain = (n:number) => point(k+n,side,-.205 - .65*4*(n/12)*(1-n/12));
          for (let j=0;j<12;j++) {
            b.pole(gilt,chain(j),chain(j+1),.021,.021,5);
            if (j%3===0 && j>0) {
              b.pole(gold,chain(j),point(k+j,side,-.156),.011,.011,4);
              b.bead(inlay,chain(j),.035,.056);
            }
          }
          const pendant = chain(6).add(V(0,-.163,0));
          b.pole(gilt,chain(6),pendant,.016,.016,4);
          b.bead(gold,pendant,.086,.126);
          b.bead(fire,pendant.clone().add(V(0,-.071,0)),.061,.133);
        }
      }
    }
  }
  const steps = new Assembly();
  stair(steps, [V(-8.24,5.06,2.51),V(-6.56,5.173,3.424),V(-4.59,5.715,3.69),V(-2.906,7.021,2.914),V(-1.764,8.189,1.483),V(-.76,8.45,.349)], 48);
  stair(steps, [V(8.806,4.365,3.606),V(7.063,4.537,4.031),V(5.251,5.424,3.979),V(3.687,6.978,3.251),V(2.339,8.116,1.964),V(1.051,8.489,.469)], 48);
  steps.finish(scene).name='Suspended causeways';

  return (time: number, mood: number) => {
    const eclipse = mood===1, night = mood===2;
    inlay.color.setRGB(...(night ? [1.25,2.178,2.7] : eclipse ? [3.65,.638,.11] : [2.939,1.331,.294]) as [number,number,number]);
    fire.color.setRGB(5.3, (night ? 2.4 : 1.51) + Math.sin(3.6*time)*.106, night ? .812 : .168);
    windowLight.color.setRGB(2.467, eclipse ? .496 : .97, .124);
    rings[0].rotation.set(.264 + .063*Math.sin(time*.123), time*.03, -.196+.047*Math.sin(time*.078),'ZXY');
    rings[1].rotation.set(-.22 + .096*Math.sin(time*.081), -time*.053, .528+.11*Math.sin(time*.134),'ZXY');
    rings[2].rotation.set(-.351 + .124*Math.sin(time*.07), time*.042, .126+.087*Math.sin(time*.098),'ZXY');
  };
}
