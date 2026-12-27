import * as T from 'three';
import type { Station } from './station';
import type { Weather } from './cosmos';

export type View='hero'|'detail'|'explode';
const partNames:Record<string,[string,string,string]>={
  command:['01','领航指令舱 · MOSS','COMMAND CORE / 550W'],outer:['02','外层居住重力环','HABITATION RING'],inner:['03','内层休眠火种环','ARK / 300K EMBRYOS'],spine:['04','中央桁架与燃料脊柱','TRUSS & FUEL SPINE'],
  dock:['05','四向重型停泊舱','DOCKING CROSS-HUB'],solar:['06','铰接式光伏翼阵','SOLAR ARRAY WINGS'],radiator:['07','熔盐热辐射翼','THERMAL RADIATORS'],engines:['08','聚变推进喷口组','FUSION THRUSTERS']
};
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
const svgEl=<K extends keyof SVGElementTagNameMap>(name:K)=>document.createElementNS('http://www.w3.org/2000/svg',name);
function intersect(a:DOMRect,b:DOMRect,gap=0){return a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;}
export class ExhibitHUD {
  private leaders=document.querySelector<SVGSVGElement>('#leaders')!;
  private box=$('#annotations');
  private nodes=new Map<string,{el:HTMLElement,line:SVGPathElement,pin:SVGCircleElement}>();
  private mode='';
  private bounds={width:0,height:0,top:0,bottom:0,left:0,card:176,cardH:45};
  private temp=new T.Vector3();
  constructor(private station:Station){}
  resize(){
    const w=innerWidth,h=innerHeight;
    this.bounds={width:w,height:h,top:Math.max($('.plaque').getBoundingClientRect().bottom,$('.weather-panel').getBoundingClientRect().bottom)+15,
      bottom:$('.viewport-info').getBoundingClientRect().top-13,left:w>760?w*.0305:10,card:w>760?176:w>510?110:88,cardH:h<510?32:45};
    this.leaders.setAttribute('viewBox','0 0 '+w+' '+h);
  }
  state(view:View,weather:Weather,hidden:boolean,audio:boolean){
    document.body.classList.toggle('clean',hidden);document.body.dataset.view=view;
    document.querySelectorAll<HTMLButtonElement>('[data-view],[data-weather]').forEach(el=>{
      const active=el.dataset.view===view||el.dataset.weather===weather;el.classList.toggle('active',active);el.setAttribute('aria-pressed',String(active));
    });
    $('#audioBtn').setAttribute('aria-pressed',String(audio));
    $('#audioBtn').setAttribute('title',audio?'关闭深空原声 (M)':'开启深空原声 (M)');
    this.resize();
  }
  private modeFor(mode:string){
    if(mode===this.mode)return;
    this.mode=mode;this.nodes.clear();this.box.replaceChildren();this.leaders.replaceChildren();
    const cad=mode==='explode',keys=cad?Object.keys(partNames):mode==='detail'?['command','dock']:['outer','command'];
    for(const key of keys){
      const el=document.createElement('div'),path=svgEl('path'),pin=svgEl('circle');const [id,zh,en]=partNames[key];
      el.className=cad?'cad':'tag';
      if(cad)el.innerHTML='<i>'+id+'</i><div><b>'+zh+'</b><small>'+en+'</small></div>';
      else{const labels:Record<string,string[]>={outer:['HAB–01','居住离心环'],command:['MOSS / 550W',mode==='detail'?'光学感知核心':'领航指令舱'],dock:['DOCK–04','四向停泊舱']};
        el.innerHTML='<b>'+labels[key][0]+'</b><span>'+labels[key][1]+'</span>';}
      this.box.append(el);pin.setAttribute('r',cad?'2.2':'2.4');this.leaders.append(path,pin);this.nodes.set(key,{el,line:path,pin});
    }
  }
  draw(cam:T.PerspectiveCamera,view:View,progress:number,hidden:boolean,dist:number,burn:number){
    this.modeFor(view==='explode'||progress>.84?'explode':view);
    if(hidden)return;
    const {width:w,height:h,left,top,bottom,card,cardH}=this.bounds,cad=this.mode==='explode';
    const coords=new Map<string,{x:number,y:number,z:number}>();
    for(const key of this.nodes.keys()){
      const v=this.station.anchors(key,this.temp).project(cam);coords.set(key,{x:(v.x*.5+.5)*w,y:(.5-v.y*.5)*h,z:v.z});
    }
    const sideGroups=[['engines','radiator','solar','spine'],['outer','inner','dock','command']];
    if(cad)sideGroups.forEach(keys=>keys.sort((a,b)=>coords.get(a)!.y-coords.get(b)!.y));
    for(const [key,{el,line,pin}] of this.nodes){
      const p=coords.get(key)!,px=p.x,py=p.y;
      let x=0,y=0,ex=0,ey=0,knee=0,show=true;
      if(cad){
        const side=sideGroups[0].includes(key)?0:1,order=sideGroups[side].indexOf(key),span=Math.max(0,bottom-top-cardH);
        x=side===0?left:w-left-card;y=top+order*span/3;
        el.style.height=cardH+'px';ex=side===0?x+card:x;ey=y+cardH*.5;knee=ex+(side===0?1:-1)*(19+order%2*11);
      }else{
        const detail=this.mode==='detail',toLeft=key==='outer'||key==='dock',labelW=key==='command'?97:81;
        x=px+(toLeft?-(w*.086+labelW):w*.045);y=py+(key==='outer'?-17:detail?23:29);
        x=Math.max(left,Math.min(w-left-labelW,x));y=Math.min(bottom-38,Math.max($('.mast').offsetHeight+10,y));
        const title=$('.plaque').getBoundingClientRect();
        if(intersect(new DOMRect(x,y,labelW,33),title,8))y=title.bottom+13;
        ex=toLeft?x+labelW:x-6;ey=y+10;knee=ex+(toLeft?15:-15);
        show=p.z>0&&p.z<1&&px>20&&px<w-20&&py>64&&py<bottom-7;
        const rect=new DOMRect(x,y,labelW,29);
        for(const el of document.querySelectorAll<HTMLElement>('.plaque,.weather-panel,.viewport-info'))if(intersect(rect,el.getBoundingClientRect(),7))show=false;
      }
      el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)';el.style.display=show?'':'none';line.style.display=pin.style.display=show?'':'none';
      if(show){line.setAttribute('d','M'+px.toFixed(1)+' '+py.toFixed(1)+' L'+knee.toFixed(1)+' '+ey.toFixed(1)+' H'+ex.toFixed(1));pin.setAttribute('cx',px.toFixed(1));pin.setAttribute('cy',py.toFixed(1));}
    }
    const pixels=(250/(2500/34))*h/(2*Math.max(1,dist)*Math.tan(cam.fov*Math.PI/360));$('#scaleBar').style.width=pixels.toFixed(1)+'px';
    const notice=$('#burnStatus'),fire=$<HTMLButtonElement>('#igniteBtn');
    if(burn>=0&&burn<7.25){notice.style.display='block';notice.textContent=burn<1.05?'550W  /  点火授权':burn<2.2?'FUSION  /  推进器过载':burn<5.45?'IGNITION  /  木星点火':'ORBIT  /  推力回稳';fire.setAttribute('aria-pressed','true');}
    else{notice.style.display='none';fire.setAttribute('aria-pressed','false');}
  }
  audit(){
    if(this.mode!=='explode'||document.body.classList.contains('clean'))return {calloutCount:0,calloutOverlaps:0,calloutOutOfBounds:0};
    const rects=[...this.nodes.values()].map(n=>n.el.getBoundingClientRect());
    const obstacles=[...document.querySelectorAll<HTMLElement>('.mast,.plaque,.weather-panel,.telemetry,.scale,.dock,#burnStatus')].filter(el=>el.offsetWidth>0).map(el=>el.getBoundingClientRect());
    let overlaps=0,out=0;
    rects.forEach((r,i)=>{if(r.left<-.1||r.right>innerWidth+.1||r.top<-.1||r.bottom>innerHeight+.1)out++;
      rects.slice(i+1).forEach(s=>{if(intersect(r,s))overlaps++;});obstacles.forEach(s=>{if(intersect(r,s))overlaps++;});});
    return {calloutCount:rects.length,calloutOverlaps:overlaps,calloutOutOfBounds:out};
  }
}
