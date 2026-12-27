import {useCallback, useEffect, useRef, useState} from 'react'
import {annotations, createStage, type StageAPI} from './stage'
import {Icon,Emblem,ModeDrawing} from './icons'
import './styles.css'

function Reticle(){
  return <svg className="reticle" viewBox="0 0 600 600" aria-hidden="true" fill="none">
    <circle cx="300" cy="300" r="267" stroke="currentColor" strokeWidth=".65" strokeDasharray="2 7"/>
    <circle cx="300" cy="300" r="281" stroke="currentColor" strokeWidth=".55" strokeDasharray="114 327"/>
    {Array.from({length:120},(_,i)=><path key={i} d={i%5===0?'M300 22v7':'M300 24v2'} transform={`rotate(${i*3} 300 300)`} stroke="currentColor" opacity={i%5===0?.9:.5} strokeWidth=".9"/>)}
    {[0,90,180,270].map(a=><path key={a} d="M300 8v11m-3-7h6" transform={`rotate(${a} 300 300)`} stroke="currentColor" strokeWidth=".9"/>)}
  </svg>
}
const modeNames=['Assembled','Exploded','Nocturnal']
const subtitles=['Skeleton dial view','Axial assembly view','Super-LumiNova']
export default function App(){
  const [exploded,setExploded]=useState(false),[night,setNight]=useState(false),[slow,setSlow]=useState(false)
  const [sound,setSound]=useState(false),[dossier,setDossier]=useState(false),[ready,setReady]=useState(false)
  const [windCount,setWindCount]=useState(0),[message,setMessage]=useState(''),[failed,setFailed]=useState(false)
  const host=useRef<HTMLDivElement>(null),labels=useRef<SVGSVGElement>(null),api=useRef<StageAPI|null>(null)
  const soundVersion=useRef(0),dossierButton=useRef<HTMLButtonElement>(null),closeButton=useRef<HTMLButtonElement>(null)
  const wind=useCallback(()=>{setWindCount(n=>n+1);setMessage('Crown wound')},[])
  useEffect(()=>{
    if(!host.current||!labels.current)return
    try{api.current=createStage(host.current,labels.current,wind,()=>setReady(true))}catch(err){console.error(err);setFailed(true)}
    return ()=>{api.current?.dispose();api.current=null}
  },[wind])
  useEffect(()=>{api.current?.set({night,exploded,slow})},[night,exploded,slow])
  useEffect(()=>{if(!message)return;const h=setTimeout(()=>setMessage(''),1800);return()=>clearTimeout(h)},[windCount,message])
  const select=useCallback((id:number)=>{
    if(id===1){setExploded(false);api.current?.reset()}
    if(id===2)setExploded(true)
    if(id===3)setNight(v=>!v)
  },[])
  const closeDossier=useCallback(()=>{setDossier(false);requestAnimationFrame(()=>dossierButton.current?.focus())},[])
  useEffect(()=>{
    if(dossier)closeButton.current?.focus()
    function key(e:KeyboardEvent){
      if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
      if(dossier){if(e.key==='Escape')closeDossier();if(e.key==='Tab'){e.preventDefault();closeButton.current?.focus()}return}
      if(e.code==='Space'||e.key===' '){e.preventDefault();setExploded(v=>!v)}
      if(['1','2','3'].includes(e.key)){e.preventDefault();select(Number(e.key))}
    }
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
  },[select,dossier,closeDossier])
  async function toggleAudio(){
    const next=!sound,version=++soundVersion.current;setSound(next)
    try{await api.current?.sound(next)}catch{if(version===soundVersion.current){setSound(false);setMessage('Audio unavailable')}}
  }
  const view=exploded?'Exploded':'Assembled'
  return <div className={'studio'+(night?' night':'')+(exploded?' exploded':'')}>
    <header className="masthead">
      <a href="#studio" className="brand" aria-label="Chrono Astra Horology Studio" onClick={()=>setDossier(false)}><Emblem/><span><strong>CHRONO ASTRA</strong><small>HOROLOGY STUDIO</small></span></a>
      <nav aria-label="Studio navigation"><button className={!dossier?'nav-link active':'nav-link'} onClick={()=>setDossier(false)}>Movement studio</button>
      <button ref={dossierButton} className={dossier?'nav-link active':'nav-link'} onClick={()=>setDossier(true)}>Calibre notes <Icon name="arrow" size={12}/></button></nav>
      <div className="header-tools"><span className="system-status"><i/>System live</span><span className="head-rule"/><button className="sound" onClick={toggleAudio} aria-pressed={sound}><Icon name={sound?'sound':'mute'} size={15}/><span>Sound {sound?'on':'off'}</span></button></div>
    </header>
    <main id="studio">
      <section className="observation" aria-label="Tourbillon observatory">
        <div className="stage-grid"/>
        <aside className="editorial">
          <div className="eyebrow"><span className="gold-rule"/>CALIBRE STUDY <b>/</b> Nº 001</div>
          <h1>Tri-Axial<br/><em>Tourbillon</em></h1>
          <p className="intro">An openworked mechanical calibre with a three-axis tourbillon at its heart.</p>
          <section className="telemetry" aria-label="Movement telemetry">
            <h2><Icon name="signal" size={16}/> MOVEMENT TELEMETRY</h2>
            <dl><div><dt>Frequency</dt><dd>4.00 <span>Hz</span></dd></div>
            <div><dt>Beat rate</dt><dd>28,800 <span>vph</span></dd></div>
            <div><dt>Power reserve</dt><dd>72 <span>h</span></dd></div></dl>
            <button className="wind-btn" onClick={()=>api.current?.wind()}><Icon name="wind" size={13}/>{message==='Crown wound'?'Crown wound':'Wind crown'}<span>↗</span></button>
          </section>
        </aside>
        <div className="viewport">
          <Reticle/>
          <div className="plate-mark"><i/> FIG. {exploded?'02':'01'} <span>/</span> {night?'LUME STUDY':exploded?'AXIAL STUDY':'DIAL STUDY'}</div>
          <div className="canvas-host" ref={host}/>
          <svg className="callouts" ref={labels} aria-hidden="true">{annotations.map(a=><g key={a.key} data-annotation={a.key} style={{display:'none'}}><path/><circle r="2.7"/><text className="technical"/><text className="annotation-title"/></g>)}</svg>
          {(!ready||failed)&&<div className="loading">{failed?'WebGL 2 is required to view the movement.':'Fitting the movement…'}</div>}
          <div className="axis" aria-hidden="true"><svg viewBox="0 0 48 44" fill="none"><path d="M17 29V7m0 22 21 5m-21-5L7 38" stroke="currentColor"/><circle cx="17" cy="29" r="2" fill="currentColor"/><g fill="currentColor"><text x="14" y="6">Z</text><text x="39" y="37">X</text><text x="0" y="42">Y</text></g></svg></div>
          <div className="camera-bar"><button onClick={()=>api.current?.zoom(1.14)} aria-label="Zoom out" title="Zoom out"><Icon name="minus" size={14}/></button><button onClick={()=>api.current?.zoom(.875)} aria-label="Zoom in" title="Zoom in"><Icon name="plus" size={14}/></button><i/><button onClick={()=>api.current?.reset()} aria-label="Reset camera" title="Reset camera"><Icon name="reset" size={13}/></button></div>
        </div>
        <div className="interaction-help"><span><Icon name="orbit" size={15}/>Drag to orbit</span><i/><span><Icon name="scroll" size={14}/>Scroll to zoom</span></div>
      </section>
      <section className="console" aria-label="Movement controls">
        <div className="views"><h2 className="section-label"><span className="section-cross">⌖</span> OBSERVATION MODE</h2>
          <div className="view-options">{modeNames.map((name,i)=>{
            const active=i===2?night:i===1?exploded:!exploded
            return <button key={name} className={'mode-card'+(active?' selected':'')} onClick={()=>select(i+1)} aria-pressed={active}>
              <ModeDrawing kind={i+1}/><span className="mode-copy"><strong>{name}</strong><small>{subtitles[i]}</small></span><kbd>{i+1}</kbd>
            </button>})}</div></div>
        <div className="playback"><h2 className="section-label"><Icon name="chrono" size={14}/> TIME SCALE</h2>
          <div className="speed-options"><button aria-pressed={!slow} className={!slow?'chosen':''} onClick={()=>setSlow(false)}><b>1×</b> Real-time</button><button aria-pressed={slow} className={slow?'chosen':''} onClick={()=>setSlow(true)}><b>0.15×</b> Macro slow-mo</button></div>
        </div>
      </section>
    </main>
    <footer><span className="footer-calibre"><i/>CAL. CA–03 <b>/</b> MANUFACTURE SERIES</span><span className="key-help"><Icon name="key" size={15}/> <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Switch mode <i/> <kbd>Space</kbd> Toggle explosion</span></footer>
    <div className="sr-only" aria-live="polite">{view} view. {night?'Nocturnal illumination.':''} {message}</div>
    {dossier&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeDossier()}}><section role="dialog" aria-modal="true" aria-labelledby="note-heading" className="notes">
      <button ref={closeButton} className="close-note" onClick={closeDossier} aria-label="Close calibre notes"><Icon name="close"/></button>
      <div className="eyebrow"><span className="gold-rule"/>CALIBRE CA–03</div><h2 id="note-heading">Calibre <em>notes</em></h2>
      <p>A hand-wound skeleton movement built around a 4 Hz balance. The open dial reveals the path of power from the barrel to the escapement.</p>
      <dl><div><dt>01 <span>Energy</span></dt><dd>The coiled mainspring drives a compound brass gear train. Each wheel turns the next arbor through a smaller steel pinion.</dd></div>
      <div><dt>02 <span>Regulation</span></dt><dd>Three nested carriages turn in 60, 20 and 40 seconds. The balance makes four full oscillations per second, releasing eight escapement impulses.</dd></div>
      <div><dt>03 <span>Finishing</span></dt><dd>Geneva-striped bridges, blued screws and ruby bearings sit beneath a domed sapphire crystal and a rose-gold tachymeter bezel.</dd></div></dl>
    </section></div>}
  </div>
}
