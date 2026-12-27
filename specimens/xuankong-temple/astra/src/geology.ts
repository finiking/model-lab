import * as T from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { V, Batch, Surface, canvasTexture, clamp, mix, noise, random, smooth, std, catchesSnow } from './model'

const rng = random(6207)
export const deckY = (x: number) => x < -3.1 ? 8.35 : x > 3.1 ? 9.45 : mix(8.35, 9.45, (x + 3.1) / 6.2)
export const beamXs = Array.from({ length: 27 }, (_, i) => -14.3 + 1.1 * i)
export function cliffZ(x: number, y: number) {
  const warp = noise(x*.19,y*.12)
  const seam = y + .145*x + .52*Math.sin(x*.29) + .53*warp
  const v = seam*.67 + .24*noise(x*.49,y*.22)
  const bed = v - Math.floor(v)
  const joint = x*.243 + y*.047 + .66*noise(x*.35,y*.16) + .11*noise(x*.95,y*.4)
  const fault = Math.abs(joint - Math.round(joint))
  const buttress = 1.75*noise(x*.28+y*.034,y*.084) + .62*Math.abs(Math.sin(.80*x+.08*y+warp))
  return -2.64 + .79*Math.cos(x*.32) + buttress - .74*(1-smooth(.009,.075,fault))
    + .35*(smooth(0,.18,bed)-smooth(.65,1,bed)) - .20*(1-smooth(.01,.065,bed))
    + .82*(noise(x*.61,y*.51)-.5) + .21*(noise(x*1.7,y*1.43)-.5)
    + (2.72+.60*warp)*smooth(17.5,20.85,y) + .72*(1-smooth(0,4.25,y))
}
export function crest(x: number) {
  return 21.12 + 1.45 * Math.sin(.20 * x + .36) + 1.35 * noise(x * .47, 1) + .70 * noise(x * 1.25, 2)
    - 3.2 * smooth(12.3, 18, x) - .85 * smooth(13, 18, -x)
}
export const socketY = (x: number) => deckY(x) - .36
export const frontZ = (x: number) => 3.95 + .4 * Math.cos(x * .35) + (x < -3.1 ? -.35 : 0)

function geologyTexture() {
  const width = 1024
  const t = canvasTexture(width, width, ctx => {
    const img = ctx.createImageData(width, width), d = img.data
    for (let j = 0; j < width; j++) for (let i = 0; i < width; i++) {
      const x = i / width * 12, y = j / width * 12
      const large = noise(x * .52, y * .62)
      const warp = y + .116 * x + .60 * noise(x * .42, y * .21) + .12 * noise(x * 1.53, y * .56)
      const strata = noise(x * 1.3, warp * 7.1)
      const flaky = noise(x * 4.5, warp * 22)
      const fault = Math.abs(Math.sin(x * 1.5 + y * .27 + 2.7 * noise(x * .7, y * .67) + .3 * noise(x * 3, y * 3)))
      const fine = (rng() - .5) * 16
      const lamina = Math.abs(Math.sin(warp * 15.84 + 7 * noise(x * .3, y * .7)))
      const v = 55 + 68 * large + 52 * strata + 32 * flaky + fine + 23 * noise(x * 7, y * 6) - 23 * (1 - smooth(.015, .095, fault)) - 20 * (1 - smooth(.01, .14, lamina))
      const iron = noise(x * .82 + 9, warp * 1.35)
      const lichen = smooth(.68, .86, noise(x * 1.7, y * 1.24) * .65 + flaky * .35)
      const at = (j * width + i) * 4
      d[at] = v * (.99 + iron * .13) - 5 * lichen
      d[at + 1] = v * (.98 - iron * .025) + 5 * lichen
      d[at + 2] = v * (.965 - iron * .092) + 3 * lichen
      d[at + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    // Broken sediment edges and mineral veins, drawn in short discontinuous runs.
    for (let n = 0; n < 3200; n++) {
      let x = rng() * width, y = rng() * width
      ctx.beginPath(); ctx.moveTo(x, y)
      const length = 2 + rng() ** 2 * 46
      for (let k = 0; k < length; k += 3) { x += 3; y += .23 + (noise(x * .035, y * .026) - .52) * 3.6 + (rng() - .5) * 1.45; ctx.lineTo(x, y) }
      ctx.lineWidth = .35 + rng() * 1.15
      ctx.strokeStyle = n % 3 ? 'rgba(48,40,35,.18)' : 'rgba(239,221,192,.35)'
      ctx.stroke()
    }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
function walnut() {
  const t = canvasTexture(768, 96, ctx => {
    ctx.fillStyle = '#392c26'; ctx.fillRect(0, 0, 768, 96)
    for (let i = 0; i < 850; i++) {
      const x = rng() * 800 - 60, y = rng() * 96
      ctx.strokeStyle = rng() < .5 ? 'rgba(153,105,69,.18)' : 'rgba(12,8,8,.22)'
      ctx.lineWidth = rng() * .8 + .22
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 40, y + 2, x + 105, y - 2, x + 200 * rng(), y + 1); ctx.stroke()
    }
  })
  return std(0xffffff, { map: t, roughness: .52 })
}

export function createGorge(scene: T.Object3D) {
  const tex = geologyTexture()
  const rockMat = catchesSnow(std(0xffffff, { map: tex, bumpMap: tex, bumpScale: .24, vertexColors: true, side: T.DoubleSide }), .77)
  const rock = new Surface(), holes = new Surface(), white = new T.Color(0xffffff)
  const xs = [-17.6, 17.6], ys = [0, 12, 24]
  for (let x = -17.44; x <= 17.5; x += .222 + rng() * .070) xs.push(x)
  for (let y = .22; y < 24; y += .248 + rng() * .085) ys.push(y)
  for (const x of beamXs) { xs.push(x - .225, x + .225); ys.push(socketY(x) - .195, socketY(x) + .195) }
  const sorted = (a: number[]) => [...new Set(a.map(n => +n.toFixed(5)))].sort((a, b) => a - b)
  const xx = sorted(xs), yy = sorted(ys)
  const face = (x: number, u: number) => {
    const y = u <= 12 ? u : 12 + (u - 12) / 12 * (crest(x) - 12)
    const rockX = x + smooth(15.1, 17.6, Math.abs(x)) * (.6 * Math.sin(y * .52) + 1.1 * (noise(y * .35, x) - .5))
    return V(rockX, y, cliffZ(x, y))
  }
  const grid = xx.map(x => yy.map(y => face(x, y)))
  for (let i = 0; i < xx.length - 1; i++) for (let j = 0; j < yy.length - 1; j++) {
    const x = .5 * (xx[i] + xx[i + 1]), u = .5 * (yy[j] + yy[j + 1])
    const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1]
    if (beamXs.some(bx => Math.abs(bx - x) < .225 && Math.abs(u - socketY(bx)) < .195)) continue
    const bed = a.y+.145*x+.48*Math.sin(x*.29)+.4*noise(x*.28,u*.23)
    const mineral = noise(x*.113,bed*.74)
    const iron = smooth(.24,.85,mineral)
    const occlusion = .72+.23*smooth(-1.50,.77,a.z) + .05*noise(x*1.1,u*.81)
    const intensity = (.58 + .23*noise(x*.54,u*.76) + .17*mineral)*occlusion
    const shade = new T.Color(intensity*(.83+.25*iron), intensity*(.96-.058*iron), intensity*(1.055-.17*iron))
    rock.quad(a, b, c, d, shade)
  }
  // Return walls and a dark back face give each cut pocket physical depth.
  for (const x of beamXs) {
    const y = socketY(x)
    const edge = [face(x - .225, y - .195), face(x + .225, y - .195), face(x + .225, y + .195), face(x - .225, y + .195)]
    const back = edge.map(p => V(p.x, p.y, Math.min(...edge.map(q => q.z)) - 1.25))
    for (let i = 0; i < 4; i++) holes.quad(edge[i], edge[(i + 1) % 4], back[(i + 1) % 4], back[i], new T.Color(.39, .32, .24))
    holes.quad(...back as [T.Vector3,T.Vector3,T.Vector3,T.Vector3], new T.Color(.06, .045, .036))
  }
  const crown = (x: number, v: number) => {
    const tip = face(x, 24)
    return V(tip.x + .45 * v * Math.sin(x * .59), tip.y + Math.sin(v * Math.PI) * (2.4 * noise(x * .3, v * 5) - .7) - 1.65 * v, mix(tip.z, -7.6 + .35 * Math.cos(x * .44), v))
  }
  for (let i = 0; i < xx.length - 1; i++) for (let n = 0; n < 17; n++) {
    const a = crown(xx[i], n / 17), b = crown(xx[i + 1], n / 17), c = crown(xx[i + 1], (n + 1) / 17), d = crown(xx[i], (n + 1) / 17)
    const shade = new T.Color(.79, .77, .68)
    rock.tri(a, b, d, shade, [a.x/7,a.z/6,b.x/7,b.z/6,d.x/7,d.z/6])
    rock.tri(b, c, d, shade, [b.x/7,b.z/6,c.x/7,c.z/6,d.x/7,d.z/6])
  }
  for (const x of [xx[0], xx[xx.length - 1]]) {
    const p = (u: number, v: number) => {
      const f = face(x, u), top = crown(x, v)
      return V(f.x + (top.x - face(x, 24).x) * (u / 24) + Math.sign(x) * (.85 * Math.sin(v * Math.PI) + .92 * noise(u * .6, v * 6) * Math.sin(v * Math.PI)), f.y + (top.y - crest(x)) * (u / 24), mix(f.z, -7.6 + .35 * Math.cos(x * .44), v))
    }
    for (let j = 0; j < yy.length - 1; j++) for (let n = 0; n < 16; n++) {
      const a = p(yy[j], n/16), b = p(yy[j], (n+1)/16), c = p(yy[j+1], (n+1)/16), d = p(yy[j+1], n/16)
      const col = new T.Color(.70, .66, .62)
      const tri = (v1: T.Vector3,v2: T.Vector3,v3: T.Vector3) => rock.tri(v1,v2,v3,col,[v1.z/7,v1.y/5,v2.z/7,v2.y/5,v3.z/7,v3.y/5])
      if (x > 0) { tri(a,b,d); tri(b,c,d) } else { tri(a,d,b); tri(b,d,c) }
    }
  }
  for(let i=0;i<xx.length-1;i++){
    const a=crown(xx[i],1),b=crown(xx[i+1],1)
    rock.quad(V(b.x,0,b.z),V(a.x,0,a.z),a,b,white)
  }
  const escarpment=rock.mesh(scene, rockMat)
  toCreasedNormals(escarpment.geometry,Math.PI*.235)
  holes.mesh(scene, rockMat)

  // Detached scree and joint-bounded outcrops share the cliff's mineral surface.
  const debris = new Surface()
  const boulder = (x:number,y:number,z:number,w:number,h:number,d:number, flat=false) => {
    const n = 7 + Math.floor(rng()*5), offset = rng(), lean = (rng()-.5)*.45
    const shape = Array.from({length:n},(_,i) => { const a=(i+.22*rng())/n*Math.PI*2+offset; return [Math.cos(a)*(.85+.25*rng()),Math.sin(a)*(.83+.25*rng())] })
    const rings = [0,.24,.70,1].map((v,j) => shape.map(([a,b]) => V(x+(a*[.68,1,.87,.44][j]+lean*v)*w,y+h*(v+(.5-rng())*(j===0?0:flat?.07:.19)),z+b*d*[.72,1,.86,.48][j])))
    const tint = .35 + rng()*.43, warmth=rng(), col = new T.Color(tint*(.85+.20*warmth),tint*(.97-.03*warmth),tint*(1.06-.15*warmth))
    for(let j=0;j<3;j++)for(let i=0;i<n;i++) {const k=(i+1)%n;debris.quad(rings[j][i],rings[j+1][i],rings[j+1][k],rings[j][k],col)}
    const center=V(x+lean*w,y+h*1.07,z)
    for(let i=0;i<n;i++) {
      const a=rings[3][i], b=rings[3][(i+1)%n]
      debris.tri(a,center,b,col,[a.x/7,a.z/6,center.x/7,center.z/6,b.x/7,b.z/6])
    }
  }
  for(let i=0;i<340;i++){
    const x=(rng()-.5)*38, z=-5+rng()*11.6
    const riverCenter=5.1+.70*Math.sin(.3*x+.4)
    if(Math.abs(z-riverCenter)<1.05 && rng()>.17)continue
    const size=.13+.92*rng()**2 + (z<.5?.43:0)
    boulder(x,-.06,z,size*(.85+.8*rng()),size*(.48+1.4*rng()),size)
  }
  for(let i=0;i<90;i++){
    const x=(rng()-.5)*35.2, y=.4+rng()*(crest(x)-1.15)
    if(Math.abs(y-socketY(x))<.96 || (x>12.0&&y>10.5&&y<18)) continue
    if(y>7&&y<18&&Math.abs(x)<13&&rng()>.14)continue
    const w=.51+rng()**2*2.28, h=.27+rng()**1.7*1.17
    boulder(x,y,cliffZ(x,y)-.56,w,h,.46+rng()*.56,true)
  }
  for(let i=0;i<beamXs.length;i++)if(i%2===0||i===7){
    const x=beamXs[i],z=frontZ(x)-.77
    boulder(x-.19,-.02,z,.48+rng()*.12,.80+.22*(.5+.5*Math.sin(x*.63)),.59,true)
  }
  const talus=debris.mesh(scene, rockMat)
  toCreasedNormals(talus.geometry,Math.PI*.225)

  const base=new Batch(scene), wood=walnut(), brass=std(0x9c8053,{metalness:.66,roughness:.4})
  base.box(0,-.65,0,39.8,1.12,16.2,wood)
  base.box(0,-1.26,0,40.05,.14,16.45,std(0x211e1a))
  base.box(0,-1.10,0,39.86,.046,16.26,brass)
  base.box(0,-.17,0,39.86,.045,16.26,brass)
  base.box(0,-.055,0,39.68,.17,16.08,std(0x5a5144))
  for(let i=-76;i<=76;i++) { const hi= i%4===0?.12:.055; base.box(i*.245,-.19-hi/2,8.115,.012,hi,.015,brass) }
  base.finish()
  const nameplate=canvasTexture(768,84,c=>{
    const grad=c.createLinearGradient(0,0,768,30)
    grad.addColorStop(0,'#655c44');grad.addColorStop(.4,'#a59874');grad.addColorStop(1,'#766d53')
    c.fillStyle=grad;c.fillRect(0,0,768,84)
    for(let i=0;i<150;i++){c.fillStyle=rng()<.5?'rgba(255,247,218,.1)':'rgba(48,41,29,.13)';c.fillRect(rng()*768,rng()*84,20+rng()*180,.7)}
    c.strokeStyle='#d5c7a3';c.strokeRect(4,4,760,76)
    c.fillStyle='#272c28';c.textBaseline='middle';c.font='bold 40px "Songti SC",serif';c.fillText('悬 空 寺',45,44)
    c.font='22px Georgia,serif';c.fillText('XUANKONG  /  HENGSHAN',245,44)
    for(const x of [17,751]){c.fillStyle='#494537';c.beginPath();c.arc(x,42,6,0,2*Math.PI);c.fill();c.strokeStyle='#b4a27f';c.beginPath();c.moveTo(x-3,44);c.lineTo(x+3,40);c.stroke()}
  })
  const badge=new T.Mesh(new T.PlaneGeometry(6.4,.70),std(0xffffff,{map:nameplate,metalness:.40,roughness:.41}))
  badge.position.set(0,-.65,8.106);scene.add(badge)
  // Carved vermilion calligraphy on a triangulated, conforming inscription surface.
  const inscription=canvasTexture(512,1024,c=>{
    c.textAlign='center';c.textBaseline='middle'
    c.font='bold 350px "STKaiti", "Kaiti SC", "Songti SC", serif'
    c.shadowColor='rgba(255,196,119,.65)';c.shadowBlur=2;c.shadowOffsetX=3;c.shadowOffsetY=4
    c.fillStyle='#9b3222';c.fillText('壮',254,284);c.fillText('观',252,661)
    c.shadowBlur=0;c.shadowOffsetX=0;c.shadowOffsetY=0
    c.fillStyle='#a63c25';c.fillRect(359,827,55,70)
    c.fillStyle='#d99e79';c.font='23px "Songti SC", serif';c.fillText('恒',386,849);c.fillText('山',386,875)
  })
  const g=new T.PlaneGeometry(3.2,6.2,24,40),pos=g.getAttribute('position')
  for(let i=0;i<pos.count;i++){
    const x=14.98+pos.getX(i),y=14.30+pos.getY(i)
    pos.setXYZ(i,x,y,cliffZ(x,y)+.12)
  }
  g.computeVertexNormals()
  const writing=new T.Mesh(g,new T.MeshBasicMaterial({map:inscription,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,side:T.DoubleSide}))
  scene.add(writing)
  return { base:base.group, crown }
}
