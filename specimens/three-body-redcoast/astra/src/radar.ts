import {
  T,
  M,
  P,
  mat,
  lit,
  group,
  mesh,
  box,
  cyl,
  ball,
  rod,
  ring,
  plaque,
  beacon,
  glow,
  compact,
  canvasTexture,
  rand,
  lineSegments,
} from './model';
const R = 14,
  F = 10.8,
  depth = (r: number) => (r * r) / (4 * F),
  polar = (r: number, a: number, y = depth(r)): P => [
    r * Math.cos(a),
    y,
    r * Math.sin(a),
  ];
const panelTex = canvasTexture(256, 384, (c) => {
  c.fillStyle = '#e1e3e1';
  c.fillRect(0, 0, 256, 384);
  for (let i = 0; i < 5900; i++) {
    const x = rand() * 256,
      y = rand() * 384;
    c.fillStyle =
      rand() > 0.48 ? 'rgba(85,87,81,.11)' : 'rgba(255,255,244,.43)';
    c.fillRect(x, y, rand() * 1.6 + 0.25, rand() * 3 + 0.25);
  }
  const gr = c.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, '#4b4d4f58');
  gr.addColorStop(0.04, '#5a5e5c18');
  gr.addColorStop(0.25, '#ffffff00');
  gr.addColorStop(0.94, '#eeede700');
  gr.addColorStop(0.997, '#70757255');
  c.fillStyle = gr;
  c.fillRect(0, 0, 256, 384);
  c.strokeStyle = '#69716d';
  c.lineWidth = 2;
  c.strokeRect(0.7, 0.7, 254.6, 382.6);
  c.strokeStyle = '#faf8e8';
  c.lineWidth = 1.4;
  c.strokeRect(3, 3, 250, 378);
  for (let j = 13; j < 384; j += 42)
    for (const x of [7, 249]) {
      c.beginPath();
      c.arc(x, j, 1.9, 0, 6.29);
      c.fillStyle = '#687277';
      c.fill();
      c.fillStyle = '#f4f4e4';
      c.fillRect(x - 0.7, j - 1.8, 1.4, 1);
    }
  for (let j = 0; j < 26; j++) {
    c.strokeStyle = 'rgba(121,113,98,.1)';
    let x = rand() * 256,
      y = rand() * 384;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (rand() - 0.5) * 3, y + rand() * 108);
    c.stroke();
  }
});
function panels(g: T.Group) {
  const positions: number[] = [],
    norms: number[] = [],
    colors: number[] = [],
    uv: number[] = [];
  const bands = [0.72, 2.28, 4.05, 6.1, 8.1, 10.2, 12.17, 14];
  const segs = [12, 24, 36, 48, 60, 72, 84];
  bands.slice(1).forEach((outer, j) => {
    const inner = bands[j],
      n = segs[j];
    for (let i = 0; i < n; i++) {
      const a0 = (2 * Math.PI * i) / n + 0.0018,
        a1 = (2 * Math.PI * (i + 1)) / n - 0.0018;
      const tone = 0.61 + 0.38 * rand();
      const patina = rand();
      const tint = new T.Color().setRGB(
        tone * (0.94 + patina * 0.055),
        tone * 0.974,
        tone * (0.91 + 0.09 * (1 - patina)),
      );
      const add = (u: number, v: number) => {
        const r = inner + 0.015 + (outer - inner - 0.038) * v,
          a = a0 + (a1 - a0) * u,
          p = polar(r, a);
        positions.push(...p);
        const normal = new T.Vector3(
          -p[0] / (2 * F),
          1,
          -p[2] / (2 * F),
        ).normalize();
        norms.push(...normal.toArray());
        colors.push(tint.r, tint.g, tint.b);
        uv.push(u, v);
      };
      for (let u = 0; u < 3; u++)
        for (let v = 0; v < 2; v++) {
          const a = u / 3,
            b = (u + 1) / 3,
            c = v / 2,
            d = (v + 1) / 2;
          add(a, c);
          add(b, d);
          add(a, d);
          add(a, c);
          add(b, c);
          add(b, d);
        }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(norms, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const surface = new T.MeshStandardMaterial({
    map: panelTex,
    vertexColors: true,
    side: T.DoubleSide,
    metalness: 0.43,
    roughness: 0.56,
  });
  mesh(g, geo, surface);
}
export function makeRadar() {
  const base = group(),
    az = group(),
    assembly = group(),
    dish = group(assembly);
  const x = -0.7,
    z = -1.7;
  az.position.set(x, 8.49, z);
  az.scale.y = 0.84;
  const pad = box(base, [x, 8.44, z], [10.7, 0.65, 9.5], M.concrete);
  pad.rotation.y = 0.06;
  cyl(base, [x, 8.99, z], 4.79, 0.61, M.concrete, 48);
  cyl(base, [x, 9.42, z], 4.22, 0.34, M.iron, 72);
  ring(base, [x, 9.62, z], 4.1, 0.13, M.edge);
  for (let k = 0; k < 64; k++) {
    let a = (k / 64) * 6.283;
    const b = box(
      base,
      [x + 4.14 * Math.cos(a), 9.48, z + 4.14 * Math.sin(a)],
      [0.29, 0.31, 0.21],
      M.edge,
    );
    b.rotation.y = -a;
  }
  cyl(az, [0, 1.54, 0], 3.88, 0.62, M.steel, 56);
  box(az, [0, 2.09, 0], [6.9, 0.56, 5.81], M.iron);
  for (const s of [-1, 1]) {
    const shape = new T.Shape();
    shape.moveTo(-2.64, 2.37);
    shape.lineTo(2.62, 2.37);
    shape.lineTo(1.67, 8.28);
    shape.lineTo(0.88, 9.05);
    shape.lineTo(-0.95, 9.05);
    shape.lineTo(-1.7, 8.2);
    shape.closePath();
    const geo = new T.ExtrudeGeometry(shape, {
      depth: 1.05,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.1,
      bevelSegments: 1,
    });
    const side = mesh(az, geo, M.steel, [s * 2.73, 0, 0.06]);
    side.rotation.y = Math.PI / 2;
    rod(az, [s * 2.95, 2.6, -2.2], [s * 2.95, 8.09, 0.6], 0.22, M.edge, 8);
    rod(az, [s * 2.99, 2.6, 2.1], [s * 2.99, 7.99, -0.72], 0.19, M.edge, 8);
    const axle = cyl(az, [s * 3.1, 8.16, 0], 1.05, 1.74, M.dark, 48);
    axle.rotation.z = Math.PI / 2;
    const cap = cyl(az, [s * 4.03, 8.16, 0], 0.78, 0.21, M.edge, 48);
    cap.rotation.z = Math.PI / 2;
    for (let k = 0; k < 10; k++) {
      let a = k * 0.628;
      const b = cyl(
        az,
        [s * 4.17, 8.16 + 0.58 * Math.cos(a), 0.58 * Math.sin(a)],
        0.085,
        0.09,
        M.brass,
        6,
      );
      b.rotation.z = Math.PI / 2;
    }
    for (let k = 0; k < 26; k++) {
      const a = -1.23 + k * 0.096;
      const y = 8.1 - 3.88 * Math.cos(a),
        zz = 3.88 * Math.sin(a);
      const tooth = box(az, [s * 3.56, y, zz], [0.52, 0.53, 0.37], M.iron);
      tooth.rotation.x = -a;
      if (k % 4 === 0)
        rod(az, [s * 3.56, 8.17, 0], [s * 3.56, y, zz], 0.15, M.edge, 8);
      if (k < 25)
        rod(
          az,
          [s * 3.56, y, zz],
          [
            s * 3.56,
            8.1 - 3.88 * Math.cos(a + 0.096),
            3.88 * Math.sin(a + 0.096),
          ],
          0.21,
          M.brass,
          8,
        );
    }
  }
  box(az, [0, 4.07, -2.1], [4.43, 2.27, 2.4], M.olive);
  box(az, [0, 5.29, -2.1], [4.65, 0.22, 2.64], M.concrete);
  for (let k = 0; k < 11; k++)
    box(az, [-1.54 + k * 0.31, 3.98, -3.34], [0.12, 1.35, 0.095], M.dark);
  for (let j = 0; j < 2; j++)
    rod(
      az,
      [-3.92 + j * 0.65, 1.95, 2.44],
      [-3.92 + j * 0.65, 7.48, 1.27],
      0.064,
      M.brass,
    );
  for (let j = 0; j < 14; j++)
    rod(
      az,
      [-3.92, 2.11 + j * 0.383, 2.42 - j * 0.082],
      [-3.27, 2.11 + j * 0.383, 2.42 - j * 0.082],
      0.054,
      M.edge,
    );
  plaque(
    az,
    [0.04, 3.7, 2.81],
    4.23,
    1.04,
    '红岸基地 · 01 号天线',
    'RCB / ANTENNA 01',
    '#394b4a',
    '#eee6cb',
  );
  plaque(
    az,
    [3.83, 4.25, 0.72],
    2.95,
    1.06,
    '绝密 · 雷达峰',
    'RADAR PEAK',
    '#595343',
    '#f4e9c6',
    Math.PI / 2,
  );
  for (let i = 0; i < 5; i++)
    box(az, [0, 2.44 + i * 0.265, 2.779], [4.94, 0.063, 0.054], M.edge);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      box(az, [side * 3.45, 2.64 + i * 0.34, 1.35], [0.13, 0.14, 0.94], M.edge);
    }
  }
  for (const side of [-1, 1]) {
    rod(
      az,
      [side * 2.14, 2.6, 2.64],
      [side * 2.55, 4.85, 1.63],
      0.37,
      M.olive,
      20,
    );
    rod(
      az,
      [side * 2.52, 4.41, 1.83],
      [side * 2.84, 7.65, 0.66],
      0.19,
      M.edge,
      20,
    );
    for (let q = 0; q < 6; q++)
      cyl(
        az,
        [side * 2.27, 3.15 + q * 0.22, 2.31 - q * 0.093],
        0.356,
        0.063,
        M.brass,
        16,
      );
  }
  const top = 18.2;
  assembly.position.set(x, top, z);
  panels(dish);
  for (const [a, stencil] of [
    [2.7, '01'],
    [4.18, 'RCB · 1971'],
  ] as [number, string][]) {
    const radius = 12.9,
      point = polar(radius, a);
    const mark = canvasTexture(512, 144, (c) => {
      c.fillStyle = '#754b3f';
      c.font = '700 100px "DIN Condensed",sans-serif';
      c.textAlign = 'center';
      c.fillText(stencil, 256, 112, 490);
    });
    const ink = new T.MeshStandardMaterial({
      map: mark,
      roughness: 0.76,
      metalness: 0.24,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const t = new T.Vector3(-Math.sin(a), 0, Math.cos(a)),
      v = new T.Vector3(Math.cos(a), radius / (2 * F), Math.sin(a)).normalize(),
      n = t.clone().cross(v).normalize();
    const label = mesh(
      dish,
      new T.PlaneGeometry(stencil === '01' ? 2.34 : 3.68, 1.08),
      ink,
      point,
    );
    label.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(t, v, n));
    label.position.addScaledVector(n, 0.06);
    label.castShadow = false;
  }
  for (const r of [2.25, 4.04, 6.07, 8.07, 10.16, 12.12, 13.97])
    ring(
      dish,
      [0, depth(r) - 0.026, 0],
      r,
      r === 13.97 ? 0.13 : 0.055,
      M.edge,
      144,
    );
  const rads = [1.18, 4.04, 7.01, 10.14, 13.96],
    under = (r: number) => depth(r) - (0.56 + 1.05 * (r / R));
  for (let j = 0; j < 48; j++) {
    const a = (j * Math.PI) / 24,
      b = a + Math.PI / 24;
    for (let k = 0; k < rads.length - 1; k++) {
      const r = rads[k],
        s = rads[k + 1];
      rod(
        dish,
        polar(r, a, under(r)),
        polar(s, a, under(s)),
        0.085,
        M.steel,
        5,
      );
      rod(
        dish,
        polar(r, a, depth(r) - 0.14),
        polar(s, a, depth(s) - 0.14),
        0.079,
        M.iron,
        5,
      );
      rod(
        dish,
        polar(r, a, under(r)),
        polar(s, a, depth(s) - 0.14),
        0.061,
        M.edge,
        5,
      );
      rod(dish, polar(r, a, under(r)), polar(r, b, under(r)), 0.075, M.iron, 5);
      if (j % 2 === 0)
        rod(
          dish,
          polar(r, a, under(r)),
          polar(s, b, under(s)),
          0.046,
          M.edge,
          5,
        );
    }
    rod(dish, polar(R, a, under(R)), polar(R, b, under(R)), 0.089, M.edge);
    rod(
      dish,
      polar(R, a, under(R)),
      polar(R, b, depth(R) - 0.15),
      0.076,
      M.edge,
    );
    rod(
      dish,
      polar(R, a, under(R)),
      polar(R, a, depth(R) - 0.13),
      0.068,
      M.steel,
    );
  }
  ring(dish, [0, under(R), 0], R, 0.105, M.steel, 128);
  cyl(dish, [0, 0.09, 0], 0.77, 0.22, M.dark, 40);
  ring(dish, [0, 0.23, 0], 0.64, 0.105, M.edge, 44);
  for (let j = 0; j < 4; j++) {
    const a = 0.785 + (j * Math.PI) / 2,
      lo = 12.92;
    const t1 = polar(0.74, a, F - 0.25),
      t2 = polar(0.65, a + 0.25, F + 0.63);
    rod(dish, polar(lo, a), t1, 0.123, M.iron, 10);
    rod(dish, polar(lo, a + 0.108), t2, 0.093, M.edge, 8);
    for (let k = 1; k < 8; k++) {
      const v1 = new T.Vector3(...polar(lo, a)).lerp(
        new T.Vector3(...t1),
        k / 8,
      );
      const v2 = new T.Vector3(...polar(lo, a + 0.108)).lerp(
        new T.Vector3(...t2),
        (k + 1) / 8,
      );
      rod(dish, v1.toArray() as P, v2.toArray() as P, 0.046, M.steel);
    }
    const shoe = box(
      dish,
      polar(lo, a, depth(lo) + 0.07),
      [0.7, 0.3, 0.7],
      M.dark,
    );
    shoe.rotation.y = -a;
  }
  cyl(dish, [0, F - 0.92, 0], 0.27, 1.5, M.red, 30, 0.68);
  cyl(dish, [0, F - 0.14, 0], 0.82, 0.28, M.brass, 40);
  cyl(dish, [0, F + 0.32, 0], 0.55, 0.73, M.steel, 36);
  for (let k = 0; k < 5; k++)
    ring(
      dish,
      [0, F + 0.03 + k * 0.13, 0],
      0.55,
      0.065,
      k % 2 ? M.copper : M.edge,
      40,
    );
  cyl(dish, [0, F + 0.99, 0], 0.48, 0.63, M.red, 36, 0.28);
  ball(dish, [0, F + 1.34, 0], [0.33, 0.25, 0.33], M.amber);
  glow(dish, [0, F + 1.37, 0], 2.36, 0xff733c, 0.75);
  for (const a of [1.27, 3.58, 5.28])
    beacon(dish, polar(13.98, a, depth(R) + 0.21));
  for (const s of [-1, 1]) {
    rod(
      dish,
      [s * 2.04, -0.65, -0.6],
      [s * 3.31, -2.08, -5.2],
      0.28,
      M.iron,
      10,
    );
    box(dish, [s * 3.13, -2.14, -5.42], [2.91, 1.86, 2.97], M.steel);
    for (let i = 0; i < 8; i++)
      box(
        dish,
        [s * 3.13, -2.14, -6.5 + i * 0.29],
        [3.05, 2.01, 0.085],
        M.dark,
      );
  }
  for (const side of [-1, 1]) {
    rod(
      dish,
      [side * 1.68, -0.41, 0],
      [side * 2.81, -2.32, 0],
      0.37,
      M.steel,
      16,
    );
    rod(
      dish,
      [side * 4.5, -0.18, -1.1],
      [side * 2.81, -2.32, 0],
      0.24,
      M.edge,
      8,
    );
    cyl(dish, [side * 2.8, -1.56, 0], 0.57, 1.62, M.olive, 24);
  }
  compact(dish);
  compact(az);
  compact(base);
  const beam = group(dish);
  beam.position.y = F + 1.43;
  const energy = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { power: { value: 0.62 }, time: { value: 0 } },
    vertexShader: `varying float vH;varying vec3 vN;varying vec3 vV;void main(){vH=uv.y;vec4 mv=modelViewMatrix*vec4(position,1.);vV=-mv.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying float vH;varying vec3 vN;varying vec3 vV;uniform float power;uniform float time;void main(){float f=pow(max(1.-abs(dot(normalize(vN),normalize(vV))),1e-5),2.4);float fade=pow(max(1.-vH,1e-5),1.7);float p=.85+.15*sin(vH*24.-time*4.);gl_FragColor=vec4(vec3(1.,.24,.055),(.026+.10*f)*fade*p*power);}`,
  });
  const len = 22;
  const cone = mesh(
    beam,
    new T.CylinderGeometry(2.42, 0.16, len, 72, 1, true),
    energy,
    [0, len * 0.5, 0],
  );
  cone.castShadow = false;
  const beamRings: T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>[] = [];
  const torus = new T.TorusGeometry(1, 0.039, 7, 96);
  for (let i = 0; i < 9; i++) {
    const m = new T.MeshBasicMaterial({
      color: 0xff9558,
      transparent: true,
      opacity: 0.64,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const r = new T.Mesh(torus, m);
    beam.add(r);
    r.rotation.x = Math.PI / 2;
    beamRings.push(r);
  }
  const coreMat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader:
      'varying float t;void main(){t=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying float t;void main(){gl_FragColor=vec4(1.,.24,.046,.62*pow(max(1.-t,1e-5),2.));}',
  });
  const core = mesh(
    beam,
    new T.CylinderGeometry(0.027, 0.074, 17, 10, 1, true),
    coreMat,
    [0, 8.5, 0],
  );
  core.castShadow = false;
  const fine = lineSegments(beam, [0, 0, 0, 0, 18, 0], 0xff9a71, 0.21);
  const pulses = Array.from({ length: 3 }, () => {
    const m = new T.MeshBasicMaterial({
      color: 0xff7040,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const s = new T.Mesh(torus, m);
    s.rotation.x = Math.PI / 2;
    beam.add(s);
    return s;
  });
  const normal = new T.Vector3();
  function update(
    time: number,
    p: number,
    surge: number,
    weather: string,
    track = 0,
    probeLocation = new T.Vector3(-13.5, 30.65, -0.6),
  ) {
    const aimTime = surge > 0 ? time - (1 - surge) * 3.2 : time;
    const azimuth = 1.67 + Math.sin(aimTime * 0.081) * 0.065 + surge * 0.047,
      tilt = 0.563 + Math.sin(aimTime * 0.105) * 0.028 - surge * 0.042;
    normal.set(
      Math.sin(tilt) * Math.sin(azimuth),
      Math.cos(tilt),
      Math.sin(tilt) * Math.cos(azimuth),
    );
    const target = probeLocation
      .clone()
      .sub(new T.Vector3(x, top + p * 12.5, z))
      .normalize();
    normal.lerp(target, track * (1 - surge)).normalize();
    dish.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), normal);
    az.rotation.y = Math.atan2(normal.x, normal.z) - 1.18;
    assembly.position.y = top + p * 12.5;
    const intensity =
      (weather === 'broadcast' ? 1 : weather === 'blizzard' ? 0.46 : 0.28) +
      surge * 1.5;
    energy.uniforms.power.value = intensity;
    energy.uniforms.time.value = time;
    beamRings.forEach((r, i) => {
      const u = (i / beamRings.length + time * 0.105) % 1;
      r.position.y = 0.36 + u * 18;
      r.scale.setScalar(0.21 + u * 2.13 + surge * 0.29);
      r.material.opacity =
        Math.min(0.78, 1.3 * u + 0.13) * (1 - u) * intensity * 1.35;
      r.material.color.setRGB(1, 0.16 + 0.2 * (1 - u), 0.055);
    });
    fine.visible = weather === 'broadcast' || surge > 0.2;
    pulses.forEach((pulse, i) => {
      const t = (1 - surge) * 3.2 - i * 0.14;
      pulse.visible = surge > 0 && t >= 0 && t < 1.65;
      if (pulse.visible) {
        pulse.position.y = 0.33 + t * 13.5;
        pulse.scale.setScalar(0.31 + t * 2.04);
        pulse.material.opacity = 0.89 * (1 - t / 1.65);
      }
    });
  }
  update(0, 0, 0, 'broadcast');
  return { base, az, assembly, dish, beam, normal, update };
}
