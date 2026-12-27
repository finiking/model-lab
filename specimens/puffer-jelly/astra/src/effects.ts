import * as THREE from 'three';
import { clamp, mix, Simulation, smooth } from './study';

function scallop() {
  const geometry = new THREE.BufferGeometry(),
    p: number[] = [],
    colors: number[] = [],
    idx: number[] = [],
    vColor = new THREE.Color();
  const root = new THREE.Color('#e89c86'),
    edge = new THREE.Color('#ffddd2'),
    shadow = new THREE.Color('#bc8294');
  const nr = 20, na = 80;
  for (let i = 0; i <= nr; i++) {
    for (let j = 0; j <= na; j++) {
      const u = i / nr,
        v = j / na,
        angle = mix(-1.18, 1.18, v),
        ridge = (.5 + .5 * Math.cos(v * Math.PI * 24)) ** 1.8;
      const r = (.040 + .36 * u) * (.88 + .12 * Math.sin(v * Math.PI)) * (1 - .053 * u * (1 - ridge));
      p.push(
        Math.sin(angle) * r,
        Math.cos(angle) * r - .16,
        (.072 + .036 * ridge) * Math.sin(Math.PI * u * .89) * (.42 + .58 * Math.sin(v * Math.PI)) +
          .012 * ridge * u,
      );
      vColor.copy(root).lerp(edge, .24 + .68 * u).lerp(shadow, (1 - ridge) * .32);
      colors.push(vColor.r, vColor.g, vColor.b);
      if (i < nr && j < na) {
        const a = i * (na + 1) + j, b = a + na + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: .29,
    clearcoat: 1,
    clearcoatRoughness: .13,
    side: THREE.DoubleSide,
    iridescence: .28,
    iridescenceIOR: 1.32,
  });
  const shell = new THREE.Group(),
    upper = new THREE.Mesh(geometry, mat),
    lower = new THREE.Mesh(geometry, mat);
  upper.rotation.x = -.37;
  lower.rotation.x = -1.08;
  lower.scale.set(.95, .95, -.72);
  shell.add(upper, lower);
  const pearl = new THREE.Mesh(
    new THREE.SphereGeometry(.060, 24, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xffe4ce,
      roughness: .18,
      metalness: .12,
      clearcoat: 1,
      iridescence: .46,
    }),
  );
  pearl.position.set(.005, .021, -.024);
  shell.add(pearl);
  return shell;
}
export function makeEffects(scene: THREE.Scene) {
  const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(2, 2);
  g.index = base.index;
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('uv', base.getAttribute('uv'));
  const xyzr = new Float32Array(96 * 4),
    lifePhase = new Float32Array(96 * 2),
    a = new THREE.InstancedBufferAttribute(xyzr, 4).setUsage(THREE.DynamicDrawUsage),
    b = new THREE.InstancedBufferAttribute(lifePhase, 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('originSize', a);
  g.setAttribute('lifePhase', b);
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
    varying vec2 disk;varying vec2 traits;attribute vec4 originSize;attribute vec2 lifePhase;
    void main(){disk=position.xy;traits=lifePhase;vec4 eye=viewMatrix*vec4(originSize.xyz,1.0);eye.xy+=position.xy*originSize.w;gl_Position=projectionMatrix*eye;}`,
    fragmentShader: `
    varying vec2 disk;varying vec2 traits;
    void main(){float r=length(disk);if(r>=1.0)discard;
      float z=sqrt(max(.0,1.0-r*r)),f=pow(1.0-z,1.26);
      float angle=(r>1e-7?atan(disk.y,disk.x):0.0)+traits.y;
      vec3 film=.57+.36*cos(vec3(.3,2.3,4.5)+angle*1.84+z*6.5);
      vec3 col=mix(vec3(.86,.93,.96),film,.34+.59*f);
      float rim=exp(-pow(abs(r-.887)*15.0,2.0));
      vec2 k=(disk-vec2(-.35,.46))*vec2(.77,1.7);float gleam=1.0-smoothstep(.05,.20,length(k));
      float pin=1.0-smoothstep(.025,.083,length(disk-vec2(.26,.58)));
      col=mix(col,vec3(.16,.24,.34),rim*.72);col=mix(col,vec3(1.0),max(gleam,pin));
      float alpha=(.078+.55*f+.30*rim+.76*gleam+.50*pin)*(1.0-smoothstep(.73,1.0,traits.x))*(1.0-smoothstep(.97,1.0,r));
      gl_FragColor=vec4(col,clamp(alpha,0.0,.91));
      #include <colorspace_fragment>
    }`,
  });
  const pool = new THREE.Mesh(g, mat);
  pool.frustumCulled = false;
  pool.renderOrder = 5;
  scene.add(pool);
  const clam = scallop();
  scene.add(clam);
  const mouth = new THREE.Vector3();
  return (s: Simulation) => {
    let i = 0;
    for (const bl of s.bubbles) {
      const fade = clamp(bl.age / bl.life, 0, 1);
      a.setXYZW(i, bl.x, bl.y, bl.z, bl.r * (.62 + .38 * smooth(0, .21, bl.age)) * (1 + .22 * fade));
      b.setXY(i, fade, bl.phase);
      i++;
    }
    g.instanceCount = i;
    pool.visible = i > 0;
    a.needsUpdate = b.needsUpdate = true;
    clam.visible = s.clamVisible;
    if (clam.visible) {
      const f = s.feeding;
      clam.position.set(s.clamX, s.clamY, s.clamZ);
      const take = smooth(.81, 1.30, f);
      if (take) {
        s.mouthWorld(mouth);
        clam.position.lerp(mouth, take);
        clam.position.y += .25 * Math.sin(take * Math.PI);
      }
      clam.rotation.set(
        .04 - .61 * Math.min(f / .55, 1) + .18 * take,
        -.19 + f * .61,
        -.16 + .35 * Math.sin(5.2 * f),
      );
      clam.scale.setScalar(1.26 - .58 * take);
    }
  };
}
