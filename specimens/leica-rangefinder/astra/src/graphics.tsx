import type { CSSProperties } from 'react'

const paths: Record<string, React.ReactNode> = {
  sound: <><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15 8c2.5 2.3 2.5 5.7 0 8m3-11c4.3 3.8 4.3 10.2 0 14"/></>,
  mute: <><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="m16 9 6 6m0-6-6 6"/></>,
  notes: <><path d="M5 3h12l2 2v16H5zM8 3v18m3-13h5m-5 4h5"/></>,
  arrow: <path d="M5 12h13m-5-5 5 5-5 5"/>,
  diagonal: <path d="m6 18 12-12M7 6h11v11"/>,
  expand: <path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>,
  collapse: <path d="M4 9h5V4m6 0v5h5M9 20v-5H4m11 5v-5h5"/>,
  orbit: <><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-25 12 12)"/><path d="M12 2v3m0 14v3"/><circle cx="12" cy="12" r="2"/></>,
  mouse: <><rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 5v5"/></>,
  reset: <><path d="M3 10a9 9 0 1 1 1 8M3 4v6h6"/></>,
  advance: <><path d="M4 17h7a7 7 0 0 0 7-7V5m-4 4 4-4 4 4"/><circle cx="5" cy="17" r="2.5"/></>,
  shutter: <><circle cx="12" cy="12" r="9"/>{Array.from({length:6},(_,i)=><path key={i} d="m12 3 4 7" transform={`rotate(${60*i} 12 12)`}/>)}</>,
  film: <><rect x="4" y="5" width="15" height="15" rx="3"/><path d="M8 5V3h7v2M7 9h9m-9 7h9"/></>,
  close: <path d="m5 5 14 14m0-14L5 19"/>,
  down: <path d="m7 10 5 5 5-5"/>,
  check: <path d="m4 12 5 5L20 6"/>,
  cross: <><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="5"/></>,
  layer: <><path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5m-18 9"/></>,
}
export function Icon({name,size=18,style}:{name:string,size?:number,style?:CSSProperties}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={style}>{paths[name]}</svg>
}
export function Mark() {
  return <svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">{Array.from({length:6},(_,i)=><path key={i} transform={`rotate(${i*60} 20 20)`} d="M19.2 1.1 34 9.6H18.6l-6.4 11.1-4.3-7.4Z" fill="currentColor" stroke="#f8f7f2" strokeWidth=".65"/>)}</svg>
}
function gear(cx:number,cy:number,r:number,n:number) {
  let path = ''
  for(let i=0;i<n*4;i++){
    const a=i*Math.PI*2/(n*4),rr=(i%4===1||i%4===2)?r:r*0.84
    path+=(i?'L':'M')+(cx+Math.cos(a)*rr).toFixed(2)+' '+(cy+Math.sin(a)*rr).toFixed(2)
  }
  return path+'Z'
}
export function PartDrawing({index}:{index:number}) {
  return <svg className="part-drawing" viewBox="0 0 104 84" fill="none" stroke="currentColor" strokeWidth="1.12" strokeLinejoin="round" aria-hidden="true">
    {index===0&&<g transform="matrix(1,-.14,.11,.84,-6,12)">
      {[{x:42,y:48,r:23,n:15},{x:71,y:25,r:15,n:11}].map(({x,y,r,n})=><g key={x}><path d={gear(x,y+3,r,n)} fill="#dddcd3"/><path d={gear(x,y,r,n)} fill="#eeeDE5"/><circle cx={x} cy={y} r={r*.61}/><circle cx={x} cy={y} r={r*.27}/><circle cx={x} cy={y} r={r*.12}/>{[0,1,2,3,4].map(j=><path key={j} transform={`rotate(${j*72} ${x} ${y})`} d={`M${x-2} ${y-r*.36}l-.7 -4.4 4.8 0 -.8 4.4z`} fill="currentColor"/>)}</g>)}</g>}
    {index===1&&<g transform="rotate(-17 50 42)"><ellipse cx="51" cy="47" rx="31" ry="25" fill="#d5d4cb"/><ellipse cx="51" cy="43" rx="31" ry="25" fill="#edede4"/><ellipse cx="51" cy="41" rx="27" ry="21"/><g transform="translate(51 41) scale(1 .78)">{Array.from({length:8},(_,j)=><path key={j} transform={`rotate(${j*45})`} d="M-5-26Q11-20 12-4l-5 10Q9-13-5-26Z" fill="#cdcec3"/>)}<path d={gear(0,0,6,8)}/></g></g>}
    {index===2&&<g transform="rotate(-17 49 42)"><path d="M30 24c0-10 36-10 36 0v41c-2 10-34 10-36-1z" fill="#dadbd0"/><ellipse cx="48" cy="24" rx="18" ry="7"/><path d="M39 21v-5c0-5 18-5 18 0v5c-3 4-15 4-18 0Z"/><ellipse cx="48" cy="16" rx="9" ry="3"/><path d="M32 32q15 8 31 0m-31 28q15 9 31 1M64 35q9 5 18 3v26q-11 3-19-4Z"/>{[42,53].map(y=><path key={y} d={`M66 ${y}l12 2`} strokeDasharray="3 2"/>)}<path d="M37 40h19m-19 4h12m-12 7h16m-16 3h16"/></g>}
    {index===3&&<g transform="matrix(1,-.13,.12,.95,-5,9)"><path d="M20 25h66v34l-3 4H18V28z" fill="#d6d7cd"/><rect x="18" y="23" width="65" height="36" rx="2" fill="#ecece2"/><path d="M23 27h55v28H23z"/>{Array.from({length:12},(_,i)=><path key={i} d={`M${25+i*4.25} 28v26`}/>)}<path d="M29 24v34m42-34v34" strokeWidth="3"/></g>}
  </svg>
}
