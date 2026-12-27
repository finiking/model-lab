import type {CSSProperties} from 'react'
type IconProps={name:string,size?:number,className?:string,style?:CSSProperties}
export function Icon({name,size=18,...props}:IconProps) {
  const common={width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.4,strokeLinecap:'round' as const,strokeLinejoin:'round' as const,...props}
  const paths:Record<string,React.ReactNode>={
    sound:<><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></>,
    mute:<><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="m16.5 9 5 6m0-6-5 6"/></>,
    orbit:<><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-33 12 12)"/><path d="M6.3 5.4a8.8 8.8 0 0 1 13.8 9.1M4 10a8.7 8.7 0 0 0 13.2 9"/><circle cx="12" cy="12" r="1.6"/></>,
    scroll:<><rect x="6.3" y="2.5" width="11.4" height="19" rx="5.7"/><path d="M12 6v5"/></>,
    reset:<><path d="M4.1 10A8 8 0 1 1 5.7 17M4 4v6h6"/></>,
    plus:<path d="M5 12h14m-7-7v14"/>,minus:<path d="M5 12h14"/>,
    arrow:<path d="M6 18 18 6M7 6h11v11"/>,close:<path d="m5 5 14 14m0-14L5 19"/>,
    wind:<><path d="M4.5 12a7.5 7.5 0 1 1 3.2 6M3.5 6.5l1 5.8 5.4-2.8"/><circle cx="12" cy="12" r="1.8"/></>,
    signal:<><path d="M1 12h4l2-6 3 13 3-15 3 14 2-6h5"/></>,
    chrono:<><circle cx="12" cy="14" r="7.2"/><path d="M12 3v3m-3-3h6m3 5 1.8-1.8M12 9v5l3 1"/></>,
    key:<><rect x="1.5" y="5" width="21" height="14" rx="2.2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 15h8"/></>
  }
  return <svg {...common} aria-hidden="true">{paths[name]}</svg>
}
export function Emblem({size=41}:{size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <circle cx="24" cy="24" r="17.5" stroke="currentColor" strokeWidth=".65"/>
    <circle cx="24" cy="24" r="14" stroke="currentColor" strokeWidth=".55" strokeDasharray="1 3"/>
    <path d="m24 1 3.3 18.5L43 10 30.1 23.8 46.5 27 28 28.4 24 47 20.7 28.4 2 33l15.8-9.2L6 12l14.5 8z" stroke="currentColor" strokeWidth=".85"/>
    <path d="m24 4 .1 20 3-4.5zm0 20-3.1 4.3L24 45zm0 0L7 31.2l11.8-7.3zm0 0L40 13l-10.5 11z" fill="currentColor"/>
    <circle cx="24" cy="24" r="2.3" fill="currentColor"/>
  </svg>
}
export function ModeDrawing({kind}:{kind:number}){
  return <svg className="mode-drawing" width="40" height="40" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind===1?<><circle cx="22" cy="22" r="14.5"/><circle cx="22" cy="22" r="11.75" strokeWidth=".7"/><path d="m14 9 1.5-4h13L30 9m-16 26 1.5 4h13l1.5-4m7-16h2.3v6H37M22 12.5v2m9.5 7.5h-2M22 29.8v2m-9.5-9.8h2M22 22l-6-3m6 3 4-7"/><circle cx="22" cy="22" r="1.4"/></>:
      kind===2?<><path d="m4 13 18-9 18 9-18 9zM4 22l5-2.5M35 19.5l5 2.5-18 9-18-9m0 8.5 5-2.5m26 0 5 2.5-18 9-18-9"/><path d="M22 23.5v4m0 5v4M5 16v3m34-3v3" strokeDasharray="1 2"/></>:
      <><path d="M31.6 28.5A14.3 14.3 0 0 1 16.5 8c-10.1 2.8-14.4 15-7.3 23.3 6.5 7.8 17.2 7 22.4-2.8Z"/><path d="m30 5 1.2 5L36 11l-4.8 1.3L30 17l-1.2-4.7L24 11l4.8-1zm6 13 .8 2.8 2.7.7-2.7.8L36 25l-.7-2.7-2.8-.8 2.8-.7z" strokeWidth=".9"/></>}
  </svg>
}
