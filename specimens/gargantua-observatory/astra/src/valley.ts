import * as THREE from 'three';

// Coordinates on the developed cylinder: x runs along the axis and s is arc length.
// The local +Y direction at every site is the artificial zenith (towards the axis).
const R = 6.36, halfX = 12.55, visibleArc = R * Math.PI * 4 / 3;
const first = 80 * Math.PI / 180, waterLevel = 6.312;
const { sin, cos, abs, min, max, floor, sqrt, PI } = Math;
const smooth = (x: number) => { const t = max(0, min(1, x)); return t * t * (3 - 2 * t); };
const rad = (s: number) => first + s / R;
function site(x: number, s: number, r: number) {
  return new THREE.Vector3(x, r * sin(rad(s)), r * cos(rad(s)));
}

function deltaSeed(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function geography(closing:boolean) {
  const arc=closing?visibleArc*.5:visibleArc;
  // A broad meander alongside the settlements and a smaller transverse aqueduct.
  function river(x: number) {
    if (closing) return 6.45+.69*sin(.75*x)+.44*cos(.42*x);
    return 13.65 + 1.47 * sin(x * .65 - .85) + 1.10 * sin(x * .31 + .5) + .54 * cos(x * 1.05);
  }
  function width(x: number) {
    if (closing) return .32+.09*cos(.7*x);
    return .47 + .08 * cos(x * 1.13) + .12 * (1 + sin(.55 * x)) + .28 * sin(.65 * x - .85) ** 2;
  }
  // Blend across the join in developed coordinates. The river and relief
  // agree on the two shared edges down to the last sampled vertex.
  function wrap(s:number, profile:(s:number)=>number) {
    if(!closing) return profile(s);
    const w=smooth((s-arc*.46)/(arc*.54));
    return profile(s+visibleArc)*(1-w)+profile(s-arc)*w;
  }
  function brook(s: number) { return wrap(s,v=>-4.5+1.14*sin(.57*v+.6)+.45*cos(.9*v)); }
  function shore(x: number, s: number) { return min(abs(s - river(x)) - width(x), abs(x - brook(s)) - .235); }
  function terrain(x: number, s: number) {
    const d = shore(x, s);
    return wrap(s, v => relief(x,v,d));
  }
  function relief(x:number,s:number,d:number) {
    const hills = (.5 + .5 * cos(.92 * x + .72 * s) * cos(.31 * s - .4 * x)) ** 2;
    const mountain = .36 * hills * (.25 + .75 * smooth((abs(s - 13) - 3) * .21));
    const bench = max(0, cos(.45 * x - s * .82) * cos(.71 * s + .5 * x));
    const terrace = Math.round((mountain + .1 * bench) * 24) / 24;
    return 6.415 - .16 * smooth((d + .18) * 3.15)
      - smooth(d * .93) * (.040 + .036 * sin(2.45 * x + .7 * s) * cos(1.57 * s - x)
        + .46 * mountain + .54 * terrace + .015 * sin(2.5 * s - x));
  }

  return { closing,arc,wrap,river,width,brook,shore,terrain };
}
type Sector = ReturnType<typeof geography>;

function waterMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { solar: {value: 1}, azure: {value: 0}, flow: {value: 0} },
    vertexShader: `
      attribute float coast;
      varying vec3 toEye, n, axis;
      varying vec2 coordinate;
      varying float d;
      void main() {
        coordinate = uv;
        d = coast;
        vec4 wp = modelMatrix * vec4(position,1.);
        toEye = cameraPosition - wp.xyz;
        n = normalize(mat3(modelMatrix)*normal);
        axis = normalize(mat3(modelMatrix)*vec3(1.,0.,0.));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float solar, azure, flow;
      varying vec3 toEye, n, axis;
      varying vec2 coordinate;
      varying float d;
      float value(vec2 cell) {
        vec3 a = fract(vec3(cell.xyx) * vec3(.1031,.0973,.1099));
        a += dot(a, a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float waves(vec2 q) {
        vec2 base = floor(q), g = fract(q);
        g = g * g * (3. - 2.*g);
        return mix(mix(value(base), value(base+vec2(1.,0.)),g.x),
                   mix(value(base+vec2(0.,1.)), value(base+1.),g.x),g.y);
      }
      void main() {
        vec2 p = coordinate - vec2(flow*.049,0.);
        float swell = waves(p*1.27);
        vec2 ripples = p*vec2(4.8,13.) + swell*2.6;
        float a = waves(ripples-vec2(.31,.64)*flow);
        float b = waves(ripples*2.24+vec2(4.6,flow));
        float c = waves(ripples*4.1 + flow*.65);
        float wave = .47*a+.34*b+.19*c;
        vec3 across = cross(n,axis);
        vec3 normal = normalize(n + across*(wave-.5)*.38 + axis*(b-.5)*.123);
        vec3 v = normalize(toEye), reflected = reflect(-v,normal);
        float fresnel = 1.-max(dot(normal,v),0.);
        float sky = clamp(.1 + .44*swell + .33*wave + .63*fresnel, 0.,1.);
        vec3 color = mix(vec3(.006,.047,.089), vec3(.14,.46,.77), sky*sky);
        float spine = exp(-31.*abs(dot(across,reflected)));
        float key = pow(max(dot(reflected,normalize(vec3(-.45,.61,.73))),0.),56.);
        float glint = smoothstep(.695,.923,wave);
        color += vec3(.58,.83,1.1) * (.52*glint + .16*fresnel*fresnel);
        color += vec3(.97,.95,.84)*(key+spine*(.14+.27*wave));
        color += vec3(.45,.48,.31)*smoothstep(-.095,.025,d)*(.16+.36*c);
        color *= mix(vec3(1.),vec3(.62,.88,1.27),azure);
        color *= .086 + .97*solar;
        color += (1.-solar)*vec3(.53,.229,.071)*smoothstep(.59,.88,wave)*swell;
        gl_FragColor = vec4(color,1.);
      }
    `
  });
}

function path(grid: number[], nx: number, ny: number) {
  const i = ny * (nx + 1);
  for(let j = 0; j < nx; j++) {
    const k = i + j;
    grid.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
  }
}

// The same triangulation is sampled for footings, avoiding floating props at steep banks.
function landMesh(group: THREE.Group, surface: THREE.MeshStandardMaterial, water: THREE.ShaderMaterial, sector:Sector) {
  const {arc,closing,shore,terrain}=sector;
  const nx = 216, ns = closing?120:240;
  const vertices: number[] = [], depths: number[] = [], riverbed: number[] = [];
  const uv: number[] = [], riverUV: number[] = [], landIndices: number[] = [], streamIndices: number[] = [];
  const heights = new Float32Array((nx + 1) * (ns + 1));
  for (let j = 0; j <= ns; j++) {
    const s = j * arc / ns;
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx * 2 - 1) * halfX, radius = terrain(x,s);
      heights[j * (nx + 1) + i] = radius;
      vertices.push(...site(x,s,radius).toArray());
      uv.push(i / nx,j / ns);
      riverbed.push(...site(x,s,waterLevel).toArray());
      riverUV.push(x,s);
      depths.push(shore(x,s));
    }
    if (j < ns) path(landIndices,nx,j);
  }
  for (let i = 0; i < landIndices.length; i += 3) {
    const a = landIndices[i], b = landIndices[i + 1], c = landIndices[i + 2];
    if (min(depths[a],depths[b],depths[c]) < .06) streamIndices.push(a,b,c);
  }
  const coast = new THREE.BufferGeometry();
  coast.setAttribute('position',new THREE.Float32BufferAttribute(riverbed,3));
  coast.setAttribute('uv',new THREE.Float32BufferAttribute(riverUV,2));
  coast.setAttribute('coast',new THREE.Float32BufferAttribute(depths,1));
  coast.setIndex(streamIndices);
  coast.computeVertexNormals();
  const fields = new THREE.BufferGeometry();
  fields.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  fields.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  fields.setIndex(landIndices);
  fields.computeVertexNormals();
  const soil = new THREE.Mesh(fields,surface);
  soil.name = 'Terraced co-op farms';
  soil.receiveShadow = true;
  const stream = new THREE.Mesh(coast,water);
  stream.name = 'Aster river / transverse irrigation channel';
  group.add(soil,stream);

  // Continuous retaining walls around all four sawn edges of the aquifer.
  const edges: number[] = [], rim: number[] = [], coords: number[] = [];
  for (let i = 0; i < nx; i++) rim.push(i);
  for (let i = 0; i < ns; i++) rim.push(i * (nx + 1) + nx);
  for (let i = nx; i > 0; i--) rim.push(ns * (nx + 1) + i);
  for (let i = ns; i > 0; i--) rim.push(i * (nx + 1));
  for (let i = 0; i < rim.length; i++) {
    const k = rim[i], x = vertices[3*k], y = vertices[3*k + 1], z = vertices[3*k + 2];
    const m = 6.515 / heights[k];
    coords.push(x,y,z,x,y*m,z*m);
    const q = i * 2, l = ((i+1) % rim.length) * 2;
    edges.push(q,l,q+1,l,l+1,q+1);
  }
  // Close the underside too, so a detached valley remains solid during inspection.
  for (let i=0; i<=ns; i++) {
    const k = coords.length / 3, s = arc * i / ns;
    coords.push(...site(-halfX,s,6.515).toArray(),...site(halfX,s,6.515).toArray());
    if (i) edges.push(k-2,k-1,k,k-1,k+1,k);
  }
  const retaining = new THREE.BufferGeometry();
  retaining.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  retaining.setIndex(edges);
  retaining.computeVertexNormals();
  const aquifer = new THREE.Mesh(retaining,new THREE.MeshStandardMaterial({color:0x6b5834,side:THREE.DoubleSide,roughness:.95}));
  aquifer.name = 'Aquifer / retaining wall';
  group.add(aquifer);

  return (x: number,s: number) => {
    const u = (x / halfX + 1) * nx / 2, v = s / arc * ns;
    const i = min(nx - 1,max(0,floor(u))), j = min(ns - 1,max(0,floor(v))), a = u - i, b = v - j;
    const k = j * (nx + 1) + i;
    return a + b < 1 ? heights[k] * (1-a-b) + heights[k+1] * a + heights[k+nx+1] * b
      : heights[k + nx + 2] * (a + b - 1) + heights[k + nx + 1] * (1 - a) + heights[k+1] * (1-b);
  };
}

function makeCanvas(size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas.getContext('2d', {willReadFrequently:true})!;
}

function agriculturalMaps(renderer: THREE.WebGLRenderer, ground: THREE.MeshStandardMaterial, sector:Sector) {
  const {arc,closing,river,width,brook}=sector;
  const size = closing?1024:1536, random = deltaSeed(closing?479:1703);
  const colors = makeCanvas(size), glow = makeCanvas(size), normal = makeCanvas(size), rough = makeCanvas(size);
  function units(c: CanvasRenderingContext2D) {
    c.setTransform(size/(2*halfX),0,0,size/arc,size/2,0);
    c.lineJoin = 'round';
    c.lineCap = 'round';
  }
  units(colors); units(glow);
  colors.fillStyle = '#52672b'; colors.fillRect(-halfX,0,2*halfX,arc);
  glow.fillStyle = 'black'; glow.fillRect(-halfX,0,2*halfX,arc);
  const hedges = ['#586827','#75833a','#97a741','#aaa645','#719538','#568436',
    '#527529','#ac993a','#ad8439','#88a74a','#83933f','#d0b559','#7a8f41',
    '#4f722a','#4f852e','#c9ae52','#afa447','#608039','#939f43','#a2b34f'];
  // Slightly skewed plots follow local contours. Seed furrows vary by farm.
  const warp = (x:number,s:number) => [x+.30*sin(.93*s+.19*x)+.18*sin(.69*x+s*.26),
    s+.42*sin(.63*x+.34*s)+.20*sin(1.04*s-.68*x)];
  let row = -2;
  while(row < arc+1) {
    const span = .50 + random()*1.14;
    let col = -halfX-2;
    while(col < halfX+1) {
      const w = .56 + random()*2.01;
      colors.beginPath();
      const u = (x:number,s:number) => { const p=warp(col+x*w,row+s*span); colors.lineTo(p[0],p[1]); };
      u(0,0); u(.5,0); u(1,0); u(1,1); u(.5,1); u(0,1);
      colors.closePath();
      colors.fillStyle = hedges[floor(random()*hedges.length)];
      colors.fill();
      colors.strokeStyle = 'rgba(43,60,17,.62)'; colors.lineWidth = random()*.041+.018; colors.stroke();
      colors.save();
      colors.clip();
      const spacing = .043 + random()*.075;
      colors.lineWidth = spacing * .4;
      colors.strokeStyle = random() < .45 ? 'rgba(255,244,159,.16)' : 'rgba(27,38,6,.21)';
      colors.beginPath();
      if (random()<.45) {
        for(let v = 0; v <= 1; v += spacing/span){ u(0,v); u(.5,v); u(1,v); const p=warp(col,row+(v+spacing/span)*span); colors.moveTo(p[0],p[1]); }
      } else {
        for(let v = 0; v <= 1; v += spacing/w){ u(v,0); u(v,1); const p=warp(col+(v+spacing/w)*w,row); colors.moveTo(p[0],p[1]); }
      }
      colors.stroke(); colors.restore();
      col += w;
    }
    row += span;
  }
  // Bright sediment edges and the darker riparian greenbelt.
  function stroke(x: (t:number)=>number, s: (t:number)=>number, from:number, to:number, w:number, tint:string) {
    colors.lineWidth = w;
    colors.strokeStyle = tint;
    colors.beginPath();
    for(let t=from;t<=to+.05;t+=.05) colors.lineTo(x(t),s(t));
    colors.stroke();
  }
  for (const d of [-1,1]) {
    for(const [w,c] of [[.58,'rgba(37,83,33,.58)'],[.22,'rgba(187,175,107,.78)'],[.075,'#d7cc90']] as const) {
      stroke(x=>x,x=>river(x)+d*width(x),-halfX,halfX,w,c);
      stroke(s=>brook(s)+d*.235,s=>s,0,arc,w*.74,c);
    }
  }
  function road(x:(t:number)=>number, s:(t:number)=>number, from:number, to:number, w:number) {
    stroke(x,s,from,to,w*1.6,'rgba(61,62,28,.78)');
    stroke(x,s,from,to,w,'#b19d69');
    stroke(x,s,from,to,w*.53,'#d6c391');
  }
  function shadow(x:number,s:number,r:number,aspect:number) {
    colors.save(); colors.translate(x,s); colors.rotate(.42); colors.scale(r*aspect,r);
    const gradient = colors.createRadialGradient(0,0,.08,0,0,1);
    gradient.addColorStop(0,'rgba(12,17,6,.97)');
    gradient.addColorStop(.52,'rgba(17,23,6,.71)');
    gradient.addColorStop(.81,'rgba(24,31,8,.35)');
    gradient.addColorStop(1,'rgba(36,36,16,0)');
    colors.fillStyle = gradient;
    colors.fillRect(-1,-1,2,2); colors.restore();
  }
  function spill(x:number,s:number,r:number) {
    const g = glow.createRadialGradient(x,s,0,x,s,r);
    g.addColorStop(0,'#ffe6a5'); g.addColorStop(.36,'#af6023'); g.addColorStop(1,'rgba(171,67,18,0)');
    glow.fillStyle = g; glow.fillRect(x-r,s-r,r*2,r*2);
  }
  function apply(){
    const pixels = colors.getImageData(0,0,size,size);
    const albedo = pixels.data, bumps = normal.createImageData(size,size), grit = rough.createImageData(size,size);
    const A = bumps.data, B = grit.data;
    for(let i=0;i<albedo.length;i+=4) {
      const jitter = random()*23-11.5;
      const lo = i>size*4 ? albedo[i-size*4+1] : albedo[i+1], left = i>3 ? albedo[i-3] : albedo[i+1];
      A[i] = 128+(left-albedo[i+1])*.62 + jitter*.65;
      A[i+1] = 128+(lo-albedo[i+1])*.62 - jitter*.75;
      A[i+2] = 248; A[i+3] = 255;
      B[i] = B[i+1] = B[i+2] = 184+random()*48+jitter;
      B[i+3] = 255;
      albedo[i]+=jitter; albedo[i+1]+=jitter; albedo[i+2]+=jitter;
    }
    colors.putImageData(pixels,0,0);
    normal.putImageData(bumps,0,0);
    rough.putImageData(grit,0,0);
    const texture = (canvas:HTMLCanvasElement,color = false) => {
      const tex = new THREE.CanvasTexture(canvas);
      tex.flipY = false;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      if(color) tex.colorSpace=THREE.SRGBColorSpace;
      return tex;
    };
    ground.map = texture(colors.canvas,true);
    ground.normalMap = texture(normal.canvas);
    ground.normalScale.set(.68,.68);
    ground.roughnessMap = texture(rough.canvas);
    ground.emissiveMap = texture(glow.canvas,true);
    ground.needsUpdate = true;
  }
  return { road, shadow, spill, apply };
}

function gabledRoof() {
  const shape = new THREE.BufferGeometry();
  const v = [[-.5,0,-.5],[-.5,1,0],[-.5,0,.5],[.5,0,-.5],[.5,1,0],[.5,0,.5]];
  const order = [0,2,1,3,4,5,0,1,4,0,4,3,1,2,5,1,5,4,0,3,5,0,5,2];
  shape.setAttribute('position',new THREE.Float32BufferAttribute(order.flatMap(i=>v[i]),3));
  shape.computeVertexNormals();
  return shape;
}

function illuminatedPoints(group: THREE.Group, positions: number[], brightness: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('candle',new THREE.Float32BufferAttribute(brightness,1));
  const m = new THREE.ShaderMaterial({
    uniforms:{ night:{value:0}, height:{value:810} },
    vertexShader:`
      attribute float candle;
      uniform float height, night;
      varying float weight;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * eye;
        float px = height * projectionMatrix[1][1] * .5 / max(.1,-eye.z);
        gl_PointSize = clamp(.156 * px,2.1,12.)*mix(.56,1.,night);
        weight = candle * clamp(.085*px,.15,1.2);
      }
    `,
    fragmentShader:`
      uniform float night;
      varying float weight;
      void main(){
        vec2 c = gl_PointCoord * 2.-1.;
        float d = dot(c,c);
        float bulb = exp(-16.*d);
        float haze = exp(-4.*d);
        vec3 lit = vec3(2.25,1.29,.55)*bulb + vec3(.53,.185,.04)*haze;
        gl_FragColor = vec4(lit * weight * (.105+1.80*night),1.);
      }
    `,
    transparent:true, blending:THREE.AdditiveBlending, depthWrite:false
  });
  const lights = new THREE.Points(g,m);
  lights.name = 'Farmstead lamps / ringway markers';
  group.add(lights);
  return m;
}

export function createValley(renderer: THREE.WebGLRenderer,closing=false) {
  const sector=geography(closing);
  const {arc,wrap,river,width,shore}=sector;
  const random = deltaSeed(closing?314956:761283);
  const pick = (a:number[]) => a[floor(random()*a.length)];
  const group = new THREE.Group();
  group.name = closing?'Rim sector / full interior':'Cylindrical watershed';
  if(closing)group.rotation.x=-4*PI/3;
  const ground = new THREE.MeshStandardMaterial({ roughness:1, emissive:0xffffff, envMapIntensity:.19 });
  const water = waterMaterial();
  const sample = landMesh(group,ground,water,sector);
  const maps = agriculturalMaps(renderer,ground,sector);
  const masonry = new THREE.MeshStandardMaterial({roughness:.84, envMapIntensity:.39});
  const plants = new THREE.MeshStandardMaterial({roughness:.91, flatShading:true, envMapIntensity:.25});
  const frames = new THREE.MeshStandardMaterial({roughness:.61, metalness:.24});
  const glass = new THREE.MeshBasicMaterial({ color:0xffffff });
  const fill = (new THREE.Color()).setRGB(1.5,.76,.25);
  const pts: number[] = [], candles: number[] = [];
  function lamp(position:THREE.Vector3, candle:number) {
    pts.push(...position.toArray()); candles.push(candle);
  }
  const flush: (()=>void)[] = [];
  const transform = new THREE.Matrix4(), scale = new THREE.Vector3(), tint = new THREE.Color();
  const vertical = new THREE.Vector3(0,1,0), axial = new THREE.Vector3(1,0,0);
  const orientation = (s:number,angle=0) => new THREE.Quaternion().setFromAxisAngle(axial,-PI/2-rad(s))
    .multiply(new THREE.Quaternion().setFromAxisAngle(vertical,angle));
  function batch(name:string,geo:THREE.BufferGeometry,mat:THREE.Material) {
    const matrices: number[] = [], colors: number[] = [];
    flush.push(()=>{
      const count = matrices.length / 16;
      if(!count) return;
      const mesh = new THREE.InstancedMesh(geo,mat,count);
      mesh.name = name;
      mesh.instanceMatrix.array.set(matrices);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colors),3);
      mesh.receiveShadow = mat!==glass;
      mesh.castShadow = mat!==glass;
      group.add(mesh);
      matrices.length = 0; colors.length = 0;
    });
    return (color:number, p:THREE.Vector3, q:THREE.Quaternion, dx:number, dy:number, dz:number)=>{
      transform.compose(p,q,scale.set(dx,dy,dz));
      matrices.push(...transform.elements);
      colors.push(...tint.setHex(color).toArray());
    };
  }
  const box = new THREE.BoxGeometry();
  const wall = batch('Farmhouses / whitewash and timber',box,masonry);
  const roof = batch('Gables and terracotta tile',gabledRoof(),masonry);
  const window = batch('Kitchen windows',box,glass);
  const spar = batch('Elevated crossings and trestles',box,frames);
  const trunk = batch('Tree stems',new THREE.CylinderGeometry(.38,.56,1,5,1,true),plants);
  const cypress = batch('Cypress groves',new THREE.ConeGeometry(.52,1,6),plants);
  const crown = batch('Orchards',new THREE.DodecahedronGeometry(.55),plants);
  const tank = batch('Cisterns',new THREE.CylinderGeometry(.52,.44,1,10),frames);
  const cap = batch('Water towers',new THREE.ConeGeometry(.54,1,10),frames);
  function beam(a:THREE.Vector3,b:THREE.Vector3,w:number,color:number) {
    const axis = b.clone().sub(a), len = axis.length();
    spar(color,a.clone().lerp(b,.5),new THREE.Quaternion().setFromUnitVectors(vertical,axis.normalize()),w,len,w);
  }
  function place(x:number,s:number,r:number,q:THREE.Quaternion) {
    const center = site(x,s,r);
    return (dx:number,dy:number,dz:number)=>new THREE.Vector3(dx,dy,dz).applyQuaternion(q).add(center);
  }

  // Occupancy on the unrolled ground excludes the open cutaway, roads and water.
  const blocks = new Map<number,number[]>();
  const key = (x:number,s:number)=>floor(2*x)+128*floor(2*s);
  function occupy(x:number,s:number,w:number) {
    const k=key(x,s);
    if(!blocks.has(k)) blocks.set(k,[]);
    blocks.get(k)!.push(x,s,w);
  }
  function clear(x:number,s:number,r:number) {
    if(abs(x)+r>halfX-.09 || s<r+.1 || s>arc-r-.1 || shore(x,s)<r*1.48+.025) return false;
    const k=key(x,s);
    for(let j=-2;j<=2;j++) for(let i=-2;i<=2;i++) {
      const row=blocks.get(k+i+j*128);
      if(row) for(let m=0;m<row.length;m+=3) {
        if((x-row[m])**2 + (s-row[m+1])**2 < (r+row[m+2])**2) return false;
      }
    }
    return true;
  }
  type Path = { x:(t:number)=>number, s:(t:number)=>number, from:number, to:number, w:number };
  const paths: Path[] = [];
  function road(p:Path) {
    paths.push(p);
    maps.road(p.x,p.s,p.from,p.to,p.w);
    let start = NaN;
    for(let t=p.from;t<p.to;t+=.078) {
      const x=p.x(t),s=p.s(t);
      occupy(x,s,p.w*.65);
      if(shore(x,s)<.075 && !Number.isFinite(start)) start=t;
      if(shore(x,s)>=.075 && Number.isFinite(start)){
        let a=start, b=t;
        while(a>p.from+.05 && shore(p.x(a),p.s(a))<.282) a-=.05;
        while(b<p.to-.05 && shore(p.x(b),p.s(b))<.282) b+=.05;
        bridge(p,a,b);
        start=NaN;
      }
    }
    let previous=site(p.x(p.from),p.s(p.from),R);
    for(let t=p.from+.14;t<p.to-.1;t+=.062){
      const x=p.x(t),s=p.s(t),pt=site(x,s,sample(x,s)-.036);
      if(pt.distanceToSquared(previous)<.246**2) continue;
      previous=pt;
      if(shore(x,s)<.36) continue;
      lamp(pt,.65+random()*.43);
      maps.spill(x,s,.14);
    }
  }
  function bridge(p:Path,from:number,to:number) {
    const count = max(7,Math.ceil((to-from)*5.65));
    const width = p.w*1.51;
    const fromR = sample(p.x(from),p.s(from))+.01, toR = sample(p.x(to),p.s(to))+.01;
    function deck(i:number,side:number,level:number) {
      const f = i/count, t = from+(to-from)*f;
      const x=p.x(t),s=p.s(t);
      const r = fromR*(1-f)+toR*f - sin(PI*f)*.171;
      const dir = Math.atan2(p.s(t+.02)-p.s(t-.02),p.x(t+.02)-p.x(t-.02));
      return site(x-side*width*sin(dir)/2,s+side*width*cos(dir)/2,r-level);
    }
    for(let i=0;i<count;i++) {
      const a = deck(i,0,0), b = deck(i+1,0,0);
      const across = deck(i,1,0).sub(deck(i,-1,0)).normalize();
      const tangent = b.clone().sub(a).normalize(), up = across.cross(tangent).normalize();
      const rot = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(tangent,up,tangent.clone().cross(up)));
      spar(0xbdad8e,a.clone().lerp(b,.5),rot,a.distanceTo(b)*1.07,.044,width);
      for(const k of [-1,1]){
        const foot = deck(i,k,0), top = deck(i,k,.079);
        beam(foot,deck(i+1,k,0),.039,0x713d2f);
        beam(foot,top,.019,0x9d4831);
        beam(top,deck(i+1,k,.079),.018,0xf1e0b1);
        lamp(top,1.35);
        if(i===count-1) {
          beam(deck(count,k,0),deck(count,k,.079),.019,0x9d4831);
          lamp(deck(count,k,.079),1.35);
        }
      }
      if(i%2===1){
        const t = from+(to-from)*i/count, x=p.x(t), s=p.s(t);
        beam(site(x,s,sample(x,s)+.018),a,.071,0x676252);
      }
    }
  }
  for (const d of [-1,1]) {
    road({x:x=>x,s:x=>river(x)+d*(width(x)+.515+.12*cos(x*.85)),from:-halfX,to:halfX,w:.113});
  }
  for(const s0 of (closing?[2.22,10.89]:[2.22,6.4,20.97,24.2])){
    road({x:x=>x,s:x=>s0+.67*cos(x*.54+s0)+.34*sin(x*.79-s0),from:-halfX,to:halfX,w:.077});
  }
  for(const x0 of [-10.1,-7.19,-1.63,2.78,7.72,11.08]){
    road({x:s=>x0+wrap(s,v=>.26*sin(.62*v+x0)),s:s=>s,from:0,to:arc,w:.107});
  }

  function tower(x:number,s:number) {
    if(!clear(x,s,.183)) return false;
    const q=orientation(s), r=sample(x,s), at=place(x,s,r,q);
    occupy(x,s,.185);
    maps.shadow(x+.083,s+.036,.19,1.65);
    for (const a of [-1,1]) for(const b of [-1,1]) {
      beam(at(a*.078,-.041,b*.078),at(a*.061,.392,b*.061),.023,0x674433);
      beam(at(a*.073,.094,b*.073),at(-a*.063,.284,b*.063),.013,0x955a38);
    }
    tank(0xe9d8b4,at(0,.433,0),q,.225,.207,.225);
    tank(0xb55435,at(0,.451,0),q,.232,.042,.232);
    cap(0x923d24,at(0,.588,0),q,.253,.113,.253);
    lamp(at(0,.654,0),1.89);
    return true;
  }
  function farmhouse(x:number,s:number,yaw:number) {
    const barn = random()<.159;
    const length = barn ? .405+random()*.113 : .219+random()*.128;
    const breadth = length*(.51+random()*.23);
    const radius = sqrt(length**2+breadth**2)*.56;
    if(!clear(x,s,radius)) return false;
    const q=orientation(s,yaw);
    let bottom = sample(x,s), summit=bottom;
    for(const a of [-length/2,length/2]) for (const b of [-breadth/2,breadth/2]) {
      const g=sample(x+a*cos(yaw)+b*sin(yaw),s-a*sin(yaw)+b*cos(yaw));
      bottom=max(bottom,g); summit=min(summit,g);
    }
    if(bottom-summit>.096) return false;
    occupy(x,s,radius);
    const at=place(x,s,bottom+.012,q), h = bottom-summit + (barn ? .21 : .105+random()*.069);
    const color = barn?pick([0xa95131,0xa03821,0xad5434]):pick([0xfbedd3,0xfff3de,0xeed9ba,0xe4be87,0xfff9ed,0xf5ebde,0xcdab73]);
    const tile = barn ? pick([0x493830,0xd8bd99,0x6d5a46]) : pick([0x96391d,0xbd5128,0x652a1c,0x7f351a,0xb05023,0x773626,0x454139,0xb05a30]);
    maps.shadow(x+.071,s+.03,radius*1.23,1.45);
    maps.spill(x,s,radius*2);
    wall(color,at(0,h*.5,0),q,length,h,breadth);
    roof(tile,at(0,h-.005,0),q,length+.042,breadth*.452,breadth+.048);
    if(!barn && random()<.58) wall(0xd5b484,at(-length*.26,h+.052,0),q,.043,.15,.04);
    const doorHeight = barn ? .155 : .103;
    wall(barn?0x663728:0x654a35,at(0,h-doorHeight*.5-.008,0),q,length+.012,doorHeight,breadth*.36);
    if(barn) {
      // Whitewashed timber braces on the sliding doors at either end.
      for(const end of [-1,1]) for(const k of [-1,1]) {
        const face = end*(length*.5+.009);
        beam(at(face,h-.157,k*breadth*.164),at(face,h-.012,-k*breadth*.164),.009,0xf2dcad);
      }
    } else {
      window(0xffd099,at(0,h+.019,0),q,length+.045,.023,.032);
    }
    for(const d of [-1,1]) {
      window(0xffddb2,at(d*length*.244,h-.061,0),q,.048,.049,breadth+.005);
      lamp(at(d*length*.244,h-.061,breadth*.5+.011),1.57);
      lamp(at(d*length*.244,h-.061,-breadth*.5-.011),1.57);
    }
    return true;
  }
  for(const p of paths) {
    for(let t=p.from+.26;t<p.to-.26;t+=.39+random()*.31) {
      const yaw = -Math.atan2(p.s(t+.02)-p.s(t-.02),p.x(t+.02)-p.x(t-.02));
      const x=p.x(t), s=p.s(t);
      const village = sin(.93*s+x*.54)+cos(1.62*x-s*.41)>.21;
      for(const d of [-1,1]) {
        if(random()<(village ? .28 : .74)) continue;
        const offset=d*(.349+.135*random());
        const u=x+offset*sin(yaw),v=s+offset*cos(yaw);
        if(random()<.057) tower(u,v);
        else farmhouse(u,v,yaw+.19*(random()-.5));
      }
    }
  }
  for (let i=0;i<(closing?99:198);i++) {
    const x=(random()-.5)*24.6,s=random()*(arc-.62)+.31;
    if(i%14===1) tower(x,s);
    else farmhouse(x,s,(random()-.5)*.67+(random()<.4 ? PI/2 : 0));
  }
  function plant(x:number,s:number,slim:boolean) {
    const w = slim ? .072+random()*.104 : .13+random()*.148;
    if(!clear(x,s,w*.439)) return;
    occupy(x,s,w*.424);
    const h = slim ? .205+random()*.316 : .136+random()*.216;
    const q=orientation(s,random()*PI), r=sample(x,s);
    const at=place(x,s,r,q);
    const color=slim?pick([0x233d1b,0x324421,0x334929,0x3b551d,0x364824,0x425829]):
      pick([0x365a22,0x476225,0x696c24,0x4f6a2a,0x41521c,0x5e7721,0x788128,0x34562c]);
    maps.shadow(x+h*.22,s+h*.104,w*.837,1.58);
    trunk(0x57422c,at(0,h*.21-.014,0),q,w*.215,h*.447,w*.215);
    if(slim) {
      cypress(color,at(0,h*.586,0),q,w,h*.85,w);
      if(random()<.48) cypress(color,at(0,h*.762,0),q,w*.83,h*.63,w*.83);
    } else crown(color,at(0,h*.644,0),q,w,h*.684,w);
  }
  // Windbreaks, stands of cypress and the occasional orchard in open pasture.
  for(const p of paths) {
    const side = random()<.5?1:-1;
    for(let t=p.from+.2;t<p.to-.18;t+=.128+random()*.074) {
      if(sin(1.9*t+p.s(0)+p.x(0))<-.31) continue;
      const a = Math.atan2(p.s(t+.02)-p.s(t-.02),p.x(t+.02)-p.x(t-.02));
      plant(p.x(t)-side*.174*sin(a),p.s(t)+side*.174*cos(a),true);
    }
  }
  for(let i=0;i<(closing?139:278);i++) {
    const x = random()*24.9-12.45, s=random()*(arc-.4)+.2, narrow=random()<.53;
    for(let j=0;j<11+random()*9;j++) {
      const a=random()*PI*2, dist=random()*.895;
      plant(x+sin(a)*dist,s+cos(a)*dist,narrow);
    }
  }
  maps.apply();
  for(const commit of flush) commit();
  const lights = illuminatedPoints(group,pts,candles);
  const bufferSize = new THREE.Vector2();

  function update(time:number,night:number,blue:number) {
    const day = 1-night;
    water.uniforms.solar.value=day;
    water.uniforms.azure.value=blue;
    water.uniforms.flow.value=time;
    lights.uniforms.night.value=night;
    lights.uniforms.height.value=renderer.getDrawingBufferSize(bufferSize).y;
    ground.color.setRGB(.115 + day*1.055,.133 + day*1.064,.176 + day*.911);
    ground.emissiveIntensity = .025 + night*.76;
    masonry.color.setScalar(.14+.92*day);
    plants.color.setScalar(.121+.927*day);
    frames.color.setScalar(.251+.749*day);
    glass.color.copy(fill).multiplyScalar(.91 + night*2.2);
  }
  update(0,0,0);
  return {group,update};
}

// Called only on explicit QA requests. Work in cylinder coordinates so even
// rotated individual tower braces and the tips of roof overhangs are checked.
export function inspectSector(group:THREE.Group,closing:boolean){
  let maxRadius=0,maxX=0,minAngle=Infinity,maxAngle=-Infinity
  let inward=1,vertices=0
  const counts:Record<string,number>={}
  const point=new THREE.Vector3(),inwardAxis=new THREE.Vector3(),normal=new THREE.Vector3()
  const local=new THREE.Matrix4()
  for(const obj of group.children){
    if(!(obj instanceof THREE.Mesh || obj instanceof THREE.Points))continue
    const pos=obj.geometry.getAttribute('position')
    const num=obj instanceof THREE.InstancedMesh?obj.count:1
    if(num>1)counts[obj.name]=num
    if(obj instanceof THREE.Points)counts.lights=pos.count
    for(let i=0;i<num;i++){
      if(obj instanceof THREE.InstancedMesh)obj.getMatrixAt(i,local)
      else local.identity()
      if(/Gables|Tree stems|Water towers/.test(obj.name)){
        inwardAxis.setFromMatrixPosition(local)
        inwardAxis.x=0
        inwardAxis.normalize().negate()
        normal.set(0,1,0).transformDirection(local)
        inward=min(inward,inwardAxis.dot(normal))
      }
      for(let j=0;j<pos.count;j++){
        point.fromBufferAttribute(pos,j).applyMatrix4(local)
        const angle=(Math.atan2(point.y,point.z)*180/PI+360)%360
        minAngle=min(minAngle,angle)
        maxAngle=max(maxAngle,angle)
        maxRadius=max(maxRadius,Math.hypot(point.y,point.z))
        maxX=max(maxX,abs(point.x))
        vertices++
      }
    }
  }
  const withinBounds=maxRadius<=6.52&&maxX<=12.55001&&minAngle>=79.9999&&maxAngle<=(closing?200:320)+.0001
  return {vertices,maxRadius,maxX,minLocalDegrees:minAngle,maxLocalDegrees:maxAngle,inwardCosine:inward,counts,withinBounds}
}
