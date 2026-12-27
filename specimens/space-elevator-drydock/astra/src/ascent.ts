import * as T from 'three';
import { Parts, Mats, V, TAU, dome, globe, group, lineBatch, random } from './core';
const ringPoint = (a: number, r: number, y: number): V => [Math.cos(a) * r, y, Math.sin(a) * r];

function coast(p: Parts, m: Mats) {
    for (const [radius, y, width] of [[8.2, .20, .83], [5.7, .31, .63]]) {
        for (let side = 0; side < 6; side++) {
            const a = .13 + side * TAU / 6, b = a + TAU / 6, pa = ringPoint(a, radius, y), pb = ringPoint(b, radius, y);
            const dir = new T.Vector3(pb[0] - pa[0], 0, pb[2] - pa[2]), length = dir.length();
            dir.normalize();
            const theta = Math.atan2(dir.x, dir.z);
            for (let j = 0; j < 5; j++) {
                const f = (j + .5) / 5, x = pa[0] * (1 - f) + pb[0] * f, z = pa[2] * (1 - f) + pb[2] * f;
                p.box(m.dark, [x, y - .18, z], [width * 1.33, .48, length / 5 - .04], [0, theta, 0]);
                p.box(m.deck, [x, y + .14, z], [width, .35, length / 5 - .09], [0, theta, 0]);
                const dx = Math.cos(theta), dz = -Math.sin(theta);
                p.box(m.brass, [x + dx * width * .34, y + .34, z + dz * width * .34], [.045, .034, length / 5 - .19], [0, theta, 0]);
                if (j !== 2)
                    p.box(m.lamp, [x - dx * width * .49, y + .27, z - dz * width * .49], [.041, .075, .34], [0, theta, 0]);
            }
            const [cx, , cz] = pa;
            p.cyl(m.black, [cx, .2, cz], width * .93, .79, 8);
            p.cyl(m.deck, [cx, .55, cz], width * .81, .24, 8);
            p.cyl(m.brass, [cx, .83, cz], .12, .48, 8);
            p.put(globe, m.amber, [cx, 1.11, cz], [.11, .13, .11]);
        }
    }
}

function launchPier(p: Parts, m: Mats, theta: number) {
    const sin = Math.sin(theta), cos = Math.cos(theta);
    const local = (x: number, y: number, z: number): V => [x * cos + z * sin, y, -x * sin + z * cos];
    p.box(m.dark, local(0, .25, 9.32), [1.20, .46, 5.95], [0, theta, 0]);
    p.box(m.deck, local(0, .55, 9.36), [1.28, .14, 5.98], [0, theta, 0]);
    p.box(m.black, local(0, .65, 9.51), [.45, .07, 5.63], [0, theta, 0]);
    for (const side of [-1, 1]) {
        p.box(m.ti, local(side * .51, .75, 9.52), [.13, .20, 5.78], [0, theta, 0]);
        p.box(m.cyan, local(side * .42, .79, 9.52), [.035, .037, 5.77], [0, theta, 0]);
        for (let i = 0; i < 9; i++)
            p.box(i % 3 === 0 ? m.amber : m.ti, local(side * .62, .79, 7.15 + i * .57), [.105, .22, .22], [0, theta, 0]);
    }
    for (let i = 0; i < 10; i++)
        p.box(m.brass, local(0, .71, 7.24 + i * .48), [.62, .03, .07], [0, theta, 0]);
    for (const d of [7.2, 9.5, 11.86])
        p.cyl(m.dark, local(0, -.03, d), .46, .65, 8);
}

export function harbor(anchor: T.Group, breakwater: T.Group, m: Mats) {
    const parts = new Parts(anchor), piers = new Parts(breakwater), rng = random(28903);
    coast(piers, m);
    launchPier(piers, m, Math.PI * .352);
    launchPier(piers, m, Math.PI * 1.535);
    for (const theta of [-.20, 2.82])
        for (let k = 0; k < 5; k++) {
            for (const sign of [-1, 1]) {
                const r = 8.8 + k * .77, angle = theta + sign * .075;
                const [x, , z] = ringPoint(angle, r, 0);
                piers.cyl(m.dark, [x, -.06, z], .105, .38, 8);
                piers.cyl(sign === 1 ? m.ice : m.amber, [x, .18, z], .075, .11, 8);
            }
        }
    piers.finish();
    parts.cyl(m.dark, [0, .26, 0], 4.26, .90, 6);
    parts.cyl(m.deck, [0, .80, 0], 4.06, .25, 6);
    parts.ring(m.brass, [0, .94, 0], 3.17, .019, [Math.PI / 2, 0, 0], 6);
    for (let s = 0; s < 6; s++) {
        const a = s * TAU / 6 + .13, x = Math.cos(a), z = Math.sin(a), theta = Math.PI / 2 - a;
        const at = (r: number, y: number, off = 0): V => [x * r - z * off, y, z * r + x * off];
        parts.beam(m.deck, at(3.75, .52), at(6.38, .52), .58, .61);
        parts.box(m.dark, at(3.13, 1.03), [1.1, .6, 1.14], [0, theta, 0]);
        parts.box(m.white, at(3.13, 1.38), [1.03, .18, 1.14], [0, theta, 0]);
        parts.beam(m.dark, at(3.19, 1.29), at(.70, 5.47), .51, .55);
        for (const side of [-1, 1]) {
            parts.beam(m.white, at(3.31, 1.42, side * .30), at(.69, 5.58, side * .16), .18, .22);
            parts.beam(m.brass, at(2.71, 1.24, side * .34), at(.76, 4.83, side * .22), .105, .105);
        }
        parts.beam(m.amber, at(3.12, 1.57), at(.90, 5.26), .055, .052);
        for (let i = 1; i <= 3; i++)
            parts.beam(m.ti, at(3.30 - i * .57, 1.30 + i * .97, -.29), at(3.30 - i * .57, 1.30 + i * .97, .29), .125, .125);
        parts.box(m.glass, at(4.35, .88), [.57, .51, 1.47], [0, theta, 0]);
        for (let j = 0; j < 4; j++)
            parts.box(m.lamp, at(3.92 + j * .29, 1.09, .31), [.12, .08, .11]);
    }
    parts.cyl(m.dark, [0, 2.30, 0], 1.12, 3.18, 12);
    parts.cyl(m.glass, [0, 2.30, 0], 1.15, 1.43, 12);
    for (let i = 0; i < 5; i++)
        parts.ring(i % 2 === 0 ? m.ti : m.amber, [0, 1.87 + i * .28, 0], 1.16, .032, [Math.PI / 2, 0, 0], 20);
    parts.cyl(m.dark, [0, 5.49, 0], 1.12, .73, 8);
    parts.cyl(m.white, [0, 5.83, 0], 1.17, .23, 8);
    parts.ring(m.cyan, [0, 5.72, 0], 1.13, .032);
    // Habitats sit on individually moored pontoons, with a dark ribbon of glazing under each pressure shell.
    for (let i = 0; i < 26; i++) {
        const angle = i * TAU / 26 + .07, r = 6.0 + .93 * Math.sin(i * 2.4), x = Math.cos(angle) * r, z = Math.sin(angle) * r;
        const k = (i % 6 === 0 ? 1.0 : .39 + rng() * .39), rot = Math.PI / 2 - angle;
        parts.cyl(m.dark, [x, .15, z], k * 1.36, .63, 8);
        parts.cyl(m.deck, [x, .48, z], k * 1.29, .19, 8);
        if (i % 4 !== 2) {
            parts.cyl(m.white, [x, .65, z], k, .30, 16);
            parts.cyl(m.glass, [x, .83, z], k * 1.01, .20, 20);
            parts.put(dome, m.white, [x, .91, z], [k * 1.055, k * .66, k * 1.055]);
            parts.ring(m.brass, [x, .94, z], k * 1.045, .037);
            for (let j = 0; j < 10; j++) {
                const a = j * TAU / 10;
                parts.box(j % 4 === 0 ? m.ice : m.lamp, [x + k * Math.cos(a), .83, z + k * Math.sin(a)], [.12, .08, .05], [0, Math.PI / 2 - a, 0]);
            }
            if (i % 3 === 0) {
                parts.cyl(m.ti, [x, 1.15 + k * .65, z], .039, .43, 6);
                parts.put(globe, m.red, [x, 1.38 + k * .65, z], [.052, .052, .052]);
            }
        }
        else {
            for (let j = 0; j < 4; j++) {
                const ox = (j % 2 - .5) * k, oz = (Math.floor(j / 2) - .5) * k, h = .58 + rng() * 1.49;
                parts.box(m.ti, [x + ox, .60 + h * .5, z + oz], [.37, h, .43], [0, rot, 0]);
                parts.box(m.white, [x + ox, .64 + h, z + oz], [.42, .10, .48], [0, rot, 0]);
                for (let l = 0; l < 3; l++)
                    parts.box(m.lamp, [x + ox, .71 + l * h * .26, z + oz + .212], [.23, .042, .045]);
            }
        }
        if (i % 2 === 0) {
            const q = ringPoint(angle + .09, r + .36, .68);
            parts.box(m.rust, q, [.28, .25, .64], [0, rot, 0]);
        }
    }
    for (let i = 0; i < 55; i++) {
        const a = rng() * TAU, r = 4.0 + rng() * 1.47, [x, , z] = ringPoint(a, r, 0);
        parts.box(m.deck, [x, .27, z], [.58, .53, .64], [0, a, 0]);
        parts.box(i % 3 === 0 ? m.dark : m.white, [x, .63, z], [.32, .32 + rng() * .24, .48], [0, a, 0]);
        if (i % 3 === 0)
            parts.put(globe, m.amber, [x, .88, z], [.053, .053, .053]);
    }
    for (const [a, h] of [[2.61, 2.56], [-.43, 2.13], [.54, 1.82]]) {
        const [x, , z] = ringPoint(a, 7.34, 0), along = [Math.cos(a + .53), Math.sin(a + .53)];
        parts.cyl(m.dark, [x, .40, z], .54, .90, 8);
        parts.cyl(m.deck, [x, .91, z], .51, .16, 8);
        for (const dx of [-.18, .18]) {
            parts.beam(m.brass, [x + dx, .96, z], [x + dx, h + .79, z], .102, .11);
            parts.beam(m.ti, [x + dx, h + .47, z], [x + dx + along[0] * 1.69, h + .91, z + along[1] * 1.69], .092, .092);
            parts.beam(m.brass, [x + dx, h + .90, z], [x + dx + along[0] * 1.69, h + .91, z + along[1] * 1.69], .077, .077);
        }
        for (let i = 0; i < 6; i++) {
            const yy = .99 + i * (h - .11) / 6;
            parts.beam(m.dark, [x - .17, yy, z], [x + .17, yy + .21, z], .067, .067);
        }
        parts.box(m.glass, [x, h + .40, z], [.47, .33, .42]);
        parts.box(m.white, [x, h + .60, z], [.53, .089, .48]);
        parts.beam(m.dark, [x + along[0] * 1.55, h + .88, z + along[1] * 1.55], [x + along[0] * 1.55, h - .04, z + along[1] * 1.55], .035, .035);
        parts.put(globe, m.red, [x, h + 1.00, z], [.068, .068, .068]);
    }
    parts.finish();
}

export function transfer(root: T.Group, m: Mats) {
    const p = new Parts(root);
    const portStrobe = m.red.clone(), starboardStrobe = m.ice.clone();
    p.cyl(m.dark, [0, 0, 0], 1.04, 1.67, 12);
    p.cyl(m.white, [0, .75, 0], 1.1, .19, 12);
    p.ring(m.cyan, [0, .51, 0], 1.03, .037);
    const N = 36;
    for (let i = 0; i < N; i++) {
        const a = i * TAU / N, b = (i + 1) * TAU / N, mid = (a + b) * .5, theta = -mid;
        p.beam(m.dark, ringPoint(a, 4.38, -.16), ringPoint(b, 4.38, -.16), .54, .55);
        p.beam(m.white, ringPoint(a, 4.44, .13), ringPoint(b - .007, 4.44, .13), .23, .44);
        p.beam(m.glass, ringPoint(a, 4.68, -.08), ringPoint(b, 4.68, -.08), .16, .09);
        p.beam(i % 6 === 0 ? m.cyan : m.lamp, ringPoint(a + .02, 4.72, -.08), ringPoint(b - .055, 4.72, -.08), .056, .05);
        p.beam(m.brass, ringPoint(a, 4.62, -.36), ringPoint(b, 4.62, -.36), .09, .09);
        if (i % 3 === 0) {
            p.beam(m.ti, ringPoint(mid, .83, .14), ringPoint(mid, 4.23, -.12), .18, .24);
            p.beam(m.dark, ringPoint(mid, .93, -.75), ringPoint(mid, 3.61, -.20), .12, .13);
            p.beam(m.amber, ringPoint(mid, 1.11, .23), ringPoint(mid, 3.85, .01), .034, .034);
        }
        if (i % 6 === 1 || i % 6 === 2) {
            const c = ringPoint(mid, 5.34, -.05);
            p.box(m.brass, c, [1.55, .091, .55], [0, theta, .12]);
            p.box(m.solar, [c[0], .015, c[2]], [1.46, .06, .49], [0, theta, .12]);
            for (let j = -2; j <= 2; j++) {
                const q = ringPoint(mid, 5.34 + j * .28, .064 + j * .032);
                p.box(m.brass, q, [.022, .034, .51], [0, theta, .12]);
            }
        }
        if (i % 9 === 0) {
            const q = ringPoint(mid, 4.34, .46);
            p.cyl(m.ti, q, .16, .64, 8);
            p.put(globe, i === 0 || i === 18 ? portStrobe : starboardStrobe, [q[0], .83, q[2]], [.095, .099, .095]);
        }
    }
    for (const a of [.12, .12 + Math.PI, .12 + Math.PI / 2, .12 + Math.PI * 1.5]) {
        const theta = -a, along = (r: number, h: number, t: number): V => [Math.cos(a) * r - Math.sin(a) * t, h, Math.sin(a) * r + Math.cos(a) * t];
        p.beam(m.ti, along(4.48, -.14, 0), along(7.54, .02, 0), .12, .16);
        for (let col = 0; col < 2; col++)
            for (const s of [-1, 1]) {
                const r = 5.65 + col * 1.17, row = s * .57;
                p.box(m.brass, along(r, .05, row), [1.09, .114, .99], [s * .16, theta, 0]);
                p.box(m.solar, along(r, .12, row), [1.015, .069, .93], [s * .16, theta, 0]);
                for (let k = 0; k < 3; k++)
                    p.box(m.brass, along(r - .33 + k * .33, .165, row), [.022, .024, .92], [s * .16, theta, 0]);
            }
    }
    for (const a of [2.65, 5.55]) {
        const [x, , z] = ringPoint(a, 4.33, 0);
        p.cyl(m.dark, [x, .37, z], .60, .50, 8);
        p.cyl(m.glass, [x, .72, z], .55, .27, 12);
        p.put(dome, m.white, [x, .84, z], [.61, .36, .61]);
        p.ring(m.lamp, [x, .67, z], .55, .039);
        p.cyl(m.brass, [x, 1.35, z], .048, .45, 8);
    }
    p.finish();
    const strobe = (time: number) => {
        const phase = T.MathUtils.euclideanModulo(time, 2.16);
        return .15 + 1.47 * Math.exp(-Math.pow((phase - .18) * 14, 2))
            + .84 * Math.exp(-Math.pow((phase - .46) * 18, 2));
    };
    return (time: number) => {
        portStrobe.color.copy(m.red.color).multiplyScalar(strobe(time));
        starboardStrobe.color.copy(m.ice.color).multiplyScalar(strobe(time + 1.08));
    };
}

export function tether(root: T.Group, m: Mats) {
    const p = new Parts(root), cables: number[] = [];
    const bottom = 4.8, top = 33.13;
    for (const x of [-.50, .50]) {
        for (const z of [-.29, .29]) {
            p.beam(m.ti, [x, bottom, z], [x, top, z], .12, .12);
            p.beam(m.brass, [x * .88, bottom, z * .92], [x * .88, top, z * .92], .071, .08);
        }
        p.beam(m.dark, [x, bottom, 0], [x, top, 0], .23, .32);
        p.beam(x < 0 ? m.cyan : m.lamp, [x + Math.sign(x) * .112, bottom, .16], [x + Math.sign(x) * .112, top, .16], .036, .043);
    }
    p.beam(m.black, [0, bottom, 0], [0, top, 0], .34, .42);
    for (let i = 0; i < 31; i++) {
        const y = bottom + i * .91;
        for (const z of [-.29, .29])
            p.beam(i % 3 === 0 ? m.brass : m.ti, [-.48, y, z], [.48, Math.min(y + .91, top), z], .074, .064);
        p.box(m.dark, [0, y, .0], [1.15, .115, .72]);
        if (i % 2 === 0) {
            p.cyl(m.ti, [0, y + .13, 0], .69, .18, 10);
            p.ring(m.cyan, [0, y + .21, 0], .686, .030, [Math.PI / 2, 0, 0], 16);
        }
    }
    for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6;
        const b = ringPoint(a, 3.52, 1.69), t = ringPoint(a, .46, 9.2 + (i % 2) * 1.3);
        cables.push(...b, ...t);
    }
    lineBatch(root, cables, 0x8a999e, .87);
    p.finish();
    const cars: T.Group[] = [];
    for (let i = 0; i < 4; i++) {
        const car = group(root), b = new Parts(car), side = i < 2 ? -1 : 1;
        for (let k = -1; k <= 1; k++) {
            const y = k * .53, rad = k === 0 ? .35 : .315;
            b.cyl(m.dark, [0, y, 0], rad, .50, 10);
            b.cyl(m.white, [0, y + .115, 0], rad * 1.04, .185, 10);
            b.cyl(m.glass, [0, y - .055, 0], rad * 1.045, .14, 10);
            b.ring(m.cyan, [0, y - .19, 0], rad * 1.05, .073, [Math.PI / 2, 0, 0], 20);
            for (let j = 0; j < 5; j++) {
                const a = j * TAU / 5;
                b.box(m.lamp, [rad * Math.cos(a), y - .06, rad * Math.sin(a)], [.091, .065, .068]);
            }
        }
        b.cyl(m.ti, [0, .87, 0], .31, .22, 10, [0, 0, 0], .51);
        b.box(m.rust, [side * .31, 0, .01], [.14, .63, .21]);
        b.box(m.dark, [-side * .27, 0, -.23], [.26, 1.21, .16]);
        b.finish();
        cars.push(car);
    }
    const arcs = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0x77d9ff, transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false }));
    const line = new Float32Array(4 * 20 * 6);
    arcs.geometry.setAttribute('position', new T.BufferAttribute(line, 3).setUsage(T.DynamicDrawUsage));
    arcs.frustumCulled = false;
    root.add(arcs);
    const particlesPerCar = 8;
    const trail = new T.InstancedMesh(globe, m.cyan, cars.length * particlesPerCar);
    trail.frustumCulled = false;
    trail.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(trail);
    const spark = new T.Object3D();
    return (time: number, storm: boolean) => {
        const phases = [.07, .57, .27, .77];
        cars.forEach((c, i) => {
            const side = i < 2 ? -1 : 1, f = ((phases[i] + time * (side < 0 ? .035 : -.035)) % 1 + 1) % 1;
            c.position.set(side * .84, 6.75 + f * 24.5, .30);
            c.rotation.y = .1 * Math.sin(time * .47 + i);
            for (let j = 0; j < particlesPerCar; j++) {
                const age = T.MathUtils.euclideanModulo(time * 1.35 + j / particlesPerCar + i * .23, 1);
                const spread = .14 + age * .17;
                spark.position.set(c.position.x + Math.sin(j * 5.71 + time) * spread,
                    c.position.y + side * (.86 + age * 1.26), c.position.z + Math.cos(j * 3.7) * spread);
                const radius = .033 * (1 - age * .83);
                spark.scale.set(radius, radius * (storm ? 4.9 : 3.8), radius);
                spark.updateMatrix();
                trail.setMatrixAt(i * particlesPerCar + j, spark.matrix);
            }
        });
        trail.instanceMatrix.needsUpdate = true;
        arcs.visible = storm;
        if (storm) {
            let k = 0;
            cars.forEach((c, i) => {
                let prev: V = [c.position.x, c.position.y - .79, .34];
                for (let j = 1; j <= 20; j++) {
                    const f = j / 20, q: V = [c.position.x + Math.sin(f * Math.PI) * (.11 + .13 * Math.sin(j * 45.4 + time * 12.1 + i)), c.position.y - .79 - f * 1.8, .34 + Math.sin(j * 7.13 + time * 14) * .14];
                    line.set([...prev, ...q], k);
                    k += 6;
                    prev = q;
                }
            });
            arcs.geometry.attributes.position.needsUpdate = true;
        }
    };
}
