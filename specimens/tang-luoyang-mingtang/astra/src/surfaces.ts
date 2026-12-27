import * as T from 'three'

export function randomStream(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
}
export function canvas2(w = 512, h = w) {
  const el = document.createElement('canvas')
  el.width = w; el.height = h
  return el.getContext('2d', {willReadFrequently:true})!
}
export function surfaces(aniso:number) {
  const rand=randomStream(8801)
  function tex(c:CanvasRenderingContext2D, color=true) {
    const t=new T.CanvasTexture(c.canvas)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=aniso
    if(color)t.colorSpace=T.SRGBColorSpace
    return t
  }

  function pbr(kind:'tile'|'stone'|'lacquer'|'lattice'|'bronze'|'frieze',color:number,roughness:number,metalness:number,light:number,emissiveIntensity:number) {
    const c=canvas2(), d=canvas2(), e=canvas2(), r=canvas2(), n=canvas2()
    for(const [ctx,base] of [[c,'#efefed'],[d,'#888'],[e,'#000'],[r,'#ddd']] as const) {
      ctx.fillStyle=base; ctx.fillRect(0,0,512,512)
    }
    const noise=c.getImageData(0,0,512,512), height=d.getImageData(0,0,512,512), gloss=r.getImageData(0,0,512,512)
    for(let i=0;i<512*512;i++){
      const x=i%512,y=i>>9
      const sine=Math.sin(x*.11+Math.sin(y*.037)*.5+Math.sin(Math.PI*x/256)*9)+Math.cos(x*.3-y*.005)
      const grain=rand()-.5, s=kind==='lacquer'?sine*5+grain*9:grain*(kind==='stone'?43:21)+sine*2
      for(let k=0;k<3;k++){
        noise.data[i*4+k]=226+s
        height.data[i*4+k]=120+s*.45
        gloss.data[i*4+k]=215+grain*56+s*.5
      }
    }
    c.putImageData(noise,0,0); d.putImageData(height,0,0); r.putImageData(gloss,0,0)
    if(kind==='tile'){
      for(let j=0;j<8;j++) for(let i=0;i<8;i++) {
        const x=i*64,y=j*64
        const dg=d.createLinearGradient(x,0,x+64,0), cg=c.createLinearGradient(x,0,x+64,0)
        for(const [v,l,a] of [[0,202,241],[.13,145,184],[.21,80,135],[.48,58,219],[.76,83,149],[.86,152,184],[1,202,241]]) {
          dg.addColorStop(v,`rgb(${l} ${l} ${l})`)
          cg.addColorStop(v,`rgb(${a} ${a} ${a})`)
        }
        d.fillStyle=dg; d.fillRect(x,y,64,64); c.fillStyle=cg; c.fillRect(x,y,64,64)
        d.fillStyle='#28282880';d.fillRect(x,y,64,5)
        c.fillStyle='#09092055';c.fillRect(x,y,64,4)
        c.fillStyle='#fff9';c.fillRect(x,y+5,64,2)
      }
    }else if(kind==='stone'){
      for(let j=0;j<4;j++) for(let i=-1;i<4;i++){
        const x=i*128+j%2*64,y=j*128
        c.fillStyle=`rgba(80,70,60,${rand()*.1})`; c.fillRect(x,y,128,128)
        d.strokeStyle='#313131'; d.lineWidth=3;d.strokeRect(x,y,128,128)
        c.strokeStyle='#736d63'; c.lineWidth=1.6;c.strokeRect(x,y,128,128)
        c.strokeStyle='#fff'; c.strokeRect(x+2,y+2,124,124)
      }
    }else if(kind==='lattice'){
      const gradient=e.createLinearGradient(0,0,0,512)
      for(const [v,col] of [[0,'#8d3212'],[.25,'#ff9c43'],[.76,'#ffe9b0'],[1,'#ff8035']] as const) gradient.addColorStop(v,col)
      e.fillStyle=gradient;e.fillRect(0,0,512,512)
      for(const ctx of [c,d,e]){
        ctx.strokeStyle=ctx===c?'#5e2116':ctx===e?'#100300':'#eee'
        for(let a=0;a<512;a+=128) for(let b=0;b<512;b+=128){
          ctx.lineWidth=17;ctx.strokeRect(a,b,128,128)
          ctx.lineWidth=5;ctx.strokeRect(a+13,b+13,102,102)
          ctx.beginPath()
          for(let k=0;k<4;k++){const t=k*Math.PI/2; ctx.lineTo(a+64+Math.cos(t)*52,b+64+Math.sin(t)*52)}
          ctx.closePath();ctx.stroke()
          ctx.strokeRect(a+47,b+47,34,34)
        }
        ctx.lineWidth=29;ctx.strokeRect(0,0,512,512)
      }
    }else if(kind==='frieze'){
      c.fillStyle='#0e605b';c.fillRect(0,0,512,512)
      for(const ctx of [c,d,e]){
        ctx.strokeStyle=ctx===c?'#ffce72':ctx===e?'#ffb040':'#f1f1f1'
        ctx.lineWidth=12
        for(const k of [0,1,2,3]){
          ctx.strokeRect(k*128+8,8,112,496)
          ctx.strokeRect(k*128+17,44,94,424)
          for(let j=0;j<3;j++){
            ctx.beginPath()
            for(let a=0;a<360;a+=6) {
              const p=a*Math.PI/180
              const rad=30+11*Math.sin(4*p)
              ctx.lineTo(k*128+64+rad*Math.sin(p),128+j*128+rad*1.5*Math.cos(p))
            }
            ctx.closePath();ctx.stroke()
          }
        }
      }
    }
    const dist=d.getImageData(0,0,512,512).data
    const norm=n.createImageData(512,512)
    function value(x:number,y:number){return dist[4*((x&511)+(y&511)*512)]}
    for(let i=0;i<512*512;i++){
      const x=i%512,y=i>>9
      norm.data[i*4]=128+1.55*(value(x-1,y)-value(x+1,y))
      norm.data[i*4+1]=128+1.55*(value(x,y+1)-value(x,y-1))
      norm.data[i*4+2]=255;norm.data[i*4+3]=255
    }
    n.putImageData(norm,0,0)
    return new T.MeshStandardMaterial({color, roughness, metalness,map:tex(c),normalMap:tex(n,false),roughnessMap:tex(r,false),emissive:light,emissiveMap:kind==='lattice'||kind==='frieze'?tex(e):null,emissiveIntensity})
  }
  const gold=pbr('bronze',0xffbf55,.37,.54,0xff9528,.35)
  const red=pbr('lacquer',0xc52b13,.39,.14,0xeb2809,.22)
  const stone=pbr('stone',0xffebd0,.83,0,0xa3aabc,.058)
  const jade=pbr('tile',0x378c7c,.55,.17,0x0c3b40,.27)
  const screens=pbr('lattice',0xbe7b3f,.76,.07,0xffb457,3.2)
  jade.normalScale.set(1.85,1.26)
  const inlay=pbr('frieze',0xffffff,.48,.14,0xffc45a,.21)
  const snow=pbr('tile',0xfffaff,.89,.02,0xfffaff,.26)
  const dark=new T.MeshStandardMaterial({color:0x4d1515,roughness:.75,emissive:0x220606})
  const green=new T.MeshStandardMaterial({color:0x116b63,roughness:.48,emissive:0x04221e})
  const ivory=new T.MeshStandardMaterial({color:0xffecd1,roughness:.69,emissive:0x23202b})
  const silk=(red:boolean)=>{
    const ctx=canvas2(256,128)
    const g=ctx.createLinearGradient(0,0,0,128)
    for(const [v,tint] of [[0,'#541d11'],[.26,red?'#dd4821':'#edbd76'],[.53,red?'#ffa159':'#ffffff'],[.77,red?'#e57215':'#ffeeba'],[1,'#511305']] as const)g.addColorStop(v,tint)
    ctx.fillStyle=g;ctx.fillRect(0,0,256,128)
    ctx.fillStyle='#50100066'
    for(let y=1;y<128;y+=7)ctx.fillRect(0,y,256,1)
    for(let x=0;x<256;x+=32)ctx.fillRect(x,0,1,128)
    return tex(ctx)
  }
  const light=new T.MeshBasicMaterial({map:silk(false),color:new T.Color(2.6,.79,.116)})
  const paper=new T.MeshBasicMaterial({map:silk(true),color:new T.Color(2.69,.22,.011)})
  const blaze=new T.MeshStandardMaterial({color:0xffdf57,emissive:0xff9418,emissiveIntensity:.97,metalness:.51,roughness:.28})
  function plaque(text:string) {
    const c=canvas2(768,224)
    c.fillStyle='#102225';c.fillRect(0,0,768,224)
    c.strokeStyle='#ffd275'; c.lineWidth=7;c.strokeRect(10,10,748,204);c.lineWidth=3;c.strokeRect(22,22,724,180)
    c.fillStyle='#ffdc83';c.textAlign='center';c.textBaseline='middle'
    c.font='bold 138px "Kaiti SC","STKaiti","Songti SC",serif'
    const str=[...text].reverse()
    str.forEach((s,i)=>c.fillText(s,384+(i-(str.length-1)/2)*155,118))
    return new T.MeshBasicMaterial({map:tex(c),color:new T.Color(1.7,1.45,1.3)})
  }
  return {gold,red,stone,jade,screens,inlay,snow,dark,green,ivory,light,paper,blaze,plaque}
}
