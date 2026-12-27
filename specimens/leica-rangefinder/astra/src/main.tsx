import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createInstrument, INITIAL_STATE, type Instrument, type MachineState } from './instrument'
import { MechanicalAudio } from './audio'
import { Icon, Mark, PartDrawing } from './graphics'
import './style.css'

const stops=[2,2.8,4,5.6,8,11,16]
const parts=[
  {name:'Gear train',tag:'Film advance',detail:'The advance lever turns a ratcheted train of brass wheels. Each adjacent wheel turns in the opposite direction, driving the take-up spool through one frame.'},
  {name:'Aperture iris',tag:'Light control',detail:'Nine overlapping blades sit behind the coated front element. On release, they close to the selected aperture and reopen after the exposure.'},
  {name:'Film cartridge',tag:'Film storage',detail:'The light-tight 135 cartridge feeds film across the exposure gate. Each complete lever stroke transports one of the roll’s 36 frames.'},
  {name:'Shutter curtain',tag:'Exposure timing',detail:'Two cloth curtains travel across the focal plane. The selected shutter speed sets the interval between the opening and closing curtains.'}
]
function App(){
  const host=useRef<HTMLDivElement>(null),instrument=useRef<Instrument|null>(null)
  const viewer=useRef<HTMLElement>(null),sound=useRef(new MechanicalAudio())
  const marker1=useRef<HTMLButtonElement>(null),marker2=useRef<HTMLButtonElement>(null),dialog=useRef<HTMLDialogElement>(null)
  const [state,setState]=useState<MachineState>(INITIAL_STATE),[muted,setMuted]=useState(false)
  const [stop,setStop]=useState(0),[speed,setSpeed]=useState(125),[activePart,setPart]=useState<number|null>(null)
  const [notes,setNotes]=useState(false),[expanded,setExpanded]=useState(false),[orbiting,setOrbiting]=useState(false)
  const [modelError,setModelError]=useState(false)
  const reset=useCallback(()=>{setPart(null);setOrbiting(false);instrument.current?.reset()},[])
  const focus=(idx:number)=>{if(activePart===idx){reset();return}setPart(idx);setOrbiting(false);instrument.current?.focus(idx)}
  useEffect(()=>{
    if(!host.current)return
    try{
      instrument.current=createInstrument(host.current,sound.current,setState,points=>{
        points.forEach((p,i)=>{const el=i===0?marker1.current:marker2.current;if(el){el.style.left=p.x+'px';el.style.top=p.y+'px';el.style.visibility=p.visible?'visible':'hidden'}})
      },()=>setOrbiting(true))
    }catch(error){console.error(error);setModelError(true)}
    return ()=>{instrument.current?.dispose()}
  },[])
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.key==='Escape'){if(notes)setNotes(false);else if(expanded)setExpanded(false);else if(activePart!==null)reset();return}
      if(e.target instanceof HTMLElement&&['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
      if(notes||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
      if(e.code==='KeyA'){e.preventDefault();if(state.phase==='empty')instrument.current?.reload();else instrument.current?.wind()}
      if(e.code==='KeyS'||(e.code==='Space'&&!(e.target instanceof HTMLButtonElement))){e.preventDefault();instrument.current?.fire()}
    }
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
  },[notes,expanded,activePart,reset,state.phase])
  useEffect(()=>{document.body.classList.toggle('locked',expanded||notes);return()=>document.body.classList.remove('locked')},[expanded,notes])
  useEffect(()=>{if(notes&&!dialog.current?.open)dialog.current?.showModal();else if(!notes&&dialog.current?.open)dialog.current.close()},[notes])
  const status=({idle:state.partial>0?'Continue winding':'Awaiting advance',advancing:'Advancing film',ready:'Shutter cocked',exposing:'Exposing frame',empty:'Roll complete'})[state.phase]
  const firstFrame=Math.max(1,Math.min(33,state.frame-1))
  const wind=()=>state.phase==='empty'?instrument.current?.reload():instrument.current?.wind()
  return <>
    <header className="masthead"><div className="top-inner">
      <div className="wordmark"><Mark/><span>Optical Archive</span></div>
      <nav aria-label="Main navigation">
        <button className={'nav-item '+(!notes?'current':'')} onClick={()=>{setNotes(false);reset()}}>Workbench</button>
        <button className={'nav-item '+(notes?'current':'')} onClick={()=>setNotes(true)}>Field notes <Icon name="diagonal" size={13}/></button>
        <span className="nav-divider"/>
        <button className="sound-button" aria-label={muted?'Turn sound on':'Mute mechanical audio'} aria-pressed={!muted} onClick={()=>{sound.current.muted=!muted;sound.current.wake();setMuted(!muted)}}><Icon name={muted?'mute':'sound'} size={17}/><span>Sound {muted?'off':'on'}</span></button>
      </nav>
    </div></header>
    <main>
      <div className="intro">
        <div><div className="eyebrow"><span className="orange-rule"/> MECHANICAL COLLECTION <b>/</b> Nº 001</div>
          <h1>Rangefinder <em>M3</em></h1><p>A mechanical cutaway of the classic 35 mm film camera.</p>
        </div>
        <div className="specs"><div><small>FORMAT</small><span>35 mm</span></div><div><small>FOCAL LENGTH</small><span>50 mm</span></div><div><small>INTRODUCED</small><span>1954</span></div></div>
      </div>
      <div className="workbench">
        <section ref={viewer} className={'viewer '+(expanded?'expanded ':'')+(orbiting||activePart!==null?'hide-markers':'')} aria-label="Interactive camera model">
          <div className="viewport-head"><span className="figure"><i/> FIG. 01</span><span className="view-label">{activePart===null?'MODEL VIEW':parts[activePart].name.toUpperCase()}</span></div>
          <button className="expand icon-btn" title={expanded?'Exit expanded view':'Expand model view'} aria-label={expanded?'Exit expanded view':'Expand model view'} onClick={()=>setExpanded(!expanded)}><Icon name={expanded?'collapse':'expand'} size={16}/></button>
          <div className="model-host" ref={host}/>
          {modelError&&<div className="model-error" role="alert">The 3D view requires WebGL 2. Enable browser graphics acceleration and reload.</div>}
          <button className="model-marker advance-marker" ref={marker1} onClick={wind} disabled={state.phase!=='idle'} aria-label="Operate the film advance lever"><i/><span>Advance lever</span></button>
          <button className="model-marker optics-marker" ref={marker2} onClick={()=>focus(1)} aria-label="Inspect the 50 mm lens"><i/><span>50 mm optics</span></button>
          {activePart!==null&&<aside className="part-info"><button onClick={reset} aria-label="Close component inspection"><Icon name="close" size={14}/></button><div className="eyebrow">COMPONENT 0{activePart+1}</div><h3>{parts[activePart].name}</h3><p>{parts[activePart].detail}</p></aside>}
          <div className="viewport-foot"><div className="gestures"><span><Icon name="orbit" size={17}/>Drag to rotate</span><i/><span><Icon name="mouse" size={14}/>Scroll to zoom</span></div><button className="reset" onClick={reset} title="Restore front three-quarter view"><Icon name="reset" size={14}/><span>Reset view</span></button></div>
        </section>
        <section className="controls" aria-label="Camera controls">
          <div className="control-top"><h2>Film transport</h2><span className={'loaded '+(state.phase==='empty'?'spent':'')}><i/>{state.phase==='empty'?'Empty':'Loaded'}</span></div>
          <div className="film-display" aria-label={`Current frame ${state.frame} of 36`}><div className="sprockets top"/><div className="film-frames">
            {[0,1,2,3].map((_,i)=><div key={i} className={firstFrame+i===state.frame?'selected':''}><span>{String(firstFrame+i).padStart(2,'0')}</span>{firstFrame+i===state.frame&&<i/>}</div>)}
          </div><div className="sprockets bottom"/></div>
          <div className="stock-info"><span>ISO 400</span><span>36 EXP.</span></div>
          <div className="action-buttons"><button className="action primary" disabled={modelError||!['idle','empty'].includes(state.phase)} onClick={wind}><Icon name="advance" size={18}/><span>{state.phase==='empty'?'Load new roll':state.phase==='advancing'?'Advancing…':'Advance film'}</span><kbd>A</kbd></button>
          <button className={'action release '+(state.phase==='ready'?'ready':'')} disabled={modelError||state.phase!=='ready'} onClick={()=>instrument.current?.fire()}><Icon name="shutter" size={18}/><span>Release shutter</span><kbd>S</kbd></button></div>
          <div className={'machine-status '+(state.phase==='ready'?'armed':'')} role="status"><i/>{status}</div>
          <div className="lens-controls"><div className="control-top"><h2>Lens settings</h2><Icon name="shutter" size={18}/></div>
          <div className="aperture-read"><label htmlFor="aperture">Aperture</label><output htmlFor="aperture">ƒ / {stops[stop].toFixed(stop===0||stops[stop]%1?1:0)}</output></div>
          <input id="aperture" type="range" min="0" max="6" step="1" value={stop} aria-valuetext={`f/${stops[stop]}`} style={{'--value':`${stop/6*100}%`} as React.CSSProperties} onChange={e=>{const val=+e.target.value;setStop(val);instrument.current?.setAperture(stops[val])}}/>
          <div className="range-ticks" aria-hidden="true">{stops.map(v=><span key={v}>{v.toFixed(v%1?1:0)}</span>)}</div>
          <div className="shutter-setting"><label htmlFor="speed">Shutter speed</label><span className="select-wrap"><select id="speed" value={speed} onChange={e=>{setSpeed(+e.target.value);instrument.current?.setSpeed(+e.target.value)}}>{[1,2,4,8,15,30,60,125,250,500,1000].map(v=><option key={v} value={v}>{v===1?'1':`1/${v}`} s</option>)}</select><Icon name="down" size={13}/></span></div></div>
        </section>
      </div>
      <section className="component-section" aria-label="Component index"><div className="component-heading"><div className="section-label"><i/>Component index</div><span>SELECT TO INSPECT <Icon name="diagonal" size={12}/></span></div>
        <div className="component-grid">{parts.map((p,i)=><button key={p.name} aria-pressed={activePart===i} onClick={()=>focus(i)} className={'part-card '+(activePart===i?'active':'')}><div className="drawing-wrap"><PartDrawing index={i}/></div><div className="part-type"><small>PART 0{i+1}</small><h3>{p.name}</h3><p>{p.tag}</p></div><Icon name="diagonal" size={13}/></button>)}</div>
      </section>
      <footer><span>OPTICAL ARCHIVE</span><i/><span>INSTRUMENT SERIES</span><b>PLATE 001 / 001</b></footer>
    </main>
    <dialog ref={dialog} onCancel={()=>setNotes(false)} onClose={()=>setNotes(false)} onClick={e=>{if(e.target===dialog.current)setNotes(false)}}>
      <article className="notes"><div className="eyebrow"><span className="orange-rule"/> SPECIMEN Nº 001</div><button className="note-close icon-btn" aria-label="Close field notes" onClick={()=>setNotes(false)}><Icon name="close" size={18}/></button>
        <h2>Field <em>notes</em></h2><p className="note-intro">Operating the Rangefinder M3</p>
        <dl><dt>01 <span>Wind the film</span></dt><dd>Drag the metal advance lever on the top plate through its stroke, or press <kbd>A</kbd>. The brass train turns the take-up spool and cocks the shutter.</dd>
        <dt>02 <span>Set the exposure</span></dt><dd>Choose the aperture and shutter speed in Lens settings. A higher f-number gives a smaller opening during exposure.</dd>
        <dt>03 <span>Release the shutter</span></dt><dd>Press the silver button at the lever pivot, or press <kbd>S</kbd>. Watch the iris stop down and the finder flash as the curtains travel.</dd>
        <dt>04 <span>Inspect the mechanism</span></dt><dd>Drag to orbit the body, then scroll or pinch to move closer. Select a component below the viewport for its inspection angle.</dd></dl>
        <button className="back-workbench" onClick={()=>setNotes(false)}>Return to workbench <Icon name="arrow" size={15}/></button>
      </article>
    </dialog>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
