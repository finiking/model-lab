import type {Vector2} from 'three'
export type Mode='staticfire'|'chilldown'|'thermal'
export type View='hero'|'detail'|'explode'
export const modes:Mode[]=['staticfire','chilldown','thermal']
export const views:View[]=['hero','detail','explode']
export const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const icons={
 staticfire:'<path d="M11 2c1 5 5 5 4 9 1-1 2-3 2-4 5 7 1 13-5 13S3 15 5 11c2-3 5-5 6-9Z"/><path d="M11 12c0 3-3 3-2 6 4 2 6-1 4-4"/>',
 chilldown:'<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m10 14-1-4 4-1M4 14l4 1-1 4m10-14-1 4 4 1"/>',
 thermal:'<path d="M9 4a3 3 0 0 1 6 0v10a5 5 0 1 1-6 0z"/><path d="M12 8v9m5-11h3m-3 4h2"/><circle cx="12" cy="17" r="1.5"/>',
 hero:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
 detail:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6m-14-11h6m-3-3v6"/>',
 explode:'<path d="m12 2 9 5-9 5-9-5zM3 12l9 5 9-5M3 17l9 5 9-5"/>'
}
const icon=(name:keyof typeof icons)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">'+icons[name]+'</svg>'
const modeNames=[['静态试车','STATIC FIRE'],['冷流预冷','CHILLDOWN'],['极速热检','THERMAL SCAN']]
const viewNames=[['发动机全景','ENGINE OVERVIEW'],['涡轮泵与燃烧室特写','DETAIL CLOSE-UP'],['全流量工程拆解','EXPLODED VIEW']]
const titleRows=[['燃烧室压力','CHAMBER PRESSURE','bar'],['发动机推力','THRUST','tf'],['涡轮泵转速','TURBOPUMP','RPM']]
const callouts=[
 ['万向节推力架','GIMBAL MOUNT','#b8c5bd'],['液氧涡轮泵','LOX TURBOPUMP','#8cc8de'],['同轴旋流喷注盘','INJECTOR PLATE','#dea472'],['再生冷却喷管','REGENERATIVE NOZZLE','#a3beb2'],
 ['富燃预燃室','FUEL-RICH PREBURNER','#d0ac84'],['液甲烷涡轮泵','METHANE TURBOPUMP','#87c7aa'],['铜合金主燃烧室','COPPER CHAMBER','#e5a071'],['再生冷却微槽道','COOLING CHANNELS','#8bbeb0']
]
const leaders=document.getElementById('leaders') as unknown as SVGSVGElement
export function buildHud(){
 $('modes').innerHTML=modes.map((m,i)=>'<button class="mode" data-mode="'+m+'">'+icon(m)+'<span><strong>'+modeNames[i][0]+'</strong><small>'+modeNames[i][1]+'</small></span><i class="lamp"></i></button>').join('')
 $('views').innerHTML=views.map((q,i)=>'<button class="view-btn" data-view="'+q+'">'+icon(q)+'<span><strong>'+viewNames[i][0]+'</strong><small>'+viewNames[i][1]+'</small></span><kbd>'+[1,2,4][i]+'</kbd></button>').join('')
 $('readouts').innerHTML=titleRows.map(([title,en,unit],i)=>'<div class="readout"><div><div class="field">'+title+'<small>'+en+'</small></div><div class="value"><b id="meter-'+i+'"></b><span>'+unit+'</span></div></div><svg viewBox="0 0 72 26" aria-hidden="true"><path d="M0 21.5h72" stroke="currentColor" opacity=".19"/><path id="spark-'+i+'" fill="none" stroke="currentColor" stroke-width="1.3"/></svg></div>').join('')
 $('cards').innerHTML=callouts.map(([cn,en,tint],i)=>'<div class="cad-card" style="--tint:'+tint+'"><b>'+String(i+1).padStart(2,'0')+'</b><span><strong>'+cn+'</strong><small>'+en+'</small></span></div>').join('')
 leaders.innerHTML=callouts.map(([, ,c])=>'<g stroke="'+c+'"><path class="leader"/><circle r="3.2" fill="#202727"/><circle r="1" fill="'+c+'"/></g>').join('')
}
export function hudState(mode:Mode,view:View){
 document.body.dataset.mode=mode;document.body.classList.toggle('exploding',view==='explode')
 document.querySelectorAll<HTMLButtonElement>('.mode').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)))
 document.querySelectorAll<HTMLButtonElement>('.view-btn').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)))
 $('figure-id').textContent=view==='hero'?'FIG. 01':'FIG. 02';$('view-label').textContent=view==='hero'?'纵向剖视':'动力组件特写'
}
export function readouts(t:number,mode:Mode,throttle:number,firing:boolean){
 const cold=mode==='chilldown',values=cold?[0,0,1800]:[Math.round(300*throttle),Math.round(230*throttle),Math.round(36000*throttle)]
 for(let i=0;i<3;i++){
   $('meter-'+i).textContent=values[i].toLocaleString('en-US')
   const pts=Array.from({length:41},(_,j)=>{
     const x=j*1.76,q=j+t*4.4+i*17
     const level=(i===2?15:13)+(cold?5:0)
     const y=cold&&i<2?19:level+(i===1?1.35:2.65)*(Math.sin(q*.62)+.77*Math.sin(q*2.17)+.67*Math.sin(q*.25))-(j>19&&j<24&&!cold?(24-j)*1.39:0)
     return (j?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)
   }).join('')
   $('spark-'+i).setAttribute('d',pts)
 }
 const pct=Math.round(throttle*100);$('throttle-num').textContent=pct+'%';$('throttle-bar').style.setProperty('--fill',pct+'%')
 const sec=Math.floor(Math.max(0,t));$('time-code').textContent='T+ '+[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(q=>String(q).padStart(2,'0')).join(':')
 $('ignite').querySelector('strong')!.textContent=firing?'点火摆动中':'满推力点火与摆动'
}
export function positionCards(points:Vector2[],w:number,h:number,p:number){
 const rail=w<=730?8:Math.max(27,w*.057)
 const cards=Array.from(document.querySelectorAll<HTMLElement>('.cad-card'))
 const top=w<=730?80:Math.max(105,h*.185),bottom=h-(w<=730?52:Math.max(60,h*.115))
 cards.forEach((card,i)=>{
   const left=i<4,cy=top+(i%4)*(bottom-top)/3
   const x=left?rail:w-rail-card.offsetWidth;card.style.left=x+'px';card.style.top=(cy-card.offsetHeight/2)+'px'
   const startX=left?x+card.offsetWidth:x,jog=left?1:-1,pt=points[i]
   const g=leaders.children[i],end={x:pt.x,y:pt.y}
   const knee=startX+jog*Math.min(w*.045,Math.abs(end.x-startX)*.27),near=end.x-jog*Math.min(w*.022,Math.abs(end.x-knee)*.2)
   g.children[0].setAttribute('d','M'+startX+' '+cy+'H'+knee+'L'+near+' '+end.y+'H'+end.x)
   for(let j=1;j<=2;j++){g.children[j].setAttribute('cx',String(end.x));g.children[j].setAttribute('cy',String(end.y))}
 })
 $('spread-value').textContent=Math.round(p*100)+'%';($('spread') as HTMLInputElement).value=String(Math.round(p*100))
}
const intersects=(a:DOMRect,b:DOMRect)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
export function cardMetrics(){
 const rects=Array.from(document.querySelectorAll<HTMLElement>('.cad-card')).filter(c=>c.offsetParent!==null).map(c=>c.getBoundingClientRect())
 let overlaps=0,hudOverlaps=0
 const hud=['mast','dock','separation','explode-heading','stage-foot'].map(id=>$(id).getBoundingClientRect())
 rects.forEach((r,i)=>{for(const other of rects.slice(i+1))if(intersects(r,other))overlaps++;for(const h of hud)if(intersects(r,h))hudOverlaps++})
 return {calloutCount:rects.length,calloutOverlaps:overlaps,calloutHudOverlaps:hudOverlaps,calloutOutOfBounds:rects.filter(r=>r.left<0||r.right>innerWidth+.01||r.top<0||r.bottom>innerHeight+.01).length}
}
