// Each act has a fixed fleet. Sample reliefs on a staggered lattice, then
// spend the remaining aircraft on arc-length outlines and fine filigree.
import { Color } from 'three'
export const droneCount=5000, pyroDroneCount=200
export const names=['时空隧道 · 2027 倒数','千里江山 · 敦煌飞天','高桩醒狮 · 烟火凌空','紫气东来 · 金羊迎新','紫荆盛放 · 2027 维港']
export const bounds=[0,.18,.38,.62,.80,1]
const tau=2*Math.PI, {sin,cos}=Math
type XYZ=[number,number,number]
type Shade=(x:number,y:number)=>[number,Color]|undefined
type Stroke={length:number,point:(u:number)=>XYZ,color:string,part:number}
const ivory='fff1bc',gold='ffb511',sun='ff7205',red='ff1e0b',pink='ff1763',mint='1efeea',blue='2595ff',violet='9854ff',cream='ffe55b',snow='e4faff'
const unit=(v:number)=>Math.min(1,Math.max(0,v))
const dome=(x:number,y:number)=>Math.sqrt(Math.max(0,1-x*x-y*y))
function ramp(...stops:string[]){
  const colors=stops.map(c=>new Color('#'+c))
  return (v:number,k=1)=>{
    const t=unit(v)*(colors.length-1),i=Math.min(colors.length-2,Math.floor(t))
    return colors[i].clone().lerp(colors[i+1],t-i).multiplyScalar(k)
  }
}
const flame=ramp('790227','e60030','ff320c','ffb32d')
const gild=ramp('cc3306','ff870c','ffcf4a',ivory)
const rose=ramp('a10366','ff0960','ff5437','ffc78b')
const mask=document.createElement('canvas').getContext('2d')!
class Atlas{
  strokes:Stroke[]=[]
  dots:{p:XYZ,c:Color,part:number}[]=[]
  part=0
  transform:(p:XYZ)=>XYZ=p=>p
  fill([left,top,right,bottom]:[number,number,number,number],pitch:number,shade:Shade,clip?:string){
    const path=clip?new Path2D('M'+clip):undefined
    for(let j=0,y=top;y<bottom;y+=pitch*.866,j++){
      for(let x=left+(j%2)*pitch*.5;x<right;x+=pitch){
        if(path&&!mask.isPointInPath(path,x,y))continue
        const point=shade(x,y)
        if(point)this.dots.push({p:this.transform([x,y,point[0]]),c:point[1],part:this.part})
      }
    }
  }
  trace(c:string,fn:(u:number)=>XYZ,weight=1){
    const T=this.transform, point=(u:number)=>T(fn(u))
    let last=point(0),length=0
    for(let i=1;i<=120;i++){
      const p=point(i/120)
      length+=Math.hypot(p[0]-last[0],p[1]-last[1],.48*(p[2]-last[2]));last=p
    }
    this.strokes.push({length:length*weight,color:c,point,part:this.part})
  }
  path(c:string,d:string,z=0,density=1){
    const path=document.createElementNS('http://www.w3.org/2000/svg','path')
    path.setAttribute('d','M'+d)
    const len=path.getTotalLength()
    this.trace(c,u=>{const p=path.getPointAtLength(u*len);return [p.x,p.y,z]},density)
  }
  ring(c:string,x:number,y:number,w:number,h=w,z=0,density=1,a=0,b=tau){
    this.trace(c,u=>[x+w*cos(a+u*(b-a)),y+h*sin(a+u*(b-a)),z],density)
  }
  get(){
    const sum=this.strokes.reduce((n,s)=>n+s.length,0)
    const budget=droneCount-this.dots.length
    if(budget<=0)throw Error('Drone fill exceeds fleet size')
    const pos:number[]=[],col:number[]=[],part:number[]=[]
    function put([x,y,z]:XYZ,c:Color,tag:number){
      // Project along the waterfront sightline so curved surfaces retain
      // their designed contours at the front while separating on fly-by.
      const k=1-z/850
      pos.push(x*k*1.075,(152-y)*1.04*k-302*z/850,z)
      col.push(c.r,c.g,c.b)
      part.push(tag)
    }
    let count=0
    for(const s of this.strokes){
      const c=new Color('#'+s.color)
      count+=s.length*budget/sum
      const n=Math.round(count)-part.length
      for(let i=0;i<n;i++)put(s.point((i+.5)/n),c,s.part)
    }
    for(const {p,c,part} of this.dots)put(p,c,part)
    return {pos,col,part}
  }
}
const glyphs:Record<string,string>={
 '2':'1 5C1 -1 9 -1 9 4Q9 6 7 8L1 14H9','0':'5 0C-1 0 -1 14 5 14S11 0 5 0','7':'0 0H10L3 14',
 '1':'2 3L5 0V14M1 14H9','9':'9 5C9 -2 1 -2 1 5C1 10 9 10 9 5Q9 11 3 14',
 H:'1 0V14M9 0V14M1 7H9',A:'0 14L5 0L10 14M2 9H8',P:'1 14V0H6C11 0 11 7 6 7H1',Y:'0 0L5 7L10 0M5 7V14',
 N:'1 14V0L9 14V0',E:'10 0H1V14H10M1 7H8',W:'0 0L2 14L5 6L8 14L10 0',R:'1 14V0H6C11 0 11 7 6 7H1M5 7L10 14','-':'0 7H10'
}
function lettering(a:Atlas,str:string,y:number,h:number,c:string,n=1,weight=1.3,spacing=14){
  const sc=h/14
  for(let j=0;j<n;j++){
    Array.from(str).forEach((ch,i)=>{
      if(!glyphs[ch])return
      a.transform=([x,v,z])=>[(x-5+(i-str.length/2+.5)*spacing)*sc+(j-(n-1)/2)*2.9,y+v*sc,z]
      a.path(c,glyphs[ch],32+j*2,weight)
    })
  }
  a.transform=p=>p
}
function clock(a:Atlas){
  const glass=ramp('233f9c','105eff','22eaf9')
  a.fill([-119,33,119,271],5.2,(x,y)=>{
    const r=Math.hypot(x,y-152)
    if(r>119||r<75)return
    const u=(r-75)/44
    return [-106+90*u*u,glass(u,.25+.46*u)]
  })
  a.part=5
  for(let j=0;j<12;j++){
    a.trace([mint,blue,violet,blue,ivory,violet][j%6],u=>{
      const angle=j*tau/12+u*2.55, r=122+u*u*222
      return [r*cos(angle),152+r*sin(angle)*(.97-.56*u),-135+241*u]
    },1.1)
  }
  a.part=0
  for(const r of [103,111,117,121]) a.ring(r===117?blue:r===111?gold:mint,0,152,r,r,-28)
  for(let i=0;i<60;i++){
    const t=tau*i/60
    a.trace(i%5?mint:ivory,u=>{const r=101-u*(i%5?7:16);return [cos(t)*r,152+sin(t)*r,1]},1.6)
  }
  a.part=6
  a.path(cream,'-2 148L0 71L2 148',15,1.4)
  a.part=7
  a.path(gold,'-2 149L0 96L2 149',15)
  a.part=0
  a.ring(ivory,0,155,5,5,17,1.4)
  lettering(a,'2027',161,41,ivory,3,1.45)
  for(let j=0;j<6;j++){
    a.trace([blue,violet,mint][j%3],u=>{const t=u*tau;return [cos(t)*(139+j*26),152+sin(t)*(125+j*6),-118+j*41+36*sin(t)]},.4)
  }
}
function scroll(a:Atlas){
  // Receding azurite, malachite and gold ridges. Keep the central valley
  // low so the silk can be read against the night sky.
  const rock=[ramp('123789','066ee4','66e5ff'),ramp('034790','02a6b6',mint),ramp('064078','00bc9d','aaefac')]
  const peaks=[
    [[-257,101,31],[-210,75,18],[-143,39,38],[130,26,24],[218,57,20],[263,94,29]],
    [[-279,56,29],[-219,61,37],[-93,38,28],[-5,23,26],[99,31,24],[187,69,38],[253,54,24]],
    [[-238,34,35],[-171,51,28],[-42,24,51],[83,40,36],[163,43,26],[235,34,42]]
  ]
  const ridge=(x:number,j:number)=>{
    let h=0
    for(const [cx,dy,w] of peaks[j])h=Math.max(h,dy*Math.exp(-(((x-cx)/w)**2)))
    return 239+26*j-h+4*sin(x*.146+j)+2.2*sin(x*.47+3*j)+1.7*cos(x*.72)
  }
  for(let j=0;j<3;j++){
    const depth=(x:number)=>-138+j*61+13*cos(x*.048+j)
    a.trace([blue,mint,gold][j],u=>{
      const x=(u-.5)*(608-12*j)
      return [x,ridge(x,j),depth(x)]
    },1.34)
    a.fill([-302+j*6,125,302-j*6,302],8.35,(x,y)=>{
      const d=y-ridge(x,j)
      if(d<4||d>40+7*sin(x*.096)||y>284+10*sin(.053*x)||(j<2&&y>ridge(x,j+1)-5))return
      const light=unit(.84-d/49+.18*sin(x*.20-y*.073))
      return [depth(x)+.71*d,rock[j](light,.48+.63*light)]
    })
  }
  for(let i=0;i<4;i++)a.path(ivory,(-274+i*20)+' '+(121-9*sin(i))+'q5 0 9 5q3 -7 11 -8',-70,1.25)

  // A pearl of light, cupped just above two upturned palms.
  const skin=ramp('ff7453','ffbc77','fff0cf')
  const pearl=ramp('ff8625','ffe15f','fffaff')
  const jade=ramp('00739e','04c7bf','c9fff9')
  a.ring(cream,-178,46,20,20,41,1.48)
  a.ring(gold,-178,46,26,26,26,.83)
  a.fill([-197,27,-158,66],3.78,(x,y)=>{
    const h=dome((x+178)/19,(y-46)/19)
    if(h)return [41+21*h,pearl(h,1.27)]
  })
  a.path(ivory,'-178 6V19M-219 46H-207M-149 46H-137M-206 18l8 8M-151 18l-7 8',36,1.62)

  // The nimbus sits well behind the profile. The raised knot and lotus
  // diadem leave a dark hairline between the gilding and the cheek.
  for(const r of [46,52])a.ring(r===52?gold:ivory,-65,61,r,r,-43,1.42,0,tau)
  a.fill([-112,14,-17,107],5.4,(x,y)=>{
    const r=Math.hypot(x+65,y-61)
    if(r>37&&r<45&&y>34&&y<92)return [-55+8*cos(r*.24),gild((r-37)/8,.36)]
  })
  const face='-87 46Q-94 51 -92 60L-98 68L-93 70L-92 76Q-91 85 -77 82Q-73 92 -84 98L-65 114L-33 102Q-59 90 -54 74Q-58 57 -73 49Z'
  const farArm='-64 96Q-96 103 -124 90L-154 78Q-160 67 -164 69L-163 76Q-179 78 -193 70Q-190 81 -170 84L-128 103Q-107 116 -65 111Z'
  const nearArm='-39 101Q-55 98 -71 112Q-114 145 -156 100L-169 91Q-180 93 -190 85Q-191 95 -174 99L-144 127Q-103 161 -54 128Q-30 121 -39 101Z'
  for(const [i,d] of [farArm,face,nearArm].entries()){
    const z=[3,29,57][i]
    a.fill([-195,42,-25,147],4.75,(x,y)=>{
      const h=i===1?dome((x+75)/27,(y-65)/27):.5+.4*sin(x*.08-y*.14)
      if(i===1&&y<68&&y>54&&x<-74)return
      return [z+14*h,skin(h*.83,.6)]
    },d)
    a.path(ivory,d,z,1.51)
  }
  a.path(gold,'-88 48Q-73 42 -61 64Q-50 57 -51 72C-19 62 -40 37 -48 36Q-42 15 -59 17Q-76 17 -68 36Z',42,1.39)
  a.path(cream,'-86 47L-95 30L-78 37L-79 20L-65 34L-49 26L-53 45Q-69 37 -86 47M-56 69Q-68 84 -56 87Q-48 83 -56 69',54,1.6)
  a.ring(pink,-72,38,5,6,57,1.58)
  a.path('ffac6d','-91 56Q-86 53 -79 57M-91 63Q-86 66 -80 61M-94 74L-87 74',59,1.86)
  a.path(gold,'-160 79L-155 72M-157 103L-151 96M-105 126L-108 142M-99 126L-101 142',68,1.8)
  // Layered silk. Each pleat has a highlight and a different crest in Z.
  const sash='-66 109Q-42 89 -28 109Q-25 135 5 134L-17 168L-47 143Q-69 143 -66 109Z'
  a.fill([-66,98,5,169],4.24,(x,y)=>[25+23*cos((x-y)*.061),jade(.5+.42*cos((x-y)*.19),.77)],sash)
  a.path(gold,sash,39,1.58)
  a.path(cream,'-50 140Q-31 133 -27 115M-42 149Q-23 145 -15 127M-38 98Q-51 119 -29 128',54,1.32)
  const skirt='-26 150Q-18 129 -4 131C46 149 62 75 132 98Q165 106 184 79Q172 111 149 122C130 128 128 149 99 156C52 156 55 198 5 182Q-19 176 -26 150Z'
  a.fill([-25,79,186,188],4.33,(x,y)=>{
    const s=y+22*sin(x*.028-2.05)+.175*x
    const fold=.5+.5*cos(s*.302)
    return [9-39*sin(x*.028)+28*fold,rose(.15+.74*fold+.12*sin(x*.14),1.08)]
  },skirt)
  a.path(ivory,skirt,13,1.36)
  a.path(gold,'-23 147C47 204 57 82 144 113Q173 88 182 79M-14 160C37 210 75 128 120 132L151 120M-6 137Q7 158 42 134',32,1.17)
  const feet='131 99Q149 92 168 77L193 64L206 52L213 52Q203 67 198 72L176 81M100 155Q135 155 155 139L181 120L203 115L189 129L164 144Q146 166 96 162'
  a.fill([100,52,213,165],5.2,(x,y)=>[-15+10*cos(.09*x),skin(.32,.57)],feet)
  a.path('ffce93',feet,-14,1.36)
  a.path(gold,'163 81L170 90M176 121L183 132M102 156L103 164',2,1.58)

  // Silk streamers fold over and under the figure in opposite directions.
  a.part=8
  const silk=[
    '-37 48C43 96 74 -14 159 21S217 108 279 54C232 130 187 44 140 38S47 125 -37 48Z',
    '-146 110C-207 101 -212 182 -122 175S-8 235 64 189Q101 167 174 184C82 148 61 232 -22 186S-183 194 -183 141Q-181 112 -146 110Z'
  ]
  for(const [i,d] of silk.entries()){
    a.transform=([x,y,z])=>[x,y,z+(i?47:-36)+47*sin(x*.027+i)]
    a.fill([-205,6,281,216],5.22,(x,y)=>[9*sin(y*.12),rose(.52+.37*sin(.041*x+.11*y),.87)],d)
    a.path(i?gold:'ff5257',d,0,1.17)
  }
  a.path(ivory,'-34 42C39 81 64 -17 159 14S215 92 275 49',-76,1.07)
  a.path(pink,'-167 96C-295 113 -151 229 -76 177M-2 204C101 251 184 157 251 127',18,1.11)
  a.transform=p=>p
}
function lion(a:Atlas){
  // Plum-blossom poles, gilded collars and pads.
  for(const [x,y,w] of [[-158,266,18],[-56,218,25],[42,260,19],[142,230,24],[215,276,16]]){
    a.ring(gold,x,y,w,5,-12,1.25)
    a.path(red,(x-w)+' '+y+'v7h'+2*w+'v-7',-11)
    for(const i of [-6,0,6])a.path(i?gold:red,(x+i)+' '+(y+8)+'V304',-15,.93)
    a.path(sun,(x-9)+' '+(y+16)+'h18m-18 7h18',-8)
  }
  a.part=1
  // Rearing body, layered brocade scales and tail plume
  const back='-21 119C24 98 64 113 98 137C128 123 158 133 166 151Q190 141 183 123Q209 140 185 166Q200 170 209 153Q207 181 172 184'
  const coat=back+'L153 208Q171 227 117 225L126 205Q109 194 119 174Q81 200 18 162L-10 171L-34 199Q-21 202 -34 216H-79Q-85 203 -69 197L-50 168L-58 146Z'
  a.fill([-78,108,210,226],4.98,(x,y)=>{
    if(x<15&&y<152)return
    const spine=148-14*cos(x*.027)
    const curve=dome((x-80)/124,(y-spine)/38)
    const tuft=.5+.5*cos((y-spine+4*sin(.23*x))*.33)
    const paw=y>197
    const z=y>169?11+18*tuft:-50+63*curve+8*tuft
    return [z,paw?gild(.34+.43*tuft,.8):flame(.03+.39*tuft+.36*curve,.46+.36*curve)]
  },coat)
  a.fill([68,187,120,224],5.3,(x,y)=>[-57+9*cos(.08*x),flame(.33,.62)],
    '89 190Q92 206 73 207Q61 218 72 224H102L120 204L112 184Z')
  a.path(cream,back,-39,1.36)
  a.path(red,'8 126Q43 109 96 144Q148 120 171 165Q189 151 191 137M169 172Q191 178 202 166',-34,1.4)
  for(let j=0;j<4;j++){
    const x=12+j*6,y=114+j*14
    a.path([gold,red,sun,cream][j],x+' '+y+'q11 29 27 10q6 25 25 11q9 24 26 9q14 9 20 -5q10 8 17 -1q24 -7 32 20',j*10-32,1.32)
  }
  a.path(cream,'-29 138Q-11 151 -10 171L-34 199Q-23 202 -34 216H-79Q-85 203 -69 197L-50 168L-58 146M119 174Q97 190 129 211Q109 210 117 226L158 224Q166 211 154 208L167 190Q180 170 149 158',12,1.28)
  a.path(red,'-45 159L-59 190Q-46 188 -37 197L-16 170L-21 150M126 173Q112 190 137 205L151 206Q172 178 144 170',18,1.35)
  a.path(gold,'-64 197Q-52 203 -36 201M125 209Q144 215 156 207M-67 206L-69 214M-55 206L-58 214M130 216V225M142 216V225',22,1.32)
  a.path(sun,'23 168Q44 186 89 190Q92 206 73 207Q61 218 72 224H102L120 204M-30 153Q-46 182 -91 180L-123 161L-138 170L-122 185Q-105 215 -56 191',-50)
  a.part=2
  // Large ears with spiral fur, halo of flames
  const ears='-144 58Q-172 23 -197 43Q-201 77 -169 92L-164 66M-5 50Q37 13 58 44Q60 91 10 103L17 81'
  a.fill([-197,31,59,103],4.76,(x,y)=>{
    const h=dome((x-(x<0?-171:27))/31,(y-59)/34)
    return [-38+29*h,flame(.92-.81*h,.89)]
  },ears)
  a.path(gold,ears,-20,1.42)
  a.path(red,'-153 62Q-183 30 -189 51Q-183 86 -165 76M4 54Q46 21 49 52Q40 90 11 91',-10,1.3)
  a.path(ivory,'10 62Q57 31 32 65L16 74M-163 63Q-198 39 -174 69',-2,1.18)
  const mane='-170 81Q-170 27 -119 30Q-112 6 -78 22Q-37 1 -22 32Q12 26 17 71Q42 80 27 107Q48 118 20 138Q16 166 -14 156Q-24 185 -56 160'
  a.fill([-170,16,37,168],4.78,(x,y)=>{
    if(Math.hypot(x+131,y-87)<27||Math.hypot(x+37,y-88)<34||Math.hypot(x+88,y-51)<19)return
    const cheek=Math.max(dome((x+145)/31,(y-115)/23),dome((x+8)/37,(y-120)/33))
    const h=dome((x+78)/103,(y-97)/84)
    const tuft=.5+.5*cos(Math.atan2(y-91,x+75)*25+h*8)
    if(y>96&&y<120&&Math.abs(x+94)<27){
      if(Math.hypot(Math.abs(x+94)-15,y-111)<7)return
      return [73+12*dome((x+94)/27,(y-108)/14),rose(.25+.44*(119-y)/23)]
    }
    return [-24+70*h+34*cheek+9*tuft,flame(.04+.45*tuft+.39*cheek+.12*h,.61+.22*cheek+.09*h)]
  },mane+'L-60 138L-141 138Q-180 130 -170 81Z')
  a.path(red,mane,-18,1.36)
  a.path(sun,'-162 73Q-170 37 -125 35Q-94 10 -65 30Q-41 9 -22 38Q22 38 10 87Q44 96 17 114Q40 132 2 137Q-7 163 -28 147L-50 154',-7,1.3)
  const crest='-103 56Q-119 27 -92 19L-60 1L-67 25Q-45 34 -71 58'
  a.fill([-109,4,-57,53],4.2,(x,y)=>{
    if(Math.hypot(x+88,y-51)>19)return [19+22*dome((x+81)/26,(y-33)/28),gild(.32+.48*sin(x*.19))]
  },crest)
  a.path(gold,crest,21,1.47)
  a.path(pink,'-95 46Q-100 23 -70 13Q-86 24 -70 38',29)
  for(const r of [7,13,18])a.ring(r==7?mint:r==13?red:cream,-88,51,r,r,47,1.35)
  // Double brows
  a.path(ivory,'-158 72Q-153 26 -115 48L-102 68Q-146 40 -164 86M-73 71C-46 22 -3 33 4 74Q-22 41 -67 78',48,1.56)
  a.path(gold,'-161 64Q-145 27 -115 43M-67 53Q-21 14 2 58M-146 58L-119 57M-48 57Q-28 47 -14 57',41,1.35)
  for(const [x,y,r] of [[-131,87,25],[-37,88,32]]){
    a.part=x===-131?3:4
    for(const [i,c] of [ivory,red,gold,mint].entries()) a.ring(c,x,y,r-i*4,r-i*4,41+i*6,1.26)
    const d=r*.31
    a.ring(ivory,x-d*.6,y-3,d,d,69,1.4)
    a.ring(snow,x-d*.6-2,y-6,d*.45,d*.45,70,1.8)
    a.part=2
    for(let j=0;j<9;j++){
      const t=tau*j/9
      a.path(sun,(x+cos(t)*(r+2))+' '+(y+sin(t)*(r+2))+'l'+cos(t)*5+' '+sin(t)*5,40)
    }
  }
  // Cheek scrolls, bulbous red nose, whiskers and lashes
  a.path(gold,'-153 105Q-178 94 -166 121Q-156 132 -143 120M-13 115Q20 78 16 111Q6 129 -4 119Q-8 104 7 104M-20 124Q4 134 19 120Q16 151 -14 140L-35 152',27,1.35)
  a.path(red,'-125 118Q-120 95 -101 95Q-87 80 -64 102L-64 118Q-92 139 -125 118',69,1.4)
  a.ring(pink,-94,108,26,12,72,1.3)
  for(const x of [-109,-80]) a.ring(gold,x,111,9,6,75,1.36)
  a.path(ivory,'-94 119C-117 140 -160 106 -172 144Q-158 132 -139 139Q-112 149 -94 132Q-79 145 -53 140Q-22 127 -25 143C-15 120 -57 126 -67 126Q-83 129 -94 119',76,1.42)
  a.path(sun,'-159 132Q-127 123 -100 129M-85 131Q-48 140 -31 131',74)
  a.path(ivory,'-135 142L-128 155L-121 145L-119 151H-79L-72 143L-65 154L-57 141M-103 141V151M-90 140V151',56,1.4)
  a.part=9
  a.path(red,'-150 139C-156 180 -64 205 -38 138L-55 149C-81 173 -124 171 -150 139',50,1.5)
  a.path(gold,'-145 153Q-95 205 -41 149M-119 164Q-100 151 -86 164',62,1.3)
  for(let j=0;j<12;j++) a.path(j%3===1?sun:ivory,(-141+j*6)+' '+(168+sin(j*.28)*12)+'q-3 17 -16 '+(18+29*sin(j*.28)),47-j,1.07)
}
function ram(a:Atlas){
  a.part=1
  const body='-125 119L-153 128Q-176 121 -160 103L-137 75L-131 48Q-88 28 -47 82Q-31 99 23 90Q88 73 121 95Q143 96 168 62Q165 106 138 122Q154 142 133 168L164 188L174 229L158 226L141 202L80 180L59 158Q16 170 -35 158L-80 166L-113 150L-164 169L-178 163L-164 148L-106 120Z'
  // The chest and hindquarters sit in front of the narrow saddle. Leave
  // the curled horns, eyes and muzzle legible against the flank.
  a.fill([-178,47,176,230],4.94,(x,y)=>{
    if(Math.hypot(x+81,y-52)<45||Math.hypot(x+129,y-88)<9)return
    const chest=dome((x+67)/53,(y-110)/52)
    const haunch=dome((x-89)/62,(y-126)/48)
    const h=Math.max(chest,haunch,dome((x-17)/123,(y-123)/39))
    const curl=.5+.5*cos(.26*y+2.6*sin(.036*x))
    const z=-12+62*h+13*sin(.032*x)+8*curl
    return [z,gild(.04+.35*h+.21*curl+.26*unit((142-y)/48),.58+.31*h)]
  },body)
  a.fill([-148,150,141,237],5.54,(x,y)=>[-48+13*cos(.041*x),gild(.14+.21*sin(.086*x),.68)],
    '-43 156L-66 187L-121 193L-147 207L-143 190L-85 169L-68 147ZM92 174L112 201L80 237H97L140 203L132 181Z')
  a.path(ivory,body,10,1.58)
  a.path(gold,'-113 108Q-125 124 -148 118L-136 108M-163 115L-158 110L-152 113M-139 91Q-133 80 -117 86Q-124 95 -139 91M-155 127Q-146 136 -151 153L-123 123M-56 81Q-48 65 -7 64Q-26 94 -51 95',32,1.4)
  a.path(sun,'-126 97Q-121 101 -142 116M-40 84L-19 72M-135 115L-138 129M-155 119L-148 119M-121 127L-102 128L-68 151L-28 150',30)
  for(const [x,y,r,z] of [[-136,43,35,-32],[-81,52,49,60]]){
    for(let j=0;j<4;j++)a.trace([ivory,gold,sun,cream][j],u=>{
      const t=-3.9+u*10
      return [x+r*(1-u*.93-j*.088)*cos(t),y+r*(1-u*.93-j*.088)*sin(t),z+u*15]
    },1.22)
    for(let j=0;j<23;j++)a.trace(cream,u=>{
      const t=-3.9+j*.23+.14*u
      return [x+r*(1-.021*j-u*.28)*cos(t),y+r*(1-.021*j-u*.28)*sin(t),z+j*.35]
    },.94)
  }
  for(let i=0;i<3;i++)a.path([ivory,sun,cream][i],(-98+i*16)+' 96q32 46 94 30q20 -6 45 -8',41-i*8)
  a.path(gold,'-43 156L-66 187L-121 193L-147 207L-143 190L-85 169L-68 147M92 174L112 201L80 237H97L140 203L132 181M69 152C78 100 120 108 122 141S64 151 91 132Q111 120 111 145L104 143M100 104Q146 120 154 91',-13,1.31)
  a.path(sun,'-55 159L-71 180L-134 196M104 183L126 202L98 224M-91 143L-113 136L-168 158M85 161L102 171L153 191L166 219',-5,1.32)
  for(let i=0;i<3;i++)a.path(i%2?cream:gold,(9+i*14)+' '+(106-i*3)+'q35 -21 66 0',31-i*14,1.22)
  a.part=8
  const cloud='-62 34Q-26 50 5 24C33 38 86 9 48 -9Q20 -21 12 -2C20 -40 -51 -41 -43 1Q-77 -9 -62 20Q-39 36 -16 13Q-3 -6 -23 -8Q-45 -6 -30 9'
  const lilac=ramp('351394','7727f7','b35cff','ffbf96')
  for(const [x,y,k,depth] of [[-235,225,1.2,-10],[-125,250,.79,-84],[13,231,1.22,34],[141,264,.81,-9],[249,180,.98,-71],[-266,134,.68,-102]]){
    a.transform=([u,v,z])=>[x+u*k,y+v*k,depth+z*k+18*sin(.045*u)]
    a.fill([-67,-32,64,40],6.35/k,(u,v)=>{
      const curl=Math.max(dome((u+16)/35,v/31),dome((u-32)/29,(v-6)/20),dome((u+48)/23,(v-14)/16))
      return [-25+39*curl,lilac(.17+.69*curl-.006*v,.81)]
    },cloud+'L-61 24Z')
    a.path(violet,cloud,-13,1.25)
    a.path(gold,'-74 32Q-25 40 -10 13Q4 -12 -20 -15Q-44 -18 -46 12M11 16Q56 18 48 4Q40 -8 25 8',6)
    a.path(pink,'-55 46Q-28 55 4 33Q43 46 79 15',0)
  }
  a.transform=p=>p
}
function flower(a:Atlas){
  a.part=10
  const velvet=ramp('960065','e10085','ff1858','ff8ea3','fff4dc')
  const petal='0 0C-59 -27 -25 -87 28 -72C1 -55 49 -23 0 0Z'
  for(let j=0;j<5;j++){
    const t=j*tau/5
    a.transform=([x,y,z])=>[x*cos(t)-y*sin(t),76+x*sin(t)+y*cos(t),z-y*.42]
    a.fill([-30,-75,29,0],3.85,(x,y)=>{
      const h=dome((x+4)/27,(y+37)/41)
      const vein=.5+.5*sin(.23*x-.0029*y*y)
      const edge=unit((-y-39)/39)
      return [-27+44*h+8*vein,velvet(.11+.28*vein+.48*edge+.24*(1-h))]
    },petal)
    a.path('ffd6df',petal,5,1.34)
    a.path(pink,'0 0C-54 -24 -21 -78 23 -67Q-5 -43 0 0',-6,.95)
    a.path(gold,'0 0Q-20 -28 0 -43',27,1.6)
    a.trace(ivory,u=>{
      const tip=(i:number)=>{const r=i%2?5:10;return [r*sin(tau*i/10),-45-r*cos(tau*i/10)]}
      const i=Math.floor(10*u),f=10*u-i,[x,y]=tip(i),[a,b]=tip(i+1)
      return [x+(a-x)*f,y+(b-y)*f,31]
    },1.76)
  }
  a.transform=p=>p
  a.part=0
  lettering(a,'2027',151,72,cream,4,1.2,13)
  lettering(a,'HAPPY NEW YEAR',235,25,ivory,1,1.7,14.5)
  lettering(a,'1997-2027',276,17,gold,1,1.7,15)
  for(const side of [-1,1]){
    a.transform=([x,y,z])=>[side*x,y,z]
    a.path(gold,'99 285H168',4)
    for(let i=0;i<4;i++)a.path([gold,pink,'ff4376',sun][i],(144+i*7)+' '+(201+i*6)+'Q243 '+(110+i*10)+' 149 '+(35+i*9),-40)
    for(let j=0;j<12;j++)a.trace(j%2?pink:gold,u=>[166+cos(tau*j/12)*(15+u*38),109+sin(tau*j/12)*(15+u*38)+u*u*9,27*sin(j)],.85)
  }
}
export const formations=()=>[clock,scroll,lion,ram,flower].map(f=>{const a=new Atlas();f(a);return a.get()})
