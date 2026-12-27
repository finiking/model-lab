import * as T from 'three'
import {Parts,V,canvas,rand,range,pick,texture,panel,label,painted,steel,lamp} from './kit'
import {figure} from './architecture'

function paintedWall(p:Parts,text:string,location:V,w:number,h:number,ry:number,fg:string,bg:string){
  const {canvas:c,ctx:g}=canvas(440,300)
  g.fillStyle=bg;g.fillRect(0,0,440,300);g.strokeStyle=fg;g.lineWidth=5;g.strokeRect(10,10,420,280)
  g.fillStyle=fg;g.textAlign='center';g.font='900 107px "Songti TC",serif'
  g.fillText(text.slice(0,2),220,128);g.fillText(text.slice(2),220,251)
  for(let i=0;i<6200;i++){
    g.fillStyle=pick(['#48453848','#cdc4a775','#e9debd54','#5d5e5438'])
    g.fillRect(rand()*440,rand()*300,range(.6,4),range(.6,3))
  }
  panel(p.group,new T.MeshStandardMaterial({map:texture(c),roughness:.97}),location,w,h,ry)
}
function crate(p:Parts,x:number,y:number,z:number,goods:boolean){
  p.box([x,y+.19,z],[.60,.36,.46],'#967653')
  for(let i=0;i<3;i++)p.box([x,y+.09+i*.115,z+.24],[.59,.035,.025],'#bb9264')
  for(const k of [-1,1])p.box([x+.23*k,y+.2,z+.253],[.065,.39,.03],'#8b6e4e')
  if(goods)for(let i=0;i<8;i++)p.ball([x+range(-.22,.22),y+.40,z+range(-.14,.14)],[.072,.069,.071],pick(['#c98e46','#c6a15e','#a97347']))
}
function shutter(p:Parts,x:number,z:number,w:number,sign:string,field:string){
  p.box([x,1.06,z],[w,1.98,.22],'#53645d')
  for(let j=0;j<18;j++)p.box([x,.22+j*.094,z+.121],[w-.11,.037,.037],j%3===0?'#98a092':'#79857b',steel)
  label(p.group,sign,[x,1.97,z+.14],w,.42,'#ddc9a4',field)
  for(const k of [-1,1])p.box([x+k*w*.49,1.0,z+.16],[.092,1.88,.11],'#7a7868')
}
export function accretions(shell:Parts,body:Parts,street:Parts,core:Parts,util:Parts,roof:Parts,rightShell:Parts){
  paintedWall(rightShell,'廣生藥油',[12.883,10.40,4.38],3.17,3.82,Math.PI/2,'#dbc898','#805049')
  paintedWall(body,'港九電器',[13.995,15.4,-4.95],2.8,2.08,Math.PI/2,'#c7c2a1','#4d6861')
  label(rightShell.group,'金 城 押 業',[9.98,14.68,6.76],4.04,.72,'#e6c891','#5f5140')
  label(shell.group,'南 記 士 多',[-6.88,4.57,7.04],3.00,.48,'#b9ceba','#395851')
  label(body.group,'永 發 五 金',[-6.25,16.24,1.69],3.56,.55,'#d9b99a','#795a4a')
  // Split bamboo scaffolding and rope lashings on a repaired front corner.
  for(const side of [0,1]){
    const x=side?12.98:11.98,z=6.94
    rightShell.tube([x,2.16,z],[x,12.94,z],.048,'#b29a6b')
    rightShell.tube([x,2.16,z+.50],[x,12.65,z+.50],.042,'#a79165')
    for(let y=2.9;y<12.9;y+=1.03){
      rightShell.tube([x-.12,y,z-.17],[x+.09,y,z+.67],.041,'#b5a071')
      rightShell.tube([x,y+.005,z+.50],[x,y+.105,z+.50],.058,'#4c5140')
    }
  }
  for(let y=3.2;y<12;y+=1.04){
    rightShell.tube([11.8,y,7.46],[13.13,y,7.46],.043,'#b6a071')
    rightShell.tube([11.97,y,7.48],[12.98,y+1.03,7.48],.031,'#9f9065')
  }
  // Winding exposed pipe returns traverse the front opening into the masonry.
  for(let k=0;k<4;k++){
    const x=-14.9+k*.67,yy=-1.98+k*.19,zz=9.84-k*.23
    const path:V[]=[[x,-.24,6.6],[x,yy,6.6],[x,yy,zz],[x+2.2,yy,zz],[x+2.2,yy-.25,zz],[x+3.74,yy-.25,zz]]
    for(let j=1;j<path.length;j++){util.tube(path[j-1],path[j],.09,'#a17754');util.ball(path[j],[.105,.105,.105],'#846547',steel)}
  }
  for(let r=0;r<3;r++)for(let i=0;i<6;i++){
    util.box([-14.3+i*.99+(r%2)*.36,-2.33+r*.34,8.0],[range(.88,.97),.31,1.18],pick(['#97927c','#858978','#a29882']))
  }
  for(let i=0;i<5;i++)crate(street,-13.87+i%2*.67,Math.floor(i/2)*.38+.03,7.98,i>2)
  for(let i=0;i<5;i++)crate(street,-3.80+i%2*.64,Math.floor(i/2)*.37+.03,6.06,i>2)
  shutter(street,11.68,6.78,1.84,'鄧記修鞋','#50483e')
  shutter(street,-13.05,6.83,1.45,'合興號','#804939')
  shutter(street,4.84,2.13,2.14,'陳記辦館','#6a493d')
  // Newspaper bills and a vermilion post box by the lane.
  const {canvas:c,ctx:g}=canvas(256,300);g.fillStyle='#847761';g.fillRect(0,0,256,300)
  for(let i=0;i<23;i++){
    const x=range(-15,190),y=range(-15,247),w=range(38,89),h=range(45,94)
    g.fillStyle=pick(['#d0bf9e','#c7ad92','#99a9a0','#c4b5a7']);g.fillRect(x,y,w,h)
    g.fillStyle='#574e40';g.font='bold 13px serif';g.fillText(pick(['招租','通告','寻人','招生']),x+4,y+16)
    for(let j=0;j<7;j++)g.fillRect(x+4,y+24+j*5,w*.78,1.8)
  }
  panel(street.group,new T.MeshStandardMaterial({map:texture(c)}),[10.62,1.02,6.90],.67,1.39)
  street.box([10.57,.49,7.25],[.38,.88,.36],'#8f4a37');street.box([10.57,.75,7.45],[.23,.058,.025],'#262b26')
  for(const x of [-8.45,5.18]){
    for(let i=0;i<3;i++){
      const h=1.55+.09*i;street.tube([x+i*.13,.12,8.12],[x+i*.13,.12+h,8.12],.022,'#937f62')
    }
  }
  for(let k=0;k<4;k++){
    street.box([-2.0+k*.56,.53,8.85],[.54,.053,.52],'#80684c')
    street.tube([-2+k*.56,.04,8.85],[-2+k*.56,.51,8.85],.06,'#585e51')
    street.tube([-2.0+k*.56,.56,8.85],[-2.0+k*.56,.64,8.85],.090,'#b9bda4')
  }
  figure(street,-1.5,.04,8.0,'#8c9f9b',.96);figure(street,6.25,.04,8.72,'#b59875',.89)
  for(let i=0;i<8;i++){
    const x=-1.7+i*.41
    core.ball([x,2.34,3.6],[.17,.12,.13],i%2?'#788b70':'#a79365')
  }
  // An auxiliary boiler, duct elbows and small header tanks on different rooftops.
  for(const [x,y,z] of [[-12,16.4,-5.3],[-6.1,20.20,-6.1],[5.6,19.06,-7.2]]){
    roof.tube([x-.68,y+.49,z],[x+.68,y+.49,z],.35,'#948b76')
    for(const s of [-1,1]){roof.ball([x+s*.67,y+.49,z],[.19,.35,.35],'#9a927d');roof.box([x+s*.42,y+.18,z],[.16,.32,.54],'#696a56')}
    roof.tube([x+.52,y+.49,z],[x+.52,y+1.33,z],.095,'#706b5b')
  }
}
