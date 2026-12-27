import * as THREE from 'three';
import {
  clamp,
  editions,
  mix,
  randomSource,
  Simulation,
  SKIN_COLUMNS,
  SKIN_ROWS,
  smooth,
  surface,
} from './study';
import type { Optics } from './optics';

const zAxis = new THREE.Vector3(0, 0, 1), yAxis = new THREE.Vector3(0, 1, 0);
const scratch = new THREE.Vector3(), normal = new THREE.Vector3(), dir = new THREE.Vector3();
function shapedSphere(cols: number, rows: number) {
  const geo = new THREE.SphereGeometry(1, cols, rows), original = geo.getAttribute('position').clone();
  geo.setAttribute('skinDir', original);
  (geo.getAttribute('position') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  (geo.getAttribute('normal') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.73);
  return {
    geo,
    update(p: number) {
      const a = geo.getAttribute('position'), n = geo.getAttribute('normal');
      for (let i = 0; i < original.count; i++) {
        surface(original.getX(i), original.getY(i), original.getZ(i), p, scratch, normal);
        a.setXYZ(i, scratch.x, scratch.y, scratch.z);
        n.setXYZ(i, normal.x, normal.y, normal.z);
      }
      a.needsUpdate = n.needsUpdate = true;
    },
  };
}
function tube(points: number[][], r: number, material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const g = new THREE.TubeGeometry(curve, 24, r, 8, false),
    pos = g.getAttribute('position'),
    uv = g.getAttribute('uv'),
    center = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    curve.getPointAt(u, center);
    scratch.fromBufferAttribute(pos, i).sub(center).multiplyScalar(
      .16 + .84 * Math.sin(Math.PI * u) ** .62,
    ).add(center);
    pos.setXYZ(i, scratch.x, scratch.y, scratch.z);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}
function lipRing() {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], rings = 56, sides = 14;
  for (let i = 0; i <= rings; i++) {
    const a = i / rings * 2 * Math.PI,
      c = Math.cos(a),
      s = Math.sin(a),
      r = .046 * (1 - .20 * s + .09 * Math.cos(2 * a));
    for (let j = 0; j <= sides; j++) {
      const b = j / sides * 2 * Math.PI;
      pos.push(
        (.113 + r * Math.cos(b)) * c * (1 - .065 * s),
        (.088 + r * Math.cos(b)) * s - .006 * Math.cos(2 * a),
        .009 + .40 * r * s + .86 * r * Math.sin(b),
      );
      uv.push(i / rings, j / sides);
      if (i < rings && j < sides) {
        const k = i * (sides + 1) + j, l = k + sides + 1;
        idx.push(k, l, k + 1, k + 1, l, l + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function spineShape() {
  const profile = [
    [.70, -.16],
    [.99, 0],
    [.96, .11],
    [.78, .22],
    [.54, .41],
    [.335, .63],
    [.165, .84],
    [.088, .95],
    [.037, .991],
    [.0008, 1],
  ];
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 11);
  const pos = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i);
    uv.setY(i, clamp(h, 0, 1));
    pos.setX(i, pos.getX(i) + .22 * h * h);
  }
  g.computeVertexNormals();
  return g;
}
// The tangents of this deformation field interpolate linearly with pressure.
function spineStrain(d: THREE.Vector3) {
  const tangent = new THREE.Vector3().crossVectors(Math.abs(d.y) > .92 ? zAxis : yAxis, d).normalize();
  const bitangent = new THREE.Vector3().crossVectors(d, tangent).normalize();
  const sample = (q: THREE.Vector3, p: number) => {
    const out = new THREE.Vector3();
    surface(q.x, q.y, q.z, p, out, normal);
    return out;
  };
  const du = d.clone().addScaledVector(tangent, .002).normalize(),
    dv = d.clone().addScaledVector(bitangent, .002).normalize();
  const x0 = sample(d, 0), x1 = sample(d, 1);
  const u0 = sample(du, 0).sub(x0).multiplyScalar(500), v0 = sample(dv, 0).sub(x0).multiplyScalar(500);
  const u1 = sample(du, 1).sub(x1).multiplyScalar(500), v1 = sample(dv, 1).sub(x1).multiplyScalar(500);
  const base = u0.clone().cross(v0), rest = base.length(), full = u1.clone().cross(v1).length();
  const deltaU = u1.sub(u0), deltaV = v1.sub(v0);
  const slope = deltaU.clone().cross(v0).add(u0.clone().cross(deltaV)), curve = deltaU.cross(deltaV);
  return { base, slope, curve, rest, span: Math.max(.025, full - rest) };
}
function closedLid(sign: number, p: number, material: THREE.Material) {
  const points: number[][] = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 5 - 1,
      lon = sign * (.47 + .021 * p) + u * .187,
      lat = .196 + .105 * (1 - u * u) + sign * .005 * u;
    dir.set(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat));
    surface(dir.x, dir.y, dir.z, p, scratch, normal);
    scratch.addScaledVector(normal, .009);
    points.push(scratch.toArray());
  }
  return tube(points, .020, material);
}
type FinKind = 'pectoral' | 'tail' | 'dorsal' | 'anal';
function makeFin(kind: FinKind, sign: number, mat: THREE.Material) {
  const nu = 14,
    nv = 78,
    pos = new Float32Array((nu + 1) * (nv + 1) * 3),
    uv: number[] = [],
    idx: number[] = [];
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      uv.push(i / nu, j / nv);
      if (i < nu && j < nv) {
        const a = i * (nv + 1) + j, b = a + nv + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.45);
  const obj = new THREE.Mesh(geo, mat);
  obj.renderOrder = 3;
  const root = kind === 'tail'
    ? new THREE.Vector3(.09, .05, -1)
    : kind === 'pectoral'
    ? new THREE.Vector3(sign * .88, -.12, .455)
    : kind === 'anal'
    ? new THREE.Vector3(.02, -.68, -.74)
    : new THREE.Vector3(.08, .74, -.67);
  root.normalize();
  const template: { u: number; s: number; rim: number; spread: number; ridge: number; curve: number }[] =
    [];
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const u = i / nu, s = j / nv * 2 - 1, cap = Math.sqrt(Math.max(0, 1 - s * s));
      template.push({
        u,
        s,
        rim: (.64 + .36 * cap) *
          (1 - .006 * Math.cos(j / nv * 26 * Math.PI) - .013 * Math.cos(j / nv * 10 * Math.PI)),
        spread: u ** .80,
        ridge: Math.cos(j / nv * 26 * Math.PI) * u ** .7,
        curve: Math.sin(Math.PI * u),
      });
    }
  }
  function update(state: Simulation) {
    const p = clamp(state.p, 0, 1.03);
    surface(root.x, root.y, root.z, p, obj.position, normal);
    obj.position.addScaledVector(normal, kind === 'tail' ? -.135 : -.066);
    const t = state.time *
        (kind === 'pectoral'
          ? 33 + 13 * p + 21 * state.happy
          : kind === 'tail'
          ? 7 + 6 * p
          : 13 + 13 * p) + sign * 1.7;
    let k = 0;
    for (const { u, s, rim, spread, ridge, curve } of template) {
      const wave = Math.sin(t + u * 2.9 + s * .7) * u * u, fan = .97 + .09 * p;
      let x = 0, y = 0, z = 0;
      if (kind === 'pectoral') {
        x = sign * (u * rim * .67 + .046 * curve);
        y = -u * .17 + s * (.028 + .228 * spread) * fan + .058 * wave + .061 * curve * (1 - s * s);
        z = -u * rim * .332 + .064 * curve + wave * (.115 + .035 * p) + ridge * .005;
      } else if (kind === 'tail') {
        x = u * (.40 + .08 * curve) + wave * .115 + .005 * ridge;
        y = s * (.064 + .39 * spread) * fan + .075 * u;
        z = -u * rim * .92 - .023 * curve;
      } else {
        const top = kind === 'dorsal' ? 1 : -1;
        x = .095 * u + .057 * wave + .006 * ridge;
        y = top * u * rim * (kind === 'dorsal' ? .39 : .245);
        z = -.25 * u + s * (.04 + .22 * spread);
      }
      pos[k++] = x;
      pos[k++] = y;
      pos[k++] = z;
    }
    geo.getAttribute('position').needsUpdate = true;
    geo.computeVertexNormals();
  }
  return { obj, update };
}
export function makeSpecimen(scene: THREE.Scene, optics: Optics, state: Simulation) {
  const root = new THREE.Group();
  scene.add(root);
  const bodyShape = shapedSphere(SKIN_COLUMNS, SKIN_ROWS);
  const skin = new THREE.Mesh(bodyShape.geo, optics.body);
  skin.castShadow = true;
  root.add(skin);
  const rng = randomSource(891282),
    spineData: {
      d: THREE.Vector3;
      strain: ReturnType<typeof spineStrain>;
      seed: number;
      width: number;
      length: number;
      h: number;
      v: number;
      bend: number;
      bv: number;
    }[] = [];
  const n = 302;
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + .5 + (rng() - .5) * .46) / n,
      a = i * 2.39996323 + (rng() - .5) * .095,
      r = Math.sqrt(1 - y * y),
      d = new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
    if (y < -.66 || (d.z > .54 && y < .68) || (d.z > .74 && y < .78)) continue;
    spineData.push({
      d,
      strain: spineStrain(d),
      seed: rng(),
      width: .045 + .025 * rng(),
      length: .19 + .125 * rng() + .027 * Math.max(y, 0),
      h: 0,
      v: 0,
      bend: 0,
      bv: 0,
    });
  }
  const spineGeo = spineShape(), tints = new Float32Array(spineData.length * 3);
  spineData.forEach((s, i) => {
    tints[i * 3] = s.seed;
  });
  spineGeo.setAttribute('tintInfo', new THREE.InstancedBufferAttribute(tints, 3));
  const spines = new THREE.InstancedMesh(spineGeo, optics.spines, spineData.length);
  spines.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  spines.frustumCulled = false;
  spines.renderOrder = 2;
  root.add(spines);
  const gem = new THREE.SphereGeometry(1, 52, 36), detail = new THREE.SphereGeometry(1, 32, 22);
  const physical = (color: number, roughness: number, coat = .70) =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness,
      metalness: 0,
      clearcoat: coat,
      clearcoatRoughness: .10,
      envMapIntensity: .66,
    });
  const socketMat = physical(0xedba60, .29),
    browMat = physical(0xaf6636, .38, .4),
    lidMat = physical(0x573b29, .32),
    lipMat = physical(0xe89660, .27, .93);
  const nostrilMat = physical(0x865833, .39, .2),
    mouthMat = physical(0x451d20, .45, .28),
    tongueMat = physical(0xf39b7e, .27);
  const taps: THREE.Object3D[] = [skin];
  const eyes = ([-1, 1] as const).map((sign) => {
    const group = new THREE.Group(),
      dark = new THREE.Mesh(gem, optics.eyes),
      rim = new THREE.Mesh(gem, socketMat);
    const socket = new THREE.Group();
    group.add(socket);
    socket.add(rim, dark);
    rim.scale.set(.320, .330, .156);
    rim.position.z = -.053;
    dark.scale.set(.299, .306, .232);
    dark.position.set(0, .011, .033);
    const brow = tube(
      [[-.208, .020, -.014], [-.105, .054, .011], [.027, .062, .021], [.153, .039, .004], [
        .221,
        .003,
        -.02,
      ]],
      .023,
      browMat,
    );
    const blink = closedLid(sign, 0, lidMat);
    group.add(brow);
    root.add(group, blink);
    taps.push(dark, rim);
    return { group, sign, socket, rim, dark, brow, blink, lidP: 0 };
  });
  const lips = new THREE.Group(),
    lip = new THREE.Mesh(lipRing(), lipMat),
    cavity = new THREE.Mesh(detail, mouthMat),
    tongue = new THREE.Mesh(detail, tongueMat);
  cavity.scale.set(.114, .089, .047);
  cavity.position.z = -.019;
  tongue.scale.set(.046, .014, .012);
  tongue.position.set(.005, -.057, .004);
  lips.add(cavity, tongue, lip);
  root.add(lips);
  taps.push(lip);
  const nostrils = ([-1, 1] as const).map((sign) => {
    const nub = new THREE.Mesh(detail, nostrilMat);
    root.add(nub);
    return { sign, nub };
  });
  const fins = [
    makeFin('tail', 1, optics.fins),
    makeFin('anal', 1, optics.fins),
    makeFin('dorsal', 1, optics.fins),
    makeFin('pectoral', -1, optics.fins),
    makeFin('pectoral', 1, optics.fins),
  ];
  fins.forEach((f) => {
    root.add(f.obj);
    taps.push(f.obj);
  });
  const inst = new THREE.Object3D(), bendN = new THREE.Vector3(), anchor = new THREE.Vector3();
  let erect = 0, lastP = -9, lastEdition = '';
  function spineGoal(s: typeof spineData[number], p: number) {
    const { base, slope, curve, rest, span } = s.strain, p2 = p * p;
    const ax = base.x + slope.x * p + curve.x * p2,
      ay = base.y + slope.y * p + curve.y * p2,
      az = base.z + slope.z * p + curve.z * p2;
    const vertical = clamp(1 - state.squash, .64, 1.21);
    const area = Math.sqrt(vertical * (ax * ax + az * az) + ay * ay / (vertical * vertical));
    const stretch = .81 * (area - rest) / span + .19 * p;
    return smooth(.006 + s.seed * .055, .91 + s.seed * .09, stretch);
  }
  function snapSpines() {
    for (const s of spineData) {
      s.h = spineGoal(s, state.p);
      s.v = s.bend = s.bv = 0;
    }
  }
  function tick(h: number) {
    for (const s of spineData) {
      const goal = spineGoal(s, state.p), k = 77 + 34 * s.seed;
      s.v += ((goal - s.h) * k - s.v * 12.4) * h;
      s.h = clamp(s.h + s.v * h, -.01, 1.085);
      const target = (state.squashV * .04 * s.d.y - state.vx * .032) * (1 - .35 * s.seed);
      s.bv += ((target - s.bend) * 88 - s.bv * 8.1) * h;
      s.bend = clamp(s.bend + s.bv * h, -.36, .36);
    }
  }
  function update() {
    const p = clamp(state.p, 0, 1.03), time = state.time;
    if (lastP !== p) {
      bodyShape.update(p);
      lastP = p;
    }
    if (lastEdition !== state.edition) {
      lastEdition = state.edition;
      optics.colours(state.edition);
      const e = editions[state.edition];
      socketMat.color.set(e.fin).lerp(new THREE.Color(e.back), .36);
      browMat.color.set(e.spot).lerp(new THREE.Color(e.back), .17);
      socketMat.envMapIntensity = .38;
      nostrilMat.color.set(e.spot).multiplyScalar(.72);
      lipMat.color.set(e.cheek).lerp(new THREE.Color(0xdc8758), .45);
    }
    state.pose(root.position, root.rotation, root.scale);
    optics.uni.puff.value = p;
    optics.uni.clock.value = time;
    optics.uni.meshOn.value = +state.showMesh;
    erect = 0;
    spineData.forEach((s, i) => {
      const { d } = s;
      surface(d.x, d.y, d.z, p, inst.position, normal);
      const h = clamp(s.h, 0, 1.08);
      inst.position.addScaledVector(normal, -.023 + .016 * h);
      bendN.copy(normal);
      bendN.x += s.bend + .026 * h * Math.sin(time * 3.2 + s.seed * 31);
      bendN.z += s.bend * d.x * .7;
      bendN.normalize();
      inst.quaternion.setFromUnitVectors(yAxis, bendN);
      const width = s.width * (.79 + .53 * h);
      inst.scale.set(width, .040 + s.length * h, width * (.94 + .14 * s.seed));
      inst.updateMatrix();
      spines.setMatrixAt(i, inst.matrix);
      if (s.h > .19 + .56 * s.seed) erect++;
    });
    spines.instanceMatrix.needsUpdate = true;
    const blinkPhase = (time + 2.75) % 6.37, blinkAmount = Math.exp(-(((blinkPhase - .20) / .068) ** 2));
    const smiling = smooth(.09, .69, state.happy), open = 1 - .92 * Math.max(blinkAmount, smiling);
    for (const eye of eyes) {
      const { sign, group } = eye;
      dir.set(sign * (.537 + .025 * p), .263 + .018 * p, .81).normalize();
      surface(dir.x, dir.y, dir.z, p, group.position, normal);
      group.position.addScaledVector(normal, .013);
      group.quaternion.setFromUnitVectors(zAxis, dir.set(sign * .24 + .29, .13, 1).normalize());
      const size = 1 + .19 * p + .045 * state.gulp;
      group.scale.setScalar(size);
      eye.socket.scale.set(1, open * (.987 + .093 * p), 1);
      eye.socket.visible = smiling < .91;
      eye.blink.visible = smiling > .58;
      if (eye.blink.visible && Math.abs(p - eye.lidP) > .015) {
        const fitted = closedLid(sign, p, lidMat);
        eye.blink.geometry.dispose();
        eye.blink.geometry = fitted.geometry;
        eye.lidP = p;
      }
      eye.brow.visible = smiling < .66;
      eye.brow.position.set(sign * .022, .262 + .018 * p, .048 + .081 * p);
      eye.brow.rotation.z = sign * (.055 + .46 * p);
      eye.brow.scale.set(.74 + .23 * p - .30 * smiling, .59 + .45 * p, 1);
    }
    dir.set(0, -.119, .993).normalize();
    surface(dir.x, dir.y, dir.z, p, lips.position, normal);
    lips.position.addScaledVector(normal, .066);
    lips.quaternion.setFromUnitVectors(zAxis, dir.set(.18, -.025, 1).normalize());
    lips.scale.set(
      1 + .20 * p + .16 * state.happy,
      (1 + .17 * p + .16 * state.gulp + .11 * Math.sin(time * 24) * state.happy) * (1 - .47 * smiling),
      1 + .20 * p,
    );
    for (const { sign, nub } of nostrils) {
      dir.set(sign * .097, .052, 1).normalize();
      surface(dir.x, dir.y, dir.z, p, nub.position, normal);
      nub.position.addScaledVector(normal, .003);
      nub.quaternion.setFromUnitVectors(zAxis, normal);
      nub.scale.set(.018, .012, .008);
    }
    fins.forEach((f) => f.update(state));
    root.updateMatrixWorld();
  }
  function annotationPoint() {
    dir.set(.66, .73, -.20).normalize();
    surface(dir.x, dir.y, dir.z, state.p, anchor, normal);
    anchor.addScaledVector(normal, .022 + .22 * state.p);
    return root.localToWorld(anchor);
  }
  return {
    root,
    taps,
    update,
    tick,
    snapSpines,
    annotationPoint,
    get erect() {
      return erect;
    },
    count: spineData.length,
    body: skin,
  };
}
