// Original stereo score. Render once on the first audio gesture. No samples,
// streaming requests, worklet URLs or time-dependent noise in the audio graph.
const RATE = 24000
const PERIOD = 24
const SHOT = 4.8
const TAU = 2 * Math.PI
const {sin, cos, exp} = Math

function noise(seed:number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
}
function fade(x:number) {
  const t = Math.max(0,Math.min(1,x))
  return t*t*(3-2*t)
}

function horn(phase:number) {
  // The fundamental and three progressively softer partials of a muted horn.
  const a = sin(phase), b = cos(phase)
  return a * (1 + .62*b + .143*(4*b*b-1) + .17*b*(2*b*b-1))
}

function ambience(left:Float32Array,right:Float32Array) {
  const wind=noise(30916), air=noise(2612)
  let mid=0, low=0, side=0, wide=0
  const chords = [[146.83,220,329.63],[146.83,246.94,369.99],[196,220,293.66]]
  for(let i=0;i<left.length;i++) {
    const t=i/RATE
    // Integral cycle counts close every oscillator exactly at the loop point.
    const u=TAU*t/PERIOD
    const pwm=.25*sin(5*u)+.06*sin(15*u)
    const rumble=(.092*sin(881*u+pwm)+.062*sin(1762*u+2*pwm+.18)
                  +.031*sin(2640*u-.22*sin(3*u))+.022*sin(3524*u+.29*sin(2*u)))
                 * (.993+.051*cos(3*u))
    const bearing=.012*sin(4409*u+.44*sin(4*u)) + .005*sin(6168*u+pwm)
    mid+=.055*(wind()-mid)
    low+=.0085*(mid-low)
    side+=.078*(air()-side)
    wide+=.018*(side-wide)
    const seam = fade(Math.min(t,PERIOD-t)*2.5)
    const center = rumble + bearing + .173*(mid-low)*seam
    const stereo = .095*(side-wide)*seam + .011*sin(2643*u-.17*sin(5*u))
    // Deliberately broad attacks. Notes sustain on different sides of the ship.
    const section=Math.floor(t/8)
    const beat=t-section*8
    const swell=sin(beat*Math.PI/8)
    const chord=chords[section]
    const vib=.034*sin(27*t+.31*sin(3*u))
    const h1=horn(TAU*chord[0]*beat+vib)
    const h2=horn(TAU*chord[1]*beat+vib*1.3)
    const h3=horn(TAU*chord[2]*beat+vib*1.8)
    const sheen=horn(TAU*(chord[1]+.36)*beat-vib)
    const phrase=swell*swell*.032
    left[i]=center+stereo+phrase*(h1+.54*h2+.47*h3+.44*sheen)
    right[i]=center-stereo+phrase*(.83*h1+.86*h2+.34*h3+.23*sheen)
  }
}

function ignition(left:Float32Array,right:Float32Array) {
  const crackle=noise(58881), exhaust=noise(99613)
  let roar=0, bass=0, hiss=0, jet=0
  for(let i=0;i<left.length;i++) {
    const t=i/RATE
    const d=Math.max(0,t-1.08)
    const arc=fade(t*1.75)*(1-fade((t-.97)*4.7))
    const pulse=.84-.16*cos(TAU*(5*t+6*t*t))
    const phase=TAU*(86*t+148*t*t*t)
    const windup=arc*pulse*(.042*sin(phase)+.016*sin(2.007*phase)+.036*sin(2.38*TAU*39*t))
    // A descending pressure transient, the ignition crack and the trailing wash.
    const gate=fade(d*83)*fade((SHOT-t)*1.4)
    const pressure=.168*exp(-3.25*d)*sin(TAU*(32*d+7.2*(1-exp(-11*d))))
    const throttle=exp(-.84*d)
    const doppler=TAU*(49*d+86*(1-exp(-2.07*d)))
    const motor=.062*sin(doppler)+.019*sin(doppler*1.994)
    const broadband=crackle()
    roar+=(.044+.28*throttle)*(broadband-roar)
    bass+=.042*(roar-bass)
    hiss+=(.058+.14*throttle)*(exhaust()-hiss)
    jet+=.015*(hiss-jet)
    const shock=(broadband-roar)*(.078*exp(-21*d)+.039*exp(-28*Math.abs(d-.123)))
    const mono=windup+arc*.14*(hiss-jet)
      +gate*(pressure+shock+throttle*(motor+.44*(roar-bass)+.27*bass))
    const side = (hiss-jet)*(.063*arc+.278*gate*throttle)
    const pan=.24*sin(2.71*d-1.23)
    left[i]=mono*(1-pan)+side
    right[i]=mono*(1+pan)-side
  }
}

export class Soundscape {
  enabled=false
  private context?:AudioContext
  private master?:GainNode
  private burst?:AudioBuffer
  private sequence?:GainNode
  private suspendTimer?:number

  private prepare() {
    const c = this.context = new AudioContext()
    const master = this.master = c.createGain()
    master.gain.value=0
    // The last gain stage is bounded, even if successive scrambles overlap.
    const limiter = c.createWaveShaper()
    const curve=new Float32Array(4097)
    for(let i=0;i<curve.length;i++) curve[i]=.76*Math.tanh((i/2048-1)/.76)
    limiter.curve=curve
    master.connect(limiter).connect(c.destination)
    const loop=c.createBuffer(2,RATE*PERIOD,RATE)
    ambience(loop.getChannelData(0),loop.getChannelData(1))
    const bed=c.createBufferSource()
    bed.buffer=loop
    bed.loop=true
    bed.connect(master)
    bed.start()
    this.burst=c.createBuffer(2,RATE*SHOT,RATE)
    ignition(this.burst.getChannelData(0),this.burst.getChannelData(1))
  }

  toggle():boolean {
    if(!this.context) this.prepare()
    const c=this.context!, gain=this.master!.gain
    this.enabled=!this.enabled
    window.clearTimeout(this.suspendTimer)
    if(this.enabled) void c.resume()
    gain.cancelScheduledValues(c.currentTime)
    gain.setTargetAtTime(this.enabled ? 1 : 0, c.currentTime, this.enabled ? .22 : .055)
    if(!this.enabled) {
      this.sequence?.gain.setTargetAtTime(0,c.currentTime,.045)
      this.suspendTimer=window.setTimeout(()=>{
        if(!this.enabled) void c.suspend()
      },450)
    }
    return this.enabled
  }

  launch():void {
    const c=this.context
    if(!this.enabled || !c || !this.burst || !this.master) return
    this.sequence?.gain.setTargetAtTime(0,c.currentTime,.045)
    const volume=this.sequence=c.createGain()
    volume.connect(this.master)
    for(const delay of [0,1.8]){
      const b=c.createBufferSource()
      b.buffer=this.burst
      b.connect(volume)
      if(delay!==0) b.onended=()=>{
        volume.disconnect()
        if(this.sequence===volume) this.sequence=undefined
      }
      b.start(c.currentTime+delay)
    }
  }
}
