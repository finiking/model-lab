import * as T from 'three';
import { Mats, Parts, V, TAU, group, polyline, random, globe } from './core';

function mirrorTile() {
    const positions: number[] = [], coords: number[] = [], colors: number[] = [];
    const point = (i: number, r: number, h: number): V => [r * Math.cos(i * TAU / 6 + Math.PI / 6), r * Math.sin(i * TAU / 6 + Math.PI / 6), h];
    function tri(a: V, b: V, c: V, tint: number) { for (const p of [a, b, c]) {
        positions.push(...p);
        coords.push(.5 + p[0] * .47, .5 + p[1] * .47);
        colors.push(tint, tint, tint);
    } }
    for (let j = 0; j < 6; j++) {
        const a = point(j, .93, .03), b = point(j + 1, .93, .03), c = point(j, 1, -.055), d = point(j + 1, 1, -.055);
        tri([-.06, .04, .049], a, b, [.97, 1, .905, .96, .89, .98][j]);
        tri(a, c, d, .61);
        tri(a, d, b, .78);
        tri(c, point(j, .96, -.18), point(j + 1, .96, -.18), .37);
        tri(c, point(j + 1, .96, -.18), d, .45);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
}

export function dysonArc(root: T.Group, m: Mats) {
    const geom = mirrorTile(), gold = m.gold.clone();
    gold.vertexColors = true;
    gold.side = T.DoubleSide;
    const trackGroups: T.Group[] = [], nodes: {
        track: T.Group;
        p: T.Vector3;
    }[] = [];
    const rng = random(818);
    let mirrorCount = 0;
    const point = (a: number, r: number): V => [(24.5 + r) * Math.cos(a), (10.1 + r) * Math.sin(a), 1.85 * Math.sin(a * 1.3) + 1.3 * Math.cos(a) - r * .21];
    root.rotation.z = .265;
    root.rotation.y = .12;
    const hues = [0xfff0cb, 0xe8c28b, 0xffe6ad, 0xd4ba8c, 0xffefd1, 0xe5ba72, 0xc9b89b, 0xffe4ae];
    for (let row = 0; row < 6; row++) {
        const track = group(root);
        trackGroups.push(track);
        const p = new Parts(track), r = (row - 2.5) * .74;
        const a0 = -.25 + row * .009, a1 = 3.05 - row * .009;
        const distances = [0], angles = [a0];
        let prev = new T.Vector3(...point(a0, r)), length = 0;
        for (let k = 1; k <= 480; k++) {
            const a = a0 + (a1 - a0) * k / 480, cur = new T.Vector3(...point(a, r));
            length += cur.distanceTo(prev);
            prev = cur;
            distances.push(length);
            angles.push(a);
        }
        const count = Math.floor(length / .91);
        for (let j = 0; j < count; j++) {
            const d = (j + .46 + (row % 2) * .47) * length / count, k = distances.findIndex(x => x >= d), a = angles[Math.max(0, k)];
            if ((j + row * 13) % 47 === 0 && row > 0 && row < 5)
                continue;
            const pt = point(a, r), tangent = Math.atan2((10.1 + r) * Math.cos(a), -(24.5 + r) * Math.sin(a));
            const rz = tangent + Math.PI / 6, tilt = .12 + .17 * Math.sin(a * 4.2 + row * .57) + (rng() - .5) * .25, yaw = .13 + .31 * Math.cos(a * 2.7 - row * .33) + (rng() - .5) * .39;
            const rad = .476 * (.95 + .09 * rng());
            p.put(geom, gold, pt, [rad, rad, rad], [tilt, yaw, rz], hues[Math.floor(rng() * hues.length)]);
            mirrorCount++;
            if (j % 14 === row + 1 && (row === 0 || row === 5)) {
                p.put(globe, m.lamp, [pt[0], pt[1], pt[2] + .11], [.105, .105, .088]);
                nodes.push({ track, p: new T.Vector3(...pt) });
            }
        }
        const wire = Array.from({ length: 130 }, (_, j) => { const q = point(a0 + (a1 - a0) * j / 129, r); q[2] -= .19; return q; });
        polyline(track, wire, 0x997745, .61);
        p.finish(false);
    }
    for (const r of [-2.49, 2.54, 2.80])
        polyline(root, Array.from({ length: 140 }, (_, j) => point(-.30 + 3.41 * j / 139, r)), r > 2.7 ? 0x74654d : 0xc5a166, r > 2.7 ? .32 : .58);
    const glints = new T.BufferGeometry(), positions = new Float32Array(nodes.length * 3);
    glints.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage));
    glints.setAttribute('phase', new T.Float32BufferAttribute(nodes.map((_, i) => i * 3.891), 1));
    const glintMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: { value: 0 } },
        vertexShader: `attribute float phase;uniform float uTime;varying float flash;
    void main(){flash=pow(max(.00001,.5+.5*sin(uTime*.71+phase)),8.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=4.+flash*17.;}`,
        fragmentShader: `varying float flash;void main(){vec2 p=(gl_PointCoord-.5)*2.;float d=length(p);
    float g=exp(-d*8.)+exp(-abs(p.y)*36.-abs(p.x)*4.)*.6+exp(-abs(p.x)*38.-abs(p.y)*6.)*.4;
    gl_FragColor=vec4(vec3(1.55,1.04,.43),g*flash*(1.-smoothstep(.72,1.,d)));}` });
    const points = new T.Points(glints, glintMat);
    points.frustumCulled = false;
    points.renderOrder = 6;
    root.add(points);
    const spot = new T.Vector3();
    return { nodes, mirrorCount, update(t: number, solarFocus: T.Vector3) {
            for (let i = 0; i < trackGroups.length; i++) {
                const track = trackGroups[i];
                track.rotation.z = Math.sin(t * .041 + i * .17) * .011 * (i % 2 === 0 ? 1 : -1);
                track.position.copy(solarFocus).sub(spot.copy(solarFocus).applyQuaternion(track.quaternion));
            }
            nodes.forEach((n, i) => {
                spot.copy(n.p).applyQuaternion(n.track.quaternion).add(n.track.position);
                spot.z += .20;
                spot.toArray(positions, i * 3);
            });
            glints.attributes.position.needsUpdate = true;
            glintMat.uniforms.uTime.value = t;
        } };
}
