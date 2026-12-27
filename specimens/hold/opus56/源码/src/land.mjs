import fs from 'fs';
const g=JSON.parse(fs.readFileSync(process.argv[2] /* echarts 的 world.json 路径 */,'utf8'));
const W=720,H=360,m=new Uint8Array(W*H);
function dec(s,o){const r=[];let px=o[0],py=o[1];for(let i=0;i<s.length;i+=2){let x=s.charCodeAt(i)-64,y=s.charCodeAt(i+1)-64;x=(x>>1)^(-(x&1));y=(y>>1)^(-(y&1));x+=px;y+=py;px=x;py=y;r.push([x/1024,y/1024]);}return r;}
let n=0;
for(const f of g.features){const G=f.geometry;const polys=G.type==='Polygon'?[G.coordinates]:G.coordinates;
 const offs=G.type==='Polygon'?[G.encodeOffsets]:G.encodeOffsets;
 polys.forEach((rings,pi)=>{const R=rings.map((r,ri)=>g.UTF8Encoding||typeof r==='string'?dec(r,offs[pi][ri]):r);n++;
  for(let y=0;y<H;y++){const lat=90-(y+.5)*180/H;const xs=[];
   for(const r of R)for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>lat)!==(b[1]>lat))xs.push((b[0]-a[0])*(lat-a[1])/(b[1]-a[1])+a[0]);}
   xs.sort((a,b)=>a-b);
   for(let k=0;k+1<xs.length;k+=2){const x0=Math.max(0,Math.ceil((xs[k]+180)/360*W-.5)),x1=Math.min(W-1,Math.floor((xs[k+1]+180)/360*W-.5));for(let x=x0;x<=x1;x++)m[y*W+x]=1;}
  }});}
// Antarctica
for(let y=0;y<H;y++){const lat=90-(y+.5)*180/H;for(let x=0;x<W;x++){const lon=(x+.5)*360/W-180;if(lat<-70-4*Math.sin(lon*.03+1)-1.5*Math.sin(lon*.11))m[y*W+x]=1;}}
const b=Buffer.alloc(W*H/8);let c=0;for(let i=0;i<W*H;i++)if(m[i]){b[i>>3]|=1<<(i&7);c++;}
fs.writeFileSync('src/land.js','const LAND_W=720,LAND_H=360,LAND="'+b.toString('base64')+'";\n');
console.log(n,c/(W*H));
for(let y=0;y<H;y+=12){let s='';for(let x=0;x<W;x+=6)s+=m[y*W+x]?'#':'.';console.log(s);}
