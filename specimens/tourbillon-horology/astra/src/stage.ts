import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {createOptics} from './optics'
import {makeWatch} from './watch'
import {studioEnvironment} from './finishes'
import {EscapementSound} from './sound'

const canvasWidth=(size:number,ratio:number)=>Math.max(1,Math.floor(size*ratio))
export type StageState={exploded:boolean;night:boolean;slow:boolean}
export type StageAPI={set:(s:StageState)=>void;zoom:(factor:number)=>void;reset:()=>void;wind:()=>void;sound:(enabled:boolean)=>Promise<void>;dispose:()=>void}
export const annotations=[
  {key:'crystal',title:'Sapphire crystal',detail:'01  /  ANTI-REFLECTIVE',side:1,lane:.14},
  {key:'moon',title:'Moonphase disc',detail:'02  /  AVENTURINE',side:0,lane:.27},
  {key:'jewel',title:'Ruby jewel bearing',detail:'03  /  CHATON SET',side:0,lane:.45},
  {key:'barrel',title:'Mainspring barrel',detail:'04  /  72H RESERVE',side:0,lane:.72},
  {key:'escape',title:'Escape wheel',detail:'05  /  28,800 VPH',side:1,lane:.49},
  {key:'cage',title:'Tri-axial tourbillon',detail:'06  /  60s–20s',side:1,lane:.79}
]
export function createStage(host:HTMLDivElement,labels:SVGSVGElement,onWind:()=>void,onReady:()=>void):StageAPI {
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true})
  renderer.setClearColor(0,0)
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.96
  renderer.domElement.setAttribute('aria-label','Interactive three-dimensional skeleton watch movement')
  host.appendChild(renderer.domElement)
  const scene=new T.Scene(), env=studioEnvironment(renderer)
  scene.environment=env.texture;scene.environmentIntensity=1.09
  const watch=makeWatch();scene.add(watch.root)
  watch.root.rotation.z=.34
  const key=new T.DirectionalLight(0xffe8ce,2.7);key.position.set(-4,6,7);scene.add(key)
  key.castShadow=true;key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-4.3,right:4.3,top:4.3,bottom:-4.3,near:.1,far:20})
  key.shadow.bias=-.00035;key.shadow.normalBias=.010
  watch.root.traverse(o=>{if(o instanceof T.Mesh&&o.layers.mask===1){
    const materials=Array.isArray(o.material)?o.material:[o.material]
    if(materials.every(m=>!m.transparent)){o.castShadow=true;o.receiveShadow=true}
  }})
  let lastShadow=-1000
  const fill=new T.DirectionalLight(0xb8c9db,1.25);fill.position.set(4,-3,6);scene.add(fill)
  const rim=new T.DirectionalLight(0xffdec0,1.25);rim.position.set(-3,-4,1);scene.add(rim)
  const camera=new T.PerspectiveCamera(27,1,.1,125)
  const optics=createOptics(renderer,scene,camera)
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.enableDamping=true;controls.dampingFactor=.085;controls.enablePan=false
  controls.rotateSpeed=.67;controls.zoomSpeed=.90;controls.minDistance=5.7;controls.maxDistance=45
  controls.minPolarAngle=.005;controls.maxPolarAngle=Math.PI-.005
  let width=1,height=1,raf=0,elapsed=0,spread=0,night=0,winding=0,windTarget=0,last=0
  let state:StageState={exploded:false,night:false,slow:false}
  let animatingCamera=true,hasMoved=false,fitDist=14,first=true
  const targetPos=new T.Vector3(),dest=new T.Vector3(),direction=new T.Vector3()
  function frameTarget(){
    const narrow=width<570
    const size=state.exploded?(narrow?11.80:9.85):6.97
    const fit=size/Math.min(1,width/height*.98)
    fitDist=fit/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))
    const dir=state.exploded?direction.set(6.1,-10.0,7.5):direction.set(8.8,-2.6,14.6)
    targetPos.set(0,state.exploded?0:-.10,state.exploded?.35:0)
    dest.copy(dir.normalize()).multiplyScalar(fitDist).add(targetPos)
  }
  const svgGroups=Array.from(labels.querySelectorAll<SVGGElement>('[data-annotation]'))
  const pos=new T.Vector3()
  const projected=annotations.map((item,i)=>({item,g:svgGroups[i],x:0,y:0,labelY:0}))
  function projectLabels() {
    const small=width<600,margin=small?7:Math.max(14,width*.035),hero=!state.exploded
    const visible=projected.filter(({item,g})=>{
      const show=!hero||(item.key==='cage'&&!small)
      g.style.display=show?'':'none'
      return show
    })
    for(const item of visible){
      const key=item.item.key
      pos.set(0,0,0)
      if(key==='crystal')pos.set(.91,.69,.24)
      watch.tags[key].localToWorld(pos).project(camera)
      item.x=(pos.x*.5+.5)*width;item.y=(-pos.y*.5+.5)*height
    }
    // The projected order changes during orbit. Keep the type in two fixed
    // margins and assign the lead lines in the order of their actual endpoints.
    for(const side of [0,1]){
      const group=visible.filter(v=>v.item.side===side).sort((a,b)=>a.y-b.y)
      const lanes=group.map(v=>v.item.lane).sort((a,b)=>a-b)
      group.forEach((v,i)=>{v.labelY=height*(hero?.725:lanes[i])})
    }
    for(const {item,g,x,y,labelY} of visible){
      const right=item.side===1,lineWidth=small?87:hero?130:138
      const end=right?width-margin:margin,inner=right?end-lineWidth:end+lineWidth
      const elbow=right?inner-16:inner+16
      g.querySelector('path')!.setAttribute('d',`M${x.toFixed(1)},${y.toFixed(1)} L${elbow.toFixed(1)},${labelY.toFixed(1)} L${end.toFixed(1)},${labelY.toFixed(1)}`)
      const dot=g.querySelector('circle')!;dot.setAttribute('cx',String(x));dot.setAttribute('cy',String(y))
      const txt=g.querySelectorAll('text')
      txt.forEach((t,k)=>{t.setAttribute('x',String(right?inner+3:end));t.setAttribute('y',String(labelY+(k===0?-7:14)))})
      const detail=hero?'FIG. 01 / DETAIL A':item.detail,title=hero?'Tourbillon cage':item.title
      if(txt[0].textContent!==detail)txt[0].textContent=detail
      if(txt[1].textContent!==title)txt[1].textContent=title
    }
  }
  const audio=new EscapementSound()
  function resize() {
    width=host.clientWidth;height=host.clientHeight
    if(!width||!height)return
    const dpr=Math.min(window.devicePixelRatio||1,1.65)
    renderer.setPixelRatio(dpr);renderer.setSize(width,height);optics.resize(canvasWidth(width,dpr),canvasWidth(height,dpr))
    camera.aspect=width/height;camera.updateProjectionMatrix()
    labels.setAttribute('viewBox',`0 0 ${width} ${height}`)
    frameTarget()
    if(first||!hasMoved){camera.position.copy(dest);controls.target.copy(targetPos);controls.update()}
  }
  const ro=new ResizeObserver(resize);ro.observe(host);resize()
  function cancelFraming(){animatingCamera=false;hasMoved=true}
  controls.addEventListener('start',cancelFraming)
  function wind(){windTarget+=Math.PI*1.4;onWind()}
  const ray=new T.Raycaster(),pointer=new T.Vector2()
  let crownDrag:number|null=null,dragX=0,dragY=0
  function down(e:PointerEvent){
    const r=host.getBoundingClientRect()
    pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1)
    ray.setFromCamera(pointer,camera)
    if(!ray.intersectObject(watch.crown,true).length)return
    let nearest:T.Object3D|null=ray.intersectObject(watch.root,true)[0]?.object??null
    while(nearest&&nearest!==watch.crown)nearest=nearest.parent
    if(!nearest)return
    e.stopImmediatePropagation();controls.enabled=false;crownDrag=e.pointerId;dragX=e.clientX;dragY=e.clientY
    renderer.domElement.setPointerCapture(e.pointerId);wind()
  }
  function move(e:PointerEvent){if(crownDrag===e.pointerId){windTarget+=(e.clientX-dragX+dragY-e.clientY)*.055;dragX=e.clientX;dragY=e.clientY}}
  function up(e:PointerEvent){if(crownDrag===e.pointerId){crownDrag=null;controls.enabled=true}}
  const canvas=renderer.domElement
  canvas.addEventListener('pointerdown',down,true);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up)

  function render(now:number) {
    raf=requestAnimationFrame(render)
    const dt=last?(now-last)/1000:0;last=now
    const rate=state.slow?.15:1
    elapsed+=dt*rate
    const ease=1-Math.exp(-dt*4.6)
    spread=T.MathUtils.lerp(spread,+state.exploded,ease);night=T.MathUtils.lerp(night,+state.night,ease)
    winding=T.MathUtils.lerp(winding,windTarget,1-Math.exp(-dt*8.5))
    watch.update(elapsed,spread,night,winding)
    scene.environmentIntensity=.94-(.885-.065*spread)*night
    key.intensity=1.75-(1.65-.10*spread)*night
    fill.intensity=.80-(.71-.115*spread)*night
    rim.intensity=.88-(.72-.14*spread)*night
    if(animatingCamera){camera.position.lerp(dest,ease);controls.target.lerp(targetPos,ease);if(camera.position.distanceTo(dest)<.005)animatingCamera=false}
    if(now-lastShadow>100){renderer.shadowMap.needsUpdate=true;lastShadow=now}
    controls.update();optics.render(night);projectLabels()
    audio.schedule(elapsed,rate)
    if(first){first=false;onReady()}
  }
  raf=requestAnimationFrame(render)
  const visibility=()=>{last=0;audio.reset()}
  document.addEventListener('visibilitychange',visibility)
  return {
    set(next){
      if(state.slow!==next.slow)audio.reset()
      if(next.exploded!==state.exploded){state=next;frameTarget();animatingCamera=true;hasMoved=false}else state=next
    },
    zoom(factor){cancelFraming();const v=camera.position.clone().sub(controls.target);v.setLength(T.MathUtils.clamp(v.length()*factor,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(v);controls.update()},
    reset(){hasMoved=false;frameTarget();animatingCamera=true},wind,sound:on=>audio.setEnabled(on),
    dispose(){
      cancelAnimationFrame(raf);ro.disconnect();audio.dispose();controls.dispose();document.removeEventListener('visibilitychange',visibility)
      canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up)
      const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>()
      scene.traverse(o=>{if(o instanceof T.Mesh){gs.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>ms.add(m))}})
      ms.forEach(m=>{for(const v of Object.values(m))if(v instanceof T.Texture)ts.add(v);m.dispose()})
      gs.forEach(g=>g.dispose());ts.forEach(t=>t.dispose());optics.dispose();env.dispose();key.shadow.dispose();renderer.dispose();canvas.remove()
    }
  }
}
