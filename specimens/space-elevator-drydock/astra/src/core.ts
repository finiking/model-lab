import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export type V = [
    number,
    number,
    number
];
export const v = (p: V) => new T.Vector3(...p);
export const TAU = Math.PI * 2;

export function random(seed: number) {
    return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const group = (parent?: T.Object3D) => { const o = new T.Group(); parent?.add(o); return o; };
export const cube = new T.BoxGeometry(1, 1, 1);
const chamfered = new RoundedBoxGeometry(1, 1, 1, 1, .054);
export const globe = new T.SphereGeometry(1, 16, 10);
export const dome = new T.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2);
const cylinders = new Map<string, T.CylinderGeometry>();

export function cylinder(n = 16, top = 1, open = false) {
    const key = [n, top, open].join('/');
    let g = cylinders.get(key);
    if (!g) {
        g = new T.CylinderGeometry(top, 1, 1, n, 1, open);
        cylinders.set(key, g);
    }
    return g;
}
const rings = new Map<string, T.TorusGeometry>();

export function hoop(tube = .035, n = 48) {
    const key = tube + '/' + n;
    let g = rings.get(key);
    if (!g) {
        g = new T.TorusGeometry(1, tube, 6, n);
        rings.set(key, g);
    }
    return g;
}
type Bucket = {
    geo: T.BufferGeometry;
    mat: T.Material;
    matrices: T.Matrix4[];
    colors: (T.Color | undefined)[];
};
const dummy = new T.Object3D(), Y = new T.Vector3(0, 1, 0);

export class Parts {
    buckets = new Map<string, Bucket>();
    constructor(public root: T.Object3D) { }
    private store(geo: T.BufferGeometry, mat: T.Material, color?: T.ColorRepresentation) {
        const key = geo.uuid + mat.uuid;
        let bucket = this.buckets.get(key);
        if (!bucket) {
            bucket = { geo, mat, matrices: [], colors: [] };
            this.buckets.set(key, bucket);
        }
        dummy.updateMatrix();
        bucket.matrices.push(dummy.matrix.clone());
        bucket.colors.push(color === undefined ? undefined : new T.Color(color));
    }
    put(geo: T.BufferGeometry, mat: T.Material, p: V, s: V = [1, 1, 1], r: V = [0, 0, 0], color?: T.ColorRepresentation) {
        dummy.position.set(...p);
        dummy.scale.set(...s);
        dummy.rotation.set(...r);
        this.store(geo, mat, color);
    }
    box(mat: T.Material, p: V, s: V, r: V = [0, 0, 0], color?: T.ColorRepresentation) {
        const short = Math.min(...s);
        this.put(short > .072 && Math.max(...s) < short * 6.3 ? chamfered : cube, mat, p, s, r, color);
    }
    cyl(mat: T.Material, p: V, rad: number, h: number, n = 16, r: V = [0, 0, 0], top = 1) { this.put(cylinder(n, top), mat, p, [rad, h, rad], r); }
    ring(mat: T.Material, p: V, rad: number, tube = .035, r: V = [Math.PI / 2, 0, 0], n = 48) { this.put(hoop(tube, n), mat, p, [rad, rad, rad], r); }
    beam(mat: T.Material, a: V, b: V, width: number, depth = width, round = false) {
        const d = v(b).sub(v(a)), length = d.length();
        if (length < .00001)
            return;
        dummy.position.copy(v(a).lerp(v(b), .5));
        dummy.scale.set(width, length, depth);
        dummy.quaternion.setFromUnitVectors(Y, d.multiplyScalar(1 / length));
        this.store(round ? cylinder(8) : cube, mat);
    }
    finish(shadows = true) {
        for (const b of this.buckets.values()) {
            const m = new T.InstancedMesh(b.geo, b.mat, b.matrices.length), colored = b.colors.some(Boolean);
            b.matrices.forEach((mat, i) => { m.setMatrixAt(i, mat); if (colored)
                m.setColorAt(i, b.colors[i] ?? new T.Color(1, 1, 1)); });
            m.castShadow = shadows && !(b.mat instanceof T.MeshBasicMaterial);
            m.receiveShadow = shadows;
            m.computeBoundingSphere();
            this.root.add(m);
        }
        this.buckets.clear();
    }
}

export function polyline(parent: T.Object3D, points: V[], color: T.ColorRepresentation, opacity = 1, dash?: [
    number,
    number
]) {
    const geom = new T.BufferGeometry().setFromPoints(points.map(v));
    const mat = dash ? new T.LineDashedMaterial({ color, transparent: true, opacity, dashSize: dash[0], gapSize: dash[1], depthWrite: false }) : new T.LineBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false });
    const line = new T.Line(geom, mat);
    if (dash)
        line.computeLineDistances();
    parent.add(line);
    return line;
}

export function lineBatch(parent: T.Object3D, pairs: number[], color: T.ColorRepresentation, opacity = 1) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pairs, 3));
    const l = new T.LineSegments(geo, new T.LineBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: false }));
    parent.add(l);
    return l;
}

export function lit(hex: number, intensity = 1) { return new T.MeshBasicMaterial({ color: new T.Color(hex).multiplyScalar(intensity) }); }
export type Maps = {
    map: T.CanvasTexture;
    normalMap: T.CanvasTexture;
    roughnessMap: T.CanvasTexture;
    emissiveMap: T.CanvasTexture;
};
type Kind = 'titanium' | 'graphite' | 'mirror' | 'ceramic' | 'concrete';

function atlas(kind: Kind, aniso: number): Maps {
    const size = 512, rng = random({ titanium: 82, graphite: 41, mirror: 133, ceramic: 27, concrete: 99 }[kind]);
    const layers = Array.from({ length: 4 }, () => { const c = document.createElement('canvas'); c.width = c.height = size; return c.getContext('2d')!; });
    const [albedo, normal, rough, emission] = layers;
    const palettes = { titanium: [138, 148, 153], graphite: [64, 73, 82], mirror: [241, 198, 112], ceramic: [214, 215, 204], concrete: [134, 143, 139] };
    const p = palettes[kind], baseR = { titanium: 108, graphite: 143, mirror: 60, ceramic: 126, concrete: 185 }[kind];
    const cimg = albedo.createImageData(size, size), nimg = normal.createImageData(size, size), rimg = rough.createImageData(size, size);
    for (let y = 0; y < size; y++) {
        const grain = (rng() - .5) * (kind === 'concrete' ? 3 : 6);
        for (let x = 0; x < size; x++) {
            const i = (y * size + x) * 4, d = (rng() - .5) * (kind === 'concrete' ? 24 : 8) + grain;
            for (let k = 0; k < 3; k++)
                cimg.data[i + k] = p[k] + d;
            nimg.data[i] = 128 + d * .25;
            nimg.data[i + 1] = 128 + grain * .6;
            nimg.data[i + 2] = 254;
            for (let k = 0; k < 3; k++)
                rimg.data[i + k] = baseR + d;
            cimg.data[i + 3] = nimg.data[i + 3] = rimg.data[i + 3] = 255;
        }
    }
    albedo.putImageData(cimg, 0, 0);
    normal.putImageData(nimg, 0, 0);
    rough.putImageData(rimg, 0, 0);
    emission.fillStyle = '#000';
    emission.fillRect(0, 0, size, size);
    function stroke(ctx: CanvasRenderingContext2D, pts: number[][], color: string, w: number) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.stroke();
    }
    if (kind === 'mirror') {
        emission.fillStyle = '#6d501f';
        emission.fillRect(0, 0, size, size);
        for (let row = -1; row < 20; row++)
            for (let col = -1; col < 22; col++) {
                const s = 17, cx = col * s * 1.732 + (row % 2) * s * .866, cy = row * s * 1.5, pts = Array.from({ length: 7 }, (_, i) => [cx + s * Math.cos(i * TAU / 6 + Math.PI / 6), cy + s * Math.sin(i * TAU / 6 + Math.PI / 6)]);
                stroke(albedo, pts, 'rgba(118,69,17,.49)', 1.4);
                stroke(normal, pts, 'rgb(141,153,249)', 2);
                stroke(rough, pts, '#909090', 2.5);
                stroke(emission, pts, '#88612a', 1.6);
            }
        for (let j = 0; j < 7; j++) {
            const d = j * 73 + 18;
            stroke(albedo, [[0, d], [512, d]], 'rgba(102,64,22,.43)', 4);
            stroke(rough, [[0, d], [512, d]], '#929292', 5);
            stroke(albedo, [[d, 0], [d, 512]], 'rgba(255,230,163,.73)', 2);
        }
        for (let i = 0; i < 6; i++) {
            const a = i * TAU / 6;
            stroke(albedo, [[256, 256], [256 + 420 * Math.cos(a), 256 + 420 * Math.sin(a)]], 'rgba(255,228,150,.5)', 2);
        }
    }
    else {
        for (let row = 0; row < 6; row++) {
            const yy = row * 86, offset = row % 2 === 0 ? 0 : 64;
            for (let col = -1; col < 5; col++) {
                const xx = col * 143 + offset, w = 140, h = 80, pts = [[xx + 2, yy + 2], [xx + w - 12, yy + 2], [xx + w, yy + 14], [xx + w, yy + h], [xx + 2, yy + h], [xx + 2, yy + 2]];
                albedo.fillStyle = 'rgba(' + (rng() > .5 ? '255,255,241' : '14,23,35') + ',' + (rng() * .075 + .015) + ')';
                albedo.fillRect(xx + 2, yy + 2, w - 3, h - 2);
                stroke(albedo, pts, 'rgba(15,24,32,.57)', 3);
                stroke(normal, pts, 'rgb(95,143,243)', 3.5);
                stroke(normal, pts.map(([x, y]) => [x + 2, y + 2]), 'rgb(153,107,249)', 2);
                stroke(rough, pts, '#acacac', 4);
                stroke(albedo, [[xx + 7, yy + 5], [xx + w - 17, yy + 5]], 'rgba(253,249,225,.42)', 1.4);
                for (const dx of [8, w - 9])
                    for (const dy of [10, h - 7]) {
                        albedo.fillStyle = 'rgba(5,10,17,.7)';
                        albedo.fillRect(xx + dx, yy + dy, 2.5, 2.5);
                        albedo.fillStyle = 'rgba(248,245,221,.65)';
                        albedo.fillRect(xx + dx, yy + dy + 2, 2, 1);
                    }
                if ((col + row) % 3 === 0) {
                    for (let j = 0; j < 6; j++) {
                        albedo.fillStyle = kind === 'concrete' ? '#c29c51' : '#37434c';
                        albedo.fillRect(xx + 17 + j * 7, yy + 18, 4, 3);
                    }
                    for (let j = 0; j < 3; j++) {
                        emission.fillStyle = kind === 'ceramic' ? '#b6d3dd' : '#a26a2b';
                        emission.fillRect(xx + 18 + j * 9, yy + h - 13, 6, 2.5);
                    }
                }
                if (kind === 'ceramic' && row % 3 === 0) {
                    albedo.fillStyle = '#7d837f';
                    albedo.fillRect(xx + 105, yy + 12, 8, 30);
                    albedo.fillStyle = '#b1773e';
                    albedo.fillRect(xx + 115, yy + 12, 3, 30);
                }
                if (kind === 'concrete') {
                    albedo.fillStyle = 'rgba(227,179,74,.7)';
                    albedo.fillRect(xx + 4, yy + 40, w - 8, 2);
                    emission.fillStyle = '#91662e';
                    emission.fillRect(xx + 4, yy + 40, w - 8, 1.8);
                    emission.fillStyle = '#586b71';
                    emission.fillRect(xx + 19, yy + 7, 1.3, h - 14);
                }
            }
        }
    }
    const textures = layers.map((ctx, i) => { const tex = new T.CanvasTexture(ctx.canvas); tex.colorSpace = i === 0 || i === 3 ? T.SRGBColorSpace : T.NoColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = aniso; return tex; });
    return { map: textures[0], normalMap: textures[1], roughnessMap: textures[2], emissiveMap: textures[3] };
}

export function materials(renderer: T.WebGLRenderer) {
    const pbr = (kind: Kind, metalness: number, roughness: number, envMapIntensity: number) => {
        const m = new T.MeshStandardMaterial({ ...atlas(kind, renderer.capabilities.getMaxAnisotropy()), color: 0xffffff, metalness, roughness, envMapIntensity, emissive: 0xffffff, emissiveIntensity: .68 });
        m.normalScale.setScalar(kind === 'mirror' ? .30 : .44);
        return m;
    };
    return {
        ti: pbr('titanium', .76, .84, 1.12), dark: pbr('graphite', .67, .85, .96), gold: pbr('mirror', .79, .73, 1.30),
        white: pbr('ceramic', .42, .84, 1.08), deck: pbr('concrete', .26, .87, .93),
        black: new T.MeshStandardMaterial({ color: 0x202731, roughness: .58, metalness: .70 }),
        brass: new T.MeshStandardMaterial({ color: 0xc39752, roughness: .36, metalness: .70 }),
        rust: new T.MeshStandardMaterial({ color: 0xb95e29, roughness: .60, metalness: .54 }),
        glass: new T.MeshStandardMaterial({ color: 0x284755, roughness: .2, metalness: .58, emissive: 0x2a7188, emissiveIntensity: .43 }),
        solar: new T.MeshStandardMaterial({ color: 0x24374e, roughness: .28, metalness: .67, emissive: 0x0c2130, emissiveIntensity: .3 }),
        cyan: lit(0x6cd9ff, 2.65), ice: lit(0xbbefff, 1.75), amber: lit(0xffba53, 2.35), red: lit(0xff623d, 2.4), lamp: lit(0xffdf9b, 1.65)
    };
}
export type Mats = ReturnType<typeof materials>;
