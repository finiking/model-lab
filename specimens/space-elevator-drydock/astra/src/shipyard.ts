import * as T from 'three';
import { Parts, Mats, TAU, V, group, cylinder, globe, cube, random, smooth } from './core';
type Section = [
    number,
    number,
    number,
    number,
    number?
]; // longitudinal position, deck center, half-height, half-beam
const contour = [[-.59, -.93], [.32, -1], [.79, -.79], [1, -.40], [1, .40], [.79, .79], [.32, 1], [-.59, .93], [-1, .48], [-1, -.48]];

function armorLoft(parent: T.Group, m: T.Material, sections: Section[], offset: V = [0, 0, 0], paint = 1) {
    const pos: number[] = [], uv: number[] = [], tint: number[] = [];
    const xyz = (s: Section, j: number): V => [s[0], s[1] + s[2] * contour[j][0], (s[4] ?? 0) + s[3] * contour[j][1]];
    const vert = (p: V, u: number, w: number, b: number) => { pos.push(...p); uv.push(u, w); tint.push(b, b, b); };
    for (let i = 0; i < sections.length - 1; i++)
        for (let j = 0; j < contour.length; j++) {
            const n = (j + 1) % contour.length, a = xyz(sections[i], j), b = xyz(sections[i], n), c = xyz(sections[i + 1], n), d = xyz(sections[i + 1], j);
            const shade = paint * (j === 0 || j === 6 ? .71 : j === 7 || j === 9 ? .62 : j === 8 ? .54 : .97), u0 = (a[0] + 18) * .14, u1 = (d[0] + 18) * .14, w0 = j * .21;
            vert(a, u0, w0, shade);
            vert(b, u0, w0 + .20, shade);
            vert(c, u1, w0 + .20, shade);
            vert(a, u0, w0, shade);
            vert(c, u1, w0 + .20, shade);
            vert(d, u1, w0, shade);
        }
    for (const k of [0, sections.length - 1])
        for (let j = 1; j < contour.length - 1; j++) {
            const order = k === 0 ? [0, j + 1, j] : [0, j, j + 1];
            for (const n of order)
                vert(xyz(sections[k], n), contour[n][1] * .5 + .5, contour[n][0] * .5 + .5, .75);
        }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
    g.computeVertexNormals();
    const material = m.clone();
    if (material instanceof T.MeshStandardMaterial)
        material.vertexColors = true;
    const mesh = new T.Mesh(g, material);
    mesh.position.set(...offset);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
}
const alongX: V = [0, 0, -Math.PI / 2], endOn: V = [0, Math.PI / 2, 0];

function registration(root: T.Group, side: number) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#c9cdc8';
    ctx.fillRect(0, 0, 768, 128);
    ctx.fillStyle = '#a06432';
    ctx.fillRect(0, 0, 26, 128);
    ctx.fillRect(32, 0, 9, 128);
    ctx.fillStyle = '#26333d';
    ctx.font = 'bold 57px Helvetica';
    ctx.fillText('ARK–01', 62, 76);
    ctx.font = '16px Menlo';
    ctx.fillText('MERIDIAN  /  GENERATION VESSEL', 65, 105);
    ctx.fillRect(407, 25, 2, 77);
    ctx.font = 'bold 20px Menlo';
    ctx.fillText('EQ   /   GEO', 432, 53);
    for (let j = 0; j < 44; j++)
        ctx.fillRect(433 + j * 6, 69, ((j * 17) % 4) + 1, 21);
    ctx.fillStyle = '#566570';
    for (let i = 0; i < 4; i++)
        ctx.fillRect(737, 12 + i * 31, 7, 5);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    const mat = new T.MeshStandardMaterial({ map: tex, metalness: .37, roughness: .53 });
    const panel = new T.Mesh(new T.PlaneGeometry(3.45, .575), mat);
    panel.position.set(-8.10, .11, side * 2.45);
    if (side < 0)
        panel.rotation.y = Math.PI;
    root.add(panel);
}

function radiator(root: T.Group, m: Mats, side: number) {
    const shape = new T.Shape();
    shape.moveTo(4.71, .49);
    shape.lineTo(5.91, 1.12);
    shape.lineTo(9.35, 2.66);
    shape.lineTo(9.63, 2.63);
    shape.lineTo(8.98, 1.38);
    shape.lineTo(9.81, .62);
    shape.lineTo(8.27, .36);
    shape.closePath();
    const g = new T.ExtrudeGeometry(shape, { depth: .12, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 1, curveSegments: 1 });
    const rootFin = group(root);
    rootFin.position.z = side * 1.50;
    rootFin.rotation.x = side * .276;
    const fin = new T.Mesh(g, [m.dark, m.ti]);
    fin.castShadow = fin.receiveShadow = true;
    rootFin.add(fin);
    const q = new Parts(rootFin);
    q.beam(m.white, [5.91, 1.15, .07], [9.37, 2.68, .07], .13, .18);
    q.beam(m.brass, [7.61, 1.58, .13], [9.23, 2.33, .13], .073, .068);
    for (let j = 0; j < 8; j++) {
        const x = 6.28 + j * .32, h = .17 + j * .108;
        q.beam(m.solar, [x, .75, .16], [x + .42, .75 + h, .16], .094, .07);
    }
    q.put(globe, m.red, [9.48, 2.69, .06], [.074, .054, .064]);
    q.finish();
}

export function gantry(root: T.Group, m: Mats) {
    const p = new Parts(root), locks: T.Group[] = [], carriages: T.Group[] = [];
    // Keel dock and two latticed quays run the length of the ship.
    p.box(m.dark, [0, -.52, 0], [24.4, 1.13, 2.40]);
    p.box(m.ti, [0, .03, 0], [25.4, .23, 2.56]);
    p.cyl(m.dark, [0, -1.14, 0], 1.72, .9, 10);
    p.cyl(m.white, [0, -1.61, 0], 1.23, .39, 10);
    p.ring(m.cyan, [0, -1.43, 0], 1.39, .035);
    for (const side of [-1, 1]) {
        const z = side * 3.52;
        p.box(m.dark, [0, -.10, z], [27.8, .71, .77]);
        p.box(m.deck, [0, .31, z], [28.1, .17, .95]);
        p.box(m.brass, [0, .03, z + side * .415], [27.9, .092, .066]);
        p.box(m.ti, [0, -1.09, z], [27.55, .19, .30]);
        for (let i = 0; i < 24; i++) {
            const x = -13.42 + i * 1.15;
            p.beam(m.ti, [x, -.98, z], [x + .96, -.41, z], .11, .12);
            p.beam(m.dark, [x, -.99, z], [x - .23, -.26, z], .14, .16);
            if (i % 3 !== 1)
                p.box(i % 4 === 0 ? m.ice : m.amber, [x, .12, z + side * .408], [.71, .088, .062]);
            if (i % 4 === 1)
                p.box(m.rust, [x, .30, z + side * .44], [.34, .19, .10]);
        }
        const pipeZ = z + side * .51;
        p.beam(m.dark, [-13.41, -.53, pipeZ], [13.47, -.53, pipeZ], .12, .12, true);
        for (let i = 0; i < 10; i++) {
            const x = -12.2 + i * 2.64;
            p.box(m.ti, [x, -.50, pipeZ], [.14, .32, .26]);
            p.box(m.dark, [x, .42, z], [2.05, .06, .24]);
            for (let j = 0; j < 5; j++)
                p.box(m.brass, [x - .47 + j * .21, .46, z + side * .20], [.073, .023, .24], [0, side * .53, 0]);
        }
    }
    // A service trench and transverse walkways leave the underside open to the ocean below.
    for (let i = 0; i < 12; i++) {
        const x = -12.07 + i * 2.18;
        p.box(m.dark, [x, -.87, 0], [.42, .40, 6.3]);
        p.box(m.ti, [x, -.57, 0], [.36, .125, 6.62]);
        for (const s of [-1, 1])
            p.beam(m.brass, [x, -.76, s * 1.23], [x + .75, -.43, s * 3.31], .094, .094);
    }
    const frames = [-10.55, -4.18, 3.13, 9.39];
    for (let k = 0; k < 4; k++) {
        const x = frames[k], high = k === 0 ? -.26 : k === 2 ? .37 : .06;
        p.box(m.dark, [x, -.34, 0], [.81, .59, 8.73]);
        p.box(m.ti, [x, .11, 0], [.71, .34, 8.91]);
        for (const side of [-1, 1]) {
            const yz = [[4.14, .14], [4.69, 1.30], [4.71, 3.85], [4.19, 5.65 + high], [2.56, 7.05 + high], [.86, 7.39 + high], [.13, 7.41 + high]];
            const inner = [[3.68, .51], [4.00, 1.47], [4.08, 3.69], [3.56, 5.30 + high], [2.31, 6.44 + high], [.76, 6.91 + high], [.13, 6.94 + high]];
            for (let j = 0; j < yz.length - 1; j++) {
                const node = (path: number[][], index: number, dx = 0): V => [x + dx, path[index][1], side * path[index][0]];
                for (const dx of [-.21, .21]) {
                    p.beam(j < 2 ? m.dark : m.ti, node(yz, j, dx), node(yz, j + 1, dx), j < 2 ? .20 : .145, j < 2 ? .22 : .14);
                    p.beam(j < 2 ? m.ti : m.brass, node(inner, j, dx), node(inner, j + 1, dx), .11, .12);
                }
                p.beam(m.ti, node(yz, j, -.23), node(yz, j, .23), .16, .17);
                p.beam(m.dark, node(yz, j), node(inner, j + 1), .14, .14);
                if (j < 4)
                    p.beam(m.ti, node(inner, j), node(yz, j + 1), .105, .105);
                if (j === 0 || j === 2 || j === 4) {
                    p.box(j === 2 ? m.white : m.dark, [x, yz[j][1], side * yz[j][0]], [.67, .38, .46]);
                    p.box(j === 2 ? m.ice : m.amber, [x + .35, yz[j][1], side * yz[j][0]], [.052, .13, .34]);
                }
                if (j === 3)
                    p.beam(m.lamp, node(inner, j, .22), node(inner, j + 1, .22), .057, .058);
            }
            p.box(m.white, [x, .60, side * 4.1], [1.05, .63, .97]);
            p.box(m.rust, [x, .97, side * 4.12], [.77, .13, .69]);
            const lock = group(root), q = new Parts(lock);
            lock.position.set(x, 2.04, side * 3.69);
            q.box(m.dark, [0, 0, -side * .31], [.54, .33, .83]);
            q.beam(m.ti, [0, 0, -side * .31], [0, .54, -side * .91], .27, .23);
            q.box(m.rust, [0, .57, -side * .94], [.52, .37, .36]);
            q.box(m.amber, [0, .59, -side * 1.14], [.27, .09, .045]);
            q.finish();
            locks.push(lock);
        }
        p.box(m.dark, [x, 7.35 + high, 0], [.76, .36, 1.16]);
        p.box(m.white, [x, 7.55 + high, 0], [.59, .11, .95]);
        p.put(globe, m.red, [x, 7.71 + high, .13], [.102, .10, .10]);
    }
    p.box(m.dark, [-.49, 5.60, -4.45], [23, .38, .52]);
    p.box(m.brass, [-.49, 6.24, -4.45], [23, .12, .16]);
    for (let i = 0; i < 20; i++) {
        const x = -11.7 + i * 1.14;
        p.beam(m.ti, [x, 5.64, -4.45], [x + .79, 6.20, -4.45], .086, .086);
    }
    // Bridge houses have a continuous glass floor, individual consoles and navigation lamps.
    for (const [x, z, h] of [[-11.57, -3.35, 4.02], [6.19, -3.5, 6.55], [11.7, 3.37, 2.36]]) {
        p.box(m.dark, [x, h * .46, z], [1.02, h * .92, 1.08]);
        p.box(m.white, [x, h - .33, z], [1.91, .67, 1.46]);
        p.box(m.glass, [x, h + .14, z], [2.15, .41, 1.53]);
        p.box(m.ti, [x, h + .44, z], [2.32, .17, 1.68]);
        for (let j = 0; j < 6; j++)
            p.box(m.lamp, [x - .87 + j * .334, h + .13, z + .776], [.19, .115, .037]);
        p.cyl(m.brass, [x - .44, h + 1.09, z], .065, 1.17, 8);
        p.put(globe, m.red, [x - .44, h + 1.70, z], [.087, .087, .087]);
    }
    const receiver: V = [6.38, 9.02, -3.75];
    p.cyl(m.dark, [6.38, 7.41, -3.75], .34, 1.07, 8, [0, 0, 0], .52);
    p.cyl(m.brass, [6.38, 8.21, -3.75], .12, 1.45, 8);
    for (let j = 0; j < 3; j++)
        p.ring(m.gold, [6.38, 7.85 + j * .28, -3.75], .46 - j * .078, .06);
    p.put(globe, m.amber, receiver, [.16, .20, .16]);
    for (let i = 0; i < 3; i++) {
        const crane = group(root), q = new Parts(crane);
        crane.position.set(-7.1 + i * 6.0, 5.73, -3.95);
        q.box(m.rust, [0, .25, 0], [.67, .56, .83]);
        q.beam(m.brass, [0, .55, 0], [0, 1.13, 2.20], .16, .22);
        q.beam(m.ti, [0, .22, .1], [0, 1.03, 1.9], .085, .085);
        q.beam(m.dark, [0, 1.03, 2.10], [0, -.47, 2.10], .052, .052);
        q.box(m.amber, [0, -.56, 2.10], [.18, .14, .17]);
        q.finish();
        carriages.push(crane);
    }
    const rng = random(392);
    for (let j = 0; j < 42; j++) {
        const x = -12.9 + rng() * 25.8, side = j % 2 ? 1 : -1, z = side * (3.13 + rng() * .62);
        p.box(j % 4 === 0 ? m.white : j % 3 === 0 ? m.rust : m.dark, [x, .56 + rng() * .13, z], [.31 + rng() * .48, .22 + rng() * .25, .28 + rng() * .34]);
    }
    p.finish();
    return { receiver, update(t: number, unlatch: number) {
            locks.forEach((q, i) => { const s = i % 2 ? -1 : 1; const side = -s; q.position.z = side * (3.69 + unlatch * .74); q.rotation.x = -side * unlatch * .49; });
            carriages.forEach((q, i) => q.position.x = -7.1 + i * 6 + Math.sin(t * .17 + i) * .72);
        } };
}

function drivePlume(parent: T.Group, y: number, z: number) {
    const u = { uPower: { value: 0 }, uTime: { value: 0 }, uDir: { value: new T.Vector3() }, uSplay: { value: new T.Vector2(y * .22, z * .16) } };
    const mat = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: `uniform float uPower;varying vec3 q;void main(){float len=.53+uPower*5.9;q=vec3((position.x+.5)*len,position.y*1.68,position.z*1.68);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
        fragmentShader: `varying vec3 q;uniform vec3 uDir;uniform vec2 uSplay;uniform float uPower,uTime;
    void main(){float len=.53+uPower*5.9;vec3 rd=normalize(uDir),sgn=vec3(rd.x>=0.?1.:-1.,rd.y>=0.?1.:-1.,rd.z>=0.?1.:-1.);
      vec3 edge=vec3(rd.x>=0.?len:0.,sgn.y*.84,sgn.z*.84);
      vec3 farT=(edge-q)/(sgn*max(abs(rd),vec3(.00001)));float d=max(0.,min(farT.x,min(farT.y,farT.z)));
      if(d<.002)discard;float ds=d/22.;vec3 rgb=vec3(0.);
      for(int i=0;i<22;i++){vec3 pos=q+rd*(float(i)+.5)*ds;float f=clamp(pos.x/max(len,.00001),0.,1.);
        vec2 crossSection=pos.yz-uSplay*f*uPower;float radius=length(crossSection);
        float wave=.5+.5*cos(f*26.-uTime*2.6);
        float width=(.43-.25*f)*(.80+.20*wave);
        float rn=radius/max(width,.00001),core=exp(-rn*rn*2.35),sheath=exp(-abs(rn-.83)*3.4);
        float diamonds=wave*wave*wave*core;
        vec3 tint=mix(vec3(.025,.79,1.47),vec3(.022,.48,1.13),smoothstep(.08,.55,f));
        tint=mix(tint,vec3(1.03,.36,.043),smoothstep(.39,.90,f)*(.60+.40*wave));
        float fade=(1.-smoothstep(.54,1.,f))*(1.-.27*f);
        rgb+=(tint*(core*(.94+.77*wave*wave)+sheath*.23)+vec3(.73,.40,.095)*diamonds*.46)*fade*ds;
      }
      rgb*=.077+uPower*1.21;if(max(rgb.r,max(rgb.g,rgb.b))<.0005)discard;gl_FragColor=vec4(rgb,1.);}` });
    const jet = new T.Mesh(cube, mat);
    jet.position.set(13.67, y, z);
    jet.frustumCulled = false;
    jet.renderOrder = 6;
    parent.add(jet);
    return u;
}

export function starship(root: T.Group, m: Mats) {
    const p = new Parts(root);
    // The forward ceramic shield is divided at the knuckles of the underlying pressure hull.
    armorLoft(root, m.dark, [[-15.85, .20, .15, .13], [-13.2, .12, .74, 1.06], [-9.6, 0, 1.24, 2.06], [-6.5, 0, 1.19, 2.0], [-3.6, -.12, .79, 1.59], [7.2, -.11, .73, 1.70], [10.2, -.2, .74, 2.13]]);
    armorLoft(root, m.white, [[-16.19, .33, .075, .085], [-14.45, .25, .49, .72], [-12.11, .15, .87, 1.51], [-10.18, .13, 1.12, 1.97]]);
    armorLoft(root, m.white, [[-10.06, .13, 1.13, 1.98], [-8.22, .09, 1.27, 2.14], [-7.36, .06, 1.19, 2.04]]);
    armorLoft(root, m.ti, [[-7.28, .06, 1.17, 2.01], [-6.61, .04, 1.11, 1.94]]);
    for (const s of [-1, 1]) {
        armorLoft(root, m.white, [[-14.34, .11, .035, .05], [-11.14, -.02, .33, .51], [-8.28, -.05, .46, .57], [-6.5, -.13, .24, .31]], [-.02, 0, s * 1.28]);
        armorLoft(root, m.ti, [[-15.13, .14, .08, .09, s * .49], [-12.2, .06, .23, .47, s * 1.14], [-8.80, -.02, .41, .61, s * 1.75], [-6.18, -.13, .39, .67, s * 2.05], [-4.93, -.21, .15, .34, s * 2.3]]);
        armorLoft(root, m.white, [[-14.79, .21, .06, .09, s * .52], [-12.21, .20, .23, .47, s * 1.16], [-8.94, .13, .34, .63, s * 1.78], [-6.43, .02, .32, .64, s * 2.05], [-5.11, -.14, .13, .31, s * 2.28]]);
        p.beam(m.dark, [-12.9, .12, s * 1.53], [-8.62, .02, s * 2.40], .10, .13);
        p.box(m.dark, [-8.10, .11, s * 2.38], [3.57, .65, .11]);
        registration(root, s);
        p.beam(m.brass, [-13.3, .46, s * 1.1], [-9.54, .59, s * 1.91], .073, .083);
        for (let j = 0; j < 4; j++)
            p.box(m.rust, [-6.98 + j * .21, .36, s * 2.34], [.13, .052, .33], [.08, 0, .12]);
        radiator(root, m, s);
        p.beam(m.glass, [-13.94, .49, s * .75], [-10.25, .79, s * 1.44], .18, .20);
        p.beam(m.ice, [-13.66, .52, s * .84], [-10.51, .81, s * 1.42], .046, .052);
        p.beam(m.brass, [-12.0, -.49, s * 1.32], [-7.51, -.54, s * 1.86], .13, .12);
        for (let j = 0; j < 12; j++)
            p.box(j % 4 === 0 ? m.cyan : m.lamp, [-11.75 + j * .35, .26, s * (1.58 + Math.min(j * .057, .5))], [.17, .10, .065]);
    }
    armorLoft(root, m.dark, [[-8.04, .87, .21, .59], [-5.9, 1.34, .31, .72], [4.18, 1.31, .29, .74], [7.24, .94, .23, .62]]);
    armorLoft(root, m.solar, [[-14.4, .74, .035, .12], [-12.17, 1.01, .052, .36], [-10.31, 1.28, .052, .51], [-8.45, 1.38, .049, .49]]);
    for (let j = 0; j < 13; j++) {
        const x = -6.25 + j * .82;
        p.box(j % 4 === 1 ? m.brass : m.white, [x, 1.55, 0], [.64, .21, 1.20]);
        for (const s of [-1, 1])
            p.beam(m.ti, [x - .17, 1.4, s * .51], [x + .24, .83, s * 1.43], .106, .11);
    }
    for (const s of [-1, 1]) {
        const z = s * 1.13;
        p.cyl(m.black, [-.91, -.03, z], 1.018, 11.57, 28, alongX);
        for (let j = 0; j < 9; j++) {
            const x = -5.93 + j * 1.18;
            p.cyl(j % 5 === 2 ? m.ti : m.white, [x, -.03, z], 1.04, .94, 24, alongX);
            p.cyl(m.brass, [x - .44, -.03, z], 1.073, .058, 24, alongX);
            p.cyl(m.dark, [x + .44, -.03, z], 1.071, .11, 24, alongX);
            p.cyl(m.glass, [x + .56, -.03, z], 1.048, .115, 24, alongX);
            for (let h = 0; h < 8; h++) {
                const a = h * TAU / 8 + .16;
                p.box(h % 3 === 0 ? m.ice : m.lamp, [x + .56, Math.cos(a) * 1.045 - .03, z + Math.sin(a) * 1.045], [.076, .082, .095]);
            }
            p.box(m.dark, [x, .16, z + s * 1.034], [.64, .23, .051]);
            p.box(m.lamp, [x - .07, .175, z + s * 1.064], [.38, .075, .032]);
            p.box(m.dark, [x, .64, z + s * .81], [.63, .13, .105], [s * -.47, 0, 0]);
            for (let k = 0; k < 3; k++)
                p.box(m.ti, [x - .23 + k * .22, .66, z + s * .86], [.048, .16, .08], [s * -.43, 0, 0]);
        }
        for (let j = 0; j < 3; j++) {
            const x = -4.9 + j * 3.56;
            p.beam(m.dark, [x, -.53, z + s * .92], [x + 2.15, -.53, z + s * .92], .123, .14, true);
            p.beam(m.brass, [x, -.55, z + s * .96], [x + 1.64, -.55, z + s * .96], .058, .065, true);
        }
        armorLoft(root, m.white, [[3.77, .14, .61, .49], [5.92, .18, .77, .76], [8.03, .11, .72, .77], [9.33, -.06, .38, .55]], [0, .15, s * 1.43]);
        p.beam(m.dark, [4.51, -.69, s * 1.57], [10.61, -.85, s * 1.99], .36, .33);
        for (let j = 0; j < 6; j++) {
            const x = 4.95 + j * .75;
            p.cyl(m.dark, [x, .10, s * 1.48], .89, .18, 12, alongX);
            p.beam(m.brass, [x, .81, s * 1.48], [x + .59, -.33, s * 2.02], .10, .11);
        }
    }
    armorLoft(root, m.ti, [[6.3, -.12, .93, 1.66], [8.97, -.07, 1.17, 2.13], [10.67, -.08, 1.04, 2.25]]);
    // Spine equipment, communications whiskers, bridge armor and inset viewing galleries.
    armorLoft(root, m.white, [[-7.52, 1.11, .14, .32], [-5.89, 1.37, .43, .65], [-4.15, 1.40, .45, .70], [-3.64, 1.29, .24, .48]]);
    p.box(m.glass, [-4.96, 1.73, 0], [1.82, .26, 1.31]);
    p.box(m.white, [-5.04, 1.91, 0], [2.03, .14, 1.35]);
    for (let j = 0; j < 6; j++)
        p.box(m.ice, [-5.77 + j * .28, 1.76, .663], [.15, .08, .035]);
    for (let j = 0; j < 3; j++) {
        const x = -1.68 + j * 2.0;
        p.box(m.dark, [x, 1.79, 0], [.61, .32, .68]);
        p.cyl(m.ti, [x, 2.2, 0], .094, .79, 8);
        p.box(m.brass, [x, 2.46, 0], [.10, .13, .98], [.15, 0, 0]);
        p.put(globe, m.red, [x, 2.67, 0], [.056, .071, .056]);
    }
    for (let j = 0; j < 5; j++) {
        const x = 4.85 + j * .80;
        p.box(m.white, [x, 1.17, 0], [.57, .37, 1.07]);
        p.box(m.dark, [x, 1.42, 0], [.49, .11, .85]);
        for (let k = 0; k < 3; k++)
            p.box(m.brass, [x - .18 + k * .18, 1.50, 0], [.069, .055, .67]);
    }
    const jets: ReturnType<typeof drivePlume>[] = [], shock: T.Mesh[][] = [];
    const profile = [new T.Vector2(.37, 0), new T.Vector2(.61, .36), new T.Vector2(.56, .63), new T.Vector2(.44, .96), new T.Vector2(.47, 1.30), new T.Vector2(.665, 1.82), new T.Vector2(.68, 1.91), new T.Vector2(.55, 1.91), new T.Vector2(.36, 1.45), new T.Vector2(.23, 1.17)];
    const bell = new T.LatheGeometry(profile, 28);
    for (let row = 0; row < 2; row++)
        for (let col = 0; col < 3; col++) {
            const y = (row - .5) * 1.25 - .05, z = (col - 1) * 1.36;
            p.cyl(m.black, [10.8, y, z], .615, 2., 16, alongX);
            p.cyl(m.white, [11.34, y, z], .66, .91, 16, alongX, .91);
            p.put(bell, m.dark, [11.79, y, z], [1, 1, 1], alongX);
            for (const [x, r] of [[11.83, .44], [12.12, .64], [12.32, .60], [12.64, .47], [13.14, .52], [13.55, .64], [13.67, .674]]) {
                p.ring(x === 13.67 ? m.ti : m.brass, [x, y, z], r, .07, endOn, 28);
            }
            p.cyl(m.cyan, [13.21, y, z], .36, .052, 24, alongX);
            p.ring(m.cyan, [13.59, y, z], .548, .075, endOn, 28);
            p.cyl(m.ice, [13.32, y, z], .18, .16, 16, alongX);
            jets.push(drivePlume(root, y, z));
            const rings: T.Mesh[] = [];
            for (let k = 0; k < 3; k++) {
                const mat = new T.MeshBasicMaterial({ color: new T.Color(k === 1 ? 0xffbd68 : 0x7de2ff).multiplyScalar(1.7), transparent: true, depthWrite: false, blending: T.AdditiveBlending });
                const h = new T.Mesh(new T.TorusGeometry(1, .029, 6, 36), mat);
                h.rotation.y = Math.PI / 2;
                h.position.set(13.7, y, z);
                root.add(h);
                rings.push(h);
            }
            shock.push(rings);
        }
    p.finish();
    const inverseRotation = new T.Quaternion(), localDir = new T.Vector3();
    return (t: number, seq: number, dir: T.Vector3) => {
        root.getWorldQuaternion(inverseRotation).invert();
        localDir.copy(dir).applyQuaternion(inverseRotation).divide(root.scale).normalize();
        jets.forEach((u, i) => {
            const power = seq < 0 ? 0 : smooth(2.02 + i * .115, 2.68 + i * .115, seq) * (1 - smooth(5.89, 7.44, seq));
            u.uTime.value = t;
            u.uPower.value = power;
            u.uDir.value.copy(localDir);
            shock[i].forEach((h, k) => {
                h.visible = power > .025;
                if (!h.visible)
                    return;
                const f = (t * 1.08 + k / 3 + i * .07) % 1;
                h.position.x = 13.77 + f * (1.0 + power * 4.56);
                h.scale.setScalar(.29 + f * .43);
                (h.material as T.MeshBasicMaterial).opacity = (1 - f) * .26 * power;
            });
        });
    };
}

export function shipyardTraffic(root: T.Group, m: Mats) {
    const n = 18, dummy = new T.Object3D(), rng = random(320);
    const bodies = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), m.brass, n), motors = new T.InstancedMesh(cylinder(8), m.ti, n * 2), lights = new T.InstancedMesh(globe, m.cyan, n);
    const wings = new T.InstancedMesh(cube, m.solar, n * 2), frames = new T.InstancedMesh(cube, m.white, n), darkArms = new T.InstancedMesh(cube, m.dark, n * 2);
    const drones = [bodies, motors, lights, wings, frames, darkArms];
    for (const mesh of drones) {
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        root.add(mesh);
    }
    const count = 208, pos = new Float32Array(count * 6), colors = new Float32Array(count * 6), geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color', new T.BufferAttribute(colors, 3).setUsage(T.DynamicDrawUsage));
    const motes = new T.LineSegments(geo, new T.LineBasicMaterial({ vertexColors: true, blending: T.AdditiveBlending, transparent: true, opacity: .92, depthWrite: false }));
    motes.frustumCulled = false;
    motes.renderOrder = 6;
    root.add(motes);
    const seeds = Array.from({ length: count }, (_, i) => ({ dx: (rng() - .5) * 2.8, dy: .58 + rng() * 2.56, dz: (rng() - .5) * 2.3, speed: .50 + rng() * .93, delay: rng() * .23, site: i % 8 }));
    const sites: V[] = [[-9.9, 3.47, 2.62], [-4.1, 3.91, 2.26], [3.2, 3.61, 2.43], [8.9, 3.87, 2.42], [-7.4, 4.59, -1.01], [-.70, 4.43, 1.94], [11.68, 3.00, 1.32], [5.6, 4.56, -.75]];
    const sparkHeads = new T.BufferGeometry();
    sparkHeads.setAttribute('position', new T.Float32BufferAttribute(sites.flat(), 3));
    const energy = new Float32Array(8);
    sparkHeads.setAttribute('energy', new T.BufferAttribute(energy, 1).setUsage(T.DynamicDrawUsage));
    const flashes = new T.Points(sparkHeads, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: 'attribute float energy;varying float power;void main(){power=energy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=(.17+.23*energy)*640.*projectionMatrix[1][1];}',
        fragmentShader: 'varying float power;void main(){vec2 p=(gl_PointCoord-.5)*2.;float d=length(p);float core=exp(-d*8.),h=exp(-abs(p.y)*23.-abs(p.x)*4.);gl_FragColor=vec4(mix(vec3(1.72,.58,.12),vec3(1.48,1.64,1.81),core),power*(core+.50*h+.22*exp(-d*3.))*(1.-smoothstep(.73,1.,d)));}' }));
    flashes.renderOrder = 6;
    root.add(flashes);
    const states = Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + .21, rx: 7.7 + rng() * 5.3, rz: 2.8 + rng() * 1.8, h: 1.56 + rng() * 4.19, rate: .095 + rng() * .1 }));
    return (t: number) => {
        states.forEach((s, i) => {
            const a = s.a + t * s.rate * (i % 3 === 0 ? -1 : 1), x = Math.cos(a) * s.rx, y = s.h + Math.sin(a * 2.3) * .50, z = Math.sin(a) * s.rz, scale = i % 5 === 0 ? 1.26 : .85;
            const pose = (mesh: T.InstancedMesh, k: number, dx: number, dy: number, dz: number, sx: number, sy: number, sz: number) => {
                dummy.position.set(x + (dx * Math.cos(a) - dz * Math.sin(a)) * scale, y + dy * scale, z + (dx * Math.sin(a) + dz * Math.cos(a)) * scale);
                dummy.scale.set(sx * scale, sy * scale, sz * scale);
                dummy.updateMatrix();
                mesh.setMatrixAt(k, dummy.matrix);
            };
            dummy.rotation.set(Math.sin(a * 2.) * .14, -a, .12);
            pose(bodies, i, 0, 0, 0, .30, .203, .26);
            pose(frames, i, 0, .12, 0, .31, .084, .27);
            for (let j = 0; j < 2; j++) {
                const side = j * 2 - 1;
                pose(darkArms, 2 * i + j, side * .26, -.02, 0, .36, .075, .085);
                pose(motors, 2 * i + j, side * .36, -.055, 0, .095, .25, .095);
                pose(wings, 2 * i + j, side * .47, .055, .055, .24, .040, .32);
            }
            pose(lights, i, 0, .075, .22, .071, .069, .078);
        });
        for (const mesh of drones)
            mesh.instanceMatrix.needsUpdate = true;
        sites.forEach((_, i) => { const f = (t * (.89 + i * .037) + i * .687) % 2.57; energy[i] = (1 - smooth(.40, .69, f)) * (.54 + .45 * Math.sin(t * 52 + i * 7.1)); });
        sparkHeads.attributes.energy.needsUpdate = true;
        seeds.forEach((s, i) => {
            const clock = (t * (.89 + s.site * .037) + s.site * .687) % 2.57 - s.delay;
            const f = Math.max(0, Math.min(1, clock / .70)), life = clock > 0 && clock < .70 ? Math.sin(Math.PI * f) * 1.6 : 0, source = sites[s.site];
            const at = (u: number): V => [source[0] + s.dx * u * s.speed, source[1] + s.dy * u - 2.15 * u * u, source[2] + s.dz * u * s.speed];
            pos.set([...at(f), ...at(Math.max(0, f - .095))], i * 6);
            colors.set([2.45 * life, 1.15 * life, .37 * life, 1.22 * life, .46 * life, .085 * life], i * 6);
        });
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    };
}
