import type {Weather} from './effects'
export type View='hero'|'detail'|'explode'
const notes={
  staticfire:['尾焰中的马赫环','燃气离开喷管后交替膨胀、压缩，在蓝紫色尾焰中留下六道明亮的激波节点。','FIG. 01','SHOCK CELLS','静态点火','STATIC FIRE'],
  chilldown:['沿着两条冷流','冰蓝标记液氧，翠青标记液甲烷。预冷时，两路推进剂流经各自的泵与管路，阀口泛起冷雾。','FIG. 02','CRYOGENIC FLOW','冷流循环','CHILLDOWN'],
  thermal:['铜内衬的温度梯度','喉部热负荷集中。沿铜内衬向下观察，喷管外壁的纵向冷却槽与燃气热区形成清晰对照。','FIG. 03','THERMAL PROFILE','热检扫描','THERMAL SCAN'],
  detail:['叶轮与同轴喷注盘','视线从两侧泵壳进入弯曲叶片，再沿汇流管抵达中央喷注盘。盘面密布的同轴孔通向铜质内衬。','FIG. 04','IMPELLER SECTION','','']
}
const path=(d:string,color:string,w=1,dash='')=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" '+(dash?' stroke-dasharray="'+dash+'"':'')+'/>'
const txt=(x:number,y:number,s:string,color='#82928b',size=6)=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-family="Menlo,monospace" font-size="'+size+'">'+s+'</text>'
const lineGrid=()=>{let out='';for(let i=0;i<=10;i++)out+=path('M'+(8+i*20)+' 8v64','#9aaea5',.4,'1 5');for(let i=0;i<4;i++)out+=path('M4 '+(12+i*17)+'H216','#9aaea5',.4,'1 5');return out}
function flameDiagram(){
  let out=lineGrid()+path('M2 40H215','#a49782',.7,'3 3')
  for(const sign of [-1,1]){
    const y=(d:number)=>40+d*sign
    out+=path('M3 '+y(12)+'L10 '+y(9)+'Q14 '+y(7)+' 18 '+y(10)+'L32 '+y(24)+'L34 '+y(22)+'L20 '+y(8)+'Q15 '+y(5)+' 9 '+y(7)+'L3 '+y(10),'#cad0c2',1)
    out+=path('M34 '+y(22)+'C70 '+y(20)+' 139 '+y(12)+' 207 '+y(2),'#a78b71',.75)
    let d='M34 '+y(18)
    for(let j=0;j<6;j++){const x=34+j*27;d+='L'+(x+12)+' 40L'+(x+26.5)+' '+y(16-j*2.6)}
    out+=path(d,'#e3b37f',1)
  }
  for(let j=0;j<6;j++){const x=46+j*27;out+='<circle cx="'+x+'" cy="40" r="1.7" fill="#ffcd99"/>'}
  return out+txt(32,78,'x / D')+path('M57 75H195m-3-2 3 2-3 2','#94a29a',.7)
}
function coldDiagram(){
  let out=lineGrid()
  for(const side of [-1,1]){
    const x=110+side*57,color=side<0?'#9cd7ed':'#8bd8b5'
    out+=path('M'+x+' 9v16m0 19v10q0 8 '+(-side*10)+' 8h'+(-side*28)+'q'+(-side*7)+' 0 '+(-side*7)+' 7v4',color,1.6)
    out+='<circle cx="'+x+'" cy="35" r="10" fill="none" stroke="'+color+'"/>'+path('M'+(x-6)+' 39l6-10 6 10z',color)+txt(x+14,21,side<0?'LOX':'CH4',color,7)
    out+=path('M'+(x+side*6)+' 61h'+(side*15)+'V22h'+(-side*12),color,.8,'2 2')
  }return out+path('M90 72h40m-38 3h36','#c8cec0',1.2)
}
function thermalDiagram(){
  let out=lineGrid()
  for(const s of [-1,1]){
    const pts:number[][]=[[6,18],[34,17],[55,15],[76,6],[93,5],[118,12],[151,19],[202,28]]
    const d=pts.map(([x,y],i)=>(i?'L':'M')+x+' '+(40+s*y)).join('')
    out+=path(d,'#cda174',1.1)
    for(let k=0;k<4;k++)out+=path(pts.map(([x,y],i)=>(i?'L':'M')+x+' '+(40+s*(y+2+k*1.3))).join(''),k<2?'#e6a164':'#8d7371',.6)
  }
  out+=path('M83 22V7h27','#d4b697',.75)+txt(113,10,'T MAX','#e4ad73',7)
  return out
}
function impellerDiagram(){
  let out=lineGrid()
  for(const [cx,cy,rad] of [[67,40,32],[154,39,24]]){
    for(const r of [rad,rad-3,rad-8,6])out+='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="#c9bea6" stroke-width=".8"/>'
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7,get=(r:number,o:number)=>[cx+r*Math.cos(a+o),cy+r*Math.sin(a+o)].join(' ')
      out+=path('M'+get(7,0)+'Q'+get(rad*.50,.02)+' '+get(rad-8,.45),'#d7a979',1)
    }
  }
  return out+path('M19 40h186','#94a49d',.65,'3 4')
}
export function setNotes(w:Weather,view:View){
  document.getElementById('gasState')!.textContent=w==='chilldown'?'待点火':'HOT GAS'
  const spec=notes[view==='detail'?'detail':w],climate=notes[w]
  for(const [id,value] of [['noteTitle',spec[0]],['noteBody',spec[1]],['figNumber',spec[2]],['figLabel',spec[3]],['runStatus',view==='explode'?'轴向分离':climate[4]],['runCode',view==='explode'?'EXPLODED VIEW':climate[5]]])
    document.getElementById(id)!.textContent=value
  document.getElementById('figureSvg')!.innerHTML=view==='detail'?impellerDiagram():w==='staticfire'?flameDiagram():w==='thermal'?thermalDiagram():coldDiagram()
}
