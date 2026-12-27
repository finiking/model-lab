import * as T from 'three';

export function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function surface(w: number, h: number, fill: string) {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  const c = el.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = fill; c.fillRect(0, 0, w, h);
  return c;
}
function rect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  g.fillStyle = color; g.fillRect(x, y, w, h);
}
function line(g: CanvasRenderingContext2D, x: number, y: number, a: number, b: number, color: string, width = 1) {
  g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke();
}
function label(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string) {
  g.font = 'bold ' + size + 'px Menlo, monospace'; g.fillStyle = color; g.fillText(s, x, y);
}
type Skin = 'ceramic' | 'titanium' | 'carbon' | 'foil' | 'solar' | 'windows' | 'cryo';
function makeSkin(kind: Skin, aniso: number, seed: number) {
  const w = 512, h = 512, rand = randomSequence(seed);
  let foilNormals: CanvasRenderingContext2D | undefined;
  const base = surface(w,h,'#999'), height = surface(w,h,'#808080'), rough = surface(w,h,'#a6a6a6'), emit = surface(w,h,'#000');
  if (kind === 'ceramic' || kind === 'carbon' || kind === 'titanium') {
    const ceramic = kind === 'ceramic', carbon = kind === 'carbon';
    const nx = ceramic ? 3 : 4, ny = ceramic ? 4 : 3;
    rect(base,0,0,w,h,ceramic?'#787b79':'#333a3f');
    for (let j=0;j<ny;j++) for(let i=-1;i<nx;i++) {
      const bw=w/nx, bh=h/ny, x=(i+(j%2)*.38)*bw, y=j*bh;
      const v=Math.round((ceramic?166:carbon?53:89)+rand()*(ceramic?41:28));
      rect(base,x+2,y+2,bw-4,bh-4,'rgb('+v+','+(v+(ceramic?2:4))+','+(v+(ceramic?0:9))+')');
      rect(height,x+2,y+2,bw-4,bh-4,'#919191'); rect(height,x+5,y+5,bw-10,bh-10,'#a4a4a4');
      rect(rough,x+2,y+2,bw-4,bh-4,'hsl(0 0% '+(ceramic?51+rand()*21:29+rand()*27)+'%)');
      line(base,x+4,y+5,x+bw-6,y+5,'rgba(244,244,227,.45)',1.2);
      for(const dy of [9,bh-9])for(let k=0;k<5;k++){
        const px=x+11+k*(bw-22)/4,py=y+dy;
        rect(base,px,py,2.4,2.4,'#5b6060');rect(base,px+.2,py+2.2,2,1,'#c4c7c0');rect(height,px,py,2.4,2.4,'#535353');
      }
      if((i+j+3)%3===0){
        rect(base,x+bw*.14,y+bh*.28,bw*.28,2,ceramic?'#858780':'#242b32');
        label(base,ceramic?['UEGC','CN-01','UEG-NAV'][(j+3)%3]:'27 //',x+bw*.14,y+bh*.55,ceramic?12:10,ceramic?'#747975':'#8a9394');
        for(let k=0;k<7;k++)rect(base,x+bw*.14+k*3,y+bh*.65,1+rand(),7,'#747874');
      }
      if(ceramic&&(i+j)%4===1){
        for(let k=0;k<5;k++)line(base,x+18+k*7,y+bh-19,x+23+k*7,y+bh-26,k%2?'#525958':'#b88839',4);
      }
    }
    for(let k=0;k<(ceramic?2900:6000);k++){
      const x=rand()*w,y=rand()*h;
      line(base,x,y,x+rand()*(ceramic?9:32),y+rand()*.9,'rgba('+(rand()>.5?'255,250,225':'12,16,20')+','+(.025+rand()*.08)+')',.3+rand());
    }
    if(ceramic)for(let k=0;k<100;k++){
      const x=rand()*w,y=rand()*h,r=4+rand()*24,grad=base.createRadialGradient(x,y,0,x,y,r);
      grad.addColorStop(0,'rgba(72,59,49,.13)');grad.addColorStop(1,'rgba(81,60,43,0)');
      rect(base,x-r,y-r,r*2,r*2,'transparent');base.fillStyle=grad;base.fillRect(x-r,y-r,r*2,r*2);
    }
  } else if (kind === 'foil') {
    rect(base,0,0,w,h,'#c59846'); rect(rough,0,0,w,h,'#747474');
    foilNormals=surface(w,h,'#8080ff');
    const step=18, vertices: number[][][]=[];
    for(let j=-1;j<31;j++){const row=[];for(let i=-1;i<31;i++)row.push([i*step+rand()*14,j*step+rand()*14]);vertices.push(row);}
    for(let j=0;j<vertices.length-1;j++)for(let i=0;i<vertices[j].length-1;i++){
      const a=vertices[j][i],b=vertices[j][i+1],c=vertices[j+1][i+1],d=vertices[j+1][i];
      for(const tri of [[a,b,c],[a,c,d]]){
        const v=rand(),hv=Math.round(79+v*91),dx=(rand()-.5)*1.28,dy=(rand()-.5)*1.28,ni=1/Math.hypot(dx,dy,1);
        const nc='rgb('+[dx*ni,dy*ni,ni].map(c=>Math.round((.5+.5*c)*255)).join(',')+')';
        for(const [g,col] of [[foilNormals,nc],[rough,'hsl(0 0% '+(39+rand()*21)+'%)'],[base,'hsl('+(34+rand()*10)+' '+(55+rand()*22)+'% '+(31+v*30)+'%)'],[height,'rgb('+hv+','+hv+','+hv+')']] as const){
          g.beginPath();g.moveTo(tri[0][0],tri[0][1]);g.lineTo(tri[1][0],tri[1][1]);g.lineTo(tri[2][0],tri[2][1]);g.closePath();g.fillStyle=col;g.fill();
        }
        line(base,tri[0][0],tri[0][1],tri[1][0],tri[1][1],'rgba(237,204,144,.68)',.63);
      }
    }
  } else if(kind === 'solar') {
    rect(base,0,0,w,h,'#a77845');rect(height,0,0,w,h,'#5a5a5a');
    for(let j=0;j<10;j++)for(let i=0;i<5;i++){
      const x=i*w/5+2,y=j*h/10+1,bw=w/5-4,bh=h/10-2,v=rand();
      base.fillStyle='hsl('+(218+rand()*15)+' '+(34+v*22)+'% '+(20+v*13)+'%)';
      base.beginPath();base.moveTo(x+4,y);base.lineTo(x+bw-5,y);base.lineTo(x+bw,y+5);base.lineTo(x+bw,y+bh-5);base.lineTo(x+bw-5,y+bh);base.lineTo(x+4,y+bh);base.lineTo(x,y+bh-4);base.lineTo(x,y+4);base.closePath();base.fill();
      rect(height,x+1,y+1,bw-2,bh-2,'#999'); rect(rough,x,y,bw,bh,'hsl(0 0% '+(25+v*17)+'%)');
      for(let k=1;k<18;k++)line(base,x+2,y+k*bh/18,x+bw-2,y+k*bh/18,'#8098b04f',.75);
      for(const frac of [.25,.74]){line(base,x+bw*frac,y,x+bw*frac,y+bh,'#ccae83',1.2);line(height,x+bw*frac,y,x+bw*frac,y+bh,'#b8b8b8',1.3);}
    }
  } else {
    const cold = kind==='cryo';rect(base,0,0,w,h,'#202629');rect(rough,0,0,w,h,'#656565');
    for(let j=0;j<4;j++)for(let i=0;i<8;i++){
      const x=i*64,y=j*128,v=rand();
      const g=base.createLinearGradient(x,y,x+30,y+128), gc=emit.createLinearGradient(x,y,x+20,y+128);
      const col=cold?[106,187,216]:[245,177,86];
      const tint=(f:number)=>'rgb('+col.map(c=>Math.floor(c*f)).join(',')+')';
      g.addColorStop(0,tint(.16));g.addColorStop(.42,tint(.48+v*.45));g.addColorStop(.95,tint(.21));
      gc.addColorStop(0,tint(.16));gc.addColorStop(.5,tint(.33+v*.60));gc.addColorStop(1,tint(.1));
      base.fillStyle=g;base.fillRect(x+4,y+10,56,107);emit.fillStyle=gc;emit.fillRect(x+4,y+10,56,107);
      rect(height,x+4,y+10,56,107,'#565656');rect(base,x+8,y+15,47,5,tint(.91));rect(emit,x+8,y+15,47,5,tint(1));
      rect(base,x+9+v*22,y+77,13+rand()*12,33,'#463d30');rect(emit,x+9+v*22,y+77,15,33,'#160f0b');
      if(i%3===0){rect(base,x+28,y+9,4,110,'#282c2d');rect(emit,x+28,y+9,4,110,'#050505');}
    }
  }
  const nor=surface(w,h,'#8080ff'), ns=nor.createImageData(w,h), hs=height.getImageData(0,0,w,h).data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const at=(a:number,b:number)=>hs[((b+h)%h*w+(a+w)%w)*4];
    const dx=(at(x-1,y)-at(x+1,y))*.018,dy=(at(x,y+1)-at(x,y-1))*.018, inv=1/Math.hypot(dx,dy,1),o=(y*w+x)*4;
    ns.data[o]=(dx*inv*.5+.5)*255;ns.data[o+1]=(dy*inv*.5+.5)*255;ns.data[o+2]=(inv*.5+.5)*255;ns.data[o+3]=255;
  }
  nor.putImageData(ns,0,0);
  function tex(g: CanvasRenderingContext2D, color=false){
    const t = new T.CanvasTexture(g.canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=aniso;
    if(color)t.colorSpace=T.SRGBColorSpace;return t;
  }
  const luminous=kind==='windows'||kind==='cryo';
  const m=new T.MeshStandardMaterial({map:tex(base,true),normalMap:tex(foilNormals??nor),roughnessMap:tex(rough),emissiveMap:tex(emit,true),emissive:luminous?0xffffff:0,
    emissiveIntensity:luminous?1.75:0,metalness:kind==='foil'?.83:kind==='solar'?.48:kind==='ceramic'?.30:luminous?.27:.73,roughness:kind==='foil'?.73:.88});
  m.normalScale.setScalar(kind==='foil'?.95:kind==='ceramic'?.43:.62);
  return m;
}

export function createMaterials(renderer:T.WebGLRenderer){
  const a=renderer.capabilities.getMaxAnisotropy();
  const metal=(color:number,metalness=.65,roughness=.43)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const light=(color:number,intensity:number)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,metalness:.16,roughness:.37});
  return {hull:makeSkin('ceramic',a,12),steel:makeSkin('titanium',a,19),carbon:makeSkin('carbon',a,23),gold:makeSkin('foil',a,88),solar:makeSkin('solar',a,111),windows:makeSkin('windows',a,150),ice:makeSkin('cryo',a,155),
    silver:metal(0xb1b8bb,.76,.39),pale:metal(0xc4c9c6,.34,.6),dark:metal(0x262e36,.68,.42),black:metal(0x10191f,.52,.42),copper:metal(0xa87d47,.66,.48),orange:metal(0xc6642c,.35,.55),
    glass:metal(0x163244,.56,.19),red:light(0xff3022,1.6),amber:light(0xffb35e,1.45),cyan:light(0x73ceeb,1.4),white:light(0xe1e9db,1.3),
    molten:light(0xdc461e,.68),moltenMid:light(0xb1311b,.62),moltenTip:light(0x7e1c20,.55),nozzle:light(0x66c7e8,1.15),
    alert:Array.from({length:6},()=>light(0xbb2118,.025))};
}
export type Materials=ReturnType<typeof createMaterials>;

export function installEnvironment(renderer:T.WebGLRenderer,scene:T.Scene){
  const w=256,h=128,data=new Float32Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=(i+.5)/w,v=(j+.5)/h, band=Math.exp(-Math.pow((v-.44)/.16,2));
    const sun=Math.exp(-Math.pow((u-.70)/.05,2)-Math.pow((v-.71)/.075,2))*4.0;
    const card=(Math.abs(u-.20)<.09&&Math.abs(v-.59)<.115)?.94:0;
    const warm=band*(.5+.5*Math.sin(u*Math.PI*2)),k=(j*w+i)*4;
    data[k]=.105+warm*.65+sun+card*.72;data[k+1]=.13+warm*.32+sun*.94+card*.87;data[k+2]=.19+warm*.17+sun*.86+card;data[k+3]=1;
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true;
  const generator=new T.PMREMGenerator(renderer), target=generator.fromEquirectangular(tex);
  scene.environment=target.texture;scene.environmentIntensity=.67;tex.dispose();generator.dispose();return target;
}
