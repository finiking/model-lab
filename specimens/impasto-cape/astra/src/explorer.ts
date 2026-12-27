import * as T from 'three';
import { Batch, rand, Strokes, v } from './world';
import { type Paint } from './shaders';
import { type Ink } from './palettes';

export function explorer(p: Paint) {
  const root = new T.Group(), body = new T.Group();
  root.add(body);
  const torso = new Batch();
  torso.ball(0, 1.21, 0, .33, .55, .22, 'night', 2);
  torso.ball(0, .92, 0, .29, .27, .20, 'slate');
  torso.cyl(0, 1.81, -.02, .117, .135, .29, 'cliffLight', 12);
  torso.ball(0, 1.994, -.02, .222, .27, .217, 'cliffLight', 2);
  torso.ball(0, 2.084, .046, .234, .212, .216, 'bark', 2);
  for (const side of [-1, 1]) {
    torso.ball(side * .214, 1.995, .006, .038, .073, .041, 'cliffLight');
    torso.ball(side * .086, 2.013, -.213, .024, .033, .014, 'night');
    torso.rod(v(side * .06, 2.071, -.204), v(side * .126, 2.058, -.187), .011, 'bark', .008, 5);
  }
  torso.ball(0, 1.963, -.233, .052, .058, .056, 'cliffLight');
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI / 9;
    if (Math.sin(a) < -.48) continue;
    torso.ball(
      Math.cos(a) * .193,
      2.008 + Math.sin(i * 5.7) * .029,
      .012 + Math.sin(a) * .188,
      .068,
      .108,
      .068,
      'bark',
    );
  }
  torso.ball(-.027, 2.194, .008, .283, .108, .259, 'slate', 2);
  torso.ball(.028, 2.28, .014, .036, .04, .035, 'night');
  torso.ball(0, 1.735, -.004, .31, .123, .257, 'wheatLight', 2);
  body.add(torso.mesh(p, 95));
  const legs: T.Group[] = [];
  for (const side of [-1, 1]) {
    const g = new T.Group(), b = new Batch();
    b.rod(v(0, 0, 0), v(.018 * side, -.37, .018), .138, 'night', .113, 9);
    b.rod(v(.018 * side, -.36, .018), v(.013 * side, -.72, .005), .112, 'slate', .081, 8);
    b.rod(v(.016 * side, -.52, .015), v(.014 * side, -.8, -.013), .107, 'bark', .09, 9);
    b.ball(.012 * side, -.813, -.063, .115, .09, .186, 'bark');
    g.add(b.mesh(p, 72));
    g.position.set(.148 * side, .923, 0);
    body.add(g);
    legs.push(g);
  }
  const arms: T.Group[] = [];
  for (const side of [-1, 1]) {
    const g = new T.Group(), b = new Batch();
    b.rod(v(0, 0, 0), v(.115 * side, -.3, .01), .133, 'cloth', .104);
    b.rod(v(.115 * side, -.3, .01), v(.199 * side, -.51, -.085), .1, 'night', .07);
    b.ball(.204 * side, -.542, -.081, .081, .105, .085, 'cliffLight');
    g.add(b.mesh(p, 72));
    g.position.set(side * .317, 1.585, -.02);
    arms.push(g);
    body.add(g);
  }
  const lamp = new Batch();
  const lx = .215, ly = -.99, lz = -.084;
  lamp.rod(v(lx - .092, ly + .195, lz), v(lx, ly + .435, lz), .02, 'brass');
  lamp.rod(v(lx, ly + .435, lz), v(lx + .092, ly + .195, lz), .02, 'brass');
  lamp.cyl(lx, ly, lz, .129, .116, .291, 'sun', 6);
  lamp.cyl(lx, ly + .196, lz, .068, .164, .115, 'slate', 8);
  lamp.cyl(lx, ly - .177, lz, .14, .115, .06, 'brass', 8);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    lamp.rod(
      v(lx + .12 * Math.cos(a), ly - .15, lz + .12 * Math.sin(a)),
      v(lx + .135 * Math.cos(a), ly + .146, lz + .135 * Math.sin(a)),
      .014,
      'bark',
      .017,
      5,
    );
  }
  arms[1].add(lamp.mesh(p, 85));
  const light = new T.Object3D();
  light.position.set(lx, ly, lz);
  arms[1].add(light);
  const cape = new Batch(), s = new Strokes();
  function cloth(t: number, a: number) {
    const w = .29 + .22 * Math.sin(Math.min(1, t * 5) * Math.PI / 2) + .115 * t, r = .194 + .067 * t;
    return v(
      Math.sin(a) * w - .17 * t * t + .038 * Math.sin(6 * a) * t,
      1.747 - 1.075 * t + .112 * Math.cos(a * 3.3) * t * t + .065 * Math.sin(a) * t,
      .022 + r * Math.cos(a) + .27 * t * t + .091 * t * Math.cos(a * 6),
    );
  }
  // The ochre scarf has a free end that lifts into the coastal wind.
  for (let k = 0; k < 12; k++) {
    const f = k / 12, F = (k + 1) / 12;
    const tail = (t: number, edge: number) =>
      v(
        -.10 - t * .81,
        1.748 - .27 * t + .10 * Math.sin(t * 8.2) + edge * .062 * (1 - t * .46),
        .19 + .14 * t + .031 * Math.sin(t * 8.2),
      );
    cape.tri(tail(f, -1), tail(F, -1), tail(f, 1), 'wheatLight');
    cape.tri(tail(f, 1), tail(F, -1), tail(F, 1), 'wheatLight');
  }
  const colors: Ink[] = ['cloth', 'red', 'cloth', 'cloth', 'flower'];
  for (let i = 0; i < 20; i++) {
    for (let j = 0; j < 13; j++) {
      const a = -1.92 + i * 3.84 / 20,
        A = a + 3.84 / 20,
        t = j / 13,
        Tt = (j + 1) / 13,
        col: Ink = j === 12 ? 'red' : colors[Math.floor(i / 3) % 5];
      cape.tri(cloth(t, a), cloth(Tt, a), cloth(t, A), col);
      cape.tri(cloth(Tt, a), cloth(Tt, A), cloth(t, A), col);
    }
  }
  for (let i = 0; i < 590; i++) {
    const a = (rand() - .5) * 3.8, t = .04 + rand() * .89, q = cloth(t, a);
    const dx = .029 * Math.cos(a);
    s.add(
      q.x + .004 * Math.sin(a),
      q.y,
      q.z + .0035 * Math.cos(a),
      .028 * Math.sin(a),
      -.065 - rand() * .08,
      .021,
      dx,
      .001,
      -.025 * Math.sin(a),
      rand() < .65 ? 'cloth' : 'red',
      5,
    );
  }
  // A stitched border and a diagonal leather strap make the silhouette legible from behind.
  for (let i = 0; i < 26; i++) {
    let a = -1.9 + i * 3.8 / 26;
    cape.rod(cloth(.95, a), cloth(.95, a + 3.8 / 26), .012, 'wheat', .012, 5);
  }
  const capeMesh = cape.mesh(p), capeBrushes = s.mesh(p);
  body.add(capeMesh, capeBrushes);
  const baseCape = new Float32Array(capeMesh.geometry.getAttribute('position').array),
    baseStrokes = new Float32Array(capeBrushes.geometry.getAttribute('iP').array);
  const pack = new Batch();
  for (let i = 0; i < 11; i++) {
    const f = i / 11, F = (i + 1) / 11;
    pack.rod(
      v(-.31 + .66 * f, 1.69 - .66 * f, .258 + .22 * f),
      v(-.31 + .66 * F, 1.69 - .66 * F, .258 + .22 * F),
      .033,
      'bark',
      .033,
      6,
    );
  }
  pack.box(.264, .966, .403, .283, .257, .144, 'bark', -.12);
  pack.box(.264, 1.045, .49, .286, .102, .033, 'cliff', -.12);
  pack.box(.263, 1.014, .515, .047, .068, .027, 'brass');
  for (const dx of [-.115, .115]) {
    pack.rod(v(.264 + dx, .86, .48), v(.264 + dx, 1.03, .50), .009, 'cliffLight', .008, 5);
  }
  body.add(pack.mesh(p, 130));
  const glowMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {},
    vertexShader:
      `varying vec2 u;void main(){u=uv-.5;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}`,
    fragmentShader:
      `varying vec2 u;void main(){float r=length(u)*2.;float a=pow(max(0.,1.-r),3.);gl_FragColor=vec4(1.,.61,.17,a*.61);}`,
  });
  const glow = new T.Mesh(new T.PlaneGeometry(.92, .92), glowMat);
  light.add(glow);
  let phase = 0;
  return {
    root,
    count: s.data.length / 3,
    glow,
    update(time: number, dt: number, speed: number, air: boolean) {
      phase += dt * (speed > 4 ? 10 : 7.5) * Math.min(speed, 1);
      const move = Math.min(speed / 2, 1), gait = Math.sin(phase);
      legs[0].rotation.x = gait * .67 * move - (air ? .24 : 0);
      legs[1].rotation.x = -gait * .67 * move + (air ? .4 : 0);
      arms[0].rotation.x = -gait * .42 * move;
      arms[1].rotation.x = gait * .21 * move - .08;
      body.position.y = .015 * Math.sin(time * 1.8) + Math.abs(Math.sin(phase)) * .057 * move;
      const deform = (attr: T.BufferAttribute | T.InterleavedBufferAttribute, src: Float32Array) => {
        for (let i = 0; i < attr.count; i++) {
          let x = src[i * 3], y = src[i * 3 + 1], z = src[i * 3 + 2], t = Math.max(0, (1.75 - y) / 1.08);
          attr.setXYZ(
            i,
            x + .095 * t * t * Math.sin(time * 2.3 + z * 5 + y * 3),
            y + .029 * t * Math.sin(x * 11 + time * 2.8),
            z + t * t * (.078 * Math.sin(x * 10 - time * 3.6) + move * .22),
          );
        }
        attr.needsUpdate = true;
      };
      deform(capeMesh.geometry.getAttribute('position'), baseCape);
      deform(capeBrushes.geometry.getAttribute('iP'), baseStrokes);
      light.getWorldPosition(p.u.uLamp.value);
    },
  };
}
export function atmosphere(scene: T.Scene, p: Paint, beacon: T.Vector3) {
  const axis = v(0, 1, 0), beamGeo = new T.ConeGeometry(4.48, 72, 40, 1, true);
  beamGeo.translate(0, -36, 0);
  beamGeo.rotateX(Math.PI);
  const beamMat = new T.ShaderMaterial({
    uniforms: p.u,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader:
      `varying float f;varying vec3 n,d;void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;f=position.y/72.;n=normalize(mat3(modelMatrix)*normal);d=cameraPosition-w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:
      `uniform float uPalette;varying float f;varying vec3 n,d;void main(){float a=pow(max(0.,1.-f),1.6)*(.026+.12*abs(dot(normalize(n),normalize(d))));gl_FragColor=vec4(1.,.77,.39,a*(uPalette<.5?1.65:1.));}`,
  });
  const beam = new T.Mesh(beamGeo, beamMat);
  beam.position.copy(beacon);
  beam.renderOrder = 2;
  scene.add(beam);
  const halo = new T.Mesh(
    new T.PlaneGeometry(4.2, 4.2),
    new T.ShaderMaterial({
      uniforms: p.u,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        `varying vec2 xy;void main(){xy=uv-.5;vec4 pos=modelViewMatrix*vec4(0.,0.,0.,1.);pos.xy+=position.xy;gl_Position=projectionMatrix*pos;}`,
      fragmentShader:
        `uniform float uPalette;varying vec2 xy;void main(){float r=length(xy)*2.;float glow=exp(-r*r*7.)*(1.-smoothstep(.7,1.,r));gl_FragColor=vec4(1.,.75,.3,glow*(uPalette<.5?.44:.23));}`,
    }),
  );
  halo.renderOrder = 3;
  beam.add(halo);
  const flock = new T.Group();
  for (let i = 0; i < 9; i++) {
    const bird = new Batch();
    for (const side of [-1, 1]) {
      bird.tri(v(0, 0, 0), v(.46 * side, .21, .04), v(.24 * side, .01, .12), 'slate');
      bird.tri(v(.46 * side, .21, .04), v(.91 * side, .14, .15), v(.24 * side, .01, .12), 'slate');
    }
    const m = bird.mesh(p, 35);
    m.position.set(-14 - i * .98, 10 + Math.sin(i * 1.9) * .66, -34 - i * .63);
    m.scale.setScalar(.52 + rand() * .32);
    m.rotation.z = (rand() - .5) * .39;
    flock.add(m);
  }
  scene.add(flock);
  const flurry = new Strokes();
  for (let i = 0; i < 450; i++) {
    flurry.add(
      (rand() - .5) * 32,
      rand() * 11,
      (rand() - .5) * 32,
      .082,
      .055,
      .035,
      -.045,
      .061,
      .031,
      'snow',
      6,
    );
  }
  const flakes = flurry.mesh(p);
  scene.add(flakes);
  return {
    beam,
    update(t: number, player: T.Vector3) {
      const a = t * .24 - 1.08;
      p.u.uBeam.value.set(Math.sin(a), -.21 - .12 * (1 - Math.cos(a)), Math.cos(a)).normalize();
      beam.quaternion.setFromUnitVectors(axis, p.u.uBeam.value);
      flock.position.set(Math.sin(t * .07) * 3, Math.sin(t * .34) * .4, Math.cos(t * .09) * 1.4);
      flock.children.forEach((q, i) => q.scale.y = .66 + .4 * Math.sin(t * 2 + i * 2));
      flakes.visible = p.u.uPalette.value === 3;
      flakes.position.set(player.x, player.y - 1, player.z);
    },
  };
}
