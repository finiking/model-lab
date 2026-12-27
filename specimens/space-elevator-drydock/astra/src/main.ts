import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { V, v, group, materials, smooth, lineBatch, hoop } from './core';
import { environment, backdrop, ocean, clouds, corona, auroras, beam, Weather } from './atmosphere';
import { harbor, transfer, tether } from './ascent';
import { gantry, starship, shipyardTraffic } from './shipyard';
import { dysonArc } from './dyson';
import { Soundscape } from './audio';
import { HUD, View } from './hud';
import './style.css';
interface Options {
    view?: View;
    weather?: Weather;
    exploded?: boolean;
    explodeProgress?: number;
    ignite?: boolean;
    hudHidden?: boolean;
    time?: number;
    autoOrbit?: boolean;
}
const canvas = document.querySelector<HTMLCanvasElement>('#space')!, renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.03;
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.info.autoReset = false;
const scene = new T.Scene(), camera = new T.OrthographicCamera(-55, 55, 31, -31, .1, 300), pmrem = environment(renderer);
scene.environment = pmrem.texture;
scene.environmentIntensity = .88;
const sky = backdrop(scene), m = materials(renderer);
m.gold.envMap = pmrem.texture;
m.gold.envMapIntensity = 1.34;
m.gold.roughness = .91;
const hemi = new T.HemisphereLight(0xc6deff, 0x477da7, 1.04);
scene.add(hemi);
const key = new T.DirectionalLight(0xffdb96, 3.45);
key.position.set(32, 39, -18);
key.target.position.set(0, 22, 0);
key.castShadow = true;
Object.assign(key.shadow.camera, { left: -35, right: 35, top: 32, bottom: -32, near: 1, far: 112 });
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -.00032;
key.shadow.normalBias = .037;
key.shadow.radius = 1.4;
scene.add(key, key.target);
const fill = new T.DirectionalLight(0x92cfff, 1.20);
fill.position.set(-22, 18, 25);
fill.target.position.set(0, 19, 0);
scene.add(fill, fill.target);
const rim = new T.DirectionalLight(0xffc889, 1.27);
rim.position.set(5, 36, -34);
rim.target.position.set(0, 23, 0);
scene.add(rim, rim.target);
const bounce = new T.DirectionalLight(0x68bfff, .75);
bounce.position.set(-4, -5, 9);
bounce.target.position.set(0, 21, 0);
scene.add(bounce, bounce.target);
const root = group(scene);
const groups = { anchor: group(root), breakwater: group(root), tether: group(root), hub: group(root), cloud: group(root), gantry: group(root), ark: group(root), dyson: group(root) };
type Component = keyof typeof groups;
const assembly: Record<Component, V> = { anchor: [0, 0, 0], breakwater: [0, 0, 0], tether: [0, 0, 0], hub: [0, 20.3, 0], cloud: [0, 16.59, 0], gantry: [0, 30.72, 0], ark: [-.46, 34.36, .08], dyson: [.40, 28.95, -13.6] };
const separation: Record<Component, V> = { dyson: [-12.40, 6.79, -3.57], gantry: [11.20, 5.32, -4.90], ark: [-12.10, -2.18, 7.65], hub: [-5.99, 1.58, -1.62], tether: [5.31, .39, .50], cloud: [17.10, -2.36, -2.55], anchor: [-10.2, -1.48, -1.94], breakwater: [15.8, -1.77, 5.47] };
groups.ark.rotation.y = groups.gantry.rotation.y = -.225;
groups.ark.scale.x = 1.215;
groups.gantry.scale.x = 1.17;
groups.anchor.scale.set(1.185, 1, 1.16);
groups.breakwater.scale.copy(groups.anchor.scale);
const waters = ocean(groups.anchor);
harbor(groups.anchor, groups.breakwater, m);
const cars = tether(groups.tether, m);
const stationStrobes = transfer(groups.hub, m);
const cloud = clouds(groups.cloud);
const yard = gantry(groups.gantry, m), vessel = starship(groups.ark, m), traffic = shipyardTraffic(groups.gantry, m), swarm = dysonArc(groups.dyson, m);
const reactorLight = new T.PointLight(0xffad52, 15, 19, 2);
reactorLight.position.set(4.6, 6.0, 2.1);
groups.gantry.add(reactorLight);
const driveLight = new T.PointLight(0x5acaff, 2.6, 8.5, 2);
driveLight.position.set(14.0, .1, .1);
groups.ark.add(driveLight);
const receiverHalo = new T.Mesh(new T.PlaneGeometry(6.2, 6.2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { gain: { value: .22 } },
    vertexShader: 'varying vec2 uvp;void main(){uvp=uv;vec4 c=modelViewMatrix*vec4(0,0,0,1);c.xy+=position.xy;gl_Position=projectionMatrix*c;}',
    fragmentShader: 'varying vec2 uvp;uniform float gain;void main(){vec2 p=(uvp-.5)*2.;float d=length(p);float a=exp(-11.*d)+.26*exp(-4.2*d)+.11*exp(-abs(p.y)*100.-abs(p.x)*3.);gl_FragColor=vec4(vec3(1.54,.61,.095),a*(1.-smoothstep(.72,1.,d))*gain);}'
}));
receiverHalo.position.set(...yard.receiver);
receiverHalo.renderOrder = 7;
groups.gantry.add(receiverHalo);
const sunRoot = group(root);
sunRoot.position.set(15.62, 31.47, -22);
const collectorFocus = sunRoot.position.clone().sub(v(assembly.dyson)).applyQuaternion(groups.dyson.quaternion.clone().invert());
const star = corona(sunRoot), aurora = auroras(root);
canvas.setAttribute('aria-description', swarm.mirrorCount + ' independent collector mirrors, four magnetic climbers, four gantry cradles, eighteen construction drones and six fusion drives.');
const rays = Array.from({ length: 10 }, (_, i) => beam(root, .096 + (i % 3) * .022, new T.Color(1.95, .79, .105), .4));
const tetherRay = beam(root, .43, new T.Color(.98, .69, .27), .0);
const pulse = group(groups.tether), pulseMat = new T.MeshBasicMaterial({ color: new T.Color(.39, 1.65, 2.36), blending: T.AdditiveBlending, transparent: true, depthWrite: false });
for (let j = 0; j < 3; j++) {
    const ring = new T.Mesh(hoop(.042, 48), pulseMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -j * .27;
    ring.scale.setScalar(.83 - j * .087);
    pulse.add(ring);
}
const guideRoot = group(root), guides: Record<string, T.LineSegments> = {};
const calloutLocal: Record<Component, V> = { dyson: [-14, 9.11, 1.2], gantry: [9.41, 6.63, -2.34], ark: [-8.5, .5, 1.5], hub: [-3.85, .05, .8], tether: [.59, 23.75, .27], cloud: [5.75, .68, 1.8], anchor: [-2.81, 1.2, 2.32], breakwater: [7.63, .49, 1.04] };
for (const name of Object.keys(groups) as Component[]) {
    guides[name] = lineBatch(guideRoot, new Array(36).fill(0), 0xc5a575, .58);
    guides[name].frustumCulled = false;
}
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = .085;
controls.minZoom = .57;
controls.maxZoom = 4.7;
controls.maxPolarAngle = Math.PI * .82;
controls.rotateSpeed = .65;
controls.zoomSpeed = .86;
controls.panSpeed = .74;
const renderTarget = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4, depthBuffer: true, stencilBuffer: false });
renderTarget.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
const composer = new EffectComposer(renderer, renderTarget);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), .34, .42, .96);
bloom.threshold = .96;
composer.addPass(bloom);
const cinema = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uTime: { value: 0 }, aspect: { value: 1.78 }, pixel: { value: new T.Vector2() }, worldPixel: { value: 12.5 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse,tDepth;uniform float uTime,aspect,worldPixel;uniform vec2 pixel;
vec3 bright(vec2 p){vec3 c=texture2D(tDiffuse,p).rgb;float l=dot(c,vec3(.2126,.7152,.0722));return c*smoothstep(1.15,2.95,l);}
void main(){vec2 uv=vUv;vec3 c=texture2D(tDiffuse,uv).rgb,flare=vec3(0.);
float depth=texture2D(tDepth,uv).r;vec2 slope=clamp(vec2(dFdx(depth),dFdy(depth)),vec2(-.00048),vec2(.00048));
if(depth<.999){
  float contact=0.;for(int i=0;i<12;i++){float fi=float(i)+.5,angle=fi*2.39996;
    vec2 offset=vec2(cos(angle),sin(angle))*(.15+.071*fi)*worldPixel;
    float gap=(depth+dot(slope,offset)-texture2D(tDepth,uv+pixel*offset).r)*299.9;
    contact+=smoothstep(.035,.38,gap)*(1.-smoothstep(.58,1.85,gap));}
  c*=1.-.58*contact/12.;}
for(int i=1;i<=4;i++){float d=float(i);vec2 o=vec2(d*.0056/max(aspect,.01),0.);flare+=(bright(uv+o)+bright(uv-o))*(1.-d*.14);}
c+=flare*vec3(.014,.009,.004);vec2 q=(uv-.5)*vec2(1.12,.89);c*=1.-.23*smoothstep(.17,.74,length(q));
float g=fract(52.9829189*fract(dot(gl_FragCoord.xy+floor(uTime*12.),vec2(.06711056,.00583715))))-.5;
c+=g*.0031*(.45+min(.7,dot(c,vec3(.3))));gl_FragColor=vec4(max(c,vec3(0.)),1.);}` });
composer.addPass(cinema);
composer.addPass(new OutputPass());
const state = { time: 0, view: 'hero' as View, weather: 'terminator' as Weather, exploded: false, explodeProgress: 0, autoOrbit: true, hudHidden: false };
const audio = new Soundscape();
let manual = false, muted = false, sequenceStart: number | null = null, explodeTween: {
    start: number;
    end: number;
    elapsed: number;
} | null = null;
let width = 1, height = 1, aspect = 1, span = 64, frameX = .57, frameY = .48, shadowTime = -100, shadowProgress = -1, fps = 60, lastTime = 0, framesDrawn = 0;
type Shot = {
    span: number;
    x: number;
    y: number;
    target: T.Vector3;
    angle: number;
    elev: number;
};

function shot(view: View): Shot {
    const small = width <= 650, compact = width <= 900;
    const common = { x: small ? .50 : compact ? .58 : .56, y: small ? .52 : .477 };
    if (view === 'detail')
        return { span: small ? Math.max(24, 34 / aspect) : Math.max(22.6, 36.1 / aspect), x: small ? .52 : .567, y: small ? .51 : .474, target: new T.Vector3(.38, 34.4, -.1), angle: .746, elev: .248 };
    if (view === 'explode')
        return { span: Math.max(small ? 79 : 77.3, (small ? 68 : 76) / aspect), x: .5, y: small ? .505 : .481, target: new T.Vector3(0, 23.82, 0), angle: .28, elev: .237 };
    return { span: Math.max(small ? 77 : 65.6, (small ? 57 : 69) / aspect), ...common, target: new T.Vector3(0, 21.47, 0), angle: .298, elev: .307 };
}

function projectFrustum() { camera.left = -span * aspect * frameX; camera.right = span * aspect * (1 - frameX); camera.top = span * frameY; camera.bottom = -span * (1 - frameY); camera.updateProjectionMatrix(); }
const drift = (t: number) => .058 * Math.sin(t * .080);
const up = new T.Vector3(0, 1, 0);
const camVector = (a: number, e: number) => new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(87);
let transition: {
    pos: T.Vector3;
    target: T.Vector3;
    span: number;
    x: number;
    y: number;
    zoom: number;
    to: Shot;
    elapsed: number;
} | null = null;

function place(s: Shot) {
    controls.enableDamping = false;
    controls.update(0);
    controls.enableDamping = true;
    controls.target.copy(s.target);
    camera.position.copy(s.target).add(camVector(s.angle + (state.autoOrbit && state.view !== 'explode' ? drift(state.time) : 0), s.elev));
    camera.zoom = 1;
    span = s.span;
    frameX = s.x;
    frameY = s.y;
    projectFrustum();
    camera.lookAt(controls.target);
    controls.update(0);
    camera.updateMatrixWorld();
}

function refit(now: boolean) {
    const s = shot(state.view);
    if (now) {
        transition = null;
        place(s);
    }
    else
        transition = { pos: camera.position.clone(), target: controls.target.clone(), span, x: frameX, y: frameY, zoom: camera.zoom, to: s, elapsed: 0 };
}

function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    aspect = width / Math.max(height, 1);
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    sky.uAspect.value = aspect;
    cinema.uniforms.aspect.value = aspect;
    refit(true);
}

function tint(w: Weather) {
    const mode = { terminator: 0, aurora: 1, dyson: 2 }[w];
    sky.uMode.value = waters.uMode.value = cloud.uMode.value = star.uniforms.uMode.value = mode;
    aurora.root.visible = mode === 1;
    m.glass.emissiveIntensity = mode === 1 ? .97 : .43;
    m.lamp.color.setHex(0xffdf9b).multiplyScalar(mode === 1 ? 2.23 : 1.65);
    key.color.setHex(mode === 1 ? 0x94b5ff : mode === 2 ? 0xffae53 : 0xffc278);
    key.intensity = [3.55, .73, 4.20][mode];
    fill.color.setHex(mode === 1 ? 0x8697ff : 0x92cfff);
    fill.intensity = [.76, .70, .57][mode];
    hemi.intensity = [.57, .34, .48][mode];
    rim.color.setHex(mode === 1 ? 0x92e8d9 : mode === 2 ? 0xffab45 : 0xffc889);
    rim.intensity = [1.04, 1.30, 1.92][mode];
    bounce.intensity = [.46, .65, .44][mode];
    scene.environmentIntensity = [.64, .38, .58][mode];
    bloom.strength = [.31, .35, .30][mode];
    renderer.shadowMap.needsUpdate = true;
}

function syncHUD() { hud.set(state.view, state.weather, state.hudHidden, audio.enabled); }

function changeView(view: View, snap = false) {
    if (view === 'explode')
        waitingForAssembly = false;
    state.view = view;
    state.exploded = view === 'explode';
    const end = state.exploded ? 1 : 0;
    if (snap) {
        state.explodeProgress = end;
        explodeTween = null;
    }
    else
        explodeTween = { start: state.explodeProgress, end, elapsed: 0 };
    refit(snap);
    syncHUD();
}
let waitingForAssembly = false;

function startSequence() {
    if (sequenceStart !== null || waitingForAssembly)
        return;
    if (state.view === 'explode' || state.explodeProgress > .001) {
        changeView('hero');
        waitingForAssembly = true;
        return;
    }
    sequenceStart = state.time;
    audio.ignite();
}

function interaction() { manual = false; }

function unlock() {
    interaction();
    if (!muted && !audio.enabled) {
        void audio.set(true);
        syncHUD();
    }
}
const hud = new HUD({
    view(view) { unlock(); changeView(view); }, weather(weather) { unlock(); state.weather = weather; tint(weather); syncHUD(); },
    audio() { interaction(); muted = audio.enabled; void audio.set(!muted); syncHUD(); },
    hide() { interaction(); state.hudHidden = !state.hudHidden; syncHUD(); },
    fire() { unlock(); startSequence(); }
});
controls.addEventListener('start', () => { unlock(); state.autoOrbit = false; transition = null; });
canvas.addEventListener('pointerdown', unlock, { passive: true });
window.addEventListener('keydown', e => {
    if (e.repeat || e.altKey || e.metaKey || e.ctrlKey)
        return;
    const k = e.key.toLowerCase();
    if (k === ' ' && (e.target as HTMLElement).tagName === 'BUTTON') {
        e.preventDefault();
    }
    if (k === '1' || k === '2' || k === '4') {
        unlock();
        changeView(k === '1' ? 'hero' : k === '2' ? 'detail' : 'explode');
    }
    if (k === '3') {
        unlock();
        const order: Weather[] = ['terminator', 'aurora', 'dyson'];
        state.weather = order[(order.indexOf(state.weather) + 1) % 3];
        tint(state.weather);
        syncHUD();
    }
    if (k === ' ') {
        e.preventDefault();
        unlock();
        startSequence();
    }
    if (k === 'm') {
        interaction();
        muted = audio.enabled;
        void audio.set(!muted);
        syncHUD();
    }
    if (k === 'h') {
        interaction();
        state.hudHidden = !state.hudHidden;
        syncHUD();
    }
});
const dir = new T.Vector3(), eye = new T.Vector3(), target = new T.Vector3(), work = new T.Vector3();

function updateCamera(dt: number) {
    if (transition) {
        const tr = transition;
        tr.elapsed += dt;
        const f = smooth(0, 1.12, tr.elapsed), s = tr.to;
        camera.position.lerpVectors(tr.pos, s.target.clone().add(camVector(s.angle + (state.autoOrbit && state.view !== 'explode' ? drift(state.time) : 0), s.elev)), f);
        controls.target.lerpVectors(tr.target, s.target, f);
        span = T.MathUtils.lerp(tr.span, s.span, f);
        frameX = T.MathUtils.lerp(tr.x, s.x, f);
        frameY = T.MathUtils.lerp(tr.y, s.y, f);
        camera.zoom = T.MathUtils.lerp(tr.zoom, 1, f);
        projectFrustum();
        if (f >= 1)
            transition = null;
    }
    else if (state.autoOrbit && state.view !== 'explode' && dt > 0) {
        const step = drift(state.time) - drift(state.time - dt);
        camera.position.sub(controls.target).applyAxisAngle(up, step).add(controls.target);
    }
    controls.update(dt);
    camera.updateMatrixWorld();
    camera.getWorldDirection(dir);
    eye.copy(dir).negate();
}
const parts = Object.keys(groups) as Component[];

function applyAssembly(seq: number) {
    const e = state.explodeProgress;
    for (const id of parts) {
        const base = assembly[id], offset = separation[id];
        groups[id].position.set(base[0] + offset[0] * e, base[1] + offset[1] * e, base[2] + offset[2] * e);
    }
    groups.dyson.rotation.z = .265 - e * .095;
    groups.gantry.rotation.y = -.225 + e * .07;
    groups.ark.rotation.y = -.225 - e * .14;
    groups.breakwater.rotation.y = -e * .13;
    const launch = seq < 0 ? 0 : smooth(2.55, 5.64, seq) * (1 - smooth(6.35, 8.97, seq));
    groups.ark.position.addScaledVector(new T.Vector3(-Math.cos(groups.ark.rotation.y), .06, Math.sin(groups.ark.rotation.y)), launch * 3.60);
    root.updateMatrixWorld(true);
    guideRoot.visible = e > .005;
    if (guideRoot.visible)
        for (const id of parts) {
            const end = groups[id].localToWorld(v(calloutLocal[id])), start = end.clone().addScaledVector(v(separation[id]), -e), knee = new T.Vector3(start.x, end.y, start.z);
            const middle = new T.Vector3(end.x, end.y, start.z);
            const positions = [...start.toArray(), ...knee.toArray(), ...knee.toArray(), ...middle.toArray(), ...middle.toArray(), ...end.toArray(),
                start.x - .19, start.y, start.z, start.x + .19, start.y, start.z, start.x, start.y - .19, start.z, start.x, start.y + .19, start.z, end.x - .18, end.y, end.z, end.x + .18, end.y, end.z];
            const line = guides[id];
            (line.geometry.attributes.position.array as Float32Array).set(positions);
            line.geometry.attributes.position.needsUpdate = true;
        }
}

function screen(p: T.Vector3) { p.project(camera); return { x: (p.x * .5 + .5) * width, y: (.5 - p.y * .5) * height }; }

function render(dt: number) {
    state.time += dt;
    const t = state.time;
    if (explodeTween) {
        explodeTween.elapsed += dt;
        const f = smooth(0, 1.32, explodeTween.elapsed);
        state.explodeProgress = T.MathUtils.lerp(explodeTween.start, explodeTween.end, f);
        if (f >= 1)
            explodeTween = null;
    }
    if (waitingForAssembly && !explodeTween) {
        waitingForAssembly = false;
        sequenceStart = t;
        audio.ignite();
    }
    let seq = sequenceStart === null ? -1 : t - sequenceStart;
    if (seq >= 9.12) {
        sequenceStart = null;
        seq = -1;
    }
    updateCamera(dt);
    swarm.update(t, collectorFocus);
    applyAssembly(seq);
    const storm = state.weather === 'aurora', over = state.weather === 'dyson';
    waters.uTime.value = cloud.uTime.value = aurora.uniforms.uTime.value = star.uniforms.uTime.value = cinema.uniforms.uTime.value = t;
    cloud.uDir.value.copy(dir);
    waters.uEye.value.copy(eye);
    star.m.quaternion.copy(camera.quaternion);
    cars(t, storm);
    stationStrobes(t);
    traffic(t);
    vessel(t, seq, dir);
    const release = seq < 0 ? 0 : smooth(0, .98, seq) * (1 - smooth(7.66, 9.08, seq));
    yard.update(t, release);
    pulse.visible = seq >= .68 && seq < 2.57;
    if (pulse.visible) {
        const f = smooth(.68, 2.57, seq);
        pulse.position.y = 1.22 + 32.25 * f;
        pulseMat.opacity = Math.min(1, (1 - f) * 8);
        pulse.scale.setScalar(1 + .39 * Math.sin(f * Math.PI));
    }
    target.copy(v(yard.receiver));
    groups.gantry.localToWorld(target);
    work.copy(target).project(camera);
    sky.uReceiver.value.set(work.x * .5 + .5, work.y * .5 + .5);
    work.copy(sunRoot.position).project(camera);
    sky.uSun.value.set(work.x * .5 + .5, work.y * .5 + .5);
    reactorLight.intensity = over ? 84 : storm ? 8 : 15;
    reactorLight.color.setHex(storm ? 0x76b8ff : 0xffa845);
    driveLight.intensity = seq < 0 ? 2.6 : 2.6 + 28 * smooth(1.92, 3.02, seq) * (1 - smooth(5.8, 7.4, seq));
    receiverHalo.material.uniforms.gain.value = over ? 1.20 : storm ? .06 : .22;
    rays.forEach((u, i) => {
        const node = swarm.nodes[(i * 3 + 1) % swarm.nodes.length];
        u.uA.value.copy(node.p);
        node.track.localToWorld(u.uA.value);
        u.uB.value.copy(target);
        u.uEye.value.copy(eye);
        u.uTime.value = t;
        u.uWidth.value = over ? .18 + (i % 4) * .081 : .066;
        u.uGain.value = over ? .80 + (i % 4) * .16 : (i % 3 === 0 ? (storm ? .14 : .24) : 0);
    });
    tetherRay.uA.value.copy(groups.tether.position).y += 4.9;
    tetherRay.uB.value.copy(groups.tether.position).y += 32.7;
    tetherRay.uEye.value.copy(eye);
    tetherRay.uTime.value = t;
    tetherRay.uGain.value = over ? 1.12 : pulse.visible ? .40 : 0;
    if (manual || Math.abs(t - shadowTime) > .22 || Math.abs(state.explodeProgress - shadowProgress) > .008 || seq >= 0) {
        renderer.shadowMap.needsUpdate = true;
        shadowTime = t;
        shadowProgress = state.explodeProgress;
    }
    const anchors: Record<string, {
        x: number;
        y: number;
    }> = {};
    if (state.view === 'explode' && !state.hudHidden)
        for (const id of parts)
            anchors[id] = screen(groups[id].localToWorld(v(calloutLocal[id])));
    const heroY = state.view === 'hero' && !state.hudHidden ? [screen(groups.gantry.localToWorld(work.set(8, 3.18, 2.1))), screen(groups.hub.localToWorld(work.set(3.85, 0, 0))), screen(groups.anchor.localToWorld(work.set(8, .39, 1.)))] : [];
    hud.layout(anchors, heroY, width, height);
    hud.signal(seq);
    audio.tick();
    const dpr = renderer.getPixelRatio();
    cinema.uniforms.tDepth.value = composer.readBuffer.depthTexture;
    cinema.uniforms.pixel.value.set(1 / (width * dpr), 1 / (height * dpr));
    cinema.uniforms.worldPixel.value = height * dpr * camera.zoom / span;
    renderer.info.reset();
    composer.render(dt);
    framesDrawn++;
}

function setState(opts: Options) {
    manual = true;
    transition = null;
    waitingForAssembly = false;
    const oldTime = state.time;
    if (opts.autoOrbit !== undefined)
        state.autoOrbit = opts.autoOrbit;
    if (opts.time !== undefined && Number.isFinite(opts.time))
        state.time = opts.time;
    if (!opts.view && opts.time !== undefined && state.autoOrbit && state.view !== 'explode')
        camera.position.sub(controls.target).applyAxisAngle(up, drift(state.time) - drift(oldTime)).add(controls.target);
    if (opts.view)
        changeView(opts.view, true);
    if (opts.weather) {
        state.weather = opts.weather;
        tint(opts.weather);
    }
    if (opts.exploded !== undefined) {
        state.exploded = opts.exploded;
        if (!opts.view && ((opts.exploded && state.view !== 'explode') || (!opts.exploded && state.view === 'explode')))
            changeView(opts.exploded ? 'explode' : 'hero', true);
        state.explodeProgress = opts.exploded ? 1 : 0;
        explodeTween = null;
    }
    if (opts.explodeProgress !== undefined && Number.isFinite(opts.explodeProgress)) {
        if (!opts.view && opts.exploded === undefined && opts.explodeProgress > 0 && state.view !== 'explode')
            changeView('explode', true);
        state.explodeProgress = T.MathUtils.clamp(opts.explodeProgress, 0, 1);
        state.exploded = opts.exploded ?? state.explodeProgress > 0;
        const end = state.exploded ? 1 : 0;
        explodeTween = end !== state.explodeProgress ? { start: state.explodeProgress, end, elapsed: 0 } : null;
    }
    if (opts.hudHidden !== undefined)
        state.hudHidden = opts.hudHidden;
    if (opts.ignite === true) {
        sequenceStart = state.time;
        audio.ignite();
    }
    else if (opts.ignite === false)
        sequenceStart = null;
    syncHUD();
    render(0);
}
Object.assign(window, {
    __setDioramaState: setState,
    __advanceSimulation(dt: number) { manual = true; if (Number.isFinite(dt))
        render(Math.max(0, dt)); },
    __setCameraPose(pos: V, look: V) { manual = true; transition = null; state.autoOrbit = false; controls.enableDamping = false; controls.update(0); controls.enableDamping = true; camera.position.set(...pos); controls.target.set(...look); camera.lookAt(controls.target); controls.update(0); render(0); },
    __getDioramaMetrics() { return { fps: +fps.toFixed(1), triangles: renderer.info.render.triangles, drawCalls: renderer.info.render.calls, weather: state.weather, view: state.view, exploded: state.exploded, explodeProgress: +state.explodeProgress.toFixed(5), ...hud.counts() }; }
});
window.addEventListener('resize', () => { resize(); render(0); });
resize();
tint('terminator');
syncHUD();
render(0);

function loop(wall: number) {
    requestAnimationFrame(loop);
    const elapsed = lastTime ? (wall - lastTime) / 1000 : 1 / 60;
    lastTime = wall;
    if (manual || document.hidden)
        return;
    if (elapsed > 0 && framesDrawn > 2)
        fps = fps * .92 + Math.min(240, 1 / elapsed) * .08;
    render(Math.min(.10, Math.max(0, elapsed)));
}
requestAnimationFrame(loop);
